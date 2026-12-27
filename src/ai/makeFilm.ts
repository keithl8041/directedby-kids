// The AI helper at work: watch the clips, send what was learned to the AI, and check what
// comes back. First the story pitches (backlog B27), then the film for the story they choose.
// Nothing changes until the directors say so (SPEC 5.2).
import type { Project } from "../project/project.ts";
import { analyseClips, pickStills, type AnalyseStage } from "./analyse.ts";
import { applyPlan, type Applied } from "./apply.ts";
import { makeCatalog, type Catalog } from "./catalog.ts";
import { STILLS } from "./config.ts";
import { allowed, pictureCheck, takeOut } from "./pictures.ts";
import type { Pitch } from "./pitches.ts";
import type { ClipSound, Still } from "./prompt.ts";
import type { AiProvider, Usage } from "./provider.ts";
import { sharePerClip } from "./scenes.ts";
import { toBase64 } from "./stills.ts";

export type ClipFacts = { storedName: string; durationSec: number; width: number; height: number; fps: number };

export type MakeStage = AnalyseStage | { stage: "thinking"; for: "pitches" | "film" };

export type MakeResult =
  | { ok: true; applied: Applied; usage: Usage }
  | { ok: false; message: string; usage: Usage | null; safety?: boolean };

export type PitchesResult =
  | { ok: true; pitches: Pitch[]; usage: Usage }
  | { ok: false; message: string; usage: Usage | null; safety?: boolean };

type Options = {
  listen: boolean;
  onStage: (s: MakeStage) => void;
  /** Shows a grown-up the pictures before the first send on this laptop (SPEC 8). Gives back the ones to leave out, by place. */
  checkPictures: (pictures: Still[]) => Promise<ReadonlySet<number>>;
  signal: AbortSignal;
};

type Footage = {
  catalog: Catalog;
  stills: Still[];
  sounds: Record<string, ClipSound>;
  /** From the AI's short IDs (c1, c2…) back to the film's own. */
  realId: Map<string, string>;
};

/** Watches and listens to the clips (each only once, ever), and gets what the AI is shown ready. */
async function gather(project: Project, facts: (clipId: string) => ClipFacts | undefined, options: Options): Promise<Footage | null> {
  // The AI sees short IDs (c1, c2…), never file names.
  const clips = project.bin.flatMap((c) => {
    const f = facts(c.clipId);
    return f ? [{ clipId: c.clipId, ...f }] : [];
  });
  if (!clips.length) return null;
  const shortId = new Map(clips.map((c, i) => [c.clipId, `c${i + 1}`]));
  const realId = new Map([...shortId].map(([real, short]) => [short, real]));

  const analysis = await analyseClips(clips.map((c) => ({ clipId: c.clipId, storedName: c.storedName })), options.listen, options.onStage, options.signal);
  options.signal.throwIfAborted();

  const per = sharePerClip(clips.length, STILLS.perFilm, STILLS.perClip);
  const kept = await pictureCheck.kept();
  let stills: Still[] = [];
  const sounds: Record<string, ClipSound> = {};
  for (const c of clips) {
    const a = analysis.get(c.clipId);
    const id = shortId.get(c.clipId) ?? c.clipId;
    if (!a) continue;
    for (const s of pickStills(allowed(c.clipId, a.stills, kept), per)) stills.push({ clipId: id, timeSec: s.timeSec, jpegBase64: await toBase64(s.jpeg) });
    sounds[id] = a.sound;
  }
  stills = stills.slice(0, STILLS.perFilm);
  if (stills.length && !(await pictureCheck.done())) {
    const removed = await options.checkPictures(stills);
    options.signal.throwIfAborted();
    const shown = stills.map((s) => ({ clipId: realId.get(s.clipId) ?? s.clipId, timeSec: s.timeSec }));
    await pictureCheck.save(takeOut(shown, removed, kept));
    stills = stills.filter((_, i) => !removed.has(i));
  }
  // A clip with every picture taken out is private: what's said in it isn't sent either.
  const seen = new Set(stills.map((s) => s.clipId));
  for (const id of Object.keys(sounds)) if (!seen.has(id)) sounds[id] = { lines: [], loudAt: [], quiet: [], listened: false };
  const catalog = makeCatalog(clips.map((c) => ({ id: shortId.get(c.clipId) ?? c.clipId, durationSec: c.durationSec, width: c.width, height: c.height, fps: c.fps })));
  return { catalog, stills, sounds, realId };
}

const NO_CLIPS = "There are no clips to make a film from. Get some clips first.";

/**
 * "Watch my clips" (backlog B27): the crew watches and listens, then the AI pitches three
 * stories these clips can tell. `mood` is one of our fixed sentences; `avoid` is titles the AI
 * gave before. The pitches name the film's own clip IDs.
 */
export async function makePitches(
  project: Project,
  provider: AiProvider,
  facts: (clipId: string) => ClipFacts | undefined,
  ask: { mood: string; avoid: string[] },
  options: Options,
): Promise<PitchesResult> {
  const f = await gather(project, facts, options);
  if (!f) return { ok: false, message: NO_CLIPS, usage: null };
  options.onStage({ stage: "thinking", for: "pitches" });
  const result = await provider.pitch(f.catalog, f.stills, f.sounds, ask, options.signal);
  options.signal.throwIfAborted();
  if (!result.ok) return result;
  if (result.set.safetyMessage) return { ok: false, message: result.set.safetyMessage, usage: result.usage, safety: true };
  const pitches = result.set.pitches.map((p) => ({ ...p, clipIds: p.clipIds.flatMap((s) => f.realId.get(s) ?? []) }));
  return { ok: true, pitches, usage: result.usage };
}

/** "Make my film": the AI makes its cut of the directors' story. Nothing changes until they keep it (SPEC 5.2). */
export async function makeFilm(
  project: Project,
  provider: AiProvider,
  facts: (clipId: string) => ClipFacts | undefined,
  options: Options,
): Promise<MakeResult> {
  const f = await gather(project, facts, options);
  if (!f) return { ok: false, message: NO_CLIPS, usage: null };
  options.onStage({ stage: "thinking", for: "film" });
  const result = await provider.plan(f.catalog, project.story ?? "", f.stills, f.sounds, options.signal);
  options.signal.throwIfAborted();
  if (!result.ok) return result;
  if (result.plan.safetyMessage) return { ok: false, message: result.plan.safetyMessage, usage: result.usage, safety: true };
  const applied = applyPlan(project, result.plan, f.catalog, (s) => f.realId.get(s), { model: result.usage.model, costUsd: result.usage.costUsd });
  return { ok: true, applied, usage: result.usage };
}
