// Where the speech models come from. Always our own host (SPEC 7: self-host models).
// The dev server serves models/ at /model-host/ (see vite.config.ts and scripts/fetch-models.ts).
export const PRODUCTION_MODEL_HOST = "https://assets.directedby.kids/";

export function modelHost(): string {
  return import.meta.env.DEV ? new URL("/model-host/", self.location.origin).href : PRODUCTION_MODEL_HOST;
}
