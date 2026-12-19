// Film facts for the wait (backlog B17): short, and fit for age 7.
import { describe, expect, it } from "vitest";
import { FILM_FACTS, nextFact } from "../../src/app/filmFacts.ts";
import { NOT_FOR_AGE_7, shortSentences } from "./age7.ts";

describe("film facts", () => {
  it.each(FILM_FACTS)("“%s” is short and fit for age 7", (fact) => {
    expect(fact).not.toMatch(NOT_FOR_AGE_7);
    expect(shortSentences(fact, 14)).toBe(true);
    expect(fact.length).toBeLessThanOrEqual(90);
  });
  it("goes round", () => {
    expect(nextFact(FILM_FACTS.length - 1)).toBe(0);
    expect(nextFact(0)).toBe(1);
  });
});
