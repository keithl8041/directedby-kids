// Low-power mode (backlog B9): a laptop with little memory makes 720p films and a smaller
// preview; a grown-up can choose full size; a slow Make My Movie is remembered.
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4");

const pretend = (page: Page, memoryGb: number, cores: number) =>
  page.addInitScript(([m, c]) => {
    Object.defineProperty(navigator, "deviceMemory", { value: m, configurable: true });
    Object.defineProperty(navigator, "hardwareConcurrency", { value: c, configurable: true });
  }, [memoryGb, cores] as const);

async function makeFilm(page: Page): Promise<{ width: number; height: number; preview: number }> {
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "3. Change it" }).click();
  const preview = await page.getByTestId("screen").evaluate((c: HTMLCanvasElement) => c.width);
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  const size = await page.getByTestId("film").evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
    return { width: v.videoWidth, height: v.videoHeight };
  });
  return { ...size, preview };
}

test("a laptop with little memory makes 720p films and a smaller preview, and says why", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await pretend(page, 2, 8);
  await page.goto("/");
  await expect(page.getByTestId("film-size")).toContainText("Making smaller films on this laptop to keep things smooth. This laptop has little memory");
  const made = await makeFilm(page);
  expect(made).toEqual({ width: 1280, height: 720, preview: 640 });
});

test("a grown-up can choose full size on the same laptop", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await pretend(page, 2, 8);
  await page.goto("/");
  await page.getByRole("button", { name: "Full size (1080p)" }).click();
  await expect(page.getByTestId("film-size")).toContainText("Making full-size films.");
  // Kept in the browser: wait for it to be written before loading again.
  await expect.poll(() => page.evaluate(() => new Promise((resolve) => {
    const open = indexedDB.open("directedby-kids");
    open.onsuccess = () => {
      const get = open.result.transaction("settings").objectStore("settings").get("powerChoice");
      get.onsuccess = () => resolve(get.result);
    };
  }))).toBe("full");
  await page.reload();
  await expect(page.getByRole("button", { name: "Full size (1080p)" })).toHaveAttribute("aria-pressed", "true");
  const made = await makeFilm(page);
  expect(made).toEqual({ width: 1920, height: 1080, preview: 960 });
});

test("a powerful laptop makes full-size films", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await pretend(page, 16, 12);
  await page.goto("/");
  await expect(page.getByTestId("film-size")).toContainText("Making full-size films.");
  expect(await makeFilm(page)).toEqual({ width: 1920, height: 1080, preview: 960 });
});

test("when Make My Movie is slower than the film, smaller films are used next time", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  await pretend(page, 16, 12);
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "4. Premiere" }).click();
  // A very slow laptop: the processor at a twentieth of its speed.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 20 });
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect.poll(() => page.evaluate(() => new Promise((resolve) => {
    const open = indexedDB.open("directedby-kids");
    open.onsuccess = () => {
      const get = open.result.transaction("settings").objectStore("settings").get("slowExport");
      get.onsuccess = () => resolve(get.result === true);
    };
  })), { timeout: 3 * 60_000, intervals: [2000] }).toBe(true);
  await page.getByRole("button", { name: "Stop" }).click();
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await page.getByRole("button", { name: "← My films" }).click();
  await page.reload();
  await expect(page.getByTestId("film-size")).toContainText("Making a film was slow on this laptop last time.");
});
