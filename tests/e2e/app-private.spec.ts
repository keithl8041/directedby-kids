// Real phone clips (backlog B7), from private-clips/phones/ or private-clips/ (git-ignored:
// never commit footage of children). Skipped when there are none, so it never runs in CI.
// Checks every clip imports and the film has the right length; saves pictures to
// screens/private/ (git-ignored) to check by eye that they're the right way up.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { repoRoot } from "../fake-card.ts";

const folder = [join(repoRoot, "private-clips", "phones"), join(repoRoot, "private-clips")].find((d) => existsSync(d) && readdirSync(d).some((f) => /\.(mp4|mov)$/i.test(f)));
const files = folder ? readdirSync(folder).filter((f) => /\.(mp4|mov)$/i.test(f)).sort().map((f) => join(folder, f)) : [];

test("real phone clips import, preview and make a film of the right length", { tag: "@full" }, async ({ page }) => {
  test.skip(!files.length, "no clips in private-clips/");
  test.setTimeout(10 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const out = join(repoRoot, "screens", "private");
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles(files);
  const copy = page.getByRole("button", { name: /^Copy \d+ clips?$/ });
  await expect(copy).toBeVisible({ timeout: 120_000 });
  const problems = await page.locator(".clip-card.problem").allTextContents();
  test.info().annotations.push({ type: "problems", description: problems.join(" | ") || "none" });
  await copy.click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 5 * 60_000 });
  await page.screenshot({ path: join(out, "clips.png"), fullPage: true });

  await page.getByRole("button", { name: "3. Change it" }).click();
  const parts = page.getByTestId("row").locator("button.shot");
  const n = await parts.count();
  for (let i = 0; i < n; i++) {
    await parts.nth(i).click();
    await page.waitForTimeout(800);
    await page.getByTestId("screen").screenshot({ path: join(out, `preview-${i + 1}.png`) });
  }

  await page.getByRole("button", { name: "4. Premiere" }).click();
  const said = await page.getByText(/Your film is \d+:\d\d long\./).textContent();
  const [, m, s] = /(\d+):(\d\d)/.exec(said ?? "") ?? [];
  const expected = Number(m) * 60 + Number(s);
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 8 * 60_000 });
  const film = page.getByTestId("film");
  const duration = await film.evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
    return v.duration;
  });
  expect(Math.abs(duration - expected)).toBeLessThan(1);
  for (const at of [0.1, 0.35, 0.6, 0.85]) {
    await film.evaluate(async (v: HTMLVideoElement, f) => {
      v.pause();
      v.currentTime = v.duration * f;
      await new Promise((r) => v.addEventListener("seeked", r, { once: true }));
    }, at);
    await film.screenshot({ path: join(out, `film-${Math.round(at * 100)}.png`) });
  }
  test.info().annotations.push({ type: "film", description: `${files.length} clips, film ${duration.toFixed(1)} s, expected ${expected} s` });
  expect(errors).toEqual([]);
});
