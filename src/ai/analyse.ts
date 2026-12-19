// The AI helper watching the clips (SPEC 5.5): stills from each clip, what is said in it,
// and where it's loud or quiet. All in the browser. Each clip's results are kept, so a clip
// is never analysed twice. Speech needs a one-off model download, which the grown-up or
// children agree to first; without it, the AI gets pictures and loudness only.
import { run } from "../import/library.ts";
import { downloadBytes, modelById, type SpeechDevice } from "../speech/models.ts";
import { SpeechWorker, hasWebGpu } from "../speech/speech.ts";
import { STILLS } from "./config.ts";
import { lowPower } from "../power.ts";
import type { ClipSound } from "./prompt.ts";
import { StillsMaker } from "./stills.ts";

// Raise when analysis changes, so clips are looked at again.
export const ANALYSIS_VERSION = 2;

export type ClipAnalysis = {
  clipId: string;
  version: typeof ANALYSIS_VERSION;
  stills: { timeSec: number; jpeg: Blob }[];
  sound: ClipSound;
};

export type AnalyseStage =
  | { stage: "pictures"; done: number; total: number }
  /** A still has been taken (or found from before), for showing the directors as it happens. */
  | { stage: "still"; clipId: string; jpeg: Blob }
  /** `first` until this model has loaded once here; after that it comes from the browser's cache. */
  | { stage: "download"; fraction: number; first: boolean }
  | { stage: "listening"; done: number; total: number }
  /** No room for the listening tool, so the crew only looks this time (backlog B12). */
  | { stage: "noRoom" };

export type ClipToAnalyse = { clipId: string; storedName: string };

const analysisStore = {
  get: (clipId: string) => run<ClipAnalysis | undefined>("analysis", "readonly", (s) => s.get(clipId) as IDBRequest<ClipAnalysis | undefined>),
  put: (a: ClipAnalysis) => run("analysis", "readwrite", (s) => s.put(a)),
};

/** Which speech model suits this laptop: small with a graphics card, base without (SPEC 5.5). */
export async function speechChoice(): Promise<{ modelId: string; device: SpeechDevice; bytes: number }> {
  // Low-power laptops always get the smaller model on the processor (backlog B9).
  const device: SpeechDevice = !lowPower() && (await hasWebGpu()) ? "webgpu" : "wasm";
  const modelId = device === "webgpu" ? "small" : "base";
  const model = modelById(modelId);
  return { modelId, device, bytes: model ? downloadBytes(model, device) + 27_000_000 : 0 };
}

const CONSENT = "speechConsent";

/** Whether the speech download has been agreed to (true), turned down (false), or not asked yet (null). */
export const speechConsent = {
  get: () => run<boolean | undefined>("settings", "readonly", (s) => s.get(CONSENT) as IDBRequest<boolean | undefined>).then((v) => v ?? null),
  set: (ok: boolean) => run("settings", "readwrite", (s) => s.put(ok, CONSENT)),
};

// The speech models that have loaded once, as "model:device", so later loads don't say "first time".
const LOADED = "speechLoaded";
const speechLoaded = {
  get: (): Promise<string[]> => run<string[] | undefined>("settings", "readonly", (s) => s.get(LOADED) as IDBRequest<string[] | undefined>).then((v) => v ?? []).catch(() => []),
  add: async (key: string) => {
    const keys = await speechLoaded.get();
    if (!keys.includes(key)) await run("settings", "readwrite", (s) => s.put([...keys, key], LOADED)).catch(() => undefined);
  },
};

/** Whether there's room to keep a download of this size, with some to spare. Unknown counts as room. */
async function roomFor(bytes: number): Promise<boolean> {
  const e = await navigator.storage?.estimate?.().catch(() => null);
  if (!e?.quota || e.usage === undefined) return true;
  return e.quota - e.usage > bytes * 1.2;
}

/**
 * Analyses every clip not already done. With `listen`, also turns speech into text,
 * downloading the model the first time. If the model can't load, carries on without it.
 */
export async function analyseClips(
  clips: ClipToAnalyse[],
  listen: boolean,
  onStage: (s: AnalyseStage) => void,
  signal: AbortSignal,
): Promise<Map<string, ClipAnalysis>> {
  const results = new Map<string, ClipAnalysis>();
  const todo: ClipToAnalyse[] = [];
  for (const c of clips) {
    const cached = await analysisStore.get(c.clipId).catch(() => undefined);
    if (cached?.version === ANALYSIS_VERSION && (cached.sound.listened || !listen)) {
      results.set(c.clipId, cached);
      for (const s of cached.stills) onStage({ stage: "still", clipId: c.clipId, jpeg: s.jpeg });
    } else todo.push(c);
  }
  if (!todo.length) return results;

  // Pictures: up to the most a clip can ever use, so a later, smaller film can pick from them.
  const maker = new StillsMaker();
  const stills = new Map<string, ClipAnalysis["stills"]>();
  try {
    for (const [i, c] of todo.entries()) {
      signal.throwIfAborted();
      onStage({ stage: "pictures", done: i, total: todo.length });
      const cached = await analysisStore.get(c.clipId).catch(() => undefined);
      const these = cached?.version === ANALYSIS_VERSION ? cached.stills
        : (await maker.forClip(c.storedName, c.clipId, STILLS.perClip, STILLS.longSide, STILLS.jpegQuality)).map((s) => ({ timeSec: s.timeSec, jpeg: s.jpeg }));
      stills.set(c.clipId, these);
      for (const s of these) onStage({ stage: "still", clipId: c.clipId, jpeg: s.jpeg });
    }
  } finally {
    maker.close();
  }

  // Sound: loudness always, speech when allowed and the model loads.
  const speech = new SpeechWorker();
  let listening = listen;
  try {
    if (listening) {
      const choice = await speechChoice();
      const key = `${choice.modelId}:${choice.device}`;
      const first = !(await speechLoaded.get()).includes(key);
      if (first && !(await roomFor(choice.bytes))) {
        listening = false;
        onStage({ stage: "noRoom" });
      } else try {
        await speech.load(choice.modelId, choice.device, (loaded, total) => onStage({ stage: "download", fraction: total ? loaded / total : 0, first }));
        await speechLoaded.add(key);
      } catch {
        listening = false;
      }
    }
    for (const [i, c] of todo.entries()) {
      signal.throwIfAborted();
      onStage({ stage: "listening", done: i, total: todo.length });
      let sound: ClipSound;
      try {
        const heard = await speech.transcribe(c.storedName, () => undefined, listening);
        sound = { lines: heard.lines, loudAt: heard.loudness.loudAt, quiet: heard.loudness.quiet, listened: listening };
      } catch {
        sound = { lines: [], loudAt: [], quiet: [], listened: false };
      }
      const analysis: ClipAnalysis = { clipId: c.clipId, version: ANALYSIS_VERSION, stills: stills.get(c.clipId) ?? [], sound };
      await analysisStore.put(analysis).catch(() => undefined);
      results.set(c.clipId, analysis);
    }
  } finally {
    speech.close();
  }
  return results;
}

/** Picks stills spread evenly through a clip's list, up to `n`. */
export function pickStills<T>(stills: T[], n: number): T[] {
  if (stills.length <= n) return stills;
  return Array.from({ length: n }, (_, i) => stills[Math.floor((i * stills.length) / n)] as T);
}
