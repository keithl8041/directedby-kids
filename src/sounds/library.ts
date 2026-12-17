// The sound library (SPEC 4.4). Files and their licences are listed in
// src/sounds/manifest.json (the files are in public/sounds/), made by scripts/make-sounds.ts.
import manifest from "./manifest.json";

export type LibrarySound = {
  id: string;
  name: string;
  group: string;
  file: string;
  durationSec: number;
  source: string;
  author: string;
  licence: string;
};

export const LIBRARY: LibrarySound[] = manifest;

/** Feelings and things, in the order they're shown. Music is listed on its own. */
export const SOUND_GROUPS = ["Funny", "Epic", "Creepy", "Magic", "Things", "Weather"] as const;

export const librarySound = (id: string) => LIBRARY.find((s) => s.id === id);

export function soundUrl(id: string): string {
  const s = librarySound(id);
  if (!s) throw new Error("That sound isn't in the library");
  return `/sounds/${s.file}`;
}
