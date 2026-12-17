/** "0:07" or "1:23", for the playhead. */
export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec + 1e-6));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "2.5 s" for short lengths. */
export function formatLength(sec: number): string {
  return sec < 60 ? `${(Math.round(sec * 10) / 10).toFixed(1)} s` : formatClock(sec);
}
