/// <reference lib="webworker" />
import { inspect } from "./inspect.ts";

export type InspectRequest = { id: number; file: File };
export type InspectResponse =
  | { id: number; ok: true; result: Awaited<ReturnType<typeof inspect>> }
  | { id: number; ok: false; error: string; name: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = async (event: MessageEvent<InspectRequest>) => {
  const { id, file } = event.data;
  try {
    const result = await inspect(file, { checkDecode: true });
    scope.postMessage({ id, ok: true, result } satisfies InspectResponse);
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    scope.postMessage({ id, ok: false, error: err.message, name: err.name } satisfies InspectResponse);
  }
};
