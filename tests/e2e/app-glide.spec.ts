// Clips glide into the film (backlog B14): adding the first clip doesn't move the screen about.
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4");

test("the first clip added takes the empty place, without moving the screen", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  // Film 1 copies the clip; Film 2 adds it from the clips copied before.
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "← My films" }).click();
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();

  const inFilm = page.getByRole("region", { name: "Clips in this film" });
  await expect(inFilm).toContainText("Your clips go here");
  // Measured on the page, not the window: the page may scroll to show where the clip lands.
  const box = () => inFilm.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { y: r.top + scrollY, height: r.height };
  });
  const before = await box();
  await page.getByRole("region", { name: "Clips you copied before" }).getByRole("button", { name: "＋ Add to this film" }).click();
  await expect(page.getByTestId("bin")).toContainText("MOV_0001");
  const after = await box();
  expect(Math.abs(after.y - before.y)).toBeLessThan(2);
  expect(Math.abs(after.height - before.height)).toBeLessThan(4);
  // The flying copy is gone once it lands.
  await expect.poll(() => page.locator("body > [aria-hidden='true']").count()).toBe(0);
});
