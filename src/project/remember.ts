// Words from the other films on this laptop, offered again so names are spelled the same from
// film to film. Read from the saved films, so nothing extra is kept: delete a film and its
// words go too. Never sent to the AI.
import { creditsText, filledRoles, isClipShot, isTitle, type Credits } from "../film/film.ts";
import { UNNAMED, setCredits, type Project } from "./project.ts";

export type Remembered = {
  /** The end card of the newest other film that has anyone on it. */
  credits: Credits | null;
  names: string[];
  jobs: string[];
  openings: string[];
  cards: string[];
  captions: string[];
};

export const NOTHING: Remembered = { credits: null, names: [], jobs: [], openings: [], cards: [], captions: [] };

export const hasCrew = (c: Credits | undefined): c is Credits => !!c && (!!c.names.trim() || filledRoles(c).length > 0);

/** `films` newest first, as the store gives them. The film being made is left out. */
export function remember(films: Project[], current: string): Remembered {
  const others = films.filter((p) => p.id !== current);
  const credits = others.map((p) => p.film.credits);
  const roles = credits.flatMap((c) => (c ? filledRoles(c) : []));
  return {
    credits: credits.find(hasCrew) ?? null,
    names: distinct([...credits.map((c) => c?.names ?? ""), ...roles.map((r) => r.names)], 12),
    jobs: distinct(roles.map((r) => r.role), 12),
    openings: distinct(others.flatMap((p) => p.film.shots.slice(0, 1).filter(isTitle).map((s) => s.text)), 4),
    cards: distinct(others.flatMap((p) => p.film.shots.slice(1).filter(isTitle).map((s) => s.text)), 4),
    captions: distinct(others.flatMap((p) => p.film.shots.filter(isClipShot).map((s) => s.caption ?? "")), 12),
  };
}

/** A new film starts with the same end card as the last one: its names, jobs and look. */
export function withLastCrew(p: Project, films: Project[]): Project {
  const last = remember(films, p.id).credits;
  return last ? setCredits(p, { names: last.names, roles: last.roles ?? [], style: last.style }) : p;
}

export const sameCrew = (a: Credits, b: Credits) => creditsText(a) === creditsText(b);

/** Each one once, however it was capitalised, without blanks or the app's own starting words. */
function distinct(words: string[], max: number): string[] {
  const seen = new Map<string, string>();
  for (const w of words.map((x) => x.trim())) {
    const key = w.toLowerCase();
    if (w && !UNNAMED.test(w) && key !== "meanwhile..." && !seen.has(key)) seen.set(key, w);
  }
  return [...seen.values()].slice(0, max);
}
