// Fails the build if any library sound is missing its file or its source, author or
// licence (SPEC 4.4). Run by `npm run build` and `npm run build:lab`.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "public", "sounds");
type Entry = Record<string, unknown>;
const manifest = JSON.parse(readFileSync(join(process.cwd(), "src", "sounds", "manifest.json"), "utf8")) as Entry[];
const problems: string[] = [];
const ids = new Set<string>();

for (const [i, e] of manifest.entries()) {
  const name = typeof e.id === "string" ? e.id : `entry ${i + 1}`;
  for (const key of ["id", "name", "group", "file", "source", "author", "licence"]) {
    if (typeof e[key] !== "string" || !(e[key] as string).trim()) problems.push(`${name}: no ${key}`);
  }
  if (typeof e.durationSec !== "number" || !(e.durationSec > 0)) problems.push(`${name}: no length`);
  if (typeof e.file === "string" && !existsSync(join(dir, e.file))) problems.push(`${name}: ${e.file} is missing`);
  if (ids.has(name)) problems.push(`${name}: listed twice`);
  ids.add(name);
}
const listed = new Set(manifest.map((e) => e.file));
for (const f of readdirSync(dir)) if (!listed.has(f)) problems.push(`public/sounds/${f} isn't in src/sounds/manifest.json`);

if (problems.length) {
  console.error(`Sound library check failed:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`Sound library check passed: ${manifest.length} sounds.`);
