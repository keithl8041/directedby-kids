// The AI's edit plan (SPEC 5.6), its JSON schema for structured output, and
// the checks it must pass before anyone sees it. AI output is untrusted.
import type { Catalog } from "./catalog.ts";

export type Section = "beginning" | "middle" | "end";

export type EditPlan = {
  storySummary: string;
  /** Not in SPEC 5.6. Set when the footage suggests a child may be in danger (SPEC 5.4). */
  safetyMessage: string;
  shots: { clipId: string; inSec: number; outSec: number; section: Section; filterId?: string; transitionId?: string; reason: string }[];
  titles: { text: string; styleId: string; beforeShot: number; seconds: number }[];
  sounds: { soundId: string; startSec: number; endSec?: number; volume: number; reason: string }[];
  narration: { text: string; voiceId: string; startSec: number; reason: string }[];
  unused: { clipId: string; reason: string }[];
  filmMore: { id: string; what: string; why: string; howTo: string; insertBeforeShot: number }[];
};

export const LIMITS = {
  storySummary: 300,
  safetyMessage: 200,
  reason: 200,
  title: 60,
  narration: 200, // SPEC 4.9
  filmMoreText: 160,
  shots: 100,
  titles: 10,
  sounds: 30,
  narrationLines: 20,
  filmMore: 8,
  /** Times this far outside a clip are clamped. Further out, the shot is dropped. */
  clampSeconds: 0.5,
  minShotSeconds: 0.2,
  titleSeconds: [1, 8] as const,
};

const str = { type: "string" };
const num = { type: "number" };
const int = { type: "integer" };
const obj = (properties: Record<string, unknown>, optional: string[] = []) => ({
  type: "object",
  properties,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
  additionalProperties: false,
});

/** Schema for output_config.format. Lengths and ranges are checked in code, not here. */
export const EDIT_PLAN_SCHEMA = obj({
  storySummary: str,
  safetyMessage: str,
  shots: { type: "array", items: obj({ clipId: str, inSec: num, outSec: num, section: { type: "string", enum: ["beginning", "middle", "end"] }, filterId: str, transitionId: str, reason: str }, ["filterId", "transitionId"]) },
  titles: { type: "array", items: obj({ text: str, styleId: str, beforeShot: int, seconds: num }) },
  sounds: { type: "array", items: obj({ soundId: str, startSec: num, endSec: num, volume: num, reason: str }, ["endSec"]) },
  narration: { type: "array", items: obj({ text: str, voiceId: str, startSec: num, reason: str }) },
  unused: { type: "array", items: obj({ clipId: str, reason: str }) },
  filmMore: { type: "array", items: obj({ id: str, what: str, why: str, howTo: str, insertBeforeShot: int }) },
});

export type Validation =
  | { ok: true; plan: EditPlan; repairs: string[] }
  | { ok: false; problems: string[] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Plain text only: no control characters, trimmed, cut at a word boundary. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  // eslint-disable-next-line no-control-regex
  const flat = v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${space > max * 0.6 ? cut.slice(0, space) : cut}…`;
}

function list(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * Checks a plan and repairs what can be repaired (SPEC 5.6): drops unknown IDs
 * and impossible shots, clamps small time errors, and shortens long text.
 */
export function validatePlan(raw: unknown, catalog: Catalog): Validation {
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return { ok: false, problems: ["not valid JSON"] };
    }
  }
  if (!isObj(raw)) return { ok: false, problems: ["not an object"] };
  const repairs: string[] = [];
  const clips = new Map(catalog.clips.map((c) => [c.id, c]));
  const has = (ids: string[], id: unknown) => typeof id === "string" && ids.includes(id);
  const text = (v: unknown, max: number, where: string) => {
    const t = cleanText(v, max);
    if (typeof v === "string" && t !== v.trim()) repairs.push(`${where}: text shortened or cleaned`);
    return t;
  };

  const shots: EditPlan["shots"] = [];
  for (const [i, s] of list(raw.shots).entries()) {
    const where = `shot ${i}`;
    if (shots.length >= LIMITS.shots) { repairs.push(`${where}: too many shots, dropped`); continue; }
    if (!isObj(s)) { repairs.push(`${where}: not an object, dropped`); continue; }
    const clip = typeof s.clipId === "string" ? clips.get(s.clipId) : undefined;
    if (!clip) { repairs.push(`${where}: unknown clip ${String(s.clipId)}, dropped`); continue; }
    if (!isNum(s.inSec) || !isNum(s.outSec)) { repairs.push(`${where}: missing times, dropped`); continue; }
    const tol = LIMITS.clampSeconds;
    if (s.inSec < -tol || s.outSec > clip.durationSec + tol || s.inSec > clip.durationSec || s.outSec < 0) {
      repairs.push(`${where}: times outside the clip, dropped`);
      continue;
    }
    const inSec = clamp(s.inSec, 0, clip.durationSec);
    const outSec = clamp(s.outSec, 0, clip.durationSec);
    if (inSec !== s.inSec || outSec !== s.outSec) repairs.push(`${where}: times clamped to the clip`);
    if (outSec - inSec < LIMITS.minShotSeconds) { repairs.push(`${where}: too short or backwards, dropped`); continue; }
    const section: Section = s.section === "beginning" || s.section === "middle" || s.section === "end" ? s.section : "middle";
    if (section !== s.section) repairs.push(`${where}: unknown section, set to middle`);
    const shot: EditPlan["shots"][number] = { clipId: clip.id, inSec, outSec, section, reason: text(s.reason, LIMITS.reason, where) };
    if (s.filterId !== undefined && s.filterId !== "") {
      if (has(catalog.filters, s.filterId)) shot.filterId = s.filterId as string;
      else repairs.push(`${where}: unknown filter removed`);
    }
    if (s.transitionId !== undefined && s.transitionId !== "") {
      if (has(catalog.transitions, s.transitionId)) shot.transitionId = s.transitionId as string;
      else repairs.push(`${where}: unknown transition removed`);
    }
    shots.push(shot);
  }

  const safetyMessage = text(raw.safetyMessage, LIMITS.safetyMessage, "safety message");
  if (shots.length === 0 && !safetyMessage) return { ok: false, problems: ["no usable shots", ...repairs] };

  const filmLength = shots.reduce((n, s) => n + s.outSec - s.inSec, 0);
  const shotIndex = (v: unknown) => (isNum(v) ? clamp(Math.round(v), 0, shots.length) : 0);

  const titles: EditPlan["titles"] = [];
  for (const [i, t] of list(raw.titles).entries()) {
    const where = `title ${i}`;
    if (!isObj(t) || !has(catalog.titleStyles, t.styleId) || titles.length >= LIMITS.titles) { repairs.push(`${where}: dropped`); continue; }
    const words = text(t.text, LIMITS.title, where);
    if (!words) { repairs.push(`${where}: empty, dropped`); continue; }
    const [lo, hi] = LIMITS.titleSeconds;
    titles.push({ text: words, styleId: t.styleId as string, beforeShot: shotIndex(t.beforeShot), seconds: isNum(t.seconds) ? clamp(t.seconds, lo, hi) : 3 });
  }

  const sounds: EditPlan["sounds"] = [];
  for (const [i, s] of list(raw.sounds).entries()) {
    const where = `sound ${i}`;
    if (!isObj(s) || !has(catalog.sounds, s.soundId) || !isNum(s.startSec) || sounds.length >= LIMITS.sounds) { repairs.push(`${where}: dropped`); continue; }
    const startSec = clamp(s.startSec, 0, filmLength);
    const sound: EditPlan["sounds"][number] = { soundId: s.soundId as string, startSec, volume: isNum(s.volume) ? clamp(s.volume, 0, 1) : 0.8, reason: text(s.reason, LIMITS.reason, where) };
    if (isNum(s.endSec) && s.endSec > startSec) sound.endSec = Math.min(s.endSec, filmLength);
    sounds.push(sound);
  }

  const narration: EditPlan["narration"] = [];
  for (const [i, n] of list(raw.narration).entries()) {
    const where = `narration ${i}`;
    if (!isObj(n) || !has(catalog.voices, n.voiceId) || narration.length >= LIMITS.narrationLines) { repairs.push(`${where}: dropped`); continue; }
    const words = text(n.text, LIMITS.narration, where);
    if (!words) { repairs.push(`${where}: empty, dropped`); continue; }
    narration.push({ text: words, voiceId: n.voiceId as string, startSec: isNum(n.startSec) ? clamp(n.startSec, 0, filmLength) : 0, reason: text(n.reason, LIMITS.reason, where) });
  }

  const unused: EditPlan["unused"] = [];
  for (const [i, u] of list(raw.unused).entries()) {
    if (!isObj(u) || typeof u.clipId !== "string" || !clips.has(u.clipId)) { repairs.push(`unused ${i}: unknown clip, dropped`); continue; }
    unused.push({ clipId: u.clipId, reason: text(u.reason, LIMITS.reason, `unused ${i}`) });
  }

  const filmMore: EditPlan["filmMore"] = [];
  const ids = new Set<string>();
  for (const [i, f] of list(raw.filmMore).entries()) {
    const where = `film more ${i}`;
    if (!isObj(f) || filmMore.length >= LIMITS.filmMore) { repairs.push(`${where}: dropped`); continue; }
    const what = text(f.what, LIMITS.filmMoreText, where);
    if (!what) { repairs.push(`${where}: empty, dropped`); continue; }
    let id = cleanText(f.id, 40) || `shot-${i + 1}`;
    while (ids.has(id)) id += "x";
    ids.add(id);
    filmMore.push({ id, what, why: text(f.why, LIMITS.filmMoreText, where), howTo: text(f.howTo, LIMITS.filmMoreText, where), insertBeforeShot: shotIndex(f.insertBeforeShot) });
  }

  return {
    ok: true,
    repairs,
    plan: { storySummary: text(raw.storySummary, LIMITS.storySummary, "story summary"), safetyMessage, shots, titles, sounds, narration, unused, filmMore },
  };
}
