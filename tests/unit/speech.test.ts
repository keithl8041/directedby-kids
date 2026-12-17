import { describe, expect, it } from "vitest";
import { mixToMono, resample } from "../../src/speech/resample.ts";
import { cleanChunks, dropLikelyMadeUp } from "../../src/speech/transcript.ts";

const tone = (hz: number, rate: number, seconds: number) =>
  Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));

const rms = (a: Float32Array, from = 0, to = a.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += (a[i] ?? 0) ** 2;
  return Math.sqrt(s / (to - from));
};

describe("mixToMono", () => {
  it("averages the channels", () => {
    expect([...mixToMono([Float32Array.of(1, 0), Float32Array.of(0, 1)])]).toEqual([0.5, 0.5]);
  });

  it("passes one channel through and copes with none", () => {
    const one = Float32Array.of(0.25);
    expect(mixToMono([one])).toBe(one);
    expect(mixToMono([])).toHaveLength(0);
  });
});

describe("resample", () => {
  it("does nothing when the rate already matches", () => {
    const a = Float32Array.of(1, 2, 3);
    expect(resample(a, 16000)).toBe(a);
  });

  it("makes the right number of samples", () => {
    expect(resample(new Float32Array(48000), 48000)).toHaveLength(16000);
    expect(resample(new Float32Array(44100), 44100)).toHaveLength(16000);
  });

  it("keeps a tone the new rate can carry", () => {
    const out = resample(tone(440, 48000, 1), 48000);
    // Ignore the edges, where the filter runs off the end.
    expect(rms(out, 200, out.length - 200)).toBeCloseTo(Math.SQRT1_2, 1);
  });

  it("removes a tone too high for the new rate instead of folding it back", () => {
    const out = resample(tone(12000, 48000, 1), 48000);
    expect(rms(out, 200, out.length - 200)).toBeLessThan(0.05);
  });

  it("keeps silence silent", () => {
    expect(rms(resample(new Float32Array(4800), 48000))).toBe(0);
  });
});

describe("cleanChunks", () => {
  const chunk = (start: number | null, end: number | null, text: string) => ({ timestamp: [start, end] as [number | null, number | null], text });

  it("keeps speech and drops sound labels", () => {
    const lines = cleanChunks([chunk(0, 1, " [Music]"), chunk(1, 2.5, " Hello there."), chunk(3, 4, "(wind blowing)")], 10);
    expect(lines).toEqual([{ startSec: 1, endSec: 2.5, text: "Hello there." }]);
  });

  it("drops lines with no words, which Whisper gives for clips with no talking", () => {
    expect(cleanChunks([chunk(0, 7, " ."), chunk(7, 8, "..."), chunk(8, 9, " Ça va? ")], 10)).toEqual([{ startSec: 8, endSec: 9, text: "Ça va?" }]);
  });

  it("strips labels inside a line and tidies spaces", () => {
    expect(cleanChunks([chunk(0, 1, "  Look [laughs]   at   this ")], 5)[0]?.text).toBe("Look at this");
  });

  it("removes control characters", () => {
    expect(cleanChunks([chunk(0, 1, "a\u0000b\u001bc")], 5)[0]?.text).toBe("a b c");
  });

  it("joins exact repeats", () => {
    const lines = cleanChunks([chunk(0, 1, "Teddy bear"), chunk(1, 2, "Teddy bear"), chunk(2, 3, "Teddy bear")], 5);
    expect(lines).toEqual([{ startSec: 0, endSec: 3, text: "Teddy bear" }]);
  });

  it("fills missing times and keeps times inside the clip", () => {
    const lines = cleanChunks([chunk(-2, 1, "one"), chunk(null, null, "two"), chunk(8, 99, "three")], 10);
    expect(lines.map((l) => [l.startSec, l.endSec])).toEqual([[0, 1], [1, 10], [8, 10]]);
  });

  it("never lets the end come before the start", () => {
    const [line] = cleanChunks([chunk(5, 2, "backwards")], 10);
    expect(line?.endSec).toBeGreaterThanOrEqual(line?.startSec ?? 0);
  });

  it("keeps lines in order when Whisper jumps back in time", () => {
    const lines = cleanChunks([chunk(1, 5, "Hello."), chunk(14, 18, "Found him."), chunk(8.44, 9, "Hello."), chunk(8.5, 10, "Where did he go?")], 24);
    expect(lines.map((l) => l.text)).toEqual(["Hello.", "Found him.", "Where did he go?"]);
    expect(lines.map((l) => l.startSec)).toEqual([1, 14, 18]);
    expect(lines[2]?.endSec).toBeGreaterThanOrEqual(18);
  });

  it("shortens very long lines", () => {
    const [line] = cleanChunks([chunk(0, 1, "a".repeat(1000))], 5);
    expect(line?.text).toHaveLength(300);
    expect(line?.text.endsWith("…")).toBe(true);
  });
});

describe("dropLikelyMadeUp", () => {
  const line = (text: string) => ({ startSec: 0, endSec: 5, text });

  it("drops Whisper's usual invention when it's all a clip has", () => {
    expect(dropLikelyMadeUp([line("Thank you.")])).toEqual([]);
    expect(dropLikelyMadeUp([line("Thanks for watching!")])).toEqual([]);
  });

  it("keeps it alongside other talking, and keeps any other single line", () => {
    const talk = [line("Look at the bread!"), line("Thank you.")];
    expect(dropLikelyMadeUp(talk)).toEqual(talk);
    expect(dropLikelyMadeUp([line("Thank you, Grandma!")])).toHaveLength(1);
  });
});
