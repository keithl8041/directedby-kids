// Unlimited undo and redo within a session (SPEC 4.2). Every edit makes a new project;
// the old ones are kept. A run of small changes to the same thing (dragging a slider or
// a trim handle) counts as one step, so Undo takes the whole drag back at once.

export type History<T> = { past: T[]; present: T; future: T[]; lastKey: string | null; lastAt: number };

/** Changes with the same key less than this far apart join into one undo step. */
export const MERGE_MS = 1000;

export function startHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], lastKey: null, lastAt: 0 };
}

export function apply<T>(h: History<T>, next: T, mergeKey: string | null = null, now = Date.now()): History<T> {
  if (next === h.present) return h;
  const merge = mergeKey !== null && mergeKey === h.lastKey && now - h.lastAt < MERGE_MS && h.future.length === 0;
  return {
    past: merge ? h.past : [...h.past, h.present],
    present: next,
    future: [],
    lastKey: mergeKey,
    lastAt: now,
  };
}

export function undo<T>(h: History<T>): History<T> {
  const prev = h.past.at(-1);
  if (prev === undefined) return h;
  return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future], lastKey: null, lastAt: 0 };
}

export function redo<T>(h: History<T>): History<T> {
  const [next, ...rest] = h.future;
  if (next === undefined) return h;
  return { past: [...h.past, h.present], present: next, future: rest, lastKey: null, lastAt: 0 };
}

export const canUndo = <T>(h: History<T>) => h.past.length > 0;
export const canRedo = <T>(h: History<T>) => h.future.length > 0;
