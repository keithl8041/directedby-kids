// What to offer, from what the browser can do (backlog B8).
import { describe, expect, it } from "vitest";
import { level, missing, type Support } from "../../src/app/support.ts";

const all: Support = {
  videoDecoder: true, videoDecode: true, videoEncoder: true, videoEncode: true, audioEncode: true, webgl2: true,
  offscreenCanvas: true, storage: true, syncFiles: true, isolated: true, cameraFolder: true,
};

describe("support level", () => {
  it("offers everything when everything is there", () => {
    expect(level(all)).toBe("full");
    expect(missing(all)).toEqual([]);
  });

  it("still offers everything without the camera folder, speed-ups or sound-making", () => {
    const s = { ...all, cameraFolder: false, isolated: false, audioEncode: false };
    expect(level(s)).toBe("full");
    expect(missing(s)).toEqual(["audioEncode", "isolated", "cameraFolder"]);
  });

  it.each(["videoEncoder", "videoEncode"] as const)("offers editing but not Make My Movie without %s", (f) => {
    expect(level({ ...all, [f]: false })).toBe("no-movie");
  });

  it("still makes films without file writing in workers (in memory, or into a chosen file)", () => {
    expect(level({ ...all, syncFiles: false })).toBe("full");
  });

  it.each(["videoDecoder", "videoDecode", "webgl2", "offscreenCanvas", "storage"] as const)("can't edit at all without %s", (f) => {
    expect(level({ ...all, [f]: false })).toBe("none");
    expect(level({ ...all, [f]: false, videoEncoder: false })).toBe("none");
  });
});
