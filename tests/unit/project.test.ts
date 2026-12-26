import { describe, expect, it } from "vitest";
import { creditsText, isClipShot, isTitle, shotAt, sourceTimeForFrame, timeline, type ClipShot, type TitleShot } from "../../src/film/film.ts";
import { DUCK_GAIN, duckCurve, duckGainAt, schedule, talkingSpans } from "../../src/film/sound.ts";
import { apply, canRedo, canUndo, redo, startHistory, undo } from "../../src/project/history.ts";
import {
  LOUDER, addClips, addSound, addTitle, cleanText, deleteShot, duplicateProject, duplicateShot, filmSeconds, moveShot, movieFileName, nameAfterStory,
  newProject, pickPitch, pitchesFresh, readProject, removeClip, setPitches, removeSound, tidyStory, rename, renameClip, setClipSettings, setCredits, setFilmFilter, setSound,
  setAllClipVolumes, setTitle, splitAt, trimShot, voicesLouder, type BinClip, type Project,
} from "../../src/project/project.ts";

const clip = (n: number, durationSec = 5, width = 1920, height = 1080): BinClip => ({ clipId: `c${n}`, name: `Clip ${n}`, durationSec, width, height });
const withClips = (...lengths: number[]) => addClips(newProject("Test"), lengths.map((l, i) => clip(i, l)));
const clipShot = (p: Project, i: number) => {
  const s = p.film.shots[i];
  if (!s || !isClipShot(s)) throw new Error(`shot ${i} isn't a clip`);
  return s as ClipShot;
};
const noCredits = (p: Project) => setCredits(p, { show: false });

describe("a new film", () => {
  it("starts empty with a credits card ready", () => {
    const p = newProject("My film");
    expect(p.film.shots).toEqual([]);
    expect(p.film.credits).toEqual({ show: true, names: "", style: "bold" });
    expect(filmSeconds(p)).toBe(0); // no credits on an empty film
  });

  it("puts new clips in the bin and on the end of the row, whole", () => {
    const p = withClips(3, 4);
    expect(p.bin.map((c) => c.clipId)).toEqual(["c0", "c1"]);
    expect(p.film.shots.map((s) => isClipShot(s) && [s.clipId, s.inSec, s.outSec])).toEqual([["c0", 0, 3], ["c1", 0, 4]]);
  });

  it("doesn't add the same clip twice", () => {
    const p = withClips(3);
    expect(addClips(p, [clip(0, 3)])).toBe(p);
  });

  it("stops at 100 clips", () => {
    const p = addClips(newProject("Big"), Array.from({ length: 120 }, (_, i) => clip(i, 1)));
    expect(p.bin).toHaveLength(100);
  });

  it("takes the most common shape from its first clips", () => {
    const p = addClips(newProject("Tall"), [clip(0, 2, 1080, 1920), clip(1, 2, 1080, 1920), clip(2, 2)]);
    expect(p.film.shape).toBe("9:16");
  });
});

describe("cutting", () => {
  it("moves, duplicates and deletes shots", () => {
    let p = withClips(1, 2, 3);
    p = moveShot(p, 0, 2);
    expect(p.film.shots.map((s) => isClipShot(s) && s.clipId)).toEqual(["c1", "c2", "c0"]);
    p = duplicateShot(p, 0);
    expect(p.film.shots.map((s) => isClipShot(s) && s.clipId)).toEqual(["c1", "c1", "c2", "c0"]);
    expect(p.film.shots[0]?.id).not.toBe(p.film.shots[1]?.id);
    p = deleteShot(p, 1);
    expect(p.film.shots.map((s) => isClipShot(s) && s.clipId)).toEqual(["c1", "c2", "c0"]);
  });

  it("keeps trims inside the clip and never shorter than the minimum", () => {
    let p = withClips(5);
    p = trimShot(trimShot(p, 0, "start", -1), 0, "finish", 9);
    expect([clipShot(p, 0).inSec, clipShot(p, 0).outSec]).toEqual([0, 5]);
    p = trimShot(trimShot(p, 0, "start", 2), 0, "finish", 2.05); // finish dragged almost onto the start
    expect([clipShot(p, 0).inSec, clipShot(p, 0).outSec]).toEqual([2, 2.2]);
    p = trimShot(p, 0, "start", 4.9); // start dragged past the finish
    expect([clipShot(p, 0).inSec, clipShot(p, 0).outSec]).toEqual([2, 2.2]);
  });

  it("splits the shot under the playhead into two that play the same", () => {
    let p = noCredits(withClips(4, 4));
    p = splitAt(p, 5.5); // 1.5 s into the second clip
    expect(p.film.shots).toHaveLength(3);
    expect([clipShot(p, 1).inSec, clipShot(p, 1).outSec, clipShot(p, 2).inSec, clipShot(p, 2).outSec]).toEqual([0, 1.5, 1.5, 4]);
    expect(filmSeconds(p)).toBe(8);
  });

  it("splits a slowed-down shot at the right place in the clip", () => {
    let p = noCredits(setClipSettings(withClips(4), 0, { speed: 0.5 })); // plays for 8 s
    p = splitAt(p, 2);
    expect(clipShot(p, 0).outSec).toBe(1);
    expect(clipShot(p, 1).inSec).toBe(1);
  });

  it("won't split right at an edge", () => {
    const p = withClips(4, 4);
    expect(splitAt(p, 4.05)).toBe(p);
    expect(splitAt(p, 0)).toBe(p);
  });

  it("removing a clip takes it off the row too", () => {
    const p = removeClip(withClips(1, 2), "c0");
    expect(p.bin.map((c) => c.clipId)).toEqual(["c1"]);
    expect(p.film.shots.every((s) => isClipShot(s) && s.clipId === "c1")).toBe(true);
  });

  it("renames films and clips, but never to nothing", () => {
    const p = withClips(1);
    expect(rename(p, "  The Big Chase ").name).toBe("The Big Chase");
    expect(rename(p, "   ").name).toBe("Test");
    expect(renameClip(p, "c0", "Dog runs").bin[0]?.name).toBe("Dog runs");
    expect(renameClip(p, "c0", "")).toBe(p);
  });
});

describe("speed, volume and look", () => {
  it("slow motion doubles a shot's length and fast halves it", () => {
    const p = noCredits(withClips(4));
    expect(filmSeconds(setClipSettings(p, 0, { speed: 0.5 }))).toBe(8);
    expect(filmSeconds(setClipSettings(p, 0, { speed: 2 }))).toBe(2);
  });

  it("slow motion repeats source frames rather than skipping", () => {
    const p = noCredits(setClipSettings(withClips(4), 0, { speed: 0.5 }));
    const [shot] = timeline(p.film).shots;
    if (!shot || !isClipShot(shot)) throw new Error("no shot");
    expect(sourceTimeForFrame(shot, 30)).toBe(0.5);
  });

  it("makes every clip's voices louder in one step, and back", () => {
    let p = addTitle(withClips(1, 2), 0, "Hi");
    p = setAllClipVolumes(p, LOUDER);
    expect(voicesLouder(p)).toBe(true);
    expect(p.film.shots.filter(isClipShot).map((s) => s.volume)).toEqual([LOUDER, LOUDER]);
    expect(voicesLouder(setAllClipVolumes(p, 1))).toBe(false);
  });

  it("keeps volume between silent and twice as loud", () => {
    const p = withClips(1);
    expect(clipShot(setClipSettings(p, 0, { volume: 5 }), 0).volume).toBe(2);
    expect(clipShot(setClipSettings(p, 0, { volume: -1 }), 0).volume).toBe(0);
  });

  it("sets a filter on one clip or the whole film, and takes it off", () => {
    let p = withClips(1, 1);
    p = setClipSettings(p, 0, { filter: { id: "old-film", strength: 3 } });
    expect(clipShot(p, 0).filter).toEqual({ id: "old-film", strength: 1 });
    p = setClipSettings(p, 0, { filter: null });
    expect(clipShot(p, 0).filter).toBeUndefined();
    p = setFilmFilter(p, { id: "sunny", strength: 0.5 });
    expect(p.film.filter).toEqual({ id: "sunny", strength: 0.5 });
    expect(setFilmFilter(p, null).film.filter).toBeUndefined();
  });
});

describe("words", () => {
  it("adds an opening title and a meanwhile card, which take up time", () => {
    let p = noCredits(withClips(2, 2));
    p = addTitle(p, 0, "The Lost Teddy", "fun");
    p = addTitle(p, 2, "Meanwhile...");
    expect(p.film.shots.map((s) => (isTitle(s) ? s.text : "clip"))).toEqual(["The Lost Teddy", "clip", "Meanwhile...", "clip"]);
    expect(filmSeconds(p)).toBe(10);
    p = setTitle(p, 0, { durationSec: 99 });
    expect((p.film.shots[0] as TitleShot).durationSec).toBe(10);
  });

  it("ends the film with the credits, or 'Directed by kids' when the names are blank", () => {
    const p = withClips(2);
    const plan = timeline(p.film);
    const last = plan.shots.at(-1);
    expect(last && isTitle(last) && last.text).toBe("Directed by\nkids");
    expect(plan.durationSec).toBe(6);
    expect(creditsText({ show: true, names: "Ada and Sam", style: "bold" })).toBe("Directed by\nAda and Sam");
  });

  it("can take the credits off", () => {
    expect(filmSeconds(noCredits(withClips(2)))).toBe(2);
  });

  it("keeps text short and plain", () => {
    expect(cleanText("a\u0000b\u001b")).toBe("ab");
    expect(cleanText("x".repeat(500))).toHaveLength(120);
    expect(cleanText("1\n2\n3\n4")).toBe("1\n2\n3");
    expect(setCredits(withClips(1), { names: "n".repeat(200) }).film.credits?.names).toHaveLength(80);
  });

  it("captions go on the clip and are cleared when emptied", () => {
    let p = setClipSettings(withClips(1), 0, { caption: "Look out!" });
    expect(clipShot(p, 0).caption).toBe("Look out!");
    p = setClipSettings(p, 0, { caption: "" });
    expect(clipShot(p, 0).caption).toBeUndefined();
  });

  it("finds the shot at any time", () => {
    const plan = timeline(noCredits(withClips(1, 2)).film);
    expect(shotAt(plan, 0)?.index).toBe(0);
    expect(shotAt(plan, 1.5)?.index).toBe(1);
    expect(shotAt(plan, 99)?.index).toBe(1);
  });
});

describe("sounds", () => {
  const music = { kind: "music" as const, storedName: "m.mp3", name: "Our song" };
  const voice = { kind: "voiceover" as const, storedName: "v.webm" };

  it("adds, moves, changes and removes sounds", () => {
    let p = addSound(withClips(10), { source: { kind: "library", soundId: "boing" }, atSec: -3, durationSec: 1, volume: 1 });
    const id = p.film.sounds?.[0]?.id ?? "";
    expect(p.film.sounds?.[0]?.atSec).toBe(0);
    p = setSound(p, id, { atSec: 4, volume: 9 });
    expect(p.film.sounds?.[0]).toMatchObject({ atSec: 4, volume: 2 });
    expect(removeSound(p, id).film.sounds).toEqual([]);
  });

  it("cuts sounds off at the end of the film and starts them part-way when playing from the middle", () => {
    let p = noCredits(withClips(10));
    p = addSound(p, { source: music, atSec: 0, durationSec: 60, volume: 1 });
    p = addSound(p, { source: voice, atSec: 9, durationSec: 5, volume: 1 });
    const all = schedule(p.film, 10);
    expect(all.map((s) => [s.startSec, s.offsetSec, s.durationSec])).toEqual([[0, 0, 10], [9, 0, 1]]);
    const fromMiddle = schedule(p.film, 10, 4);
    expect(fromMiddle.map((s) => [s.startSec, s.offsetSec, s.durationSec])).toEqual([[4, 4, 6], [9, 0, 1]]);
    expect(schedule(p.film, 10, 9.9995)).toEqual([]);
  });

  it("lowers music under voiceover and brings it back after", () => {
    let p = noCredits(withClips(20));
    p = addSound(p, { source: voice, atSec: 5, durationSec: 2, volume: 1 });
    p = addSound(p, { source: voice, atSec: 7.2, durationSec: 2, volume: 1 }); // close enough to join
    const spans = talkingSpans(p.film, 20);
    expect(spans).toEqual([{ start: 5, end: 9.2 }]);
    const curve = duckCurve(spans);
    expect(duckGainAt(curve, 2)).toBe(1);
    expect(duckGainAt(curve, 6)).toBe(DUCK_GAIN);
    expect(duckGainAt(curve, 12)).toBe(1);
    expect(duckGainAt(curve, 4.875)).toBeCloseTo((1 + DUCK_GAIN) / 2);
  });
});

describe("undo", () => {
  it("undoes and redoes every step", () => {
    const a = withClips(1, 2);
    let h = startHistory(a);
    const b = moveShot(a, 0, 1);
    h = apply(h, b);
    const c = deleteShot(b, 0);
    h = apply(h, c);
    expect(canUndo(h)).toBe(true);
    h = undo(h);
    expect(h.present).toBe(b);
    h = undo(h);
    expect(h.present).toBe(a);
    expect(canUndo(h)).toBe(false);
    h = redo(redo(h));
    expect(h.present).toBe(c);
    expect(canRedo(h)).toBe(false);
  });

  it("a new change clears redo", () => {
    let h = apply(startHistory(withClips(1)), withClips(2));
    h = undo(h);
    h = apply(h, withClips(3));
    expect(canRedo(h)).toBe(false);
  });

  it("a slider drag is one step", () => {
    const a = withClips(1);
    let h = startHistory(a);
    h = apply(h, setClipSettings(a, 0, { volume: 0.5 }), "volume", 1000);
    h = apply(h, setClipSettings(a, 0, { volume: 0.4 }), "volume", 1300);
    h = apply(h, setClipSettings(a, 0, { volume: 0.3 }), "volume", 1600);
    expect(h.past).toHaveLength(1);
    expect(undo(h).present).toBe(a);
    h = apply(h, setClipSettings(a, 0, { volume: 0.2 }), "volume", 5000); // a new drag later
    expect(h.past).toHaveLength(2);
  });

  it("does nothing when nothing changed", () => {
    const h = startHistory(withClips(1));
    expect(apply(h, h.present)).toBe(h);
  });
});

describe("saved films", () => {
  it("reads back a saved film and refuses something that isn't one", () => {
    const p = withClips(1);
    expect(readProject(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(readProject({ id: "x" })).toBeNull();
    expect(readProject(null)).toBeNull();
  });

  it("duplicates a film with a new id", () => {
    const p = withClips(1);
    const copy = duplicateProject(p);
    expect(copy.id).not.toBe(p.id);
    expect(copy.name).toBe("Test (copy)");
    expect(copy.film).toEqual(p.film);
  });
});

describe("story pitches (backlog B27)", () => {
  const pitch = { emoji: "🐕", title: "The Great Ball Hunt", start: "The dog spots a ball.", middle: "The chase is on!", end: "Everyone flops on the grass.", clipIds: ["c0", "c1"] };

  it("keeps pitches for the clips the film has, and picking one makes it the story", () => {
    const p = setPitches(withClips(1, 2), [pitch]);
    expect(p.pitches?.forClips).toEqual(["c0", "c1"]);
    expect(pitchesFresh(p)).toBe(true);
    const picked = pickPitch(p, 0);
    expect(picked.pitches?.picked).toBe(0);
    expect(picked.story).toBe("The Great Ball Hunt. The dog spots a ball. The chase is on! Everyone flops on the grass.");
    expect(pickPitch(p, 5)).toBe(p);
  });

  it("knows when the clips have changed since the pitches were made", () => {
    const p = setPitches(withClips(1, 2), [pitch]);
    expect(pitchesFresh(addClips(p, [clip(9)]))).toBe(false);
    expect(pitchesFresh({ ...p, bin: [...p.bin].reverse() })).toBe(true);
    expect(pitchesFresh(withClips(1))).toBe(false);
  });

  it("checks pitches when a film is read back, and drops the old story answers", () => {
    const p = setPitches(withClips(1, 2), [pitch]);
    expect(readProject({ ...p, pitches: { ...p.pitches, picked: 0 } })?.pitches).toEqual({ forClips: ["c0", "c1"], list: [pitch], picked: 0 });
    expect(readProject({ ...p, pitches: { ...p.pitches, picked: 7 } })?.pitches?.picked).toBeUndefined();
    expect(readProject({ ...p, pitches: { forClips: ["c0"], list: [{ ...pitch, clipIds: ["nope"] }] } })?.pitches).toBeUndefined();
    expect(readProject({ ...p, pitches: "<b>hi</b>" })?.pitches).toBeUndefined();
    const long = readProject({ ...p, pitches: { ...p.pitches, list: [{ ...pitch, title: "x".repeat(500) }] } });
    expect(long?.pitches?.list[0]?.title.length).toBeLessThanOrEqual(40);
    expect(readProject({ ...p, storyAnswers: { kind: "hero", answers: {} } })).not.toHaveProperty("storyAnswers");
  });

  it("names the movie file after the film, its opening title or the story they picked", () => {
    const start: Project = { ...withClips(1, 2), name: "Film 3" };
    expect(movieFileName(start)).toBe("Film 3.mp4");
    const pitched = setPitches(start, [{ ...pitch, title: "Pickle's Great Stick Hunt" }]);
    expect(movieFileName(pitched)).toBe("Film 3.mp4"); // none picked yet
    const picked = pickPitch(pitched, 0);
    expect(movieFileName(picked)).toBe("Pickles Great Stick Hunt.mp4");
    expect(movieFileName(duplicateProject(picked))).toBe("Pickles Great Stick Hunt copy.mp4");
    expect(movieFileName(addTitle(picked, 0, "Film 3"))).toBe("Pickles Great Stick Hunt.mp4");
    const titled = addTitle(picked, 0, "The Big\nStick: Part 2?");
    expect(movieFileName(titled)).toBe("The Big Stick Part 2.mp4");
    expect(movieFileName(rename(titled, "Our dog film"))).toBe("Our dog film.mp4");
    expect(movieFileName({ ...start, name: "???" })).toBe("My film.mp4");
  });

  it("names the film after its story, but never over a name the directors typed", () => {
    const start = setPitches({ ...withClips(1, 2), name: "Film 3" }, [{ ...pitch, title: "Pickle's Hunt" }, { ...pitch, title: "The Lost Stick" }]);
    const picked = pickPitch(start, 0);
    expect(picked.name).toBe("Pickle's Hunt");
    expect(pickPitch(picked, 1).name).toBe("The Lost Stick"); // a different story, a different name
    const saved = nameAfterStory(addTitle(picked, 0, "The Big\nStick"));
    expect(saved.name).toBe("The Big Stick");
    expect(movieFileName(saved)).toBe("The Big Stick.mp4");
    expect(readProject(JSON.parse(JSON.stringify(saved)))?.autoName).toBe("The Big Stick");
    const typed = rename(picked, "Our dog film");
    expect(pickPitch(typed, 1).name).toBe("Our dog film");
    expect(nameAfterStory(addTitle(typed, 0, "Something else")).name).toBe("Our dog film");
    const copy = duplicateProject(picked);
    expect(nameAfterStory(copy).name).toBe("Pickle's Hunt (copy)"); // still told apart from the first
    expect(pickPitch(copy, 1).name).toBe("The Lost Stick");
    const plain = { ...withClips(1), name: "Film 3" };
    expect(nameAfterStory(plain)).toBe(plain); // no story yet
  });

  it("tidies blanks left from the old story starters", () => {
    expect(tidyStory("Our ___ goes  missing.")).toBe("Our something goes missing.");
  });
});
