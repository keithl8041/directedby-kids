/// <reference lib="webworker" />
// Re-encodes a finished movie so it fits under a size limit (smaller.ts).
import {
  ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality,
  getFirstEncodableAudioCodec, getFirstEncodableVideoCodec,
} from "mediabunny";
import { FPS } from "../film/film.ts";
import type { SmallerMessage, SmallerRequest } from "./smaller.ts";

const scope = self as unknown as DedicatedWorkerGlobalScope;
const post = (m: SmallerMessage, move: Transferable[] = []) => scope.postMessage(m, move);

async function encode({ file, plan }: SmallerRequest, videoBits: number): Promise<ArrayBuffer> {
  const { width, height } = plan;
  const video = await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width, height, frameRate: FPS });
  if (!video) throw new Error("No video encoder");
  const audio = await getFirstEncodableAudioCodec(["aac", "opus"]);
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const conversion = await Conversion.init({
      input, output,
      video: { width, height, fit: "contain", codec: video, quality: new Quality({ bitrate: videoBits, bitrateMode: "variable" }), keyFrameInterval: 2, forceTranscode: true },
      audio: audio ? { codec: audio, quality: new Quality({ bitrate: plan.audio }), forceTranscode: true } : {},
    });
    // Never hand back a copy that has quietly lost its picture or sound.
    if (!conversion.isValid || conversion.discardedTracks.length) throw new Error("This movie can't be copied smaller");
    conversion.onProgress = (fraction) => post({ type: "progress", fraction });
    await conversion.execute();
    if (!target.buffer) throw new Error("Nothing was made");
    return target.buffer;
  } finally {
    input.dispose();
  }
}

async function run(req: SmallerRequest) {
  let data = await encode(req, req.plan.video);
  // Busy pictures can run over. Once more, with the bitrate cut by how far over it was.
  if (data.byteLength > req.maxBytes) data = await encode(req, Math.floor((req.plan.video * req.maxBytes * 0.85) / data.byteLength));
  if (data.byteLength > req.maxBytes) throw new Error("Still too big");
  post({ type: "done", data }, [data]);
}

scope.onmessage = (e: MessageEvent<SmallerRequest>) => {
  run(e.data).catch((err: unknown) => post({ type: "error", message: err instanceof Error ? err.message : String(err) }));
};
