import { describe, expect, it } from "vitest";
import { containRect, isClipShot, sourceTimeForFrame, suggestShape, timeline, type Film } from "../../src/film/film.ts";

const film = (lengths: number[]): Film => ({
  version: 1, shape: "16:9", shots: lengths.map((l, i) => ({ clipId: `c${i}`, inSec: 1, outSec: 1 + l })),
});

describe("timeline", () => {
  it("puts shots on whole output frames", () => {
    const t = timeline(film([1, 0.5, 2]));
    expect(t.shots.map((s) => [s.startFrame, s.endFrame])).toEqual([[0, 30], [30, 45], [45, 105]]);
    expect(t.frameCount).toBe(105);
    expect(t.durationSec).toBe(3.5);
  });

  it("doesn't drift over a long film of awkward lengths", () => {
    const t = timeline(film(Array.from({ length: 300 }, () => 1.01)));
    expect(Math.abs(t.durationSec - 303)).toBeLessThanOrEqual(1 / 30);
  });

  it("drops empty shots", () => {
    expect(timeline(film([1, 0, 1])).shots).toHaveLength(2);
  });

  it("maps output frames to source times from the in point", () => {
    const [shot] = timeline(film([2])).shots;
    if (!shot || !isClipShot(shot)) throw new Error("no shot");
    expect(sourceTimeForFrame(shot, 0)).toBe(1);
    expect(sourceTimeForFrame(shot, 30)).toBe(2);
  });
});

describe("fitting", () => {
  it("contains a portrait clip in a widescreen frame", () => {
    expect(containRect(1080, 1920, 1920, 1080)).toEqual({ x: 656.25, y: 0, width: 607.5, height: 1080 });
  });
  it("suggests the most common shape", () => {
    expect(suggestShape([{ width: 1440, height: 1080 }, { width: 2880, height: 2144 }, { width: 1920, height: 1080 }])).toBe("4:3");
  });
});
