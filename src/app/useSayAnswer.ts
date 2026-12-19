// 🎤 Say your answer (backlog B22). Records from the microphone, then the listening tool turns
// it into words, here in the browser. The recording never leaves this computer and isn't kept:
// only the words are, once the directors choose to use them. Offered only once listening has
// been agreed to and the listening tool is here (B21 downloads it in the background).
import { useCallback, useEffect, useRef, useState } from "react";
import { speechChoice, speechConsent } from "../ai/listeningTool.ts";
import { samplesOf } from "../speech/microphone.ts";
import { WHISPER_RATE } from "../speech/resample.ts";
import { modelIsHere, SpeechWorker } from "../speech/speech.ts";

export type SayAnswer =
  | { phase: "off" }
  | { phase: "ready" }
  | { phase: "recording" }
  | { phase: "hearing" }
  | { phase: "problem"; text: string };

/** The longest to record: a story told in a few sentences. Whisper hears 30 seconds at a time. */
export const LONGEST_SEC = 30;
/** Shorter than this, and there can't be an answer in it. */
const SHORTEST_SEC = 0.3;
const NOTHING_HEARD = "We didn't hear any words. Try again, a bit closer to the microphone.";
/** How often to look again for the listening tool while it downloads. */
const LOOK_AGAIN_MS = 5000;

export function useSayAnswer(onWords: (words: string) => void) {
  const [state, setState] = useState<SayAnswer>({ phase: "off" });
  const worker = useRef<{ speech: SpeechWorker; ready: Promise<unknown> } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const lookTimer = useRef(0);
  const stopTimer = useRef(0);
  const words = useRef(onWords);
  words.current = onWords;

  // Is it agreed to, and is the listening tool here? Look again while it might be downloading.
  useEffect(() => {
    let gone = false;
    const look = async () => {
      if (gone) return;
      const ok = typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia && (await speechConsent.get().catch(() => null)) === true;
      const { modelId, device } = await speechChoice();
      if (gone) return;
      if (ok && (await modelIsHere(modelId, device))) setState((s) => (s.phase === "off" ? { phase: "ready" } : s));
      else lookTimer.current = window.setTimeout(() => void look(), LOOK_AGAIN_MS);
    };
    void look();
    return () => {
      gone = true;
      window.clearTimeout(lookTimer.current);
      window.clearTimeout(stopTimer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      worker.current?.speech.close();
      worker.current = null;
    };
  }, []);

  /** The listening tool, started the first time it's needed (from the browser's cache). */
  const listener = useCallback(async () => {
    if (!worker.current) {
      const speech = new SpeechWorker();
      const { modelId, device } = await speechChoice();
      worker.current = { speech, ready: speech.load(modelId, device, () => undefined) };
    }
    await worker.current.ready;
    return worker.current.speech;
  }, []);

  const hear = useCallback(async (blob: Blob) => {
    setState({ phase: "hearing" });
    const nothing = () => setState({ phase: "problem", text: NOTHING_HEARD });
    // A recording with no sound in it (Stop pressed straight away, a silent microphone) may not decode.
    const samples = await samplesOf(blob).catch(() => null);
    if (!samples || samples.length < SHORTEST_SEC * WHISPER_RATE) {
      nothing();
      return;
    }
    try {
      const heard = await (await listener()).hear(samples);
      const text = heard.lines.map((l) => l.text).join(" ").replace(/\s+/g, " ").trim();
      if (!text) {
        nothing();
        return;
      }
      words.current(text);
      setState({ phase: "ready" });
    } catch (e) {
      console.error("Hearing the answer failed", e);
      // The listening tool may be stuck: start a fresh one next time.
      worker.current?.speech.close();
      worker.current = null;
      setState({ phase: "problem", text: "That didn't work. Try again, or type it instead." });
    }
  }, [listener]);

  const start = useCallback(async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      setState({ phase: "problem", text: "We can't hear the microphone. Check the browser is allowed to use it, or type it instead." });
      return;
    }
    // Get the listening tool going while they speak.
    void listener().catch(() => undefined);
    const chunks: Blob[] = [];
    const r = new MediaRecorder(stream);
    recorder.current = r;
    r.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    r.onstop = () => {
      window.clearTimeout(stopTimer.current);
      // Let go of the microphone straight away, so its light goes off.
      stream.getTracks().forEach((t) => t.stop());
      recorder.current = null;
      // Firefox gives no type: the decoder works it out from the sound itself.
      void hear(new Blob(chunks, r.mimeType ? { type: r.mimeType } : {}));
    };
    r.start();
    setState({ phase: "recording" });
    stopTimer.current = window.setTimeout(() => {
      if (r.state === "recording") r.stop();
    }, LONGEST_SEC * 1000);
  }, [hear, listener]);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  return { state, start, stop };
}
