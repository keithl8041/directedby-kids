// Checks an exported film with ffmpeg, independently of the app's own code.
import { spawn, execFileSync } from "node:child_process";
import { containRect, FPS, isClipShot, OUTPUT_SIZE, timeline, type Film } from "../src/film/film.ts";

export type Probe = { videoCodec: string; audioCodec: string | null; width: number; height: number; fps: string; frames: number; videoDuration: number };

export function probeFile(path: string): Probe {
  const out = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-count_frames", "-show_streams", "-of", "json", path], { encoding: "utf8" })) as {
    streams: { codec_type: string; codec_name: string; width?: number; height?: number; r_frame_rate?: string; nb_read_frames?: string; duration?: string }[];
  };
  const v = out.streams.find((s) => s.codec_type === "video");
  const a = out.streams.find((s) => s.codec_type === "audio");
  if (!v) throw new Error("no video stream");
  return {
    videoCodec: v.codec_name, audioCodec: a?.codec_name ?? null, width: v.width ?? 0, height: v.height ?? 0,
    fps: v.r_frame_rate ?? "", frames: Number(v.nb_read_frames), videoDuration: Number(v.duration),
  };
}

const SCALE = 4; // analyse at quarter size

/** Streams every frame as greyscale at quarter size. */
async function eachFrame(path: string, w: number, h: number, fn: (frame: Buffer, index: number) => void) {
  const size = w * h;
  const ff = spawn("ffmpeg", ["-v", "error", "-i", path, "-an", "-vf", `scale=${w}:${h}:flags=area,format=gray`, "-f", "rawvideo", "-"]);
  let pending = Buffer.alloc(0);
  let index = 0;
  for await (const chunk of ff.stdout as AsyncIterable<Buffer>) {
    pending = Buffer.concat([pending, chunk]);
    while (pending.length >= size) {
      fn(pending.subarray(0, size), index++);
      pending = pending.subarray(size);
    }
  }
  await new Promise((resolve) => ff.on("close", resolve));
}

function meanIn(frame: Buffer, w: number, r: { x: number; y: number; width: number; height: number }) {
  let sum = 0;
  let n = 0;
  for (let y = Math.floor(r.y); y < Math.ceil(r.y + r.height); y++) {
    for (let x = Math.floor(r.x); x < Math.ceil(r.x + r.width); x++) {
      sum += frame[y * w + x] ?? 0;
      n++;
    }
  }
  return n ? sum / n : 0;
}

/** Where the fake card's white sync square lands in the output, shrunk to its middle. */
function flashRect(src: { width: number; height: number }, outW: number, outH: number) {
  const fs = Math.floor(Math.min(src.width, src.height) / 16);
  const fit = containRect(src.width, src.height, outW, outH);
  const s = fit.width / src.width;
  const x = fit.x + (src.width - 3 * fs) * s;
  const y = fit.y + fs * s;
  const size = 2 * fs * s;
  return { x: (x + size * 0.25) / SCALE, y: (y + size * 0.25) / SCALE, width: (size * 0.5) / SCALE, height: (size * 0.5) / SCALE };
}

export type PictureReport = {
  /** Film times (s) where the white square appears. */
  flashes: number[];
  /** Per shot: how many frames differ from the one before, and how many frames there are. */
  changes: { changed: number; frames: number }[];
};

export async function analysePicture(path: string, film: Film, sizes: Record<string, { width: number; height: number }>): Promise<PictureReport> {
  const { width, height } = OUTPUT_SIZE[film.shape];
  const w = width / SCALE;
  const h = height / SCALE;
  const plan = timeline(film);
  const flashes: number[] = [];
  const changes = plan.shots.map(() => ({ changed: 0, frames: 0 }));
  let wasLit = false;
  let previous: Buffer | null = null;
  await eachFrame(path, w, h, (frame, i) => {
    const s = plan.shots.findIndex((x) => i >= x.startFrame && i < x.endFrame);
    const shot = plan.shots[s];
    if (!shot || !isClipShot(shot)) return;
    const src = sizes[shot.clipId];
    if (!src) throw new Error(`no size for ${shot.clipId}`);
    const lit = meanIn(frame, w, flashRect(src, width, height)) > 200;
    if (lit && (!wasLit || i === shot.startFrame)) flashes.push(i / FPS);
    wasLit = lit;
    const fit = containRect(src.width, src.height, width, height);
    const fg = { x: fit.x / SCALE, y: fit.y / SCALE, width: fit.width / SCALE, height: fit.height / SCALE };
    const c = changes[s];
    if (c && previous && i > shot.startFrame) {
      let diff = 0;
      let n = 0;
      for (let y = Math.ceil(fg.y); y < Math.floor(fg.y + fg.height); y += 2) {
        for (let x = Math.ceil(fg.x); x < Math.floor(fg.x + fg.width); x += 2) {
          diff += Math.abs((frame[y * w + x] ?? 0) - (previous[y * w + x] ?? 0));
          n++;
        }
      }
      if (diff / n > 0.6) c.changed++;
    }
    if (c) c.frames++;
    previous = Buffer.from(frame);
  });
  return { flashes, changes };
}

/** Film times (s) where a beep starts. */
export async function beepTimes(path: string): Promise<number[]> {
  const rate = 48000;
  const ff = spawn("ffmpeg", ["-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", String(rate), "-f", "f32le", "-"]);
  const chunks: Buffer[] = [];
  for await (const chunk of ff.stdout as AsyncIterable<Buffer>) chunks.push(chunk);
  await new Promise((resolve) => ff.on("close", resolve));
  const all = Buffer.concat(chunks);
  const samples = new Float32Array(all.buffer, all.byteOffset, Math.floor(all.length / 4));
  const onsets: number[] = [];
  let quiet = rate; // samples since the last loud one
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i] ?? 0) > 0.05) {
      if (quiet > rate * 0.3) onsets.push(i / rate);
      quiet = 0;
    } else quiet++;
  }
  return onsets;
}

/** Saturation of one frame: 0 for black and white. */
export function saturationAt(path: string, timeSec: number, width: number, height: number): number {
  const w = Math.round(width / 8);
  const h = Math.round(height / 8);
  const raw = execFileSync("ffmpeg", ["-v", "error", "-ss", String(timeSec), "-i", path, "-frames:v", "1", "-vf", `scale=${w}:${h},format=rgb24`, "-f", "rawvideo", "-"]);
  let sum = 0;
  for (let i = 0; i + 2 < raw.length; i += 3) {
    const r = raw[i] ?? 0, g = raw[i + 1] ?? 0, b = raw[i + 2] ?? 0;
    sum += Math.max(r, g, b) - Math.min(r, g, b);
  }
  return sum / (raw.length / 3);
}
