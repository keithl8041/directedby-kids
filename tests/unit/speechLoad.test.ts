// The listening tool's load gives up when the download stalls, and stops when asked (backlog B13, B24).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A stand-in for the speech worker: the test sends its messages by hand. */
class FakeWorker {
  static last: FakeWorker | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { message: string; preventDefault: () => void }) => void) | null = null;
  terminated = false;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage() {}
  terminate() {
    this.terminated = true;
  }
  send(data: unknown) {
    this.onmessage?.({ data });
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", FakeWorker);
  if (typeof self === "undefined") vi.stubGlobal("self", globalThis);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const { SpeechWorker } = await import("../../src/speech/speech.ts");

describe("SpeechWorker.load", () => {
  it("gives up when nothing arrives for the stall time", async () => {
    const load = new SpeechWorker().load("base.en", "wasm", () => {}, undefined, 1000);
    const failed = expect(load).rejects.toThrow(/stopped downloading/);
    await vi.advanceTimersByTimeAsync(1001);
    await failed;
  });

  it("keeps waiting while progress keeps coming", async () => {
    const progress = vi.fn();
    const speech = new SpeechWorker();
    const load = speech.load("base.en", "wasm", progress, undefined, 1000);
    for (let i = 1; i <= 5; i++) {
      await vi.advanceTimersByTimeAsync(800);
      FakeWorker.last?.send({ type: "progress", loaded: i, total: 5 });
    }
    FakeWorker.last?.send({ type: "loaded", device: "wasm" });
    await expect(load).resolves.toMatchObject({ type: "loaded" });
    expect(progress).toHaveBeenCalledTimes(5);
  });

  it("stops the worker when Stop is pressed", async () => {
    const controller = new AbortController();
    const load = new SpeechWorker().load("base.en", "wasm", () => {}, controller.signal, 1000);
    controller.abort();
    await expect(load).rejects.toMatchObject({ name: "AbortError" });
    expect(FakeWorker.last?.terminated).toBe(true);
  });

  it("says so when the worker dies, instead of waiting for ever", async () => {
    const load = new SpeechWorker().load("base.en", "wasm", () => {}, undefined, 1000);
    FakeWorker.last?.onerror?.({ message: "", preventDefault: () => {} });
    await expect(load).rejects.toThrow(/stopped/);
  });
});
