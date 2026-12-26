import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import { promisify } from "node:util";
import {
  compareOpenClawVersions,
  isOpenClawReleaseSpec,
  parseOpenClawVersion,
} from "./openclaw-version.mjs";

export const DEFAULT_RELEASE_LIMIT = 4;

const SCHEDULED_RELEASE_COVERAGE_START = "2026.12.1";

export function isInReleaseWindow(version, anchor) {
  return (
    compareOpenClawVersions(version, anchor) > 0 ||
    (process.env.GITHUB_EVENT_NAME === "schedule" &&
      compareOpenClawVersions(version, SCHEDULED_RELEASE_COVERAGE_START) >= 0)
  );
}

export function scheduledReleaseBatch(queue, anchor, rows) {
  if (process.env.GITHUB_EVENT_NAME !== "schedule" || queue.length <= DEFAULT_RELEASE_LIMIT) {
    return queue;
  }
  const runNumber = readPositiveIntegerEnv("GITHUB_RUN_NUMBER", 1);
  const lastAttempt = new Map();
  for (const { package: pkg, run } of rows) {
    if (pkg?.spec === `openclaw@${pkg?.version}`) {
      lastAttempt.set(pkg.spec, run.startedAt);
    }
  }
  function select(pool, limit) {
    if (pool.length <= limit) return pool;
    const offset = (runNumber - 1) % pool.length;
    const [turn, ...others] = [...pool.slice(offset), ...pool.slice(0, offset)];
    others.sort((a, b) =>
      (lastAttempt.get(a.spec) ?? "").localeCompare(lastAttempt.get(b.spec) ?? ""),
    );
    return [turn, ...others.slice(0, limit - 1)];
  }
  const newer = queue.filter((pkg) => compareOpenClawVersions(pkg.version, anchor) > 0);
  const gaps = queue.filter((pkg) => compareOpenClawVersions(pkg.version, anchor) <= 0);
  const newerLimit = Math.max(DEFAULT_RELEASE_LIMIT / 2, DEFAULT_RELEASE_LIMIT - gaps.length);
  const selected = new Set(select(newer, newerLimit));
  for (const pkg of select(gaps, DEFAULT_RELEASE_LIMIT - selected.size)) selected.add(pkg);
  process.stderr.write(
    `Selected ${selected.size} of ${queue.length} eligible versions for scheduled release RTT.\n`,
  );
  return queue.filter((pkg) => selected.has(pkg));
}

export async function npmVersions() {
  const { stdout } = await promisify(execFile)("npm", ["view", "openclaw", "versions", "--json"], {
    timeout: 30_000,
  });
  const versions = JSON.parse(stdout);
  if (!Array.isArray(versions)) {
    throw new Error("npm view openclaw versions --json must return an array.");
  }
  return versions.filter((version) => typeof version === "string" && parseOpenClawVersion(version));
}

export function readListEnv(name) {
  return (process.env[name] ?? "").split(/[\s,]+/u).filter(Boolean);
}

export function readPositiveIntegerEnv(name, fallback) {
  const value = process.env[name];
  if (!value) return fallback;
  if (!/^[1-9][0-9]*$/u.test(value)) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return Number(value);
}

export function requestedVersions(validate) {
  const versions = [...new Set(readListEnv("INPUT_VERSIONS"))];
  for (const version of versions) {
    if (!parseOpenClawVersion(version)) {
      throw new Error(`INPUT_VERSIONS contains unsupported OpenClaw version: ${version}`);
    }
    validate?.(version);
  }
  return versions;
}

export function releaseRows(rows) {
  return rows.filter(
    (row) =>
      isOpenClawReleaseSpec(row.package?.spec) &&
      typeof row.package.version === "string" &&
      parseOpenClawVersion(row.package.version),
  );
}

export async function writeOutput(values) {
  const output = Object.entries(values).map(([key, value]) => `${key}=${value}\n`).join("");
  if (process.env.GITHUB_OUTPUT) {
    await fs.appendFile(process.env.GITHUB_OUTPUT, output);
  } else {
    process.stdout.write(output);
  }
}
