// A project is one film plus what the directors need around it: its name and its
// own list of clips. It's a plain JSON document (CLAUDE.md). Every change is a pure
// function from one project to the next, so undo is just keeping the old ones.
import {
  FPS, MAX_ROLES, isClipShot, isTitle, shotSeconds, suggestShape, timeline,
  type ClipShot, type CrewRole, type FilmShape, type Film, type FilterChoice, type Shot, type SoundPlacement, type Speed, type TitleShot, type TitleStyle,
} from "../film/film.ts";
import { readPlan, type Plan } from "./plan.ts";
import { pitchStory, validatePitches, type Pitch } from "../ai/pitches.ts";

export const PROJECT_VERSION = 1;

/** A clip in this film's bin. The copy itself lives in the shared clip library. */
export type BinClip = { clipId: string; name: string; durationSec: number; width: number; height: number };

/** What the AI said about the cut it made, shown beside it. Never includes the key. */
export type AiNotes = {
  storySummary: string;
  /** Why each part was chosen, by shot id, with its place in the story. */
  parts: Record<string, { section: "beginning" | "middle" | "end"; reason: string }>;
  unused: { clipId: string; reason: string }[];
  /** The film exactly as the AI helper made it, for going back to it (backlog B5). */
  film?: Film | undefined;
  /** The story this film tells, and the film's name then. The directors may pick another story before making it. */
  from?: { story: string; name: string; autoName?: string | undefined; pitch?: string | undefined } | undefined;
  model: string;
  costUsd: number;
  madeAt: string;
};

export type Project = {
  projectVersion: typeof PROJECT_VERSION;
  id: string;
  name: string;
  /** The name the app gave the film from its story. While it matches `name`, nobody has typed their own. */
  autoName?: string | undefined;
  createdAt: string;
  updatedAt: string;
  bin: BinClip[];
  film: Film;
  /** What the directors typed for the AI: what the film is about. Their words, sent only when they ask for a cut. */
  story?: string | undefined;
  /** The AI helper's story pitches for these clips (backlog B27), so going back shows them again without asking again. */
  pitches?: StoryPitches | undefined;
  ai?: AiNotes | undefined;
  /** What to film, for a film started from an idea (SPEC 4.10). */
  plan?: Plan | undefined;
};

/** Three stories the AI helper pitched for the clips in `forClips`, and which one was picked, if any. Clip IDs are the film's own. */
export type StoryPitches = { forClips: string[]; list: Pitch[]; picked?: number | undefined };

export const MAX_STORY = 500;

export function setStory(p: Project, story: string): Project {
  return { ...p, story: cleanText(story, MAX_STORY, 12) };
}

/** The story as sent: blanks left from the old story starters become "something" (backlog B2). */
export function tidyStory(text: string): string {
  return text.replace(/_{2,}/g, "something").replace(/\s+/g, " ").trim();
}

/** Keeps new pitches for the film's clips as they are now. None is picked yet. */
export function setPitches(p: Project, list: Pitch[]): Project {
  return { ...p, pitches: { forClips: p.bin.map((c) => c.clipId), list } };
}

/** Picks a pitch: it becomes the story, ready to change, and names the film unless the directors have. */
export function pickPitch(p: Project, index: number): Project {
  const pitch = p.pitches?.list[index];
  if (!p.pitches || !pitch) return p;
  return { ...setStory(nameAfterStory(p, pitch.title), pitchStory(pitch)), pitches: { ...p.pitches, picked: index } };
}

/** Whether the pitches were made for the clips the film has now (the same clips, in any order). */
export function pitchesFresh(p: Project): boolean {
  const made = p.pitches?.forClips;
  if (!made || !p.pitches?.list.length) return false;
  const now = new Set(p.bin.map((c) => c.clipId));
  return made.length === now.size && made.every((id) => now.has(id));
}

/** Shortest a shot can be trimmed to, in seconds. */
export const MIN_SHOT = 0.2;
export const TITLE_SECONDS = 3;
export const MAX_TEXT = 120;
export const MAX_NAMES = 80;
/** Clips per film (SPEC 4.1). */
export const MAX_CLIPS = 100;

export const newId = () => crypto.randomUUID();

export function newProject(name: string, now = new Date()): Project {
  return {
    projectVersion: PROJECT_VERSION,
    id: newId(),
    name,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    bin: [],
    film: { version: 1, shape: "16:9", shots: [], credits: { show: true, names: "", style: "bold" }, sounds: [] },
    story: "",
  };
}

/** Plain text, one line or a few, of a sensible length. Directors' words are drawn as text, never as HTML. */
export function cleanText(text: string, max = MAX_TEXT, lines = 3): string {
  const kept = text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").split("\n").slice(0, lines).join("\n");
  return kept.slice(0, max);
}

const film = (p: Project, f: Partial<Film>): Project => ({ ...p, film: { ...p.film, ...f } });
const shots = (p: Project, s: Shot[]): Project => film(p, { shots: s });
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const binClip = (p: Project, clipId: string) => p.bin.find((c) => c.clipId === clipId);

export function rename(p: Project, name: string): Project {
  const clean = cleanText(name, 60, 1).trim();
  return clean ? { ...p, name: clean } : p;
}

export function setShape(p: Project, shape: FilmShape): Project {
  return film(p, { shape });
}

/**
 * Adds newly copied clips to the bin and to the end of the film, whole. A film with no
 * clips yet takes the most common shape among them (SPEC 4.8).
 */
export function addClips(p: Project, clips: BinClip[]): Project {
  const fresh = clips.filter((c) => !binClip(p, c.clipId)).slice(0, Math.max(0, MAX_CLIPS - p.bin.length));
  if (!fresh.length) return p;
  const first = p.bin.length === 0;
  const next: Project = {
    ...p,
    bin: [...p.bin, ...fresh],
    film: {
      ...p.film,
      shots: [...p.film.shots, ...fresh.map((c): ClipShot => ({ kind: "clip", id: newId(), clipId: c.clipId, inSec: 0, outSec: c.durationSec }))],
    },
  };
  return first ? setShape(next, suggestShape(fresh)) : next;
}

/** Takes a clip out of this film: off the bin and out of the row. The copy stays in the library. */
export function removeClip(p: Project, clipId: string): Project {
  return {
    ...p,
    bin: p.bin.filter((c) => c.clipId !== clipId),
    film: { ...p.film, shots: p.film.shots.filter((s) => isTitle(s) || s.clipId !== clipId) },
  };
}

export function renameClip(p: Project, clipId: string, name: string): Project {
  const clean = cleanText(name, 60, 1).trim();
  if (!clean) return p;
  return { ...p, bin: p.bin.map((c) => (c.clipId === clipId ? { ...c, name: clean } : c)) };
}

/** Puts a whole clip from the bin into the film at `index` (the end by default). */
export function placeClip(p: Project, clipId: string, index = p.film.shots.length): Project {
  const c = binClip(p, clipId);
  if (!c) return p;
  const s = [...p.film.shots];
  s.splice(clamp(index, 0, s.length), 0, { kind: "clip", id: newId(), clipId, inSec: 0, outSec: c.durationSec });
  return shots(p, s);
}

export function moveShot(p: Project, from: number, to: number): Project {
  const s = [...p.film.shots];
  const [shot] = s.splice(from, 1);
  if (!shot) return p;
  s.splice(clamp(to, 0, s.length), 0, shot);
  return shots(p, s);
}

export function deleteShot(p: Project, index: number): Project {
  if (!p.film.shots[index]) return p;
  return shots(p, p.film.shots.filter((_, i) => i !== index));
}

export function duplicateShot(p: Project, index: number): Project {
  const shot = p.film.shots[index];
  if (!shot) return p;
  const s = [...p.film.shots];
  s.splice(index + 1, 0, { ...shot, id: newId() });
  return shots(p, s);
}

/** Moves a clip shot's start or finish handle, kept inside the clip and at least MIN_SHOT from the other handle. */
export function trimShot(p: Project, index: number, handle: "start" | "finish", sec: number): Project {
  const shot = p.film.shots[index];
  if (!shot || !isClipShot(shot)) return p;
  const length = binClip(p, shot.clipId)?.durationSec ?? shot.outSec;
  const min = Math.min(MIN_SHOT, length);
  const next = handle === "start"
    ? { ...shot, inSec: round3(clamp(sec, 0, shot.outSec - min)) }
    : { ...shot, outSec: round3(clamp(sec, shot.inSec + min, length)) };
  return replaceShot(p, index, next);
}

/**
 * Splits the shot playing at film time `sec` into two at that moment.
 * Returns the project unchanged when the playhead is too near either end.
 */
export function splitAt(p: Project, sec: number): Project {
  const plan = timeline(p.film);
  const shot = plan.shots.find((s) => s.index >= 0 && sec * FPS > s.startFrame && sec * FPS < s.endFrame);
  if (!shot) return p;
  const original = p.film.shots[shot.index];
  if (!original) return p;
  const into = sec - shot.startFrame / FPS;
  if (into < MIN_SHOT || shotSeconds(original) - into < MIN_SHOT) return p;
  const s = [...p.film.shots];
  if (isTitle(original)) {
    s.splice(shot.index, 1, { ...original, durationSec: round3(into) }, { ...original, id: newId(), durationSec: round3(original.durationSec - into) });
  } else {
    const cut = round3(original.inSec + into * (original.speed ?? 1));
    s.splice(shot.index, 1, { ...original, outSec: cut }, { ...original, id: newId(), inSec: cut });
  }
  return shots(p, s);
}

export type ClipSettings = { volume?: number; muted?: boolean; speed?: Speed; caption?: string; filter?: FilterChoice | null };

export function setClipSettings(p: Project, index: number, settings: ClipSettings): Project {
  const shot = p.film.shots[index];
  if (!shot || !isClipShot(shot)) return p;
  const next: ClipShot = { ...shot };
  if (settings.volume !== undefined) next.volume = clamp(settings.volume, 0, 2);
  if (settings.muted !== undefined) next.muted = settings.muted;
  if (settings.speed !== undefined) next.speed = settings.speed;
  if (settings.caption !== undefined) next.caption = cleanText(settings.caption) || undefined;
  if (settings.filter === null) delete next.filter;
  else if (settings.filter) next.filter = { id: settings.filter.id, strength: clamp(settings.filter.strength, 0, 1) };
  return replaceShot(p, index, next);
}

/** Turns every clip's own sound up, or back to normal (SPEC 4.8: one "Make voices louder" button). */
export const LOUDER = 1.8;
export function setAllClipVolumes(p: Project, volume: number): Project {
  return shots(p, p.film.shots.map((s) => (isClipShot(s) ? { ...s, volume: clamp(volume, 0, 2) } : s)));
}

/** True when every clip has been turned up with "Make voices louder". */
export function voicesLouder(p: Project): boolean {
  const clips = p.film.shots.filter(isClipShot);
  return clips.length > 0 && clips.every((s) => (s.volume ?? 1) >= LOUDER);
}

/** The filter for the whole film, or none. */
export function setFilmFilter(p: Project, filter: FilterChoice | null): Project {
  return film(p, { filter: filter ? { id: filter.id, strength: clamp(filter.strength, 0, 1) } : undefined });
}

/** Adds a card of words at `index`: the opening title at 0, or a "meanwhile" card anywhere. */
export function addTitle(p: Project, index: number, text: string, style: TitleStyle = "bold"): Project {
  const s = [...p.film.shots];
  const card: TitleShot = { kind: "title", id: newId(), text: cleanText(text) || "Meanwhile...", style, durationSec: TITLE_SECONDS };
  s.splice(clamp(index, 0, s.length), 0, card);
  return shots(p, s);
}

export function setTitle(p: Project, index: number, change: { text?: string; style?: TitleStyle; durationSec?: number }): Project {
  const shot = p.film.shots[index];
  if (!shot || !isTitle(shot)) return p;
  const next: TitleShot = { ...shot };
  if (change.text !== undefined) next.text = cleanText(change.text);
  if (change.style !== undefined) next.style = change.style;
  if (change.durationSec !== undefined) next.durationSec = round3(clamp(change.durationSec, 1, 10));
  return replaceShot(p, index, next);
}

export function setCredits(p: Project, change: { show?: boolean; names?: string; style?: TitleStyle; roles?: CrewRole[] }): Project {
  const now = p.film.credits ?? { show: true, names: "", style: "bold" as const };
  const roles = change.roles ?? now.roles;
  return film(p, {
    credits: {
      show: change.show ?? now.show,
      names: change.names !== undefined ? cleanText(change.names, MAX_NAMES, 2) : now.names,
      style: change.style ?? now.style,
      ...(roles ? { roles: roles.slice(0, MAX_ROLES).map((r) => ({ role: cleanText(r.role, 24, 1), names: cleanText(r.names, MAX_NAMES, 1) })) } : {}),
    },
  });
}

export function addSound(p: Project, sound: Omit<SoundPlacement, "id">): Project {
  const placed: SoundPlacement = { ...sound, id: newId(), atSec: round3(Math.max(0, sound.atSec)), volume: clamp(sound.volume, 0, 2) };
  return film(p, { sounds: [...(p.film.sounds ?? []), placed] });
}

export function setSound(p: Project, id: string, change: { atSec?: number; volume?: number }): Project {
  return film(p, {
    sounds: (p.film.sounds ?? []).map((s) =>
      s.id !== id ? s : {
        ...s,
        atSec: change.atSec !== undefined ? round3(Math.max(0, change.atSec)) : s.atSec,
        volume: change.volume !== undefined ? clamp(change.volume, 0, 2) : s.volume,
      }),
  });
}

export function removeSound(p: Project, id: string): Project {
  return film(p, { sounds: (p.film.sounds ?? []).filter((s) => s.id !== id) });
}

function replaceShot(p: Project, index: number, shot: Shot): Project {
  return shots(p, p.film.shots.map((s, i) => (i === index ? shot : s)));
}

function round3(x: number): number {
  return Math.round(x * 1000) / 1000;
}

/** A copy with a new id and name, for "Duplicate" on the films list. */
export function duplicateProject(p: Project, now = new Date()): Project {
  return { ...structuredClone(p), id: newId(), name: cleanText(`${p.name} (copy)`, 60, 1), createdAt: now.toISOString(), updatedAt: now.toISOString() };
}

/** The name a new film gets by itself, or a copy of one: nobody has typed a name yet. */
export const UNNAMED = /^Film \d+( \(copy\))*$/;

/** Whether the film's name is one the app gave it (or a copy's), so it can still change. A typed name never does. */
const namedByApp = (p: Project) => UNNAMED.test(p.name) || p.name.replace(/( \(copy\))+$/, "") === p.autoName;

/** What the film's story is called: its opening title, or else the title of the story they picked. */
function storyName(p: Project): string {
  const first = p.film.shots[0];
  const opening = first && isTitle(first) ? first.text.replace(/\s+/g, " ").trim() : "";
  if (opening && !UNNAMED.test(opening)) return opening;
  const picked = p.pitches?.picked;
  return picked === undefined ? "" : p.pitches?.list[picked]?.title ?? "";
}

/** Names the film after its story, so the films list shows which is which. Leaves a name the directors typed. */
export function nameAfterStory(p: Project, story = storyName(p)): Project {
  const name = cleanText(story, 60, 1).trim();
  // A copy keeps "(copy)" while its story is the same, so the two can be told apart.
  if (!name || name === p.autoName || !namedByApp(p)) return p;
  return { ...p, name, autoName: name };
}

/** What the saved movie file is called: the same name the film has once it's saved. */
export function movieFileName(p: Project): string {
  const names = [nameAfterStory(p).name, p.name];
  // Only letters, numbers, spaces, _ and - are safe in a file name everywhere.
  const safe = names.map((n) => n.replace(/\s+/g, " ").replace(/[^\p{L}\p{M}\p{N} _-]+/gu, "").replace(/ +/g, " ").trim().slice(0, 60).trim());
  return `${safe.find(Boolean) ?? "My film"}.mp4`;
}

/** Film length in seconds, credits included. */
export function filmSeconds(p: Project): number {
  return timeline(p.film).durationSec;
}

/** Pitches read back from a saved film, checked like the AI's own (an imported project is untrusted). */
function readPitches(v: unknown, clipIds: string[]): StoryPitches | undefined {
  if (!v || typeof v !== "object") return undefined;
  const x = v as { forClips?: unknown; list?: unknown; picked?: unknown };
  if (!Array.isArray(x.forClips) || !x.forClips.every((c) => typeof c === "string")) return undefined;
  const checked = validatePitches({ safetyMessage: "", pitches: x.list }, clipIds);
  if (!checked.ok || !checked.set.pitches.length) return undefined;
  const list = checked.set.pitches;
  const picked = typeof x.picked === "number" && Number.isInteger(x.picked) && x.picked >= 0 && x.picked < list.length ? x.picked : undefined;
  return { forClips: x.forClips as string[], list, ...(picked !== undefined ? { picked } : {}) };
}

/**
 * Checks a project read back from storage, so a damaged one can't break the editor.
 * Returns null if it isn't a project we can open.
 */
export function readProject(value: unknown): Project | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Partial<Project>;
  if (p.projectVersion !== PROJECT_VERSION || typeof p.id !== "string" || typeof p.name !== "string") return null;
  if (!Array.isArray(p.bin) || !p.film || !Array.isArray(p.film.shots)) return null;
  // The story questions (backlog B16) are gone; their answers aren't needed.
  const { storyAnswers: _old, ...rest } = p as Project & { storyAnswers?: unknown };
  const project = rest as Project;
  if (project.plan !== undefined) project.plan = readPlan(project.plan);
  if (project.pitches !== undefined) {
    const pitches = readPitches(project.pitches, project.bin.map((c) => c.clipId));
    return { ...project, pitches };
  }
  return project;
}

/**
 * Puts the film back exactly as the AI helper made it (backlog B5), as one undoable change.
 * The directors' names on the end card stay as they are: those are theirs.
 */
export function backToAi(p: Project): Project {
  const made = p.ai?.film;
  if (!made) return p;
  return { ...p, film: { ...made, ...(p.film.credits ? { credits: p.film.credits } : {}) } };
}

/**
 * The directors press Use this film: the AI helper's version becomes the film, as one undoable
 * change. `made` was built from the project as it was then, so anything they changed while it
 * waited (the name, the end card, the shape, their own sounds, the clips) is kept.
 */
export function takeAiFilm(p: Project, made: Project): Project {
  const inBin = new Set(p.bin.map((c) => c.clipId));
  const own = (s: SoundPlacement) => s.source.kind !== "library";
  const film: Film = {
    ...p.film,
    shots: made.film.shots.filter((s) => isTitle(s) || inBin.has(s.clipId)),
    sounds: [...(p.film.sounds ?? []).filter(own), ...(made.film.sounds ?? []).filter((s) => !own(s))],
  };
  const picked = made.pitches?.picked;
  const from = { story: made.story ?? "", name: made.name, autoName: made.autoName, pitch: picked === undefined ? undefined : made.pitches?.list[picked]?.title };
  return { ...p, story: made.story, film, ...(made.ai ? { ai: { ...made.ai, film, from } } : {}) };
}

/** Whether the story has been changed, or another picked, since the AI helper made this film. */
export function storyMovedOn(p: Project): boolean {
  const told = p.ai?.from?.story;
  return typeof told === "string" && tidyStory(told) !== tidyStory(p.story ?? "");
}

/** Goes back to the story this film tells, and its name unless the directors typed one. */
export function backToFilmStory(p: Project): Project {
  const from = p.ai?.from;
  if (!from) return p;
  const at = p.pitches?.list.findIndex((x) => x.title === from.pitch) ?? -1;
  return {
    ...setStory(p, from.story),
    ...(namedByApp(p) ? { name: from.name, autoName: from.autoName } : {}),
    ...(p.pitches ? { pitches: { ...p.pitches, picked: at < 0 ? undefined : at } } : {}),
  };
}

/** The parts the directors have changed or added since the AI helper made the film, by shot id. */
export function changedSinceAi(p: Project): Set<string> {
  const made = new Map((p.ai?.film?.shots ?? []).map((s) => [s.id, JSON.stringify(s)]));
  const changed = new Set<string>();
  if (!p.ai?.film) return changed;
  for (const s of p.film.shots) if (s.id && made.get(s.id) !== JSON.stringify(s)) changed.add(s.id);
  return changed;
}

/** Whether the film is different from the AI helper's version, apart from the end card's names. */
export function differsFromAi(p: Project): boolean {
  const made = p.ai?.film;
  if (!made) return false;
  return JSON.stringify(backToAi(p).film) !== JSON.stringify(p.film);
}
