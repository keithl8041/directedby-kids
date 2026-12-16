// Makes sure the fake CS-8 card exists (scripts/make-fake-camera.sh, needs ffmpeg).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, statSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = fileURLToPath(new URL("..", import.meta.url));
export const fakeCard = join(repoRoot, "fake-cs8");

export function ensureFakeCard(): string {
  if (!existsSync(fakeCard)) {
    execFileSync("bash", [join(repoRoot, "scripts/make-fake-camera.sh"), fakeCard], { stdio: "inherit" });
  }
  return fakeCard;
}

/** Every file under a folder, including hidden ones, with its SHA-256 and modified time. */
export function snapshot(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  (function walk(d: string) {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else out[relative(dir, full).split(sep).join("/")] = `${createHash("sha256").update(readFileSync(full)).digest("hex")} ${st.mtimeMs}`;
    }
  })(dir);
  return out;
}

export function listFiles(dir: string): string[] {
  return Object.keys(snapshot(dir)).sort();
}
