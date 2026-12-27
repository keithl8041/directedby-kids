// A smaller copy of a finished movie, for sending. Share menus and email both refuse big files.
import { timeline, type Film } from "../film/film.ts";
import { videoBitrate } from "./space.ts";

/** Chrome and Edge refuse to pass more than 50 MB to the laptop's share menu (Chromium's navigator_share.cc). */
export const SEND_LIMIT = 50 * 1024 * 1024;
/** Most email stops at 25 MB, and attaching a file makes it a third bigger. */
export const EMAIL_LIMIT = 18_000_000;

/** Below this the picture is too blocky at 720p to be worth sending. */
const LOWEST_VIDEO = 500_000;

export type CopyPlan = { width: number; height: number; video: number; audio: number };

/** The size and bitrates that keep a film under `maxBytes`, or null when it's too long to look any good. */
export function copyPlan(durationSec: number, width: number, height: number, maxBytes: number): CopyPlan | null {
  // 720p at most, and never bigger than the film itself. Even numbers, as video encoders need.
  const scale = Math.min(1, 720 / Math.min(width, height));
  const even = (n: number) => Math.round((n * scale) / 2) * 2;
  const size = { width: even(width), height: even(height) };
  // A tenth is left spare, because encoders only aim for the bitrate they're given.
  const total = (maxBytes * 8 * 0.9) / durationSec;
  const audio = total > 1_500_000 ? 128_000 : 96_000;
  const video = Math.min(Math.floor(total - audio), videoBitrate(size.width, size.height));
  return video < LOWEST_VIDEO ? null : { ...size, video, audio };
}

export type SmallerRequest = { file: Blob; plan: CopyPlan; maxBytes: number };
export type SmallerMessage = { type: "progress"; fraction: number } | { type: "done"; data: ArrayBuffer } | { type: "error"; message: string };

export const filmSeconds = (film: Film) => timeline(film).durationSec;

/** Makes the copy in a worker. Nothing is stored or sent: it comes back in memory. */
export function makeSmaller(req: SmallerRequest, onProgress: (fraction: number) => void): { done: Promise<Blob>; cancel: () => void } {
  const worker = new Worker(new URL("./smaller.worker.ts", import.meta.url), { type: "module" });
  const done = new Promise<Blob>((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<SmallerMessage>) => {
      const m = e.data;
      if (m.type === "progress") return onProgress(m.fraction);
      worker.terminate();
      if (m.type === "done") resolve(new Blob([m.data], { type: "video/mp4" }));
      else reject(new Error(m.message));
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message));
    };
    worker.postMessage(req);
  });
  return { done, cancel: () => worker.terminate() };
}
