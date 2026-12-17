import { describe, expect, it } from "vitest";
import { makeCatalog } from "../../src/ai/catalog.ts";
import { cleanText, EDIT_PLAN_SCHEMA, validatePlan } from "../../src/ai/editPlan.ts";

const catalog = makeCatalog([
  { id: "c1", durationSec: 8, width: 1920, height: 1080, fps: 30 },
  { id: "c2", durationSec: 5, width: 1440, height: 1080, fps: 18 },
]);

const good = {
  storySummary: "A robot looks for its lost sock.",
  safetyMessage: "",
  shots: [
    { clipId: "c1", inSec: 0, outSec: 3, section: "beginning", reason: "Sets the scene" },
    { clipId: "c2", inSec: 1, outSec: 4, section: "end", filterId: "black-and-white", reason: "The big finish" },
  ],
  titles: [{ text: "The Lost Sock", styleId: "bold", beforeShot: 0, seconds: 3 }],
  sounds: [],
  narration: [],
  unused: [],
  filmMore: [{ id: "f1", what: "Film the sock under the bed.", why: "We need to see where it went.", howTo: "Get down low and hold still for five seconds.", insertBeforeShot: 1 }],
};

describe("validatePlan", () => {
  it("accepts a good plan unchanged", () => {
    const r = validatePlan(structuredClone(good), catalog);
    expect(r.ok && r.repairs).toEqual([]);
    expect(r.ok && r.plan).toEqual(good);
  });

  it("drops transitions while the editor has none", () => {
    const shot = { clipId: "c1", inSec: 0, outSec: 3, section: "beginning", transitionId: "fade", reason: "" };
    const r = validatePlan({ ...good, shots: [shot] }, catalog);
    expect(r.ok && r.plan.shots[0]?.transitionId).toBeUndefined();
    expect(r.ok && r.repairs).toEqual(["shot 0: unknown transition removed"]);
  });

  it("knows the app's sounds, title styles and filters", () => {
    expect(catalog.sounds).toContain("boing");
    expect(catalog.soundDetails.find((s) => s.id === "music-happy")?.music).toBe(true);
    expect(catalog.titleStyles).toEqual(["bold", "fun", "old-movie", "comic"]);
    expect(catalog.filters).toEqual(["black-and-white", "old-film", "sunny", "dream"]);
  });

  it("drops unknown clips and impossible shots, and clamps small time errors", () => {
    const r = validatePlan({
      ...good,
      shots: [
        { clipId: "nope", inSec: 0, outSec: 1, section: "middle", reason: "" },
        { clipId: "c1", inSec: -0.3, outSec: 8.4, section: "middle", reason: "" },
        { clipId: "c1", inSec: 2, outSec: 30, section: "middle", reason: "" },
        { clipId: "c1", inSec: 5, outSec: 4, section: "middle", reason: "" },
        { clipId: "c2", inSec: 0, outSec: 2, section: "sideways", reason: "" },
      ],
    }, catalog);
    if (!r.ok) throw new Error(r.problems.join());
    expect(r.plan.shots.map((s) => [s.clipId, s.inSec, s.outSec, s.section])).toEqual([["c1", 0, 8, "middle"], ["c2", 0, 2, "middle"]]);
    expect(r.repairs.length).toBeGreaterThanOrEqual(4);
  });

  it("removes unknown filter, transition, sound, voice and style IDs", () => {
    const r = validatePlan({
      ...good,
      shots: [{ clipId: "c1", inSec: 0, outSec: 2, section: "middle", filterId: "laser-eyes", transitionId: "spin", reason: "" }],
      titles: [{ text: "Hi", styleId: "glitter", beforeShot: 0, seconds: 2 }],
      sounds: [{ soundId: "boom", startSec: 0, volume: 1, reason: "" }],
      narration: [{ text: "Once upon a time", voiceId: "real-person", startSec: 0, reason: "" }],
    }, catalog);
    if (!r.ok) throw new Error(r.problems.join());
    expect(r.plan.shots[0]).not.toHaveProperty("filterId");
    expect(r.plan.shots[0]).not.toHaveProperty("transitionId");
    expect(r.plan.titles).toEqual([]);
    expect(r.plan.sounds).toEqual([]);
    expect(r.plan.narration).toEqual([]);
  });

  it("limits huge text", () => {
    const r = validatePlan({ ...good, storySummary: "word ".repeat(10_000), titles: [{ text: "x".repeat(500), styleId: "bold", beforeShot: 99, seconds: 600 }] }, catalog);
    if (!r.ok) throw new Error(r.problems.join());
    expect(r.plan.storySummary.length).toBeLessThanOrEqual(300);
    expect(r.plan.titles[0]?.text.length).toBeLessThanOrEqual(60);
    expect(r.plan.titles[0]?.beforeShot).toBe(2);
    expect(r.plan.titles[0]?.seconds).toBe(8);
  });

  it("keeps markup as plain text, never HTML", () => {
    const r = validatePlan({ ...good, storySummary: "<img src=x onerror=alert(1)> hi\u202e" }, catalog);
    expect(r.ok && r.plan.storySummary).toBe("<img src=x onerror=alert(1)> hi");
  });

  it("rejects malformed JSON, non-objects and plans with no usable shots", () => {
    expect(validatePlan("{not json", catalog).ok).toBe(false);
    expect(validatePlan([1, 2], catalog).ok).toBe(false);
    expect(validatePlan(null, catalog).ok).toBe(false);
    expect(validatePlan({ ...good, shots: [{ clipId: "zz", inSec: 0, outSec: 1 }] }, catalog).ok).toBe(false);
  });

  it("allows an empty plan only when it carries a safety message", () => {
    const r = validatePlan({ ...good, shots: [], safetyMessage: "Please talk to a grown-up you trust." }, catalog);
    expect(r.ok).toBe(true);
  });

  it("gives every Go film more item a unique ID", () => {
    const item = good.filmMore[0];
    const r = validatePlan({ ...good, filmMore: [item, item, { ...item, id: "" }] }, catalog);
    expect(r.ok && r.plan.filmMore.map((f) => f.id)).toEqual(["f1", "f1x", "shot-3"]);
  });
});

it("schema requires every field except the optional ones", () => {
  expect(EDIT_PLAN_SCHEMA.required).toContain("shots");
  expect(EDIT_PLAN_SCHEMA.additionalProperties).toBe(false);
});

it("cleanText cuts at a word boundary", () => {
  expect(cleanText("the quick brown fox jumps", 20)).toBe("the quick brown…");
});

import { pickStillTimes, sharePerClip } from "../../src/ai/scenes.ts";

describe("still picking", () => {
  it("takes the middle of a clip with no scene change", () => {
    expect(pickStillTimes([0, 0.25, 0.5, 0.75], [0, 1, 1, 1], 4, 3)).toEqual([2]);
  });
  it("takes one per scene, longest first when over the limit", () => {
    const times = [0, 1, 2, 3, 4, 5];
    const diffs = [0, 2, 80, 1, 90, 2]; // scenes 0-2, 2-4, 4-6
    expect(pickStillTimes(times, diffs, 6, 3)).toEqual([1, 3, 5]);
    expect(pickStillTimes(times, diffs, 7, 1)).toEqual([5.5]);
  });
  it("shares the film limit, at least one per clip", () => {
    expect(sharePerClip(10, 40, 3)).toBe(3);
    expect(sharePerClip(100, 40, 3)).toBe(1);
  });
});
