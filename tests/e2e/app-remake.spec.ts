// After a film is made: changing it says the movie needs making again, on every step.
import { expect, test } from "@playwright/test";
import { clips, newFilm } from "../ai-stand-in.ts";

test("a changed film says the movie needs making again, on every step", async ({ page }, info) => {
  test.setTimeout(4 * 60_000);
  await page.goto("/");
  await newFilm(page, clips.slice(0, 1));
  const steps = page.getByRole("navigation", { name: "Steps" });
  await steps.getByRole("button", { name: /Premiere/ }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });

  // Going back without changing anything says nothing.
  await steps.getByRole("button", { name: /Change it/ }).click();
  await expect(page.getByRole("button", { name: "Next: the premiere →" })).toBeVisible();

  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await page.getByRole("button", { name: "＋ Add an opening title" }).click();
  await expect(page.getByText("Your changes aren't in your movie yet.")).toBeVisible();
  await expect(steps.getByRole("button", { name: /Premiere/ })).toContainText("Make it again");
  // Undo puts the film back as it was made.
  await page.getByRole("button", { name: "↶ Undo" }).click();
  await expect(page.getByRole("button", { name: "Next: the premiere →" })).toBeVisible();
  await page.getByRole("button", { name: "↷ Redo" }).click();

  await page.getByRole("button", { name: "Next: make it again →" }).click();
  await expect(page.getByTestId("remake")).toContainText("Your changes aren't in the movie yet.");
  await expect(page.getByText("🎉 Your film is ready!")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "💾 Save the old movie" })).toBeVisible();
  await page.screenshot({ path: info.outputPath("remake.png"), fullPage: true });

  // Changing the film while it's being made says so too.
  const again = page.getByTestId("made").getByRole("button", { name: "🎬 Make it again" });
  await expect(again).toHaveCount(1);
  await again.click();
  await expect(page.getByTestId("making")).toBeVisible();
  await page.getByRole("button", { name: "↶ Undo" }).click();
  await expect(page.getByText(/Your new changes won't be in it/)).toBeVisible();
  await page.getByRole("button", { name: "↷ Redo" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  await expect(steps.getByRole("button", { name: /Premiere/ })).not.toContainText("Make it again");
});
