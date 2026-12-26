import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
import { writeJsonl } from "./channel-storage.mjs";
import { makeWorkspace } from "./test-workspace.mjs";
import { parseOutputs, withResources, writeFakeNpm } from "./release-fixtures.mjs";
import { OPENCLAW_QA_HARNESS_SHA } from "./openclaw-qa-harness.mjs";

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RESOLVE_SCRIPT = path.join(REPO_ROOT, "scripts/resolve-openclaw-discord-package.mjs");

function releaseRow(version, source, status = "pass") {
  return {
    package: { spec: `openclaw@${version}`, version },
    run: {
      id: `${source}-${version}`,
      startedAt: "2026-05-16T00:00:00.000Z",
      finishedAt: "2026-05-16T00:00:02.000Z",
      status,
    },
    rtt: { warmSamples: [1000, 2000], p50Ms: 1000, p95Ms: 2000 },
  };
}

test("queues missing Discord releases from the Telegram baseline", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.4.15", "telegram"),
    releaseRow("2026.5.3", "telegram"),
    releaseRow("2026.5.12", "telegram"),
    releaseRow("2026.5.16-beta.2", "telegram"),
  ]);
  await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), [
    releaseRow("2026.5.16-beta.2", "discord"),
  ]);
  const binDir = await writeFakeNpm(workspace, [
    "2026.4.15",
    "2026.4.29",
    "2026.5.3",
    "2026.5.10-beta.1",
    "2026.5.12",
    "2026.5.16-beta.2",
  ]);

  const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
    cwd: workspace,
    env: {
      ...process.env,
      GITHUB_OUTPUT: "",
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
    },
  });

  const outputs = parseOutputs(stdout);
  assert.equal(outputs.count, "1");
  assert.equal(outputs.missing_baseline_count, "1");
  assert.equal(outputs.reason, "missing-discord-release-versions");
  assert.equal(outputs.versions, "2026.5.12");
  const matrix = JSON.parse(outputs.matrix);
  assert.deepEqual(matrix.map((pkg) => pkg.version), ["2026.5.12"]);
  assert.equal(matrix[0].qa_ref, OPENCLAW_QA_HARNESS_SHA);
});

test("auto-requeues failed Discord releases by default", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.5.12", "telegram"),
    releaseRow("2026.5.16-beta.3", "telegram"),
    releaseRow("2026.5.16-beta.4", "telegram"),
  ]);
  await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), [
    releaseRow("2026.5.12", "discord"),
    releaseRow("2026.5.16-beta.3", "discord", "fail"),
  ]);
  const binDir = await writeFakeNpm(workspace, [
    "2026.5.12",
    "2026.5.16-beta.3",
    "2026.5.16-beta.4",
  ]);

  const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
    cwd: workspace,
    env: {
      ...process.env,
      GITHUB_OUTPUT: "",
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
    },
  });

  const outputs = parseOutputs(stdout);
  assert.equal(outputs.count, "2");
  assert.equal(outputs.missing_baseline_count, "2");
  assert.equal(outputs.reason, "missing-discord-release-versions");
  assert.deepEqual(JSON.parse(outputs.matrix).map((pkg) => pkg.version), [
    "2026.5.16-beta.3",
    "2026.5.16-beta.4",
  ]);
});

test("queues requested Discord releases even when a failed row was imported", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.5.12", "telegram"),
    releaseRow("2026.5.16-beta.4", "telegram"),
  ]);
  await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), [
    releaseRow("2026.5.12", "discord"),
    releaseRow("2026.5.16-beta.4", "discord", "fail"),
  ]);
  const binDir = await writeFakeNpm(workspace, [
    "2026.5.12",
    "2026.5.16-beta.4",
  ]);

  const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
    cwd: workspace,
    env: {
      ...process.env,
      GITHUB_OUTPUT: "",
      INPUT_VERSIONS: "2026.5.16-beta.4",
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
    },
  });

  const outputs = parseOutputs(stdout);
  assert.equal(outputs.count, "1");
  assert.equal(outputs.missing_baseline_count, "0");
  assert.equal(outputs.reason, "requested-discord-release-versions");
  assert.equal(outputs.versions, "2026.5.16-beta.4");
  assert.deepEqual(JSON.parse(outputs.matrix).map((pkg) => pkg.version), ["2026.5.16-beta.4"]);
});

test("skips proven historical Discord release gaps", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.5.12", "telegram"),
    releaseRow("2026.5.16-beta.5", "telegram"),
    releaseRow("2026.5.16-beta.6", "telegram"),
    releaseRow("2026.8.1-beta.2", "telegram"),
  ]);
  await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), [
    releaseRow("2026.5.12", "discord"),
    releaseRow("2026.5.16-beta.5", "discord", "fail"),
    releaseRow("2026.5.16-beta.6", "discord", "fail"),
    releaseRow("2026.8.1-beta.2", "discord", "fail"),
  ]);
  const binDir = await writeFakeNpm(workspace, [
    "2026.5.12",
    "2026.5.16-beta.5",
    "2026.5.16-beta.6",
    "2026.8.1-beta.2",
  ]);

  const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
    cwd: workspace,
    env: {
      ...process.env,
      GITHUB_OUTPUT: "",
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
    },
  });

  const outputs = parseOutputs(stdout);
  assert.equal(outputs.count, "0");
  assert.equal(outputs.missing_baseline_count, "0");
  assert.equal(outputs.reason, "no-new-or-missing-discord-release-versions");
  assert.deepEqual(JSON.parse(outputs.matrix), []);
});

test("rejects explicit historical Discord release gaps", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.5.12", "telegram"),
  ]);
  await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), [
    releaseRow("2026.5.12", "discord"),
  ]);

  await assert.rejects(
    execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
      cwd: workspace,
      env: {
        ...process.env,
        GITHUB_OUTPUT: "",
        INPUT_VERSIONS: "2026.8.1-beta.2",
      },
    }),
    /known Discord release protocol gap: 2026\.8\.1-beta\.2 \(release does not complete the current Discord canary\)/u,
  );
});

test("queues Discord release rows missing RSS for backfill", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.5.12", "telegram"),
    releaseRow("2026.5.16", "telegram"),
  ]);
  await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), [
    releaseRow("2026.5.12", "discord"),
    withResources(releaseRow("2026.5.16", "discord")),
  ]);

  const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
    cwd: workspace,
    env: {
      ...process.env,
      GITHUB_OUTPUT: "",
      INPUT_RSS_BACKFILL: "true",
      INPUT_RSS_BACKFILL_LIMIT: "1",
    },
  });

  const outputs = parseOutputs(stdout);
  assert.equal(outputs.count, "1");
  assert.equal(outputs.rss_backfill, "true");
  assert.equal(outputs.reason, "discord-release-rss-backfill");
  assert.equal(outputs.versions, "2026.5.12");
  assert.deepEqual(JSON.parse(outputs.matrix).map((pkg) => pkg.version), ["2026.5.12"]);
});

test("uses numeric post releases as the stable Discord baseline", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.7.1-1", "telegram"),
  ]);
  const binDir = await writeFakeNpm(workspace, ["2026.7.1-1", "2026.7.1-2"]);

  const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
    cwd: workspace,
    env: {
      ...process.env,
      GITHUB_OUTPUT: "",
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
    },
  });

  const outputs = parseOutputs(stdout);
  assert.equal(outputs.anchor, "2026.7.1-1");
  assert.equal(outputs.versions, "2026.7.1-1 2026.7.1-2");
});

test("bounds scheduled release work without letting Discord gaps crowd out new releases", async () => {
  const workspace = await makeWorkspace();
  const versions = Array.from({ length: 13 }, (_, index) => `2026.12.${index + 1}`);
  await writeJsonl(
    path.join(workspace, "data/channels/telegram.jsonl"),
    versions.slice(0, 6).map((version) => releaseRow(version, "telegram")),
  );
  await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), [
    releaseRow(versions[6], "discord"),
  ]);
  const binDir = await writeFakeNpm(workspace, versions.toReversed());
  async function resolve(event, run = 1) {
    const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
      cwd: workspace,
      env: {
        ...process.env,
        GITHUB_EVENT_NAME: event,
        GITHUB_RUN_NUMBER: String(run),
        GITHUB_OUTPUT: "",
        PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
      },
    });
    return parseOutputs(stdout);
  }
  const scheduled = await resolve("schedule");
  assert.equal(scheduled.count, "4");
  assert.equal(scheduled.missing_baseline_count, "2");
  assert.deepEqual(JSON.parse(scheduled.matrix).map((pkg) => pkg.version), [
    "2026.12.1", "2026.12.2", "2026.12.8", "2026.12.9",
  ]);
  const seen = new Set();
  for (let run = 1; run <= 6; run++) {
    const result = await resolve("schedule", run);
    assert.equal(result.count, "4");
    assert.equal(result.missing_baseline_count, "2");
    for (const version of result.versions.split(" ")) seen.add(version);
  }
  assert.deepEqual([...seen].sort(), versions.filter((v) => v !== versions[6]).sort());
  const observations = [releaseRow(versions[6], "discord")];
  let batch = scheduled.versions;
  for (const [index, expected] of [
    "2026.12.2 2026.12.3 2026.12.9 2026.12.10",
    "2026.12.3 2026.12.4 2026.12.10 2026.12.11",
    "2026.12.4 2026.12.5 2026.12.11 2026.12.12",
    "2026.12.5 2026.12.6 2026.12.12 2026.12.13",
    "2026.12.1 2026.12.6 2026.12.8 2026.12.13",
  ].entries()) {
    for (const version of batch.split(" ")) {
      const row = releaseRow(version, "discord", "fail");
      row.run.startedAt = `2026-12-20T0${index}:00:00.000Z`;
      observations.push(row);
    }
    await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), observations);
    batch = (await resolve("schedule", index + 2)).versions;
    assert.equal(batch, expected);
  }
  const manual = await resolve("workflow_dispatch");
  assert.equal(manual.count, "12");
  assert.equal(manual.missing_baseline_count, "6");
});

test("gives a recorded failure a turn when four Discord releases never produce artifacts", async () => {
  const workspace = await makeWorkspace();
  const versions = Array.from({ length: 6 }, (_, index) => `2026.12.${index + 18}`);
  await writeJsonl(path.join(workspace, "data/channels/discord.jsonl"), [
    releaseRow(versions[0], "discord"),
    releaseRow(versions.at(-1), "discord", "fail"),
  ]);
  const binDir = await writeFakeNpm(workspace, versions);
  const seen = new Set();
  for (const run of ["1", "2", "3", "4", "5"]) {
    const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
      cwd: workspace,
      env: {
        ...process.env,
        GITHUB_EVENT_NAME: "schedule",
        GITHUB_RUN_NUMBER: run,
        GITHUB_OUTPUT: "",
        PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
      },
    });
    const result = parseOutputs(stdout);
    assert.equal(result.count, "4");
    for (const version of result.versions.split(" ")) seen.add(version);
  }
  assert.deepEqual([...seen].sort(), versions.slice(1));
});
