import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
import { writeJsonl } from "./channel-storage.mjs";
import { makeWorkspace } from "./test-workspace.mjs";
import { parseOutputs, withResources, writeFakeNpm } from "./release-fixtures.mjs";

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RESOLVE_SCRIPT = path.join(REPO_ROOT, "scripts/resolve-openclaw-package.mjs");

function releaseRow(version, status = "pass") {
  return {
    package: { spec: `openclaw@${version}`, version },
    run: {
      id: `telegram-${version}`,
      startedAt: "2026-05-16T00:00:00.000Z",
      finishedAt: "2026-05-16T00:00:02.000Z",
      durationMs: 2000,
      status,
    },
    mode: { providerMode: "mock-openai", scenarios: ["channel-canary"] },
    rtt: { warmSamples: [1000, 2000], p50Ms: 1000, p95Ms: 2000 },
  };
}

test("queues Telegram release rows missing RSS for backfill", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.5.12"),
    withResources(releaseRow("2026.5.16")),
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
  assert.equal(outputs.reason, "release-rss-backfill");
  assert.equal(outputs.versions, "2026.5.12");
});

test("skips selected Telegram release RSS backfill versions", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.5.12"),
    releaseRow("2026.5.14-beta.1"),
    releaseRow("2026.5.6"),
    withResources(releaseRow("2026.5.16")),
  ]);

  const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
    cwd: workspace,
    env: {
      ...process.env,
      GITHUB_OUTPUT: "",
      INPUT_RSS_BACKFILL: "true",
      INPUT_RSS_BACKFILL_LIMIT: "5",
      INPUT_RSS_BACKFILL_SKIP_VERSIONS: "2026.5.14-beta.1, 2026.5.6",
    },
  });

  const outputs = parseOutputs(stdout);
  assert.equal(outputs.count, "1");
  assert.equal(outputs.versions, "2026.5.12");
});

test("requeues failed Telegram release rows", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.5.12"),
    releaseRow("2026.5.16-beta.5", "fail"),
    releaseRow("2026.5.16-beta.6", "fail"),
  ]);
  const binDir = await writeFakeNpm(workspace, [
    "2026.5.12",
    "2026.5.16-beta.5",
    "2026.5.16-beta.6",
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
  assert.equal(outputs.reason, "new-release-versions");
  assert.equal(outputs.versions, "2026.5.16-beta.5 2026.5.16-beta.6");
});

test("skips registered Telegram release gaps", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.6.11"),
  ]);
  const binDir = await writeFakeNpm(workspace, [
    "2026.6.11",
    "2026.7.1-beta.4",
    "2026.7.1-beta.5",
  ]);

  const { stderr, stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
    cwd: workspace,
    env: {
      ...process.env,
      GITHUB_OUTPUT: "",
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
    },
  });

  const outputs = parseOutputs(stdout);
  assert.equal(outputs.count, "1");
  assert.equal(outputs.versions, "2026.7.1-beta.5");
  assert.match(
    stderr,
    /Skipping telegram openclaw@2026\.7\.1-beta\.4: published package omits @openclaw\/ai/u,
  );
});

test("discovers numeric post releases after a post-release stable anchor", async () => {
  const workspace = await makeWorkspace();
  await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
    releaseRow("2026.7.1"),
    releaseRow("2026.7.1-1"),
  ]);
  const binDir = await writeFakeNpm(workspace, [
    "2026.7.1-beta.4",
    "2026.7.1",
    "2026.7.1-1",
    "2026.7.1-2",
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
  assert.equal(outputs.anchor, "2026.7.1-1");
  assert.equal(outputs.versions, "2026.7.1-2");
});

test("bounds scheduled release work without changing manual Telegram sweeps", async () => {
  const workspace = await makeWorkspace();
  const versions = [
    "2026.12.1",
    ...Array.from({ length: 6 }, (_, index) => `2026.12.2-beta.${index + 1}`),
  ];
  const binDir = await writeFakeNpm(workspace, versions.toReversed());
  const first = versions.slice(1, 5);
  for (const [event, failed, expected] of [
    ["schedule", [], first],
    ["schedule", first, [versions[1], versions[2], versions[5], versions[6]]],
    ["workflow_dispatch", first, versions.slice(1)],
  ]) {
    await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), [
      releaseRow(versions[0]),
      ...failed.map((version) => releaseRow(version, "fail")),
    ]);
    const { stdout } = await execFileAsync(process.execPath, [RESOLVE_SCRIPT], {
      cwd: workspace,
      env: {
        ...process.env,
        GITHUB_EVENT_NAME: event,
        GITHUB_RUN_NUMBER: "1",
        GITHUB_OUTPUT: "",
        PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
      },
    });
    assert.deepEqual(parseOutputs(stdout).versions.split(" "), expected);
  }
});

test("keeps deferred release gaps after a newer stable version is imported", async () => {
  const workspace = await makeWorkspace();
  const versions = Array.from({ length: 5 }, (_, index) => `2026.12.16-beta.${index + 1}`);
  const stable = "2026.12.16";
  const history = [releaseRow("2026.12.15"), releaseRow(versions[0], "fail")];
  const binDir = await writeFakeNpm(workspace, [...versions, stable]);
  for (const [run, expected] of [
    ["3", [...versions.slice(2), stable]],
    ["4", [versions[0], versions[1]]],
  ]) {
    await writeJsonl(path.join(workspace, "data/channels/telegram.jsonl"), history);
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
    const selected = parseOutputs(stdout).versions.split(" ");
    assert.deepEqual(selected, expected);
    history.push(...selected.map((version) => releaseRow(version)));
  }
});
