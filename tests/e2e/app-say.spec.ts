// Read it to me (backlog B1): 🔊 reads exactly what's on screen, reading by itself can be
// switched on, and with no voices there are no 🔊 buttons. The browser's voice is replaced by
// a stand-in that writes down what it was asked to say.
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4");

async function standInVoice(page: Page, voices: boolean) {
  await page.addInitScript((withVoices: boolean) => {
    const said: string[] = [];
    (window as unknown as { said: string[] }).said = said;
    const list = withVoices ? [{ name: "Stand-in", lang: "en-GB", localService: true, default: true, voiceURI: "stand-in" }] : [];
    class Utterance {
      text: string;
      voice: unknown = null;
      lang = "";
      rate = 1;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance, configurable: true });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => list,
        speak: (u: Utterance) => said.push(u.text),
        cancel: () => undefined,
        addEventListener: () => undefined,
        speaking: false,
      },
    });
  }, voices);
}

const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);
const sayButton = (scope: ReturnType<Page["locator"]>) => scope.getByRole("button", { name: "Read this out loud" });

test("🔊 reads exactly the words on screen", async ({ page }) => {
  await standInVoice(page, true);
  await page.goto("/");
  await sayButton(page.locator(".instruction").first()).click();
  expect((await said(page)).at(-1)).toBe("Make a film. You're the director. No films yet. Press Make a new film to start.");

  // A message, on the Story step with the AI helper off.
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  const done = page.locator(".message", { hasText: "All copied" });
  await expect(done).toBeVisible({ timeout: 60_000 });
  await sayButton(done).click();
  const shown = (await done.locator(".words").innerText()).replace(/\s+/g, " ").trim();
  expect((await said(page)).at(-1)).toBe(shown);

  await page.getByRole("button", { name: /Next: tell your story/ }).click();
  const instruction = page.locator(".instruction").first();
  await sayButton(instruction).click();
  // With the AI helper off there are no story questions, just the heading.
  expect((await said(page)).at(-1)).toBe("Your clips are ready! Now put them in order. Then add words, music and sounds.");
  // Pressing it again while it's reading stops it.
  await page.getByRole("button", { name: "Stop reading" }).first().click();
  await expect(sayButton(instruction)).toBeVisible();
});

test("reading by itself, once switched on, reads each step's instruction", async ({ page }) => {
  await standInVoice(page, true);
  await page.goto("/");
  await page.getByLabel("🔊 Read things out loud by themselves").check();
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await expect.poll(() => said(page)).toContainEqual(expect.stringContaining("Get your clips."));
  // It stays on after a reload, because it's kept in the browser.
  await page.evaluate(() => ((window as unknown as { said: string[] }).said.length = 0));
  await page.reload();
  await expect.poll(() => said(page)).toEqual([expect.stringContaining("Get your clips.")]);
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await expect.poll(() => said(page)).toContainEqual(expect.stringContaining("Premiere."));
});

test("off by default: nothing is read until asked", async ({ page }) => {
  await standInVoice(page, true);
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByRole("button", { name: "2. Story" }).click();
  await page.waitForTimeout(500);
  expect(await said(page)).toEqual([]);
});

test("no voices, no 🔊 buttons", async ({ page }) => {
  await standInVoice(page, false);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Directed by Kids" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Read this out loud" })).toHaveCount(0);
  await expect(page.getByLabel("🔊 Read things out loud by themselves")).toHaveCount(0);
});

test("the switch for reading by itself sits under the films, above For grown-ups", async ({ page }) => {
  await standInVoice(page, true);
  await page.goto("/");
  const box = page.getByLabel("🔊 Read things out loud by themselves");
  await expect(box).toBeVisible();
  const y = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())?.y ?? NaN;
  expect(await y(box)).toBeGreaterThan(await y(page.getByRole("button", { name: /Make a new film/ })));
  expect(await y(box)).toBeLessThan(await y(page.getByRole("heading", { name: "For grown-ups" })));
});
