// Reading the screen out loud (backlog B1), with the browser's own voice: no download, no key,
// and nothing leaves the laptop. If the browser has no voices, there's nothing to show.
import { useSyncExternalStore } from "react";
import { run } from "../import/library.ts";

type State = { voice: SpeechSynthesisVoice | null; speaking: string | null; auto: boolean };
let state: State = { voice: null, speaking: null, auto: false };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  for (const l of listeners) l();
};

const synth = (): SpeechSynthesis | null => (typeof speechSynthesis === "undefined" ? null : speechSynthesis);

/** An English voice, preferring one on this laptop and the page's own language. */
export function pickVoice(voices: SpeechSynthesisVoice[], lang = "en-GB"): SpeechSynthesisVoice | null {
  const english = voices.filter((v) => /^en\b/i.test(v.lang.replace("_", "-")));
  const score = (v: SpeechSynthesisVoice) =>
    (v.localService ? 4 : 0) + (v.lang.replace("_", "-").toLowerCase() === lang.toLowerCase() ? 2 : 0) + (v.default ? 1 : 0);
  return [...english].sort((a, b) => score(b) - score(a))[0] ?? null;
}

function loadVoices() {
  const s = synth();
  if (!s) return;
  const update = () => set({ voice: pickVoice(s.getVoices(), document.documentElement.lang || navigator.language || "en-GB") });
  update();
  s.addEventListener?.("voiceschanged", update);
}

const AUTO = "readAloud";
let started = false;
function start() {
  if (started) return;
  started = true;
  loadVoices();
  run<boolean | undefined>("settings", "readonly", (s) => s.get(AUTO) as IDBRequest<boolean | undefined>)
    .then((v) => set({ auto: v === true }), () => undefined)
    .finally(() => {
      loaded = true;
      // An instruction that appeared before the setting was read.
      if (waiting !== null && state.auto) say(waiting);
      waiting = null;
    });
}
let loaded = false;
let waiting: string | null = null;

/** Reads `text` out loud, stopping anything else. Saying the same text again stops it. */
export function say(text: string) {
  const s = synth();
  if (!s || !state.voice) return;
  const words = spoken(text);
  s.cancel();
  if (!words || state.speaking === words) {
    set({ speaking: null });
    return;
  }
  const u = new SpeechSynthesisUtterance(words);
  u.voice = state.voice;
  u.lang = state.voice.lang;
  u.rate = 0.9;
  const done = () => {
    if (state.speaking === words) set({ speaking: null });
  };
  u.onend = done;
  u.onerror = done;
  set({ speaking: words });
  s.speak(u);
}

// Icons are for the eyes: a voice would read "sparkles" or "film projector" out loud.
const ICONS = /[\p{Extended_Pictographic}\u{FE0F}\u{20E3}]/gu;

/** The words as they'll be spoken, for telling whether these are the ones being read. */
export function spoken(text: string): string {
  return text.replace(ICONS, "").replace(/\s+/g, " ").trim();
}

export function stopSaying() {
  synth()?.cancel();
  set({ speaking: null });
}

/** Reads `text` only if the grown-up or children switched on reading automatically. */
export function sayIfAuto(text: string) {
  if (!loaded) waiting = text;
  else if (state.auto) say(text);
}

export async function setAutoRead(on: boolean) {
  set({ auto: on });
  await run("settings", "readwrite", (s) => s.put(on, AUTO)).catch(() => undefined);
}

export function useSpeech(): State {
  start();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
