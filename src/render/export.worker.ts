/// <reference lib="webworker" />
// Renders and encodes a film. Picture and sound go into one MP4 written straight to private
// storage, so a long film doesn't have to fit in memory; or, when that can't be used, into
// memory or a file the grown-up picked (ExportTarget).
import {
  ALL_FORMATS, AudioSample, AudioSampleSource, BlobSource, CanvasSource, Input, Mp4OutputFormat, Output,
  BufferTarget, QUALITY_HIGH, Quality, StreamTarget, type StreamTargetChunk, VideoSampleSink, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec,
} from "mediabunny";
import { FPS, filmSize, filterFor, isClipShot, sourceTimeForFrame, timeline } from "../film/film.ts";
import { Words } from "./compose.ts";
import { NO_ROOM, bytesNeeded, hasRoom, isQuotaError, videoBitrate } from "./space.ts";
import { Renderer } from "./renderer.ts";
import type { ExportMessage, ExportReport, ExportRequest } from "./export-types.ts";

const scope = self as unknown as DedicatedWorkerGlobalScope;
const post = (m: ExportMessage) => scope.postMessage(m);
/** Ask for a moment just after the frame time, so rounding never picks the frame before. */
const EPSILON = 1e-4;

async function storedFile(storedName: string): Promise<File> {
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("clips");
  return (await dir.getFileHandle(storedName)).getFile();
}

class NoRoom extends Error {
  constructor(readonly detail = "") {
    super(NO_ROOM);
  }
}

async function run(req: ExportRequest) {
  const started = performance.now();
  const { film } = req;
  const { width, height } = filmSize(film.shape, req.small);
  const plan = timeline(film);
  const clips = new Map(req.clips.map((c) => [c.id, c]));

  const videoCodec = await getFirstEncodableVideoCodec(["avc", "vp9", "av1"], { width, height, frameRate: FPS });
  if (!videoCodec) throw new Error("This laptop can't make video files.");
  const audioCodec = req.audio
    ? await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: req.audio.channels.length, sampleRate: req.audio.sampleRate })
    : null;
  const notes: string[] = [];
  if (videoCodec !== "avc") notes.push(`This laptop can't make H.264 video, so the film uses ${videoCodec.toUpperCase()}. It plays in Chrome and Edge but may not play everywhere.`);
  if (req.audio && audioCodec !== "aac") notes.push(audioCodec ? "This laptop can't make AAC sound, so the film uses Opus sound. It plays in Chrome and Edge but may not play on every TV or phone." : "This laptop can't make sound files, so the film has no sound.");

  // Records each write, so a storage error can say what was being written.
  const writes = { count: 0, bytes: 0, end: 0, last: "" };
  const sink = await openTarget(req, plan.durationSec, width, height, writes);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: sink.target });

  const canvas = new OffscreenCanvas(width, height);
  const renderer = new Renderer(canvas, width, height);
  const words = new Words(width, height);
  const video = new CanvasSource(canvas, { codec: videoCodec, quality: new Quality({ bitrate: videoBitrate(width, height), bitrateMode: "variable" }), keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: FPS });
  const audio = audioCodec ? new AudioSampleSource({ codec: audioCodec, quality: QUALITY_HIGH }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();

  const distinctSourceFrames: number[] = [];
  const timing = { decodeMs: 0, renderMs: 0, encodeMs: 0, audioMs: 0 };
  let mark = performance.now();
  const lap = (key: keyof typeof timing) => {
    const now = performance.now();
    timing[key] += now - mark;
    mark = now;
  };
  try {
    for (const shot of plan.shots) {
      if (!isClipShot(shot)) {
        // A title card: the same picture for every frame of the shot.
        mark = performance.now();
        const card = words.card(shot);
        for (let frame = shot.startFrame; frame < shot.endFrame; frame++) {
          renderer.renderCard(card.source, card.key);
          lap("renderMs");
          await video.add(frame / FPS, 1 / FPS);
          lap("encodeMs");
          if (frame % 15 === 0) post({ type: "progress", frame, frameCount: plan.frameCount });
        }
        distinctSourceFrames.push(0);
        continue;
      }
      const clip = clips.get(shot.clipId);
      if (!clip) throw new Error(`Missing clip ${shot.clipId}`);
      const input = new Input({ source: new BlobSource(await storedFile(clip.storedName)), formats: ALL_FORMATS });
      try {
        const track = await input.getPrimaryVideoTrack();
        if (!track) throw new Error(`No video in ${shot.clipId}`);
        const sink = new VideoSampleSink(track);
        const frames = Array.from({ length: shot.endFrame - shot.startFrame }, (_, k) => shot.startFrame + k);
        const times = frames.map((f) => sourceTimeForFrame(shot, f) + EPSILON);
        const chosen = filterFor(film, shot);
        const caption = shot.caption?.trim() ? words.caption(shot.caption.trim()) : undefined;
        const seen = new Set<number>();
        let k = 0;
        mark = performance.now();
        for await (const sample of sink.samplesAtTimestamps(times)) {
          lap("decodeMs");
          const frame = frames[k++] as number;
          if (sample) {
            seen.add(sample.timestamp);
            const vf = sample.toVideoFrame();
            renderer.render(vf, {
              sourceWidth: track.displayWidth, sourceHeight: track.displayHeight,
              filterId: chosen?.id, strength: chosen?.strength, time: frame / FPS, overlay: caption, rotation: sample.rotation,
            });
            vf.close();
            sample.close();
          }
          lap("renderMs");
          await video.add(frame / FPS, 1 / FPS);
          lap("encodeMs");
          if (frame % 15 === 0) post({ type: "progress", frame, frameCount: plan.frameCount });
        }
        distinctSourceFrames.push(seen.size);
      } finally {
        input.dispose();
      }
    }

    mark = performance.now();
    if (audio && req.audio) {
      const { sampleRate, channels } = req.audio;
      const total = Math.min(channels[0]?.length ?? 0, Math.round(plan.durationSec * sampleRate));
      const chunk = sampleRate; // one second at a time
      for (let at = 0; at < total; at += chunk) {
        const n = Math.min(chunk, total - at);
        const planar = new Float32Array(n * channels.length);
        channels.forEach((ch, i) => planar.set(ch.subarray(at, at + n), i * n));
        const sample = new AudioSample({ data: planar, format: "f32-planar", numberOfChannels: channels.length, sampleRate, timestamp: at / sampleRate });
        await audio.add(sample);
        sample.close();
      }
    }
    await output.finalize();
    lap("audioMs");
  } catch (e) {
    await output.cancel().catch(() => undefined);
    await sink.discard();
    if (!isQuotaError(e)) throw e;
    const est = await navigator.storage.estimate().catch(() => ({ quota: undefined, usage: undefined }));
    throw new NoRoom(
      `${e instanceof Error ? e.message : String(e)} After ${writes.count} writes (${writes.bytes} bytes, file end ${writes.end}); failed on ${writes.last}. ` +
        `Film ${plan.durationSec.toFixed(1)} s at ${width}×${height}. Quota ${est.quota}, used ${est.usage}.`,
    );
  }

  const data = sink.result();
  const done: ExportMessage = {
    type: "done",
    ...(data ? { data } : {}),
    report: {
      outputName: req.outputName, videoCodec, audioCodec, fallbackNote: notes.length ? notes.join(" ") : null,
      width, height, frameCount: plan.frameCount, durationSec: plan.durationSec,
      seconds: (performance.now() - started) / 1000, distinctSourceFrames,
      timing: Object.fromEntries(Object.entries(timing).map(([k, v]) => [k, Math.round(v)])) as ExportReport["timing"],
    },
  };
  scope.postMessage(done, data ? [data] : []);
}

type Writes = { count: number; bytes: number; end: number; last: string };
type Sink = { target: BufferTarget | StreamTarget; discard: () => Promise<void>; result: () => ArrayBuffer | undefined };

/** Opens where the film goes (export-types.ts ExportTarget). */
async function openTarget(req: ExportRequest, durationSec: number, width: number, height: number, writes: Writes): Promise<Sink> {
  const record = (bytes: number, position: number) => {
    writes.count++;
    writes.bytes += bytes;
    writes.end = Math.max(writes.end, position + bytes);
    writes.last = `${bytes} bytes at ${position}`;
  };
  const { target } = req;

  if (target.kind === "memory") {
    const buffer = new BufferTarget();
    return { target: buffer, discard: async () => undefined, result: () => buffer.buffer ?? undefined };
  }

  if (target.kind === "file") {
    // A file the grown-up picked, outside the browser's storage, so its quota doesn't apply.
    const out = await target.handle.createWritable();
    const writable = new WritableStream<StreamTargetChunk>({
      async write(chunk) {
        await out.write({ type: "write", position: chunk.position, data: chunk.data });
        record(chunk.data.byteLength, chunk.position);
      },
      close: () => out.close(),
      abort: () => out.abort(),
    });
    return { target: new StreamTarget(writable, { chunked: true }), discard: () => out.abort().catch(() => undefined), result: () => undefined };
  }

  if (!hasRoom(bytesNeeded(durationSec, width, height), await navigator.storage.estimate().catch(() => ({})))) throw new NoRoom();
  const exportsDir = await (await navigator.storage.getDirectory()).getDirectoryHandle("exports", { create: true });
  // A sync access handle writes straight into the file. createWritable() writes a hidden copy
  // and sends each piece through the browser's blob store, and Keith's Chrome refused a write
  // that way at 80 MB with 10 GB free.
  const handle = await (await exportsDir.getFileHandle(req.outputName, { create: true })).createSyncAccessHandle();
  handle.truncate(0);
  const writable = new WritableStream<StreamTargetChunk>({
    write(chunk) {
      let done = 0;
      while (done < chunk.data.byteLength) {
        const n = handle.write(chunk.data.subarray(done), { at: chunk.position + done });
        if (n <= 0) throw new DOMException("Nothing was written.", "QuotaExceededError");
        done += n;
      }
      record(done, chunk.position);
    },
    close() {
      handle.flush();
      handle.close();
    },
    abort: () => handle.close(),
  });
  return {
    target: new StreamTarget(writable, { chunked: true }),
    discard: async () => {
      try {
        handle.close();
      } catch {
        // already closed
      }
      await exportsDir.removeEntry(req.outputName).catch(() => undefined);
    },
    result: () => undefined,
  };
}

scope.onmessage = (event: MessageEvent<ExportRequest>) => {
  run(event.data).catch((e: unknown) =>
    post({ type: "error", message: e instanceof Error ? e.message : String(e), noRoom: e instanceof NoRoom || isQuotaError(e), detail: e instanceof NoRoom ? e.detail : "" }),
  );
};
