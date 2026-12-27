// Every package that reaches the browser: used by the licence check and the licence notices.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Pkg = { name: string; version: string; path: string };
type LockEntry = {
  version?: string; dev?: boolean; devOptional?: boolean; link?: boolean; optional?: boolean;
  dependencies?: Record<string, string>; optionalDependencies?: Record<string, string>;
};

// What we ship is everything reachable from package.json's dependencies, except
// packages that only run in Node. Those are listed, with the reason, in not-shipped.json.
export const root = process.cwd();
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8")) as {
  packages: Record<string, LockEntry>;
};
const notShipped = JSON.parse(readFileSync(join(root, "scripts/not-shipped.json"), "utf8")) as Record<string, string>;

/** Finds where Node would load `dep` from, for the package installed at `from`. */
function resolve(from: string, dep: string): string | undefined {
  let base = from;
  for (;;) {
    const candidate = base ? `${base}/node_modules/${dep}` : `node_modules/${dep}`;
    if (lock.packages[candidate]) return candidate;
    if (!base) return undefined;
    const i = base.lastIndexOf("/node_modules/");
    base = i >= 0 ? base.slice(0, i) : "";
  }
}

export const pkgs = new Map<string, Pkg>();
const seen = new Set<string>();
const queue = [""];
while (queue.length) {
  const at = queue.shift() ?? "";
  const entry = lock.packages[at];
  if (!entry) continue;
  const deps = { ...entry.dependencies, ...entry.optionalDependencies };
  for (const dep of Object.keys(deps)) {
    if (notShipped[dep]) continue;
    const path = resolve(at, dep);
    if (!path || seen.has(path)) continue;
    const child = lock.packages[path];
    if (!child || (at === "" && (child.dev || child.devOptional))) continue;
    seen.add(path);
    // Type definitions only. Nothing from them, or what they need, reaches the browser.
    if (dep.startsWith("@types/")) continue;
    queue.push(path);
    const dir = join(root, path);
    if (!existsSync(dir)) {
      if (child.optional) continue; // an optional package for another platform
      throw new Error(`${dep} is not installed. Run npm ci first.`);
    }
    pkgs.set(`${dep}@${child.version}`, { name: dep, version: child.version ?? "?", path: dir });
  }
}
