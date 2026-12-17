// Films are saved in the browser's IndexedDB (SPEC 4.5); voiceover takes and the
// directors' own music are files in its private storage, next to the clips.
import { run } from "../import/library.ts";
import { readProject, type Project } from "./project.ts";

export const projects = {
  async all(): Promise<Project[]> {
    const rows = await run<unknown[]>("projects", "readonly", (s) => s.getAll());
    return rows.map(readProject).filter((p): p is Project => p !== null).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async get(id: string): Promise<Project | null> {
    return readProject(await run<unknown>("projects", "readonly", (s) => s.get(id)));
  },
  save: (p: Project) => run("projects", "readwrite", (s) => s.put(p)),
  remove: (id: string) => run("projects", "readwrite", (s) => s.delete(id)),
};

const SOUNDS = "sounds";

async function soundsFolder(): Promise<FileSystemDirectoryHandle> {
  return (await navigator.storage.getDirectory()).getDirectoryHandle(SOUNDS, { create: true });
}

/** Keeps a recording or a music file. Returns the name it's stored under. */
export async function saveSoundFile(data: Blob, extension: string): Promise<string> {
  const name = `${crypto.randomUUID()}.${extension.replace(/[^a-z0-9]/gi, "").slice(0, 5) || "bin"}`;
  const handle = await (await soundsFolder()).getFileHandle(name, { create: true });
  const out = await handle.createWritable();
  try {
    await out.write(data);
    await out.close();
  } catch (e) {
    await out.abort().catch(() => undefined);
    await (await soundsFolder()).removeEntry(name).catch(() => undefined);
    throw e;
  }
  return name;
}

export async function readSoundFile(storedName: string): Promise<File> {
  return (await (await soundsFolder()).getFileHandle(storedName)).getFile();
}

/** Asks the browser to keep our storage when space runs low (SPEC 4.5). True if it agreed. */
export async function askToKeepStorage(): Promise<boolean> {
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
