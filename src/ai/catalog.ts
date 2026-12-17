// Everything the AI may refer to by ID (SPEC 5.6: every ID must exist). It matches what
// the editor can really do. Transitions and narrator voices aren't built yet, so those
// lists are empty and any the AI suggests are dropped.
import { TITLE_STYLES } from "../film/film.ts";
import { CHOOSABLE_FILTERS } from "../render/filters.ts";
import { LIBRARY } from "../sounds/library.ts";

export type CatalogClip = { id: string; durationSec: number; width: number; height: number; fps: number };

/** A library sound, described so the AI knows what it is. */
export type CatalogSound = { id: string; name: string; group: string; seconds: number; music: boolean };

export type Catalog = {
  clips: CatalogClip[];
  filters: string[];
  transitions: string[];
  titleStyles: string[];
  sounds: string[];
  soundDetails: CatalogSound[];
  voices: string[];
};

export function makeCatalog(clips: CatalogClip[]): Catalog {
  return {
    clips,
    filters: CHOOSABLE_FILTERS.map((f) => f.id),
    transitions: [],
    titleStyles: [...TITLE_STYLES],
    sounds: LIBRARY.map((s) => s.id),
    soundDetails: LIBRARY.map((s) => ({ id: s.id, name: s.name, group: s.group, seconds: s.durationSec, music: s.group === "Music" })),
    voices: [],
  };
}
