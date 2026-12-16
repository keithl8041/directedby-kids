// Model names and prices live here, not in code (SPEC 6).
// Prices are US dollars per million tokens, from Anthropic's published list
// as of November 2026. Check them before relying on the cost figures.

export type ModelConfig = { id: string; name: string; inputPerM: number; outputPerM: number; serverFallback: boolean };

export const MODELS: ModelConfig[] = [
  // Server-side fallback: if a safety check declines the request, the API
  // retries it on a suitable model in the same call.
  { id: "claude-sonnet-5-5", name: "Claude Sonnet 5.5", inputPerM: 2, outputPerM: 10, serverFallback: true },
  // Haiku prices are for prompts up to 100K tokens. It has no server-side fallback.
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", inputPerM: 0.1, outputPerM: 0.5, serverFallback: false },
];

export const DEFAULT_MODEL = "claude-sonnet-5-5";

export const API_HOST = "https://api.anthropic.com";

/** Stills sent per film, and their size (SPEC 5.5: scale down, set a limit). */
export const STILLS = { perFilm: 40, perClip: 3, longSide: 512, jpegQuality: 0.7 };

export function costOf(modelId: string, inputTokens: number, outputTokens: number): number {
  const m = MODELS.find((x) => x.id === modelId);
  if (!m) return 0;
  return (inputTokens * m.inputPerM + outputTokens * m.outputPerM) / 1_000_000;
}
