// A tour of every screen, photographed, for checking how the app looks and reads. Only with TOUR=1.
// Pictures go to test-results/tour/, at laptop size and iPad size. Change it is shown as it is on
// screen, since its player and Back and Next bar stay put while the page scrolls.
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { clips, newFilm, standIn, switchOnAi } from "../ai-stand-in.ts";

const SIZES = [
  { name: "laptop", width: 1366, height: 768 },
  { name: "ipad", width: 820, height: 1180 },
];

for (const size of SIZES) {
  test(`tour of every screen: ${size.name}`, async ({ page }, info) => {
    test.skip(!process.env.TOUR, "set TOUR=1 to run");
    test.setTimeout(5 * 60_000);
    await page.setViewportSize({ width: size.width, height: size.height });
    let n = 0;
    const shot = async (name: string) => {
      n += 1;
      await page.waitForTimeout(400);
      await page.screenshot({ path: join(info.outputDir, "..", "tour", `${size.name}-${String(n).padStart(2, "0")}-${name}.png`), fullPage: !name.startsWith("change") });
    };

    await page.goto("/");
    await shot("films-empty");
    await standIn(page, []);
    await switchOnAi(page);
    await newFilm(page, clips);
    await shot("story-start");
    await page.getByRole("button", { name: "← Back to the clips" }).click();
    await shot("clips-copied");
    await page.getByRole("button", { name: "Next: tell your story →" }).click();
    await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
    await shot("story-kinds");
    await page.getByRole("button", { name: /Mystery/ }).click();
    await shot("story-question-1");
    await page.locator(".answer-chips button").first().click();
    await page.waitForTimeout(600);
    await shot("story-question-2");
    for (let i = 0; i < 6; i++) {
      const skip = page.getByRole("button", { name: "Skip →" });
      if (!(await skip.isVisible().catch(() => false))) break;
      await page.locator(".answer-chips button").first().click();
      await page.waitForTimeout(600);
    }
    await shot("story-done");
    await page.getByRole("button", { name: "✨ Make my film" }).click();
    await expect(page.getByText("🎬 Here's your film!")).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: /Pause/ }).click().catch(() => undefined);
    await shot("story-ai-film");
    await page.getByRole("button", { name: "✅ Use this film" }).click();
    await shot("change-start");
    await page.getByTestId("row").getByRole("button").nth(1).click();
    await shot("change-part-trim");
    for (const tab of ["🐢 Speed", "🔈 Sound", "🔤 Words", "🎨 Its look", "↔ Move or copy"]) {
      await page.getByRole("tab", { name: tab }).click();
      await shot(`change-part-${tab.split(" ").slice(1).join("-").toLowerCase()}`);
    }
    await page.getByRole("button", { name: "✕ Done" }).click();
    for (const tab of ["🎨 Look", "🔤 Words", "🎵 Sounds"]) {
      await page.getByRole("tab", { name: tab }).click();
      await shot(`change-whole-${tab.split(" ")[1]!.toLowerCase()}`);
    }
    await page.getByRole("button", { name: /4\. Premiere/ }).click();
    await shot("premiere");
    await page.getByRole("button", { name: "← My films" }).click();
    await shot("films-one");
  });
}

