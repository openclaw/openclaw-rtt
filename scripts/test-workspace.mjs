import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after } from "node:test";

export async function makeWorkspace() {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-rtt-test-"));
  after(() => fs.rm(workspace, { recursive: true, force: true }));
  return workspace;
}

export function canaryEvidence(channel, statuses) {
  const scenarioId = `${channel}-canary`;
  const parentCell = { channel, executionKind: "flow", scenarioId };
  const selected = statuses.includes("pass") ? statuses.indexOf("pass") : 0;
  return {
    kind: "openclaw.qa.evidence-summary",
    schemaVersion: 3,
    evidenceMode: "full",
    generatedAt: "2026-12-01T00:00:00Z",
    entries: statuses.map((status, index) => ({
      test: { kind: "qa-scenario", id: scenarioId, title: "Canary" },
      binding: { occurrenceId: `run-${index}`, assertionId: null, receiptId: "runtime" },
      effective: index === selected,
      result: status === "pass" ? { status, timing: { rttMs: 123 } } : { status },
    })),
    occurrences: [
      {
        id: "canary",
        parentCell: { ...parentCell },
        scenario: { kind: "instance", resultOccurrenceId: `run-${selected}` },
        terminalStatus: null,
        retryOf: null,
        receipts: [],
      },
      ...statuses.map((status, index) => ({
        id: `run-${index}`,
        parentCell: { ...parentCell },
        scenario: { kind: "observation", instanceOccurrenceId: "canary" },
        terminalStatus: status,
        retryOf: index ? `run-${index - 1}` : null,
        receipts: [{ id: "runtime" }],
      })),
    ],
  };
}

export async function writeJson(pathname, value) {
  await fs.mkdir(path.dirname(pathname), { recursive: true });
  await fs.writeFile(pathname, `${JSON.stringify(value, null, 2)}\n`);
}
