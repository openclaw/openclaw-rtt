import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { canaryEvidence, writeJson } from "./test-workspace.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORKFLOWS_ROOT = path.join(REPO_ROOT, ".github/workflows");

async function readWorkflow(filename) {
  return await fs.readFile(path.join(WORKFLOWS_ROOT, filename), "utf8");
}

function jobBlock(workflow, jobName) {
  const marker = `  ${jobName}:\n`;
  const start = workflow.indexOf(marker);
  assert.notEqual(start, -1, `missing ${jobName} job`);
  const remainder = workflow.slice(start + marker.length);
  const nextJob = remainder.search(/\n  [a-zA-Z0-9_-]+:\n/u);
  return remainder.slice(0, nextJob === -1 ? undefined : nextJob);
}

function stepBlock(job, stepName) {
  const marker = `      - name: ${stepName}\n`;
  const start = job.indexOf(marker);
  assert.notEqual(start, -1, `missing ${stepName} step`);
  const remainder = job.slice(start + marker.length);
  const nextStep = remainder.indexOf("\n      - name:");
  return remainder.slice(0, nextStep === -1 ? undefined : nextStep);
}

test("the CI syntax step rejects an invalid script after a valid one", async (t) => {
  const workflow = await readWorkflow("ci.yml");
  const step = stepBlock(jobBlock(workflow, "scripts"), "Syntax");
  assert.match(step, /run: node scripts\/check-syntax\.mjs/u);
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "rtt-syntax-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const scripts = path.join(root, "scripts");
  await fs.mkdir(scripts);
  await fs.writeFile(path.join(scripts, "a.mjs"), 'throw new Error("must not run");');
  await fs.writeFile(path.join(scripts, "z.mjs"), "const = ;");
  const result = spawnSync(process.execPath, [path.join(REPO_ROOT, "scripts/check-syntax.mjs")], {
    cwd: root,
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /z\.mjs[\s\S]*SyntaxError/u);
});

test("CI owns README validation without a hydration workflow", async () => {
  await assert.rejects(
    fs.access(path.join(WORKFLOWS_ROOT, "readme-hydration.yml")),
    (error) => error?.code === "ENOENT",
  );

  const workflow = await readWorkflow("ci.yml");
  assert.match(
    workflow,
    /group: ci-\$\{\{ github\.event_name == 'pull_request' && github\.event\.pull_request\.number \|\| github\.run_id \}\}/u,
  );
  assert.match(workflow, /cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/u);
  const verifyReadme = workflow
    .split("      - name: Verify README generation\n")[1]
    ?.split(/\n      - name:/u)[0];
  assert.ok(verifyReadme, "missing README verification step");
  assert.doesNotMatch(verifyReadme, /^\s+if:/mu);
  assert.match(verifyReadme, /node scripts\/update-readme\.mjs/u);
  assert.match(verifyReadme, /git diff --exit-code README\.md/u);
});

const SPLIT_WRITER_WORKFLOWS = [
  "main-rtt.yml",
  "main-discord-rtt.yml",
  "main-channel-rtt.yml",
  "main-surface-rtt.yml",
  "stable-release-discord-rtt.yml",
  "release-channel-rtt.yml",
  "release-surface-rtt.yml",
];

for (const filename of SPLIT_WRITER_WORKFLOWS) {
  test(`${filename}: measurement is read-only and report owns repository writes`, async () => {
    const workflow = await readWorkflow(filename);
    const header = workflow.split("\njobs:\n", 1)[0];
    assert.match(header, /^permissions:\n  actions: read\n  contents: read$/mu);

    const measure = jobBlock(workflow, "measure");
    const report = jobBlock(workflow, "report");
    const measurementCheckout = measure
      .split("      - name: Checkout RTT tracker\n")[1]
      ?.split(/\n      - name:/u)[0];
    assert.ok(measurementCheckout, "missing measurement checkout");
    assert.match(measurementCheckout, /persist-credentials: false/u);
    assert.doesNotMatch(measure, /contents: write/u);
    assert.match(report, /^    permissions:\n      actions: read\n      contents: write$/mu);
  });
}

test("Main Surface preserves partial evidence across its read-only measurement boundary", async () => {
  const workflow = await readWorkflow("main-surface-rtt.yml");
  const measure = jobBlock(workflow, "measure");
  const report = jobBlock(workflow, "report");
  const prepare = stepBlock(measure, "Prepare main surface import artifact");
  const upload = stepBlock(measure, "Upload main surface import artifact");
  const localValidation = stepBlock(measure, "Validate Surface RTT imports");
  const download = stepBlock(report, "Download main surface import artifact");
  const importRpc = stepBlock(report, "Import main RPC Surface RTT");
  const importControlUi = stepBlock(report, "Import main Control UI Surface RTT");
  const validate = stepBlock(report, "Validate imported Surface RTT");
  const commit = stepBlock(report, "Commit imported Surface RTT");
  const terminal = stepBlock(report, "Fail after partial Surface RTT import");

  assert.doesNotMatch(measure, /\bgit push\b/u);
  assert.match(localValidation, /node "\$RTT_SCRIPTS_DIR\/update-readme\.mjs" --latest-main-only/u);
  assert.match(localValidation, /node "\$RTT_SCRIPTS_DIR\/validate\.mjs"/u);
  assert.match(
    measure,
    /^    outputs:\n      artifact_id: \$\{\{ steps\.upload_import\.outputs\.artifact-id \}\}\n      version: \$\{\{ steps\.openclaw_ref\.outputs\.version \}\}$/mu,
  );
  assert.match(report, /^    needs: measure$/mu);
  assert.match(
    report,
    /^    if: github\.ref == 'refs\/heads\/main' && always\(\) && github\.event_name != 'pull_request'$/mu,
  );
  assert.match(
    prepare,
    /if: always\(\) && \(steps\.rpc_surface_rtt\.outcome == 'success' \|\| steps\.surface_rtt\.outcome == 'success'\)/u,
  );
  assert.doesNotMatch(prepare, /manifest|metadata/u);
  assert.match(
    prepare,
    /cp -R "\$\{\{ steps\.rpc_surface_rtt\.outputs\.output_root \}\}" "\$BUNDLE_DIR\/rpc"/u,
  );
  assert.match(
    prepare,
    /cp -R "\$\{\{ steps\.surface_rtt\.outputs\.output_root \}\}" "\$BUNDLE_DIR\/control-ui"/u,
  );
  assert.match(upload, /^        id: upload_import$/mu);
  assert.match(
    upload,
    /name: main-surface-rtt-import-v1-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}/u,
  );
  assert.doesNotMatch(upload, /overwrite:/u);
  assert.match(upload, /if-no-files-found: error/u);
  assert.match(download, /if: needs\.measure\.outputs\.artifact_id != ''/u);
  assert.match(download, /artifact-ids: \$\{\{ needs\.measure\.outputs\.artifact_id \}\}/u);
  assert.doesNotMatch(download, /^\s+name:/mu);
  assert.match(download, /merge-multiple: true/u);
  for (const [step, surface, root, label] of [
    [importRpc, "rpc", "rpc", "RPC"],
    [importControlUi, "control-ui", "control-ui", "Control UI"],
  ]) {
    assert.match(step, /continue-on-error: true/u);
    assert.match(
      step,
      new RegExp(`--artifact-root "\\$artifact_root"[\\s\\S]*--surface ${surface}`, "u"),
    );
    assert.match(step, new RegExp(`main-surface-rtt-import-v1/${root}`, "u"));
    assert.match(
      step,
      new RegExp(
        `if \\[\\[ ! -d "\\$artifact_root" \\]\\]; then[\\s\\S]*echo "Missing expected ${label} artifact root: \\$artifact_root" >&2[\\s\\S]*exit 1`,
        "u",
      ),
    );
    assert.match(step, /--version "\$VERSION"/u);
  }
  assert.match(
    importRpc,
    /--provider-mode gateway-rpc[\s\S]*--scenario rpc-gateway-smoke[\s\S]*--require-pass/u,
  );
  assert.match(importControlUi, /--provider-mode mock-openai[\s\S]*--require-pass/u);
  assert.match(validate, /if: always\(\)/u);
  assert.match(validate, /continue-on-error: true/u);
  assert.match(validate, /node "\$RTT_SCRIPTS_DIR\/update-readme\.mjs" --latest-main-only/u);
  assert.match(validate, /node "\$RTT_SCRIPTS_DIR\/validate\.mjs"/u);
  assert.match(commit, /steps\.validate_imports\.outcome == 'success'/u);
  assert.doesNotMatch(commit, /import_(?:rpc|control_ui)_surface_rtt\.outcome == 'success'/u);
  assert.ok(
    report.indexOf("      - name: Import main RPC Surface RTT\n") <
      report.indexOf("      - name: Import main Control UI Surface RTT\n") &&
      report.indexOf("      - name: Import main Control UI Surface RTT\n") <
        report.indexOf("      - name: Validate imported Surface RTT\n") &&
      report.indexOf("      - name: Validate imported Surface RTT\n") <
        report.indexOf("      - name: Commit imported Surface RTT\n") &&
      report.indexOf("      - name: Commit imported Surface RTT\n") <
        report.indexOf("      - name: Fail after partial Surface RTT import\n"),
    "RPC evidence must validate and commit before a Control UI import failure becomes terminal",
  );
  assert.match(terminal, /if: always\(\)/u);
  assert.match(
    terminal,
    /CONTROL_UI_IMPORT_RESULT: \$\{\{ steps\.import_control_ui_surface_rtt\.outcome \}\}/u,
  );
  assert.match(terminal, /if \[\[ "\$MEASURE_RESULT" != "success" \]\]/u);
  assert.match(workflow, /pull_request:[\s\S]*- "scripts\/import-surface-rtt\.mjs"/u);
  assert.doesNotMatch(workflow, /import-surface-bundle/u);
});

test("Release Channel keeps coverage serial while avoiding the main-channel schedule", async () => {
  const workflow = await readWorkflow("release-channel-rtt.yml");
  assert.match(workflow, /- cron: "15 3,9,15,21 \* \* \*"/u);
  assert.doesNotMatch(workflow, /- cron: "55 \*\/6 \* \* \*"/u);
  const measure = jobBlock(workflow, "measure");
  assert.match(measure, /max-parallel: 1/u);
  assert.match(
    jobBlock(workflow, "resolve"),
    /INPUT_VERSION_LIMIT: \$\{\{ github\.event_name == 'workflow_dispatch' && inputs\.version_limit \|\| '' \}\}/u,
  );
});

test("Release Channel confines live credentials to the skipped sample step", async () => {
  const workflow = await readWorkflow("release-channel-rtt.yml");
  const measure = jobBlock(workflow, "measure");
  const sample = stepBlock(measure, "Run ${{ matrix.package.label }} RTT samples");
  const workflowSecrets = workflow.match(/\$\{\{ secrets\.[A-Z0-9_]+ \}\}/gu) ?? [];
  const sampleSecrets = sample.match(/\$\{\{ secrets\.[A-Z0-9_]+ \}\}/gu) ?? [];

  assert.deepEqual(sampleSecrets, [
    "${{ secrets.OPENCLAW_QA_CONVEX_SITE_URL }}",
    "${{ secrets.OPENCLAW_QA_CONVEX_SECRET_CI }}",
  ]);
  assert.deepEqual(workflowSecrets, sampleSecrets);
  assert.match(
    sample,
    /if: github\.event_name != 'workflow_dispatch' \|\| inputs\.prepare_only != true/u,
  );
});

const RELEASE_MATRIX_JOB_NAMES = new Map([
  [
    "stable-release-discord-rtt.yml",
    "Measure OpenClaw Discord ${{ matrix.package.version }} release RTT",
  ],
  [
    "release-channel-rtt.yml",
    "Measure OpenClaw ${{ matrix.package.label }} ${{ matrix.package.version }} release RTT",
  ],
  [
    "release-surface-rtt.yml",
    "Measure OpenClaw ${{ matrix.package.label }} ${{ matrix.package.version }} release RTT",
  ],
]);

for (const [filename, expectedName] of RELEASE_MATRIX_JOB_NAMES) {
  test(`${filename}: release matrix job names include the package version`, async () => {
    const workflow = await readWorkflow(filename);
    assert.ok(jobBlock(workflow, "measure").split("\n").includes(`    name: ${expectedName}`));
  });
}

test("Main Channel has no unreachable pull-request sampling branch", async () => {
  const workflow = await readWorkflow("main-channel-rtt.yml");
  assert.doesNotMatch(workflow, /CHANNEL_RTT_PR_SAMPLES/u);
  assert.ok(!workflow.includes('GITHUB_EVENT_NAME}" == "pull_request"'));
  assert.match(workflow, /samples="\$\{INPUT_SAMPLES:-20\}"/u);
});

test("CodeQL scans checkout-attribute PRs", async () => {
  const workflow = await readWorkflow("codeql.yml");
  const pr = workflow.split("  pull_request:\n")[1]?.split("  schedule:\n")[0];
  assert.ok(pr);
  for (const pattern of [
    ".gitattributes",
    "**/.gitattributes",
    ".github/workflows/codeql.yml",
    "scripts/**",
  ]) {
    assert.ok(pr.includes(`      - "${pattern}"`), `missing PR path ${pattern}`);
  }
});

test("CodeQL preserves weekly coverage and isolates manual and PR runs", async () => {
  const workflow = await readWorkflow("codeql.yml");
  const header = workflow.split("\njobs:\n", 1)[0];
  assert.doesNotMatch(header, /^  push:/mu);
  assert.match(header, /cron: "22 9 \* \* 1"/u);
  assert.match(header, /^  workflow_dispatch:/mu);
  const group = header.match(/^  group: (.+)$/mu)?.[1];
  assert.ok(group);
  const key = (event, runId, pr) =>
    group.replace(/\$\{\{ (.*?) \}\}/gu, (_, expression) =>
      Function(
        "github",
        `return (${expression})`,
      )({
        workflow: "CodeQL",
        event_name: event,
        run_id: runId,
        event: { pull_request: { number: pr } },
        ref: "refs/heads/main",
      }),
    );
  assert.equal(key("schedule", 1), key("schedule", 2));
  assert.equal(key("pull_request", 1, 7), key("pull_request", 2, 7));
  assert.equal(
    new Set([
      key("schedule", 1),
      key("workflow_dispatch", 2),
      key("workflow_dispatch", 3),
      key("pull_request", 4, 7),
      key("pull_request", 5, 8),
    ]).size,
    5,
  );
  assert.ok(header.includes("cancel-in-progress: ${{ github.event_name == 'pull_request' }}"));
});

test("scheduled Discord release batches share one slot and resolve on hosted Ubuntu", async () => {
  const workflow = await readWorkflow("stable-release-discord-rtt.yml");
  const header = workflow.split("\njobs:\n")[0];
  assert.ok(header.includes("group: release-discord-rtt-${{ github.event_name == 'schedule' && github.ref || github.run_id }}"));
  assert.match(header, /cancel-in-progress: false/u);
  const resolve = jobBlock(workflow, "resolve");
  assert.match(resolve, /runs-on: ubuntu-24\.04/u);
  assert.doesNotMatch(resolve, /fetch-depth: 0/u);
  assert.match(jobBlock(workflow, "measure"), /max-parallel: 2/u);
});

for (const filename of ["main-discord-rtt.yml", "stable-release-discord-rtt.yml"]) {
  test(`${filename}: only stop scheduled Discord batches with no early pass`, async (t) => {
    const measure = jobBlock(await readWorkflow(filename), "measure");
    const script = stepBlock(measure, "Run Discord RTT samples")
      .split("run: |\n")[1]
      .replace(/^ {10}/gmu, "")
      .replace("${{ matrix.package.version }}", "2026.12.1")
      .replace("/usr/bin/time", "measure_sample");
    const stub = [
      "corepack() { :; }",
      "sleep() { :; }",
      "measure_sample() {",
      '  echo "$sample:$attempt" >> "$RUNNER_TEMP/attempts"',
      '  if [[ "$CASE" == missing || ( "$CASE" == retry && "$attempt" == 1 ) ]]; then return 17; fi',
      '  local dir="$GITHUB_WORKSPACE/openclaw/$output_dir"',
      '  printf "max_rss_kb=300\\nelapsed_seconds=10\\n" > "$dir/resource-metrics.env"',
      '  if [[ "$CASE" == v3-* ]]; then',
      '    cp "$RUNNER_TEMP/opening.json" "$dir/qa-evidence.json"',
      '    [[ "$CASE" == v3-passed ]]',
      '    return',
      '  fi',
      '  local status=fail',
      '  if [[ "$CASE" == healthy || "$CASE" == "pass-$sample" ]]; then status=pass; fi',
      '  local generated=2026-12-01T00:00:00Z',
      '  if [[ "$sample" == 4 ]]; then',
      '    case "$CASE" in',
      '      invalid) echo "{}" > "$dir/qa-evidence.json"; return ;;',
      '      timestamp) generated=unknown ;;',
      '      skipped) status=skipped ;;',
      '      absent) status="" ;;',
      '    esac',
      '  fi',
      '  local field=""',
      '  if [[ -n "$status" ]]; then field="\\"status\\":\\"$status\\""; fi',
      '  if [[ "$status" == pass ]]; then field+=\', "timing":{"rttMs":123}\'; fi',
      '  if [[ "$CASE" == measured && "$sample" == 4 ]]; then',
      '    generated=unknown',
      '    field+=\', "rttMeasurement":{"finalMatchedReplyRttMs":1000,"requestStartedAt":"2026-12-01T00:00:00Z","responseObservedAt":"2026-12-01T00:00:01Z"}\'',
      '  fi',
      '  if [[ "$CASE" == bad-timing && "$sample" == 4 ]]; then',
      '    field+=\', "timing":[]\'',
      '  fi',
      '  local version=\'"schemaVersion":2,\' extra=""',
      '  if [[ "$sample" == 4 ]]; then',
      '    case "$CASE" in',
      '      unversioned) version="" ;;',
      '      unsupported) version=\'"schemaVersion":99,\' ;;',
      '      ambiguous) extra=\',{"test":{"id":"discord-canary"},"result":{"status":"pass"}}\' ;;',
      '      negative) field+=\', "timing":{"rttMs":-1}\' ;;',
      '      zero-rtt) field+=\', "timing":{"rttMs":0}\' ;;',
      '      negative-reply) field+=\', "rttMeasurement":{"finalMatchedReplyRttMs":-1,"requestStartedAt":"2026-12-01T00:00:00Z","responseObservedAt":"2026-12-01T00:00:01Z","source":"request-to-observed-message"}\' ;;',
      '    esac',
      '  fi',
      '  cat > "$dir/qa-evidence.json" <<JSON',
      '{"kind":"openclaw.qa.evidence-summary",$version"evidenceMode":"full","generatedAt":"$generated",',
      ' "entries":[{"test":{"id":"discord-canary","kind":"qa-scenario","title":"Discord canary"},',
      ' "coverage":[],"result":{$field}}$extra]}',
      "JSON",
      '  [[ "$status" == pass || "$CASE" == zero ]]',
      "}",
    ].join("\n");
    for (const [event, mode, count, expected, exit] of [
      ["schedule", "failed", 20, 4, 0],
      ["schedule", "zero", 20, 4, 0],
      ...[1, 2, 3, 4].map((index) => ["schedule", `pass-${index}`, 20, 20, 0]),
      ["schedule", "healthy", 20, 20, 0],
      ["schedule", "retry", 20, 4, 0],
      ["schedule", "missing", 20, 0, 17],
      ["schedule", "skipped", 20, 20, 0],
      ["schedule", "absent", 20, 20, 0],
      ["schedule", "invalid", 20, 20, 0],
      ["schedule", "timestamp", 20, 20, 0],
      ["schedule", "measured", 20, 20, 0],
      ["schedule", "bad-timing", 20, 20, 0],
      ["schedule", "unversioned", 20, 20, 0],
      ["schedule", "unsupported", 20, 20, 0],
      ["schedule", "ambiguous", 20, 20, 0],
      ["schedule", "negative", 20, 20, 0],
      ["schedule", "negative-reply", 20, 20, 0],
      ["schedule", "zero-rtt", 20, 20, 0],
      ["schedule", "v3-failed", 20, 4, 0],
      ["schedule", "v3-passed", 20, 20, 0],
      ["schedule", "v3-unverified", 20, 20, 0],
      ["workflow_dispatch", "v3-failed", 7, 7, 0],
      ["workflow_dispatch", "failed", 7, 7, 0],
    ]) {
      const root = await fs.mkdtemp(path.join(os.tmpdir(), "discord-batch-"));
      t.after(() => fs.rm(root, { recursive: true, force: true }));
      if (mode.startsWith("v3-")) {
        const summary = canaryEvidence("discord", ["fail", mode === "v3-passed" ? "pass" : "fail"]);
        if (mode === "v3-unverified") summary.occurrences[2].retryOf = null;
        await writeJson(path.join(root, "opening.json"), summary);
      }
      const cwd = path.join(root, "openclaw");
      await fs.mkdir(cwd);
      await fs.mkdir(path.join(root, "openclaw-qa"));
      await fs.mkdir(path.join(root, "openclaw-rtt"));
      await fs.symlink(path.join(REPO_ROOT, "scripts"), path.join(root, "openclaw-rtt/scripts"), "dir");
      const output = path.join(root, "outputs");
      const result = spawnSync("bash", ["-c", stub + "\n" + script], {
        cwd,
        encoding: "utf8",
        env: {
          PATH: process.env.PATH,
          GITHUB_EVENT_NAME: event,
          GITHUB_WORKSPACE: root,
          GITHUB_OUTPUT: output,
          GITHUB_RUN_ID: "1",
          GITHUB_RUN_ATTEMPT: "1",
          RUNNER_TEMP: root,
          INPUT_SAMPLES: String(count),
          PNPM_VERSION: "test",
          CASE: mode,
        },
      });
      assert.equal(result.status, exit, `${event} ${mode} ${result.stderr}`);
      const attempts = (await fs.readFile(path.join(root, "attempts"), "utf8")).trim().split("\n");
      if (mode === "missing") assert.deepEqual(attempts, ["1:1", "1:2", "1:3"]);
      if (exit !== 0) continue;
      const paths = (await fs.readFile(output, "utf8")).match(/^sample_paths=(.+)$/mu)[1];
      const rows = (await fs.readFile(paths, "utf8")).trim().split("\n");
      assert.equal(rows.length, expected, mode);
      assert.equal(attempts.length, mode === "retry" ? expected * 2 : expected);
      assert.equal(result.stdout.includes("Stopping scheduled Discord"), count > expected);
      const unverified = [
        "invalid", "timestamp", "measured", "bad-timing", "unversioned", "unsupported", "ambiguous",
        "negative", "negative-reply", "zero-rtt", "v3-unverified",
      ];
      assert.equal(result.stdout.includes("Could not verify"), unverified.includes(mode));
      await assert.rejects(fs.access(path.join(cwd, "data")), { code: "ENOENT" });
      if (["invalid", "timestamp"].includes(mode)) continue;
      const spec = filename.startsWith("main-") ? "openclaw@main" : "openclaw@2026.12.1";
      const imported = spawnSync(process.execPath, [
        path.join(REPO_ROOT, "scripts/import-discord-rtt.mjs"), paths,
        "--spec", spec, "--version", "2026.12.1",
      ], { cwd, encoding: "utf8" });
      assert.equal(imported.status, 0, imported.stderr);
      const row = JSON.parse(await fs.readFile(path.join(cwd, "data/channels/discord/2026.12.1.jsonl"), "utf8"));
      const healthy = mode === "healthy" || mode === "v3-passed";
      const successes = healthy ? expected : mode.startsWith("pass-") ? 1 : 0;
      assert.equal(row.run.status, successes === expected ? "pass" : "fail");
      assert.equal(row.rtt.failedSamples, expected - successes);
      assert.deepEqual(row.rtt.warmSamples, Array(successes).fill(123));
      assert.equal(row.resources.maxRssKb.max, 300);
    }
  });
}

test("partial scheduled Telegram uploads evidence and retries the measurement on failure", async (t) => {
  const workflow = await readWorkflow("stable-release-rtt.yml");
  const measure = jobBlock(workflow, "measure");
  const report = jobBlock(workflow, "report");
  const script = (name) => stepBlock(measure, name).split("run: |\n")[1].replace(/^ {10}/gmu, "");
  const run = script("Run RTT")
    .replace("${{ steps.release.outputs.specs }}", "openclaw@2026.12.1 openclaw@2026.12.2")
    .replace("${{ steps.release.outputs.versions }}", "2026.12.1 2026.12.2")
    .replace("/usr/bin/time", "measure_sample");
  const stub = [
    "measure_sample() {",
    '  echo "$OPENCLAW_NPM_TELEGRAM_PACKAGE_SPEC" >> attempted',
    '  if [[ "$VALID" != both && "$OPENCLAW_NPM_TELEGRAM_PACKAGE_SPEC" != "$VALID" ]]; then return 17; fi',
    '  mkdir -p "$OPENCLAW_NPM_TELEGRAM_OUTPUT_DIR"',
    '  echo "{}" >"$OPENCLAW_NPM_TELEGRAM_OUTPUT_DIR/qa-evidence.json"',
    "}",
  ].join("\n");
  for (const [event, valid, expectedExit] of [
    ["schedule", "openclaw@2026.12.2", 0],
    ["schedule", "openclaw@2026.12.1", 0],
    ["schedule", "both", 0],
    ["schedule", "", 1],
    ["workflow_dispatch", "openclaw@2026.12.2", 17],
  ]) {
    const cwd = await fs.mkdtemp(path.join(os.tmpdir(), "rtt-samples-"));
    t.after(() => fs.rm(cwd, { recursive: true, force: true }));
    const output = path.join(cwd, "outputs");
    const execute = (body) => spawnSync("bash", ["-c", body], {
      cwd,
      encoding: "utf8",
      env: {
        PATH: process.env.PATH,
        GITHUB_EVENT_NAME: event,
        GITHUB_OUTPUT: output,
        RUNNER_TEMP: cwd,
        VALID: valid,
      },
    });
    const result = execute(stub + "\n" + run);
    assert.equal(result.status, expectedExit, result.stderr);
    const attempted = (await fs.readFile(path.join(cwd, "attempted"), "utf8")).trim().split("\n");
    assert.equal(attempted.length, event === "schedule" ? 2 : 1);
    if (expectedExit) continue;
    const outputs = await fs.readFile(output, "utf8");
    assert.equal(outputs.match(/^missing_evidence=(.+)$/mu)[1], String(valid !== "both"));
    const paths = outputs.match(/^result_paths=(.+)$/mu)[1];
    const pack = script("Prepare release import artifact")
      .replace("${{ steps.rtt.outputs.result_paths }}", paths);
    const packed = execute(pack);
    assert.equal(packed.status, 0, packed.stderr);
    const metadata = await fs.readFile(path.join(cwd, "rtt-import/metadata.tsv"), "utf8");
    const versions = metadata.trim().split("\n").map((row) => row.split("\t")[1]);
    assert.deepEqual(versions, valid === "both" ? ["2026.12.1", "2026.12.2"] : [valid.split("@")[1]]);
  }
  const fail = "Fail incomplete Telegram measurement";
  assert.ok(measure.indexOf(fail) > measure.indexOf("Upload release import artifact"));
  assert.match(stepBlock(measure, fail), /if: steps\.rtt\.outputs\.missing_evidence == 'true'/u);
  assert.equal(spawnSync("bash", ["-c", script(fail)]).status, 1);
  assert.match(measure, /name: release-telegram-import-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}/u);
  assert.match(report, /if: github\.ref == 'refs\/heads\/main' && needs\.measure\.outputs\.artifact_id != '' && !cancelled\(\)/u);
  assert.match(report, /needs\.measure\.result == 'success' \|\| needs\.measure\.outputs\.missing_evidence == 'true'/u);
  assert.match(report, /artifact-ids: \$\{\{ needs\.measure\.outputs\.artifact_id \}\}/u);
  assert.doesNotMatch(report, /Fail after partial Telegram RTT import/u);
});
