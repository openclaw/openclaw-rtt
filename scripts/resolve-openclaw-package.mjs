import { readChannelRows } from "./channel-storage.mjs";
import {
  isInReleaseWindow,
  npmVersions,
  readListEnv,
  readPositiveIntegerEnv,
  requestedVersions,
  scheduledReleaseBatch,
  writeOutput,
} from "./release-inputs.mjs";
import { resolveChannelRttChannel } from "./channel-rtt-config.mjs";
import {
  compareOpenClawVersions,
  isStableOpenClawVersion,
  parseOpenClawVersion,
} from "./openclaw-version.mjs";
import { channelReleaseSkipReason } from "./release-gap-reasons.mjs";

const TELEGRAM_CHANNEL = resolveChannelRttChannel("telegram");

function latestMeasuredStable(rows) {
  const latestStable = rows
    .map((row) => row.package.version)
    .filter((version) => typeof version === "string" && isStableOpenClawVersion(version))
    .sort(compareOpenClawVersions)
    .at(-1);

  if (!latestStable) {
    throw new Error("No measured stable openclaw releases found.");
  }
  return latestStable;
}

function releaseRows(rows) {
  const byVersion = new Map();
  for (const row of rows) {
    if (
      typeof row.package?.spec === "string" &&
      typeof row.package?.version === "string" &&
      row.package.spec === `openclaw@${row.package.version}` &&
      parseOpenClawVersion(row.package.version)
    ) {
      byVersion.set(row.package.version, row);
    }
  }
  return [...byVersion.values()];
}

function successfulReleaseRows(rows) {
  return releaseRows(rows).filter((row) => row.run?.status === "pass");
}

function isMeasurableRelease(pkg) {
  const skipReason = channelReleaseSkipReason(TELEGRAM_CHANNEL, pkg.version);
  if (!skipReason) {
    return true;
  }
  process.stderr.write(`Skipping telegram ${pkg.spec}: ${skipReason}.\n`);
  return false;
}

const rows = await readChannelRows("telegram");
const anchor = latestMeasuredStable(rows);
const requested = requestedVersions();
const rssBackfill = process.env.INPUT_RSS_BACKFILL === "true";
const rssBackfillLimit = readPositiveIntegerEnv("INPUT_RSS_BACKFILL_LIMIT");
const rssBackfillSkipVersions = new Set(readListEnv("INPUT_RSS_BACKFILL_SKIP_VERSIONS"));
let queue;
if (requested.length > 0) {
  queue = requested
    .map((version) => ({ version, spec: `openclaw@${version}` }))
    .filter(isMeasurableRelease)
    .sort((left, right) => compareOpenClawVersions(left.version, right.version));
} else if (rssBackfill) {
  queue = releaseRows(rows)
    .filter((row) => row.resources?.maxRssKb?.max === undefined)
    .filter((row) => !rssBackfillSkipVersions.has(row.package.version))
    .map((row) => ({ version: row.package.version, spec: row.package.spec }))
    .sort((left, right) => compareOpenClawVersions(right.version, left.version))
    .slice(0, rssBackfillLimit);
} else {
  const measured = new Set(
    successfulReleaseRows(rows).map((row) => `${row.package.spec}\0${row.package.version}`),
  );
  queue = (await npmVersions())
    .filter((version) => isInReleaseWindow(version, anchor))
    .map((version) => ({ version, spec: `openclaw@${version}` }))
    .filter(isMeasurableRelease)
    .filter((pkg) => !measured.has(`${pkg.spec}\0${pkg.version}`))
    .sort((left, right) => compareOpenClawVersions(left.version, right.version));
  queue = scheduledReleaseBatch(queue, anchor, rows);
}

await writeOutput({
  anchor,
  count: String(queue.length),
  specs: queue.map((pkg) => pkg.spec).join(" "),
  versions: queue.map((pkg) => pkg.version).join(" "),
  should_run: queue.length > 0 ? "true" : "false",
  rss_backfill: rssBackfill ? "true" : "false",
  reason:
    queue.length > 0
      ? requested.length > 0
        ? "requested-release-versions"
        : rssBackfill
        ? "release-rss-backfill"
        : "new-release-versions"
      : rssBackfill
        ? "no-release-rss-backfill-needed"
        : "no-new-release-versions",
});
