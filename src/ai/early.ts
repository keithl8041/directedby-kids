// The listening tool, downloaded early (backlog B21). Once listening has been agreed to, and a
// film has a clip, it downloads quietly in the background, so the crew rarely has to wait for
// it. When the crew starts, it takes over a download that's still going, so nothing downloads
// twice. Not on a slow or metered connection, in low-power mode, or when there isn't room.
import { lowPower } from "../power.ts";
import { modelIsHere, SpeechWorker, type Loaded } from "../speech/speech.ts";
import type { SpeechDevice } from "../speech/models.ts";
import { aiKey } from "./keyStore.ts";
import { roomFor, speechChoice, speechConsent } from "./listeningTool.ts";

export type Early = {
  worker: SpeechWorker;
  modelId: string;
  device: SpeechDevice;
  loaded: Promise<Loaded>;
  /** How much has arrived, 0 to 1. */
  fraction: number;
  /** Set by the crew, to show the download's progress once it has taken it over. */
  onProgress: ((fraction: number) => void) | null;
  stop: AbortController;
};

let early: Early | null = null;
let starting = false;

const savingData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/** Starts the download in the background, if it's wanted, allowed and not here already. */
export async function fetchEarly(): Promise<void> {
  if (early || starting || lowPower() || savingData() || !navigator.onLine) return;
  starting = true;
  try {
    if ((await speechConsent.get().catch(() => null)) !== true || !(await aiKey.get())) return;
    const { modelId, device, bytes } = await speechChoice();
    if (await modelIsHere(modelId, device)) return;
    if (!(await roomFor(bytes))) return;
    const worker = new SpeechWorker();
    const stop = new AbortController();
    const e: Early = { worker, modelId, device, fraction: 0, onProgress: null, stop, loaded: Promise.resolve() as unknown as Promise<Loaded> };
    e.loaded = worker.load(modelId, device, (got, total) => {
      e.fraction = total ? got / total : 0;
      e.onProgress?.(e.fraction);
    }, stop.signal);
    early = e;
    // Not taken by the crew: it's in the browser's cache now, so let go of the worker and its memory.
    // A failed download is no loss either: the crew tries again when it starts.
    e.loaded.then(() => undefined, () => undefined).finally(() => {
      if (early !== e) return;
      early = null;
      worker.close();
    });
  } finally {
    starting = false;
  }
}

/** Hands a download that's still going to the crew, or null when there isn't one. */
export function takeEarly(modelId: string, device: SpeechDevice): Early | null {
  const e = early;
  if (!e || e.modelId !== modelId || e.device !== device) return null;
  early = null;
  return e;
}

/** Whether a background download is going, for tests and the crew's message. */
export const fetchingEarly = () => early !== null;
