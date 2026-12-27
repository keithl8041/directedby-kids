// Sharing a finished movie: a grown-up first, then the laptop's share menu or a small copy.
import { expect, test } from "@playwright/test";
import { statSync } from "node:fs";
import { clips, newFilm } from "../ai-stand-in.ts";

test("share a movie: ask a grown-up, send it, and make a small copy", async ({ page }, info) => {
  test.setTimeout(4 * 60_000);
  // A stand-in for the laptop's share menu, which a test can't press. It refuses the first time.
  await page.addInitScript(() => {
    const w = window as unknown as { shared: string[]; refuse: boolean; pad: number };
    w.shared = [];
    w.refuse = false;
    Object.defineProperty(navigator, "canShare", { value: (d: { files?: File[] }) => !!d.files?.length, configurable: true });
    Object.defineProperty(navigator, "share", { value: async (d: { files: File[] }) => {
      if (w.refuse) throw new DOMException("no", "NotAllowedError");
      w.shared.push(...d.files.map((f) => `${f.name} ${f.type}`));
    }, configurable: true });
    // Pretends finished movies are too big, so the small copy is really made from a short film.
    const size = Object.getOwnPropertyDescriptor(Blob.prototype, "size")!;
    w.pad = 0;
    Object.defineProperty(Blob.prototype, "size", { get(this: Blob) { return (size.get!.call(this) as number) + (this instanceof File && /^[0-9a-f-]{36}\.mp4$/.test(this.name) ? w.pad : 0); }, configurable: true });
  });
  const elsewhere: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith("http") && !["localhost", "127.0.0.1"].includes(u.hostname) && u.hostname !== new URL(process.env.APP_URL ?? "http://localhost").hostname) elsewhere.push(r.url());
    if (r.method() !== "GET") elsewhere.push(`${r.method()} ${r.url()}`);
  });
  await page.goto("/");
  await newFilm(page, clips.slice(0, 1));
  await page.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: /Premiere/ }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });

  await page.getByRole("button", { name: "💌 Share my movie" }).click();
  const share = page.getByTestId("share");
  await expect(share).toContainText("Fetch a grown-up!");
  await expect(share.getByRole("button", { name: /Send with an app/ })).toHaveCount(0);
  await share.getByRole("button", { name: /A grown-up is here/ }).click();
  await share.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("share.png"), fullPage: true });

  // Small enough: straight to the share menu.
  await share.getByRole("button", { name: "📨 Send with an app" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual([expect.stringMatching(/\.mp4 video\/mp4$/)]);

  // Too big: a small copy first, then the share menu.
  await page.evaluate(() => void ((window as unknown as { pad: number }).pad = 60_000_000));
  await share.getByRole("button", { name: "📨 Send with an app" }).click();
  await share.getByRole("button", { name: "📨 Send it" }).click({ timeout: 90_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared[1])).toMatch(/ \(small\)\.mp4 video\/mp4$/);

  // A share menu that fails offers the file instead.
  await page.evaluate(() => void ((window as unknown as { refuse: boolean }).refuse = true));
  await share.getByRole("button", { name: "📨 Send it" }).click();
  await expect(share.getByRole("alert")).toContainText("The share menu didn't work.");
  await share.getByRole("button", { name: "Other ways to share" }).click();

  // The copy for email is a real movie: 720p, the same length, with its sound.
  await share.getByRole("button", { name: "✉️ Get a copy for email" }).click();
  const save = share.getByRole("link", { name: /Save the small copy/ });
  await expect(save).toBeVisible({ timeout: 90_000 });
  await page.screenshot({ path: info.outputPath("small-ready.png"), fullPage: true });
  const [download] = await Promise.all([page.waitForEvent("download"), save.click()]);
  expect(download.suggestedFilename()).toMatch(/ \(small\)\.mp4$/);
  const saved = info.outputPath("small.mp4");
  await download.saveAs(saved);
  expect(statSync(saved).size).toBeLessThan(18_000_000);
  const lengths = await page.evaluate(async (href) => {
    const read = (src: string) => new Promise<number[]>((ok, no) => {
      const v = document.createElement("video");
      v.onloadedmetadata = () => ok([v.duration, v.videoWidth, v.videoHeight]);
      v.onerror = () => no(new Error("won't play"));
      v.src = src;
    });
    return [await read(href), await read((document.querySelector('[data-testid="film"]') as HTMLVideoElement).src)];
  }, await save.getAttribute("href") as string);
  const [small, full] = lengths as [number[], number[]];
  expect(Math.min(small[1]!, small[2]!)).toBe(720);
  expect(Math.abs(small[0]! - full[0]!)).toBeLessThan(0.15);

  // The movie never went anywhere by itself.
  expect(elsewhere).toEqual([]);

  // A changed film can't be shared until it's made again.
  await page.getByRole("button", { name: /^(Tall|Square)/ }).first().click();
  await expect(page.getByTestId("remake")).toBeVisible();
  await expect(share).toHaveCount(0);
  await expect(page.getByRole("button", { name: "💌 Share my movie" })).toHaveCount(0);
});
