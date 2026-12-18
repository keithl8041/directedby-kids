// Main-thread side of an export: mix the sound, then hand everything to the worker.
import { filmSize, timeline, type Film } from "../film/film.ts";
import { mixFilm, type OpenSound } from "./audio.ts";
import type { ExportClip, ExportMessage, ExportReport, ExportRequest, ExportTarget } from "./export-types.ts";
import { NO_ROOM, bytesNeeded, hasRoom } from "./space.ts";

/** The film didn't fit. Its message is plain words, ready to show as it is. */
export class NoRoomError extends Error {
  /** What the browser said and what was being written, for whoever is fixing it. Never shown to directors. */
  constructor(readonly detail = "") {
    super(NO_ROOM);
    this.name = "NoRoomError";
  }
}

/** The report, and the film itself when it was made in memory. */
export type ExportResult = ExportReport & { film?: Blob };

export type ExportHandle = { done: Promise<ExportResult>; cancel: () => void };

export function exportFilm(
  film: Film,
  clips: ExportClip[],
  openClip: (clipId: string) => Promise<File>,
  outputName: string,
  onProgress: (fraction: number, stage: string) => void,
  openSound?: OpenSound,
  target: ExportTarget = { kind: "storage" },
  small = false,
): ExportHandle {
  const worker = new Worker(new URL("./export.worker.ts", import.meta.url), { type: "module" });
  let cancelled = false;
  let stop: (e: Error) => void = () => undefined;
  const stopped = new Promise<never>((_, reject) => {
    stop = reject;
  });
  const work = (async () => {
    // Check for room before the slow part, so a full laptop is said straight away.
    const { width, height } = filmSize(film.shape, small);
    if (target.kind === "storage") {
      const estimate = await navigator.storage.estimate().catch(() => ({}));
      if (!hasRoom(bytesNeeded(timeline(film).durationSec, width, height), estimate)) throw new NoRoomError();
    }
    onProgress(0, "Mixing the sound");
    const mix = await mixFilm(film, openClip, openSound);
    if (cancelled) throw new DOMException("Stopped", "AbortError");
    const channels = mix ? Array.from({ length: mix.numberOfChannels }, (_, i) => mix.getChannelData(i).slice()) : [];
    const req: ExportRequest = {
      type: "export", target, film, clips, outputName, small,
      audio: mix ? { sampleRate: mix.sampleRate, channels } : null,
    };
    return new Promise<ExportResult>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<ExportMessage>) => {
        const m = e.data;
        if (m.type === "progress") onProgress(m.frame / m.frameCount, "Making the film");
        else if (m.type === "done") resolve(m.data ? { ...m.report, film: new Blob([m.data], { type: "video/mp4" }) } : m.report);
        else reject(m.noRoom ? new NoRoomError(m.detail) : new Error(m.message));
      };
      worker.onerror = (e) => reject(new Error(e.message));
      worker.postMessage(req, channels.map((c) => c.buffer));
    });
  })();
  const done = Promise.race([work, stopped]).finally(() => worker.terminate());
  return {
    done,
    cancel: () => {
      cancelled = true;
      worker.terminate();
      stop(new DOMException("Stopped", "AbortError"));
    },
  };
}

/** Deletes every exported film kept in private storage. Each one has already been offered for saving. */
export async function clearExports(): Promise<void> {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry("exports", { recursive: true }).catch(() => undefined);
}

export async function exportedFile(name: string): Promise<File> {
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("exports");
  return (await dir.getFileHandle(name)).getFile();
}
