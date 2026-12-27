// Phase 1: the editor, end to end, in a real browser. Uses clips from the fake CS-8 card.
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const media = join(fakeCard, "DCIM", "100MEDIA");
// Widescreen 8 s, portrait 6 s and square 6 s: three shapes in one film.
const clips = ["MOV_0001.MP4", "MOV_0002.MP4", "MOV_0004.MP4"].map((f) => join(media, f));

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`page: ${e.message}`));
  page.on("console", (m) => {
    // On the deployed site, Cloudflare's bot check adds an inline script that our CSP blocks
    // (docs/phase-0.md). It's Cloudflare's, not ours, so don't count it there.
    if (process.env.APP_URL && m.text().startsWith("Executing inline script violates")) return;
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  return errors;
}

async function newFilmWithClips(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await expect(page.getByRole("heading", { name: "Get your clips" })).toBeVisible();
  await page.getByTestId("files").setInputFiles(clips);
  await page.getByRole("button", { name: "Copy 3 clips" }).click();
  await expect(page.getByText(/All copied\. 3 added to your film\./)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("bin").locator("li")).toHaveCount(3);
}

const timeShown = async (page: Page) => {
  const text = (await page.getByTestId("time").textContent()) ?? "";
  const [m = "0", s = "0"] = text.split("/")[0]?.trim().split(":") ?? [];
  return Number(m) * 60 + Number(s);
};

test("make a film from clips: import, cut, undo, look, words, sound, and it's all kept", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors = watchErrors(page);
  await newFilmWithClips(page);

  // Cut: three parts in a row; it plays.
  // No AI helper here: make it by hand.
  await page.getByRole("button", { name: "Next: tell your story →" }).click();
  await page.getByRole("button", { name: "Make it myself" }).first().click();
  const row = page.getByTestId("row").locator("button.shot");
  await expect(row).toHaveCount(3);
  await page.getByRole("button", { name: "▶ Play" }).click();
  await expect.poll(() => timeShown(page), { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
  await page.getByRole("button", { name: "❚❚ Pause" }).click();

  // Pick the first part, trim its start, then undo and redo.
  await row.first().click();
  await expect(page.getByRole("heading", { name: /^Part 1:/ })).toBeVisible();
  const start = page.locator("#trim-start");
  await start.fill("2");
  await expect(page.getByText("Start: 2.0 s")).toBeVisible();
  await expect(page.getByText("This part plays for 6.0 s.")).toBeVisible();
  await page.getByRole("button", { name: "↶ Undo" }).click();
  await expect(page.getByText("This part plays for 8.0 s.")).toBeVisible();
  await page.getByRole("button", { name: "↷ Redo" }).click();
  await expect(page.getByText("This part plays for 6.0 s.")).toBeVisible();

  // Slow motion doubles it. Move it later, then split the film at 3 s.
  // A part's tools open one at a time (backlog B18).
  await page.getByRole("tab", { name: "🐢 Speed" }).click();
  await page.getByRole("button", { name: "🐢 Slow motion" }).click();
  await expect(page.getByText("This part plays for 12.0 s.")).toBeVisible();
  await page.getByRole("tab", { name: "↔ Move or copy" }).click();
  await page.getByRole("button", { name: "Move later ▶" }).click();
  await expect(page.getByRole("heading", { name: /^Part 2:/ })).toBeVisible();
  await page.locator("#scrub").fill("3");
  await page.getByRole("button", { name: "✂ Split here" }).click();
  await expect(row).toHaveCount(4);

  // Magic: a filter for the whole film, an opening title, names in the credits, a sound.
  // The whole film's tools show once the part is closed: one thing at a time.
  await expect(page.getByRole("tab", { name: "🎨 Look" })).toHaveCount(0);
  await page.getByRole("button", { name: "✕ Done" }).click();
  await page.getByRole("tab", { name: "🎨 Look" }).click();
  await page.getByRole("button", { name: "Old Film" }).click();
  await expect(page.getByText(/How strong: 80%/)).toBeVisible();
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await page.getByRole("button", { name: "＋ Add an opening title" }).click();
  await page.locator("#opening").fill("The Big Test");
  await page.locator("#names").fill("Ada and Sam");
  await page.getByRole("tab", { name: "🎵 Sounds" }).click();
  await page.getByRole("button", { name: "＋ Boing" }).click();
  await page.getByRole("button", { name: "＋ Happy song" }).click();
  await expect(page.getByTestId("placed-sounds").locator("li")).toHaveCount(2);

  // Everything survives a reload.
  await page.waitForTimeout(800); // autosave runs 0.4 s after the last change
  await page.reload();
  await expect(page.getByRole("button", { name: "3. Change it" })).toBeVisible();
  await page.getByRole("button", { name: "3. Change it" }).click();
  await expect(page.getByTestId("row").locator("button.shot")).toHaveCount(5); // title + 4 parts
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await expect(page.locator("#opening")).toHaveValue("The Big Test");
  await expect(page.locator("#names")).toHaveValue("Ada and Sam");

  // The film list shows it.
  await page.getByRole("button", { name: "← My films" }).click();
  await expect(page.getByRole("heading", { name: "Film 1" })).toBeVisible();
  await expect(page.getByText(/5 parts/)).toBeVisible();

  expect(errors).toEqual([]);
});

test("▶ Play this part plays just that part, then stops on it", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await newFilmWithClips(page);
  await page.getByRole("button", { name: "Next: tell your story →" }).click();
  await page.getByRole("button", { name: "Make it myself" }).first().click();
  const row = page.getByTestId("row").locator("button.shot");
  await row.nth(1).click();
  await page.getByRole("button", { name: "▶ Play this part" }).click();
  await expect(page.getByRole("button", { name: "❚❚ Pause" })).toBeVisible();
  // It stops by itself at the end of part 2, with the playhead still on part 2, not part 3.
  await expect(page.getByRole("button", { name: "▶ Play", exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(row.nth(1)).toHaveClass(/playing/);
  await expect(row.nth(2)).not.toHaveClass(/playing/);
  expect(await timeShown(page)).toBeGreaterThan(8);

  // On a narrow, short screen the preview is above the part's tools and scrolls away with the
  // page: playing a part brings it back into view.
  await page.setViewportSize({ width: 700, height: 800 });
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(page.getByTestId("screen")).not.toBeInViewport();
  await page.getByRole("button", { name: "▶ Play this part" }).click();
  await expect(page.getByTestId("screen")).toBeInViewport();
});

test("Make My Movie gives a film of the right length that can be saved", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors = watchErrors(page);
  await newFilmWithClips(page);
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await expect(page.getByText("Your film is 0:24 long.")).toBeVisible(); // 8 + 6 + 6 + 4 s of credits
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 4 * 60_000 });
  const duration = await page.getByTestId("film").evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
    return v.duration;
  });
  expect(duration).toBeCloseTo(24, 0);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "💾 Save my movie" }).click()]);
  expect(download.suggestedFilename()).toBe("Film 1.mp4");
  expect(errors).toEqual([]);
});

test("clips can be watched before copying, and nothing is copied until asked", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles(clips);
  await expect(page.getByRole("button", { name: "Copy 3 clips" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "▶ Watch them all" }).click();
  const dialog = page.getByRole("dialog", { name: "Watch your clips" });
  await expect(dialog.getByText("MOV_0001.MP4: 1 of 3")).toBeVisible();
  await expect.poll(() => dialog.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 10_000 }).toBeGreaterThan(0.3);
  await dialog.getByRole("button", { name: "Next clip ▶" }).click();
  await expect(dialog.getByText("MOV_0002.MP4: 2 of 3")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("bin")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a part's own words: a caption along the bottom, and words on their own after it", async ({ page }) => {
  const errors = watchErrors(page);
  await newFilmWithClips(page);
  await page.getByRole("button", { name: "Next: tell your story →" }).click();
  await page.getByRole("button", { name: "Make it myself" }).first().click();
  const row = page.getByTestId("row").locator("button.shot");
  await expect(row).toHaveCount(3);

  // One thing open at a time: with a part open, the whole film's tabs are put away.
  await row.nth(1).click();
  await expect(page.getByRole("heading", { name: "Or change the whole film" })).toHaveCount(0);
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await page.getByLabel("Words along the bottom of this part").fill("Look at that!");
  await page.getByRole("button", { name: "＋ Add words after this part" }).click();
  await expect(row).toHaveCount(4);
  // The new words open straight away, ready to change.
  await expect(page.getByRole("heading", { name: /^Part 3: words: Meanwhile/ })).toBeVisible();
  await page.getByLabel("The words").fill("The next day");
  await expect(row.nth(2)).toContainText("The next day");

  // The caption was kept on part 2.
  await row.nth(1).click();
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await expect(page.getByLabel("Words along the bottom of this part")).toHaveValue("Look at that!");
  await page.getByRole("button", { name: "✕ Done" }).click();
  await expect(page.getByRole("heading", { name: "Or change the whole film" })).toBeVisible();
  expect(errors).toEqual([]);
});
