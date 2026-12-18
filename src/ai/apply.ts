// Turns the AI's checked edit plan (SPEC 5.6) into an ordinary film. Everything the AI
// chooses becomes the same project data the editor uses, so the directors can change
// any of it afterwards. The plan must already have passed validatePlan.
import { TITLE_STYLES, type ClipShot, type Shot, type SoundPlacement, type TitleStyle } from "../film/film.ts";
import { newId, type AiNotes, type Project } from "../project/project.ts";
import type { Catalog } from "./catalog.ts";
import type { EditPlan } from "./editPlan.ts";

/** How strong an AI-chosen filter starts. The directors can change it. */
export const AI_FILTER_STRENGTH = 0.8;

export type Applied = { project: Project; notes: AiNotes };

/**
 * Builds the AI's film. `realId` turns the short IDs the AI saw (c1, c2…) back into
 * clip IDs. Voiceover and music the directors added themselves are kept; library sounds
 * are replaced by the AI's. The credits are never touched.
 */
export function applyPlan(
  p: Project,
  plan: EditPlan,
  catalog: Catalog,
  realId: (shortId: string) => string | undefined,
  usage: { model: string; costUsd: number },
  now = new Date(),
): Applied {
  const parts: AiNotes["parts"] = {};
  const clipShots: ClipShot[] = [];
  for (const s of plan.shots) {
    const clipId = realId(s.clipId);
    if (!clipId) continue;
    const shot: ClipShot = { kind: "clip", id: newId(), clipId, inSec: s.inSec, outSec: s.outSec };
    if (s.filterId) shot.filter = { id: s.filterId, strength: AI_FILTER_STRENGTH };
    parts[shot.id ?? ""] = { section: s.section, reason: s.reason };
    clipShots.push(shot);
  }

  // Title cards go before the shot they name; several before one shot keep their order.
  const shots: Shot[] = [];
  clipShots.forEach((shot, i) => {
    for (const t of plan.titles.filter((x) => Math.min(x.beforeShot, clipShots.length) === i)) shots.push(title(t));
    shots.push(shot);
  });
  for (const t of plan.titles.filter((x) => x.beforeShot >= clipShots.length)) shots.push(title(t));

  const ownSounds = (p.film.sounds ?? []).filter((s) => s.source.kind !== "library");
  const aiSounds: SoundPlacement[] = plan.sounds.map((s) => {
    const info = catalog.soundDetails.find((d) => d.id === s.soundId);
    const length = info?.seconds ?? 1;
    const wanted = s.endSec !== undefined && s.endSec > s.startSec ? s.endSec - s.startSec : length;
    return {
      id: newId(),
      source: { kind: "library", soundId: s.soundId },
      atSec: Math.max(0, s.startSec),
      durationSec: Math.min(length, wanted),
      volume: s.volume,
      music: info?.music ?? false,
    };
  });

  const film = { ...p.film, shots, sounds: [...ownSounds, ...aiSounds] };
  const notes: AiNotes = {
    storySummary: plan.storySummary,
    parts,
    unused: plan.unused.map((u) => ({ clipId: realId(u.clipId) ?? u.clipId, reason: u.reason })),
    model: usage.model,
    costUsd: usage.costUsd,
    madeAt: now.toISOString(),
    film,
  };
  return {
    project: { ...p, film, ai: notes },
    notes,
  };
}

function title(t: EditPlan["titles"][number]): Shot {
  const style = (TITLE_STYLES as readonly string[]).includes(t.styleId) ? (t.styleId as TitleStyle) : "bold";
  return { kind: "title", id: newId(), text: t.text, style, durationSec: Math.min(8, Math.max(1, t.seconds)) };
}
