// Ordering clips (SPEC 4.7, "Dates"). Cameras without a clock stamp clips with
// the same date, a nonsense one or one in the future. Then file names are a
// better guide than dates.

export const EARLIEST_BELIEVABLE = Date.UTC(2015, 0, 1);
/** Allow a day of clock drift and time zones. */
const FUTURE_SLACK_MS = 24 * 60 * 60 * 1000;

export function isBelievable(date: Date | null, now = Date.now()): date is Date {
  if (!date) return false;
  const t = date.getTime();
  return Number.isFinite(t) && t >= EARLIEST_BELIEVABLE && t <= now + FUTURE_SLACK_MS;
}

export type Dated = { path: string; recordedAt: Date | null };

export type Ordering = { by: "date" | "name"; reason: string };

/**
 * Sorts by recording time only if every clip has a believable date and the
 * dates are not all the same. Otherwise sorts by folder and file name.
 */
export function chooseOrdering(clips: Dated[], now = Date.now()): Ordering {
  if (clips.length < 2) return { by: "name", reason: "only one clip" };
  const bad = clips.filter((c) => !isBelievable(c.recordedAt, now));
  if (bad.length) return { by: "name", reason: `${bad.length} clip(s) have a missing or impossible date` };
  const distinct = new Set(clips.map((c) => c.recordedAt?.getTime()));
  if (distinct.size === 1) return { by: "name", reason: "every clip has the same date" };
  return { by: "date", reason: "dates look right" };
}

export function sortClips<T extends Dated>(clips: T[], compareNames: (a: string, b: string) => number, now = Date.now()): { sorted: T[]; ordering: Ordering } {
  const ordering = chooseOrdering(clips, now);
  const sorted = [...clips].sort((a, b) => {
    if (ordering.by === "date") {
      const d = (a.recordedAt?.getTime() ?? 0) - (b.recordedAt?.getTime() ?? 0);
      if (d !== 0) return d;
    }
    return compareNames(a.path, b.path);
  });
  return { sorted, ordering };
}
