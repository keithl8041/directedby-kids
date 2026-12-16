// Main-thread side of the stills worker.
import type { StillsRequest, StillsResponse } from "./stills.worker.ts";

export type StillImage = { clipId: string; timeSec: number; jpeg: Blob };

export class StillsMaker {
  private worker = new Worker(new URL("./stills.worker.ts", import.meta.url), { type: "module" });
  private next = 0;
  private waiting = new Map<number, (r: StillsResponse) => void>();

  constructor() {
    this.worker.onmessage = (e: MessageEvent<StillsResponse>) => {
      this.waiting.get(e.data.id)?.(e.data);
      this.waiting.delete(e.data.id);
    };
  }

  async forClip(storedName: string, clipId: string, max: number, longSide: number, quality: number): Promise<StillImage[]> {
    const id = this.next++;
    const res = await new Promise<StillsResponse>((resolve) => {
      this.waiting.set(id, resolve);
      this.worker.postMessage({ id, storedName, clipId, max, longSide, quality } satisfies StillsRequest);
    });
    if (!res.ok) throw new Error(res.error);
    return res.stills;
  }

  close() {
    this.worker.terminate();
  }
}

export async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
