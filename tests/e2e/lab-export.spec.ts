// Phase 0 step 3: render and export, checked with ffmpeg rather than the app's own code.
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { FPS, isClipShot, timeline, type Film } from "../../src/film/film.ts";
import { analysePicture, beepTimes, probeFile, saturationAt } from "../analyse.ts";
import { fakeCard } from "../fake-card.ts";

type Result = {
  shape: string; outputName: string; videoCodec: string; audioCodec: string | null; fallbackNote: string | null;
  width: number; height: number; frameCount: number; durationSec: number; seconds: number; peakHeap: number | null;
  distinctSourceFrames: number[]; timing: Record<string, number>;
  film: Film; clipSizes: Record<string, { width: number; height: number }>;
};

const FRAME = 1 / FPS;

async function importFakeCard(page: Page) {
  await page.goto("/lab/import.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await page.locator("#folder").setInputFiles(fakeCard);
  await expect(page.locator("body")).toHaveAttribute("data-phase", "choosing", { timeout: 60_000 });
  await page.getByRole("button", { name: /^Copy \d+ clips$/ }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "finished", { timeout: 60_000 });
}

async function results(page: Page): Promise<Result[]> {
  return page.evaluate(() => (window as unknown as { labResults: (Result & { url: string })[] }).labResults.map(({ url: _u, ...r }) => r));
}

async function save(page: Page, shape: string, dir: string): Promise<string> {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(`#results tr[data-shape="${shape}"] a`).click(),
  ]);
  const path = `${dir}/${shape.replace(":", "x")}.mp4`;
  await download.saveAs(path);
  return path;
}

/** Checks one exported film against its plan. Returns notes for the results table. */
async function checkFilm(path: string, r: Result) {
  const probe = probeFile(path);
  const plan = timeline(r.film);
  expect(probe.videoCodec).toBe("h264");
  expect(probe.fps).toBe("30/1");
  expect([r.width, r.height]).toEqual([probe.width, probe.height]);
  // AAC where the laptop can make it. Otherwise Opus, and the page must say why.
  if (probe.audioCodec !== "aac") {
    expect(probe.audioCodec).toBe("opus");
    expect(r.fallbackNote).toContain("AAC");
  }
  // Length within one frame of the plan.
  expect(Math.abs(probe.frames - plan.frameCount)).toBeLessThanOrEqual(1);
  expect(Math.abs(probe.videoDuration - plan.durationSec)).toBeLessThanOrEqual(FRAME);

  // Every flash has a beep within one frame: start, middle and end.
  const picture = await analysePicture(path, r.film, r.clipSizes);
  const beeps = await beepTimes(path);
  const expected = plan.shots.reduce((n, s) => n + Math.ceil((s.endFrame - s.startFrame) / FPS - 0.11), 0);
  expect(picture.flashes.length).toBeGreaterThanOrEqual(expected);
  expect(beeps.length).toBe(picture.flashes.length);
  const offsets = picture.flashes.map((t) => Math.min(...beeps.map((b) => Math.abs(b - t))));
  expect(Math.max(...offsets)).toBeLessThanOrEqual(FRAME);
  expect(picture.flashes[0]).toBe(0);
  expect(picture.flashes.at(-1) ?? 0).toBeGreaterThan(plan.durationSec - 1.6);

  // The 18 fps clip shows each of its frames for one or two output frames: repeated, never blended.
  for (const [i, shot] of plan.shots.entries()) {
    if (!isClipShot(shot)) continue;
    const size = r.clipSizes[shot.clipId];
    const frames = shot.endFrame - shot.startFrame;
    const distinct = r.distinctSourceFrames[i] ?? 0;
    const seconds = frames / FPS;
    if (distinct < frames * 0.8) {
      expect(distinct).toBeGreaterThanOrEqual(Math.floor(18 * seconds));
      expect(distinct).toBeLessThanOrEqual(Math.ceil(18 * seconds) + 1);
      const c = picture.changes[i];
      expect(c && Math.abs(c.changed - (distinct - 1))).toBeLessThanOrEqual(2);
    }
    expect(size).toBeTruthy();
  }
  const analog = r.distinctSourceFrames.some((n, i) => {
    const s = plan.shots[i];
    return s ? n < (s.endFrame - s.startFrame) * 0.8 : false;
  });
  expect(analog).toBe(true);

  return { offsets, maxOffsetMs: Math.round(Math.max(...offsets) * 1000), flashes: picture.flashes.length };
}

test.skip(spawnSync("ffmpeg", ["-version"]).status !== 0, "needs ffmpeg");

test("exports all four shapes in sync, with the filter on one clip", { tag: "@full" }, async ({ page }, info) => {
  test.setTimeout(15 * 60_000);
  await importFakeCard(page);
  await page.goto("/lab/export.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await page.locator("#length").selectOption("1.5");
  await page.locator("#filter").selectOption("black-and-white");
  await page.getByRole("button", { name: "Make all four shapes" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", /done|error/, { timeout: 14 * 60_000 });
  await expect(page.locator("#status")).toHaveText("Done.");

  const all = await results(page);
  expect(all.map((r) => r.shape)).toEqual(["16:9", "9:16", "4:3", "1:1"]);
  for (const r of all) {
    const path = await save(page, r.shape, info.outputDir);
    const check = await checkFilm(path, r);
    // Filter on the first clip only: no colour in shot 1, colour in shot 2.
    expect(saturationAt(path, 0.75, r.width, r.height)).toBeLessThan(3);
    expect(saturationAt(path, 2.25, r.width, r.height)).toBeGreaterThan(30);
    info.annotations.push({
      type: "export",
      description: `${r.shape}: ${r.videoCodec}/${r.audioCodec}, ${r.frameCount} frames, took ${r.seconds.toFixed(1)} s, worst A/V offset ${check.maxOffsetMs} ms over ${check.flashes} flashes`,
    });
  }
});

// Opt in with LONG_EXPORT=1: about 5 minutes of 1080p video.
test("a 5-minute film exports without running out of memory", { tag: "@full" }, async ({ page }, info) => {
  test.skip(!process.env.LONG_EXPORT, "set LONG_EXPORT=1 to run");
  test.setTimeout(60 * 60_000);
  await importFakeCard(page);
  await page.goto("/lab/export.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await page.locator("#shape").selectOption("16:9");

  // Peak memory of every browser process, sampled from outside.
  let peakRss = 0;
  let sampling = false;
  const sample = () => {
    if (process.platform !== "win32") {
      try {
        const out = execFileSync("ps", ["-eo", "rss,args"], { encoding: "utf8" });
        const kb = out.split("\n").filter((l) => /chrom/i.test(l)).reduce((n, l) => n + Number(l.trim().split(/\s+/)[0] ?? 0), 0);
        peakRss = Math.max(peakRss, kb * 1024);
      } catch {
        /* not available here */
      }
      return;
    }
    // Windows: add up the test browser and every process under it, so Keith's own Chrome isn't counted.
    // The test browser is the one started with Playwright's temporary profile.
    if (sampling) return;
    sampling = true;
    const ps = "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,WorkingSetSize,CommandLine | ConvertTo-Json -Compress";
    execFile("powershell", ["-NoProfile", "-NonInteractive", "-Command", ps], { encoding: "utf8", maxBuffer: 256 * 2 ** 20 }, (err, out) => {
      sampling = false;
      if (err) return;
      const all = JSON.parse(out) as { ProcessId: number; ParentProcessId: number; WorkingSetSize: number; CommandLine: string | null }[];
      const tree = new Set(all.filter((p) => /playwright_chromiumdev_profile/i.test(p.CommandLine ?? "") && !all.some((q) => q.ProcessId === p.ParentProcessId && /playwright_chromiumdev_profile/i.test(q.CommandLine ?? ""))).map((p) => p.ProcessId));
      for (let grew = true; grew; ) {
        grew = false;
        for (const p of all) if (!tree.has(p.ProcessId) && tree.has(p.ParentProcessId)) (tree.add(p.ProcessId), (grew = true));
      }
      peakRss = Math.max(peakRss, all.filter((p) => tree.has(p.ProcessId)).reduce((n, p) => n + p.WorkingSetSize, 0));
    });
  };
  const timer = setInterval(sample, 1000);
  try {
    await page.getByRole("button", { name: "5-minute test" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-phase", /done|error/, { timeout: 59 * 60_000 });
  } finally {
    clearInterval(timer);
  }
  await expect(page.locator("#status")).toHaveText("Done.");
  const [r] = await results(page);
  if (!r) throw new Error("no result");
  const path = await save(page, "16:9", info.outputDir);
  const check = await checkFilm(path, r);
  expect(r.durationSec).toBe(300);
  const summary = `5-minute 16:9: took ${r.seconds.toFixed(0)} s, peak browser memory ${(peakRss / 2 ** 20).toFixed(0)} MB (all Chromium processes), page heap ${((r.peakHeap ?? 0) / 2 ** 20).toFixed(0)} MB, worst A/V offset ${check.maxOffsetMs} ms, timing ${JSON.stringify(r.timing)}`;
  info.annotations.push({ type: "export", description: summary });
  console.log(summary);
});

test("says plainly when there isn't room, and clears old films", { tag: "@full" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  await importFakeCard(page);
  await page.goto("/lab/export.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "Make My Movie" }).click();
  // About 5 minutes in CI, more when Firefox and WebKit tests run alongside.
  await expect(page.locator("#status")).toHaveText("Done.", { timeout: 7 * 60_000 });

  // Coming back clears the film made last time: it can't be saved from here any more.
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  const left = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const names: string[] = [];
    for await (const name of (root as unknown as { keys(): AsyncIterable<string> }).keys()) names.push(name);
    return names;
  });
  expect(left).not.toContain("exports");

  // Make the browser report a nearly full laptop: 1 MB free. (Chrome's own quota override
  // works on Windows but not in Linux CI, so the page's answer is replaced instead.)
  await page.evaluate(() => {
    const real = navigator.storage.estimate.bind(navigator.storage);
    navigator.storage.estimate = async () => {
      const { usage = 0 } = await real();
      return { usage, quota: usage + 1_000_000 };
    };
  });
  await page.getByRole("button", { name: "Make My Movie" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "error", { timeout: 60_000 });
  await expect(page.locator("#status")).toHaveText("There isn't enough room on this laptop to save your movie. Delete some files you don't need, then try again.");
});
