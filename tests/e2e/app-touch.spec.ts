// Touch (backlog B11): big enough to tap, parts reordered by holding and sliding a finger,
// trimming with buttons as well as the slider. Real touch events are sent through Chromium's
// DevTools protocol, as a touch screen would send them.
import { join } from "node:path";
import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

test.use({ hasTouch: true, viewport: { width: 1024, height: 768 } });

const media = join(fakeCard, "DCIM", "100MEDIA");
const clips = ["MOV_0001.MP4", "MOV_0002.MP4", "MOV_0004.MP4"].map((f) => join(media, f));
const MIN = 44;

async function filmWithClips(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles(clips);
  await page.getByRole("button", { name: "Copy 3 clips" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
}

const parts = (page: Page) => page.getByTestId("row").locator("button.shot");
const order = (page: Page) => parts(page).evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") ?? "").replace(/^Part \d+: /, "")));

async function centre(el: Locator) {
  const b = await el.boundingBox();
  if (!b) throw new Error("not on screen");
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

async function touchDrag(cdp: CDPSession, from: { x: number; y: number }, to: { x: number; y: number }, holdMs: number) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y }] });
  await new Promise((r) => setTimeout(r, holdMs));
  for (let i = 1; i <= 10; i++) {
    const x = from.x + ((to.x - from.x) * i) / 10;
    const y = from.y + ((to.y - from.y) * i) / 10;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    await new Promise((r) => setTimeout(r, 16));
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** Every visible thing to tap, smaller than a fingertip. */
async function tooSmall(page: Page): Promise<string[]> {
  return page.evaluate((min) => {
    const out: string[] = [];
    const els = document.querySelectorAll<HTMLElement>("button, a.button, label.button, summary, select, textarea, input:not([type=checkbox]):not([type=file]):not(.sr-only), label.check");
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
      if (el.closest(".sr-only")) continue;
      if (r.width < min || r.height < min) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return out;
  }, MIN);
}

test("everything to tap is at least 44 px, on every screen", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const small: string[] = [];
  const check = async (where: string) => small.push(...(await tooSmall(page)).map((s) => `${where}: ${s}`));
  await page.goto("/");
  await check("My films");
  await filmWithClips(page);
  await check("Clips");
  await page.getByRole("button", { name: "2. Story" }).click();
  await check("Story");
  await page.getByRole("button", { name: "3. Change it" }).click();
  await parts(page).nth(1).click();
  await check("A part");
  await page.getByRole("button", { name: "✕ Done" }).click();
  for (const tab of ["🎨 Look", "🔤 Words", "🎵 Sounds"]) {
    await page.getByRole("tab", { name: tab }).click();
    await check(tab);
  }
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await check("Premiere");
  expect(small).toEqual([]);
});

test("hold a part with a finger and slide it to move it; a quick tap still picks it", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await filmWithClips(page);
  await page.getByRole("button", { name: "3. Change it" }).click();
  await expect(parts(page)).toHaveCount(3);
  const before = await order(page);
  const cdp = await page.context().newCDPSession(page);

  // A quick tap selects, and doesn't move anything.
  const second = await centre(parts(page).nth(1));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [second] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(parts(page).nth(1)).toHaveAttribute("aria-pressed", "true");
  expect(await order(page)).toEqual(before);

  // Hold the first part, then slide it past the last.
  const first = await centre(parts(page).nth(0));
  const last = await parts(page).nth(2).boundingBox();
  if (!last) throw new Error("no last part");
  await touchDrag(cdp, first, { x: last.x + last.width - 4, y: first.y }, 450);
  await expect.poll(() => order(page)).toEqual([before[1], before[2], before[0]]);
  // One undo step puts it back.
  await page.getByRole("button", { name: "↶ Undo" }).click();
  await expect.poll(() => order(page)).toEqual(before);

  // A finger that moves straight away is scrolling, not moving a part.
  await touchDrag(cdp, await centre(parts(page).nth(0)), { x: last.x + last.width - 4, y: first.y }, 0);
  await page.waitForTimeout(300);
  expect(await order(page)).toEqual(before);
});

test("a mouse can drag a part too", async ({ page }) => {
  await filmWithClips(page);
  await page.getByRole("button", { name: "3. Change it" }).click();
  const before = await order(page);
  const third = await centre(parts(page).nth(2));
  const first = await parts(page).nth(0).boundingBox();
  if (!first) throw new Error("no first part");
  await page.mouse.move(third.x, third.y);
  await page.mouse.down();
  await page.mouse.move(third.x - 20, third.y, { steps: 3 });
  await page.mouse.move(first.x + 4, third.y, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual([before[2], before[0], before[1]]);
});

test("trim by a tenth of a second with buttons, for fingers that cover the slider", async ({ page }) => {
  await filmWithClips(page);
  await page.getByRole("button", { name: "3. Change it" }).click();
  await parts(page).nth(0).click();
  await expect(page.getByText("Start: 0.0 s")).toBeVisible();
  await page.getByRole("button", { name: "Start a tenth of a second later" }).click();
  await page.getByRole("button", { name: "Start a tenth of a second later" }).click();
  await expect(page.getByText("Start: 0.2 s")).toBeVisible();
  await page.getByRole("button", { name: "Finish a tenth of a second earlier" }).click();
  await expect(page.getByText("Finish: 7.9 s")).toBeVisible();
  await expect(page.getByText("This part plays for 7.7 s.")).toBeVisible();
});

test("on a tablet, the finished film goes to the share sheet (Photos or Files), not Downloads", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await page.addInitScript(() => {
    const shared: string[] = [];
    (window as unknown as { shared: string[] }).shared = shared;
    // A tablet's pointer and share sheet.
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q === "(pointer: coarse)" ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : real(q));
    Object.defineProperty(navigator, "canShare", { value: (d: { files?: File[] }) => !!d.files?.length, configurable: true });
    Object.defineProperty(navigator, "share", { value: async (d: { files: File[] }) => void shared.push(...d.files.map((f) => `${f.name} ${f.type} ${f.size}`)), configurable: true });
    // Safari on an iPad, not opened from the Home Screen.
    Object.defineProperty(navigator, "standalone", { value: false, configurable: true });
  });
  await page.goto("/");
  await expect(page.getByTestId("home-screen-tip")).toContainText("Add to Home Screen");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clips[0] as string]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  await expect(page.getByRole("link", { name: "💾 Save my movie" })).toHaveCount(0);
  await page.getByRole("button", { name: "📤 Save to Photos or Files" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual([expect.stringMatching(/^Film 1\.mp4 video\/mp4 \d{5,}$/)]);
});

test("on a laptop, no Home Screen tip and no share sheet", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Make a new film/ })).toBeVisible();
  await expect(page.getByTestId("home-screen-tip")).toHaveCount(0);
});
