import { describe, expect, it } from "vitest";
import { AI_FILTER_STRENGTH, applyPlan } from "../../src/ai/apply.ts";
import { makeCatalog } from "../../src/ai/catalog.ts";
import type { EditPlan } from "../../src/ai/editPlan.ts";
import { isClipShot, isTitle, timeline } from "../../src/film/film.ts";
import { addClips, addSound, backToAi, backToFilmStory, changedSinceAi, pickPitch, rename, setPitches, storyMovedOn, takeAiFilm, deleteShot, differsFromAi, duplicateShot, newProject, setClipSettings, setCredits } from "../../src/project/project.ts";

const catalog = makeCatalog([
  { id: "c1", durationSec: 8, width: 1920, height: 1080, fps: 30 },
  { id: "c2", durationSec: 5, width: 1920, height: 1080, fps: 30 },
  { id: "c3", durationSec: 4, width: 1920, height: 1080, fps: 30 },
]);
const real: Record<string, string> = { c1: "clip-a", c2: "clip-b", c3: "clip-c" };
const realId = (s: string) => real[s];

const project = () => setCredits(addClips(newProject("Test"), [
  { clipId: "clip-a", name: "PXL_1", durationSec: 8, width: 1920, height: 1080 },
  { clipId: "clip-b", name: "PXL_2", durationSec: 5, width: 1920, height: 1080 },
  { clipId: "clip-c", name: "PXL_3", durationSec: 4, width: 1920, height: 1080 },
]), { names: "Ada" });

const plan: EditPlan = {
  storySummary: "Teddy goes missing and is found.",
  safetyMessage: "",
  shots: [
    { clipId: "c2", inSec: 1, outSec: 4, section: "beginning", reason: "Shows teddy" },
    { clipId: "c1", inSec: 2, outSec: 6, section: "end", filterId: "old-film", reason: "The search" },
  ],
  titles: [
    { text: "The Lost Teddy", styleId: "fun", beforeShot: 0, seconds: 3 },
    { text: "The end", styleId: "nonsense", beforeShot: 9, seconds: 20 },
  ],
  sounds: [
    { soundId: "music-happy", startSec: 0, volume: 0.6, reason: "Cheerful" },
    { soundId: "boing", startSec: 5, endSec: 99, volume: 1, reason: "Funny bump" },
  ],
  narration: [],
  unused: [{ clipId: "c3", reason: "Too dark" }],
  filmMore: [],
};

describe("applyPlan", () => {
  it("makes the AI's film: titles, trimmed shots in order, filters", () => {
    const { project: p } = applyPlan(project(), plan, catalog, realId, { model: "m", costUsd: 0.03 });
    expect(p.film.shots.map((s) => (isTitle(s) ? `title:${s.text}` : `${s.clipId} ${s.inSec}-${s.outSec}`))).toEqual([
      "title:The Lost Teddy", "clip-b 1-4", "clip-a 2-6", "title:The end",
    ]);
    const search = p.film.shots[2];
    expect(search && isClipShot(search) && search.filter).toEqual({ id: "old-film", strength: AI_FILTER_STRENGTH });
    const end = p.film.shots[3];
    expect(end && isTitle(end) && [end.style, end.durationSec]).toEqual(["bold", 8]); // unknown style and long time fixed
  });

  it("places sounds in film time, music marked so it lowers under talking, and cut to the sound's length", () => {
    const { project: p } = applyPlan(project(), plan, catalog, realId, { model: "m", costUsd: 0 });
    const [music, boing] = p.film.sounds ?? [];
    expect(music).toMatchObject({ source: { kind: "library", soundId: "music-happy" }, atSec: 0, volume: 0.6, music: true });
    expect(boing).toMatchObject({ atSec: 5, music: false });
    expect(boing?.durationSec).toBe(catalog.soundDetails.find((s) => s.id === "boing")?.seconds);
  });

  it("keeps the directors' own voiceover and music, and replaces earlier AI sounds", () => {
    let p = addSound(project(), { source: { kind: "voiceover", storedName: "v.webm" }, atSec: 1, durationSec: 2, volume: 1 });
    p = addSound(p, { source: { kind: "library", soundId: "pop" }, atSec: 1, durationSec: 0.25, volume: 1 });
    const { project: out } = applyPlan(p, plan, catalog, realId, { model: "m", costUsd: 0 });
    const kinds = (out.film.sounds ?? []).map((s) => (s.source.kind === "library" ? s.source.soundId : s.source.kind));
    expect(kinds).toEqual(["voiceover", "music-happy", "boing"]);
  });

  it("never touches the credits, keeps every clip in the bin, and notes why", () => {
    const { project: p, notes } = applyPlan(project(), plan, catalog, realId, { model: "claude-sonnet-5-5", costUsd: 0.03 });
    expect(p.film.credits).toEqual({ show: true, names: "Ada", style: "bold" });
    expect(p.bin).toHaveLength(3);
    expect(notes.unused).toEqual([{ clipId: "clip-c", reason: "Too dark" }]);
    expect(notes.storySummary).toBe("Teddy goes missing and is found.");
    expect(Object.values(notes.parts).map((x) => x.reason)).toEqual(["Shows teddy", "The search"]);
    expect(p.ai).toBe(notes);
    // 3 s title + 3 s + 4 s + 8 s end card + 4 s credits
    expect(timeline(p.film).durationSec).toBe(22);
  });

  it("skips shots whose clip it can't find", () => {
    const { project: p } = applyPlan(project(), { ...plan, shots: [{ ...plan.shots[0]!, clipId: "c9" }] }, catalog, realId, { model: "m", costUsd: 0 });
    expect(p.film.shots.filter(isClipShot)).toEqual([]);
  });
});

describe("going back to the AI's version (backlog B5)", () => {
  const made = () => applyPlan(project(), plan, catalog, realId, { model: "m", costUsd: 0 }).project;

  it("keeps the film as the AI made it, and nothing has changed at first", () => {
    const p = made();
    expect(p.ai?.film).toEqual(p.film);
    expect(changedSinceAi(p).size).toBe(0);
    expect(differsFromAi(p)).toBe(false);
  });

  it("marks parts the directors changed or added, and goes back to the AI's film", () => {
    let p = made();
    const searchId = p.film.shots[2]?.id ?? "";
    p = setClipSettings(p, 2, { speed: 0.5 });
    p = duplicateShot(p, 1);
    const changed = changedSinceAi(p);
    expect(changed.has(searchId)).toBe(true);
    expect(changed.size).toBe(2); // the slowed part and the copy
    expect(differsFromAi(p)).toBe(true);
    const back = backToAi(p);
    expect(back.film.shots).toEqual(p.ai?.film?.shots);
    expect(differsFromAi(back)).toBe(false);
  });

  it("keeps the directors' names on the end card when going back", () => {
    let p = made();
    p = setCredits(p, { names: "Ada and Sam" });
    expect(differsFromAi(p)).toBe(false); // names alone don't count as a change to the AI's film
    p = deleteShot(p, 1);
    expect(backToAi(p).film.credits?.names).toBe("Ada and Sam");
  });

  it("does nothing for films the AI didn't make", () => {
    const p = project();
    expect(backToAi(p)).toBe(p);
    expect(differsFromAi(p)).toBe(false);
  });
});

describe("the film and its story stay together", () => {
  const pitch = (title: string) => ({ emoji: "x", title, start: "It starts.", middle: "", end: "It ends.", clipIds: [] });
  const start = () => pickPitch(setPitches(project(), [pitch("One"), pitch("Two")]), 0);
  const make = (p: ReturnType<typeof project>) => applyPlan(p, plan, catalog, realId, { model: "m", costUsd: 0 }).project;

  it("using the AI's film keeps what the directors changed while it waited", () => {
    const before = start();
    const made = make(before);
    const now = rename(setCredits(before, { names: "Ada" }), "Our film");
    const used = takeAiFilm(now, made);
    expect(used.film.shots).toEqual(made.film.shots);
    expect(used.name).toBe("Our film");
    expect(used.film.credits?.names).toBe("Ada");
    expect(differsFromAi(used)).toBe(false);
  });

  it("notices when another story is picked, and can go back to the film's own", () => {
    const p = start();
    const used = takeAiFilm(p, make(p));
    expect(storyMovedOn(used)).toBe(false);
    const other = pickPitch(used, 1);
    expect(other.film).toBe(used.film);
    expect(storyMovedOn(other)).toBe(true);
    const back = backToFilmStory(other);
    expect(storyMovedOn(back)).toBe(false);
    expect([back.name, back.pitches?.picked]).toEqual([used.name, 0]);
    expect(storyMovedOn(project())).toBe(false); // never made by the AI helper
  });
});
