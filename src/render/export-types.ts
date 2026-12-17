import type { Film } from "../film/film.ts";

export type ExportClip = { id: string; storedName: string; width: number; height: number };

export type ExportRequest = {
  type: "export";
  film: Film;
  clips: ExportClip[];
  /** Mixed sound, one Float32Array per channel. */
  audio: { sampleRate: number; channels: Float32Array[] } | null;
  outputName: string;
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
  | { type: "done"; report: ExportReport }
  | { type: "error"; message: string; noRoom?: boolean; detail?: string };
