// Words the directors see. Short sentences, plain verbs (CLAUDE.md).
import type { Problem } from "./probe.ts";

export const problemText: Record<Problem | "unsupported-format" | "cant-read" | "cant-check", string> = {
  empty: "This clip is empty. The camera may have stopped before it saved anything.",
  unreadable: "We can't open this clip. It may be broken.",
  "no-video": "There's no video in this file.",
  "cant-play": "This laptop can't play this kind of video.",
  "unsupported-format": "This is a kind of video we can't open yet.",
  "cant-read": "We couldn't read this clip. Is the camera still plugged in?",
  "cant-check": "This browser couldn't check this clip. Try Chrome or Edge on a laptop.",
};

/**
 * What to say about a clip that can't be used. Phone video in HEVC (iPhones record it by
 * default) only plays where the laptop can decode it, so say how to avoid it next time.
 */
export function problemMessage(problem: Problem, detail?: string): string {
  if (problem === "cant-play" && /^(hevc|hvc1|hev1)/i.test(detail ?? "")) return phoneFormatText;
  return problemText[problem];
}

export const phoneFormatText =
  "This clip is from a phone, in a kind of video this laptop can't play. Try it in Chrome or Edge. " +
  "For next time, on an iPhone: Settings, Camera, Formats, Most Compatible.";

export const noteText = {
  oops: "Oops? This clip is very short.",
  cutOff: "Only the start of this clip was saved.",
  already: "Already copied.",
  repeat: (name: string) => `Same as ${name}.`,
};

export const finishedText = "All copied. You can unplug the camera now. Eject it first.";
export const finishedFilesText = "All copied.";
export const interruptedText = (saved: number) =>
  `The camera stopped answering. ${saved} ${saved === 1 ? "clip is" : "clips are"} safe. Plug it back in and press Carry on.`;
export const noRoomText = "There isn't room for all of these. Untick some clips, or a grown-up can make room on the My films page.";
export const cameraGoneText = "We can't find the camera. Plug it in, switch it on and choose it again.";
export const nothingFoundText =
  "We didn't find any clips. Try another cable first, because some cables only charge. Then check the camera is on, and try another port.";
export const refusedFolderText =
  "Your browser wouldn't open that. Try choosing the DCIM folder inside the camera, or use From this laptop.";

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

export function formatSeconds(sec: number): string {
  if (sec < 10) return `${sec.toFixed(1)} s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m ? `${m}:${String(s).padStart(2, "0")}` : `${s} s`;
}
