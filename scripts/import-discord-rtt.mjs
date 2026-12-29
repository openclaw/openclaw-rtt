import fs from "node:fs/promises";
import path from "node:path";
import {
  appendChannelRow,
  channelResultPath,
  existingChannelRunIds,
} from "./channel-storage.mjs";
import {
  aggregateResources,
  extractGatewayResourceMetrics,
  readResourceMetrics,
  rttStats,
} from "./resource-metrics.mjs";
import {
  channelEvidence,
  extractObservedRtt,
  readJson,
  requireNumber,
  requireObject,
  requireString,
  safeRunLabel,
} from "./sample-data.mjs";

const DISCORD_CHANNEL = {
  id: "discord",
  label: "Discord",
  scenario: "discord-canary",
};

function usage() {
  return [
    "Usage: node scripts/import-discord-rtt.mjs <sample-paths.tsv>",
    "  --spec <openclaw@spec>",
    "  --version <version-or-ref>",
    "  [--provider-mode <mock-openai|live-frontier>]",
    "  [--require-pass]",
    "       node scripts/import-discord-rtt.mjs --check-opening <sample-paths.tsv>",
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
    if (arg === "--require-pass") {
      args.requirePass = true;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}\n${usage()}`);
  }
  if (!args.samplesPath || !args.spec || !args.version) {
    throw new Error(usage());
  }
  return args;
}

function validateSummary(value) {
  const summary = requireObject(value, "summary");
  const counts = requireObject(summary.counts, "summary.counts");
  requireString(summary.startedAt, "summary.startedAt");
  requireString(summary.finishedAt, "summary.finishedAt");
  requireNumber(counts.total, "summary.counts.total");
  requireNumber(counts.passed, "summary.counts.passed");
  requireNumber(counts.failed, "summary.counts.failed");
  if (!Array.isArray(summary.scenarios)) {
    throw new Error("summary.scenarios must be an array.");
  }
  return summary;
}

function normalizeEvidenceSummary(value, checkOpening) {
  if (value?.kind !== "openclaw.qa.evidence-summary") {
    return value;
  }
  const evidence = channelEvidence(value, DISCORD_CHANNEL.id, DISCORD_CHANNEL.scenario, checkOpening);
  if (!evidence?.entry) {
    throw new Error("qa evidence missing discord-canary or its selected observation.");
  }
  const { entry, counts } = evidence;
  const generatedAt = requireString(value.generatedAt, "qa evidence generatedAt");
  const result = entry.result;
  const timing = result?.timing;
  if (checkOpening) {
    parseRunBounds(generatedAt, generatedAt);
    // Every attempt contributes to the early-stop decision, including a
    // failed retry when the first failure remains the selected result.
    for (const { result: attempt } of value.entries) {
      if (attempt == null) continue;
      if (attempt.timing !== undefined) requireObject(attempt.timing, "qa evidence discord-canary timing");
      const durations = [attempt.timing?.rttMs, attempt.rttMeasurement?.finalMatchedReplyRttMs];
      if (durations.some((ms) => ms !== undefined && (!Number.isFinite(ms) || ms <= 0))) {
        throw new Error("Discord RTT values must be positive when present.");
      }
      // Discord derives both durations from these same two message timestamps.
      const interval = extractScenarioMeasurement(attempt)?.runBounds.durationMs;
      if (interval !== undefined && durations.some((ms) => ms !== undefined && ms !== interval)) {
        throw new Error("Discord RTT must match the message interval.");
      }
    }
  }
  const rttMs =
    timing && typeof timing === "object" && !Array.isArray(timing) ? timing.rttMs : undefined;
  if (rttMs !== undefined && (typeof rttMs !== "number" || !Number.isFinite(rttMs))) {
    throw new Error("qa evidence discord-canary timing must include finite rttMs when present.");
  }
  return {
    startedAt: generatedAt,
    finishedAt: generatedAt,
    hasRetries: evidence.hasRetries,
    counts,
    scenarios: [
      {
        id: "discord-canary",
        status: result?.status,
        ...(rttMs === undefined ? {} : { rttMs }),
        ...(result?.rttMeasurement === undefined
          ? {}
          : { rttMeasurement: result.rttMeasurement }),
        details: result?.details ?? result?.failure?.reason,
      },
    ],
    credentials: {
      source: entry.execution?.provider?.fixture ?? entry.execution?.provider?.auth,
      role: "ci",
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
        throw new Error(`Invalid sample-paths line ${index + 1}: expected a summary path.`);
      }
      return { summaryPath, observedMessagesPath, resourceMetricsPath };
    });
}

function parseRunBounds(startedAt, finishedAt, positive = false) {
  const startedAtMs = Date.parse(startedAt);
  const finishedAtMs = Date.parse(finishedAt);
  if (!Number.isFinite(startedAtMs) || !Number.isFinite(finishedAtMs) || (positive && finishedAtMs <= startedAtMs)) {
    throw new Error(positive
      ? "discord-canary rttMeasurement must define a positive parseable interval."
      : "Discord RTT sample timestamps must be parseable.");
  }
  return { startedAtMs, finishedAtMs, durationMs: Math.max(0, finishedAtMs - startedAtMs) };
}

function extractScenarioMeasurement(scenario) {
  const measurement = scenario?.rttMeasurement;
  if (measurement === undefined) {
    return undefined;
  }
  requireObject(measurement, "discord-canary rttMeasurement");
  const finalMatchedReplyRttMs = requireNumber(measurement.finalMatchedReplyRttMs, "discord-canary rttMeasurement.finalMatchedReplyRttMs");
  const requestStartedAt = requireString(measurement.requestStartedAt, "discord-canary rttMeasurement.requestStartedAt");
  const responseObservedAt = requireString(measurement.responseObservedAt, "discord-canary rttMeasurement.responseObservedAt");
  const source =
    typeof measurement.source === "string" && measurement.source.trim()
      ? measurement.source
      : "request-to-observed-message";
  return {
    measurement: {
      finalMatchedReplyRttMs: Math.max(0, Math.round(finalMatchedReplyRttMs)),
      requestStartedAt,
      responseObservedAt,
      source,
    },
    runBounds: parseRunBounds(requestStartedAt, responseObservedAt, true),
  };
}

function extractSummaryScenarioRtt(scenario) {
  if (scenario?.status !== "pass") {
    return undefined;
  }
  return typeof scenario.rttMs === "number" && Number.isFinite(scenario.rttMs)
    ? Math.max(0, Math.round(scenario.rttMs))
    : undefined;
}

async function readSample(entry, index, checkOpening) {
  const evidence = await readJson(path.resolve(entry.summaryPath));
  const summary = validateSummary(normalizeEvidenceSummary(evidence, checkOpening));
  const observedMessages = !summary.hasRetries && entry.observedMessagesPath
    ? await readJson(path.resolve(entry.observedMessagesPath))
    : [];
  const resources = entry.resourceMetricsPath
    ? await readResourceMetrics(path.resolve(entry.resourceMetricsPath))
    : undefined;
  const scenario = summary.scenarios.find((item) => item?.id === "discord-canary");
  const extractedMeasurement = extractScenarioMeasurement(scenario);
  const rttMeasurement = extractedMeasurement?.measurement;
  const runBounds =
    extractedMeasurement?.runBounds ?? parseRunBounds(summary.startedAt, summary.finishedAt);
  const summaryRttMs = extractSummaryScenarioRtt(scenario);
  const observedRttMs = extractObservedRtt(
    observedMessages,
    DISCORD_CHANNEL.scenario,
    "discord observed messages",
  );
  const rttMs = rttMeasurement?.finalMatchedReplyRttMs ?? summaryRttMs ?? observedRttMs;
  const rttSource =
    rttMeasurement?.source ??
    (summaryRttMs !== undefined
      ? "summary-rtt"
      : observedRttMs !== undefined
        ? "observed-message"
        : undefined);
  return {
    index,
    summary,
    runBounds,
    // A blocked or skipped retry leaves the initial failure selected, but
    // does not confirm a failure for the purpose of shortening the batch.
    // A reversed observed interval is clamped to zero for historical reports.
    reportedFailure: checkOpening && observedRttMs !== 0 &&
      evidence.kind === "openclaw.qa.evidence-summary" &&
      evidence.entries.every((row) => row.result?.status === "fail"),
    status: scenario?.status === "pass" && rttMs !== undefined ? "pass" : "fail",
    rttMs,
    rttSource,
    rttMeasurement,
    details: scenario?.details,
    durationRttMs:
      rttMeasurement || scenario?.status === "pass" ? runBounds.durationMs : undefined,
    resources: {
      ...(resources ?? {}),
      ...extractGatewayResourceMetrics(summary),
    },
  };
}

function buildRunId(startedAt, spec) {
  return `${startedAt.replaceAll(":", "").replaceAll(".", "")}-${safeRunLabel(spec)}-discord-rtt`;
}

async function main() {
  const argv = process.argv.slice(2);
  const checkOpening = argv.length === 2 && argv[0] === "--check-opening";
  const args = checkOpening ? { samplesPath: argv[1] } : parseArgs(argv);
  const entries = await readSampleEntries(path.resolve(args.samplesPath));
  if (entries.length === 0) {
    throw new Error("No Discord RTT samples to import.");
  }

  const samples = [];
  for (let index = 0; index < entries.length; index += 1) {
    samples.push(await readSample(entries[index], index + 1, checkOpening));
  }
  if (checkOpening) {
    const stop = samples.length === 4 && samples.every((sample) => sample.reportedFailure);
    process.stdout.write(stop ? "stop\n" : "continue\n");
    return;
  }
  const startedAtMs = Math.min(...samples.map((sample) => sample.runBounds.startedAtMs));
  const finishedAtMs = Math.max(...samples.map((sample) => sample.runBounds.finishedAtMs));
  const startedAt = new Date(startedAtMs).toISOString();
  const finishedAt = new Date(finishedAtMs).toISOString();

  const runId = buildRunId(startedAt, args.spec);
  const seen = await existingChannelRunIds(DISCORD_CHANNEL.id);
  if (seen.has(runId)) {
    throw new Error(`Discord RTT run already imported: ${runId}`);
  }

  const warmSamples = samples.flatMap((sample) => (sample.status === "pass" ? [sample.rttMs] : []));
  const failedSamples = samples.length - warmSamples.length;
  const resources = aggregateResources(samples.map((sample) => sample.resources), {
    kind: "process-max-rss",
    scope: "qa-command",
    command: "pnpm openclaw qa discord",
  });
  const resultPath = channelResultPath(DISCORD_CHANNEL.id, runId);
  const result = {
    channel: {
      ...DISCORD_CHANNEL,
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
      status: failedSamples === 0 ? "pass" : "fail",
    },
    mode: {
      providerMode: args.providerMode,
      scenarios: ["discord-canary"],
      credentialSource: samples[0].summary.credentials?.source,
      credentialRole: samples[0].summary.credentials?.role,
    },
    rtt: {
      warmSamples,
      failedSamples,
      sources: [...new Set(samples.filter((sample) => sample.status === "pass").map((sample) => sample.rttSource))],
      ...rttStats(warmSamples),
    },
    ...(resources ? { resources } : {}),
    discord: {
      samples: samples.map((sample) => ({
        index: sample.index,
        status: sample.status,
        ...(sample.rttMs === undefined ? {} : { rttMs: sample.rttMs }),
        ...(sample.rttSource ? { rttSource: sample.rttSource } : {}),
        ...(sample.rttMeasurement ? { rttMeasurement: sample.rttMeasurement } : {}),
        ...(sample.durationRttMs === undefined ? {} : { durationRttMs: sample.durationRttMs }),
        ...(sample.details ? { details: sample.details } : {}),
        ...(sample.resources ? { resources: sample.resources } : {}),
      })),
    },
    artifacts: {
      resultPath,
    },
  };

  if (args.requirePass && result.run.status !== "pass") {
    throw new Error(`Discord RTT run failed: ${runId}`);
  }

  await fs.mkdir(path.dirname(resultPath), { recursive: true });
  await fs.writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`);
  await appendChannelRow(DISCORD_CHANNEL.id, result);
  process.stdout.write(`imported ${runId}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
