import fs from "node:fs/promises";
import path from "node:path";
import {
  aggregateResources,
  extractGatewayResourceMetrics,
  numericStats,
  rttStats,
} from "./resource-metrics.mjs";

export function requireObject(value, label) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value;
}

export function requireString(value, label) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string.`);
  }
  return value;
}

export function requireNumber(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number.`);
  }
  return value;
}

export function safeRunLabel(input) {
  return input.replace(/[^a-zA-Z0-9.-]+/gu, "_").replace(/^_+|_+$/gu, "");
}

export async function readJson(pathname) {
  return JSON.parse(await fs.readFile(pathname, "utf8"));
}

export function extractObservedRtt(observedMessages, scenarioId, label = "observed messages") {
  if (!Array.isArray(observedMessages)) {
    throw new Error(`${label} must be an array.`);
  }
  const matched = observedMessages.find(
    (message) =>
      message?.scenarioId === scenarioId &&
      message?.matchedScenario === true &&
      typeof message.triggerTimestamp === "string" &&
      typeof message.timestamp === "string",
  );
  if (!matched) {
    return undefined;
  }
  const sentAtMs = Date.parse(matched.triggerTimestamp);
  const repliedAtMs = Date.parse(matched.timestamp);
  if (!Number.isFinite(sentAtMs) || !Number.isFinite(repliedAtMs)) {
    return undefined;
  }
  return Math.max(0, repliedAtMs - sentAtMs);
}

async function readResourceMetrics(pathname) {
  if (!pathname) {
    return {};
  }
  const text = await fs.readFile(path.resolve(pathname), "utf8");
  const metrics = {};
  for (const line of text.split("\n")) {
    const [key, value] = line.split("=");
    if (!key || value === undefined) {
      continue;
    }
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      metrics[key] = numeric;
    }
  }
  return metrics;
}

function readAttemptCount(value) {
  if (value === undefined) {
    return 1;
  }
  if (!Number.isInteger(value) || value < 1) {
    throw new Error("resource metrics attempts must be a positive integer.");
  }
  return value;
}

export async function sampleResources(pathname, summary) {
  const metrics = await readResourceMetrics(pathname);
  return {
    attempts: readAttemptCount(metrics.attempts),
    resources: {
      ...(metrics.max_rss_kb === undefined ? {} : { maxRssKb: metrics.max_rss_kb }),
      ...(metrics.elapsed_seconds === undefined ? {} : { elapsedSeconds: metrics.elapsed_seconds }),
      ...extractGatewayResourceMetrics(summary),
    },
  };
}

export function buildRunId(startedAt, targetId, scenarioId, spec) {
  return [
    startedAt.replaceAll(":", "").replaceAll(".", ""),
    safeRunLabel(spec),
    safeRunLabel(targetId),
    safeRunLabel(scenarioId),
    "rtt",
  ].join("-");
}

export function summarizeSamples(samples, command) {
  const passing = samples.filter((sample) => sample.scenario.status === "pass");
  const warmSamples = passing.map((sample) => sample.scenario.rttMs);
  const attemptSamples = samples.map((sample) => sample.attempts);
  const measurement = { kind: "process-max-rss", scope: "qa-command", command };
  return {
    polling: {
      attemptSamples,
      retryCount: attemptSamples.reduce((total, attempts) => total + (attempts - 1), 0),
      maxAttempts: Math.max(...attemptSamples),
    },
    rtt: {
      warmSamples,
      failedSamples: samples.length - passing.length,
      sources: [...new Set(passing.map((sample) => sample.scenario.rttSource).filter(Boolean))],
      ...rttStats(warmSamples),
    },
    resources: aggregateResources(samples.map((sample) => sample.resources), measurement) ?? {
      measurement,
      maxRssKbSamples: [],
      elapsedSecondsSamples: [],
      maxRssKb: numericStats([]),
      elapsedSeconds: numericStats([]),
    },
    samples: samples.map((sample) => ({
      index: sample.index,
      status: sample.scenario.status,
      attempts: sample.attempts,
      ...(sample.scenario.rttMs === undefined ? {} : { rttMs: sample.scenario.rttMs }),
      ...(sample.scenario.rttSource ? { rttSource: sample.scenario.rttSource } : {}),
      ...(sample.scenario.rttMeasurement ? { rttMeasurement: sample.scenario.rttMeasurement } : {}),
      ...(sample.resources.maxRssKb === undefined ? {} : { maxRssKb: sample.resources.maxRssKb }),
      ...(sample.resources.elapsedSeconds === undefined
        ? {}
        : { elapsedSeconds: sample.resources.elapsedSeconds }),
      ...(sample.scenario.details ? { details: sample.scenario.details } : {}),
    })),
  };
}
