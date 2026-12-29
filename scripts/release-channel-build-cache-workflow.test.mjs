import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { makeWorkspace } from "./test-workspace.mjs";

const workflowPath = new URL("../.github/workflows/release-channel-rtt.yml", import.meta.url);
const discordPath = new URL("stable-release-discord-rtt.yml", workflowPath);
const cachePin = "55cc8345863c7cc4c66a329aec7e433d2d1c52a9";

function extractStep(workflow, name) {
  const marker = `      - name: ${name}\n`;
  const step = workflow.split(marker)[1]?.split("\n      - name: ")[0];
  assert.ok(step, `missing workflow step: ${name}`);
  return step;
}

function stepIndex(workflow, name) {
  const index = workflow.indexOf(`      - name: ${name}\n`);
  assert.notEqual(index, -1, `missing workflow step: ${name}`);
  return index;
}

test("dispatch modes preserve safe publication defaults", async () => {
  const workflow = await fs.readFile(workflowPath, "utf8");
  assert.match(
    workflow,
    /publish_results:\n\s+description: Import successful measurements into the RTT tracker\n\s+required: false\n\s+default: true\n\s+type: boolean/u,
  );
  assert.match(
    workflow,
    /prepare_only:\n\s+description: Prepare and save build caches without sampling\n\s+required: false\n\s+default: false\n\s+type: boolean/u,
  );
  assert.match(
    workflow,
    /if: github\.ref == 'refs\/heads\/main' && always\(\) && needs\.resolve\.outputs\.should_run == 'true' && \(github\.event_name != 'workflow_dispatch' \|\| \(inputs\.prepare_only != true && inputs\.publish_results\)\)/u,
  );
});

test("release and QA native build caches use exact source identities", async () => {
  const workspace = await makeWorkspace();
  const qa = path.join(workspace, "openclaw-qa");
  const release = path.join(workspace, "openclaw");
  const script = fileURLToPath(new URL("./resolve-release-build-cache.mjs", import.meta.url));
  const env = {
    ...process.env,
    PATH: `${workspace}:${process.env.PATH}`,
    CACHE_OS: "Linux",
    CACHE_ARCH: "X64",
    GIT_CONFIG_GLOBAL: "/dev/null",
  };
  await fs.writeFile(path.join(workspace, "pnpm"), "#!/bin/sh\necho 12.29.0\n", { mode: 0o700 });
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" });
  for (const repo of [qa, release]) {
    await fs.mkdir(repo);
    git(repo, "init", "--quiet");
    await fs.writeFile(path.join(repo, "source.ts"), `${path.basename(repo)}\n`);
    git(repo, "add", "source.ts");
    git(repo, "-c", "user.name=RTT", "-c", "user.email=rtt@example.invalid", "commit", "-qm", "base");
  }
  const keys = () =>
    execFileSync(process.execPath, [script], { cwd: workspace, env, encoding: "utf8" })
      .trim()
      .split("\n");
  const head = (repo) => git(repo, "rev-parse", "HEAD").trim();
  const prefix = `openclaw-release-channel-rtt-build-v2-Linux-X64-node-${process.version}-pnpm-12.29.0-full-private-qa`;
  assert.notEqual(head(release), head(qa));
  const releaseKey = `release_key=${prefix}-release-${head(release)}`;
  const qaKey = `qa_key=${prefix}-qa-${head(qa)}-patch-`;
  assert.deepEqual(keys(), [releaseKey, qaKey + createHash("sha256").digest("hex")]);

  await fs.writeFile(path.join(qa, "source.ts"), "patched\n");
  const tracked = keys();
  const names = ["a new helper.mjs", "z.d.mts"];
  for (const file of names.toReversed()) {
    await fs.writeFile(path.join(qa, file), file);
  }
  const patch = createHash("sha256");
  patch.update(git(qa, "diff", "--binary", "--no-ext-diff", "HEAD", "--"));
  for (const file of names) {
    patch.update(`untracked:${file}\0`).update(git(qa, "hash-object", "--", file));
  }
  const patched = keys();
  assert.deepEqual(patched, [releaseKey, qaKey + patch.digest("hex")]);
  assert.notEqual(tracked[1], patched[1]);
  await fs.appendFile(path.join(qa, names[0]), "changed\n");
  const changed = keys();
  assert.equal(changed[0], releaseKey);
  assert.notEqual(changed[1], patched[1]);
  env.CACHE_ARCH = "ARM64";
  assert.notEqual(keys()[1], changed[1]);
});

test("Discord and channel measurements share only the verified QA cache steps", async () => {
  const channel = await fs.readFile(workflowPath, "utf8");
  const discord = await fs.readFile(discordPath, "utf8");
  const identity = "Resolve OpenClaw build cache identity";
  const restore = "Restore OpenClaw QA harness build cache";
  const save = "Save OpenClaw QA harness build cache";
  for (const name of [identity, restore, save]) {
    assert.equal(extractStep(discord, name), extractStep(channel, name));
  }
  const resolver = extractStep(channel, identity);
  assert.ok(resolver.includes("CACHE_ARCH: ${{ runner.arch }}"));
  assert.ok(resolver.includes("CACHE_OS: ${{ runner.os }}"));
  assert.ok(
    resolver.includes('run: node openclaw-rtt/scripts/resolve-release-build-cache.mjs >>"$GITHUB_OUTPUT"'),
  );
  const names = [
    "Patch release QA compatibility",
    "Verify OpenClaw release ref",
    "Verify OpenClaw QA harness ref",
    identity,
    "Build OpenClaw release",
    restore,
    "Build OpenClaw QA harness",
    save,
    "Run Discord RTT samples",
  ];
  const order = names.map((name) => stepIndex(discord, name));
  assert.deepEqual(order, order.toSorted((a, b) => a - b));
  assert.doesNotMatch(discord, /openclaw\/\.artifacts\/build-all-cache|outputs\.release_key/u);
  for (const workflow of [discord, channel]) {
    for (const name of ["Build OpenClaw release", "Build OpenClaw QA harness"]) {
      const build = extractStep(workflow, name);
      assert.doesNotMatch(build, /^\s+if:/mu);
      assert.match(build, /time pnpm build$/mu);
      assert.match(build, /OPENCLAW_BUILD_PRIVATE_QA: "1"/u);
      assert.match(build, /OPENCLAW_ENABLE_PRIVATE_QA_CLI: "1"/u);
    }
  }
});

test("native cache restore and save tightly wrap both full builds", async () => {
  const workflow = await fs.readFile(workflowPath, "utf8");
  const names = [
    "Restore OpenClaw release build cache",
    "Build OpenClaw release",
    "Save OpenClaw release build cache",
    "Restore OpenClaw QA harness build cache",
    "Build OpenClaw QA harness",
    "Save OpenClaw QA harness build cache",
    "Link OpenClaw release channel package",
    "Run ${{ matrix.package.label }} RTT samples",
  ];
  const indices = names.map((name) => stepIndex(workflow, name));
  assert.deepEqual(
    indices,
    indices.toSorted((left, right) => left - right),
  );

  const releaseRestore = extractStep(workflow, names[0]);
  const releaseSave = extractStep(workflow, names[2]);
  const qaRestore = extractStep(workflow, names[3]);
  const qaSave = extractStep(workflow, names[5]);

  for (const step of [releaseRestore, qaRestore]) {
    assert.match(step, new RegExp(`uses: actions/cache/restore@${cachePin} # v6\\.1\\.0`, "u"));
  }
  for (const step of [releaseSave, qaSave]) {
    assert.match(step, new RegExp(`uses: actions/cache/save@${cachePin} # v6\\.1\\.0`, "u"));
  }
  assert.match(releaseRestore, /path: openclaw\/\.artifacts\/build-all-cache/u);
  assert.match(releaseSave, /path: openclaw\/\.artifacts\/build-all-cache/u);
  assert.match(qaRestore, /path: openclaw-qa\/\.artifacts\/build-all-cache/u);
  assert.match(qaSave, /path: openclaw-qa\/\.artifacts\/build-all-cache/u);
  assert.match(releaseRestore, /id: restore_release_build_cache/u);
  assert.match(releaseRestore, /key: \$\{\{ steps\.build_cache\.outputs\.release_key \}\}/u);
  assert.doesNotMatch(releaseRestore, /restore-keys:/u);
  assert.match(qaRestore, /id: restore_qa_build_cache/u);
  assert.match(qaRestore, /key: \$\{\{ steps\.build_cache\.outputs\.qa_key \}\}/u);
  assert.doesNotMatch(qaRestore, /restore-keys:/u);
  assert.match(
    releaseSave,
    /if: steps\.restore_release_build_cache\.outputs\.cache-hit != 'true'/u,
  );
  assert.match(
    releaseSave,
    /key: \$\{\{ steps\.restore_release_build_cache\.outputs\.cache-primary-key \}\}/u,
  );
  assert.match(qaSave, /if: steps\.restore_qa_build_cache\.outputs\.cache-hit != 'true'/u);
  assert.match(
    qaSave,
    /key: \$\{\{ steps\.restore_qa_build_cache\.outputs\.cache-primary-key \}\}/u,
  );
  assert.equal((workflow.match(/\btime pnpm build$/gmu) ?? []).length, 2);
  assert.doesNotMatch(workflow, /pnpm build:ci-artifacts/u);

  const stepNames = [...workflow.matchAll(/^      - name: (.+)$/gmu)].map((match) => match[1]);
  const linkIndex = stepNames.indexOf("Link OpenClaw release channel package");
  assert.notEqual(linkIndex, -1);
  assert.equal(stepNames[linkIndex - 1], "Save OpenClaw QA harness build cache");
  assert.equal(stepNames[linkIndex + 1], "Run ${{ matrix.package.label }} RTT samples");
});

test("prepare-only dispatch skips sampling and all evidence publication", async () => {
  const workflow = await fs.readFile(workflowPath, "utf8");
  const prepareGate =
    /if: github\.event_name != 'workflow_dispatch' \|\| inputs\.prepare_only != true/u;

  for (const name of [
    "Link OpenClaw release channel package",
    "Run ${{ matrix.package.label }} RTT samples",
    "Prepare ${{ matrix.package.label }} release import artifact",
    "Upload ${{ matrix.package.label }} release import artifact",
  ]) {
    assert.match(extractStep(workflow, name), prepareGate);
  }

  assert.match(
    extractStep(workflow, "Upload ${{ matrix.package.label }} RTT artifacts"),
    /if: always\(\) && \(github\.event_name != 'workflow_dispatch' \|\| inputs\.prepare_only != true\)/u,
  );
});
