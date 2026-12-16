// Fails if anything we ship has a licence outside the allow list, has no licence,
// contains unreviewed WebAssembly, or is missing from THIRD_PARTY.md.
// Only production dependencies are checked: dev tools are never shipped.
// WebAssembly fetched at run time from the model host is listed in scripts/reviewed-wasm.json too.
// Run with: npm run licences
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ALLOWED = new Set([
  "MIT", "ISC", "BSD-2-Clause", "BSD-3-Clause", "Apache-2.0", "MPL-2.0",
  "0BSD", "CC0-1.0", "BlueOak-1.0.0", "Unlicense", "Zlib",
]);

type Pkg = { name: string; version: string; path: string };
type LockEntry = {
  version?: string; dev?: boolean; devOptional?: boolean; link?: boolean; optional?: boolean;
  dependencies?: Record<string, string>; optionalDependencies?: Record<string, string>;
};

// What we ship is everything reachable from package.json's dependencies, except
// packages that only run in Node. Those are listed, with the reason, in not-shipped.json.
const root = process.cwd();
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

const pkgs = new Map<string, Pkg>();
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

function licenceOk(expr: string): boolean {
  const e = expr.trim().replace(/^\((.*)\)$/, "$1");
  if (/\sOR\s/i.test(e)) return e.split(/\s+OR\s+/i).some(licenceOk);
  if (/\sAND\s/i.test(e)) return e.split(/\s+AND\s+/i).every(licenceOk);
  return ALLOWED.has(e);
}

function licenceOf(dir: string): string | undefined {
  const json = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
    license?: string | { type?: string };
    licenses?: { type?: string }[];
  };
  if (typeof json.license === "string") return json.license;
  if (json.license?.type) return json.license.type;
  const old = json.licenses?.map((l) => l.type).filter(Boolean);
  return old?.length ? old.join(" OR ") : undefined;
}

function findWasm(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) findWasm(full, out);
    else if (entry.endsWith(".wasm")) out.push(relative(root, full).split(sep).join("/"));
  }
  return out;
}

const reviewed = JSON.parse(readFileSync(join(root, "scripts/reviewed-wasm.json"), "utf8")) as Record<string, string>;
const thirdParty = readFileSync(join(root, "THIRD_PARTY.md"), "utf8");
const problems: string[] = [];

for (const p of [...pkgs.values()].sort((a, b) => a.name.localeCompare(b.name))) {
  const licence = licenceOf(p.path);
  if (!licence) problems.push(`${p.name}@${p.version}: no licence stated`);
  else if (!licenceOk(licence)) problems.push(`${p.name}@${p.version}: licence "${licence}" is not allowed`);
  for (const wasm of findWasm(p.path)) {
    if (!reviewed[wasm]) problems.push(`${wasm}: WebAssembly not yet checked by hand. Check what it contains, then add it to scripts/reviewed-wasm.json`);
  }
  if (!thirdParty.includes(`| ${p.name} |`)) problems.push(`${p.name}: missing from THIRD_PARTY.md`);
  console.log(`${p.name}@${p.version}  ${licence ?? "NONE"}`);
}

if (problems.length) {
  console.error(`\nLicence check failed:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`\nLicence check passed: ${pkgs.size} shipped packages.`);
