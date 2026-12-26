import { describe, expect, it } from "vitest";
import { bytesNeeded, fitsInMemory, hasRoom, isQuotaError, videoBitrate } from "../../src/render/space.ts";

describe("room for an export", () => {
  it("allows for the film twice over", () => {
    // 5 minutes at 1080p measured 207 MB in phase 0.
    expect(bytesNeeded(300, 1920, 1080)).toBeGreaterThan(2 * 207_000_000);
  });

  it("needs less for a smaller picture", () => {
    expect(bytesNeeded(60, 1080, 1080)).toBeLessThan(bytesNeeded(60, 1920, 1080));
  });

  it("compares with what the browser says is free", () => {
    expect(hasRoom(100, { quota: 1000, usage: 800 })).toBe(true);
    expect(hasRoom(300, { quota: 1000, usage: 800 })).toBe(false);
  });

  it("carries on when the browser won't say", () => {
    expect(hasRoom(1e12, {})).toBe(true);
  });

  it("spots the browser's storage error", () => {
    expect(isQuotaError(new DOMException("full", "QuotaExceededError"))).toBe(true);
    expect(isQuotaError(new Error("other"))).toBe(false);
  });
});

describe("the film's bitrate", () => {
  it("keeps a minute at 1080p to about 60 MB, inside the room we ask for", () => {
    expect((videoBitrate(1920, 1080) * 60) / 8).toBe(60_000_000);
    expect(videoBitrate(1080, 1920)).toBe(videoBitrate(1920, 1080));
    expect(videoBitrate(1280, 720)).toBeLessThan(videoBitrate(1920, 1080));
    expect((videoBitrate(1920, 1080) * 60) / 8).toBeLessThan(bytesNeeded(60, 1920, 1080));
  });
});

describe("fitsInMemory", () => {
  it("lets a short film be made in memory, and not a long one", () => {
    expect(fitsInMemory(60, 1920, 1080)).toBe(true); // about 120 MB
    expect(fitsInMemory(5 * 60, 1920, 1080)).toBe(false); // about 600 MB, over the 500 MB cap
  });

  it("allows less on a laptop with little memory", () => {
    expect(fitsInMemory(90, 1920, 1080, 8)).toBe(true);
    expect(fitsInMemory(90, 1920, 1080, 1)).toBe(false); // 180 MB is more than 125 MB
    expect(fitsInMemory(90, 960, 540, 1)).toBe(true); // a quarter of the pixels
  });
});
