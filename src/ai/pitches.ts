// The AI's story pitches (SPEC 5.1, backlog B27): after watching the clips, three different
// stories these clips can tell, for the directors to pick from. Checked here before anyone
// sees them, like the edit plan. AI output is untrusted.
import { cleanText } from "./editPlan.ts";

export type Pitch = {
  emoji: string;
  title: string;
  start: string;
  middle: string;
  end: string;
  /** The clips it uses, in story order. Short IDs (c1, c2…) from the AI; real IDs once kept. */
  clipIds: string[];
};

export type PitchSet = { pitches: Pitch[]; safetyMessage: string };

/** A nudge for 🔀 Show me 3 more. Only these fixed words go to the AI. */
export const MOODS = [
  { id: "any", icon: "🎲", label: "Different ones", ask: "" },
  { id: "silly", icon: "😂", label: "Sillier", ask: "Make all three sillier and funnier." },
  { id: "spooky", icon: "👻", label: "Spookier", ask: "Make all three a bit spooky, but not too scary." },
  { id: "exciting", icon: "🚀", label: "More exciting", ask: "Make all three more exciting, like an adventure." },
] as const;

export type MoodId = (typeof MOODS)[number]["id"];

export const PITCH_LIMITS = { pitches: 3, title: 40, line: 100, clips: 20, avoid: 9 };

const str = { type: "string" };
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

/** Schema for output_config.format. Lengths and IDs are checked in code, not here. */
export const PITCH_SCHEMA = obj({
  safetyMessage: str,
  pitches: { type: "array", items: obj({ emoji: str, title: str, start: str, middle: str, end: str, clipIds: { type: "array", items: str } }) },
});

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** One emoji (with its joiners and skin tones), or 🎬. */
export function cleanEmoji(v: unknown): string {
  if (typeof v !== "string") return "🎬";
  const t = v.trim();
  return t.length <= 12 && /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️]*$/u.test(t) ? t : "🎬";
}

/** A sentence ends with a full stop, so the story reads as sentences when joined. */
const sentence = (t: string) => (t && !/[.!?…]$/.test(t) ? `${t}.` : t);

/**
 * Checks the AI's pitches: unknown clips are dropped, text is cleaned and shortened, and a
 * pitch with no title, no lines or no clips is dropped. Fails when none are left.
 */
export function validatePitches(raw: unknown, clipIds: string[]): { ok: true; set: PitchSet } | { ok: false; problems: string[] } {
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return { ok: false, problems: ["not valid JSON"] };
    }
  }
  if (!isObj(raw)) return { ok: false, problems: ["not an object"] };
  const known = new Set(clipIds);
  const safetyMessage = cleanText(raw.safetyMessage, 200);
  const pitches: Pitch[] = [];
  const problems: string[] = [];
  for (const [i, p] of (Array.isArray(raw.pitches) ? raw.pitches : []).entries()) {
    if (pitches.length >= PITCH_LIMITS.pitches) break;
    if (!isObj(p)) { problems.push(`pitch ${i}: not an object`); continue; }
    const clips = [...new Set((Array.isArray(p.clipIds) ? p.clipIds : []).filter((c): c is string => typeof c === "string" && known.has(c)))].slice(0, PITCH_LIMITS.clips);
    const pitch: Pitch = {
      emoji: cleanEmoji(p.emoji),
      title: cleanText(p.title, PITCH_LIMITS.title).replace(/[.!]+$/, ""),
      start: sentence(cleanText(p.start, PITCH_LIMITS.line)),
      middle: sentence(cleanText(p.middle, PITCH_LIMITS.line)),
      end: sentence(cleanText(p.end, PITCH_LIMITS.line)),
      clipIds: clips,
    };
    if (!pitch.title || !pitch.start || !pitch.end || !clips.length) { problems.push(`pitch ${i}: missing title, lines or clips`); continue; }
    pitches.push(pitch);
  }
  if (!pitches.length && !safetyMessage) return { ok: false, problems: ["no usable pitches", ...problems] };
  return { ok: true, set: { pitches, safetyMessage } };
}

/** The story a pitch becomes: what's sent to the AI for the film, and what the directors can change. */
export function pitchStory(p: Pitch): string {
  return [`${p.title}.`, p.start, p.middle, p.end].filter(Boolean).join(" ");
}

/** What 🔊 reads on the pick page: each story in turn, then the other choices. */
export function readPitches(pitches: Pitch[]): string {
  const each = pitches.map((p, i) => `${i + 1}: ${p.title}. ${[p.start, p.middle, p.end].filter(Boolean).join(" ")}`);
  return `Pick your story. ${each.join(" ")} Or get 3 more, or tell your own story.`;
}
