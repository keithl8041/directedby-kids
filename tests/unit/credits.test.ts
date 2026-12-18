// The end card with the film crew (backlog B6).
import { describe, expect, it } from "vitest";
import { creditsSeconds, creditsShot, creditsText, timeline, type Credits } from "../../src/film/film.ts";
import { newProject, setCredits } from "../../src/project/project.ts";

const card = (c: Partial<Credits>): Credits => ({ show: true, names: "", style: "bold", ...c });

describe("credits with a crew", () => {
  it("reads as before with no crew", () => {
    expect(creditsText(card({ names: "Ada and Sam" }))).toBe("Directed by\nAda and Sam");
    expect(creditsText(card({}))).toBe("Directed by\nkids");
    expect(creditsSeconds(card({}))).toBe(4);
  });

  it("adds each job with someone in it, after a blank line", () => {
    const c = card({ names: "Ada", roles: [{ role: "Camera", names: "Sam" }, { role: "Sound", names: "" }, { role: "Starring", names: "Biscuit the dog" }] });
    expect(creditsText(c)).toBe("Directed by\nAda\n\nCamera: Sam\nStarring: Biscuit the dog");
  });

  it("stays on screen longer with more jobs, up to 10 s", () => {
    const roles = (n: number) => Array.from({ length: n }, (_, i) => ({ role: `Job ${i}`, names: "Ada" }));
    expect(creditsSeconds(card({ roles: roles(1) }))).toBe(5);
    expect(creditsSeconds(card({ roles: roles(2) }))).toBe(5);
    expect(creditsSeconds(card({ roles: roles(3) }))).toBe(6);
    expect(creditsSeconds(card({ roles: roles(6) }))).toBe(7);
    expect(creditsSeconds(card({ roles: roles(20) }))).toBe(7); // six jobs at most
  });

  it("makes the film longer by the same amount", () => {
    let p = setCredits(newProject("Film"), { names: "Ada" });
    p = { ...p, film: { ...p.film, shots: [{ kind: "title", id: "t", text: "Hi", style: "bold", durationSec: 3 }] } };
    expect(timeline(p.film).durationSec).toBe(7);
    p = setCredits(p, { roles: [{ role: "Camera", names: "Sam" }, { role: "Sound", names: "Ada" }, { role: "Editor", names: "Sam" }] });
    expect(timeline(p.film).durationSec).toBe(9);
    expect(creditsShot(p.film)?.durationSec).toBe(6);
  });

  it("tidies what's typed: short, one line, no more than six jobs", () => {
    const p = setCredits(newProject("Film"), { roles: [{ role: "Snacks and drinks and more snacks forever", names: "Ada\nand Sam" }] });
    expect(p.film.credits?.roles?.[0]?.role.length).toBeLessThanOrEqual(24);
    expect(p.film.credits?.roles?.[0]?.names).not.toContain("\n");
    const many = setCredits(newProject("Film"), { roles: Array.from({ length: 9 }, (_, i) => ({ role: `R${i}`, names: "x" })) });
    expect(many.film.credits?.roles).toHaveLength(6);
  });
});
