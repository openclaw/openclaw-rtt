import { readChannelRows } from "./channel-storage.mjs";
import {
  isInReleaseWindow,
  npmVersions,
  readPositiveIntegerEnv,
  releaseRows,
  requestedVersions,
  scheduledReleaseBatch,
  writeOutput,
} from "./release-inputs.mjs";
import {
  compareOpenClawVersions,
  isStableOpenClawVersion,
} from "./openclaw-version.mjs";
import { OPENCLAW_QA_HARNESS_SHA } from "./openclaw-qa-harness.mjs";
import { discordReleaseGapReason } from "./release-gap-reasons.mjs";

const DISCORD_RELEASE_MIN_VERSION = "2026.4.24";

const discordRows = releaseRows(await readChannelRows("discord"));
const successfulDiscordRows = discordRows.filter((row) => row.run?.status === "pass");
const baseline = releaseRows(await readChannelRows("telegram"))
  .filter((row) => row.run?.status === "pass")
  .map((row) => row.package.version);
const baselineVersions = new Set(
  baseline.filter((version) => compareOpenClawVersions(version, DISCORD_RELEASE_MIN_VERSION) >= 0),
);
const anchor =
  successfulDiscordRows.map((row) => row.package.version).sort(compareOpenClawVersions).at(-1) ??
  baseline.filter(isStableOpenClawVersion).sort(compareOpenClawVersions).at(-1);
if (!anchor) {
  throw new Error("No measured openclaw release baseline found.");
}

const requested = requestedVersions((version) => {
  if (compareOpenClawVersions(version, DISCORD_RELEASE_MIN_VERSION) < 0) {
    throw new Error(
      `INPUT_VERSIONS contains Discord release version before ${DISCORD_RELEASE_MIN_VERSION}: ${version}`,
    );
  }
  const gapReason = discordReleaseGapReason(version);
  if (gapReason) {
    throw new Error(`INPUT_VERSIONS contains a known Discord release protocol gap: ${version} (${gapReason})`);
  }
});
const rssBackfill = process.env.INPUT_RSS_BACKFILL === "true";
const rssBackfillLimit = readPositiveIntegerEnv("INPUT_RSS_BACKFILL_LIMIT");
let queue;
if (requested.length > 0) {
  const publishedVersions = new Set(await npmVersions());
  queue = requested
    .map((version) => {
      if (!publishedVersions.has(version)) {
        throw new Error(`Requested OpenClaw version is not published on npm: ${version}`);
      }
      return {
        version,
        spec: `openclaw@${version}`,
        tag: `v${version}`,
        qa_ref: OPENCLAW_QA_HARNESS_SHA,
      };
    })
    .sort((left, right) => compareOpenClawVersions(left.version, right.version));
} else if (rssBackfill) {
  queue = discordRows
    .filter((row) => row.resources?.maxRssKb?.max === undefined)
    .map((row) => ({
      version: row.package.version,
      spec: row.package.spec,
      tag: `v${row.package.version}`,
      qa_ref: OPENCLAW_QA_HARNESS_SHA,
    }))
    .sort((left, right) => compareOpenClawVersions(right.version, left.version))
    .slice(0, rssBackfillLimit);
} else {
  const measured = new Set(
    successfulDiscordRows.map((row) => `${row.package.spec}\0${row.package.version}`),
  );
  queue = (await npmVersions())
    .map((version) => ({
      version,
      spec: `openclaw@${version}`,
      tag: `v${version}`,
      qa_ref: OPENCLAW_QA_HARNESS_SHA,
    }))
    .filter((pkg) => compareOpenClawVersions(pkg.version, DISCORD_RELEASE_MIN_VERSION) >= 0)
    .filter((pkg) => !discordReleaseGapReason(pkg.version))
    .filter((pkg) => !measured.has(`${pkg.spec}\0${pkg.version}`))
    .filter(
      (pkg) =>
        baselineVersions.has(pkg.version) ||
        isInReleaseWindow(pkg.version, anchor),
    )
    .sort((left, right) => compareOpenClawVersions(left.version, right.version));
  queue = scheduledReleaseBatch(queue, anchor, discordRows);
}
const missingBaselineCount =
  rssBackfill || requested.length > 0
    ? 0
    : queue.filter((pkg) => baselineVersions.has(pkg.version)).length;
const reason =
  queue.length === 0
    ? rssBackfill
      ? "no-discord-release-rss-backfill-needed"
      : "no-new-or-missing-discord-release-versions"
    : requested.length > 0
      ? "requested-discord-release-versions"
      : rssBackfill
        ? "discord-release-rss-backfill"
        : missingBaselineCount > 0
          ? "missing-discord-release-versions"
          : "new-discord-release-versions";

await writeOutput({
  anchor,
  count: String(queue.length),
  baseline_count: String(baselineVersions.size),
  missing_baseline_count: String(missingBaselineCount),
  specs: queue.map((pkg) => pkg.spec).join(" "),
  versions: queue.map((pkg) => pkg.version).join(" "),
  matrix: JSON.stringify(queue),
  should_run: queue.length > 0 ? "true" : "false",
  rss_backfill: rssBackfill ? "true" : "false",
  reason,
});
