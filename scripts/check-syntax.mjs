import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";

for (const file of readdirSync("scripts")) {
  if (file.endsWith(".mjs")) {
    execFileSync(process.execPath, ["--check", `scripts/${file}`], { stdio: "inherit" });
  }
}
