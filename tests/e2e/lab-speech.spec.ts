// Phase 0 step 5: speech to text on the synthetic noisy clip, in a worker, on the processor.
// Needs fake-speech/ (scripts/make-speech-clip.sh, needs espeak-ng) and the tiny model
// in models/ (node scripts/fetch-models.ts --model tiny --device wasm).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { repoRoot } from "../fake-card.ts";

const clipDir = join(repoRoot, "fake-speech");
const modelDir = join(repoRoot, "models", "models", "onnx-community", "whisper-tiny.en");

test.skip(!existsSync(join(clipDir, "speech.mp4")), "Run scripts/make-speech-clip.sh first (needs espeak-ng).");
test.skip(!existsSync(modelDir), "Run node scripts/fetch-models.ts --model tiny --device wasm first.");

type Line = { startSec: number; endSec: number; text: string };
type Expected = { text: string; start: number; end: number };

const words = (s: string) => s.toLowerCase().replace(/[^a-z' ]/g, " ").split(/\s+/).filter(Boolean);

test("turns the noisy clip into timed lines, without sending the sound anywhere", async ({ page, context }) => {
  test.setTimeout(240_000);
  const expected = JSON.parse(readFileSync(join(clipDir, "lines.json"), "utf8")) as Expected[];
  const offsite: string[] = [];
  context.on("request", (r) => {
    const url = new URL(r.url());
    if (url.hostname !== "localhost" && url.protocol !== "blob:" && url.protocol !== "data:") offsite.push(r.url());
  });

  await page.goto("/lab/import.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await page.locator("#folder").setInputFiles(clipDir);
  await expect(page.locator("body")).toHaveAttribute("data-phase", "choosing", { timeout: 60_000 });
  await page.getByRole("button", { name: /^Copy 1 clip/ }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "finished", { timeout: 60_000 });

  await page.goto("/lab/speech.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "1");
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  await page.locator("#model").selectOption("tiny");
  await page.locator("#device").selectOption("wasm");
  await page.getByRole("button", { name: "Get the speech model" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "loaded", { timeout: 120_000 });
  await page.getByRole("button", { name: "Turn speech into words" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "done", { timeout: 120_000 });

  const result = await page.evaluate(() => (window as unknown as { labSpeech: { results: { threads: number; lines: Line[]; durationSec: number }[] } }).labSpeech.results[0]);
  if (!result) throw new Error("no result");
  // Shown in the report if anything below fails, since models can hear differently on other machines.
  const transcript = result.lines.map((l) => `${l.startSec}-${l.endSec} ${l.text}`).join("\n");
  await test.info().attach("transcript", { body: transcript, contentType: "text/plain" });
  console.log(transcript);
  expect(result.threads).toBeGreaterThan(1); // cross-origin isolation lets it use threads
  expect(result.durationSec).toBeCloseTo(24.5, 0);
  expect(result.lines.length).toBeGreaterThanOrEqual(3);

  // Each line's times stay inside the clip and in order.
  let last = 0;
  for (const l of result.lines) {
    expect(l.startSec).toBeGreaterThanOrEqual(last - 0.01);
    expect(l.endSec).toBeGreaterThanOrEqual(l.startSec);
    expect(l.endSec).toBeLessThanOrEqual(result.durationSec);
    last = l.startSec;
  }

  // The tiny model gets some words wrong, so ask only that most words are heard,
  // and that the key line ("found him") is found near the right time.
  const heard = new Set(words(result.lines.map((l) => l.text).join(" ")));
  const said = expected.flatMap((e) => words(e.text));
  const caught = said.filter((w) => heard.has(w)).length / said.length;
  expect(caught).toBeGreaterThan(0.6);
  const found = expected.find((e) => e.text.startsWith("Found him"));
  const foundLines = result.lines.filter((l) => /found him/i.test(l.text));
  expect(foundLines.length, "the key line is heard").toBeGreaterThan(0);
  // The tiny model's times drift: on some runs (it uses threads) the whole transcript comes out
  // squeezed by several seconds. So check order, and only roughly when: "found him" comes after
  // the slide and before the end, within 5 s of when it was said.
  if (found) {
    const at = (re: RegExp) => result.lines.find((l) => re.test(l.text))?.startSec;
    const slide = at(/slide/i);
    const end = at(/the end/i);
    const ordered = foundLines.some((l) => (slide === undefined || l.startSec > slide) && (end === undefined || l.startSec < end));
    expect(ordered, `"found him" comes after the slide (${slide}) and before the end (${end})`).toBe(true);
    expect(foundLines.some((l) => Math.abs(l.startSec - found.start) < 5), `"found him" within 5 s of ${found.start} s`).toBe(true);
  }

  // Lines show as text, and clicking one moves the video there.
  await expect(page.locator("#lines button.line")).toHaveCount(result.lines.length);
  await page.locator("#lines button.line", { hasText: /found him/i }).click();
  await expect.poll(() => page.locator("#player").evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(10);

  expect(offsite).toEqual([]);
});
