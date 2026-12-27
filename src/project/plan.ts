// A plan for a film that hasn't been filmed yet (SPEC 4.10): a list of parts to film, printed
// and ticked off. It's part of the project's plain JSON, so Undo and copies work as for the film.
import { IDEA_SECTIONS, type Idea, type Section } from "./ideas.ts";
import { cleanText, nameAfterStory, newId, type Project } from "./project.ts";

export type PlanPart = { id: string; section: Section; what: string; how: string; done: boolean };
/** No parts yet means the directors are still picking an idea. */
export type Plan = { parts: PlanPart[] };

export const SECTIONS: { id: Section; label: string }[] = [
  { id: "beginning", label: "Beginning" },
  { id: "middle", label: "Middle" },
  { id: "end", label: "End" },
];
export const MAX_PLAN_PARTS = 20;
export const MAX_PLAN_TEXT = 100;

const part = (section: Section, what = "", how = ""): PlanPart => ({ id: newId(), section, what, how, done: false });
const withParts = (p: Project, parts: PlanPart[]): Project => ({ ...p, plan: { parts } });
const partsOf = (p: Project) => p.plan?.parts ?? [];

export function startPlan(p: Project): Project {
  return withParts(p, []);
}

/** Fills the plan from an idea, and names the film after it unless the directors have. */
export function fromIdea(p: Project, idea: Idea): Project {
  return withParts(nameAfterStory(p, idea.title), idea.parts.map(([what, how], i) => part(IDEA_SECTIONS[i] ?? "end", what, how)));
}

/** An empty plan for the directors' own idea: blank parts to type in, or to print and write on. */
export function ownIdea(p: Project): Project {
  return withParts(p, IDEA_SECTIONS.map((s) => part(s)));
}

export function changePart(p: Project, id: string, change: Partial<Pick<PlanPart, "what" | "how" | "done">>): Project {
  return withParts(p, partsOf(p).map((x) => (x.id !== id ? x : {
    ...x,
    ...(change.what !== undefined ? { what: cleanText(change.what, MAX_PLAN_TEXT, 1) } : {}),
    ...(change.how !== undefined ? { how: cleanText(change.how, MAX_PLAN_TEXT, 1) } : {}),
    ...(change.done !== undefined ? { done: change.done } : {}),
  })));
}

export function addPart(p: Project, section: Section): Project {
  const parts = partsOf(p);
  return parts.length >= MAX_PLAN_PARTS ? p : withParts(p, inOrder([...parts, part(section)]));
}

export function deletePart(p: Project, id: string): Project {
  return withParts(p, partsOf(p).filter((x) => x.id !== id));
}

/** Moves a part one place earlier or later, into the next section when it's at the edge of its own. */
export function movePart(p: Project, id: string, by: -1 | 1): Project {
  const parts = inOrder(partsOf(p));
  const at = parts.findIndex((x) => x.id === id);
  const one = parts[at];
  if (!one) return p;
  const other = parts[at + by];
  if (other?.section === one.section) {
    parts[at] = other;
    parts[at + by] = one;
    return withParts(p, parts);
  }
  const section = SECTIONS[SECTIONS.findIndex((s) => s.id === one.section) + by];
  if (!section) return p;
  parts[at] = { ...one, section: section.id };
  return withParts(p, parts);
}

function inOrder(parts: PlanPart[]): PlanPart[] {
  return SECTIONS.flatMap((s) => parts.filter((x) => x.section === s.id));
}

export const filmed = (plan: Plan) => plan.parts.filter((x) => x.done).length;

/** The plan as a story, for the directors to put in the story box if they choose. */
export function planStory(plan: Plan): string {
  return SECTIONS.map((s) => {
    const words = plan.parts.filter((x) => x.section === s.id).map((x) => x.what.trim()).filter(Boolean);
    return words.length ? `${s.label}: ${words.map((w) => (/[.!?]$/.test(w) ? w : `${w}.`)).join(" ")}` : "";
  }).filter(Boolean).join("\n");
}

/** A plan read back from a saved film, which might be damaged. */
export function readPlan(v: unknown): Plan | undefined {
  const list = v && typeof v === "object" ? (v as { parts?: unknown }).parts : undefined;
  if (!Array.isArray(list)) return undefined;
  const parts = list.slice(0, MAX_PLAN_PARTS).flatMap((x: unknown): PlanPart[] => {
    if (!x || typeof x !== "object") return [];
    const { id, section, what, how, done } = x as Partial<Record<keyof PlanPart, unknown>>;
    const known = SECTIONS.find((s) => s.id === section);
    if (typeof id !== "string" || !known || typeof what !== "string" || typeof how !== "string") return [];
    return [{ id, section: known.id, what: cleanText(what, MAX_PLAN_TEXT, 1), how: cleanText(how, MAX_PLAN_TEXT, 1), done: done === true }];
  });
  return { parts: inOrder(parts) };
}
