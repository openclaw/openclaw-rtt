import { readAllChannelRows } from "./channel-storage.mjs";

export async function readChannelRttRows() {
  return (await readAllChannelRows()).filter(
    (row) =>
      typeof row.channel?.id === "string" &&
      row.channel.id !== "telegram" &&
      row.channel.id !== "discord",
  );
}
