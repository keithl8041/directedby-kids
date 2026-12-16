// Turns decoded sound into what Whisper expects: one channel at 16 kHz.

export const WHISPER_RATE = 16000;

/** Averages the channels into one. */
export function mixToMono(planes: Float32Array[]): Float32Array {
  const first = planes[0];
  if (!first) return new Float32Array(0);
  if (planes.length === 1) return first;
  const out = new Float32Array(first.length);
  for (const p of planes) for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) + (p[i] ?? 0) / planes.length;
  return out;
}

/**
 * Changes the sample rate with a windowed-sinc filter, which also removes
 * sounds too high for the new rate instead of folding them back as noise.
 */
export function resample(input: Float32Array, fromRate: number, toRate: number = WHISPER_RATE): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = toRate / fromRate;
  const outLength = Math.floor(input.length * ratio);
  const out = new Float32Array(outLength);
  const cutoff = Math.min(1, ratio) * 0.95; // a little under the new Nyquist limit
  const half = 16; // taps either side, in input samples, scaled when shrinking
  const width = Math.ceil(half / Math.min(1, ratio));
  for (let i = 0; i < outLength; i++) {
    const centre = i / ratio;
    const start = Math.max(0, Math.ceil(centre - width));
    const end = Math.min(input.length - 1, Math.floor(centre + width));
    let sum = 0;
    let weights = 0;
    for (let j = start; j <= end; j++) {
      const x = j - centre;
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * cutoff * x) / (Math.PI * cutoff * x);
      const window = 0.5 + 0.5 * Math.cos((Math.PI * x) / (width + 1)); // Hann
      const w = sinc * window;
      sum += (input[j] ?? 0) * w;
      weights += w;
    }
    out[i] = weights ? sum / weights : 0;
  }
  return out;
}
