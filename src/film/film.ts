// The film is one plain JSON document (CLAUDE.md). Preview, export, undo and
// the AI all work from it. A project (src/project/) wraps one film with its name and clips.

export const FILM_SHAPES = ["16:9", "9:16", "4:3", "1:1"] as const;
export type FilmShape = (typeof FILM_SHAPES)[number];

export const FPS = 30;

/** Output size for each shape, up to 1080p (SPEC 4.6). */
export const OUTPUT_SIZE: Record<FilmShape, { width: number; height: number }> = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
  "4:3": { width: 1440, height: 1080 },
  "1:1": { width: 1080, height: 1080 },
};

/** The film's size: full (1080p), or smaller (720p) on low-power laptops (backlog B9). Same shape either way. */
export function filmSize(shape: FilmShape, small = false): { width: number; height: number } {
  const full = OUTPUT_SIZE[shape];
  if (!small) return full;
  // Two thirds: 1080 becomes 720. Kept even, as video encoders need.
  const even = (n: number) => Math.round((n * 2) / 3 / 2) * 2;
  return { width: even(full.width), height: even(full.height) };
}

export type FilterChoice = { id: string; strength: number };

/** Slow motion, normal, or sped up (SPEC 4.2). */
export const SPEEDS = [0.5, 1, 2] as const;
export type Speed = (typeof SPEEDS)[number];

export const TITLE_STYLES = ["bold", "fun", "old-movie", "comic"] as const;
export type TitleStyle = (typeof TITLE_STYLES)[number];

/** A piece of video from one clip. Phase 0 films use only clipId, inSec, outSec and filter. */
export type ClipShot = {
  kind?: "clip" | undefined;
  id?: string | undefined;
  clipId: string;
  inSec: number;
  outSec: number;
  filter?: FilterChoice | undefined;
  speed?: Speed | undefined;
  /** 0 to 2. 1 is as recorded. */
  volume?: number | undefined;
  muted?: boolean | undefined;
  /** Words shown along the bottom of the picture. */
  caption?: string | undefined;
};

/** A card of words on its own: the opening title or a "meanwhile" card (SPEC 4.3). */
export type TitleShot = {
  kind: "title";
  id?: string | undefined;
  text: string;
  style: TitleStyle;
  durationSec: number;
};

export type Shot = ClipShot | TitleShot;

/** The "Directed by" card at the end of every film (SPEC 4.3). Never sent to the AI. */
/** A job on the film crew and who did it, for the end card (backlog B6). Never sent to the AI. */
export type CrewRole = { role: string; names: string };
export type Credits = { show: boolean; names: string; style: TitleStyle; roles?: CrewRole[] | undefined };
export const CREDITS_SECONDS = 4;
export const MAX_ROLES = 6;

/** The roles with someone in them. */
export function filledRoles(c: Credits): CrewRole[] {
  return (c.roles ?? []).filter((r) => r.role.trim() && r.names.trim()).slice(0, MAX_ROLES);
}

/** Longer with more roles, so there's time to read them: 4 s, plus a second for every two roles, up to 10 s. */
export function creditsSeconds(c: Credits): number {
  return Math.min(10, CREDITS_SECONDS + Math.ceil(filledRoles(c).length / 2));
}

export type SoundSource =
  | { kind: "library"; soundId: string }
  | { kind: "voiceover"; storedName: string }
  | { kind: "music"; storedName: string; name: string };

/** A sound laid over the film: a library sound, a voiceover take or the directors' own music. */
export type SoundPlacement = {
  id: string;
  source: SoundSource;
  /** Where it starts in the film. */
  atSec: number;
  /** How long the sound itself is. It stops at the end of the film. */
  durationSec: number;
  /** 0 to 2. */
  volume: number;
  /** Music gets quieter under voiceover. */
  music?: boolean | undefined;
};

export type Film = {
  version: 1;
  shape: FilmShape;
  shots: Shot[];
  /** Applies to every clip shot that has no filter of its own. */
  filter?: FilterChoice | undefined;
  credits?: Credits | undefined;
  sounds?: SoundPlacement[] | undefined;
};

export function isTitle(shot: Shot): shot is TitleShot {
  return shot.kind === "title";
}

export function isClipShot<T extends Shot>(shot: T): shot is Exclude<T, TitleShot> & T {
  return shot.kind !== "title";
}

/** How long a shot lasts in the finished film. */
export function shotSeconds(shot: Shot): number {
  if (isTitle(shot)) return Math.max(0, shot.durationSec);
  return Math.max(0, shot.outSec - shot.inSec) / (shot.speed ?? 1);
}

/** Where each shot sits in the finished film, in whole output frames. The credits are the last shot, with index -1. */
export type TimedShot = Shot & { index: number; startFrame: number; endFrame: number };
export type TimedClipShot = ClipShot & { index: number; startFrame: number; endFrame: number };

export type Timeline = { shots: TimedShot[]; frameCount: number; durationSec: number };

/** The credits card as a shot, or null when the directors removed it. */
export function creditsShot(film: Film): TitleShot | null {
  const c = film.credits;
  if (!c?.show) return null;
  return { kind: "title", id: "credits", text: creditsText(c), style: c.style, durationSec: creditsSeconds(c) };
}

/**
 * "Directed by" with the names, or "Directed by kids" when they're left blank, then each crew
 * role on its own line after a blank line: "Camera: Sam".
 */
export function creditsText(c: Credits): string {
  const names = c.names.trim();
  const roles = filledRoles(c).map((r) => `${r.role.trim()}: ${r.names.trim()}`);
  return `Directed by\n${names || "kids"}${roles.length ? `\n\n${roles.join("\n")}` : ""}`;
}

/**
 * Shots start and end on output frame boundaries. Picture and sound both use
 * these boundaries, so they can't drift apart however long the film is.
 */
export function timeline(film: Film): Timeline {
  const shots: TimedShot[] = [];
  let exact = 0;
  const add = (shot: Shot, index: number) => {
    const startFrame = Math.round(exact * FPS);
    exact += shotSeconds(shot);
    const endFrame = Math.round(exact * FPS);
    if (endFrame > startFrame) shots.push({ ...shot, index, startFrame, endFrame });
  };
  film.shots.forEach(add);
  const credits = shots.length ? creditsShot(film) : null;
  if (credits) add(credits, -1);
  const frameCount = shots.at(-1)?.endFrame ?? 0;
  return { shots, frameCount, durationSec: frameCount / FPS };
}

/** The shot showing at a film time, or the last one at the very end. */
export function shotAt(plan: Timeline, sec: number): TimedShot | undefined {
  const frame = Math.floor(sec * FPS + 1e-6);
  return plan.shots.find((s) => frame >= s.startFrame && frame < s.endFrame) ?? plan.shots.at(-1);
}

/** Source time shown on output frame `frame` of a shot. Repeats frames for slower clips; never blends. */
export function sourceTimeForFrame(shot: TimedClipShot, frame: number): number {
  return shot.inSec + ((frame - shot.startFrame) / FPS) * (shot.speed ?? 1);
}

export function filterFor(film: Film, shot: ClipShot): FilterChoice | undefined {
  return shot.filter ?? film.filter;
}

/** How a clip of another shape fits the frame: whole picture, centred. The gap is filled with a blurred copy. */
export function containRect(srcW: number, srcH: number, outW: number, outH: number) {
  const scale = Math.min(outW / srcW, outH / srcH);
  const width = srcW * scale;
  const height = srcH * scale;
  return { x: (outW - width) / 2, y: (outH - height) / 2, width, height };
}

export function coverRect(srcW: number, srcH: number, outW: number, outH: number) {
  const scale = Math.max(outW / srcW, outH / srcH);
  const width = srcW * scale;
  const height = srcH * scale;
  return { x: (outW - width) / 2, y: (outH - height) / 2, width, height };
}

/** The most common shape among the clips (SPEC 4.8: suggest the most common one). */
export function suggestShape(clips: { width: number; height: number }[]): FilmShape {
  const counts = new Map<FilmShape, number>();
  for (const c of clips) {
    const r = c.width / c.height;
    const shape = FILM_SHAPES.reduce((best, s) => {
      const { width, height } = OUTPUT_SIZE[s];
      const { width: bw, height: bh } = OUTPUT_SIZE[best];
      return Math.abs(Math.log(r / (width / height))) < Math.abs(Math.log(r / (bw / bh))) ? s : best;
    });
    counts.set(shape, (counts.get(shape) ?? 0) + 1);
  }
  let best: FilmShape = "16:9";
  for (const [shape, n] of counts) if (n > (counts.get(best) ?? 0)) best = shape;
  return best;
}
