// Low-power mode (backlog B9): when to make smaller films, and how small.
import { describe, expect, it } from "vitest";
import { filmSize } from "../../src/film/film.ts";
import { decide, looksLowPower } from "../../src/power.ts";

describe("low-power mode", () => {
  it("is on for little memory, few processors, or a slow film last time", () => {
    expect(looksLowPower({ deviceMemoryGb: 4, cores: 8 })).toBe(true);
    expect(looksLowPower({ deviceMemoryGb: 8, cores: 4 })).toBe(true);
    expect(looksLowPower({ deviceMemoryGb: 8, cores: 8, slowBefore: true })).toBe(true);
    expect(looksLowPower({ deviceMemoryGb: 8, cores: 8 })).toBe(false);
  });

  it("doesn't count numbers the browser won't give", () => {
    expect(looksLowPower({})).toBe(false);
    expect(looksLowPower({ cores: 12 })).toBe(false);
  });

  it("follows the grown-up's choice over the laptop's numbers", () => {
    expect(decide("full", { deviceMemoryGb: 2, cores: 2 })).toBe(false);
    expect(decide("low", { deviceMemoryGb: 32, cores: 16 })).toBe(true);
    expect(decide("auto", { deviceMemoryGb: 2 })).toBe(true);
  });
});

describe("film size", () => {
  it("is 1080p, or 720p when small, in the same shape", () => {
    expect(filmSize("16:9")).toEqual({ width: 1920, height: 1080 });
    expect(filmSize("16:9", true)).toEqual({ width: 1280, height: 720 });
    expect(filmSize("9:16", true)).toEqual({ width: 720, height: 1280 });
    expect(filmSize("4:3", true)).toEqual({ width: 960, height: 720 });
    expect(filmSize("1:1", true)).toEqual({ width: 720, height: 720 });
  });
});
