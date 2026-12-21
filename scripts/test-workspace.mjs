import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after } from "node:test";

export async function makeWorkspace() {
  const workspace = await fs.mkdtemp(path.join(os.tmpdir(), "openclaw-rtt-test-"));
  after(() => fs.rm(workspace, { recursive: true, force: true }));
  return workspace;
}

export async function writeJson(pathname, value) {
  await fs.mkdir(path.dirname(pathname), { recursive: true });
  await fs.writeFile(pathname, `${JSON.stringify(value, null, 2)}\n`);
}
