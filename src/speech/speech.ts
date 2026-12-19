// Main-thread side of the speech worker.
import type { SpeechDevice } from "./models.ts";
import type { SpeechEvent, SpeechRequest } from "./speech.worker.ts";

export type Loaded = Extract<SpeechEvent, { type: "loaded" }>;
export type Heard = Extract<SpeechEvent, { type: "done" }>;

export class SpeechWorker {
  private worker = new Worker(new URL("./speech.worker.ts", import.meta.url), { type: "module" });
  private listener: ((e: SpeechEvent) => void) | null = null;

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

  load(modelId: string, device: SpeechDevice, onProgress: (loaded: number, total: number) => void): Promise<Loaded> {
    return this.ask({ type: "load", modelId, device }, "loaded", (e) => {
      if (e.type === "progress") onProgress(e.loaded, e.total);
    });
  }

  /** Timed lines of speech and a loudness summary. Without `listen`, only the loudness (no model needed). */
  transcribe(storedName: string, onStage: (stage: "sound" | "listening") => void, listen = true): Promise<Heard> {
    return this.ask({ type: "transcribe", storedName, listen }, "done", (e) => {
      if (e.type === "stage") onStage(e.stage);
    });
  }

  close() {
    this.worker.terminate();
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
