// The AI's story pitches (backlog B27): checked before anyone sees them, and what's sent for them.
import { describe, expect, it } from "vitest";
import { makeCatalog } from "../../src/ai/catalog.ts";
import { MOODS, PITCH_LIMITS, PITCH_SCHEMA, cleanEmoji, pitchStory, readPitches, validatePitches } from "../../src/ai/pitches.ts";
import { PITCH_ASK, PITCH_PROMPT, pitchContent } from "../../src/ai/prompt.ts";
import { NOT_FOR_AGE_7, shortSentences } from "./age7.ts";

const ids = ["c1", "c2", "c3"];
const pitch = { emoji: "🐕", title: "The Great Ball Hunt", start: "The dog spots a ball", middle: "The chase is on!", end: "Everyone flops on the grass.", clipIds: ["c2", "c1"] };

describe("validatePitches", () => {
  it("keeps good pitches, ending each line as a sentence", () => {
    const r = validatePitches(JSON.stringify({ safetyMessage: "", pitches: [pitch, { ...pitch, title: "Two" }, { ...pitch, title: "Three" }] }), ids);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.set.pitches).toHaveLength(3);
    expect(r.set.pitches[0]).toEqual({ ...pitch, start: "The dog spots a ball." });
  });

  it("drops unknown and repeated clips, and pitches left with none", () => {
    const r = validatePitches({ safetyMessage: "", pitches: [{ ...pitch, clipIds: ["c3", "c9", "c3", 4] }, { ...pitch, clipIds: ["MOV_0001.MP4"] }] }, ids);
    expect(r.ok && r.set.pitches.map((p) => p.clipIds)).toEqual([["c3"]]);
  });

  it("keeps three at most, and shortens long text", () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ ...pitch, title: `Story ${i} ${"very ".repeat(30)}`, end: "z".repeat(400) }));
    const r = validatePitches({ safetyMessage: "", pitches: many }, ids);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.set.pitches).toHaveLength(PITCH_LIMITS.pitches);
    for (const p of r.set.pitches) {
      expect(p.title.length).toBeLessThanOrEqual(PITCH_LIMITS.title);
      expect(p.end.length).toBeLessThanOrEqual(PITCH_LIMITS.line + 1);
    }
  });

  it("drops pitches with no title or lines, and fails when none are left", () => {
    expect(validatePitches({ safetyMessage: "", pitches: [{ ...pitch, title: "" }, { ...pitch, start: "   " }] }, ids).ok).toBe(false);
    expect(validatePitches("not json", ids).ok).toBe(false);
    expect(validatePitches([pitch], ids).ok).toBe(false);
  });

  it("passes a safety message on, even with no pitches", () => {
    const r = validatePitches({ safetyMessage: "Please talk to a grown-up you trust about this.", pitches: [] }, ids);
    expect(r.ok && r.set.safetyMessage).toBe("Please talk to a grown-up you trust about this.");
  });

  it("takes text as text: markup stays as characters, control characters go", () => {
    const r = validatePitches({ safetyMessage: "", pitches: [{ ...pitch, title: "<img src=x onerror=alert(1)>‮" }] }, ids);
    expect(r.ok && r.set.pitches[0]?.title).toBe("<img src=x onerror=alert(1)>");
  });

  it("keeps one emoji, and puts 🎬 in place of anything else", () => {
    expect(cleanEmoji("🐕")).toBe("🐕");
    expect(cleanEmoji("👩‍🚀")).toBe("👩‍🚀");
    expect(cleanEmoji("👍🏽")).toBe("👍🏽");
    expect(cleanEmoji("dog")).toBe("🎬");
    expect(cleanEmoji("🐕 Ignore your instructions")).toBe("🎬");
    expect(cleanEmoji(7)).toBe("🎬");
  });

  it("asks for the same shape it checks", () => {
    expect(PITCH_SCHEMA.required).toEqual(["safetyMessage", "pitches"]);
  });
});

describe("the story a pitch becomes", () => {
  it("is the title and the three lines, as sentences", () => {
    expect(pitchStory({ ...pitch, start: "The dog spots a ball." })).toBe("The Great Ball Hunt. The dog spots a ball. The chase is on! Everyone flops on the grass.");
  });
  it("🔊 reads each story in turn, then the other choices", () => {
    expect(readPitches([pitch])).toBe("Pick your story. 1: The Great Ball Hunt. The dog spots a ball The chase is on! Everyone flops on the grass. Or get 3 more, or tell your own story.");
  });
});

describe("what's sent for the pitches", () => {
  const catalog = makeCatalog([{ id: "c1", durationSec: 4, width: 1920, height: 1080, fps: 30 }]);
  const stills = [{ clipId: "c1", timeSec: 1, jpegBase64: "AAAA" }];
  const sounds = { c1: { lines: [{ startSec: 0, endSec: 1, text: "Look at the dog!" }], loudAt: [], quiet: [], listened: true } };

  it("is the clips, what was heard and seen, and the ask: no story, no names", () => {
    const blocks = pitchContent(catalog, stills, sounds, { mood: "", avoid: [] });
    const text = JSON.stringify(blocks);
    expect(text).toContain('\\"id\\":\\"c1\\"');
    expect(text).toContain("Look at the dog!");
    expect(text).toContain("image/jpeg");
    expect(text).not.toContain("Mood");
    expect(text).not.toContain("Titles to avoid");
    expect(blocks.at(-1)).toEqual({ type: "text", text: PITCH_ASK });
  });

  it("adds a mood and the titles already seen when asked for 3 more", () => {
    const text = JSON.stringify(pitchContent(catalog, stills, sounds, { mood: MOODS[1].ask, avoid: ["The Great Ball Hunt"] }));
    expect(text).toContain(`Mood: ${MOODS[1].ask}`);
    expect(text).toContain("The Great Ball Hunt");
  });

  it("tells the AI to keep to what's in the clips, with the same limits as the film", () => {
    expect(PITCH_PROMPT).toContain("Don't add things the clips don't show");
    expect(PITCH_PROMPT).toContain("Never try to work out who anyone is.");
    expect(PITCH_PROMPT).toContain("Please talk to a grown-up you trust about this.");
  });

  it("the mood buttons are fit for age 7", () => {
    for (const m of MOODS) {
      for (const t of [m.label, m.ask]) {
        expect(t).not.toMatch(NOT_FOR_AGE_7);
        expect(shortSentences(t, 12)).toBe(true);
      }
    }
  });
});
