// Working offline (backlog B10): after one visit online, the editor opens, plays a film and makes
// it with no internet. Needs a real build with its service worker, so it runs only against one:
//   npm run build:lab && npx wrangler dev -c wrangler.lab.jsonc --port 8789
//   APP_URL=http://127.0.0.1:8789 npx playwright test --project=app app-offline
// (or APP_URL=https://lab.directedby.kids after a deploy). Skipped on the dev server.
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4");

test("after one visit, the editor works with no internet", async ({ page, context }) => {
  test.skip(!process.env.APP_URL, "needs a real build: set APP_URL");
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Online: the first visit. Wait for every file to be kept.
  await page.goto("/");
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!reg.active) throw new Error("no service worker");
  });
  await expect.poll(() => page.evaluate(async () => {
    const keys = await caches.keys();
    const cache = keys.find((k) => k.startsWith("dbk-"));
    return cache ? (await (await caches.open(cache)).keys()).length : 0;
  }), { timeout: 60_000 }).toBeGreaterThan(30);
  // Load again so the service worker controls the page.
  await page.reload();

  // Offline from here.
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Directed by Kids" })).toBeVisible();
  expect(await page.evaluate(() => crossOriginIsolated), "still cross-origin isolated offline").toBe(true);
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "3. Change it" }).click();
  await page.getByRole("button", { name: "▶ Play" }).click();
  await expect.poll(async () => (await page.getByTestId("time").textContent())?.split(" / ")[0], { timeout: 15_000 }).not.toBe("0:00");
  await page.getByRole("button", { name: /Pause/ }).click();
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  await context.setOffline(false);
  expect(errors).toEqual([]);
});
