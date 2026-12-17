import { describe, expect, it } from "vitest";
import { bytesNeeded, hasRoom, isQuotaError } from "../../src/render/space.ts";

describe("room for an export", () => {
  it("allows for the film twice over, because Chrome writes a copy first", () => {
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
