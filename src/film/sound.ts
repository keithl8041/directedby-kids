// When each laid-over sound plays, shared by the preview and the export mix.
// Music lowers under voiceover (SPEC 4.4).
import type { Film, SoundPlacement } from "./film.ts";

/** Music volume while someone is talking over the film. */
export const DUCK_GAIN = 0.3;
/** Seconds to fade music down before talking starts and back up after it ends. */
export const DUCK_RAMP = 0.25;

export type ScheduledSound = {
  placement: SoundPlacement;
  /** Film time it starts. */
  startSec: number;
  /** How far into the sound to start, when the film is played from the middle. */
  offsetSec: number;
  /** How long it plays: cut short at the end of the film. */
  durationSec: number;
  isMusic: boolean;
};

/** Sounds that play during `fromSec` to `filmEnd`, each cut to fit. */
export function schedule(film: Film, filmEnd: number, fromSec = 0): ScheduledSound[] {
  const out: ScheduledSound[] = [];
  for (const p of film.sounds ?? []) {
    const end = Math.min(p.atSec + p.durationSec, filmEnd);
    const startSec = Math.max(p.atSec, fromSec);
    if (end - startSec <= 0.001) continue;
    out.push({ placement: p, startSec, offsetSec: startSec - p.atSec, durationSec: end - startSec, isMusic: p.music ?? p.source.kind === "music" });
  }
  return out;
}

/** Stretches of film with voiceover, joined where they touch or overlap. */
export function talkingSpans(film: Film, filmEnd: number): { start: number; end: number }[] {
  const spans = (film.sounds ?? [])
    .filter((p) => p.source.kind === "voiceover")
    .map((p) => ({ start: Math.max(0, p.atSec), end: Math.min(filmEnd, p.atSec + p.durationSec) }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);
  const joined: { start: number; end: number }[] = [];
  for (const s of spans) {
    const last = joined.at(-1);
    if (last && s.start <= last.end + 2 * DUCK_RAMP) last.end = Math.max(last.end, s.end);
    else joined.push({ ...s });
  }
  return joined;
}

/** How loud music should be at each change, as (film time, gain) points to ramp between. Starts at full. */
export function duckCurve(spans: { start: number; end: number }[]): { time: number; gain: number }[] {
  const points = [{ time: 0, gain: 1 }];
  for (const s of spans) {
    const downAt = Math.max(0, s.start - DUCK_RAMP);
    points.push({ time: downAt, gain: 1 }, { time: s.start, gain: DUCK_GAIN }, { time: s.end, gain: DUCK_GAIN }, { time: s.end + DUCK_RAMP, gain: 1 });
  }
  return points;
}

/** Music gain at a film time, following the curve. */
export function duckGainAt(points: { time: number; gain: number }[], t: number): number {
  let prev = points[0] ?? { time: 0, gain: 1 };
  for (const p of points) {
    if (p.time >= t) {
      if (p.time === prev.time) return p.gain;
      return prev.gain + ((p.gain - prev.gain) * (t - prev.time)) / (p.time - prev.time);
    }
    prev = p;
  }
  return prev.gain;
}
