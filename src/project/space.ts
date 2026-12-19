// Room on this computer (backlog B12). Clips are copied into private storage and shared
// between films, so a clip is only deleted once no film uses it. Recordings and music
// files are deleted the same way. Nothing here touches the camera.
import { clipsFolder, removePartials } from "../import/clipstore.ts";
import { library, run, type ClipRecord } from "../import/library.ts";
import { clearExports } from "../render/exporter.ts";
import type { Project } from "./project.ts";
import { projects } from "./store.ts";

/** The clips no film uses. */
export function unusedClips(clips: ClipRecord[], films: Project[]): ClipRecord[] {
  const used = new Set(films.flatMap((f) => f.bin.map((c) => c.clipId)));
  return clips.filter((c) => !used.has(c.id));
}

/** Every recording or music file a film points at (they're named by `storedName` wherever they sit). */
export function usedSoundFiles(films: Project[]): Set<string> {
  const names = new Set<string>();
  const walk = (v: unknown, key: string) => {
    if (typeof v === "string") {
      if (key === "storedName") names.add(v);
    } else if (Array.isArray(v)) for (const x of v) walk(x, "");
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(films.map((f) => f.film), "");
  return names;
}

export type Room = {
  /** Bytes this site uses, and may use, as the browser reports them. Unknown when it won't say. */
  used: number | null;
  quota: number | null;
  /** Clips that no film uses, and how big they are together. */
  unused: ClipRecord[];
  unusedBytes: number;
};

export async function room(): Promise<Room> {
  const [estimate, clips, films] = await Promise.all([
    navigator.storage?.estimate?.().catch(() => null) ?? Promise.resolve(null),
    library.all().catch(() => [] as ClipRecord[]),
    projects.all().catch(() => [] as Project[]),
  ]);
  const unused = unusedClips(clips, films);
  return {
    used: estimate?.usage ?? null,
    quota: estimate?.quota ?? null,
    unused,
    unusedBytes: unused.reduce((a, c) => a + c.size, 0),
  };
}

/** Whether the site is close to its allowance: under 10% or 1 GB left, whichever is smaller. */
export function nearlyFull(r: Pick<Room, "used" | "quota">): boolean {
  if (r.used === null || r.quota === null || r.quota <= 0) return false;
  return r.quota - r.used < Math.min(r.quota * 0.1, 1_000_000_000);
}

async function deleteClip(c: ClipRecord, folder: FileSystemDirectoryHandle): Promise<void> {
  await folder.removeEntry(c.storedName).catch(() => undefined);
  await library.remove(c.id);
  await run("analysis", "readwrite", (s) => s.delete(c.id)).catch(() => undefined);
}

/**
 * Deletes the clips no film uses, and recordings no film uses, plus any stored file
 * nothing knows about. Returns how many clips went.
 */
export async function makeRoom(): Promise<number> {
  const [clips, films] = await Promise.all([library.all(), projects.all()]);
  const folder = await clipsFolder();
  const unused = unusedClips(clips, films);
  for (const c of unused) await deleteClip(c, folder);
  // Files in the clips folder with no record: left by a copy that never finished being recorded.
  const known = new Set(clips.filter((c) => !unused.includes(c)).map((c) => c.storedName));
  for await (const name of folder.keys()) if (!known.has(name)) await folder.removeEntry(name).catch(() => undefined);
  await deleteUnusedSounds(films);
  return unused.length;
}

async function deleteUnusedSounds(films: Project[]): Promise<void> {
  const used = usedSoundFiles(films);
  const root = await navigator.storage.getDirectory();
  const folder = await root.getDirectoryHandle("sounds").catch(() => null);
  if (!folder) return;
  for await (const name of folder.keys()) if (!used.has(name)) await folder.removeEntry(name).catch(() => undefined);
}

/** Deletes a film, then the clips and recordings only it used. */
export async function deleteFilm(id: string): Promise<void> {
  const film = await projects.get(id);
  await projects.remove(id);
  if (!film) return;
  const [clips, films] = await Promise.all([library.all(), projects.all()]);
  const had = new Set(film.bin.map((c) => c.clipId));
  const folder = await clipsFolder();
  // Only the clips this film had: a clip no film used before stays until Make room.
  for (const c of unusedClips(clips, films)) if (had.has(c.id)) await deleteClip(c, folder);
  await deleteUnusedSounds(films);
}

/** What's always safe to delete when the app starts: half-finished copies and old finished films. */
export async function tidyOnStart(): Promise<void> {
  await removePartials().catch(() => undefined);
  await clearExports().catch(() => undefined);
}
