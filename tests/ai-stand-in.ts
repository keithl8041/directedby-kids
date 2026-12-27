// The AI helper's stand-in for browser tests: Claude is replaced, so nothing is spent and the
// requests can be checked. Shared by app-ai.spec.ts and app-slow.spec.ts.
import { join } from "node:path";
import { expect, type Page, type Route } from "@playwright/test";
import { fakeCard } from "./fake-card.ts";

export const KEY = "sk-ant-api03-TEST-ONLY-not-a-real-key-0123456789";
const media = join(fakeCard, "DCIM", "100MEDIA");
// In the film's clip list these become c1, c2 and c3 for the AI.
export const clips = ["MOV_0001.MP4", "MOV_0002.MP4", "MOV_0004.MP4"].map((f) => join(media, f));
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

export const plan = {
  storySummary: "A rainbow card goes looking for its friend and finds it.",
  safetyMessage: "",
  shots: [
    { clipId: "c2", inSec: 1, outSec: 4, section: "beginning", reason: "Shows the tall card first" },
    { clipId: "c1", inSec: 2, outSec: 6, section: "end", filterId: "sunny", reason: "A happy ending" },
  ],
  titles: [{ text: "The Rainbow Hunt", styleId: "fun", beforeShot: 0, seconds: 3 }],
  sounds: [
    { soundId: "music-happy", startSec: 0, volume: 0.5, reason: "Cheerful" },
    { soundId: "sparkle", startSec: 6, volume: 1, reason: "The finding moment" },
  ],
  narration: [],
  unused: [{ clipId: "c3", reason: "The square one repeats the others" }],
  filmMore: [],
};

/** Three stories from the clips (backlog B27). Each round of "3 more" numbers them on. */
export const pitchSet = (round = 0) => ({
  safetyMessage: "",
  pitches: [
    { emoji: "🌈", title: round ? `Rainbow Hunt ${round + 1}` : "The Rainbow Hunt", start: "A tall card looks around.", middle: "It sets off to find its friend.", end: "The two cards meet at last.", clipIds: ["c2", "c1"] },
    { emoji: "🕵️", title: round ? `Card Mystery ${round + 1}` : "The Card Mystery", start: "A square card has gone.", middle: "The clues lead outside.", end: "It was hiding all along!", clipIds: ["c3", "c1"] },
    { emoji: "🎉", title: round ? `Card Party ${round + 1}` : "The Card Party", start: "Everyone gets ready.", middle: "The cards line up.", end: "Hooray, it's a party!", clipIds: ["c1", "c2", "c3"] },
  ],
});

export type Sent = { url: string; auth: string | null; body: string };

/** Whether a request to the AI was for story pitches, not the film. */
export const isPitch = (s: Sent) => s.body.includes("Pitch three stories.");
/** The requests for the film itself. */
export const filmRequests = (sent: Sent[]) => sent.filter((s) => s.url.endsWith("/v1/messages") && !isPitch(s));

export async function standIn(page: Page, sent: Sent[], thinkMs = 0) {
  await page.route("https://api.anthropic.com/**", async (route: Route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const one: Sent = { url: req.url(), auth: (await req.allHeaders()).authorization ?? null, body: req.postData() ?? "" };
    sent.push(one);
    const path = new URL(req.url()).pathname;
    const answer = isPitch(one) ? pitchSet(sent.filter(isPitch).length - 1) : plan;
    const json = path === "/v1/messages"
      ? {
          id: "msg_test", type: "message", role: "assistant", model: "claude-sonnet-5-5",
          content: [{ type: "text", text: JSON.stringify(answer) }], stop_reason: "end_turn", stop_sequence: null,
          usage: { input_tokens: 8000, output_tokens: 1000 },
        }
      : { data: [], has_more: false };
    if (path === "/v1/messages" && thinkMs) await new Promise((r) => setTimeout(r, thinkMs));
    return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(json) }).catch(() => undefined);
  });
}

/** Marks the pictures as already checked on this laptop, so a test can go straight to the AI. */
export const picturesChecked = (page: Page) => page.evaluate(() => new Promise<void>((resolve, reject) => {
  const open = indexedDB.open("directedby-kids");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction("settings", "readwrite");
    tx.objectStore("settings").put(true, "aiPicturesChecked");
    tx.oncomplete = () => {
      open.result.close();
      resolve();
    };
  };
}));

export async function switchOnAi(page: Page, { checked = true } = {}) {
  await page.goto("/");
  await page.getByRole("button", { name: "✨ The AI helper" }).click();
  await expect(page.getByRole("heading", { name: "For grown-ups: the AI helper" })).toBeVisible();
  await page.getByLabel("API key").fill(KEY);
  await page.getByRole("button", { name: "Check and switch on" }).click();
  await expect(page.getByTestId("key-status")).toHaveText("The key works. The AI helper is on.");
  if (checked) await picturesChecked(page);
  await page.getByRole("button", { name: "← My films" }).click();
}

/**
 * ✨ Watch my clips, then pick a story (backlog B27): the first card unless another is named.
 */
export async function pickStory(page: Page, title = "Rainbow Hunt") {
  await page.getByRole("button", { name: "✨ Watch my clips" }).click();
  const card = page.getByRole("button", { name: new RegExp(title) });
  await expect(card).toBeVisible({ timeout: 120_000 });
  await card.click();
  await expect(page.getByLabel(/Change any words you like/)).toBeVisible();
}

export async function newFilm(page: Page, files: string[]) {
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles(files);
  await page.getByRole("button", { name: `Copy ${files.length} ${files.length === 1 ? "clip" : "clips"}` }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Next: tell your story →" }).click();
}
