// What this browser can do (backlog B8). Checks for features, never for a browser's name (SPEC 7),
// and decides what to offer: everything, editing without Make My Movie, or a friendly "use
// Chrome or Edge" screen. What's missing is listed for grown-ups.
import { useEffect, useState } from "react";

export type Feature =
  | "videoDecoder" | "videoDecode" | "videoEncoder" | "videoEncode" | "audioEncode" | "webgl2" | "offscreenCanvas"
  | "storage" | "syncFiles" | "isolated" | "cameraFolder";

export type Support = Record<Feature, boolean>;

export type Level = "full" | "no-movie" | "none";

/** What each feature is for, in words for grown-ups. */
export const FEATURE_WORDS: Record<Feature, string> = {
  videoDecoder: "Reading video (WebCodecs VideoDecoder)",
  videoDecode: "Reading H.264 video, which cameras and phones make",
  videoEncoder: "Making video (WebCodecs VideoEncoder)",
  videoEncode: "Making H.264 or VP9 video at film size",
  audioEncode: "Making AAC or Opus sound",
  webgl2: "Drawing the picture (WebGL 2)",
  offscreenCanvas: "Drawing in the background (OffscreenCanvas)",
  storage: "Keeping clips in the browser (Origin Private File System)",
  syncFiles: "Writing the finished film (file sync access handles in workers)",
  isolated: "Fast speech to text (cross-origin isolation)",
  cameraFolder: "Opening the camera as a folder (File System Access)",
};

/** Without these, the editor can't work at all. */
const NEEDED: Feature[] = ["videoDecoder", "videoDecode", "webgl2", "offscreenCanvas", "storage"];
/**
 * Without these, everything works except Make My Movie. (Without file writing in workers, films
 * are made in memory or into a file the grown-up picks instead: backlog B10.)
 */
const FOR_MOVIE: Feature[] = ["videoEncoder", "videoEncode"];

export function level(s: Support): Level {
  if (NEEDED.some((f) => !s[f])) return "none";
  if (FOR_MOVIE.some((f) => !s[f])) return "no-movie";
  return "full";
}

export function missing(s: Support): Feature[] {
  return (Object.keys(FEATURE_WORDS) as Feature[]).filter((f) => !s[f]);
}

/** Cameras and phones record H.264, so without it there's nothing to edit. */
async function decodesH264(): Promise<boolean> {
  if (typeof VideoDecoder === "undefined") return false;
  const r = await VideoDecoder.isConfigSupported({ codec: "avc1.640028", codedWidth: 1920, codedHeight: 1080 }).catch(() => null);
  return !!r?.supported;
}

async function encodes(): Promise<boolean> {
  if (typeof VideoEncoder === "undefined") return false;
  for (const codec of ["avc1.640028", "vp09.00.40.08"]) {
    const r = await VideoEncoder.isConfigSupported({ codec, width: 1920, height: 1080, bitrate: 8_000_000, framerate: 30 }).catch(() => null);
    if (r?.supported) return true;
  }
  return false;
}

async function encodesAudio(): Promise<boolean> {
  if (typeof AudioEncoder === "undefined") return false;
  for (const codec of ["mp4a.40.2", "opus"]) {
    const r = await AudioEncoder.isConfigSupported({ codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128_000 }).catch(() => null);
    if (r?.supported) return true;
  }
  return false;
}

function webgl2(): boolean {
  try {
    return typeof OffscreenCanvas !== "undefined" && !!new OffscreenCanvas(1, 1).getContext("webgl2");
  } catch {
    return false;
  }
}

/** The browser's file storage, where clips are kept. Some browsers have it but won't open it (private windows, some test builds). */
async function opensStorage(): Promise<boolean> {
  try {
    await navigator.storage.getDirectory();
    return true;
  } catch {
    return false;
  }
}

/** Sync access handles only exist inside workers, so ask one. */
function syncFiles(): Promise<boolean> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./support.worker.ts", import.meta.url), { type: "module" });
    } catch {
      resolve(false);
      return;
    }
    const done = (ok: boolean) => {
      worker.terminate();
      resolve(ok);
    };
    worker.onmessage = (e: MessageEvent<boolean>) => done(e.data === true);
    worker.onerror = () => done(false);
    setTimeout(() => done(false), 3000);
  });
}

let checked: Promise<Support> | null = null;

export function checkSupport(): Promise<Support> {
  checked ??= (async () => {
    const [videoDecode, videoEncode, audioEncode, sync, storage] = await Promise.all([decodesH264(), encodes(), encodesAudio(), syncFiles(), opensStorage()]);
    return {
      videoDecoder: typeof VideoDecoder !== "undefined",
      videoDecode,
      videoEncoder: typeof VideoEncoder !== "undefined",
      videoEncode,
      audioEncode,
      webgl2: webgl2(),
      offscreenCanvas: typeof OffscreenCanvas !== "undefined",
      storage,
      syncFiles: sync,
      isolated: typeof crossOriginIsolated !== "undefined" && crossOriginIsolated,
      cameraFolder: "showDirectoryPicker" in window,
    };
  })();
  return checked;
}

/** The check's result, once it's done (null until then). */
export function useSupport(): Support | null {
  const [s, setS] = useState<Support | null>(null);
  useEffect(() => {
    let live = true;
    void checkSupport().then((r) => live && setS(r));
    return () => {
      live = false;
    };
  }, []);
  return s;
}
