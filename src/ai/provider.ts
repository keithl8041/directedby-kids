// One interface for AI providers (SPEC 6). Version 1 ships Claude only.
import type { Catalog } from "./catalog.ts";
import type { EditPlan } from "./editPlan.ts";
import type { PitchSet } from "./pitches.ts";
import type { ClipSound, Still } from "./prompt.ts";

export type KeyCheck =
  | { ok: true }
  | { ok: false; reason: "wrong-key" | "no-credit" | "rate-limit" | "offline" | "other"; message: string };

export type Usage = { model: string; inputTokens: number; outputTokens: number; costUsd: number; attempts: number; repairs: string[] };

export type PlanResult =
  | { ok: true; plan: EditPlan; usage: Usage }
  | { ok: false; message: string; usage: Usage | null };

export type PitchResult =
  | { ok: true; set: PitchSet; usage: Usage }
  | { ok: false; message: string; usage: Usage | null };

export interface AiProvider {
  validateKey(): Promise<KeyCheck>;
  describeClips(): Promise<never>;
  /** Three stories these clips can tell (SPEC 5.1). `ask` is a fixed mood sentence and titles the AI has already given. */
  pitch(catalog: Catalog, stills: Still[], sounds: Record<string, ClipSound>, ask: { mood: string; avoid: string[] }, signal?: AbortSignal): Promise<PitchResult>;
  /** `signal` stops the request when the directors press Stop. */
  plan(catalog: Catalog, story: string, stills: Still[], sounds?: Record<string, ClipSound>, signal?: AbortSignal): Promise<PlanResult>;
  revise(): Promise<never>;
}

export const keyMessages: Record<Exclude<KeyCheck, { ok: true }>["reason"], string> = {
  "wrong-key": "That key doesn't work. Check you copied all of it.",
  "no-credit": "This key's account has no credit left. A grown-up can add some in the Claude Console.",
  "rate-limit": "Too many requests right now. Wait a minute and try again.",
  offline: "We can't reach Claude. Check the internet connection.",
  other: "Something went wrong checking the key. Try again.",
};
