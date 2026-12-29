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

function validId(id) {
  return typeof id === "string" && id.trim() !== "";
}

function isOpeningEvidence(summary, anchor, selected) {
  const { entries, occurrences } = summary;
  // Slim omits execution details but retains all occurrences and results.
  if (!["full", "slim"].includes(summary.evidenceMode) ||
      entries.length < 1 || entries.length > 2 || occurrences.length !== entries.length + 1 ||
      anchor.parentCell.executionKind !== "flow" || anchor.retryOf !== null ||
      anchor.terminalStatus !== null || occurrences.some((item) => item.childOccurrenceIds !== undefined)) {
    return false;
  }
  const observations = occurrences.filter((item) => item !== anchor);
  for (const attempt of observations) {
    const rows = entries.filter((item) => item?.binding?.occurrenceId === attempt.id);
    const [row] = rows;
    if (rows.length !== 1 || row.test?.id !== anchor.parentCell.scenarioId ||
        row.test.kind !== "qa-scenario" || row.binding.assertionId !== null ||
        row.effective !== (attempt === selected) || !belongsTo(attempt, anchor) ||
        !["pass", "fail", "blocked", "skipped"].includes(attempt.terminalStatus) ||
        attempt.terminalStatus !== row.result?.status || !Array.isArray(attempt.receipts) ||
        !validId(row.binding.receiptId) ||
        attempt.receipts.filter((receipt) => receipt?.id === row.binding.receiptId).length !== 1) {
      return false;
    }
  }
  const first = observations.find((attempt) => attempt.retryOf === null);
  if (!first) return false;
  if (observations.length === 1) return first === selected;
  const retry = observations.find((attempt) => attempt.retryOf === first.id);
  return first.terminalStatus === "fail" && retry !== undefined &&
    selected === (retry.terminalStatus === "pass" ? retry : first);
}

function belongsTo(observation, anchor) {
  return observation?.scenario?.kind === "observation" &&
    observation.scenario.instanceOccurrenceId === anchor.id &&
    observation.parentCell?.scenarioId === anchor.parentCell.scenarioId &&
    observation.parentCell.channel === anchor.parentCell.channel &&
    observation.parentCell.executionKind === anchor.parentCell.executionKind;
}

export function channelEvidence(summary, channel, scenarioId, checkOpening = false) {
  const { entries, occurrences, schemaVersion } = summary;
  if (!Array.isArray(entries)) return undefined;
  if (schemaVersion !== 3) {
    if (checkOpening && (schemaVersion !== 2 || entries.length !== 1)) return undefined;
    const entry = entries.find((item) => item?.test?.id === scenarioId);
    const passed = entries.filter((item) => item?.result?.status === "pass").length;
    return { entry, counts: { total: entries.length, passed, failed: entries.length - passed } };
  }

  if (!Array.isArray(occurrences) || occurrences.some((item) => !validId(item?.id)) ||
      new Set(occurrences.map((item) => item.id)).size !== occurrences.length) {
    return undefined;
  }
  const anchors = occurrences.filter((item) => item.scenario?.kind === "instance" &&
    item.parentCell?.scenarioId === scenarioId && item.parentCell.channel === channel);
  if (anchors.length !== 1) return undefined;
  const [anchor] = anchors;
  const selected = occurrences.find((item) => item.id === anchor.scenario.resultOccurrenceId);
  if (!belongsTo(selected, anchor) || occurrences.some((item) =>
    Array.isArray(item.childOccurrenceIds) && item.childOccurrenceIds.includes(anchor.id))) {
    return undefined;
  }
  const rows = entries.filter((item) => item?.binding?.occurrenceId === selected.id);
  const [entry] = rows;
  if (rows.length !== 1 || entry.test?.id !== scenarioId || entry.effective !== true ||
      !selected.terminalStatus || selected.terminalStatus !== entry.result?.status) return undefined;
  if (checkOpening && !isOpeningEvidence(summary, anchor, selected)) return undefined;
  const passed = selected.terminalStatus === "pass" ? 1 : 0;
  // Observed messages only carry a scenario ID. A previous attempt may have
  // received a reply and then failed a later assertion.
  const hasRetries = selected.retryOf !== null || occurrences.some((item) =>
    item !== selected && item.scenario?.instanceOccurrenceId === anchor.id);
  return { entry, hasRetries, counts: { total: 1, passed, failed: 1 - passed } };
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
