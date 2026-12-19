/// <reference lib="webworker" />
// Speech to text in a worker (SPEC 5.5). Reads a stored clip, pulls out its sound,
// and runs Whisper through Transformers.js. Models come only from our own host.
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";
import { ALL_FORMATS, AudioSampleSink, BlobSource, Input } from "mediabunny";
import { modelHost } from "./host.ts";
import { downloadBytes, modelById, type SpeechDevice } from "./models.ts";
import { ortPath } from "./paths.ts";
import { mixToMono, resample, WHISPER_RATE } from "./resample.ts";
import { isHeard, loudnessNotes, windowsDb, type Loudness } from "./loudness.ts";
import { cleanChunks, dropLikelyMadeUp, type RawChunk, type TranscriptLine } from "./transcript.ts";
// The runtime's own script, served from this site. Its threads start by loading this file,
// and a worker can only load a script from its own site. Bundled into this worker instead,
// the threads would run this worker's code and never start. Small (53 KB), so no model host.
import ortScriptUrl from "../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs?url";

export type SpeechRequest =
  | { type: "load"; modelId: string; device: SpeechDevice }
  | { type: "transcribe"; storedName: string; listen: boolean }
  /** Sound from the microphone, one channel at 16 kHz: a spoken story answer (backlog B22). */
  | { type: "hear"; samples: Float32Array };

export type SpeechEvent =
  | { type: "progress"; loaded: number; total: number }
  | { type: "loaded"; modelId: string; device: SpeechDevice; seconds: number; downloadBytes: number; threads: number }
  | { type: "stage"; stage: "sound" | "listening" }
  | { type: "done"; lines: TranscriptLine[]; durationSec: number; soundSeconds: number; listenSeconds: number; loudness: Loudness; droppedLines: number }
  | { type: "error"; message: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
const post = (e: SpeechEvent) => scope.postMessage(e);

const host = modelHost();
env.allowLocalModels = false;
env.allowRemoteModels = true;
env.remoteHost = `${host}models/`;
// Transformers.js 4.3.2 drops the revision while it works out which files to fetch,
// so the pinned revision is written into the path template when a model loads (see paths.ts).
// Transformers.js would otherwise fetch the runtime from a CDN, which our CSP blocks.
// We fetch and cache it ourselves below instead.
env.useWasmCache = false;

let asr: AutomaticSpeechRecognitionPipeline | null = null;

const CACHE = "directedby-kids-speech";

/** Fetches a file once and keeps it in the browser's cache, reporting progress. */
async function cachedBytes(url: string, onBytes: (n: number) => void): Promise<ArrayBuffer> {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(url);
  if (hit) {
    const buf = await hit.arrayBuffer();
    onBytes(buf.byteLength);
    return buf;
  }
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Could not get ${url} (${res.status})`);
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    onBytes(value.byteLength);
  }
  const blob = new Blob(parts as BlobPart[]);
  await cache.put(url, new Response(blob, { headers: { "Content-Type": "application/wasm" } }));
  return blob.arrayBuffer();
}

async function load(modelId: string, device: SpeechDevice) {
  const model = modelById(modelId);
  if (!model) throw new Error("That model isn't on the list.");
  const started = performance.now();
  const onnx = env.backends.onnx as { versions?: { web?: string }; wasm?: { wasmBinary?: ArrayBuffer; wasmPaths?: unknown; numThreads?: number } };
  const version = onnx.versions?.web;
  if (!version || !onnx.wasm) throw new Error("The speech runtime didn't start.");

  // Progress across every file: the runtime first, then the model's files.
  const wasmUrl = `${host}${ortPath(version)}`;
  const total = downloadBytes(model, device) + 27_000_000;
  let wasmLoaded = 0;
  const files = new Map<string, number>();
  const report = () => post({ type: "progress", loaded: wasmLoaded + [...files.values()].reduce((a, b) => a + b, 0), total });

  if (!onnx.wasm.wasmBinary) {
    onnx.wasm.wasmBinary = await cachedBytes(wasmUrl, (n) => {
      wasmLoaded += n;
      report();
    });
  }
  onnx.wasm.wasmPaths = { mjs: new URL(ortScriptUrl, self.location.href).href, wasm: wasmUrl };

  env.remotePathTemplate = `{model}/${model.revision}/`;
  asr = (await pipeline("automatic-speech-recognition", model.repo, {
    device,
    dtype: model.dtype[device],
    progress_callback: (info: { status: string; file?: string; loaded?: number }) => {
      if (info.status === "progress" && info.file) {
        files.set(info.file, info.loaded ?? 0);
        report();
      } else if (info.status === "done" && info.file) {
        files.set(info.file, model.files[info.file]?.bytes ?? files.get(info.file) ?? 0);
        report();
      }
    },
  })) as AutomaticSpeechRecognitionPipeline;
  post({
    type: "loaded",
    modelId,
    device,
    seconds: (performance.now() - started) / 1000,
    downloadBytes: downloadBytes(model, device),
    threads: onnx.wasm.numThreads ?? 1,
  });
}

/** The clip's sound as one channel at 16 kHz. */
async function soundOf(storedName: string): Promise<{ samples: Float32Array; durationSec: number }> {
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("clips");
  const file = await (await dir.getFileHandle(storedName)).getFile();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const durationSec = await input.computeDuration();
    const track = await input.getPrimaryAudioTrack();
    if (!track) return { samples: new Float32Array(0), durationSec };
    const rate = track.sampleRate;
    const pieces: Float32Array[] = [];
    let length = 0;
    const sink = new AudioSampleSink(track);
    for await (const sample of sink.samples()) {
      const planes: Float32Array[] = [];
      for (let ch = 0; ch < sample.numberOfChannels; ch++) {
        const plane = new Float32Array(sample.numberOfFrames);
        sample.copyTo(plane, { planeIndex: ch, format: "f32-planar" });
        planes.push(plane);
      }
      sample.close();
      const mono = mixToMono(planes);
      pieces.push(mono);
      length += mono.length;
    }
    const joined = new Float32Array(length);
    let at = 0;
    for (const p of pieces) {
      joined.set(p, at);
      at += p.length;
    }
    return { samples: resample(joined, rate, WHISPER_RATE), durationSec };
  } finally {
    input.dispose();
  }
}

/**
 * Measures how loud the clip is and, with `listen`, turns its speech into timed lines.
 * Lines at the clip's background level are dropped: Whisper invents words over silence.
 */
async function transcribe(storedName: string, listen: boolean) {
  if (listen && !asr) throw new Error("Get the speech model first.");
  post({ type: "stage", stage: "sound" });
  const t0 = performance.now();
  const { samples, durationSec } = await soundOf(storedName);
  await listenTo(samples, durationSec, listen, t0);
}

/** The same for sound from the microphone, already one channel at 16 kHz. */
async function hear(samples: Float32Array) {
  if (!asr) throw new Error("Get the speech model first.");
  await listenTo(samples, samples.length / WHISPER_RATE, true, performance.now());
}

async function listenTo(samples: Float32Array, durationSec: number, listen: boolean, t0: number) {
  const t1 = performance.now();
  post({ type: "stage", stage: "listening" });
  let chunks: RawChunk[] = [];
  const db = windowsDb(samples, WHISPER_RATE);
  if (listen && asr && samples.length > WHISPER_RATE * 0.3) {
    const out = (await asr(samples, {
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5,
    })) as { chunks?: RawChunk[] };
    chunks = out.chunks ?? [];
  }
  const t2 = performance.now();
  const all = cleanChunks(chunks, durationSec);
  const lines = dropLikelyMadeUp(all.filter((l) => isHeard(db, l.startSec, l.endSec)));
  post({
    type: "done",
    lines,
    loudness: loudnessNotes(db),
    droppedLines: all.length - lines.length,
    durationSec,
    soundSeconds: (t1 - t0) / 1000,
    listenSeconds: (t2 - t1) / 1000,
  });
}

scope.onmessage = async (e: MessageEvent<SpeechRequest>) => {
  try {
    if (e.data.type === "load") await load(e.data.modelId, e.data.device);
    else if (e.data.type === "hear") await hear(e.data.samples);
    else await transcribe(e.data.storedName, e.data.listen);
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
};
