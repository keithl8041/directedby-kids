// Stops the real site being deployed from anything but main, with everything committed and
// pushed and CI green for that exact commit. Run by `npm run deploy`. Needs the gh tool.
import { execFileSync } from "node:child_process";

const run = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { encoding: "utf8" }).trim();
const stop = (why: string): never => {
  console.error(`Not deploying: ${why}`);
  process.exit(1);
};

if (run("git", "branch", "--show-current") !== "main") stop("switch to main first.");
if (run("git", "status", "--porcelain")) stop("there are changes that aren't committed.");
run("git", "fetch", "--quiet", "origin", "main");
const head = run("git", "rev-parse", "HEAD");
if (head !== run("git", "rev-parse", "origin/main")) stop("main here and on GitHub are different.");
const runs = JSON.parse(run("gh", "run", "list", "--workflow", "CI", "--commit", head, "--json", "status,conclusion")) as { status: string; conclusion: string }[];
if (!runs.some((r) => r.conclusion === "success")) stop(`CI hasn't passed for ${head.slice(0, 7)} (${runs[0]?.conclusion || runs[0]?.status || "no run found"}).`);
console.log(`Releasing ${head.slice(0, 7)}: on main, pushed, CI green.`);
