// A slow school laptop on slow broadband, as near as a test can get: Chromium's processor slowed
// 4 times, and the network at 10 Mbit/s down with 50 ms of delay. Times each stage of making a
// film with the AI helper and listening, and checks the screen keeps up while the preview plays.
// Only with SLOW=1, since it takes several minutes. It is not a real school laptop:
// - Chromium slows the page's own thread, not its workers, so decoding, the listening tool and
//   encoding run at this computer's speed. Their times are best cases.
// - The test clips are small. A real camera's clips are far bigger, so copying takes longer.
// - The dev server sends the app as hundreds of small files, unlike the real site.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { clips, standIn, switchOnAi } from "../ai-stand-in.ts";

const CPU_SLOWER = 4;
const DOWN_BITS = 10_000_000;

test("a slow laptop on slow broadband: how long each stage takes", async ({ page }, info) => {
  test.skip(!process.env.SLOW, "set SLOW=1 to run");
  test.setTimeout(20 * 60_000);
  const times: Record<string, number | string> = {};
  let t = Date.now();
  const lap = (name: string) => {
    times[name] = Math.round((Date.now() - t) / 100) / 10;
    console.log(`${name}: ${times[name]}`);
    t = Date.now();
  };

  // The listening tool's download: how many bytes, so its speed can be worked out.
  let modelBytes = 0;
  const modelRequests: string[] = [];
  const modelDone: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/model-host/")) modelRequests.push(r.url());
  });
  const settled = async (r: { url: () => string; response: () => Promise<{ headers: () => Record<string, string> } | null> }) => {
    if (!r.url().includes("/model-host/")) return;
    modelBytes += Number((await r.response().catch(() => null))?.headers()["content-length"] ?? 0);
    modelDone.push(r.url());
  };
  page.on("requestfinished", (r) => void settled(r));
  page.on("requestfailed", (r) => modelDone.push(r.url()));

  await standIn(page, []);
  // Chromium's network slowing doesn't reach the listening tool's worker, so the model host itself
  // sends at slow-broadband speed: one file at a time, as down one line.
  let line = Promise.resolve();
  await page.context().route("**/model-host/**", async (route) => {
    const response = await route.fetch();
    const body = await response.body();
    const turn = line.then(() => new Promise<void>((resolve) => setTimeout(resolve, (body.length * 8 * 1000) / DOWN_BITS)));
    line = turn;
    await turn;
    await route.fulfill({ response, body }).catch(() => undefined);
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWER });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 50, downloadThroughput: DOWN_BITS / 8, uploadThroughput: 1_000_000 / 8 });

  // The key is only kept until the page closes, so switch the helper on after opening it.
  t = Date.now();
  await switchOnAi(page);
  lap("open the editor and switch on the AI helper (s)");

  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles(clips);
  await page.getByRole("button", { name: "Copy 3 clips" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 5 * 60_000 });
  lap("copy 3 clips (s)");

  // The listening tool downloads in the background once it's agreed to (backlog B21).
  await page.getByRole("button", { name: "Next: tell your story →" }).click();
  await page.getByTestId("listen-ask").getByRole("button", { name: "Yes, listen too" }).click();
  await expect.poll(() => modelRequests.length, { timeout: 60_000 }).toBeGreaterThan(0);
  await expect.poll(() => modelDone.length === modelRequests.length, { timeout: 15 * 60_000, intervals: [1000] }).toBe(true);
  lap("download the listening tool (s)");
  const downloadSec = Number(times["download the listening tool (s)"]);
  times["listening tool size (MB)"] = Math.round(modelBytes / 1e5) / 10;
  times["its speed (Mbit/s)"] = downloadSec ? Math.round((modelBytes * 8) / downloadSec / 1e5) / 10 : "?";

  await page.getByRole("button", { name: "✨ Watch my clips" }).click();
  await expect(page.getByRole("heading", { name: "Pick your story!" })).toBeVisible({ timeout: 10 * 60_000 });
  lap("watch my clips and get stories, with listening (s)");
  await page.getByRole("group", { name: "Pick your story!" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByText(/AI's plan didn't make sense|Here's your film/)).toBeVisible({ timeout: 10 * 60_000 });
  lap("make my film, clips already watched (s)");

  // The preview: does the film's clock keep up with real time, and how long does the page freeze?
  await page.getByRole("button", { name: "✅ Use this film" }).click();
  await page.getByRole("button", { name: /3\. Change it/ }).click();
  await page.evaluate(() => {
    const w = window as unknown as { longest: number; frozen: number };
    w.longest = 0;
    w.frozen = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        w.longest = Math.max(w.longest, e.duration);
        w.frozen += e.duration;
      }
    }).observe({ type: "longtask" });
  });
  await page.getByRole("button", { name: "▶ Play" }).click();
  await page.waitForTimeout(6000);
  const clock = (await page.getByTestId("time").textContent()) ?? "";
  const [m = "0", s = "0"] = clock.split("/")[0]?.trim().split(":") ?? [];
  const filmSec = Number(m) * 60 + Number(s);
  times["preview: film seconds in 6 real seconds"] = filmSec;
  const { longest, frozen } = await page.evaluate(() => {
    const w = window as unknown as { longest: number; frozen: number };
    return { longest: w.longest, frozen: w.frozen };
  });
  times["preview: longest freeze (ms)"] = Math.round(longest);
  times["preview: frozen in total (ms)"] = Math.round(frozen);
  await page.getByRole("button", { name: /Pause/ }).click().catch(() => undefined);

  t = Date.now();
  await page.getByRole("button", { name: /4\. Premiere/ }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 10 * 60_000 });
  lap("Make My Movie (s)");

  console.log(`\nA slow laptop (processor ${CPU_SLOWER}× slower, ${DOWN_BITS / 1e6} Mbit/s):`);
  console.table(times);
  writeFileSync(join(info.outputDir, "..", "slow-laptop.json"), JSON.stringify(times, null, 2));
  info.annotations.push({ type: "times", description: JSON.stringify(times) });
  // The film plays at about real speed, even on a slow processor (it may start a moment late).
  expect(filmSec).toBeGreaterThanOrEqual(4);
});
