import { readChannelRows } from "./channel-storage.mjs";
import { compareOpenClawVersions, parseOpenClawVersion } from "./openclaw-version.mjs";
import { channelReleaseSkipReason } from "./release-gap-reasons.mjs";
import {
  DEFAULT_RELEASE_LIMIT,
  npmVersions,
  readListEnv,
  readPositiveIntegerEnv,
  releaseRows,
} from "./release-inputs.mjs";

function byPriority(a, b) {
  return Number(a.retry) - Number(b.retry) ||
    compareOpenClawVersions(a.version, b.version) ||
    a.target.id.localeCompare(b.target.id);
}

export async function selectReleases(targets) {
  const published = new Set(process.env.INPUT_AVAILABLE_VERSIONS
    ? readListEnv("INPUT_AVAILABLE_VERSIONS").filter((version) => parseOpenClawVersion(version))
    : await npmVersions());
  const requested = readListEnv("INPUT_VERSIONS");
  const explicit = requested.length > 0;
  const limit = readPositiveIntegerEnv("INPUT_VERSION_LIMIT", DEFAULT_RELEASE_LIMIT);
  const baseline = new Set(
    releaseRows(await readChannelRows("telegram"))
      .filter((row) => row.run?.status === "pass")
      .map((row) => row.package.version),
  );
  const releases = [];
  for (const { target, rows, surfaceFloor } of targets) {
    const attempts = releaseRows(rows);
    const passing = attempts.filter((row) => row.run?.status === "pass");
    const latest = passing.map((row) => row.package.version).sort(compareOpenClawVersions).at(-1);
    const exact = (row) => row.package.spec === `openclaw@${row.package.version}`;
    const measured = new Set(passing.filter(exact).map((row) => row.package.version));
    const attempted = new Set(attempts.filter(exact).map((row) => row.package.version));
    const candidates = [];
    for (const version of explicit ? requested : published) {
      if (!parseOpenClawVersion(version)) throw new Error(`Unsupported version: ${version}`);
      const spec = `openclaw@${version}`;
      if (!published.has(version)) throw new Error(`${spec} was not found on npm.`);
      if (!explicit) {
        if (measured.has(version)) continue;
        if (latest && !baseline.has(version) && compareOpenClawVersions(version, latest) <= 0) continue;
        if (compareOpenClawVersions(version, surfaceFloor ?? "2026.4.24") < 0) continue;
      } else if (surfaceFloor && compareOpenClawVersions(version, surfaceFloor) < 0) {
        throw new Error(`${target.label} release coverage starts at ${surfaceFloor}.`);
      }
      const reason = channelReleaseSkipReason(target, version);
      if (reason) {
        if (explicit) process.stderr.write(`Skipping ${target.id} ${spec}: ${reason}.\n`);
        continue;
      }
      candidates.push({ target, version, spec, retry: !explicit && attempted.has(version) });
    }
    releases.push(...(explicit ? candidates : candidates.sort(byPriority).slice(0, limit)));
  }
  return { explicit, releases: releases.sort(byPriority) };
}
