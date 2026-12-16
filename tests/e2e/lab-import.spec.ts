// Phase 0 step 2: the import rules, run in a real browser against the fake CS-8 card.
// The browser's folder window can't be driven by a test, so "From my camera" is
// given a real folder handle: a copy of the card in the page's private storage.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard, listFiles, snapshot } from "../fake-card.ts";

const FIXTURE = "/__fixture/";

/** Copies the fake card, hidden files included, into a folder in private storage. */
async function loadCardIntoBrowser(page: Page) {
  await page.route(`**${FIXTURE}**`, (route) => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname.slice(FIXTURE.length));
    return route.fulfill({ body: readFileSync(join(fakeCard, rel)), contentType: "application/octet-stream" });
  });
  await page.evaluate(async ({ files, prefix }) => {
    const root = await navigator.storage.getDirectory();
    const card = await root.getDirectoryHandle("test-camera", { create: true });
    for (const rel of files) {
      let dir = card;
      const parts = rel.split("/");
      for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part, { create: true });
      const body = await (await fetch(prefix + encodeURIComponent(rel))).arrayBuffer();
      const w = await (await dir.getFileHandle(parts[parts.length - 1] as string, { create: true })).createWritable();
      await w.write(body);
      await w.close();
    }
  }, { files: listFiles(fakeCard), prefix: FIXTURE });
}

/** Makes "From my camera" pick the card copy. Records the mode asked for. */
async function stubPicker(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { pickerModes: string[]; showDirectoryPicker: unknown };
    w.pickerModes = [];
    w.showDirectoryPicker = async (options?: { mode?: string }) => {
      w.pickerModes.push(options?.mode ?? "read");
      return (await navigator.storage.getDirectory()).getDirectoryHandle("test-camera");
    };
  });
}

/** SHA-256 of every file on the card copy, for checking nothing changed. */
async function cardHashes(page: Page): Promise<Record<string, string>> {
  return page.evaluate(async () => {
    const out: Record<string, string> = {};
    async function walk(dir: FileSystemDirectoryHandle, prefix: string) {
      for await (const entry of dir.values()) {
        if (entry.kind === "directory") await walk(entry, `${prefix}${entry.name}/`);
        else {
          const file = await entry.getFile();
          const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
          out[prefix + entry.name] = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
        }
      }
    }
    await walk(await (await navigator.storage.getDirectory()).getDirectoryHandle("test-camera"), "");
    return out;
  });
}

async function openLab(page: Page) {
  await page.goto("/lab/import.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
}

const row = (page: Page, path: string) => page.locator(`#clips tbody tr[data-path="${path}"]`);
const main = (n: number) => `DCIM/100MEDIA/MOV_${String(n).padStart(4, "0")}.MP4`;
const second = "DCIM/101MEDIA/MOV_0001.MP4";
const EXPECTED_COPIES = 11; // 13 that open, minus the repeat and the "Oops?" clip

async function chooseCamera(page: Page) {
  await page.getByRole("button", { name: "From my camera", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "choosing", { timeout: 60_000 });
}

test.describe("import from the fake camera", () => {
  test.beforeEach(async ({ page }) => {
    await openLab(page);
    await loadCardIntoBrowser(page);
    await stubPicker(page);
  });

  test("follows every phase 0 import rule", async ({ page }) => {
    const before = await cardHashes(page);
    await chooseCamera(page);

    // The folder was asked for read only.
    expect(await page.evaluate(() => (window as unknown as { pickerModes: string[] }).pickerModes)).toEqual(["read"]);

    // 12 open from the main folder, 1 from the second.
    const opened = page.locator('#clips tbody tr:not([data-status="problem"])');
    await expect(opened).toHaveCount(13);
    await expect(page.locator('#clips tbody tr:not([data-status="problem"])[data-path^="DCIM/100MEDIA/"]')).toHaveCount(12);

    // Unreadable and empty clips are named, with a reason.
    await expect(row(page, main(12))).toHaveAttribute("data-status", "problem");
    await expect(row(page, main(12))).toContainText("can't open");
    await expect(row(page, main(13))).toHaveAttribute("data-status", "problem");
    await expect(row(page, main(13))).toContainText("empty");

    // Hidden files, the bin and the text file are ignored.
    for (const path of ["DCIM/100MEDIA/._MOV_0001.MP4", ".Trashes/", "README.TXT"]) {
      await expect(page.locator(`#ignored li[data-path="${path}"]`)).toHaveCount(1);
    }
    await expect(page.locator('#clips tbody tr[data-path*="._"], #clips tbody tr[data-path*="Trashes"]')).toHaveCount(0);

    // Same footage under two names is spotted. Two different MOV_0001 clips are both kept.
    await expect(row(page, main(11))).toHaveAttribute("data-status", "repeat");
    await expect(row(page, main(11))).toContainText("Same as DCIM/100MEDIA/MOV_0003.MP4");
    await expect(row(page, main(1))).toHaveAttribute("data-status", "new");
    await expect(row(page, second)).toHaveAttribute("data-status", "new");

    // The half-second clip is "Oops?" and unticked. The 2000 date is ignored, so clips sort by name.
    await expect(row(page, main(9))).toHaveAttribute("data-status", "oops");
    await expect(row(page, main(9)).getByRole("checkbox")).not.toBeChecked();
    await expect(row(page, main(10))).toContainText("no date");
    await expect(page.locator("#ordering")).toContainText("Sorted by name");
    await expect(row(page, main(14))).toContainText("Only the start");

    // Copy, then check what landed in private storage.
    await page.getByRole("button", { name: `Copy ${EXPECTED_COPIES} clips` }).click();
    await expect(page.locator("body")).toHaveAttribute("data-phase", "finished", { timeout: 60_000 });
    await expect(page.locator("#status")).toHaveText("All copied. You can unplug the camera now. Eject it first.");
    await expect(page.locator("#library li")).toHaveCount(EXPECTED_COPIES);
    const stored = await page.evaluate(async () => {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("clips");
      const names: string[] = [];
      for await (const name of dir.keys()) names.push(name);
      return names;
    });
    expect(stored).toHaveLength(EXPECTED_COPIES);
    expect(stored.every((n) => n.endsWith(".mp4"))).toBe(true);

    // A copied clip plays.
    await page.locator("#library li").first().getByRole("button", { name: "Play" }).click();
    await expect.poll(() => page.locator("#player").evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);

    // Importing again copies nothing new.
    await page.getByRole("button", { name: "Get new clips from my camera" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-phase", "choosing", { timeout: 60_000 });
    await expect(page.locator("#status")).toHaveText("Nothing new to copy.");
    await expect(page.getByRole("button", { name: "Copy 0 clips" })).toBeDisabled();

    // The card is byte-for-byte unchanged.
    expect(await cardHashes(page)).toEqual(before);
  });

  test("keeps finished clips when the cable comes out, then carries on", async ({ page }) => {
    // Make the camera "unplug" partway through MOV_0004, once.
    await page.evaluate(() => {
      const w = window as unknown as { unplugged: boolean };
      w.unplugged = false;
      const real = FileSystemFileHandle.prototype.getFile;
      FileSystemFileHandle.prototype.getFile = async function (this: FileSystemFileHandle) {
        const file = await real.call(this);
        if (this.name !== "MOV_0004.MP4") return file;
        Object.defineProperty(file, "stream", {
          value: () => {
            const reader = File.prototype.stream.call(file).getReader();
            let sent = 0;
            return new ReadableStream<Uint8Array>({
              async pull(controller) {
                if (!w.unplugged && sent > 1_000_000) {
                  w.unplugged = true;
                  controller.error(new DOMException("The camera went away", "NotReadableError"));
                  return;
                }
                const { done, value } = await reader.read();
                if (done) controller.close();
                else {
                  sent += value.byteLength;
                  controller.enqueue(value);
                }
              },
            });
          },
        });
        return file;
      };
    });

    await chooseCamera(page);
    await page.getByRole("button", { name: `Copy ${EXPECTED_COPIES} clips` }).click();
    await expect(page.locator("body")).toHaveAttribute("data-phase", "interrupted", { timeout: 60_000 });
    await expect(page.locator("#status")).toContainText("3 clips are safe");
    await expect(page.locator("#library li")).toHaveCount(3);

    // No partial file is left behind.
    const leftovers = await page.evaluate(async () => {
      const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("clips");
      const names: string[] = [];
      for await (const name of dir.keys()) names.push(name);
      return names.filter((n) => n.endsWith(".part"));
    });
    expect(leftovers).toEqual([]);

    await page.getByRole("button", { name: "Carry on" }).click();
    await expect(page.locator("body")).toHaveAttribute("data-phase", "finished", { timeout: 60_000 });
    await expect(page.locator("#library li")).toHaveCount(EXPECTED_COPIES);
  });

  test("returns to the start without an error when the camera has gone", async ({ page }) => {
    await chooseCamera(page);
    await page.evaluate(async () => (await navigator.storage.getDirectory()).removeEntry("test-camera", { recursive: true }));
    await page.getByRole("button", { name: "Get new clips from my camera" }).click();
    await expect(page.locator("#status")).toContainText("We can't find the camera");
  });
});

test("a folder chosen with the laptop's file picker follows the same rules", async ({ page }) => {
  const before = snapshot(fakeCard);
  await openLab(page);
  await page.locator("#folder").setInputFiles(fakeCard);
  await expect(page.locator("body")).toHaveAttribute("data-phase", "choosing", { timeout: 60_000 });
  await expect(page.locator('#clips tbody tr:not([data-status="problem"])')).toHaveCount(13);
  await expect(page.locator('#clips tbody tr[data-path$="MOV_0011.MP4"]')).toHaveAttribute("data-status", "repeat");
  await page.getByRole("button", { name: `Copy ${EXPECTED_COPIES} clips` }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "finished", { timeout: 60_000 });
  await expect(page.locator("#status")).toHaveText("All copied.");
  expect(snapshot(fakeCard)).toEqual(before);
});
