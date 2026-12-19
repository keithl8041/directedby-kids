// Main-thread side of the speech worker.
import { filesFor, modelById, type SpeechDevice } from "./models.ts";
import { modelHost } from "./host.ts";
import { modelPath } from "./paths.ts";
import type { SpeechEvent, SpeechRequest } from "./speech.worker.ts";

export type Loaded = Extract<SpeechEvent, { type: "loaded" }>;
export type Heard = Extract<SpeechEvent, { type: "done" }>;

/** How long a load may go without any progress before giving up. Starting the model after the download sends none, so this allows for that too. */
export const STALL_MS = 90_000;

export class SpeechWorker {
  private worker = new Worker(new URL("./speech.worker.ts", import.meta.url), { type: "module" });
  private listener: ((e: SpeechEvent) => void) | null = null;
  private onActivity: (() => void) | null = null;

  constructor() {
    this.worker.onmessage = (e: MessageEvent<SpeechEvent>) => this.listener?.(e.data);
    // A worker that dies (out of memory, a graphics card failure) says nothing; without this, we'd wait for ever.
    this.worker.onerror = (e) => {
      e.preventDefault();
      this.listener?.({ type: "error", message: e.message || "The listening tool stopped." });
    };
  }

  private ask<T extends SpeechEvent["type"]>(req: SpeechRequest, want: T, onOther: (e: SpeechEvent) => void): Promise<Extract<SpeechEvent, { type: T }>> {
    return new Promise((resolve, reject) => {
      this.listener = (e) => {
        if (e.type === want) resolve(e as Extract<SpeechEvent, { type: T }>);
        else if (e.type === "error") reject(new Error(e.message));
        else onOther(e);
      };
      this.worker.postMessage(req);
    });
  }

  /**
   * Downloads (the first time) and starts the model. Gives up if nothing arrives for `stallMs`,
   * and stops the worker if `signal` is aborted (backlog B13).
   */
  load(modelId: string, device: SpeechDevice, onProgress: (loaded: number, total: number) => void, signal?: AbortSignal, stallMs = STALL_MS): Promise<Loaded> {
    let timer = 0;
    const stalled = new Promise<never>((_, reject) => {
      const arm = () => {
        clearTimeout(timer);
        timer = self.setTimeout(() => reject(new Error("The listening tool stopped downloading.")), stallMs);
      };
      arm();
      this.onActivity = arm;
    });
    const stopped = new Promise<never>((_, reject) => {
      if (!signal) return;
      const stop = () => {
        this.close();
        reject(signal.reason instanceof Error ? signal.reason : new DOMException("Stopped", "AbortError"));
      };
      if (signal.aborted) stop();
      else signal.addEventListener("abort", stop, { once: true });
    });
    const loaded = this.ask({ type: "load", modelId, device }, "loaded", (e) => {
      if (e.type === "progress") {
        this.onActivity?.();
        onProgress(e.loaded, e.total);
      }
    });
    return Promise.race([loaded, stalled, stopped]).finally(() => {
      clearTimeout(timer);
      this.onActivity = null;
    });
  }

  /** Timed lines of speech and a loudness summary. Without `listen`, only the loudness (no model needed). */
  transcribe(storedName: string, onStage: (stage: "sound" | "listening") => void, listen = true): Promise<Heard> {
    return this.ask({ type: "transcribe", storedName, listen }, "done", (e) => {
      if (e.type === "stage") onStage(e.stage);
    });
  }

  /** What's said in sound from the microphone (one channel at 16 kHz), as lines. Needs the model loaded. */
  hear(samples: Float32Array): Promise<Heard> {
    return this.ask({ type: "hear", samples }, "done", () => undefined);
  }

  close() {
    this.worker.terminate();
  }
}

/**
 * Whether a model's files are already in the browser's cache, so loading it downloads nothing.
 * Transformers.js keeps each file under its full address in the "transformers-cache" cache.
 */
export async function modelIsHere(modelId: string, device: SpeechDevice): Promise<boolean> {
  const model = modelById(modelId);
  if (!model || typeof caches === "undefined") return false;
  try {
    const cache = await caches.open("transformers-cache");
    const host = modelHost();
    for (const file of filesFor(model, device)) if (!(await cache.match(`${host}${modelPath(model, file)}`))) return false;
    return true;
  } catch {
    return false;
  }
}

/** Whether this browser can use the graphics card for speech. */
export async function hasWebGpu(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu) return false;
  try {
    return (await gpu.requestAdapter()) !== null;
  } catch {
    return false;
  }
}
