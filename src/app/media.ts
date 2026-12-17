// Getting at copied clips and sounds from the page: playable URLs and small pictures.
import type { SoundSource } from "../film/film.ts";
import { readStoredClip } from "../import/clipstore.ts";
import { library, type ClipRecord } from "../import/library.ts";
import { readSoundFile } from "../project/store.ts";
import { soundUrl } from "../sounds/library.ts";

let records = new Map<string, ClipRecord>();
const urls = new Map<string, Promise<string>>();

/** Reloads the list of copied clips. Call after an import. */
export async function refreshClips(): Promise<Map<string, ClipRecord>> {
  records = new Map((await library.all()).map((c) => [c.id, c]));
  return records;
}

export const clipRecord = (clipId: string) => records.get(clipId);

/** A URL for a copied clip, made once and kept for the session. */
export function clipUrl(clipId: string): Promise<string> {
  let url = urls.get(clipId);
  if (!url) {
    const rec = records.get(clipId);
    if (!rec) return Promise.reject(new Error("That clip isn't in this browser any more."));
    url = readStoredClip(rec.storedName).then((f) => URL.createObjectURL(f));
    url.catch(() => urls.delete(clipId));
    urls.set(clipId, url);
  }
  return url;
}

export async function clipFile(clipId: string): Promise<File> {
  const rec = records.get(clipId);
  if (!rec) throw new Error("That clip isn't in this browser any more.");
  return readStoredClip(rec.storedName);
}

export async function soundBlob(source: SoundSource): Promise<Blob> {
  if (source.kind === "library") {
    const res = await fetch(soundUrl(source.soundId));
    if (!res.ok) throw new Error("Couldn't load that sound");
    return res.blob();
  }
  return readSoundFile(source.storedName);
}

// Small pictures of clips, made one at a time with a single hidden video element.
const thumbs = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();
let maker: HTMLVideoElement | null = null;

/** A picture of a clip at a moment, about 240 pixels wide. */
export function thumbnail(clipId: string, sec: number): Promise<string> {
  const key = `${clipId}@${sec.toFixed(2)}`;
  let t = thumbs.get(key);
  if (!t) {
    t = (queue = queue.catch(() => undefined).then(() => makeThumb(clipId, sec))) as Promise<string>;
    t.catch(() => thumbs.delete(key));
    thumbs.set(key, t);
  }
  return t;
}

async function makeThumb(clipId: string, sec: number): Promise<string> {
  const url = await clipUrl(clipId);
  maker ??= Object.assign(document.createElement("video"), { muted: true, preload: "auto", playsInline: true });
  const v = maker;
  if (v.src !== url) {
    v.src = url;
    await new Promise<void>((resolve, reject) => {
      v.onloadedmetadata = () => resolve();
      v.onerror = () => reject(new Error("Can't read this clip"));
    });
  }
  await new Promise<void>((resolve) => {
    v.onseeked = () => resolve();
    v.currentTime = Math.min(Math.max(0, sec), Math.max(0, v.duration - 0.05));
  });
  const w = 240;
  const h = Math.max(1, Math.round((w * v.videoHeight) / Math.max(1, v.videoWidth)));
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext("2d")?.drawImage(v, 0, 0, w, h);
  return URL.createObjectURL(await canvas.convertToBlob({ type: "image/jpeg", quality: 0.75 }));
}
