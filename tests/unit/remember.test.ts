import { describe, expect, it } from "vitest";
import { addClips, addTitle, newProject, setClipSettings, setCredits } from "../../src/project/project.ts";
import { remember, withLastCrew } from "../../src/project/remember.ts";

const film = (name: string) => addClips(newProject(name), [{ clipId: "a", name: "a", durationSec: 5, width: 1280, height: 720 }]);

describe("words from other films", () => {
  it("offers the newest end card with someone on it, and never this film's own", () => {
    const now = setCredits(film("Now"), { names: "Me" });
    const blank = film("Blank");
    const newer = setCredits(film("Newer"), { names: "Ada and Sam", roles: [{ role: "Snacks", names: "Grandma" }] });
    const older = setCredits(film("Older"), { names: "Zed" });
    const r = remember([now, blank, newer, older], now.id);
    expect(r.credits?.names).toBe("Ada and Sam");
    expect(r.names).toEqual(["Ada and Sam", "Zed", "Grandma"]);
    expect(r.jobs).toEqual(["Snacks"]);
  });

  it("starts a new film with the last film's names, jobs and look, and nothing else", () => {
    const last = addTitle(setCredits(film("Last"), { names: "Ada", roles: [{ role: "Camera", names: "Sam" }], style: "fun" }), 0, "The Den");
    const p = withLastCrew(newProject("Film 2"), [film("Blank"), last]);
    expect(p.film.credits).toEqual({ show: true, names: "Ada", style: "fun", roles: [{ role: "Camera", names: "Sam" }] });
    expect(p.film.shots).toEqual([]);
    const first = newProject("Film 1");
    expect(withLastCrew(first, [])).toBe(first);
  });

  it("offers titles, cards and captions once each, without the app's own starting words", () => {
    let a = setClipSettings(film("A"), 0, { caption: "Look out!" });
    a = addTitle(addTitle(addTitle(a, 0, "The Den"), 9, "Meanwhile..."), 9, "The next day");
    const b = addTitle(film("B"), 0, "the den");
    const c = addTitle(film("C"), 0, "Film 3");
    const r = remember([a, b, c], "other");
    expect(r.openings).toEqual(["The Den"]);
    expect(r.cards).toEqual(["The next day"]);
    expect(r.captions).toEqual(["Look out!"]);
  });

  it("has nothing to offer for a first film, or once the others are deleted", () => {
    const p = setCredits(film("Only"), { names: "Ada" });
    expect(remember([p], p.id)).toEqual({ credits: null, names: [], jobs: [], openings: [], cards: [], captions: [] });
  });
});
