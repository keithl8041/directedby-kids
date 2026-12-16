// Runs the real inspection on the fake CS-8 card. Decoding isn't checked here
// (Node has no WebCodecs); the browser tests cover that.
import { openAsBlob, statSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { fingerprint } from "../../src/import/fingerprint.ts";
import { inspect, type Inspection } from "../../src/import/inspect.ts";
import { readMp4CreationTime } from "../../src/import/mp4date.ts";
import { fakeCard } from "../fake-card.ts";

async function load(rel: string): Promise<File> {
  const full = join(fakeCard, rel);
  return new File([await openAsBlob(full)], rel.split("/").pop() ?? rel, { lastModified: statSync(full).mtimeMs });
}

const main = (n: number) => `DCIM/100MEDIA/MOV_${String(n).padStart(4, "0")}.MP4`;
const results = new Map<string, Inspection>();

beforeAll(async () => {
  for (const rel of [...Array.from({ length: 14 }, (_, i) => main(i + 1)), "DCIM/101MEDIA/MOV_0001.MP4"]) {
    results.set(rel, await inspect(await load(rel), { checkDecode: false }));
  }
});

const get = (rel: string) => {
  const r = results.get(rel);
  if (!r) throw new Error(`not inspected: ${rel}`);
  return r;
};

describe("fake CS-8 card", () => {
  it("opens 12 clips in the main folder and 1 in the second", () => {
    const opened = [...results].filter(([, r]) => r.probe.ok).map(([p]) => p);
    expect(opened.filter((p) => p.startsWith("DCIM/100MEDIA"))).toHaveLength(12);
    expect(opened.filter((p) => p.startsWith("DCIM/101MEDIA"))).toHaveLength(1);
  });

  it("reports MOV_0012 as unreadable and MOV_0013 as empty", () => {
    expect(get(main(12)).probe).toMatchObject({ ok: false, problem: "unreadable" });
    expect(get(main(13)).probe).toMatchObject({ ok: false, problem: "empty" });
  });

  it("spots MOV_0003 and MOV_0011 as the same footage, and nothing else", () => {
    expect(get(main(3)).fingerprint).toBe(get(main(11)).fingerprint);
    const prints = [...results.values()].map((r) => r.fingerprint).filter(Boolean);
    expect(new Set(prints).size).toBe(prints.length - 1);
  });

  it("keeps both clips called MOV_0001", () => {
    expect(get(main(1)).fingerprint).not.toBe(get("DCIM/101MEDIA/MOV_0001.MP4").fingerprint);
  });

  it("measures the half-second clip, the 18 fps clip and the cut-off clip", () => {
    const oops = get(main(9)).probe;
    expect(oops.ok && oops.durationSec).toBeCloseTo(0.4, 1);
    const analog = get(main(7)).probe;
    expect(analog.ok && analog.fps).toBe(18);
    const cut = get(main(14)).probe;
    expect(cut.ok && cut.cutOff).toBe(true);
    expect(cut.ok && cut.durationSec).toBeLessThan(6);
  });

  it("reads shapes", () => {
    const sizes = [1, 2, 3, 4, 8].map((n) => {
      const p = get(main(n)).probe;
      return p.ok ? `${p.width}x${p.height}` : "";
    });
    expect(sizes).toEqual(["1920x1080", "1080x1920", "1440x1080", "1080x1080", "2880x2144"]);
  });

  it("reads the date inside each file", async () => {
    expect(get(main(1)).headerDate).toBe("2026-11-21T10:01:00.000Z");
    expect(get(main(10)).headerDate).toBe("2000-01-01T00:00:00.000Z");
    expect(get("DCIM/101MEDIA/MOV_0001.MP4").headerDate).toBe("2026-11-22T09:00:00.000Z");
    expect(await readMp4CreationTime(new Blob([new Uint8Array(100)]))).toBeNull();
  });
});

describe("fingerprint", () => {
  it("depends on size and content, not name", async () => {
    const a = new Blob([new Uint8Array(3_000_000).fill(1)]);
    const b = new Blob([new Uint8Array(3_000_000).fill(1)]);
    const c = new Blob([new Uint8Array(3_000_001).fill(1)]);
    expect(await fingerprint(a)).toBe(await fingerprint(b));
    expect(await fingerprint(a)).not.toBe(await fingerprint(c));
  });
});
