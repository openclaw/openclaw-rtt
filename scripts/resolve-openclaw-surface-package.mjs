import { readListEnv, writeOutput } from "./release-inputs.mjs";
import { selectReleases } from "./release-matrix.mjs";
import { listSurfaceRttSurfaces } from "./surface-rtt-config.mjs";
import { readSurfaceRows } from "./surface-storage.mjs";

const floors = new Map([
  ["rpc", "2026.5.28-beta.1"],
  ["control-ui", "2026.6.1-beta.3"],
]);
const surfaces = new Map(listSurfaceRttSurfaces().map((surface) => [surface.id, surface]));
const requested = readListEnv("INPUT_SURFACES");
const targets = [];
for (const id of requested.length ? requested : floors.keys()) {
  if (!surfaces.has(id)) throw new Error(`Unknown surface: ${id}`);
  if (!floors.has(id)) throw new Error(`Surface ${id} is not supported by release surface RTT.`);
  targets.push({ target: surfaces.get(id), rows: await readSurfaceRows(id), surfaceFloor: floors.get(id) });
}

const { explicit, releases } = await selectReleases(targets);
const queue = releases.map(({ target, version, spec }) => ({
  surface: target.id,
  label: target.label,
  provider_mode: target.id === "rpc" ? "gateway-rpc" : "mock-openai",
  scenario: target.defaultScenario,
  spec,
  version,
  tag: `v${version}`,
}));

await writeOutput({
  count: String(queue.length),
  matrix: JSON.stringify(queue),
  reason: !queue.length
    ? "no-missing-surface-release-versions"
    : explicit ? "explicit-surface-release-versions" : "missing-surface-release-versions",
  should_run: queue.length > 0 ? "true" : "false",
  surfaces: [...new Set(queue.map((pkg) => pkg.surface))].join(" "),
  versions: [...new Set(queue.map((pkg) => pkg.version))].join(" "),
});
