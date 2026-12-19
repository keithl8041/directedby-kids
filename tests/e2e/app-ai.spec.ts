// The AI-first flow: clips, a typed story, Make my film, then change anything.
// Claude is replaced by a stand-in, so nothing is spent and the requests can be checked.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page, type Route } from "@playwright/test";
import { fakeCard, repoRoot } from "../fake-card.ts";

const KEY = "sk-ant-api03-TEST-ONLY-not-a-real-key-0123456789";
const media = join(fakeCard, "DCIM", "100MEDIA");
// In the film's clip list these become c1, c2 and c3 for the AI.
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
  sounds: [
    { soundId: "music-happy", startSec: 0, volume: 0.5, reason: "Cheerful" },
    { soundId: "sparkle", startSec: 6, volume: 1, reason: "The finding moment" },
  ],
  narration: [],
  unused: [{ clipId: "c3", reason: "The square one repeats the others" }],
  filmMore: [],
};

type Sent = { url: string; auth: string | null; body: string };

async function standIn(page: Page, sent: Sent[], thinkMs = 0) {
  await page.route("https://api.anthropic.com/**", async (route: Route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    sent.push({ url: req.url(), auth: (await req.allHeaders()).authorization ?? null, body: req.postData() ?? "" });
    const path = new URL(req.url()).pathname;
    const json = path === "/v1/messages"
      ? {
          id: "msg_test", type: "message", role: "assistant", model: "claude-sonnet-5-5",
          content: [{ type: "text", text: JSON.stringify(plan) }], stop_reason: "end_turn", stop_sequence: null,
          usage: { input_tokens: 8000, output_tokens: 1000 },
        }
      : { data: [], has_more: false };
    if (path === "/v1/messages" && thinkMs) await new Promise((r) => setTimeout(r, thinkMs));
    return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(json) }).catch(() => undefined);
  });
}

async function switchOnAi(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "✨ The AI helper" }).click();
  await expect(page.getByRole("heading", { name: "For grown-ups: the AI helper" })).toBeVisible();
  await page.getByLabel("API key").fill(KEY);
  await page.getByRole("button", { name: "Check and switch on" }).click();
  await expect(page.getByTestId("key-status")).toHaveText("The key works. The AI helper is on.");
  await page.getByRole("button", { name: "← My films" }).click();
}

async function newFilm(page: Page, files: string[]) {
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByTestId("files").setInputFiles(files);
  await page.getByRole("button", { name: `Copy ${files.length} ${files.length === 1 ? "clip" : "clips"}` }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Next: tell your story →" }).click();
}

test("the AI helper makes the film from clips and a story; the directors keep it, then change it", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page);
  await newFilm(page, clips);

  // The directors' names go on the end card. They must never be sent.
  await page.getByRole("button", { name: "3. Change it" }).click();
  await page.getByRole("tab", { name: "🔤 Words" }).click();
  await page.locator("#names").fill("Zelda Quokka");
  await page.getByText("The film crew (if you like)").click();
  await page.getByLabel("🎥 Camera").fill("Wombat Jones");
  await page.getByRole("button", { name: "2. Story" }).click();

  await page.getByRole("button", { name: "I'll write it myself" }).click();
  await page.locator("#story").fill("A rainbow goes looking for its best friend.");
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByTestId("ai-film")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("ai-summary")).toHaveText(plan.storySummary);
  // The storyboard: parts under Beginning and End, each with the AI's reason; the left-out clip faded.
  const board = page.getByTestId("storyboard");
  await expect(board.getByRole("region", { name: "Beginning" })).toContainText("Shows the tall card first");
  await expect(board.getByRole("region", { name: "End" })).toContainText("A happy ending");
  await expect(board.getByTestId("board-left-out")).toContainText("The square one repeats the others");

  // Nothing has changed yet: the directors decide.
  await page.getByRole("button", { name: "✅ Use this film" }).click();
  await expect(page.getByRole("button", { name: "3. Change it" })).toHaveAttribute("aria-current", "step");
  const row = page.getByTestId("row").locator("button.shot");
  await expect(row).toHaveCount(3); // title + 2 parts
  await expect(row.first()).toContainText("The Rainbow Hunt");
  await expect(page.getByTestId("not-used")).toContainText("AI helper: The square one repeats the others");

  // Undo takes the whole AI film back in one step; Redo brings it back.
  await page.getByRole("button", { name: "↶ Undo" }).click();
  await expect(row).toHaveCount(3); // the three clips in order, as imported
  await expect(row.first()).not.toContainText("The Rainbow Hunt");
  await page.getByRole("button", { name: "↷ Redo" }).click();
  await expect(row.first()).toContainText("The Rainbow Hunt");

  // Change a part the AI made: slow the second one down.
  await row.nth(2).click();
  await expect(page.getByText("AI helper: A happy ending")).toBeVisible();
  await page.getByRole("tab", { name: "🐢 Speed" }).click();
  await page.getByRole("button", { name: "🐢 Slow motion" }).click();
  await expect(page.getByText("This part plays for 8.0 s.")).toBeVisible();
  // The film strip marks it as changed, and the AI's version is one tap away (and one Undo back).
  const changedCard = row.filter({ hasText: "✏" });
  await expect(changedCard).toHaveCount(1);
  await expect(changedCard).toContainText("A happy ending");
  await page.getByRole("button", { name: "↺ Go back to the AI's version" }).click();
  await expect(row.filter({ hasText: "✏" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "↺ Go back to the AI's version" })).toHaveCount(0);
  await page.getByRole("button", { name: "↶ Undo" }).click();
  await expect(changedCard).toHaveCount(1);
  // Each part shows the AI's reason, under the AI's Beginning and End.
  await expect(row.nth(1)).toContainText("Shows the tall card first");
  await expect(page.getByTestId("row")).toContainText("Beginning");
  await expect(page.getByTestId("row")).toContainText("End");

  // The film: 3 s title + 3 s + 8 s + 5 s credits (4 s, and a second for the camera crew).
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await expect(page.getByText("Your film is 0:19 long.")).toBeVisible();

  // What was sent: the key only as Anthropic's auth, the story, stills, sound notes,
  // short clip IDs. No file names, no directors' names, no video.
  const toClaude = sent.filter((s) => s.url.endsWith("/v1/messages"));
  expect(toClaude).toHaveLength(1);
  const body = toClaude[0]?.body ?? "";
  expect(toClaude[0]?.auth).toBe(`Bearer ${KEY}`);
  expect(body).toContain("A rainbow goes looking for its best friend.");
  expect(body).toContain("Clip c1: speech not checked.");
  expect(body).toContain("image/jpeg");
  expect(body).toContain("music-happy");
  expect(body).not.toContain("MOV_0001");
  expect(body).not.toContain("Zelda");
  expect(body).not.toContain("Quokka");
  expect(body).not.toContain("Wombat");
  expect(body).not.toMatch(/ftypisom|ftypmp42|AAAAIGZ0eXBpc29t/);
  for (const s of sent) expect(s.url).not.toContain(KEY);
  expect(errors).toEqual([]);
});

test("storage full while making the film: says how to make room, not 'something went wrong'", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page);
  await newFilm(page, clips);
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await expect(page.getByTestId("listen-ask")).toHaveCount(0);
  // From now on, the browser's storage refuses anything new, as it does when full.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<typeof put>) {
      if (this.name === "settings") throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByText(/out of room for films\. A grown-up can make room on the My films page/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Something went wrong/)).toHaveCount(0);
});

test("with no key, the directors make it themselves", async ({ page }) => {
  await page.goto("/");
  await newFilm(page, clips.slice(0, 1));
  await expect(page.getByText("The AI helper isn't switched on.")).toBeVisible();
  await page.getByRole("button", { name: "Make it myself" }).click();
  await expect(page.getByTestId("row").locator("button.shot")).toHaveCount(1);
});

const speechClip = join(repoRoot, "fake-speech", "speech.mp4");
const baseModel = join(repoRoot, "models", "models", "onnx-community", "whisper-base.en");

test("listening: what's said in a clip is sent as text", async ({ page }) => {
  test.skip(!existsSync(speechClip) || !existsSync(baseModel), "needs fake-speech/ and the base model in models/");
  test.setTimeout(5 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page);
  await newFilm(page, [speechClip]);
  await page.getByTestId("listen-ask").getByRole("button", { name: "Yes, listen too" }).click();
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  // "Yes" starts the download in the background (backlog B21), so from this test's fast model host
  // the crew may never show a download message: what matters is the words reaching the AI.
  // The stand-in's plan names clips this film doesn't have, so the AI's answer is refused: that's fine here.
  await expect(page.getByText(/AI's plan didn't make sense|Here's your film/)).toBeVisible({ timeout: 4 * 60_000 });
  const body = sent.find((s) => s.url.endsWith("/v1/messages"))?.body ?? "";
  expect(body.toLowerCase()).toContain("footprints in the sand");
  expect(body).toMatch(/Clip c1: \d/);

  // A second film gets the listening tool from the browser: nothing is fetched from the model host.
  const fetched: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/model-host/")) fetched.push(r.url());
  });
  await page.getByRole("button", { name: "← My films" }).click();
  await newFilm(page, [clips[0] as string]);
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByText(/AI's plan didn't make sense|Here's your film/)).toBeVisible({ timeout: 4 * 60_000 });
  expect(fetched).toEqual([]);
});

test("once listening is agreed to, the listening tool downloads in the background, before Make my film", async ({ page }) => {
  test.skip(!existsSync(baseModel), "needs the base model in models/");
  test.setTimeout(4 * 60_000);
  const started: string[] = [];
  const finished: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/model-host/")) started.push(r.url());
  });
  const settled = (r: { url: () => string }) => {
    if (r.url().includes("/model-host/")) finished.push(r.url());
  };
  page.on("requestfinished", settled);
  page.on("requestfailed", settled);
  await standIn(page, []);
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 1));
  // Not agreed to yet: nothing is downloaded.
  await page.waitForTimeout(500);
  expect(started).toEqual([]);
  await page.getByTestId("listen-ask").getByRole("button", { name: "Yes, listen too" }).click();
  // It downloads by itself while the directors answer the questions...
  await expect.poll(() => started.length, { timeout: 30_000 }).toBeGreaterThan(0);
  await expect.poll(() => finished.length === started.length, { timeout: 3 * 60_000 }).toBe(true);
  await page.waitForTimeout(1000);
  // ...so Make my film doesn't download it.
  const before = started.length;
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByText(/AI's plan didn't make sense|Here's your film/)).toBeVisible({ timeout: 2 * 60_000 });
  expect(started.length).toBe(before);
  await expect(page.getByText("Downloading the listening tool. This only happens once")).toHaveCount(0);
});

test("🎤 say a story answer: the words go in the box, to change or use", async ({ page }) => {
  test.skip(!existsSync(speechClip) || !existsSync(baseModel), "needs fake-speech/ and the base model in models/");
  test.setTimeout(4 * 60_000);
  // The microphone hears the speech clip: "Hello! Welcome to our film about the missing teddy bear." first.
  await page.route("**/test-microphone.mp4", (route) => route.fulfill({ path: speechClip, contentType: "video/mp4" }));
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const sound = await ctx.decodeAudioData(await (await fetch("/test-microphone.mp4")).arrayBuffer());
      const source = new AudioBufferSourceNode(ctx, { buffer: sound });
      const out = ctx.createMediaStreamDestination();
      source.connect(out);
      source.start();
      return out.stream;
    };
  });
  await standIn(page, []);
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 1));
  // Not offered until listening is agreed to and the listening tool is here.
  await expect(page.getByTestId("say-answer")).toHaveCount(0);
  await page.getByTestId("listen-ask").getByRole("button", { name: "Yes, listen too" }).click();
  await page.getByRole("button", { name: "Mystery" }).click();
  const say = page.getByRole("button", { name: "🎤 Say it instead" });
  await expect(say).toBeVisible({ timeout: 2 * 60_000 });
  await say.click();
  await expect(page.getByTestId("say-answer")).toContainText("Say your answer, then press Stop.");
  await page.waitForTimeout(6000);
  await page.getByRole("button", { name: "⏹ Stop" }).click();
  const box = page.getByLabel("Or type your own:");
  // The robot voice's "teddy bear" can come out as other words, so check the start.
  await expect(box).toHaveValue(/welcome to our film/i, { timeout: 60_000 });
  // Their words, to change if they like, then use.
  await box.fill("Teddy");
  await page.getByRole("button", { name: "✓ Use my words" }).click();
  await expect(page.getByRole("complementary", { name: /Your story/ })).toContainText("Starring Teddy as the detective.");
});

test("🎤 says so plainly when it hears no words, and when the microphone isn't allowed", async ({ page }) => {
  test.skip(!existsSync(baseModel), "needs the base model in models/");
  test.setTimeout(4 * 60_000);
  // First the microphone hears only silence; then the browser refuses it.
  await page.addInitScript(() => {
    let asked = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      if (++asked > 1) throw new DOMException("Not allowed", "NotAllowedError");
      const ctx = new AudioContext();
      return ctx.createMediaStreamDestination().stream;
    };
  });
  await standIn(page, []);
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 1));
  await page.getByTestId("listen-ask").getByRole("button", { name: "Yes, listen too" }).click();
  await page.getByRole("button", { name: "Mystery" }).click();
  const say = page.getByRole("button", { name: "🎤 Say it instead" });
  await expect(say).toBeVisible({ timeout: 2 * 60_000 });
  const status = page.getByTestId("say-answer");

  await say.click();
  await page.waitForTimeout(2000);
  await page.getByRole("button", { name: "⏹ Stop" }).click();
  await expect(status).toContainText("We didn't hear any words.", { timeout: 60_000 });
  await expect(page.getByLabel("Or type your own:")).toHaveValue("");

  await say.click();
  await expect(status).toContainText("We can't hear the microphone.");
  // Typing still works.
  await page.getByLabel("Or type your own:").fill("Our cat");
  await page.getByRole("button", { name: "✓ Use my words" }).click();
  await expect(page.getByRole("complementary", { name: /Your story/ })).toContainText("Starring Our cat as the detective.");
});

test("Stop while the listening tool downloads goes straight back to the story", async ({ page }) => {
  test.skip(!existsSync(baseModel), "needs the base model in models/");
  test.setTimeout(2 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  // The model host never finishes sending.
  await page.context().route("**/model-host/**", () => new Promise(() => undefined));
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 1));
  await page.getByTestId("listen-ask").getByRole("button", { name: "Yes, listen too" }).click();
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByText("Downloading the listening tool. This only happens once")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: /Stop/ }).click();
  await expect(page.getByRole("button", { name: "✨ Make my film" })).toBeVisible({ timeout: 5_000 });
  expect(sent.filter((s) => s.url.endsWith("/v1/messages"))).toEqual([]);
});

test("story questions: tap, type, skip and go back; the answers become the story that's sent", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 2));
  const soFar = page.getByRole("complementary", { name: /Your story/ });

  await page.getByRole("button", { name: "Mystery" }).click();
  // 1: tap an answer, and the next question comes by itself.
  await expect(page.getByRole("heading", { name: /Who's the detective\?/ })).toBeVisible();
  await page.getByRole("button", { name: "Me", exact: true }).click();
  await expect(page.getByRole("heading", { name: /What goes missing\?/ })).toBeVisible();
  await expect(soFar).toContainText("Starring me as the detective.");
  // 2: type their own.
  await page.getByLabel("Or type your own:").fill("Biscuit the hamster");
  await page.getByRole("button", { name: "✓ Use my words" }).click();
  await expect(soFar).toContainText("Something goes missing: Biscuit the hamster!");
  // 3: skip it.
  await expect(page.getByRole("heading", { name: /What's the first clue\?/ })).toBeVisible();
  await page.getByRole("button", { name: "Skip →" }).click();
  // 4: back to 3, and answer it after all.
  await expect(page.getByRole("heading", { name: /Where is it found\?/ })).toBeVisible();
  await page.getByRole("button", { name: "← Last question" }).click();
  await page.getByRole("button", { name: "A trail of crumbs" }).click();
  await expect(page.getByRole("heading", { name: /Where is it found\?/ })).toBeVisible();
  await page.getByRole("button", { name: "Skip →" }).click();
  await page.getByRole("button", { name: "Skip →" }).click();
  await expect(page.getByRole("heading", { name: "🎉 That's your story!" })).toBeVisible();
  const story = "A mystery film. Starring me as the detective. Something goes missing: Biscuit the hamster! The first clue: a trail of crumbs.";
  await expect(soFar.getByRole("listitem")).toHaveCount(3);

  // Change one bit from the story itself.
  await soFar.getByRole("button", { name: /Change: Starring me/ }).click();
  await expect(page.getByRole("heading", { name: /Who's the detective\?/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Me", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Skip →" }).click();
  await page.getByRole("button", { name: "Skip →" }).click();
  await page.getByRole("button", { name: "Skip →" }).click();
  await page.getByRole("button", { name: "Skip →" }).click();
  await page.getByRole("button", { name: "Skip →" }).click();

  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByText(/AI's plan didn't make sense|Here's your film/)).toBeVisible({ timeout: 120_000 });
  const body = sent.find((s) => s.url.endsWith("/v1/messages"))?.body ?? "";
  expect(body).toContain(story);
  expect(body).not.toContain("___");

  // The answers are kept with the film.
  const changeStory = page.getByRole("button", { name: "✏️ Change my story" });
  if (await changeStory.isVisible()) await changeStory.click();
  await page.getByRole("button", { name: "← My films" }).click();
  await page.getByRole("button", { name: /Open/ }).first().click();
  await page.getByRole("button", { name: /2\. Story/ }).click();
  await expect(page.getByRole("complementary", { name: /Your story/ })).toContainText("Biscuit the hamster");
});

test("🔊 reads each story question with its answers, for children who can't read them yet", async ({ page }) => {
  // A stand-in for the browser's voice that writes down what it was asked to say.
  await page.addInitScript(() => {
    const said: string[] = [];
    (window as unknown as { said: string[] }).said = said;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, value: class { constructor(public text: string) {} } });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [{ name: "Stand-in", lang: "en-GB", localService: true, default: true, voiceURI: "stand-in" }],
        speak: (u: { text: string }) => said.push(u.text), cancel: () => undefined, addEventListener: () => undefined, speaking: false,
      },
    });
  });
  const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said.at(-1));
  await standIn(page, []);
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 1));
  const questions = page.locator(".story-questions");
  await questions.getByRole("button", { name: "Read this out loud" }).click();
  expect(await said()).toBe("What kind of film is it? Mystery, Adventure, Silly, Pet star, Hero, Party. Or Surprise me, or I'll write it myself.");
  await page.getByRole("button", { name: "Mystery" }).click();
  await questions.getByRole("button", { name: "Read this out loud" }).click();
  expect(await said()).toBe("Who's the detective? Me, My brother, My sister, My friend, Our dog, My teddy. Or type your own.");
});

test("while the AI helper works, the crew shows the pictures it takes and what each crew is doing", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent, 9_000);
  await switchOnAi(page);
  await newFilm(page, clips);
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await page.getByRole("button", { name: "✨ Make my film" }).click();

  // The camera crew: a picture appears for each still taken, at least one per clip.
  const stills = page.getByTestId("crew-stills").locator("img");
  await expect.poll(() => stills.count(), { timeout: 60_000 }).toBeGreaterThanOrEqual(clips.length);
  // The editor: the camera and sound crews are done, and the lines change while it waits.
  const editor = page.locator('[data-crew="editor"]');
  await expect(editor).toHaveAttribute("data-state", "working", { timeout: 60_000 });
  await expect(page.locator('[data-crew="camera"]')).toHaveAttribute("data-state", "done");
  await expect(page.locator('[data-crew="sound"]')).toHaveAttribute("data-state", "done");
  await expect(page.getByText("Choosing the best bits…")).toBeVisible();
  await expect(page.getByText("Putting them in order…")).toBeVisible({ timeout: 6_000 });
  // Something to do in the wait (backlog B17): film facts, and Next waits for the crew.
  await page.getByRole("button", { name: "🍿 Tell me a film fact" }).click();
  await expect(page.getByTestId("film-fact")).not.toBeEmpty();
  await expect(page.getByRole("navigation", { name: "Back and next" }).getByRole("button", { name: /^Next/ })).toBeDisabled();
  const srcs = await stills.evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).src));

  await expect(page.getByTestId("ai-film")).toBeVisible({ timeout: 60_000 });
  // The pictures are let go of once the film is made.
  const stillThere = await page.evaluate(async (urls) => {
    const ok = await Promise.all(urls.map((u) => fetch(u).then(() => true, () => false)));
    return ok.filter(Boolean).length;
  }, srcs);
  expect(stillThere).toBe(0);
});

test("Stop, while the editor works, goes back to the story with nothing changed", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent, 20_000);
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 1));
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.locator('[data-crew="editor"]')).toHaveAttribute("data-state", "working", { timeout: 60_000 });
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByRole("button", { name: "✨ Make my film" })).toBeVisible();
  await expect(page.getByTestId("making-film")).toHaveCount(0);
  await expect(page.getByTestId("ai-film")).toHaveCount(0);
});

test("offline: the AI helper says it needs the internet, and making it yourself still works", async ({ page, context }) => {
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 1));
  await context.setOffline(true);
  await expect(page.getByTestId("offline")).toContainText("The AI helper needs the internet.");
  await expect(page.getByRole("button", { name: "✨ Make my film" })).toBeDisabled();
  await page.getByRole("button", { name: "Make it myself" }).click();
  await expect(page.getByTestId("row").locator("button.shot")).toHaveCount(1);
  await context.setOffline(false);
});
