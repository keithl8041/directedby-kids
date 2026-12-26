// Keith (2026-12-19): the preview's sound went silent after the first run through. This listens
// to what the preview sends to the speakers, on each play: the AI's film playing by itself, playing
// it again, and on Change it after Use this film.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { repoRoot } from "../fake-card.ts";
import { clips, newFilm, pickStory, standIn, switchOnAi } from "../ai-stand-in.ts";

/** Taps every audio context's speakers, so a test can read how loud the preview is. */
async function listen(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { peaks: number[]; contexts: AudioContext[] };
    w.peaks = [];
    w.contexts = [];
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...a: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      const dest = args[0];
      if (dest instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        const ctx = this.context;
        if (!w.contexts.includes(ctx)) w.contexts.push(ctx);
        const tap = new AnalyserNode(ctx, { fftSize: 2048 });
        connect.call(this, tap);
        const data = new Float32Array(tap.fftSize);
        const look = () => {
          if (ctx.state === "closed") return;
          tap.getFloatTimeDomainData(data);
          let peak = 0;
          for (const v of data) peak = Math.max(peak, Math.abs(v));
          w.peaks.push(peak);
          setTimeout(look, 50);
        };
        look();
      }
      return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;
  });
}

/** The loudest the speakers got over the next `ms`. */
async function loudest(page: Page, ms: number) {
  await page.evaluate(() => ((window as unknown as { peaks: number[] }).peaks.length = 0));
  await page.waitForTimeout(ms);
  return page.evaluate(() => {
    const w = window as unknown as { peaks: number[]; contexts: AudioContext[] };
    return { peak: Math.max(0, ...w.peaks), states: w.contexts.map((c) => c.state) };
  });
}

test("the preview's sound plays every time, not just the first", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await listen(page);
  await standIn(page, []);
  await switchOnAi(page);
  // PRIVATE_CLIPS=1 uses the first three phone clips in private-clips/ (never in the repo).
  const dir = join(repoRoot, "private-clips");
  const files = process.env.PRIVATE_CLIPS ? readdirSync(dir).filter((f) => /\.(mp4|mov)$/i.test(f)).slice(0, 3).map((f) => join(dir, f)) : clips;
  await newFilm(page, files);
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await pickStory(page);
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByTestId("ai-film")).toBeVisible({ timeout: 120_000 });

  const results: Record<string, unknown> = {};
  results["first, by itself"] = await loudest(page, 4000);
  // Let it play to the end, then play it again.
  await expect(page.getByRole("button", { name: "▶ Play" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "▶ Play" }).click();
  results["again, on Story"] = await loudest(page, 4000);
  await page.getByRole("button", { name: "❚❚ Pause" }).click();
  await page.getByRole("button", { name: "✅ Use this film" }).click();
  await page.getByRole("button", { name: "▶ Play" }).click();
  results["on Change it"] = await loudest(page, 4000);
  await page.getByRole("button", { name: "❚❚ Pause" }).click();
  await page.getByRole("button", { name: "▶ Play" }).click();
  results["again, on Change it"] = await loudest(page, 4000);
  console.log(JSON.stringify(results, null, 1));
  for (const r of Object.values(results)) expect((r as { peak: number }).peak).toBeGreaterThan(0.01);
});
