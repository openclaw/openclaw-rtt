import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

function git(repo, ...args) {
  return execFileSync("git", ["-C", repo, ...args]);
}

const qa = "openclaw-qa";
const releaseHead = git("openclaw", "rev-parse", "HEAD").toString().trim();
const qaHead = git(qa, "rev-parse", "HEAD").toString().trim();
const patch = createHash("sha256");
patch.update(git(qa, "diff", "--binary", "--no-ext-diff", "HEAD", "--"));
const untracked = git(qa, "ls-files", "--others", "--exclude-standard", "-z");
for (const file of untracked.toString().split("\0").filter(Boolean).sort()) {
  patch.update(`untracked:${file}\0`);
  patch.update(git(qa, "hash-object", "--", file));
}

const { CACHE_OS, CACHE_ARCH } = process.env;
const pnpm = execFileSync("pnpm", ["--version"], { encoding: "utf8" }).trim();
if (!CACHE_OS || !CACHE_ARCH || !pnpm || /\s/u.test(pnpm)) {
  throw new Error("Missing runner identity or invalid pnpm version for the release build cache");
}
const identity = `openclaw-release-channel-rtt-build-v2-${CACHE_OS}-${CACHE_ARCH}-node-${process.version}-pnpm-${pnpm}-full-private-qa`;
console.log(`release_key=${identity}-release-${releaseHead}`);
console.log(`qa_key=${identity}-qa-${qaHead}-patch-${patch.digest("hex")}`);
