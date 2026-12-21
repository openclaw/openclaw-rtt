import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { writeJsonl } from "./channel-storage.mjs";
import { makeWorkspace } from "./test-workspace.mjs";

const run = promisify(execFile);

for (const [target, id, label] of [["channel", "slack", "Channel"], ["surface", "rpc", "Surface"]]) {
  test(`${target} summary prints the latest ten rows and the correct retry column`, async () => {
    const cwd = await makeWorkspace();
    const script = path.join(import.meta.dirname, `${target}-rtt-summary.mjs`);
    const summary = async () => (await run(process.execPath, [script], { cwd })).stdout;
    assert.equal(await summary(), `No ${target} RTT rows yet.\n`);
    const rows = Array.from({ length: 11 }, (_, index) => ({
      [target]: { id, scenario: "test" },
      run: { startedAt: `2026-12-01T00:00:${String(index).padStart(2, "0")}Z`, status: "pass" },
      package: { spec: "openclaw@main", version: "test" },
      polling: { retryCount: 2 },
      rtt: { warmSamples: [10], p50Ms: 10, p95Ms: 10 },
      resources: { maxRssKb: { p50: 1024, p95: 2048 } },
    }));
    await writeJsonl(path.join(cwd, "data", `${target}s`, id, "test.jsonl"), rows.reverse());
    const lines = (await summary()).trimEnd().split("\n");
    assert.equal(lines.length, 12);
    assert.equal(lines[0], `${label} RTT runs: 11`);
    assert.equal(lines[1], `Latest: ${id} openclaw@main test pass samples=1 p50=10ms p95=10ms`);
    assert.match(lines[2], /^2026-12-01T00:00:01Z /u);
    const retry = target === "channel" ? "  retries=2" : "";
    assert.equal(lines.at(-1),
      `2026-12-01T00:00:10Z  ${id}  test  openclaw@main  test  pass  samples=1${retry}` +
      "  rtt_p50=10ms  rtt_p95=10ms  rss_p50=1MB  rss_p95=2MB",
    );
  });
}
