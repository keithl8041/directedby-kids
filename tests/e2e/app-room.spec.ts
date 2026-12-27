// Room on this computer (backlog B12): deleting a film deletes the clips only it used,
// and Make room deletes clips no film uses.
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const media = join(fakeCard, "DCIM", "100MEDIA");
const [one, two] = ["MOV_0001.MP4", "MOV_0002.MP4"].map((f) => join(media, f)) as [string, string];

async function newFilm(page: Page, files: string[]) {
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles(files);
  await page.getByRole("button", { name: `Copy ${files.length} ${files.length === 1 ? "clip" : "clips"}` }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "← My films" }).click();
}

/** The clip files kept in the browser's private storage. */
const storedClips = (page: Page) => page.evaluate(async () => {
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("clips", { create: true });
  let n = 0;
  for await (const _ of (dir as unknown as { keys: () => AsyncIterable<string> }).keys()) n++;
  return n;
});

test("deleting a film deletes the clips only it used; Make room deletes clips no film uses", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.goto("/");
  await newFilm(page, [one, two]);
  expect(await storedClips(page)).toBe(2);
  // Film 2 uses clip two, from the clips copied before.
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  const before = page.getByRole("region", { name: "Clips you copied before" });
  await before.getByRole("listitem").filter({ hasText: "MOV_0002" }).getByRole("button", { name: "＋ Add to this film" }).click();
  await expect(page.getByRole("region", { name: "Clips in this film" })).toContainText("MOV_0002");
  await page.getByRole("button", { name: "← My films" }).click();
  expect(await storedClips(page)).toBe(2);

  // Delete Film 1: clip one goes, clip two stays for Film 2.
  const film1 = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Film 1" }) });
  await film1.getByRole("button", { name: /Delete/ }).click();
  await page.getByRole("button", { name: "Delete the film" }).click();
  await expect(page.getByRole("heading", { name: "Film 1" })).toHaveCount(0);
  await expect.poll(() => storedClips(page)).toBe(1);

  // A film deleted the old way (before B12) left its clips behind: Make room finds them.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open("directedby-kids");
    open.onsuccess = () => {
      const tx = open.result.transaction("projects", "readwrite");
      tx.objectStore("projects").clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    };
  }));
  await page.reload();
  const panel = page.getByTestId("room");
  await expect(panel).toContainText("1 clip isn't in any film");
  await panel.getByRole("button", { name: "🧹 Make room" }).click();
  await expect(panel).toContainText("Deleted 1 clip.");
  await expect(panel).not.toContainText("isn't in any film");
  expect(await storedClips(page)).toBe(0);
});

test("says when there isn't room before copying, and My films says it's nearly full", async ({ page }) => {
  // Only 1 MB free, of 10 GB: too little for any clip.
  await page.addInitScript(() => {
    navigator.storage.estimate = async () => ({ quota: 10_000_000_000, usage: 9_999_000_000 });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([one]);
  await expect(page.getByTestId("import")).toContainText("There isn't room for all of these");
  await expect(page.getByRole("button", { name: "Copy 1 clip" })).toBeDisabled();

  await page.getByRole("button", { name: "← My films" }).click();
  const panel = page.getByTestId("room");
  await expect(panel).toContainText("That's nearly full.");
  await expect(panel.getByRole("button", { name: "🧹 Make room" })).toBeVisible();
});

test("with storage full, Make a new film says so instead of doing nothing", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Make a new film/ })).toBeVisible();
  // From now on, the browser's storage refuses anything new, as it does when full.
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await expect(page.getByTestId("films-problem")).toContainText("This computer is out of room for films. A grown-up can make room on the My films page.");
  await expect(page.getByRole("button", { name: /Make a new film/ })).toBeVisible();
});
