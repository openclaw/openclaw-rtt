import { listChannelRttChannels } from "./channel-rtt-config.mjs";
import { OPENCLAW_QA_HARNESS_SHA } from "./openclaw-qa-harness.mjs";
import { readChannelRttRows } from "./read-channel-rtt-rows.mjs";
import { readListEnv, writeOutput } from "./release-inputs.mjs";
import { selectReleases } from "./release-matrix.mjs";

const channels = new Map(listChannelRttChannels().map((channel) => [channel.id, channel]));
const requested = readListEnv("INPUT_CHANNELS");
const ids = requested.length ? requested : ["slack", "whatsapp"];
for (const id of ids) {
  if (!channels.has(id)) throw new Error(`Unknown channel: ${id}`);
}
const rowsByChannel = Map.groupBy(await readChannelRttRows(), (row) => row.channel?.id);
const targets = ids.map((id) => ({ target: channels.get(id), rows: rowsByChannel.get(id) ?? [] }));

const { explicit, releases } = await selectReleases(targets);
const unattempted = releases.filter((release) => !release.retry);
const queue = (unattempted.length ? unattempted : releases).map(({ target, version, spec }) => ({
  channel: target.id,
  label: target.label,
  scenario: target.defaultScenario,
  summary: "qa-evidence.json",
  observed: `${target.command}-qa-observed-messages.json`,
  qa_ref: OPENCLAW_QA_HARNESS_SHA,
  spec,
  version,
  tag: `v${version}`,
}));

await writeOutput({
  count: String(queue.length),
  matrix: JSON.stringify(queue),
  should_run: queue.length > 0 ? "true" : "false",
  reason: !queue.length
    ? "no-missing-channel-release-versions"
    : explicit ? "explicit-channel-release-versions" : "missing-channel-release-versions",
  versions: [...new Set(queue.map((pkg) => pkg.version))].join(" "),
  channels: [...new Set(queue.map((pkg) => pkg.channel))].join(" "),
});
