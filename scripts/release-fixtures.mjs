import fs from "node:fs/promises";
import path from "node:path";

export async function writeFakeNpm(workspace, versions) {
  const binDir = path.join(workspace, "bin");
  await fs.mkdir(binDir, { recursive: true });
  const npmPath = path.join(binDir, "npm");
  await fs.writeFile(
    npmPath,
    [
      "#!/usr/bin/env node",
      "const args = process.argv.slice(2).join(' ');",
      "if (args !== 'view openclaw versions --json') {",
      "  console.error(`unexpected npm args: ${args}`);",
      "  process.exit(1);",
      "}",
      `process.stdout.write(${JSON.stringify(JSON.stringify(versions))});`,
      "",
    ].join("\n"),
  );
  await fs.chmod(npmPath, 0o755);
  return binDir;
}

export function withResources(row) {
  return {
    ...row,
    resources: {
      maxRssKbSamples: [204800],
      elapsedSecondsSamples: [10],
      maxRssKb: { avg: 204800, p50: 204800, p95: 204800, max: 204800 },
      elapsedSeconds: { avg: 10, p50: 10, p95: 10, max: 10 },
    },
  };
}

export function parseOutputs(stdout) {
  return Object.fromEntries(
    stdout
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const index = line.indexOf("=");
        return [line.slice(0, index), line.slice(index + 1)];
      }),
  );
}
