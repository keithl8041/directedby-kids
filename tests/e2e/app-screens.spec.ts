// Screenshots of every screen, for checking by eye that they're clean and consistent (backlog B0).
// Not a test of behaviour, and skipped unless asked for:
//   SCREENS=before npx playwright test --project=app app-screens
// Pictures go to screens/<SCREENS>/<width>/ (git-ignored). Claude is a stand-in, so nothing is spent.
import { join } from "node:path";
import { test, type Page, type Route } from "@playwright/test";
import { fakeCard, repoRoot } from "../fake-card.ts";

const label = process.env.SCREENS;
const media = join(fakeCard, "DCIM", "100MEDIA");
const clips = ["MOV_0001.MP4", "MOV_0002.MP4", "MOV_0004.MP4"].map((f) => join(media, f));
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const plan = {
  storySummary: "A rainbow card goes looking for its friend and finds it.",
  safetyMessage: "",
  shots: [
    { clipId: "c2", inSec: 1, outSec: 4, section: "beginning", reason: "Shows the tall card first" },
    { clipId: "c1", inSec: 2, outSec: 6, section: "end", filterId: "sunny", reason: "A happy ending" },
  ],
  titles: [{ text: "The Rainbow Hunt", styleId: "fun", beforeShot: 0, seconds: 3 }],
  sounds: [{ soundId: "music-happy", startSec: 0, volume: 0.5, reason: "Cheerful" }],
  narration: [],
  unused: [{ clipId: "c3", reason: "The square one repeats the others" }],
  filmMore: [],
};

const WIDTHS = [
  { width: 1366, height: 768 },
  { width: 1024, height: 768 },
  { width: 800, height: 900 },
  { width: 390, height: 844 },
];

async function standIn(page: Page) {
  await page.route("https://api.anthropic.com/**", async (route: Route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const isMessage = new URL(route.request().url()).pathname === "/v1/messages";
    await new Promise((r) => setTimeout(r, isMessage ? 6000 : 0));
    const json = isMessage
      ? { id: "msg_test", type: "message", role: "assistant", model: "claude-sonnet-5-5", content: [{ type: "text", text: JSON.stringify(plan) }],
          stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 8000, output_tokens: 1000 } }
      : { data: [], has_more: false };
    return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(json) });
  });
}

for (const size of WIDTHS) {
  test(`screens at ${size.width}`, async ({ page }) => {
    test.skip(!label, "set SCREENS=<label> to take screenshots");
    test.setTimeout(4 * 60_000);
    await page.setViewportSize(size);
    const dir = join(repoRoot, "screens", label ?? "", String(size.width));
    let n = 0;
    const shot = async (name: string) => {
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(dir, `${String(++n).padStart(2, "0")}-${name}.png`), fullPage: true });
    };
    await standIn(page);

    await page.goto("/");
    await shot("films-empty");
    if (size.width < 600) return; // phones get one screen

    await page.getByRole("button", { name: "✨ The AI helper" }).click();
    await shot("ai-setup-off");
    await page.getByLabel("API key").fill("not-a-key");
    await page.route("https://api.anthropic.com/v1/models**", (r) => r.fulfill({ status: 401, headers: { ...cors, "content-type": "application/json" },
      body: JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }) }));
    await page.getByRole("button", { name: /Check and switch on/ }).click();
    await page.getByTestId("key-status").waitFor();
    await shot("ai-setup-bad-key");
    await page.unroute("https://api.anthropic.com/v1/models**");
    await page.getByLabel("API key").fill("sk-ant-api03-TEST-ONLY-not-a-real-key-0123456789");
    await page.getByRole("button", { name: /Check and switch on/ }).click();
    await page.getByTestId("key-status").waitFor();
    await shot("ai-setup-on");
    await page.getByRole("button", { name: /My films/ }).click();

    await page.getByRole("button", { name: /Make a new film/ }).click();
    await page.getByRole("button", { name: /Use my clips/ }).click();
    await shot("clips-empty");
    await page.getByTestId("files").setInputFiles(clips);
    await page.getByRole("button", { name: /^Copy \d+ clips?$/ }).waitFor();
    await shot("clips-chosen");
    await page.getByRole("button", { name: /^Copy \d+ clips?$/ }).click();
    await page.getByText(/All copied/).waitFor({ timeout: 60_000 });
    await shot("clips-done");

    await page.getByRole("button", { name: /Next: tell your story/ }).click();
    const noListen = page.getByTestId("listen-ask").getByRole("button", { name: /No, just look/ });
    if (await noListen.isVisible()) await noListen.click();
    await page.getByRole("button", { name: "✏️ I'll tell my own story" }).click();
    await page.locator("#story").fill("A rainbow goes looking for its best friend.");
    await shot("story-ready");
    await page.getByRole("button", { name: /Make my film/ }).click();
    await page.getByTestId("making-film").waitFor();
    await page.locator('[data-crew="editor"][data-state="working"]').waitFor({ timeout: 60_000 });
    await shot("story-making");
    await page.getByTestId("ai-film").waitFor({ timeout: 120_000 });
    await shot("story-ai-film");
    await page.getByRole("button", { name: /Use this film/ }).click();
    await shot("change-cut");
    await page.getByTestId("row").locator("button.shot").nth(1).click();
    await shot("change-cut-part");
    await page.getByRole("button", { name: "✕ Done" }).click();
    await page.getByRole("tab", { name: /Look/ }).click();
    await shot("change-look");
    await page.getByRole("tab", { name: /Words/ }).click();
    await shot("change-words");
    await page.getByRole("tab", { name: /Sounds/ }).click();
    await shot("change-sounds");
    await page.getByRole("button", { name: /Premiere/ }).click();
    await shot("premiere-ready");
    await page.getByRole("button", { name: /Make My Movie/ }).click();
    await page.getByTestId("made").waitFor({ timeout: 120_000 });
    await shot("premiere-done");

    await page.getByRole("button", { name: /My films/ }).click();
    await shot("films-one");
  });
}
