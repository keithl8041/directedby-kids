// Writes the full licence text of every package we ship into a build (licences/third-party.txt),
// because those licences ask for their text to travel with the code. Fails if one is missing.
// Usage: node scripts/make-notices.ts <dist folder>
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pkgs, root } from "./shipped.ts";

const out = join(process.argv[2] ?? "dist", "licences");
/** For packages that don't include their licence text. Named after the package, with / as __. */
const ours = join(root, "scripts/licence-texts");
const missing: string[] = [];
const parts = ["Open-source software in Directed by Kids. Each package is followed by its licence.\nSource code for each is on npmjs.com under its name and version.\n"];

for (const p of [...pkgs.values()].sort((a, b) => a.name.localeCompare(b.name))) {
  const files = readdirSync(p.path).filter((f) => /^(licen[cs]e|copying|notice|thirdpartynotices)/i.test(f)).map((f) => join(p.path, f));
  const kept = join(ours, `${p.name.replace("/", "__")}.txt`);
  if (existsSync(kept)) files.push(kept);
  if (!files.length) {
    missing.push(p.name);
    continue;
  }
  parts.push(`${"=".repeat(78)}\n${p.name} ${p.version}\n${"=".repeat(78)}\n\n${files.map((f) => readFileSync(f, "utf8").trim()).join("\n\n")}\n`);
}
if (missing.length) {
  console.error(`No licence text for: ${missing.join(", ")}. Add each to scripts/licence-texts/.`);
  process.exit(1);
}
// The speech model isn't a package, but it's ours to credit too.
parts.push(`${"=".repeat(78)}\nWhisper (speech model weights)\n${"=".repeat(78)}\n\n${readFileSync(join(ours, "whisper.txt"), "utf8").trim()}\n`);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "third-party.txt"), parts.join("\n"));
console.log(`Licence texts for ${pkgs.size} packages.`);
