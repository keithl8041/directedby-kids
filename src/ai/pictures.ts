// The pictures a grown-up has checked before they go to the AI (SPEC 8). Asked once on each
// laptop. If any picture of a clip was taken out, only the ones they kept from that clip are
// ever sent, in any film, so a similar picture can't take its place.
import { run } from "../import/library.ts";

const CHECKED = "aiPicturesChecked";
const KEPT = "aiPicturesKept";

/** For each clip that had a picture taken out: the times of the ones that may be sent. */
export type Kept = Record<string, number[]>;
export type Picture = { clipId: string; timeSec: number };

const get = <T>(name: string) => run<T | undefined>("settings", "readonly", (s) => s.get(name) as IDBRequest<T | undefined>);

export const pictureCheck = {
  done: async (): Promise<boolean> => (await get<boolean>(CHECKED)) === true,
  kept: async (): Promise<Kept> => (await get<Kept>(KEPT)) ?? {},
  async save(kept: Kept): Promise<void> {
    await run("settings", "readwrite", (s) => s.put(kept, KEPT));
    await run("settings", "readwrite", (s) => s.put(true, CHECKED));
  },
  /** Ask again next time, with every picture shown again. */
  async again(): Promise<void> {
    await run("settings", "readwrite", (s) => s.delete(CHECKED));
    await run("settings", "readwrite", (s) => s.delete(KEPT));
  },
};

/** A clip's pictures that may be sent. */
export function allowed<T extends { timeSec: number }>(clipId: string, pictures: T[], kept: Kept): T[] {
  const times = kept[clipId];
  return times ? pictures.filter((p) => times.includes(p.timeSec)) : pictures;
}

/** Adds the pictures just taken out (by place in `shown`) to what was kept before. */
export function takeOut(shown: Picture[], removed: ReadonlySet<number>, before: Kept): Kept {
  const next: Kept = { ...before };
  for (const clipId of new Set(shown.filter((_, i) => removed.has(i)).map((p) => p.clipId))) {
    next[clipId] = shown.filter((p, i) => p.clipId === clipId && !removed.has(i)).map((p) => p.timeSec);
  }
  return next;
}
