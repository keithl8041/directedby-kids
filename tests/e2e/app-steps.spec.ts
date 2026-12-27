// The way to the next step is always on screen (backlog B15): Back on the left, Next on the
// right, in a bar that stays put. The steps read left to right as a path, with ticks.
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4");

/** Whether an element is fully inside the window, without scrolling. */
const onScreen = (page: Page, name: string) => page.getByRole("button", { name }).evaluate((el) => {
  const r = el.getBoundingClientRect();
  return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
});

for (const [w, h] of [[1366, 768], [700, 800]] as const) {
  test(`Next is always on screen and goes on, step by step (${w}×${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/");
    await page.getByRole("button", { name: /Make a new film/ }).click();
    await page.getByRole("button", { name: /Use my clips/ }).click();
    const next = page.getByRole("navigation", { name: "Back and next" });
    // No clips yet: Next waits.
    await expect(next.getByRole("button", { name: "Next: tell your story →" })).toBeDisabled();
    await page.getByTestId("files").setInputFiles([clip]);
    await page.getByRole("button", { name: "Copy 1 clip" }).click();
    await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
    await expect(next.getByRole("button", { name: "Next: tell your story →" })).toBeEnabled();
    // (After its one wobble.)
    await expect.poll(() => onScreen(page, "Next: tell your story →")).toBe(true);

    await next.getByRole("button", { name: "Next: tell your story →" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("2. Story");
    await expect(page.getByRole("button", { name: /1\. Clips/ })).toHaveAccessibleName(/done/);
    await next.getByRole("button", { name: "Next: change it →" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("3. Change it");
    await expect.poll(() => onScreen(page, "Next: the premiere →")).toBe(true);
    await next.getByRole("button", { name: "Next: the premiere →" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("4. Premiere");
    await expect(next.getByRole("button", { name: /^Next/ })).toHaveCount(0);
    await next.getByRole("button", { name: "← Back to changing it" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("3. Change it");
  });
}
