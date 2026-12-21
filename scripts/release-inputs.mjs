import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import { promisify } from "node:util";
import { isOpenClawReleaseSpec, parseOpenClawVersion } from "./openclaw-version.mjs";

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
