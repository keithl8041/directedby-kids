// The grown-up's API key and AI settings (SPEC 6). The key is held in memory. Only if the
// grown-up ticks "Remember on this laptop" is it kept in this browser's IndexedDB.
// It never goes into a project, a URL, a log or our servers.
import { run } from "../import/library.ts";
import { ClaudeProvider } from "./claude.ts";
import { DEFAULT_MODEL } from "./config.ts";

const KEY = "aiKey";
const LIMIT = "aiLimitUsd";

let inMemory: string | null = null;
let loaded = false;

/** Spending limit per film, in US dollars, unless the grown-up picks another. */
export const DEFAULT_LIMIT_USD = 1;
export const LIMIT_CHOICES = [0.25, 0.5, 1, 2];

const get = <T>(name: string) => run<T | undefined>("settings", "readonly", (s) => s.get(name) as IDBRequest<T | undefined>);

export const aiKey = {
  async get(): Promise<string | null> {
    if (!loaded) {
      loaded = true;
      inMemory ??= (await get<string>(KEY).catch(() => undefined)) ?? null;
    }
    return inMemory;
  },
  async set(key: string, remember: boolean): Promise<void> {
    inMemory = key;
    loaded = true;
    if (remember) await run("settings", "readwrite", (s) => s.put(key, KEY));
    else await run("settings", "readwrite", (s) => s.delete(KEY));
  },
  async remembered(): Promise<boolean> {
    return !!(await get<string>(KEY).catch(() => undefined));
  },
  async forget(): Promise<void> {
    inMemory = null;
    await run("settings", "readwrite", (s) => s.delete(KEY));
  },
};

export const aiLimit = {
  async get(): Promise<number> {
    const v = await get<number>(LIMIT).catch(() => undefined);
    return typeof v === "number" && v > 0 ? v : DEFAULT_LIMIT_USD;
  },
  set: (usd: number) => run("settings", "readwrite", (s) => s.put(usd, LIMIT)),
};

/** What each film has spent on the AI, kept outside the film so Undo can't take it back. */
export const aiSpend = {
  async get(projectId: string): Promise<number> {
    const v = await get<number>(`aiSpent:${projectId}`).catch(() => undefined);
    return typeof v === "number" ? v : 0;
  },
  async add(projectId: string, usd: number): Promise<number> {
    const total = (await aiSpend.get(projectId)) + usd;
    await run("settings", "readwrite", (s) => s.put(total, `aiSpent:${projectId}`));
    return total;
  },
};

/** The AI helper, set up with the saved key, or null when there's no key. */
export async function aiHelper(): Promise<ClaudeProvider | null> {
  const key = await aiKey.get();
  return key ? new ClaudeProvider(key, { model: DEFAULT_MODEL, effort: "medium", useFallback: true }) : null;
}
