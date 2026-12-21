import { readAllSurfaceRows } from "./surface-storage.mjs";
import { printRttSummary } from "./summary-output.mjs";

printRttSummary(await readAllSurfaceRows(), "surface");
