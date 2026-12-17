import { describe, expect, it } from "vitest";
import { WINDOW, floorDb, isHeard, loudnessNotes, spanDb, windowsDb } from "../../src/speech/loudness.ts";

const RATE = 16000;
/** Background hiss, with louder tone bursts at the given times. */
function clip(seconds: number, bursts: { at: number; len: number; amp: number }[], hiss = 0.003): Float32Array {
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const out = Float32Array.from({ length: seconds * RATE }, () => rand() * hiss);
  for (const b of bursts) {
    for (let i = Math.round(b.at * RATE); i < Math.round((b.at + b.len) * RATE) && i < out.length; i++) {
      out[i] = (out[i] ?? 0) + b.amp * Math.sin((2 * Math.PI * 220 * i) / RATE);
    }
  }
  return out;
}

describe("loudness", () => {
  it("measures each quarter second", () => {
    const db = windowsDb(clip(2, []), RATE);
    expect(db).toHaveLength(2 / WINDOW);
    expect(Math.max(...db)).toBeLessThan(-45);
    expect(windowsDb(new Float32Array(RATE), RATE).every((d) => d === -100)).toBe(true);
  });

  it("keeps lines that stand out from the background, and drops ones that don't", () => {
    const db = windowsDb(clip(8, [{ at: 2, len: 2, amp: 0.2 }]), RATE);
    expect(isHeard(db, 2, 4)).toBe(true); // someone talking
    expect(isHeard(db, 5, 7)).toBe(false); // Whisper's made-up "Thank you." over hiss
    expect(spanDb(db, 2, 4)).toBeGreaterThan(floorDb(db) + 20);
  });

  it("drops every line on a clip with no talking, however loud the hiss", () => {
    const db = windowsDb(clip(6, [], 0.05), RATE);
    expect(isHeard(db, 0, 6)).toBe(false);
    expect(isHeard(db, 1, 2)).toBe(false);
  });

  it("notes loud moments and quiet stretches for the AI", () => {
    const db = windowsDb(clip(10, [{ at: 1, len: 1, amp: 0.05 }, { at: 6, len: 0.5, amp: 0.6 }]), RATE);
    const notes = loudnessNotes(db);
    expect(notes.loudAt).toEqual([6]);
    expect(notes.quiet.some((q) => q.startSec <= 2.5 && q.endSec >= 5.5)).toBe(true);
  });

  it("calls a silent clip quiet all the way through", () => {
    const notes = loudnessNotes(windowsDb(new Float32Array(3 * RATE), RATE));
    expect(notes.loudAt).toEqual([]);
    expect(notes.quiet).toEqual([{ startSec: 0, endSec: 3 }]);
  });
});
