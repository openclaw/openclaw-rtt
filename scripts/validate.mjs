import { readChannelRows } from "./channel-storage.mjs";
import { readChannelRttRows } from "./read-channel-rtt-rows.mjs";
import { readAllSurfaceRows } from "./surface-storage.mjs";
import { GATEWAY_RSS_METRIC_NAMES } from "./resource-metrics.mjs";

function assertRun(row, label, target) {
  if (typeof row !== "object" || row === null) {
    throw new Error(`${label} must be an object`);
  }
  if (target) {
    for (const field of ["id", "label", "scenario"]) {
      if (typeof row[target]?.[field] !== "string") {
        throw new Error(`${label} missing ${target}.${field}`);
      }
    }
  }
  if (typeof row.package?.spec !== "string") throw new Error(`${label} missing package.spec`);
  if (typeof row.package?.version !== "string") throw new Error(`${label} missing package.version`);
  if (typeof row.run?.id !== "string") throw new Error(`${label} missing run.id`);
  if (row.run.status !== "pass" && row.run.status !== "fail") {
    throw new Error(`${label} has invalid run.status`);
  }
}

function assertSamples(row, label) {
  if (!Array.isArray(row.rtt?.warmSamples)) {
    throw new Error(`${label} missing rtt.warmSamples`);
  }
  if (!row.rtt.warmSamples.every(Number.isFinite)) {
    throw new Error(`${label} has invalid rtt.warmSamples`);
  }
}

const RESOURCE_METRICS = ["maxRssKb", "elapsedSeconds", ...GATEWAY_RSS_METRIC_NAMES];

function assertRttSources(row, label) {
  if (row.rtt?.sources === undefined) {
    return;
  }
  if (
    !Array.isArray(row.rtt.sources) ||
    row.rtt.sources.some((source) => typeof source !== "string" || !source.trim())
  ) {
    throw new Error(`${label} has invalid rtt.sources`);
  }
}

function assertResources(row, label) {
  if (row.resources === undefined) {
    return;
  }
  if (typeof row.resources !== "object" || row.resources === null || Array.isArray(row.resources)) {
    throw new Error(`${label} has invalid resources`);
  }
  for (const metric of RESOURCE_METRICS) {
    const samplesName = `${metric}Samples`;
    const samples = row.resources[samplesName];
    if (
      samples !== undefined &&
      (!Array.isArray(samples) ||
        samples.some((sample) => typeof sample !== "number" || !Number.isFinite(sample)))
    ) {
      throw new Error(`${label} has invalid resources.${samplesName}`);
    }
  }
  if (row.resources.measurement !== undefined) {
    if (
      typeof row.resources.measurement !== "object" ||
      row.resources.measurement === null ||
      Array.isArray(row.resources.measurement)
    ) {
      throw new Error(`${label} has invalid resources.measurement`);
    }
    for (const fieldName of ["kind", "scope", "command"]) {
      const value = row.resources.measurement[fieldName];
      if (value !== undefined && typeof value !== "string") {
        throw new Error(`${label} has invalid resources.measurement.${fieldName}`);
      }
    }
  }
  for (const metricName of RESOURCE_METRICS) {
    const stats = row.resources[metricName];
    if (stats === undefined) {
      continue;
    }
    if (typeof stats !== "object" || stats === null || Array.isArray(stats)) {
      throw new Error(`${label} has invalid resources.${metricName}`);
    }
    for (const statName of ["avg", "p50", "p95", "max"]) {
      const value = stats[statName];
      if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) {
        throw new Error(`${label} has invalid resources.${metricName}.${statName}`);
      }
    }
  }
}

function assertPolling(row, index) {
  if (row.polling !== undefined) {
    if (typeof row.polling !== "object" || row.polling === null || Array.isArray(row.polling)) {
      throw new Error(`Channel RTT row ${index} has invalid polling`);
    }
    if (
      row.polling.attemptSamples !== undefined &&
      (!Array.isArray(row.polling.attemptSamples) ||
        row.polling.attemptSamples.some(
          (sample) => !Number.isInteger(sample) || sample < 1,
        ))
    ) {
      throw new Error(`Channel RTT row ${index} has invalid polling.attemptSamples`);
    }
    const retryCount = row.polling.retryCount;
    if (retryCount !== undefined && (!Number.isInteger(retryCount) || retryCount < 0)) {
      throw new Error(`Channel RTT row ${index} has invalid polling.retryCount`);
    }
    const maxAttempts = row.polling.maxAttempts;
    if (maxAttempts !== undefined && (!Number.isInteger(maxAttempts) || maxAttempts < 1)) {
      throw new Error(`Channel RTT row ${index} has invalid polling.maxAttempts`);
    }
  }
}

function validateRows(rows, family, target) {
  const seen = new Set();
  rows.forEach((row, index) => {
    const label = family === "RTT" ? `row ${index + 1}` : `${family} row ${index + 1}`;
    assertRun(row, label, target);
    if (target === "channel") assertPolling(row, index + 1);
    if (
      target === "surface" &&
      row.surface.id === "rpc" &&
      (row.surface.scenario === "channel-rtt-backfill" || row.mode?.source === "channel-rtt-backfill")
    ) {
      throw new Error(`${label}: RPC rows must use native Gateway measurements`);
    }
    if (family === "RTT") {
      if (row.rtt?.warmSamples !== undefined && !Array.isArray(row.rtt.warmSamples)) {
        throw new Error(`${label} has invalid rtt.warmSamples`);
      }
    } else {
      assertSamples(row, label);
    }
    assertRttSources(row, label);
    assertResources(row, label);
    if (seen.has(row.run.id)) {
      throw new Error(`duplicate ${family} run id: ${row.run.id}`);
    }
    seen.add(row.run.id);
  });
  process.stdout.write(`ok: ${rows.length} ${family} rows\n`);
}

async function main() {
  validateRows(await readChannelRows("telegram"), "RTT");
  validateRows(await readChannelRows("discord"), "Discord RTT");
  validateRows(await readChannelRttRows(), "Channel RTT", "channel");
  validateRows(await readAllSurfaceRows(), "Surface RTT", "surface");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
