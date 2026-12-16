import { describe, expect, it } from "vitest";
import { chooseOrdering, isBelievable, sortClips } from "../../src/import/dates.ts";
import { comparePaths } from "../../src/import/scan.ts";

const now = Date.UTC(2026, 11, 16);
const d = (iso: string) => new Date(iso);

describe("isBelievable", () => {
  it("rejects missing, pre-2015 and future dates", () => {
    expect(isBelievable(null, now)).toBe(false);
    expect(isBelievable(d("1970-01-01T00:00:00Z"), now)).toBe(false);
    expect(isBelievable(d("2000-01-01T00:00:00Z"), now)).toBe(false);
    expect(isBelievable(d("2014-12-31T23:59:59Z"), now)).toBe(false);
    expect(isBelievable(d("2026-12-25T00:00:00Z"), now)).toBe(false);
  });
  it("accepts recent dates, with a day of slack", () => {
    expect(isBelievable(d("2015-01-01T00:00:00Z"), now)).toBe(true);
    expect(isBelievable(d("2026-12-16T20:00:00Z"), now)).toBe(true);
  });
});

describe("chooseOrdering", () => {
  it("sorts by date when every date is believable and they differ", () => {
    const clips = [
      { path: "b", recordedAt: d("2026-11-21T10:01:00Z") },
      { path: "a", recordedAt: d("2026-11-21T10:02:00Z") },
    ];
    const { sorted, ordering } = sortClips(clips, comparePaths, now);
    expect(ordering.by).toBe("date");
    expect(sorted.map((c) => c.path)).toEqual(["b", "a"]);
  });
  it("sorts by name when all dates are the same", () => {
    const same = d("2026-11-21T10:00:00Z");
    expect(chooseOrdering([{ path: "a", recordedAt: same }, { path: "b", recordedAt: same }], now).by).toBe("name");
  });
  it("sorts by name when any date is impossible", () => {
    const clips = [
      { path: "MOV_2", recordedAt: d("2026-11-21T10:01:00Z") },
      { path: "MOV_10", recordedAt: d("2000-01-01T00:00:00Z") },
      { path: "MOV_1", recordedAt: d("2026-11-21T10:05:00Z") },
    ];
    const { sorted, ordering } = sortClips(clips, comparePaths, now);
    expect(ordering.by).toBe("name");
    expect(sorted.map((c) => c.path)).toEqual(["MOV_1", "MOV_2", "MOV_10"]);
  });
});
