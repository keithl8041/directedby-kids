// Everything the AI may refer to by ID (SPEC 5.6: every ID must exist).
// Phase 0 has no sound library or narrator yet, so those lists are empty.
import { FILTERS } from "../render/filters.ts";

export type CatalogClip = { id: string; durationSec: number; width: number; height: number; fps: number };

export type Catalog = {
  clips: CatalogClip[];
  filters: string[];
  transitions: string[];
  titleStyles: string[];
  sounds: string[];
  voices: string[];
};

export const TRANSITIONS = ["cut", "fade", "fade-to-black", "wipe"];
export const TITLE_STYLES = ["bold", "handwritten", "comic", "old-film"];

export function makeCatalog(clips: CatalogClip[]): Catalog {
  return {
    clips,
    filters: FILTERS.filter((f) => f.id !== "none").map((f) => f.id),
    transitions: TRANSITIONS,
    titleStyles: TITLE_STYLES,
    sounds: [],
    voices: [],
  };
}
