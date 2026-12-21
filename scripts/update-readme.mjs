import fs from "node:fs/promises";
import { listChannelRttChannels } from "./channel-rtt-config.mjs";
import { readChannelRttRows } from "./read-channel-rtt-rows.mjs";
import { compareStartedAt, readChannelRows } from "./channel-storage.mjs";
import {
  compareOpenClawVersions,
  isOpenClawReleaseSpec,
} from "./openclaw-version.mjs";
import { readAllSurfaceRows } from "./surface-storage.mjs";
import {
  channelReleaseSkipReason,
  discordReleaseGapReason,
} from "./release-gap-reasons.mjs";

const README_PATH = "README.md";
const LATEST_MAIN_START = "<!-- latest-main:start -->";
const LATEST_MAIN_END = "<!-- latest-main:end -->";
const RELEASE_START = "<!-- release-sweep:start -->";
const RELEASE_END = "<!-- release-sweep:end -->";
const RELEASE_COVERAGE_START = "<!-- release-coverage:start -->";
const RELEASE_COVERAGE_END = "<!-- release-coverage:end -->";
const DISCORD_RELEASE_START = "<!-- discord-release-sweep:start -->";
const DISCORD_RELEASE_END = "<!-- discord-release-sweep:end -->";
const SLACK_RELEASE_START = "<!-- slack-release-sweep:start -->";
const SLACK_RELEASE_END = "<!-- slack-release-sweep:end -->";
const WHATSAPP_RELEASE_START = "<!-- whatsapp-release-sweep:start -->";
const WHATSAPP_RELEASE_END = "<!-- whatsapp-release-sweep:end -->";
const SURFACE_LATEST_START = "<!-- surface-latest:start -->";
const SURFACE_LATEST_END = "<!-- surface-latest:end -->";
const SURFACE_RELEASE_COVERAGE_START = "<!-- surface-release-coverage:start -->";
const SURFACE_RELEASE_COVERAGE_END = "<!-- surface-release-coverage:end -->";
const MAIN_SPEC = "openclaw@main";
const RELEASE_COVERAGE_CHANNELS = ["Telegram", "Discord", "Slack", "WhatsApp"];
const SURFACE_COVERAGE_SURFACES = ["RPC", "Control UI"];
const RELEASE_COVERAGE_TARGETS = [...RELEASE_COVERAGE_CHANNELS, ...SURFACE_COVERAGE_SURFACES];
const CHANNEL_CONFIG_BY_LABEL = new Map(
  listChannelRttChannels().map((channel) => [channel.label, channel]),
);
const RELEASE_COVERAGE_MIN_VERSION = "2026.4.24";
const SURFACE_RELEASE_COVERAGE_MIN_VERSIONS = new Map([
  ["RPC", "2026.5.28-beta.1"],
  ["Control UI", "2026.6.1-beta.3"],
]);
const UPDATE_LATEST_MAIN_ONLY = process.argv.includes("--latest-main-only");

function formatMs(value) {
  return typeof value === "number" ? `\`${Math.round(value).toLocaleString("en-US")}ms\`` : "-";
}

function formatRssKb(value) {
  return typeof value === "number"
    ? `\`${Math.round(value / 1024).toLocaleString("en-US")}MB\``
    : "n/a";
}

function formatVersion(value) {
  return /^[0-9a-f]{40}$/u.test(value) ? value.slice(0, 10) : value;
}

function escapeMarkdownTableCell(value) {
  return value.replaceAll("|", "\\|");
}

function latestMainRow({ label, row, rssP50 = "n/a", rssP95 = "n/a", status = "missing" }) {
  if (!row) {
    return `| ${label} | n/a | n/a | n/a | n/a | ${status} |`;
  }
  return [
    `| ${label}`,
    formatMs(row.rtt.p50Ms),
    formatMs(row.rtt.p95Ms),
    rssP50,
    rssP95,
    `${escapeMarkdownTableCell(status)} |`,
  ].join(" | ");
}

function latestStartedAt(rows) {
  return rows
    .filter(Boolean)
    .map((row) => row.run.startedAt)
    .sort()
    .at(-1);
}

function latestRow(rows) {
  return [...rows].sort(compareStartedAt).at(-1);
}

function hasRttMetric(row) {
  return typeof row?.rtt?.p50Ms === "number" || typeof row?.rtt?.p95Ms === "number";
}

function hasRssMetric(row) {
  return (
    typeof row?.resources?.maxRssKb?.p50 === "number" ||
    typeof row?.resources?.maxRssKb?.p95 === "number"
  );
}

function latestReleaseSummaryRow(rows) {
  const latest = latestRow(rows);
  if (!latest) {
    return undefined;
  }
  const rttRow = latestRow(rows.filter(hasRttMetric)) ?? latest;
  const rssRow = latestRow(rows.filter(hasRssMetric)) ?? latest;
  return {
    ...latest,
    rtt: rttRow.rtt,
    resources: rssRow.resources,
  };
}

function versionAndRef(value) {
  const formatted = formatVersion(value);
  const [version, ref] = formatted.split("+", 2);
  if (ref) {
    return `\`${version}\` / \`${ref}\``;
  }
  return `\`${formatted}\``;
}

function latestRunSummary(rows) {
  const row = latestRow(rows);
  return `Latest imported channel run: \`${row.run.startedAt}\` · latest ${versionAndRef(row.package.version)}`;
}

function dashboardOrder(labels) {
  const rank = new Map(labels.map((label, index) => [label, index]));
  return (a, b) =>
    (rank.get(a.label) ?? labels.length) - (rank.get(b.label) ?? labels.length) ||
    String(a.label).localeCompare(String(b.label));
}

function mainEntryStatus(row, latest, success) {
  if (!latest) {
    return "missing: no imported run";
  }
  const latestFailed = latest.run?.status !== "pass";
  if (latestFailed && latest.run?.id !== row?.run?.id) {
    return `stale: latest failed; showing last pass (${releaseFailureReason(latest)})`;
  }
  if (row?.run?.status !== "pass") {
    return releaseFailureReason(row);
  }
  return success;
}

function mainDashboardEntry(label, scenario, rows, success = "ok") {
  const latest = latestRow(rows);
  const row = latestRow(rows.filter((item) => item.run.status === "pass")) ?? latest;
  return {
    label,
    scenario,
    row,
    latest,
    rssP50: formatRssKb(row?.resources?.maxRssKb?.p50),
    rssP95: formatRssKb(row?.resources?.maxRssKb?.p95),
    status: mainEntryStatus(row, latest, success),
  };
}

function mainSurfaceDashboardRows(rows) {
  const main = rows.filter((row) => row.package.spec === MAIN_SPEC);
  const groups = Map.groupBy(main, (row) => row.surface.id);
  return [...groups.values()]
    .map((group) => {
      const { id, label, scenario } = group[0].surface;
      const success = id === "rpc" ? "ok: gateway RPC" : id === "control-ui" ? "ok: browser/Gateway" : "ok";
      return mainDashboardEntry(label, scenario, group, success);
    })
    .sort(dashboardOrder(SURFACE_COVERAGE_SURFACES));
}

function mainDashboardRows(telegramRows, discordRows, channelRows) {
  const groups = Map.groupBy(
    channelRows.filter((row) => row.package.spec === MAIN_SPEC),
    (row) => `${row.channel.id}\0${row.channel.scenario}`,
  );
  const byLabel = dashboardOrder(RELEASE_COVERAGE_CHANNELS);
  return [
    mainDashboardEntry("Telegram", CHANNEL_CONFIG_BY_LABEL.get("Telegram").defaultScenario, telegramRows),
    mainDashboardEntry("Discord", "discord-canary", discordRows),
    ...[...groups.values()].map((group) => {
      const { label, scenario } = group[0].channel;
      return mainDashboardEntry(label, scenario, group);
    }),
  ].sort((a, b) => byLabel(a, b) || String(a.scenario).localeCompare(String(b.scenario)));
}

function mainTableFor(telegramRows, discordRows, channelRows) {
  const tableRows = mainDashboardRows(telegramRows, discordRows, channelRows);
  const rows = tableRows.flatMap((entry) => [entry.row, entry.latest]).filter(Boolean);
  if (rows.length === 0) {
    return [
      LATEST_MAIN_START,
      "",
      "No `openclaw@main` run has been imported yet.",
      "",
      LATEST_MAIN_END,
    ].join("\n");
  }
  return [
    LATEST_MAIN_START,
    "",
    latestRunSummary(rows),
    "",
    "| Channel | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |",
    "|---|---:|---:|---:|---:|---|",
    ...tableRows.map((row) => latestMainRow(row)),
    "",
    LATEST_MAIN_END,
  ].join("\n");
}

function surfaceLatestTableFor(surfaceRows) {
  const tableRows = mainSurfaceDashboardRows(surfaceRows);
  const rows = tableRows.flatMap((entry) => [entry.row, entry.latest]).filter(Boolean);
  if (rows.length === 0) {
    return [
      SURFACE_LATEST_START,
      "",
      "No `openclaw@main` surface RTT run has been imported yet.",
      "",
      SURFACE_LATEST_END,
    ].join("\n");
  }
  return [
    SURFACE_LATEST_START,
    "",
    `Latest imported surface run: \`${latestStartedAt(rows)}\` · latest ${versionAndRef(latestRow(rows).package.version)}`,
    "",
    "| Surface | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |",
    "|---|---:|---:|---:|---:|---|",
    ...tableRows.map((row) => latestMainRow(row)),
    "",
    SURFACE_LATEST_END,
  ].join("\n");
}

function releaseRowByVersion(rows) {
  const byVersion = Map.groupBy(
    rows.filter((row) => isOpenClawReleaseSpec(row.package.spec)),
    (row) => row.package.version,
  );
  return new Map([...byVersion].map(([version, group]) => [version, latestReleaseSummaryRow(group)]));
}

function releaseVersionAxis(...rowGroups) {
  const versions = rowGroups.flat()
    .filter((row) => isOpenClawReleaseSpec(row.package.spec))
    .map((row) => row.package.version);
  return [...new Set(versions)]
    .filter((version) => compareOpenClawVersions(version, RELEASE_COVERAGE_MIN_VERSION) >= 0)
    .sort((left, right) => compareOpenClawVersions(right, left));
}

function releaseTableVersions(rowsByVersion, versionAxis) {
  const earlier = [...rowsByVersion.keys()]
    .filter((version) => compareOpenClawVersions(version, RELEASE_COVERAGE_MIN_VERSION) < 0)
    .sort((left, right) => compareOpenClawVersions(right, left));
  return [...versionAxis, ...earlier];
}

function releaseSkipReason(label, version) {
  if (label === "Discord") {
    return discordReleaseGapReason(version);
  }
  const channel = CHANNEL_CONFIG_BY_LABEL.get(label);
  if (channel) {
    return channelReleaseSkipReason(channel, version);
  }
  const surfaceMinVersion = SURFACE_RELEASE_COVERAGE_MIN_VERSIONS.get(label);
  return surfaceMinVersion &&
    compareOpenClawVersions(version, surfaceMinVersion) < 0
    ? `surface release coverage starts at ${surfaceMinVersion}`
    : undefined;
}

function measurementSamples(row) {
  return [...(row?.samples ?? []), ...(row?.discord?.samples ?? [])];
}

function sampleFailureDetails(row) {
  return measurementSamples(row)
    .filter((sample) => sample?.status !== "pass")
    .reverse()
    .map((sample) => sample?.details)
    .filter((details) => typeof details === "string" && !details.startsWith("reply matched in "));
}

function parsedFailureDetails(failures) {
  for (const details of failures) {
    try {
      const parsed = JSON.parse(details);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    } catch {
      continue;
    }
  }
  return undefined;
}

function releaseFailureReason(row) {
  if (!row) {
    return undefined;
  }
  const details = sampleFailureDetails(row);
  if (details.some((detail) => /status 124|timed out|timeout/iu.test(detail))) {
    return "timeout";
  }
  if (details.some((detail) => /credential pool exhausted|No available credential/iu.test(detail))) {
    return "blocked: credential pool exhausted";
  }
  const parsed = parsedFailureDetails(details);
  const statusCode = parsed?.error?.output?.statusCode ?? parsed?.output?.statusCode;
  const message = parsed?.error?.output?.payload?.message ?? parsed?.output?.payload?.message;
  if (statusCode === 401) {
    return message === "Connection Failure" ? "logged out: relink required" : "auth 401";
  }
  return details[0] ? `failed: ${details[0]}` : "failed";
}

function releaseStatus(row, label, version) {
  if (!row) {
    const skipReason = releaseSkipReason(label, version);
    return skipReason ? `not supported: ${skipReason}` : "missing: no imported run";
  }
  const listed = measurementSamples(row);
  const totalSamples = listed.length > 0 ? listed.length : (row.rtt?.warmSamples?.length ?? 0);
  const passedSamples =
    listed.length > 0
      ? listed.filter((sample) => sample?.status === "pass").length
      : (row.rtt?.warmSamples?.length ?? 0);
  if (row.run?.status === "pass") {
    return "ok";
  }
  const reason = releaseFailureReason(row);
  if (passedSamples > 0 && totalSamples > passedSamples) {
    return `partial: ${passedSamples}/${totalSamples} samples passed; ${reason}`;
  }
  return reason;
}

function releaseMatrixCell(row, label, version) {
  if (typeof row?.rtt?.p50Ms === "number") {
    return formatMs(row.rtt.p50Ms);
  }
  if (row) {
    const status = releaseStatus(row, label, version);
    if (status.startsWith("auth 401")) {
      return "auth 401";
    }
    if (status.startsWith("logged out")) {
      return "logged out";
    }
    if (status.startsWith("blocked:")) {
      return "blocked";
    }
    if (status.startsWith("timeout")) {
      return "timeout";
    }
    if (status.startsWith("partial:")) {
      return "partial";
    }
    return "fail";
  }
  return releaseSkipReason(label, version) ? "n/a" : "-";
}

function releaseTableRow(version, row, label) {
  const status = escapeMarkdownTableCell(releaseStatus(row, label, version));
  if (!row) {
    return `| \`${version}\` | - | - | - | - | ${status} |`;
  }
  return `| \`${version}\` | ${formatMs(row.rtt.p50Ms)} | ${formatMs(row.rtt.p95Ms)} | ${formatRssKb(row.resources?.maxRssKb?.p50)} | ${formatRssKb(row.resources?.maxRssKb?.p95)} | ${status} |`;
}

function releaseTableFor(rowsByVersion, start, end, label, versionAxis) {
  const versions = releaseTableVersions(rowsByVersion, versionAxis);
  if (versions.length === 0) {
    return [start, "", "No release RTT runs have been imported yet.", "", end].join("\n");
  }
  return [
    start,
    "",
    "| npm version | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |",
    "|---|---:|---:|---:|---:|---|",
    ...versions.map((version) => releaseTableRow(version, rowsByVersion.get(version), label)),
    "",
    end,
  ].join("\n");
}

function releaseP50StdDev(rows) {
  const p50s = rows
    .map((row) => row?.rtt.p50Ms)
    .filter((value) => typeof value === "number");
  if (p50s.length < 2) {
    return "n/a";
  }
  const mean = p50s.reduce((sum, value) => sum + value, 0) / p50s.length;
  const variance = p50s.reduce((sum, value) => sum + (value - mean) ** 2, 0) / p50s.length;
  return formatMs(Math.sqrt(variance));
}

function releaseRowsByTarget(telegramRows, discordRows, channelRows, surfaceRows) {
  return new Map([
    ["Telegram", releaseRowByVersion(telegramRows)],
    ["Discord", releaseRowByVersion(discordRows)],
    ...["Slack", "WhatsApp"].map((label) => [
      label,
      releaseRowByVersion(channelRows.filter((row) => row.channel.label === label)),
    ]),
    ...SURFACE_COVERAGE_SURFACES.map((label) => [
      label,
      releaseRowByVersion(surfaceRows.filter((row) => row.surface.label === label)),
    ]),
  ]);
}

function releaseCoverageTableFor(rowsByTarget, versions) {
  if (versions.length === 0) {
    return [
      RELEASE_COVERAGE_START,
      "",
      "No release RTT runs have been imported yet.",
      "",
      RELEASE_COVERAGE_END,
    ].join("\n");
  }
  return [
    RELEASE_COVERAGE_START,
    "",
    `Latest imported release coverage run: \`${latestStartedAt(
      versions.flatMap((version) => RELEASE_COVERAGE_TARGETS.map((label) => rowsByTarget.get(label)?.get(version))),
    )}\``,
    "",
    "| Version | p50 σ | Telegram | Discord | Slack | WhatsApp | RPC | Control UI |",
    "|---|---:|---:|---:|---:|---:|---:|---:|",
    ...versions.map((version) => {
      const targetRowsForVersion = RELEASE_COVERAGE_TARGETS.map((label) => rowsByTarget.get(label)?.get(version));
      const cells = targetRowsForVersion.map((row, index) =>
        releaseMatrixCell(row, RELEASE_COVERAGE_TARGETS[index], version),
      );
      return `| \`${version}\` | ${releaseP50StdDev(targetRowsForVersion)} | ${cells.join(" | ")} |`;
    }),
    "",
    RELEASE_COVERAGE_END,
  ].join("\n");
}

function surfaceReleaseCoverageTableFor(rowsBySurface, versions) {
  if (versions.length === 0) {
    return [
      SURFACE_RELEASE_COVERAGE_START,
      "",
      "No release surface RTT runs have been imported yet.",
      "",
      SURFACE_RELEASE_COVERAGE_END,
    ].join("\n");
  }
  const latestSurfaceRun = latestStartedAt(
    versions.flatMap((version) =>
      SURFACE_COVERAGE_SURFACES.map((label) => rowsBySurface.get(label)?.get(version)),
    ),
  );
  return [
    SURFACE_RELEASE_COVERAGE_START,
    "",
    latestSurfaceRun
      ? `Latest imported surface run: \`${latestSurfaceRun}\``
      : "No release surface RTT runs have been imported yet.",
    "",
    "| Version | RPC | Control UI |",
    "|---|---:|---:|",
    ...versions.map((version) => {
      const cells = SURFACE_COVERAGE_SURFACES.map((label) =>
        releaseMatrixCell(rowsBySurface.get(label)?.get(version), label, version),
      );
      return `| \`${version}\` | ${cells.join(" | ")} |`;
    }),
    "",
    SURFACE_RELEASE_COVERAGE_END,
  ].join("\n");
}

function replaceMarked(readme, start, end, replacement, optional = false) {
  const startIndex = readme.indexOf(start);
  const endIndex = readme.indexOf(end);
  if (optional && startIndex === -1 && endIndex === -1) {
    return readme;
  }
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error(`README.md must contain ${start} and ${end} markers.`);
  }
  return `${readme.slice(0, startIndex)}${replacement}${readme.slice(endIndex + end.length)}`;
}

async function main() {
  const telegram = await readChannelRows("telegram");
  const discord = await readChannelRows("discord");
  const channels = await readChannelRttRows();
  const surfaces = await readAllSurfaceRows();
  const axis = releaseVersionAxis(telegram, discord, channels, surfaces);
  const mainRows = (rows) => rows.filter((row) => row.package.spec === MAIN_SPEC);
  let readme = await fs.readFile(README_PATH, "utf8");
  readme = replaceMarked(
    readme, LATEST_MAIN_START, LATEST_MAIN_END,
    mainTableFor(mainRows(telegram), mainRows(discord), channels),
  );
  readme = replaceMarked(
    readme, SURFACE_LATEST_START, SURFACE_LATEST_END, surfaceLatestTableFor(surfaces), true,
  );
  if (!UPDATE_LATEST_MAIN_ONLY) {
    const byTarget = releaseRowsByTarget(telegram, discord, channels, surfaces);
    readme = replaceMarked(
      readme, RELEASE_COVERAGE_START, RELEASE_COVERAGE_END,
      releaseCoverageTableFor(byTarget, axis),
    );
    for (const [label, start, end] of [
      ["Telegram", RELEASE_START, RELEASE_END],
      ["Discord", DISCORD_RELEASE_START, DISCORD_RELEASE_END],
      ["Slack", SLACK_RELEASE_START, SLACK_RELEASE_END],
      ["WhatsApp", WHATSAPP_RELEASE_START, WHATSAPP_RELEASE_END],
    ]) {
      const table = releaseTableFor(byTarget.get(label), start, end, label, axis);
      readme = replaceMarked(readme, start, end, table);
    }
    readme = replaceMarked(
      readme, SURFACE_RELEASE_COVERAGE_START, SURFACE_RELEASE_COVERAGE_END,
      surfaceReleaseCoverageTableFor(byTarget, axis), true,
    );
  }
  await fs.writeFile(README_PATH, readme);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
