// The film is one plain JSON document (CLAUDE.md). Preview, export, undo and
// the AI all work from it. Phase 0 needs only shots, a shape and a filter.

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

export type FilterChoice = { id: string; strength: number };

export type Shot = {
  clipId: string;
  inSec: number;
  outSec: number;
  filter?: FilterChoice | undefined;
};

export type Film = {
  version: 1;
  shape: FilmShape;
  shots: Shot[];
  /** Applies to every shot that has no filter of its own. */
  filter?: FilterChoice | undefined;
};

/** Where each shot sits in the finished film, in whole output frames. */
export type TimedShot = Shot & { index: number; startFrame: number; endFrame: number };

export type Timeline = { shots: TimedShot[]; frameCount: number; durationSec: number };

/**
 * Shots start and end on output frame boundaries. Picture and sound both use
 * these boundaries, so they can't drift apart however long the film is.
 */
export function timeline(film: Film): Timeline {
  const shots: TimedShot[] = [];
  let exact = 0;
  for (const [index, shot] of film.shots.entries()) {
    const length = Math.max(0, shot.outSec - shot.inSec);
    const startFrame = Math.round(exact * FPS);
    exact += length;
    const endFrame = Math.round(exact * FPS);
    if (endFrame > startFrame) shots.push({ ...shot, index, startFrame, endFrame });
  }
  const frameCount = shots.at(-1)?.endFrame ?? 0;
  return { shots, frameCount, durationSec: frameCount / FPS };
}

/** Source time shown on output frame `frame` of a shot. Repeats frames for slower clips; never blends. */
export function sourceTimeForFrame(shot: TimedShot, frame: number): number {
  return shot.inSec + (frame - shot.startFrame) / FPS;
}

export function filterFor(film: Film, shot: Shot): FilterChoice | undefined {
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
