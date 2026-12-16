// Picking stills (SPEC 5.5): find where the picture changes a lot, then take a
// frame from the middle of each shot. At least one per clip.

/** Mean absolute difference between two greyscale thumbnails, 0 to 255. */
export function frameDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) sum += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
  return n ? sum / n : 0;
}

/**
 * Given sample times and the difference from each sample to the one before,
 * returns times to take stills at: the middle of each scene, at most `max`.
 */
export function pickStillTimes(times: number[], diffs: number[], durationSec: number, max: number, threshold = 30): number[] {
  const starts = [0];
  for (let i = 1; i < times.length; i++) if ((diffs[i] ?? 0) > threshold) starts.push(times[i] ?? 0);
  const scenes = starts.map((start, i) => ({ start, end: starts[i + 1] ?? durationSec }));
  // Longest scenes first if there are too many, then back in time order.
  const chosen = [...scenes].sort((a, b) => b.end - b.start - (a.end - a.start)).slice(0, Math.max(1, max));
  return chosen.map((s) => (s.start + s.end) / 2).sort((a, b) => a - b);
}

/** Shares a film-wide limit between clips, at least one each. */
export function sharePerClip(clipCount: number, perFilm: number, perClip: number): number {
  if (clipCount === 0) return 0;
  return Math.max(1, Math.min(perClip, Math.floor(perFilm / clipCount)));
}
