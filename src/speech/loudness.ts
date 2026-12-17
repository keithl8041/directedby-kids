// How loud a clip is over time (SPEC 5.5: so the AI knows where there's a scream, a bang
// or silence), and whether a transcript line was really said. Phone and camera clips are
// never silent, so a line counts only if it's clearly louder than the clip's own background.

/** Length of each loudness window, in seconds. */
export const WINDOW = 0.25;
const SILENCE_DB = -60;

/** Loudness of each window in dB (0 is full scale, -100 is silence). */
export function windowsDb(samples: Float32Array, rate: number): number[] {
  const size = Math.max(1, Math.round(rate * WINDOW));
  const out: number[] = [];
  for (let at = 0; at < samples.length; at += size) {
    const end = Math.min(samples.length, at + size);
    let power = 0;
    for (let i = at; i < end; i++) power += (samples[i] ?? 0) ** 2;
    out.push(toDb(power / Math.max(1, end - at)));
  }
  return out;
}

const toDb = (power: number) => Math.max(-100, 10 * Math.log10(power + 1e-12));

/** The clip's background: the level it's quieter than only a tenth of the time. */
export function floorDb(db: number[]): number {
  if (!db.length) return -100;
  const sorted = [...db].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * 0.1)] ?? -100;
}

/** Loudness of a stretch, as the average power of its windows. */
export function spanDb(db: number[], startSec: number, endSec: number): number {
  const from = Math.max(0, Math.floor(startSec / WINDOW));
  const to = Math.min(db.length, Math.max(from + 1, Math.ceil(endSec / WINDOW)));
  let power = 0;
  for (let i = from; i < to; i++) power += 10 ** ((db[i] ?? -100) / 10);
  return toDb(power / Math.max(1, to - from));
}

/**
 * Whether a transcript line stands out from the background enough to be real speech.
 * Whisper makes up words like "Thank you." on clips with no talking; those lines sit at
 * the background level, so they're dropped.
 */
export function isHeard(db: number[], startSec: number, endSec: number): boolean {
  const level = spanDb(db, startSec, endSec);
  return level > SILENCE_DB && level - floorDb(db) >= 10;
}

export type Loudness = {
  /** Moments much louder than the rest: a shout, a bang, a laugh. At most five. */
  loudAt: number[];
  /** Stretches of a second or more at the background level. */
  quiet: { startSec: number; endSec: number }[];
};

export function loudnessNotes(db: number[]): Loudness {
  if (!db.length) return { loudAt: [], quiet: [] };
  const floor = floorDb(db);
  const peak = Math.max(...db);
  const loudAt: number[] = [];
  const bar = Math.max(peak - 6, floor + 20);
  for (let i = 0; i < db.length; i++) {
    const isLoud = (db[i] ?? -100) >= bar && peak > SILENCE_DB;
    const wasLoud = i > 0 && (db[i - 1] ?? -100) >= bar;
    if (isLoud && !wasLoud) loudAt.push(round(i * WINDOW));
  }
  const quiet: Loudness["quiet"] = [];
  let start: number | null = null;
  for (let i = 0; i <= db.length; i++) {
    const still = i < db.length && ((db[i] ?? -100) < floor + 6 || (db[i] ?? -100) <= SILENCE_DB);
    if (still && start === null) start = i;
    if (!still && start !== null) {
      if ((i - start) * WINDOW >= 1) quiet.push({ startSec: round(start * WINDOW), endSec: round(i * WINDOW) });
      start = null;
    }
  }
  return { loudAt: loudAt.slice(0, 5), quiet: quiet.slice(0, 5) };
}

const round = (x: number) => Math.round(x * 10) / 10;
