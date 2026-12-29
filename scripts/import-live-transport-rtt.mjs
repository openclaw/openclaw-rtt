import fs from "node:fs/promises";
import path from "node:path";
import {
  appendChannelRow,
  channelResultPath,
  existingChannelRunIds,
} from "./channel-storage.mjs";
import { resolveChannelRttChannel } from "./channel-rtt-config.mjs";
import {
  buildRunId,
  channelEvidence,
  extractObservedRtt,
  readJson,
  requireNumber,
  requireObject,
  requireString,
  sampleResources,
  summarizeSamples,
} from "./sample-data.mjs";

function usage() {
  return [
    "Usage: node scripts/import-live-transport-rtt.mjs <sample-paths.tsv>",
    "  --channel <discord|slack|telegram|whatsapp>",
    "  --spec <openclaw@spec>",
    "  --version <version-or-ref>",
    "  [--provider-mode <mock-openai|live-frontier>]",
    "  [--scenario <scenario-id>]",
    "  [--require-pass]",
  ].join("\n");
}

function parseArgs(argv) {
  const args = { providerMode: "mock-openai" };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!args.samplesPath && !arg.startsWith("--")) {
      args.samplesPath = arg;
      continue;
    }
    if (arg === "--channel") {
      args.channelId = argv[(index += 1)];
      continue;
    }
    if (arg === "--spec") {
      args.spec = argv[(index += 1)];
      continue;
    }
    if (arg === "--version") {
      args.version = argv[(index += 1)];
      continue;
    }
    if (arg === "--provider-mode") {
      args.providerMode = argv[(index += 1)];
      continue;
    }
    if (arg === "--scenario") {
      args.scenario = argv[(index += 1)];
      continue;
    }
    if (arg === "--require-pass") {
      args.requirePass = true;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}\n${usage()}`);
  }
  if (!args.samplesPath || !args.channelId || !args.spec || !args.version) {
    throw new Error(usage());
  }
  return args;
}

function validateSummary(value) {
  const summary = requireObject(value, "summary");
  requireString(summary.startedAt, "summary.startedAt");
  requireString(summary.finishedAt, "summary.finishedAt");
  if (!Array.isArray(summary.scenarios)) {
    throw new Error("summary.scenarios must be an array.");
  }
  const counts = requireObject(summary.counts, "summary.counts");
  requireNumber(counts.total, "summary.counts.total");
  requireNumber(counts.passed, "summary.counts.passed");
  requireNumber(counts.failed, "summary.counts.failed");
  return summary;
}

function parseRunBounds(startedAt, finishedAt) {
  const startedAtMs = Date.parse(startedAt);
  const finishedAtMs = Date.parse(finishedAt);
  if (
    !Number.isFinite(startedAtMs) ||
    !Number.isFinite(finishedAtMs) ||
    finishedAtMs <= startedAtMs
  ) {
    return undefined;
  }
  return { finishedAt, finishedAtMs, startedAt, startedAtMs };
}

async function normalizeEvidenceSummary(value, channel, scenarioId, summaryPath) {
  if (value?.kind !== "openclaw.qa.evidence-summary") {
    return { summary: value };
  }
  requireString(value.generatedAt, "qa evidence generatedAt");
  const evidence = channelEvidence(value, channel, scenarioId);
  if (!evidence?.entry) {
    throw new Error(`qa evidence missing ${scenarioId} or its selected observation.`);
  }
  const { entry, counts } = evidence;
  const result = requireObject(entry.result, `qa evidence ${scenarioId} result`);
  const companion = await loadQaSuiteCompanion(entry, summaryPath, evidence.hasRetries);
  const runBounds =
    companion?.runBounds ??
    parseRunBounds(
      result.rttMeasurement?.requestStartedAt,
      result.rttMeasurement?.responseObservedAt,
    );
  if (!runBounds) {
    throw new Error("qa evidence missing authoritative run bounds.");
  }
  const timing = result.timing;
  const rttMs =
    timing && typeof timing === "object" && !Array.isArray(timing) ? timing.rttMs : undefined;
  return {
    companionRttMs: companion?.rttMs,
    hasRetries: evidence.hasRetries,
    summary: {
      startedAt: runBounds.startedAt,
      finishedAt: runBounds.finishedAt,
      counts,
      scenarios: [
        {
          id: scenarioId,
          title: entry.test?.title,
          status: result.status === "pass" ? "pass" : "fail",
          ...(typeof rttMs === "number" && Number.isFinite(rttMs)
            ? { rttMs: Math.max(0, Math.round(rttMs)) }
            : {}),
          ...(result.rttMeasurement === undefined
            ? {}
            : { rttMeasurement: result.rttMeasurement }),
          ...(typeof result.details === "string" ? { details: result.details } : {}),
        },
      ],
      credentials: {
        source: entry.execution?.provider?.fixture ?? entry.execution?.provider?.auth,
        role: "ci",
      },
    },
  };
}

async function readSampleEntries(samplesPath) {
  const text = await fs.readFile(samplesPath, "utf8");
  return text
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((line, index) => {
      const [summaryPath, observedMessagesPath, resourceMetricsPath] = line.split("\t");
      if (!summaryPath) {
        throw new Error(`Invalid sample-paths line ${index + 1}: expected summary path.`);
      }
      return { summaryPath, observedMessagesPath, resourceMetricsPath };
    });
}

function extractScenarioMeasurement(scenario) {
  const measurement = scenario?.rttMeasurement;
  if (typeof measurement !== "object" || measurement === null || Array.isArray(measurement)) {
    return undefined;
  }
  const finalMatchedReplyRttMs = measurement.finalMatchedReplyRttMs;
  if (typeof finalMatchedReplyRttMs !== "number" || !Number.isFinite(finalMatchedReplyRttMs)) {
    return undefined;
  }
  const source =
    typeof measurement.source === "string" && measurement.source.trim()
      ? measurement.source
      : "request-to-observed-message";
  return {
    finalMatchedReplyRttMs: Math.max(0, Math.round(finalMatchedReplyRttMs)),
    ...(typeof measurement.requestStartedAt === "string"
      ? { requestStartedAt: measurement.requestStartedAt }
      : {}),
    ...(typeof measurement.responseObservedAt === "string"
      ? { responseObservedAt: measurement.responseObservedAt }
      : {}),
    source,
  };
}

function selectQaSuiteArtifact(entry) {
  const artifacts = Array.isArray(entry?.execution?.artifacts)
    ? entry.execution.artifacts.filter(
        (artifact) => artifact?.kind === "summary" && artifact?.source === "qa-suite",
      )
    : [];
  if (artifacts.length === 0) {
    return undefined;
  }
  if (artifacts.length !== 1) {
    throw new Error("qa evidence must declare exactly one qa-suite summary artifact.");
  }
  const artifactPath = artifacts[0]?.path;
  if (typeof artifactPath !== "string" || artifactPath.length === 0) {
    throw new Error("qa-suite summary artifact path must be a non-empty string.");
  }
  if (artifactPath.includes("\0")) {
    throw new Error("qa-suite summary artifact path must not contain NUL.");
  }
  if (path.posix.isAbsolute(artifactPath) || path.win32.isAbsolute(artifactPath)) {
    throw new Error("qa-suite summary artifact path must be relative.");
  }
  if (artifactPath.includes("/") || artifactPath.includes("\\")) {
    throw new Error("qa-suite summary artifact path must be a filename.");
  }
  if (artifactPath === "." || artifactPath === "..") {
    throw new Error("qa-suite summary artifact path must not traverse directories.");
  }
  if (artifactPath !== "qa-suite-summary.json") {
    throw new Error("qa-suite summary artifact path must be qa-suite-summary.json.");
  }
  return artifactPath;
}

async function loadQaSuiteCompanion(entry, summaryPath, hasRetries) {
  const artifactFilename = selectQaSuiteArtifact(entry);
  if (!artifactFilename) {
    return undefined;
  }
  let suite;
  try {
    suite = await readJson(path.join(path.dirname(summaryPath), artifactFilename));
  } catch (error) {
    if (error?.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
  suite = requireObject(suite, "qa-suite summary");
  if (!Array.isArray(suite.scenarios)) {
    throw new Error("qa-suite summary scenarios must be an array.");
  }
  requireObject(suite.counts, "qa-suite summary counts");
  const runBounds = parseRunBounds(suite?.run?.startedAt, suite?.run?.finishedAt);
  if (!runBounds) {
    throw new Error("qa-suite summary run must form a valid interval.");
  }
  if (entry.result?.status !== "pass") {
    return { runBounds, rttMs: undefined };
  }
  const title = entry.test?.title;
  if (typeof title !== "string") {
    return { runBounds, rttMs: undefined };
  }
  const scenarios = suite.scenarios.filter((scenario) => scenario?.name === title);
  // The suite reports the selected occurrence. A title may be shared by
  // several attempts, so it cannot bind a retry's timing on its own.
  const observedId = scenarios[0]?.evidenceOccurrenceId;
  const selectedId = entry.binding?.occurrenceId;
  if (scenarios.length !== 1 || scenarios[0]?.status !== "pass" ||
      ((hasRetries || (observedId !== undefined && selectedId !== undefined)) && observedId !== selectedId)) {
    return { runBounds, rttMs: undefined };
  }
  const steps = Array.isArray(scenarios[0].steps) ? scenarios[0].steps : [];
  const matches = steps.flatMap((step) => {
    if (step?.name !== title || step?.status !== "pass" || typeof step.details !== "string") {
      return [];
    }
    const match = /^reply matched in ([1-9][0-9]*)ms(?:;|$)/u.exec(step.details);
    if (!match) {
      return [];
    }
    const rttMs = Number(match[1]);
    return Number.isSafeInteger(rttMs) ? [rttMs] : [];
  });
  return { runBounds, rttMs: matches.length === 1 ? matches[0] : undefined };
}

function selectScenario(summary, scenarioId) {
  const scenario = summary.scenarios.find((item) => item?.id === scenarioId);
  if (!scenario) {
    const available = summary.scenarios.map((item) => item?.id).filter(Boolean).join(", ");
    throw new Error(`summary missing scenario ${scenarioId}; available: ${available || "<none>"}`);
  }
  return scenario;
}

async function readSample(entry, index, channel, scenarioId) {
  const summaryPath = path.resolve(entry.summaryPath);
  const normalized = await normalizeEvidenceSummary(
    await readJson(summaryPath),
    channel,
    scenarioId,
    summaryPath,
  );
  const summary = validateSummary(normalized.summary);
  const scenario = selectScenario(summary, scenarioId);
  const rttMeasurement = extractScenarioMeasurement(scenario);
  const summaryRttMs =
    typeof scenario.rttMs === "number" && Number.isFinite(scenario.rttMs)
      ? Math.max(0, Math.round(scenario.rttMs))
      : undefined;
  let rttMs = rttMeasurement?.finalMatchedReplyRttMs ?? summaryRttMs;
  let rttSource =
    rttMeasurement?.source ?? (summaryRttMs === undefined ? undefined : "summary-rtt");
  if (rttMs === undefined && !normalized.hasRetries && entry.observedMessagesPath) {
    rttMs = extractObservedRtt(await readJson(path.resolve(entry.observedMessagesPath)), scenarioId);
    rttSource = rttMs === undefined ? undefined : "observed-message";
  }
  if (rttMs === undefined && normalized.companionRttMs !== undefined) {
    rttMs = normalized.companionRttMs;
    rttSource = "qa-suite-details";
  }
  return {
    index,
    summary,
    ...(await sampleResources(entry.resourceMetricsPath, summary)),
    scenario: {
      details: scenario.details,
      id: scenario.id,
      rttMs,
      rttMeasurement,
      rttSource,
      status: scenario.status === "pass" && rttMs !== undefined ? "pass" : "fail",
      title: scenario.title,
    },
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const channel = resolveChannelRttChannel(args.channelId);
  const scenarioId = args.scenario ?? channel.defaultScenario;
  const entries = await readSampleEntries(path.resolve(args.samplesPath));
  if (entries.length === 0) {
    throw new Error("No channel RTT samples to import.");
  }

  const samples = [];
  for (let index = 0; index < entries.length; index += 1) {
    samples.push(await readSample(entries[index], index + 1, channel.id, scenarioId));
  }

  const sampleRunBounds = samples.map((sample, index) => {
    const bounds = parseRunBounds(sample.summary.startedAt, sample.summary.finishedAt);
    if (!bounds) {
      throw new Error(`Channel RTT sample ${index + 1} timestamps must form a valid interval.`);
    }
    return bounds;
  });
  const startedAtMs = Math.min(...sampleRunBounds.map((bounds) => bounds.startedAtMs));
  const finishedAtMs = Math.max(...sampleRunBounds.map((bounds) => bounds.finishedAtMs));
  const startedAt = new Date(startedAtMs).toISOString();
  const finishedAt = new Date(finishedAtMs).toISOString();

  const runId = buildRunId(startedAt, channel.id, scenarioId, args.spec);
  const seen = await existingChannelRunIds(channel.id);
  if (seen.has(runId)) {
    throw new Error(`Channel RTT run already imported: ${runId}`);
  }

  const stats = summarizeSamples(samples, `pnpm openclaw qa ${channel.command}`);
  const resultPath = channelResultPath(channel.id, runId);
  const result = {
    channel: {
      id: channel.id,
      label: channel.label,
      scenario: scenarioId,
    },
    package: {
      spec: args.spec,
      version: args.version,
    },
    run: {
      id: runId,
      startedAt,
      finishedAt,
      durationMs: finishedAtMs - startedAtMs,
      status: stats.rtt.failedSamples === 0 ? "pass" : "fail",
    },
    polling: stats.polling,
    mode: {
      providerMode: args.providerMode,
      credentialSource: samples[0].summary.credentials?.source,
      credentialRole: samples[0].summary.credentials?.role,
    },
    rtt: stats.rtt,
    resources: stats.resources,
    samples: stats.samples,
    artifacts: {
      resultPath,
    },
  };

  if (args.requirePass && result.run.status !== "pass") {
    throw new Error(`Channel RTT run failed: ${runId}`);
  }

  await fs.mkdir(path.dirname(resultPath), { recursive: true });
  await fs.writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`);
  await appendChannelRow(channel.id, result);
  process.stdout.write(`imported ${runId}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
