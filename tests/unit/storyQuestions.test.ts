// Story questions (backlog B16): wording fit for age 7, sentences that read well whatever is
// tapped or typed, skipped questions left out, and answers checked when read back.
import { describe, expect, it } from "vitest";
import { MAX_STORY } from "../../src/project/project.ts";
import {
  KINDS, MAX_ANSWER, buildStory, cleanAnswer, readAnswers, readKinds, readQuestion, storySentences, surprise, tidyStory,
} from "../../src/app/storyQuestions.ts";
import { NOT_FOR_AGE_7, shortSentences } from "./age7.ts";

const questions = KINDS.flatMap((k) => k.questions.map((q) => ({ kind: k.name, q })));

describe("story questions", () => {
  it("has six kinds of film, each with four or five questions", () => {
    expect(KINDS.map((k) => k.name)).toEqual(["Mystery", "Adventure", "Silly", "Pet star", "Hero", "Party"]);
    for (const k of KINDS) {
      expect(k.questions.length).toBeGreaterThanOrEqual(4);
      expect(k.questions.length).toBeLessThanOrEqual(5);
      expect(new Set(k.questions.map((q) => q.id)).size).toBe(k.questions.length);
    }
  });

  it.each(questions)("$kind: “$q.ask” and its answers are fit for age 7", ({ q }) => {
    for (const text of [q.ask, q.hint, ...q.chips, ...q.chips.map(q.say)]) {
      expect(text).not.toMatch(NOT_FOR_AGE_7);
      expect(shortSentences(text, 12)).toBe(true);
    }
    expect(q.chips.length).toBeGreaterThanOrEqual(4);
    for (const c of q.chips) expect(c.length).toBeLessThanOrEqual(MAX_ANSWER);
  });

  it.each(questions)("$kind: “$q.ask” makes a sentence from “me”, a name, or anything typed", ({ q }) => {
    for (const a of ["me", "Biscuit", "my big brother Sam"]) {
      const s = q.say(a);
      expect(s).toContain(a);
      expect(s).toMatch(/[.!]$/);
    }
  });

  it("builds the story from answers, leaving out skipped questions, in question order", () => {
    const a = { kind: "mystery", answers: { found: "under the bed", star: "me", clue: "" } };
    expect(storySentences(a).map((s) => s.questionId)).toEqual(["star", "found"]);
    expect(buildStory(a)).toBe("A mystery film. Starring me as the detective. In the end, it's found under the bed.");
  });

  it("is empty with no answers, or an unknown kind", () => {
    expect(buildStory({ kind: "mystery", answers: {} })).toBe("");
    expect(buildStory({ kind: "nonsense", answers: { star: "me" } })).toBe("");
    expect(buildStory(undefined)).toBe("");
  });

  it("keeps answers short, on one line, without a full stop at the end", () => {
    expect(cleanAnswer("  Biscuit!!  ")).toBe("Biscuit");
    expect(cleanAnswer("one\ntwo")).toBe("one");
    expect(cleanAnswer("x".repeat(200))).toHaveLength(MAX_ANSWER);
  });

  it("never builds a story longer than the limit", () => {
    const k = KINDS[0]!;
    const a = { kind: k.id, answers: Object.fromEntries(k.questions.map((q) => [q.id, "y".repeat(MAX_ANSWER)])) };
    expect(buildStory(a).length).toBeLessThanOrEqual(MAX_STORY);
  });

  it("reads back saved answers, dropping anything that doesn't fit", () => {
    expect(readAnswers({ kind: "hero", answers: { star: "Zed", power: 7, nope: "x", help: "   " } })).toEqual({ kind: "hero", answers: { star: "Zed" } });
    expect(readAnswers({ kind: "nonsense", answers: {} })).toBeUndefined();
    expect(readAnswers("hero")).toBeUndefined();
  });

  it("Surprise me answers every question of one kind", () => {
    const a = surprise(() => 0.99);
    const k = KINDS.at(-1)!;
    expect(a.kind).toBe(k.id);
    expect(Object.keys(a.answers)).toEqual(k.questions.map((q) => q.id));
  });

  it("tidies blanks left by the old story starters", () => {
    expect(tidyStory("___ finds  ___.")).toBe("something finds something.");
  });

  it("reads each question aloud with all its answers, and every kind of film (backlog B20)", () => {
    for (const { q } of questions) {
      const words = readQuestion(q);
      expect(words.startsWith(q.ask)).toBe(true);
      for (const c of q.chips) expect(words.toLowerCase()).toContain(c.toLowerCase());
      expect(words).toMatch(/Or type your own\.$/);
    }
    for (const k of KINDS) expect(readKinds()).toContain(k.name);
  });
});
