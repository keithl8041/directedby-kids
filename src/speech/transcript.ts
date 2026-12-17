// Timed text from speech to text, cleaned up. Treated as untrusted: it is only ever shown as text.

export type TranscriptLine = { startSec: number; endSec: number; text: string };
export type Transcript = { modelId: string; device: string; lines: TranscriptLine[] };

/** What Transformers.js returns for each piece of speech. */
export type RawChunk = { timestamp: [number | null, number | null]; text: string };

const MAX_LINE = 300;
// Whisper labels sounds like "[Music]" or "(wind blowing)". They are not speech.
const SOUND_LABEL = /^\s*[[(][^\])]*[\])]\s*$/;
const INLINE_LABEL = /\s*[[(][^\])]{0,40}[\])]\s*/g;

export function cleanChunks(chunks: RawChunk[], durationSec: number): TranscriptLine[] {
  const lines: TranscriptLine[] = [];
  for (const c of chunks) {
    if (SOUND_LABEL.test(c.text)) continue;
    let text = c.text.replace(INLINE_LABEL, " ").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
    // On a clip with no talking Whisper often returns just "." Lines without a letter or digit aren't speech.
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    if (text.length > MAX_LINE) text = `${text.slice(0, MAX_LINE - 1)}…`;
    const previous = lines.at(-1);
    // Whisper sometimes jumps back in time, often to repeat itself. Drop repeats of earlier
    // lines, and keep everything else in order, starting no earlier than the line before.
    const raw = clamp(c.timestamp[0] ?? previous?.endSec ?? 0, 0, durationSec);
    const wentBack = previous !== undefined && raw < previous.startSec;
    if (wentBack && lines.some((l) => l.text === text)) continue;
    const start = wentBack ? previous.endSec : raw;
    const end = clamp(c.timestamp[1] ?? durationSec, start, durationSec);
    // Whisper sometimes repeats itself when it hears noise. Drop exact repeats.
    if (previous && previous.text === text) {
      previous.endSec = Math.max(previous.endSec, end);
      continue;
    }
    lines.push({ startSec: round(start), endSec: round(end), text });
  }
  return lines;
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, Number.isFinite(x) ? x : lo));
}

function round(x: number): number {
  return Math.round(x * 100) / 100;
}
