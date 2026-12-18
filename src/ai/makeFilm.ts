// "Make my film": watch the clips, send what was learned and the story to the AI, check its
// plan, and build its version of the film. The result is shown to the directors to keep or
// not; nothing changes until they say so (SPEC 5.2).
import type { Project } from "../project/project.ts";
import { analyseClips, pickStills, type AnalyseStage } from "./analyse.ts";
import { applyPlan, type Applied } from "./apply.ts";
import { makeCatalog } from "./catalog.ts";
import { STILLS } from "./config.ts";
import type { ClipSound, Still } from "./prompt.ts";
import type { AiProvider, Usage } from "./provider.ts";
import { sharePerClip } from "./scenes.ts";
import { toBase64 } from "./stills.ts";

export type ClipFacts = { storedName: string; durationSec: number; width: number; height: number; fps: number };

export type MakeStage = AnalyseStage | { stage: "thinking" };

export type MakeResult =
  | { ok: true; applied: Applied; usage: Usage }
  | { ok: false; message: string; usage: Usage | null; safety?: boolean };

export async function makeFilm(
  project: Project,
  provider: AiProvider,
  facts: (clipId: string) => ClipFacts | undefined,
  options: { listen: boolean; onStage: (s: MakeStage) => void; signal: AbortSignal },
): Promise<MakeResult> {
  // The AI sees short IDs (c1, c2…), never file names.
  const clips = project.bin.flatMap((c) => {
    const f = facts(c.clipId);
    return f ? [{ clipId: c.clipId, ...f }] : [];
  });
  if (!clips.length) return { ok: false, message: "There are no clips to make a film from. Get some clips first.", usage: null };
  const shortId = new Map(clips.map((c, i) => [c.clipId, `c${i + 1}`]));
  const realId = new Map([...shortId].map(([real, short]) => [short, real]));

  const analysis = await analyseClips(clips.map((c) => ({ clipId: c.clipId, storedName: c.storedName })), options.listen, options.onStage, options.signal);
  options.signal.throwIfAborted();

  const per = sharePerClip(clips.length, STILLS.perFilm, STILLS.perClip);
  const stills: Still[] = [];
  const sounds: Record<string, ClipSound> = {};
  for (const c of clips) {
    const a = analysis.get(c.clipId);
    const id = shortId.get(c.clipId) ?? c.clipId;
    if (!a) continue;
    for (const s of pickStills(a.stills, per)) stills.push({ clipId: id, timeSec: s.timeSec, jpegBase64: await toBase64(s.jpeg) });
    sounds[id] = a.sound;
  }

  const catalog = makeCatalog(clips.map((c) => ({ id: shortId.get(c.clipId) ?? c.clipId, durationSec: c.durationSec, width: c.width, height: c.height, fps: c.fps })));
  options.onStage({ stage: "thinking" });
  const result = await provider.plan(catalog, project.story ?? "", stills.slice(0, STILLS.perFilm), sounds, options.signal);
  options.signal.throwIfAborted();
  if (!result.ok) return result;
  if (result.plan.safetyMessage) return { ok: false, message: result.plan.safetyMessage, usage: result.usage, safety: true };
  const applied = applyPlan(project, result.plan, catalog, (s) => realId.get(s), { model: result.usage.model, costUsd: result.usage.costUsd });
  return { ok: true, applied, usage: result.usage };
}
