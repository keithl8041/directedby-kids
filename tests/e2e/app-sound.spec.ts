// Phase 1 sound: library sounds, voiceover and own music land in the exported film
// at the right times. The microphone is Chrome's pretend one, so no person is recorded.
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const clip = join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4"); // 8 s widescreen

/** Loudness of the film's sound in each half second, in dB (-91 is silence). */
function loudness(path: string): number[] {
  const out = execFileSync("ffmpeg", ["-v", "error", "-i", path, "-af", "asetnsamples=n=24000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-", "-f", "null", "-"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return [...out.matchAll(/RMS_level=(-?[\d.]+|-inf)/g)].map((m) => (m[1] === "-inf" ? -91 : Number(m[1])));
}

test("library sounds and voiceover play at the right times in the finished film", { tag: "@full" }, async ({ page }, info) => {
  test.setTimeout(5 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([clip]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied\. 1 added/)).toBeVisible({ timeout: 60_000 });

  // Turn the clip's own sound off, and take the end card off, so only our sounds are heard.
  await page.getByRole("button", { name: "3. Change it" }).click();
  await page.getByTestId("row").locator("button.shot").first().click();
  await page.getByRole("tab", { name: "🔈 Sound" }).click();
  await page.getByRole("button", { name: "🔈 Turn sound off" }).click();
  await page.getByRole("button", { name: "✕ Done" }).click();
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await page.getByRole("button", { name: "Take the end card off" }).click();

  // A boing at 2 s.
  await page.getByRole("tab", { name: "🎵 Sounds" }).click();
  await page.locator("#scrub").fill("2");
  await page.getByRole("button", { name: "＋ Boing" }).click();

  // Voiceover from 4 s for about 2 s, after the 3-2-1 countdown.
  await page.locator("#scrub").fill("4");
  await page.getByRole("button", { name: /Record from 0:04/ }).click();
  await expect(page.locator(".countdown")).toHaveText("3");
  await expect(page.getByText("● Recording…")).toBeVisible({ timeout: 5_000 });
  await page.waitForTimeout(2000);
  await page.getByRole("button", { name: "■ Stop" }).click();
  await expect(page.getByTestId("voiceover")).toHaveAttribute("data-phase", "idle", { timeout: 10_000 });
  await expect(page.getByTestId("placed-sounds").locator("li")).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Try that again" })).toBeVisible();

  // Own music: a short tone file made here.
  const tone = info.outputPath("tone.wav");
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=330:duration=1", tone]);
  await page.locator("#scrub").fill("7");
  await page.getByTestId("music-file").setInputFiles(tone);
  await expect(page.getByTestId("placed-sounds").locator("li")).toHaveCount(3);
  await expect(page.getByTestId("placed-sounds")).toContainText("🎵 tone");

  await page.getByRole("button", { name: "4. Premiere" }).click();
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 4 * 60_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "💾 Save my movie" }).click()]);
  const path = info.outputPath("film.mp4");
  await download.saveAs(path);

  const db = loudness(path);
  await info.attach("loudness", { body: db.map((d, i) => `${(i / 2).toFixed(1)} s: ${d.toFixed(1)} dB`).join("\n"), contentType: "text/plain" });
  const at = (sec: number) => db[Math.floor(sec * 2)] ?? -91;
  expect(at(0.5)).toBeLessThan(-60); // clip muted: silence
  expect(at(2)).toBeGreaterThan(-35); // boing
  expect(at(3.5)).toBeLessThan(-60); // silence again
  expect(Math.max(at(4.5), at(5), at(5.5))).toBeGreaterThan(-50); // voiceover from the pretend microphone
  expect(at(7)).toBeGreaterThan(-35); // own music
  expect(errors).toEqual([]);
});
