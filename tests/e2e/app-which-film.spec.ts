// The film in the player is always the one the tools change, and the app says so when the story
// has moved on from the film.
import { expect, test } from "@playwright/test";
import { clips, newFilm, pickStory, standIn, switchOnAi } from "../ai-stand-in.ts";

test("another story picked, or a new film waiting: never one film shown and another changed", async ({ page }, info) => {
  test.setTimeout(3 * 60_000);
  await standIn(page, []);
  await switchOnAi(page);
  await newFilm(page, clips);
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await pickStory(page);
  const steps = page.getByRole("navigation", { name: "Steps" });
  const change = steps.getByRole("button", { name: /Change it/ });
  const story = steps.getByRole("button", { name: /Story/ });
  const which = page.getByTestId("which-film");
  const row = page.getByTestId("row").locator("button.shot");
  const length = page.locator(".player-side");

  // A new film is waiting, and they tap Change it: the player and the row both have the old film.
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByTestId("ai-film")).toBeVisible({ timeout: 120_000 });
  await expect(length).toContainText("/ 0:14"); // 3 s title + 3 s + 4 s + 4 s end card
  await change.click();
  await expect(which).toContainText("Your new film is waiting");
  await expect(row).toHaveCount(3);
  await expect(row.first()).not.toContainText("The Rainbow Hunt");
  await expect(length).not.toContainText("/ 0:14");
  await page.screenshot({ path: info.outputPath("waiting.png") });
  // It's still there on Story, and one tap uses it from here.
  await story.click();
  await expect(page.getByTestId("ai-film")).toBeVisible();
  await change.click();
  await which.getByRole("button", { name: "✅ Use the new film" }).click();
  await expect(which).toHaveCount(0);
  await expect(row.first()).toContainText("The Rainbow Hunt");
  await expect(length).toContainText("/ 0:14");

  // Another story picked, not made yet: Story and Change it both say the film tells the old one.
  await story.click();
  await page.getByRole("button", { name: "← Pick a different story" }).click();
  await page.getByRole("button", { name: /The Card Mystery/ }).click();
  await expect(which).toContainText("Your film still tells the story you had before");
  await change.click();
  await expect(which).toContainText("not your new one");
  await expect(page.getByLabel("Film name")).toHaveValue("The Card Mystery");
  await page.screenshot({ path: info.outputPath("old-story.png") });
  await which.getByRole("button", { name: "↩ Keep the story in my film" }).click();
  await expect(which).toHaveCount(0);
  await expect(page.getByLabel("Film name")).toHaveValue("The Rainbow Hunt");
  await expect(row.first()).toContainText("The Rainbow Hunt");
});
