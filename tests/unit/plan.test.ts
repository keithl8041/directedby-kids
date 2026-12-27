import { describe, expect, it } from "vitest";
import { IDEAS, IDEA_SECTIONS } from "../../src/project/ideas.ts";
import { MAX_PLAN_PARTS, MAX_PLAN_TEXT, addPart, changePart, deletePart, filmed, fromIdea, movePart, ownIdea, planStory, startPlan } from "../../src/project/plan.ts";
import { MAX_STORY, duplicateProject, newProject, readProject, rename } from "../../src/project/project.ts";
import { NOT_FOR_AGE_7, shortSentences } from "./age7.ts";

const idea = IDEAS[0]!;
const planned = () => fromIdea(startPlan(newProject("Film 1")), idea);
const whats = (p: ReturnType<typeof planned>) => p.plan!.parts.map((x) => `${x.section[0]}:${x.what}`);

describe("ideas", () => {
  it.each(IDEAS.map((x) => [x.title, x] as const))("%s: is short, kind and safe, and fits the plan", (_, x) => {
    expect(x.parts).toHaveLength(IDEA_SECTIONS.length);
    const words = [x.title, x.about, ...x.parts.flat()];
    for (const w of words) {
      expect(w.length).toBeLessThanOrEqual(MAX_PLAN_TEXT);
      expect(w).not.toMatch(NOT_FOR_AGE_7);
      expect(w).not.toMatch(/\b(road|street|pond|river|sea|swim\w*|roof|ladder|tree|fire|candle|match|oven|stranger|alone in)\b/i);
      expect(shortSentences(w), w).toBe(true);
    }
    expect(planStory(fromIdea(newProject("Film 1"), x).plan!).length).toBeLessThanOrEqual(MAX_STORY);
  });

  it("has a different id and title for each", () => {
    expect(new Set(IDEAS.map((x) => x.id)).size).toBe(IDEAS.length);
    expect(new Set(IDEAS.map((x) => x.title)).size).toBe(IDEAS.length);
  });
});

describe("plan", () => {
  it("names the film after the idea, but never over a typed name", () => {
    expect(planned().name).toBe(idea.title);
    expect(fromIdea(planned(), IDEAS[1]!).name).toBe(IDEAS[1]!.title);
    expect(fromIdea(rename(planned(), "Ours"), IDEAS[1]!).name).toBe("Ours");
  });

  it("ticks, changes, adds and deletes parts", () => {
    let p = planned();
    const id = p.plan!.parts[0]!.id;
    p = changePart(changePart(p, id, { done: true }), id, { what: "A\nB".padEnd(300, "x") });
    expect(filmed(p.plan!)).toBe(1);
    expect(p.plan!.parts[0]!.what).toBe("A");
    p = addPart(p, "beginning");
    expect(p.plan!.parts.map((x) => x.section)).toEqual(["beginning", "beginning", "beginning", "middle", "middle", "end", "end"]);
    expect(deletePart(p, id).plan!.parts).toHaveLength(6);
    for (let i = 0; i < 30; i++) p = addPart(p, "end");
    expect(p.plan!.parts).toHaveLength(MAX_PLAN_PARTS);
  });

  it("moves a part within its section, then into the next one, and stops at the ends", () => {
    const p = planned();
    const [a, b, c] = p.plan!.parts;
    const down = movePart(p, a!.id, 1);
    expect(whats(down).slice(0, 2)).toEqual([`b:${b!.what}`, `b:${a!.what}`]);
    expect(whats(movePart(down, a!.id, 1)).slice(1, 3)).toEqual([`m:${a!.what}`, `m:${c!.what}`]);
    expect(movePart(p, a!.id, -1)).toBe(p);
    expect(movePart(p, p.plan!.parts[5]!.id, 1)).toBe(p);
  });

  it("becomes a story, leaving out blank parts", () => {
    let p = ownIdea(newProject("Film 1"));
    expect(planStory(p.plan!)).toBe("");
    p = changePart(p, p.plan!.parts[4]!.id, { what: "We win" });
    expect(planStory(p.plan!)).toBe("End: We win.");
  });

  it("is kept with the film and its copies, and a damaged one can't break it", () => {
    const p = planned();
    expect(readProject(JSON.parse(JSON.stringify(p)))?.plan).toEqual(p.plan);
    expect(duplicateProject(p).plan).toEqual(p.plan);
    expect(readProject({ ...p, plan: "no" })?.plan).toBeUndefined();
    expect(readProject({ ...p, plan: { parts: [null, { id: "x", section: "nowhere", what: "a", how: "b" }, { id: "y", section: "end", what: "a", how: "b", done: "yes" }] } })?.plan)
      .toEqual({ parts: [{ id: "y", section: "end", what: "a", how: "b", done: false }] });
  });
});
