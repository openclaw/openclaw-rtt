import { readChannelRttRows } from "./read-channel-rtt-rows.mjs";
import { printRttSummary } from "./summary-output.mjs";

printRttSummary(await readChannelRttRows(), "channel");
