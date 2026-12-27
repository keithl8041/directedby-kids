import { describe, expect, it } from "vitest";
import { allowed, takeOut } from "../../src/ai/pictures.ts";

describe("pictures a grown-up took out", () => {
  const shown = [{ clipId: "a", timeSec: 1 }, { clipId: "a", timeSec: 2 }, { clipId: "b", timeSec: 1 }];
  const all = [{ timeSec: 1 }, { timeSec: 2 }, { timeSec: 3 }];

  it("sends only the kept pictures of that clip from then on, never ones nobody checked", () => {
    const kept = takeOut(shown, new Set([0]), {});
    expect(allowed("a", all, kept)).toEqual([{ timeSec: 2 }]); // not 3, which wasn't shown
    expect(allowed("b", all, kept)).toEqual(all);
  });

  it("can take out every picture of a clip, and remembers earlier choices", () => {
    const kept = takeOut(shown, new Set([0, 1]), { z: [5] });
    expect(allowed("a", all, kept)).toEqual([]);
    expect(kept.z).toEqual([5]);
  });

  it("changes nothing when none are taken out", () => {
    expect(takeOut(shown, new Set(), {})).toEqual({});
  });
});
