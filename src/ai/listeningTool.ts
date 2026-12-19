// The listening tool's choices, shared by the crew (analyse.ts), the early download (early.ts)
// and 🎤 (useSayAnswer.ts): which model, whether it's agreed to, and whether there's room.
import { run } from "../import/library.ts";
import { downloadBytes, modelById, type SpeechDevice } from "../speech/models.ts";

/**
 * The speech model: base on the processor, for every laptop (SPEC 5.5, backlog B13). About 100 MB
 * in files of 54 MB or less. Small on the graphics card was better on paper, but its 440 MB
 * took 10 minutes or more on slow broadband, and phase 0 found base caught nearly every word.
 */
export async function speechChoice(): Promise<{ modelId: string; device: SpeechDevice; bytes: number }> {
  const device: SpeechDevice = "wasm";
  const modelId = "base";
  const model = modelById(modelId);
  return { modelId, device, bytes: model ? downloadBytes(model, device) + 27_000_000 : 0 };
}

const CONSENT = "speechConsent";

/** Whether the speech download has been agreed to (true), turned down (false), or not asked yet (null). */
export const speechConsent = {
  get: () => run<boolean | undefined>("settings", "readonly", (s) => s.get(CONSENT) as IDBRequest<boolean | undefined>).then((v) => v ?? null),
  set: (ok: boolean) => run("settings", "readwrite", (s) => s.put(ok, CONSENT)),
};

/** Whether there's room to keep a download of this size, with some to spare. Unknown counts as room. */
export async function roomFor(bytes: number): Promise<boolean> {
  const e = await navigator.storage?.estimate?.().catch(() => null);
  if (!e?.quota || e.usage === undefined) return true;
  return e.quota - e.usage > bytes * 1.2;
}
