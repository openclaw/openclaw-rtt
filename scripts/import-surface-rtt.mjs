import fs from "node:fs/promises";
import path from "node:path";
import { quantile } from "./resource-metrics.mjs";
import {
  buildRunId,
  readJson,
  requireNumber,
  requireObject,
  requireString,
  sampleResources,
  summarizeSamples,
} from "./sample-data.mjs";
import {
  appendSurfaceRow,
  existingSurfaceRunIds,
  surfaceResultPath,
} from "./surface-storage.mjs";
import { resolveSurfaceRttSurface } from "./surface-rtt-config.mjs";

function usage() {
  return [
    "Usage: node scripts/import-surface-rtt.mjs <sample-paths.tsv>",
    "   or: node scripts/import-surface-rtt.mjs --artifact-root <dir>",
    "  --surface <rpc|control-ui>",
    "  --spec <openclaw@spec>",
    "  --version <version-or-ref>",
    "  [--provider-mode <mock-openai|live-frontier>]",
    "  [--scenario <scenario-id>]",
    "  [--require-pass]",
    "",
    "sample-paths.tsv columns: summaryPath [resourceMetricsPath] [performanceEventsPath]",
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
    if (arg === "--surface") {
      args.surfaceId = argv[(index += 1)];
      continue;
    }
    if (arg === "--artifact-root") {
      args.artifactRoot = argv[(index += 1)];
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
  if (args.samplesPath && args.artifactRoot) {
    throw new Error("--artifact-root is mutually exclusive with sample-paths TSV input.");
  }
  if (
    (!args.samplesPath && !args.artifactRoot) ||
    !args.surfaceId ||
    !args.spec ||
    !args.version
  ) {
    throw new Error(usage());
  }
  return args;
}

function validateSummary(value) {
  const summary = requireObject(value, "summary");
  const run = summary.run && typeof summary.run === "object" ? summary.run : summary;
  requireString(run.startedAt, "summary startedAt");
  requireString(run.finishedAt, "summary finishedAt");
  if (!Array.isArray(summary.scenarios)) {
    throw new Error("summary.scenarios must be an array.");
  }
  const counts = requireObject(summary.counts, "summary.counts");
  requireNumber(counts.total, "summary.counts.total");
  requireNumber(counts.passed, "summary.counts.passed");
  requireNumber(counts.failed, "summary.counts.failed");
  return { ...summary, startedAt: run.startedAt, finishedAt: run.finishedAt };
}

async function readSampleEntries(samplesPath) {
  const text = await fs.readFile(samplesPath, "utf8");
  return text
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((line, index) => {
      const [summaryPath, resourceMetricsPath, performanceEventsPath] = line.split("\t");
      if (!summaryPath) {
        throw new Error(`Invalid sample-paths line ${index + 1}: expected summary path.`);
      }
      return { summaryPath, resourceMetricsPath, performanceEventsPath };
    });
}

async function requireArtifactFile(sampleDir, filename) {
  const pathname = path.join(sampleDir, filename);
  let stat;
  try {
    stat = await fs.stat(pathname);
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error(`Missing ${filename} under ${sampleDir}.`);
    }
    throw error;
  }
  if (!stat.isFile()) {
    throw new Error(`Expected ${filename} to be a file under ${sampleDir}.`);
  }
  return pathname;
}

async function readArtifactEntries(artifactRoot, surfaceId) {
  const entries = await fs.readdir(artifactRoot, { withFileTypes: true });
  const sampleDirs = entries
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("sample-"))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right, "en", { numeric: true }));
  if (sampleDirs.length === 0) {
    throw new Error(`No surface RTT samples found under ${artifactRoot}.`);
  }

  const samples = [];
  for (const sampleName of sampleDirs) {
    const sampleDir = path.join(artifactRoot, sampleName);
    samples.push({
      summaryPath: await requireArtifactFile(sampleDir, "qa-suite-summary.json"),
      resourceMetricsPath: await requireArtifactFile(sampleDir, "resource-metrics.env"),
      ...(surfaceId === "control-ui"
        ? {
            performanceEventsPath: await requireArtifactFile(
              sampleDir,
              "control-ui-events.json",
            ),
          }
        : {}),
    });
  }
  return samples;
}

function selectScenario(summary, scenarioId) {
  const scenario =
    summary.scenarios.find((item) => item?.id === scenarioId) ??
    summary.scenarios.find((item) => item?.name === scenarioId || item?.title === scenarioId);
  if (!scenario) {
    const available = summary.scenarios
      .map((item) => item?.id ?? item?.name ?? item?.title)
      .filter(Boolean)
      .join(", ");
    throw new Error(`summary missing scenario ${scenarioId}; available: ${available || "<none>"}`);
  }
  return scenario;
}

function normalizeMeasurement(value, fallbackSource) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  const rttMs =
    typeof value.finalMatchedReplyRttMs === "number"
      ? value.finalMatchedReplyRttMs
      : typeof value.durationMs === "number"
        ? value.durationMs
        : typeof value.rttMs === "number"
          ? value.rttMs
          : undefined;
  if (typeof rttMs !== "number" || !Number.isFinite(rttMs)) {
    return undefined;
  }
  const source =
    typeof value.source === "string" && value.source.trim() ? value.source : fallbackSource;
  return {
    rttMs: Math.max(0, Math.round(rttMs)),
    measurement: {
      finalMatchedReplyRttMs: Math.max(0, Math.round(rttMs)),
      ...(typeof value.requestStartedAt === "string"
        ? { requestStartedAt: value.requestStartedAt }
        : {}),
      ...(typeof value.responseObservedAt === "string"
        ? { responseObservedAt: value.responseObservedAt }
        : {}),
      ...(typeof value.method === "string" ? { method: value.method } : {}),
      source,
    },
    source,
  };
}

function extractJsonDetailsMeasurement(scenario, fallbackSource) {
  if (typeof scenario.details !== "string") {
    return undefined;
  }
  try {
    const parsed = JSON.parse(scenario.details);
    return (
      normalizeMeasurement(parsed.rttMeasurement, fallbackSource) ??
      normalizeMeasurement(parsed.surfaceRttMeasurement, fallbackSource) ??
      normalizeMeasurement(parsed.controlUiRttMeasurement, fallbackSource)
    );
  } catch {
    return undefined;
  }
}

function extractSummaryMeasurement(summary, scenario, surfaceId) {
  const fallbackSource = surfaceId === "control-ui" ? "control-ui-performance" : "gateway-rpc";
  return (
    normalizeMeasurement(scenario.rttMeasurement, fallbackSource) ??
    normalizeMeasurement(scenario.surfaceRttMeasurement, fallbackSource) ??
    normalizeMeasurement(scenario.controlUiRttMeasurement, fallbackSource) ??
    extractJsonDetailsMeasurement(scenario, fallbackSource) ??
    normalizeMeasurement(summary.surfaceRttMeasurement, fallbackSource) ??
    normalizeMeasurement(summary.metrics?.surfaceRttMeasurement, fallbackSource)
  );
}

function normalizePerformanceEvents(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (Array.isArray(value?.events)) {
    return value.events;
  }
  if (Array.isArray(value?.eventLog)) {
    return value.eventLog;
  }
  if (Array.isArray(value?.eventLogBuffer)) {
    return value.eventLogBuffer;
  }
  return [];
}

async function extractPerformanceMeasurement(pathname, surfaceId) {
  if (!pathname) {
    return undefined;
  }
  const events = normalizePerformanceEvents(await readJson(path.resolve(pathname)));
  const matching = events
    .map((event) => ({
      event: event?.event,
      payload: event?.payload && typeof event.payload === "object" ? event.payload : event,
    }))
    .filter(({ event, payload }) => {
      if (surfaceId === "control-ui") {
        return (
          event === "control-ui.rtt" ||
          event === "control-ui.rpc" ||
          event === "control-ui.tab.visible" ||
          event === "control-ui.refresh"
        );
      }
      return event === "control-ui.rpc" || payload?.kind === "gateway-rpc";
    })
    .flatMap(({ event, payload }) => {
      const durationMs = payload?.durationMs;
      if (typeof durationMs !== "number" || !Number.isFinite(durationMs)) {
        return [];
      }
      if (payload?.ok === false) {
        return [];
      }
      return [
        {
          rttMs: Math.max(0, Math.round(durationMs)),
          measurement: {
            finalMatchedReplyRttMs: Math.max(0, Math.round(durationMs)),
            ...(typeof payload.method === "string" ? { method: payload.method } : {}),
            source: event ?? (surfaceId === "control-ui" ? "control-ui-performance" : "gateway-rpc"),
          },
          source: event ?? (surfaceId === "control-ui" ? "control-ui-performance" : "gateway-rpc"),
        },
      ];
    });
  if (matching.length === 0) {
    return undefined;
  }
  const values = matching.map((entry) => entry.rttMs).sort((left, right) => left - right);
  const p50 = quantile(values, 0.5);
  return {
    rttMs: p50,
    measurement: {
      finalMatchedReplyRttMs: p50,
      source: matching[0].source,
    },
    source: matching[0].source,
  };
}

async function readSample(entry, index, surfaceId, scenarioId) {
  const summary = validateSummary(await readJson(path.resolve(entry.summaryPath)));
  const scenario = selectScenario(summary, scenarioId);
  const measurement =
    extractSummaryMeasurement(summary, scenario, surfaceId) ??
    (await extractPerformanceMeasurement(entry.performanceEventsPath, surfaceId));
  return {
    index,
    summary,
    ...(await sampleResources(entry.resourceMetricsPath, summary)),
    scenario: {
      details: scenario.details,
      id: scenario.id ?? scenarioId,
      rttMs: measurement?.rttMs,
      rttMeasurement: measurement?.measurement,
      rttSource: measurement?.source,
      status: scenario.status === "pass" && measurement?.rttMs !== undefined ? "pass" : "fail",
      title: scenario.title ?? scenario.name,
    },
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const surface = resolveSurfaceRttSurface(args.surfaceId);
  const scenarioId = args.scenario ?? surface.defaultScenario;
  const entries = args.artifactRoot
    ? await readArtifactEntries(path.resolve(args.artifactRoot), surface.id)
    : await readSampleEntries(path.resolve(args.samplesPath));
  if (entries.length === 0) {
    throw new Error("No surface RTT samples to import.");
  }

  const samples = [];
  for (let index = 0; index < entries.length; index += 1) {
    samples.push(await readSample(entries[index], index + 1, surface.id, scenarioId));
  }

  const sampleRunBounds = samples.map((sample) => {
    const startedAtMs = Date.parse(sample.summary.startedAt);
    const finishedAtMs = Date.parse(sample.summary.finishedAt);
    if (
      !Number.isFinite(startedAtMs) ||
      !Number.isFinite(finishedAtMs) ||
      finishedAtMs < startedAtMs
    ) {
      throw new Error(`Surface RTT sample ${sample.index} timestamps must form a valid interval.`);
    }
    return { startedAtMs, finishedAtMs };
  });
  const startedAtMs = Math.min(...sampleRunBounds.map((bounds) => bounds.startedAtMs));
  const finishedAtMs = Math.max(...sampleRunBounds.map((bounds) => bounds.finishedAtMs));
  const startedAt = new Date(startedAtMs).toISOString();
  const finishedAt = new Date(finishedAtMs).toISOString();

  const runId = buildRunId(startedAt, surface.id, scenarioId, args.spec);
  const seen = await existingSurfaceRunIds(surface.id);
  if (seen.has(runId)) {
    throw new Error(`Surface RTT run already imported: ${runId}`);
  }

  const stats = summarizeSamples(samples, surface.command);
  const resultPath = surfaceResultPath(surface.id, runId);
  const result = {
    surface: {
      id: surface.id,
      label: surface.label,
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
      source: "surface-import",
    },
    rtt: stats.rtt,
    resources: stats.resources,
    samples: stats.samples,
    artifacts: {
      resultPath,
    },
  };

  if (args.requirePass && result.run.status !== "pass") {
    throw new Error(`Surface RTT run failed: ${runId}`);
  }

  await fs.mkdir(path.dirname(resultPath), { recursive: true });
  await fs.writeFile(resultPath, `${JSON.stringify(result, null, 2)}\n`);
  await appendSurfaceRow(surface.id, result);
  process.stdout.write(`imported ${runId}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
