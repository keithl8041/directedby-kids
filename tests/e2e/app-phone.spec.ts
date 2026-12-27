// Phone clips (backlog B7): portrait video stored sideways with a rotation flag, a variable
// frame rate, and clips with no sound or odd sound. Each upright picture in fake-phone/ has a red
// bar along its top and a blue bar along its bottom, so we can tell which way up it was shown.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { ensureFakePhone } from "../fake-card.ts";

const phone = ensureFakePhone();
const clip = (name: string) => join(phone, name);

type RGB = [number, number, number];
const isRed = ([r, g, b]: RGB) => r > 180 && g < 90 && b < 90;
const isBlue = ([r, g, b]: RGB) => b > 180 && r < 90 && g < 90;

/** The colour at (fx, fy), as fractions of the element's size, from a screenshot of it. */
async function colourAt(page: Page, el: Locator, points: [number, number][]): Promise<RGB[]> {
  const png = (await el.screenshot()).toString("base64");
  return page.evaluate(async ({ png, points }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(img, 0, 0);
    return points.map(([fx, fy]) => {
      const d = ctx.getImageData(Math.floor(fx * img.width), Math.floor(fy * img.height), 1, 1).data;
      return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0] as [number, number, number];
    });
  }, { png, points });
}

/** The exported film's colours at a time, read from the video itself (not a screenshot). */
async function filmColourAt(page: Page, sec: number, points: [number, number][]): Promise<{ size: [number, number]; colours: RGB[] }> {
  return page.getByTestId("film").evaluate(async (v: HTMLVideoElement, { sec, points }) => {
    if (v.readyState < 2) await new Promise((r) => v.addEventListener("loadeddata", r, { once: true }));
    v.pause();
    v.currentTime = sec;
    await new Promise((r) => v.addEventListener("seeked", r, { once: true }));
    const c = new OffscreenCanvas(v.videoWidth, v.videoHeight);
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(v, 0, 0);
    const colours = points.map(([fx, fy]) => {
      const d = ctx.getImageData(Math.floor(fx * v.videoWidth), Math.floor(fy * v.videoHeight), 1, 1).data;
      return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0] as [number, number, number];
    });
    return { size: [v.videoWidth, v.videoHeight] as [number, number], colours };
  }, { sec, points });
}

async function newFilm(page: Page, files: string[]) {
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles(files);
  await page.getByRole("button", { name: `Copy ${files.length} ${files.length === 1 ? "clip" : "clips"}` }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
}

const TOP: [number, number] = [0.5, 0.04];
const BOTTOM: [number, number] = [0.5, 0.96];

test("portrait phone clips stay the right way up: thumbnail, preview and the finished film", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await newFilm(page, [clip("portrait-a.mp4"), clip("portrait-b.mp4")]);

  // Thumbnails: tall, red at the top.
  for (const card of await page.getByTestId("bin").locator("li img").all()) {
    await expect(card).toBeVisible();
    const box = await card.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
    expect(box[1], "thumbnail is tall").toBeGreaterThan(box[0] ?? 0);
  }

  // The preview, in the editor.
  await page.getByRole("button", { name: "3. Change it" }).click();
  const screen = page.getByTestId("screen");
  await expect(screen).toBeVisible();
  for (const [i, at] of [[0, 1], [1, 5]] as const) {
    await page.getByTestId("row").locator("button.shot").nth(i).click();
    await page.waitForTimeout(600);
    const [top, bottom] = await colourAt(page, screen, [TOP, BOTTOM]);
    expect(isRed(top as RGB), `preview of part ${i + 1} at ${at}s: top is red, got ${top}`).toBe(true);
    expect(isBlue(bottom as RGB), `preview of part ${i + 1}: bottom is blue, got ${bottom}`).toBe(true);
  }

  // The finished film: tall, and the right way up in both parts.
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await expect(page.getByRole("button", { name: /Tall \(like a phone\)/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 3 * 60_000 });
  for (const sec of [1, 5]) {
    const { size, colours: [top, bottom] } = await filmColourAt(page, sec, [TOP, BOTTOM]);
    expect(size[1]).toBeGreaterThan(size[0]);
    expect(isRed(top as RGB), `film at ${sec}s: top is red, got ${top}`).toBe(true);
    expect(isBlue(bottom as RGB), `film at ${sec}s: bottom is blue, got ${bottom}`).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("a variable frame rate clip and a clip with no sound make a film of the right length", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await newFilm(page, [clip("vfr.mp4"), clip("no-sound.mp4")]);
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await expect(page.getByText("Your film is 0:13 long.")).toBeVisible(); // 6 + 3 + 4 s of credits
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 3 * 60_000 });
  const duration = await page.getByTestId("film").evaluate(async (v: HTMLVideoElement) => {
    if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
    return v.duration;
  });
  expect(duration).toBeCloseTo(13, 0);
  // The white square flashes for the first tenth of each second. In the 60-a-second half
  // (3 to 6 s of the clip) it must be on at 4.05 s and off at 4.5 s: picture time hasn't drifted.
  const square: [number, number] = [0.5, 0.25];
  const on = (await filmColourAt(page, 4.05, [square])).colours[0] as RGB;
  const off = (await filmColourAt(page, 4.5, [square])).colours[0] as RGB;
  expect(Math.min(...on), `flash on at 4.05 s, got ${on}`).toBeGreaterThan(200);
  expect(Math.min(...off), `flash off at 4.5 s, got ${off}`).toBeLessThan(200);
  expect(errors).toEqual([]);
});

test("an HEVC phone clip either plays, or says how to avoid it next time", async ({ page }) => {
  const hevc = clip("hevc.mp4");
  test.skip(!existsSync(hevc), "this ffmpeg can't make HEVC");
  const canPlay = await page.goto("/").then(() => page.evaluate(async () => {
    const r = await VideoDecoder.isConfigSupported({ codec: "hvc1.1.6.L93.B0", codedWidth: 1280, codedHeight: 720 }).catch(() => null);
    return !!r?.supported;
  }));
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([hevc]);
  if (canPlay) {
    await page.getByRole("button", { name: "Copy 1 clip" }).click();
    await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  } else {
    await expect(page.getByText(/This clip is from a phone, in a kind of video this laptop can't play/)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/Most Compatible/)).toBeVisible();
  }
  test.info().annotations.push({ type: "hevc", description: canPlay ? "this browser plays HEVC: imported" : "no HEVC here: the phone message showed" });
});
