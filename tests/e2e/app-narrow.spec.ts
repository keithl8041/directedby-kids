// Making the window very narrow for a moment (or turning a tablet) mustn't lose the film that's
// just been made, or Undo.
import { expect, test } from "@playwright/test";
import { clips, newFilm } from "../ai-stand-in.ts";

test("a narrow window hides the editor, and it comes back just as it was", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.goto("/");
  await newFilm(page, clips.slice(0, 1));
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await page.getByRole("button", { name: "Square" }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  // Narrow while it's being made: it carries on.
  await page.setViewportSize({ width: 500, height: 700 });
  await expect(page.getByText("Directed by Kids works best on a laptop.")).toBeVisible();
  await expect(page.getByRole("button", { name: "↶ Undo" })).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  await page.setViewportSize({ width: 500, height: 700 });
  await expect(page.getByTestId("film")).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.getByTestId("film")).toBeVisible();
  await expect(page.getByRole("button", { name: "↶ Undo" })).toBeEnabled();
});
