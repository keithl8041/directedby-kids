// Main-thread side of the inspect worker.
import type { Inspection } from "./inspect.ts";
import type { InspectRequest, InspectResponse } from "./inspect.worker.ts";

export class Inspector {
  private worker = new Worker(new URL("./inspect.worker.ts", import.meta.url), { type: "module" });
  private next = 0;
  private waiting = new Map<number, { resolve: (r: Inspection) => void; reject: (e: Error) => void }>();

  constructor() {
    this.worker.onmessage = (event: MessageEvent<InspectResponse>) => {
      const msg = event.data;
      const job = this.waiting.get(msg.id);
      if (!job) return;
      this.waiting.delete(msg.id);
      if (msg.ok) job.resolve(msg.result);
      else {
        const err = new Error(msg.error);
        err.name = msg.name;
        job.reject(err);
      }
    };
  }

  inspect(file: File): Promise<Inspection> {
    const id = this.next++;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      this.worker.postMessage({ id, file } satisfies InspectRequest);
    });
  }

  close() {
    this.worker.terminate();
    for (const job of this.waiting.values()) job.reject(new Error("Stopped"));
    this.waiting.clear();
  }
}
