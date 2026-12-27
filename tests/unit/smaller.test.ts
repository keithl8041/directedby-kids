import { describe, expect, it } from "vitest";
import { EMAIL_LIMIT, SEND_LIMIT, copyPlan } from "../../src/render/smaller.ts";

const bytes = (sec: number, p: { video: number; audio: number }) => ((p.video + p.audio) * sec) / 8;

describe("a small copy for sending", () => {
  it("is 720p, whichever way up the film is", () => {
    expect(copyPlan(60, 1920, 1080, SEND_LIMIT)).toMatchObject({ width: 1280, height: 720 });
    expect(copyPlan(60, 1080, 1920, SEND_LIMIT)).toMatchObject({ width: 720, height: 1280 });
  });

  it("never makes a small film bigger", () => {
    expect(copyPlan(60, 640, 480, SEND_LIMIT)).toMatchObject({ width: 640, height: 480 });
  });

  it("aims under the limit, for every length up to the longest film", () => {
    for (const sec of [5, 60, 180, 300]) {
      const plan = copyPlan(sec, 1920, 1080, SEND_LIMIT);
      expect(plan && bytes(sec, plan)).toBeLessThan(SEND_LIMIT * 0.91);
    }
  });

  it("says no when the film is too long to look good in an email", () => {
    expect(copyPlan(120, 1920, 1080, EMAIL_LIMIT)).not.toBeNull();
    expect(copyPlan(300, 1920, 1080, EMAIL_LIMIT)).toBeNull();
  });
});
