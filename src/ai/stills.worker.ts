/// <reference lib="webworker" />
// Pulls labelled stills from stored clips. Runs in a worker.
import { ALL_FORMATS, BlobSource, CanvasSink, Input } from "mediabunny";
import { frameDiff, pickStillTimes } from "./scenes.ts";

export type StillsRequest = { id: number; storedName: string; clipId: string; max: number; longSide: number; quality: number };
export type StillsResponse =
  | { id: number; ok: true; stills: { clipId: string; timeSec: number; jpeg: Blob }[] }
  | { id: number; ok: false; error: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;

function grey(canvas: OffscreenCanvas | HTMLCanvasElement): Uint8ClampedArray {
  const ctx = (canvas as OffscreenCanvas).getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const out = new Uint8ClampedArray(data.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = ((data[i * 4] ?? 0) * 3 + (data[i * 4 + 1] ?? 0) * 6 + (data[i * 4 + 2] ?? 0)) / 10;
  return out;
}

async function stills(req: StillsRequest) {
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("clips");
  const file = await (await dir.getFileHandle(req.storedName)).getFile();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("no video");
    const duration = await input.computeDuration();

    // Scene changes: tiny frames, four a second.
    const times = Array.from({ length: Math.max(1, Math.floor(duration * 4)) }, (_, i) => i / 4);
    const tiny = new CanvasSink(track, { width: 32, height: 18, fit: "fill", poolSize: 2 });
    const diffs: number[] = [];
    let previous: Uint8ClampedArray | null = null;
    for await (const wrapped of tiny.canvasesAtTimestamps(times)) {
      const g = wrapped ? grey(wrapped.canvas) : null;
      diffs.push(g && previous ? frameDiff(g, previous) : 0);
      if (g) previous = g;
    }
    const picks = pickStillTimes(times, diffs, duration, req.max);

    // The stills themselves: scaled down, JPEG.
    const w = track.displayWidth;
    const h = track.displayHeight;
    const scale = Math.min(1, req.longSide / Math.max(w, h));
    const sink = new CanvasSink(track, { width: Math.round(w * scale), height: Math.round(h * scale), fit: "fill" });
    const out: { clipId: string; timeSec: number; jpeg: Blob }[] = [];
    for await (const wrapped of sink.canvasesAtTimestamps(picks)) {
      if (!wrapped) continue;
      const jpeg = await (wrapped.canvas as OffscreenCanvas).convertToBlob({ type: "image/jpeg", quality: req.quality });
      out.push({ clipId: req.clipId, timeSec: wrapped.timestamp, jpeg });
    }
    return out;
  } finally {
    input.dispose();
  }
}

scope.onmessage = (e: MessageEvent<StillsRequest>) => {
  const req = e.data;
  stills(req).then(
    (s) => scope.postMessage({ id: req.id, ok: true, stills: s } satisfies StillsResponse),
    (err: unknown) => scope.postMessage({ id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) } satisfies StillsResponse),
  );
};
