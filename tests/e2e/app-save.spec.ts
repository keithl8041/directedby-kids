// When the browser's own storage can't take the film (backlog B10): a short film is made in
// memory, a long one goes into a file the grown-up picks, and only with neither is there a
// "no room" message. Storage is made to look full by faking navigator.storage.estimate.
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4");

type Fakes = { full?: boolean; memoryGb?: number; picker?: boolean | "none" };

async function setUp(page: Page, fakes: Fakes) {
  await page.addInitScript((f: Fakes) => {
    if (f.full) {
      const real = navigator.storage.estimate.bind(navigator.storage);
      // Full once the editor is open (the film's clips are copied first, for real).
      (window as unknown as { fillStorage: () => void }).fillStorage = () => {
        navigator.storage.estimate = async () => ({ ...(await real()), quota: 10_000_000, usage: 9_999_000 });
      };
    }
    if (f.memoryGb !== undefined) Object.defineProperty(navigator, "deviceMemory", { value: f.memoryGb, configurable: true });
    if (f.picker === "none") Object.defineProperty(window, "showSaveFilePicker", { value: undefined, configurable: true });
    if (f.picker === true) {
      // The grown-up picks "Film 1.mp4". A real file handle, from the browser's own storage here.
      (window as unknown as { showSaveFilePicker: unknown }).showSaveFilePicker = async (o: { suggestedName: string }) => {
        const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("picked", { create: true });
        return dir.getFileHandle(o.suggestedName, { create: true });
      };
    }
    if (f.picker === "none") delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  }, fakes);
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  if (fakes.full) await page.evaluate(() => (window as unknown as { fillStorage: () => void }).fillStorage());
  await page.getByRole("button", { name: "4. Premiere" }).click();
}

const filmLength = (page: Page) => page.getByTestId("film").evaluate(async (v: HTMLVideoElement) => {
  if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
  return v.duration;
});

test("storage full: a short film is made in memory instead, and can be saved", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await setUp(page, { full: true });
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  expect(await filmLength(page)).toBeCloseTo(12, 0);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "💾 Save my movie" }).click()]);
  expect(download.suggestedFilename()).toBe("Film 1.mp4");
  // Nothing was written to the browser's storage for it.
  const kept = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle("exports").catch(() => null);
    let n = 0;
    if (dir) for await (const _ of (dir as unknown as { keys: () => AsyncIterable<string> }).keys()) n++;
    return n;
  });
  expect(kept).toBe(0);
});

test("storage full and too long for memory: the grown-up picks where to save it", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await setUp(page, { full: true, memoryGb: 0.000_1, picker: true });
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText(/Choose a place on the laptop to save it instead/)).toBeVisible();
  await page.getByRole("button", { name: "💾 Choose where to save your film" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  await expect(page.getByText("Your film is saved as “Film 1.mp4”, where you chose.")).toBeVisible();
  expect(await filmLength(page)).toBeCloseTo(12, 0);
  const size = await page.evaluate(async () => {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("picked");
    return (await (await dir.getFileHandle("Film 1.mp4")).getFile()).size;
  });
  expect(size).toBeGreaterThan(100_000);
});

test("storage full, too long for memory, and no way to pick a file: says so plainly", async ({ page }) => {
  await setUp(page, { full: true, memoryGb: 0.000_1, picker: "none" });
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("There isn't enough room on this laptop to save your movie.", { exact: false })).toBeVisible();
});
