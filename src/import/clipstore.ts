// Copying clips into the browser's private storage (SPEC 4.7, "Copying rules").
// One file at a time, streamed in pieces, to a temporary name; check the size
// and fingerprint, then rename. A partial file is never left behind as a clip.
import { fingerprint } from "./fingerprint.ts";

const FOLDER = "clips";
const PARTIAL = ".part";

export async function clipsFolder(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(FOLDER, { create: true });
}

export class CopyCheckFailed extends Error {
  override name = "CopyCheckFailed";
}

export async function copyIntoStorage(
  file: File,
  storedName: string,
  expectedFingerprint: string,
  onProgress: (bytes: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  const dir = await clipsFolder();
  const tempName = storedName + PARTIAL;
  const temp = await dir.getFileHandle(tempName, { create: true });
  const out = await temp.createWritable();
  let copied = 0;
  try {
    const reader = file.stream().getReader();
    try {
      for (;;) {
        signal?.throwIfAborted();
        const { done, value } = await reader.read();
        if (done) break;
        await out.write(value);
        copied += value.byteLength;
        onProgress(copied);
      }
    } finally {
      reader.releaseLock();
    }
    await out.close();
  } catch (e) {
    await out.abort().catch(() => undefined);
    await dir.removeEntry(tempName).catch(() => undefined);
    throw e;
  }
  const written = await temp.getFile();
  if (written.size !== file.size || (await fingerprint(written)) !== expectedFingerprint) {
    await dir.removeEntry(tempName).catch(() => undefined);
    throw new CopyCheckFailed(`Copy of ${file.name} doesn't match the original`);
  }
  await temp.move(storedName);
}

/** Removes partial copies left by a closed tab or a crash. */
export async function removePartials(): Promise<number> {
  const dir = await clipsFolder();
  let removed = 0;
  for await (const name of dir.keys()) {
    if (name.endsWith(PARTIAL)) {
      await dir.removeEntry(name);
      removed++;
    }
  }
  return removed;
}

/** Deletes every stored clip. For the lab page and tests. */
export async function removeAllClips(): Promise<void> {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(FOLDER, { recursive: true }).catch(() => undefined);
}

export async function readStoredClip(storedName: string): Promise<File> {
  return (await (await clipsFolder()).getFileHandle(storedName)).getFile();
}
