// Crew roles on the end card, and the premiere show (backlog B6).
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { repoRoot, fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4");

async function filmWithCrew(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "3. Change it" }).click();
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await page.locator("#names").fill("Ada");
  await page.getByText("The film crew (if you like)").click();
  await page.getByLabel("🎥 Camera").fill("Sam");
  await page.getByLabel("⭐ Starring").fill("Biscuit the dog");
  await page.getByLabel("Another job").fill("Snacks");
  await page.getByLabel("Who did it").fill("Grandma");
}

test("a new film starts with the last one's names, and offers its titles", async ({ page }) => {
  await filmWithCrew(page);
  await page.getByRole("button", { name: /Add an opening title/ }).click();
  await page.locator("#opening").fill("The Den Detectives");
  await page.getByRole("button", { name: "← My films" }).click();

  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([join(fakeCard, "DCIM", "100MEDIA", "MOV_0002.MP4")]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "3. Change it" }).click();
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  // Filled in already. One tap clears them for a different crew, and one brings them back.
  const same = page.getByRole("button", { name: "👋 Same people as last time" });
  await expect(page.locator("#names")).toHaveValue("Ada");
  await expect(page.getByLabel("🎥 Camera")).toHaveValue("Sam");
  await expect(page.getByText("These are the same people as last time.")).toBeVisible();
  await expect(page.locator("#used-names option")).toHaveCount(4);
  await page.screenshot({ path: test.info().outputPath("same-people.png") });
  await page.getByRole("button", { name: "Different people this time" }).click();
  await expect(page.locator("#names")).toHaveValue("");
  await expect(same).toBeVisible();
  await same.click();
  await expect(page.locator("#names")).toHaveValue("Ada");
  await expect(page.getByLabel("🎥 Camera")).toHaveValue("Sam");
  await expect(page.getByLabel("Who did it")).toHaveValue("Grandma");
  await expect(same).toHaveCount(0);
  await page.getByRole("button", { name: /Add an opening title/ }).click();
  await page.getByRole("button", { name: "The Den Detectives" }).click();
  await expect(page.locator("#opening")).toHaveValue("The Den Detectives");
});

test("the film crew goes on the end card, which stays up longer to read", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await filmWithCrew(page);
  await page.getByRole("button", { name: "4. Premiere" }).click();
  // 8 s clip + 6 s end card (4 s, plus 1 s for every two of the three jobs).
  await expect(page.getByText("Your film is 0:14 long.")).toBeVisible();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  const film = page.getByTestId("film");
  expect(await film.evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
    return v.duration;
  })).toBeCloseTo(14, 0);
  // A picture of the end card, to check by eye.
  await film.evaluate(async (v: HTMLVideoElement) => {
    v.currentTime = 12;
    await new Promise((r) => v.addEventListener("seeked", r, { once: true }));
  });
  await film.screenshot({ path: join(repoRoot, "screens", "crew-end-card.png") });
  // Still there after a reload.
  await page.reload();
  await page.getByRole("button", { name: "3. Change it" }).click();
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await expect(page.getByLabel("🎥 Camera")).toHaveValue("Sam");
  await expect(page.getByLabel("Who did it")).toHaveValue("Grandma");
});

test("the premiere: curtains and Now showing, the film, then clapping and Watch again", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const sounds: string[] = [];
  page.on("request", (r) => r.url().includes("/sounds/") && sounds.push(r.url()));
  await filmWithCrew(page);
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await page.getByRole("button", { name: /^Tall/ }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });

  await page.getByRole("button", { name: "🎟 Start the premiere" }).click();
  const show = page.getByTestId("premiere-show");
  await expect(show).toBeVisible();
  await expect(page.getByTestId("now-showing")).toContainText("Now showing");
  await expect(page.getByTestId("now-showing")).toContainText("Film 1");
  await page.waitForTimeout(1500);
  await show.screenshot({ path: join(repoRoot, "screens", "premiere-curtains.png") });
  // The film plays.
  const film = page.getByTestId("show-film");
  await expect(film).toBeVisible({ timeout: 5_000 });
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 }).toBeGreaterThan(0.3);
  // All of the film fits on the screen, even a tall one.
  await expect.poll(async () => {
    const [f, s] = await Promise.all([film.boundingBox(), show.boundingBox()]);
    return f && s ? Math.round(Math.max(s.y - f.y, f.y + f.height - (s.y + s.height), s.x - f.x, f.x + f.width - (s.x + s.width))) : 999;
  }, { message: "how far the film runs off the screen" }).toBeLessThanOrEqual(0);
  await show.screenshot({ path: test.info().outputPath("premiere-film.png") });
  // Skip to the end.
  await film.evaluate((v: HTMLVideoElement) => {
    v.currentTime = v.duration - 0.3;
  });
  await expect(page.getByTestId("show-end")).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: "👏 Clap!" }).click();
  await expect.poll(() => sounds.some((u) => u.endsWith("/sounds/applause.ogg"))).toBe(true);
  await page.getByRole("button", { name: "▶ Watch again" }).click();
  await expect(film).toBeVisible();
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true);
  await page.getByRole("button", { name: "✕ Close" }).click();
  await expect(show).toHaveCount(0);
  await expect(page.getByRole("button", { name: "🎟 Start the premiere" })).toBeVisible();
});
