import { describe, expect, it } from "vitest";
import type { ClipRecord } from "../../src/import/library.ts";
import { addClips, newProject, type Project } from "../../src/project/project.ts";
import { nearlyFull, unusedClips, usedSoundFiles } from "../../src/project/space.ts";

const record = (id: string, size = 1000): ClipRecord => ({
  id, storedName: `${id}.mp4`, fingerprint: id, originalName: `${id}.MP4`, originalPath: `DCIM/${id}.MP4`, size,
  durationSec: 5, width: 1280, height: 720, fps: 30, videoCodec: "avc1", audioCodec: null, recordedAt: null,
  oops: false, cutOff: false, importedAt: "2026-12-19T00:00:00.000Z",
});
const film = (...clipIds: string[]): Project =>
  addClips(newProject("Film"), clipIds.map((clipId) => ({ clipId, name: clipId, durationSec: 5, width: 1280, height: 720 })));

describe("unusedClips", () => {
  it("finds clips no film uses", () => {
    const clips = [record("a"), record("b"), record("c")];
    expect(unusedClips(clips, [film("a"), film("a", "c")]).map((c) => c.id)).toEqual(["b"]);
  });
  it("counts every clip as unused when there are no films", () => {
    expect(unusedClips([record("a")], [])).toHaveLength(1);
  });
  it("keeps a clip that's in a film's bin even if it isn't in the cut", () => {
    const p = film("a");
    const binOnly = { ...p, film: { ...p.film, shots: [] } };
    expect(unusedClips([record("a")], [binOnly])).toEqual([]);
  });
});

describe("usedSoundFiles", () => {
  it("finds recordings wherever a film points at them", () => {
    const p = film("a");
    const withSounds = { ...p, film: { ...p.film, sounds: [{ id: "s1", source: { kind: "file", storedName: "rec-1.webm" } }] } } as unknown as Project;
    expect([...usedSoundFiles([withSounds])]).toEqual(["rec-1.webm"]);
  });
});

describe("nearlyFull", () => {
  it("is full with under 10% left on a small allowance", () => {
    expect(nearlyFull({ used: 950, quota: 1000 })).toBe(true);
    expect(nearlyFull({ used: 800, quota: 1000 })).toBe(false);
  });
  it("is full with under 1 GB left on a big allowance", () => {
    expect(nearlyFull({ used: 99.5e9, quota: 100e9 })).toBe(true);
    expect(nearlyFull({ used: 90e9, quota: 100e9 })).toBe(false);
  });
  it("doesn't guess when the browser won't say", () => {
    expect(nearlyFull({ used: null, quota: null })).toBe(false);
  });
});
