// Story starters (backlog B2): wording fit for age 7, blanks that can be found, and tidied
// before the story is sent.
import { describe, expect, it } from "vitest";
import { MAX_STORY } from "../../src/project/project.ts";
import { BLANK, STARTERS, nextBlank, pickPattern, surprise, tidyStory } from "../../src/app/storyStarters.ts";

// Words that have no place in a 7-year-old's story starter (CLAUDE.md rule 9). Not a full
// check: the wording is also read by eye.
const NOT_FOR_AGE_7 = /\b(kill\w*|die|dies|dead|death|blood\w*|gun\w*|weapon\w*|knife|hate\w*|stupid|idiot|shut up|scream\w*|monster\w*|evil|fight\w*|hurt\w*|cry\w*|attack\w*|steal\w*|police)\b/i;

describe("story starters", () => {
  const patterns = STARTERS.flatMap((s) => s.patterns.map((p) => ({ starter: s.name, p })));

  it("has six kinds, each with a few patterns", () => {
    expect(STARTERS.map((s) => s.name)).toEqual(["Mystery", "Adventure", "Silly", "Pet star", "Hero", "Party"]);
    for (const s of STARTERS) expect(s.patterns.length).toBeGreaterThanOrEqual(2);
  });

  it.each(patterns)("$starter: “$p” is fit for age 7, has blanks, and fits the box", ({ p }) => {
    expect(p).not.toMatch(NOT_FOR_AGE_7);
    expect(p).toContain(BLANK);
    expect(p.length).toBeLessThan(MAX_STORY / 2);
    // Short sentences: none longer than 16 words.
    for (const sentence of p.split(/[.!?]/)) expect(sentence.trim().split(/\s+/).length).toBeLessThanOrEqual(16);
  });

  it("picks a pattern and a starter at random", () => {
    const mystery = STARTERS[0]!;
    expect(pickPattern(mystery, () => 0)).toBe(mystery.patterns[0]);
    expect(pickPattern(mystery, () => 0.99)).toBe(mystery.patterns.at(-1));
    expect(surprise(() => 0.99)).toBe(STARTERS.at(-1));
  });

  it("finds the next blank, wrapping round, and none when all are filled", () => {
    const t = "___ sets off to find ___.";
    expect(nextBlank(t, 0)).toEqual({ start: 0, end: 3 });
    expect(nextBlank(t, 3)).toEqual({ start: 21, end: 24 });
    expect(nextBlank(t, 24)).toEqual({ start: 0, end: 3 });
    expect(nextBlank("Biscuit sets off to find the ball.", 0)).toBeNull();
  });

  it("tidies blanks nobody filled in before the story is sent", () => {
    expect(tidyStory("Biscuit sets off to find ___. On the way, they have to get past ___.")).toBe(
      "Biscuit sets off to find something. On the way, they have to get past something.",
    );
    expect(tidyStory("  A  story\nwith  gaps ____ ")).toBe("A story with gaps something");
    expect(tidyStory("")).toBe("");
  });
});
