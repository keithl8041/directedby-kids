// Main-thread side of the inspect worker.
import type { Inspection } from "./inspect.ts";
import type { InspectRequest, InspectResponse } from "./inspect.worker.ts";

export class Inspector {
  private worker = new Worker(new URL("./inspect.worker.ts", import.meta.url), { type: "module" });
  private next = 0;
  private waiting = new Map<number, { resolve: (r: Inspection) => void; reject: (e: Error) => void }>();
  /** Set when the worker failed to start or crashed: everything asked of it fails at once. */
  private broken: Error | null = null;

  constructor() {
    // If the worker can't start (some browsers can't load it), say so rather than wait forever.
    const fail = (why: string) => {
      this.broken = new Error(why);
      this.broken.name = "CheckerBroken";
      for (const job of this.waiting.values()) job.reject(this.broken);
      this.waiting.clear();
    };
    this.worker.onerror = (e) => {
      // Handled here: shown on the clip, not as an uncaught error.
      e.preventDefault();
      fail(`The clip checker stopped: ${e.message || "it couldn't start"}`);
    };
    this.worker.onmessageerror = () => fail("The clip checker couldn't read a message");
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
      if (this.broken) return reject(this.broken);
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
