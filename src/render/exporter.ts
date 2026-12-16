// Main-thread side of an export: mix the sound, then hand everything to the worker.
import type { Film } from "../film/film.ts";
import { mixFilm } from "./audio.ts";
import type { ExportClip, ExportMessage, ExportReport, ExportRequest } from "./export-types.ts";

export type ExportHandle = { done: Promise<ExportReport>; cancel: () => void };

export function exportFilm(
  film: Film,
  clips: ExportClip[],
  openClip: (clipId: string) => Promise<File>,
  outputName: string,
  onProgress: (fraction: number, stage: string) => void,
): ExportHandle {
  const worker = new Worker(new URL("./export.worker.ts", import.meta.url), { type: "module" });
  let cancelled = false;
  let stop: (e: Error) => void = () => undefined;
  const stopped = new Promise<never>((_, reject) => {
    stop = reject;
  });
  const work = (async () => {
    onProgress(0, "Mixing the sound");
    const mix = await mixFilm(film, openClip);
    if (cancelled) throw new DOMException("Stopped", "AbortError");
    const channels = mix ? Array.from({ length: mix.numberOfChannels }, (_, i) => mix.getChannelData(i).slice()) : [];
    const req: ExportRequest = {
      type: "export", film, clips, outputName,
      audio: mix ? { sampleRate: mix.sampleRate, channels } : null,
    };
    return new Promise<ExportReport>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<ExportMessage>) => {
        const m = e.data;
        if (m.type === "progress") onProgress(m.frame / m.frameCount, "Making the film");
        else if (m.type === "done") resolve(m.report);
        else reject(new Error(m.message));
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

export async function exportedFile(name: string): Promise<File> {
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("exports");
  return (await dir.getFileHandle(name)).getFile();
}
