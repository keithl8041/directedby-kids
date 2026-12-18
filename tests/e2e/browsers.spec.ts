// The same short journey in every browser engine (backlog B8): open, bring in a clip, watch it
// in the preview, and Make My Movie. What the browser can do decides what's expected, so the
// results stay honest as engines change: a browser that gains a feature takes the longer path.
// Run by the chromium, firefox and webkit projects in playwright.config.ts.
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4");

async function supportOf(page: Page): Promise<{ level: string; missing: string[] }> {
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.support ?? ""), { timeout: 15_000 }).not.toBe("");
  const [level = "", ...missing] = (await page.evaluate(() => document.documentElement.dataset.support ?? "")).split(" ");
  test.info().annotations.push({ type: "support", description: `${level}${missing.length ? `, missing: ${missing.join(", ")}` : ""}` });
  return { level, missing };
}

test("open, bring in a clip, watch it, and make the film, as far as this browser can", async ({ page, browserName }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const { level } = await supportOf(page);

  if (level === "none") {
    await expect(page.getByTestId("unsupported")).toBeVisible();
    await expect(page.getByText("Directed by Kids needs Chrome or Edge on a laptop for now.")).toBeVisible();
    expect(errors).toEqual([]);
    return;
  }

  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  // If this browser can't play the clip, it says so on the clip rather than offering to copy it.
  const copy = page.getByRole("button", { name: "Copy 1 clip" });
  const cantPlay = page.locator(".clip-card.problem");
  await expect(copy.or(cantPlay)).toBeVisible({ timeout: 60_000 });
  if (await cantPlay.isVisible()) {
    test.info().annotations.push({ type: "clip", description: (await cantPlay.innerText()).replace(/\s+/g, " ") });
    expect(errors).toEqual([]);
    return;
  }
  await copy.click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });

  // The preview plays: the clock moves.
  await page.getByRole("button", { name: "3. Change it" }).click();
  await page.getByRole("button", { name: "▶ Play" }).click();
  await expect.poll(async () => (await page.getByTestId("time").textContent())?.split(" / ")[0], { timeout: 15_000 }).not.toBe("0:00");
  await page.getByRole("button", { name: /Pause/ }).click();

  await page.getByRole("button", { name: "4. Premiere" }).click();
  if (level === "no-movie") {
    await expect(page.getByText(/This browser can't save films yet/)).toBeVisible();
    return;
  }
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 3 * 60_000 });
  const duration = await page.getByTestId("film").evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
    return v.duration;
  });
  expect(duration, `film length in ${browserName}`).toBeCloseTo(12, 0); // 8 s clip + 4 s credits
  expect(errors).toEqual([]);
});
