import type { Film } from "../film/film.ts";

export type ExportClip = { id: string; storedName: string; width: number; height: number };

/**
 * Where the finished film goes (backlog B10):
 * - storage: the browser's private storage, then offered as a download. The usual way.
 * - memory: built in memory and handed back, for short films when storage is full or broken.
 * - file: straight into a file the grown-up picked, so the browser's storage isn't used at all.
 */
export type ExportTarget = { kind: "storage" } | { kind: "memory" } | { kind: "file"; handle: FileSystemFileHandle };

export type ExportRequest = {
  type: "export";
  target: ExportTarget;
  film: Film;
  clips: ExportClip[];
  /** Mixed sound, one Float32Array per channel. */
  audio: { sampleRate: number; channels: Float32Array[] } | null;
  outputName: string;
  /** Make it 720p, on low-power laptops (backlog B9). */
  small?: boolean;
};

export type ExportReport = {
  outputName: string;
  videoCodec: string;
  audioCodec: string | null;
  /** Plain-words note when we couldn't use H.264 or AAC. */
  fallbackNote: string | null;
  width: number;
  height: number;
  frameCount: number;
  durationSec: number;
  seconds: number;
  /** For each shot, how many different source frames were shown. Equal to the
   * source frame count for slower clips, which proves frames repeat, not blend. */
  distinctSourceFrames: number[];
  /** Where the time went, in milliseconds. Decode time includes waiting for the decoder. */
  timing: { decodeMs: number; renderMs: number; encodeMs: number; audioMs: number };
};

export type ExportMessage =
  | { type: "progress"; frame: number; frameCount: number }
  | { type: "done"; report: ExportReport; data?: ArrayBuffer }
  | { type: "error"; message: string; noRoom?: boolean; detail?: string };
