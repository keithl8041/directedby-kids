// Room in the browser's private storage for an exported film.

/** Shown to directors when a film won't fit. Plain words, no browser error text. */
export const NO_ROOM = "There isn't enough room on this laptop to save your movie. Delete some files you don't need, then try again.";

// Phase 0 measured about 0.7 MB a second at 1080p (207 MB for 5 minutes). Allow well over that.
const BYTES_PER_SECOND_1080P = 2_000_000;
const MARGIN = 50_000_000;

const BITRATE_1080P = 8_000_000;

/**
 * The film's picture bitrate: about 60 MB a minute at 1080p. Always given as a number. A
 * Mediabunny quality level such as QUALITY_HIGH fixes the quality of each frame with no limit
 * on size, and real footage came out at 400 MB a minute.
 */
export function videoBitrate(width: number, height: number): number {
  // A smaller picture needs a little more for each pixel to look as good.
  return Math.round(BITRATE_1080P * ((width * height) / (1920 * 1080)) ** 0.75);
}

/**
 * Space an export needs: the film twice over, so a film that runs larger than expected
 * still fits, plus a margin.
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

/**
 * Whether a film can be made in memory instead (backlog B10): when the browser's storage is
 * full or broken. The film's expected size must fit in an eighth of the laptop's memory, and
 * never more than 500 MB. Browsers that won't say how much memory there is count as 4 GB.
 */
export function fitsInMemory(durationSec: number, width: number, height: number, deviceMemoryGb = 4): boolean {
  const film = durationSec * BYTES_PER_SECOND_1080P * ((width * height) / (1920 * 1080));
  const budget = Math.min(500_000_000, (deviceMemoryGb * 1_000_000_000) / 8);
  return film <= budget;
}

/** What to say when the site's own storage is full, wherever it happens (backlog B12). */
export const OUT_OF_ROOM = "This computer is out of room for films. A grown-up can make room on the My films page.";

export function isQuotaError(e: unknown): boolean {
  return e instanceof DOMException && e.name === "QuotaExceededError";
}
