// The Claude provider, called straight from the browser (SPEC 6). The key is
// held in memory, sent only to api.anthropic.com, and never logged.
import Anthropic from "@anthropic-ai/sdk";
import type { Catalog } from "./catalog.ts";
import { API_HOST, costOf, MODELS } from "./config.ts";
import { EDIT_PLAN_SCHEMA, validatePlan } from "./editPlan.ts";
import { PITCH_SCHEMA, validatePitches, type PitchSet } from "./pitches.ts";
import { PITCH_PROMPT, SYSTEM_PROMPT, pitchContent, userContent, type ClipSound, type Still } from "./prompt.ts";
import { keyMessages, type AiProvider, type KeyCheck, type PitchResult, type PlanResult, type Usage } from "./provider.ts";

export type ClaudeOptions = { model: string; effort: "low" | "medium" | "high"; useFallback: boolean };

function classify(e: unknown): Exclude<KeyCheck, { ok: true }> {
  // Most specific first. APIConnectionError is a subclass of APIError.
  let reason: Exclude<KeyCheck, { ok: true }>["reason"] = "other";
  if (e instanceof Anthropic.AuthenticationError) reason = "wrong-key";
  else if (e instanceof Anthropic.RateLimitError) reason = "rate-limit";
  else if (e instanceof Anthropic.APIConnectionError) reason = "offline";
  else if (e instanceof Anthropic.APIError && (e.status === 402 || e.type === "billing_error")) reason = "no-credit";
  else if (e instanceof Anthropic.PermissionDeniedError) reason = "wrong-key";
  return { ok: false, reason, message: keyMessages[reason] };
}

export class ClaudeProvider implements AiProvider {
  private client: Anthropic;

  constructor(apiKey: string, private readonly options: ClaudeOptions) {
    this.client = new Anthropic({
      apiKey,
      baseURL: API_HOST,
      // Sends anthropic-dangerous-direct-browser-access: true. The key belongs to
      // the person using the page and goes nowhere but Anthropic.
      dangerouslyAllowBrowser: true,
      maxRetries: 1,
    });
  }

  /** Lists one model: checks the key without spending tokens. */
  async validateKey(): Promise<KeyCheck> {
    try {
      await this.client.models.list({ limit: 1 });
      return { ok: true };
    } catch (e) {
      return classify(e);
    }
  }

  describeClips(): Promise<never> {
    return Promise.reject(new Error("Not in phase 0"));
  }
  revise(): Promise<never> {
    return Promise.reject(new Error("Not in phase 0"));
  }

  private async ask(system: string, schema: Record<string, unknown>, content: ReturnType<typeof userContent>, signal?: AbortSignal) {
    const { model, effort, useFallback } = this.options;
    const serverFallback = useFallback && MODELS.find((m) => m.id === model)?.serverFallback;
    return this.client.beta.messages.create({
      model,
      max_tokens: 16000,
      system,
      messages: [{ role: "user", content }],
      output_config: { effort, format: { type: "json_schema", schema } },
      ...(serverFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    }, signal ? { signal } : undefined);
  }

  /**
   * Sends one request and checks the answer, retrying once if it can't be repaired (SPEC 5.6).
   * `check` turns the AI's text into the result, or the problems with it.
   */
  private async askChecked<T>(
    system: string, schema: Record<string, unknown>, content: ReturnType<typeof userContent>,
    check: (text: string) => { ok: true; value: T; repairs: string[] } | { ok: false; problems: string[] },
    failed: string, signal?: AbortSignal,
  ): Promise<{ ok: true; value: T; usage: Usage } | { ok: false; message: string; usage: Usage | null }> {
    const usage: Usage = { model: this.options.model, inputTokens: 0, outputTokens: 0, costUsd: 0, attempts: 0, repairs: [] };
    for (let attempt = 1; attempt <= 2; attempt++) {
      usage.attempts = attempt;
      let response;
      try {
        response = await this.ask(system, schema, content, signal);
      } catch (e) {
        const c = classify(e);
        return { ok: false, message: c.message, usage: usage.attempts > 1 ? usage : null };
      }
      usage.inputTokens += response.usage.input_tokens;
      usage.outputTokens += response.usage.output_tokens;
      usage.model = response.model;
      usage.costUsd = costOf(this.options.model, usage.inputTokens, usage.outputTokens);
      if (response.stop_reason === "refusal") {
        return { ok: false, message: "The AI couldn't help with these clips. Your film hasn't changed.", usage };
      }
      const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      const checked = check(text);
      if (checked.ok) {
        usage.repairs = checked.repairs;
        return { ok: true, value: checked.value, usage };
      }
      usage.repairs = checked.problems;
    }
    return { ok: false, message: failed, usage };
  }

  /** Asks for a first cut. */
  async plan(catalog: Catalog, story: string, stills: Still[], sounds: Record<string, ClipSound> = {}, signal?: AbortSignal): Promise<PlanResult> {
    const r = await this.askChecked(SYSTEM_PROMPT, EDIT_PLAN_SCHEMA, userContent(catalog, story, stills, sounds), (text) => {
      const v = validatePlan(text, catalog);
      return v.ok ? { ok: true, value: v.plan, repairs: v.repairs } : v;
    }, "The AI's plan didn't make sense, so we left your film as it was. Try again.", signal);
    return r.ok ? { ok: true, plan: r.value, usage: r.usage } : r;
  }

  /** Asks for three stories these clips can tell. */
  async pitch(catalog: Catalog, stills: Still[], sounds: Record<string, ClipSound>, ask: { mood: string; avoid: string[] }, signal?: AbortSignal): Promise<PitchResult> {
    const ids = catalog.clips.map((c) => c.id);
    const r = await this.askChecked<PitchSet>(PITCH_PROMPT, PITCH_SCHEMA, pitchContent(catalog, stills, sounds, ask), (text) => {
      const v = validatePitches(text, ids);
      return v.ok ? { ok: true, value: v.set, repairs: [] } : v;
    }, "The AI's stories didn't make sense. Try again.", signal);
    return r.ok ? { ok: true, set: r.value, usage: r.usage } : r;
  }
}
