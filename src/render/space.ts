// Room in the browser's private storage for an exported film.

/** Shown to directors when a film won't fit. Plain words, no browser error text. */
export const NO_ROOM = "There isn't enough room on this laptop to save your movie. Delete some files you don't need, then try again.";

// Phase 0 measured about 0.7 MB a second at 1080p (207 MB for 5 minutes). Allow well over that.
const BYTES_PER_SECOND_1080P = 2_000_000;
const MARGIN = 50_000_000;

/**
 * Space an export needs. Chrome writes to a copy of the file and swaps it in at the end,
 * so for a moment the film takes up twice its size.
 */
export function bytesNeeded(durationSec: number, width: number, height: number): number {
  const film = durationSec * BYTES_PER_SECOND_1080P * ((width * height) / (1920 * 1080));
  return Math.ceil(film * 2 + MARGIN);
}

/** True when there is room, or when the browser won't say. */
export function hasRoom(needed: number, estimate: { quota?: number; usage?: number }): boolean {
  if (estimate.quota === undefined || estimate.usage === undefined) return true;
  return estimate.quota - estimate.usage >= needed;
}

export function isQuotaError(e: unknown): boolean {
  return e instanceof DOMException && e.name === "QuotaExceededError";
}
