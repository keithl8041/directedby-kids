// The Claude provider, called straight from the browser (SPEC 6). The key is
// held in memory, sent only to api.anthropic.com, and never logged.
import Anthropic from "@anthropic-ai/sdk";
import type { Catalog } from "./catalog.ts";
import { API_HOST, costOf, MODELS } from "./config.ts";
import { EDIT_PLAN_SCHEMA, validatePlan } from "./editPlan.ts";
import { SYSTEM_PROMPT, userContent, type ClipSound, type Still } from "./prompt.ts";
import { keyMessages, type AiProvider, type KeyCheck, type PlanResult, type Usage } from "./provider.ts";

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
  pitch(): Promise<never> {
    return Promise.reject(new Error("Not in phase 0"));
  }
  revise(): Promise<never> {
    return Promise.reject(new Error("Not in phase 0"));
  }

  private async ask(content: ReturnType<typeof userContent>, signal?: AbortSignal) {
    const { model, effort, useFallback } = this.options;
    const serverFallback = useFallback && MODELS.find((m) => m.id === model)?.serverFallback;
    return this.client.beta.messages.create({
      model,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
      output_config: { effort, format: { type: "json_schema", schema: EDIT_PLAN_SCHEMA } },
      ...(serverFallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    }, signal ? { signal } : undefined);
  }

  /** Asks for a first cut. Retries once if the plan can't be repaired (SPEC 5.6). */
  async plan(catalog: Catalog, story: string, stills: Still[], sounds: Record<string, ClipSound> = {}, signal?: AbortSignal): Promise<PlanResult> {
    const content = userContent(catalog, story, stills, sounds);
    const usage: Usage = { model: this.options.model, inputTokens: 0, outputTokens: 0, costUsd: 0, attempts: 0, repairs: [] };
    for (let attempt = 1; attempt <= 2; attempt++) {
      usage.attempts = attempt;
      let response;
      try {
        response = await this.ask(content, signal);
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
      const checked = validatePlan(text, catalog);
      if (checked.ok) {
        usage.repairs = checked.repairs;
        return { ok: true, plan: checked.plan, usage };
      }
      usage.repairs = checked.problems;
    }
    return { ok: false, message: "The AI's plan didn't make sense, so we left your film as it was. Try again.", usage };
  }
}
