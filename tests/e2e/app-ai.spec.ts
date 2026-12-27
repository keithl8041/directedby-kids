// The AI-first flow: clips, the crew watches and pitches stories (or a story of their own),
// Make my film, then change anything.
// Claude is replaced by a stand-in, so nothing is spent and the requests can be checked.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { repoRoot } from "../fake-card.ts";
import { KEY, clips, filmRequests, isPitch, newFilm, pickStory, plan, standIn, switchOnAi, type Sent } from "../ai-stand-in.ts";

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

  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await page.getByRole("button", { name: "✏️ I'll tell my own story" }).click();
  await page.locator("#story").fill("A rainbow goes looking for its best friend.");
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
  // The saved file is named after the film's title, not "Film 1".
  await page.getByRole("button", { name: "🎬 Make My Movie" }).click();
  await expect(page.getByText("🎉 Your film is ready!")).toBeVisible({ timeout: 2 * 60_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "💾 Save my movie" }).click()]);
  expect(download.suggestedFilename()).toBe("The Rainbow Hunt.mp4");
  // Saving gives the film the same name in the app.
  await expect(page.getByLabel("Film name")).toHaveValue("The Rainbow Hunt");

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
  await pickStory(page);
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
  await expect(page.getByRole("heading", { name: "Your clips are ready!" })).toBeVisible();
  await page.getByRole("button", { name: "Make it myself" }).click();
  await expect(page.getByTestId("row").locator("button.shot")).toHaveCount(1);
});

const speechClip = join(repoRoot, "fake-speech", "speech.mp4");
/** The listening tool's files: the dev server's /model-host/, or the real model host when APP_URL is the deployed site. */
const fromModelHost = (url: string) => url.includes("/model-host/") || url.startsWith("https://assets.directedby.kids/");
const baseModel = join(repoRoot, "models", "models", "onnx-community", "whisper-base.en");

test("listening: what's said in a clip is sent as text", async ({ page }) => {
  test.skip(!existsSync(speechClip) || !existsSync(baseModel), "needs fake-speech/ and the base model in models/");
  test.setTimeout(5 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page);
  await newFilm(page, [speechClip]);
  await page.getByTestId("listen-ask").getByRole("button", { name: "Yes, listen too" }).click();
  await pickStory(page);
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  // "Yes" starts the download in the background (backlog B21), so from this test's fast model host
  // the crew may never show a download message: what matters is the words reaching the AI.
  // The stand-in's plan names clips this film doesn't have, so the AI's answer is refused: that's fine here.
  await expect(page.getByText(/AI's plan didn't make sense|Here's your film/)).toBeVisible({ timeout: 4 * 60_000 });
  // Both the stories and the film hear it.
  expect(sent.filter(isPitch)[0]?.body.toLowerCase()).toContain("footprints in the sand");
  const body = filmRequests(sent)[0]?.body ?? "";
  expect(body.toLowerCase()).toContain("footprints in the sand");
  expect(body).toMatch(/Clip c1: \d/);

  // A second film gets the listening tool from the browser: nothing is fetched from the model host.
  const fetched: string[] = [];
  page.on("request", (r) => {
    if (fromModelHost(r.url())) fetched.push(r.url());
  });
  await page.getByRole("button", { name: "← My films" }).click();
  await newFilm(page, [clips[0] as string]);
  await pickStory(page);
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
    if (fromModelHost(r.url())) started.push(r.url());
  });
  const settled = (r: { url: () => string }) => {
    if (fromModelHost(r.url())) finished.push(r.url());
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
  // It downloads by itself, before the crew is asked to watch...
  await expect.poll(() => started.length, { timeout: 30_000 }).toBeGreaterThan(0);
  await expect.poll(() => finished.length === started.length, { timeout: 3 * 60_000 }).toBe(true);
  await page.waitForTimeout(1000);
  // ...so Make my film doesn't download it.
  const before = started.length;
  await pickStory(page);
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
  await page.getByRole("button", { name: "✏️ I'll tell my own story" }).click();
  const say = page.getByRole("button", { name: "🎤 Say it instead" });
  await expect(say).toBeVisible({ timeout: 2 * 60_000 });
  const box = page.getByLabel(/Change any words you like/);
  await box.fill("Our film.");
  await say.click();
  await expect(page.getByTestId("say-answer")).toContainText("Say your story, then press Stop.");
  await page.waitForTimeout(6000);
  await page.getByRole("button", { name: "⏹ Stop" }).click();
  // The words go on the end of what's there. The robot voice's "teddy bear" can come out as other words, so check the start.
  await expect(box).toHaveValue(/^Our film\. .*welcome to our film/i, { timeout: 60_000 });
  // Their words, to change if they like.
  await box.fill("Teddy goes missing.");
  await expect(box).toHaveValue("Teddy goes missing.");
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
  await page.getByRole("button", { name: "✏️ I'll tell my own story" }).click();
  const say = page.getByRole("button", { name: "🎤 Say it instead" });
  await expect(say).toBeVisible({ timeout: 2 * 60_000 });
  const status = page.getByTestId("say-answer");
  const box = page.getByLabel(/Change any words you like/);

  await say.click();
  await page.waitForTimeout(2000);
  await page.getByRole("button", { name: "⏹ Stop" }).click();
  await expect(status).toContainText("We didn't hear any words.", { timeout: 60_000 });
  await expect(box).toHaveValue("");

  await say.click();
  await expect(status).toContainText("We can't hear the microphone.");
  // Typing still works.
  await box.fill("Our cat goes on an adventure.");
  await expect(page.getByRole("button", { name: "✨ Make my film" })).toBeEnabled();
});

test("Stop while the listening tool downloads goes straight back, without asking the AI", async ({ page }) => {
  test.skip(!existsSync(baseModel), "needs the base model in models/");
  test.setTimeout(2 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  // The model host never finishes sending.
  await page.context().route("**/model-host/**", () => new Promise(() => undefined));
  await switchOnAi(page);
  await newFilm(page, clips.slice(0, 1));
  await page.getByTestId("listen-ask").getByRole("button", { name: "Yes, listen too" }).click();
  await page.getByRole("button", { name: "✨ Watch my clips" }).click();
  await expect(page.getByText("Downloading the listening tool. This only happens once")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: /Stop/ }).click();
  await expect(page.getByRole("button", { name: "✨ Watch my clips" })).toBeVisible({ timeout: 5_000 });
  expect(sent.filter((s) => s.url.endsWith("/v1/messages"))).toEqual([]);
});

test("stories from the clips: watch, see three, get 3 more, pick one, change it; that story is sent", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page);
  await newFilm(page, clips);
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();

  // The crew watches first, then three cards, each with the pictures of the clips it uses.
  await page.getByRole("button", { name: "✨ Watch my clips" }).click();
  await expect(page.getByRole("heading", { name: "Pick your story!" })).toBeVisible({ timeout: 60_000 });
  const cards = page.getByRole("group", { name: "Pick your story!" }).getByRole("button");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText("The Rainbow Hunt");
  await expect(cards.nth(0)).toContainText("It sets off to find its friend.");
  await expect(cards.nth(0).locator(".pitch-clips img")).toHaveCount(2);
  await expect(cards.nth(2).locator(".pitch-clips img")).toHaveCount(3);
  // The pitch request had the clips and pictures, with short IDs and no file names.
  expect(sent.filter(isPitch)).toHaveLength(1);
  const asked = sent.filter(isPitch)[0]?.body ?? "";
  expect(asked).toContain("image/jpeg");
  expect(asked).not.toContain("MOV_0001");

  // 3 more, sillier: the AI is told the mood and the titles already seen.
  await page.getByRole("button", { name: "Sillier" }).click();
  await expect(cards.nth(0)).toContainText("Rainbow Hunt 2", { timeout: 60_000 });
  const more = sent.filter(isPitch)[1]?.body ?? "";
  expect(more).toContain("Make all three sillier and funnier.");
  expect(more).toContain("The Card Mystery");

  // Pick one: it becomes the story, ready to change.
  await cards.nth(1).click();
  await expect(page.getByRole("heading", { name: /Card Mystery 2/ }).first()).toBeAttached();
  await expect(page.getByLabel("Film name")).toHaveValue("Card Mystery 2");
  const box = page.getByLabel(/Change any words you like/);
  await expect(box).toHaveValue("Card Mystery 2. A square card has gone. The clues lead outside. It was hiding all along!");
  await box.fill("Card Mystery 2. A square card has gone. The clues lead to the garden. It was hiding all along!");
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByTestId("ai-film")).toBeVisible({ timeout: 120_000 });
  expect(filmRequests(sent)).toHaveLength(1);
  expect(filmRequests(sent)[0]?.body).toContain("The clues lead to the garden.");

  // Going back shows the same stories, with no new request; reopening the film keeps them too.
  await page.getByRole("button", { name: "✏️ Change my story" }).click();
  await page.getByRole("button", { name: "← Pick a different story" }).click();
  await expect(cards.nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "← My films" }).click();
  await expect(page.getByRole("heading", { name: "Card Mystery 2" })).toBeVisible();
  await page.getByRole("button", { name: /Open/ }).first().click();
  await page.getByRole("button", { name: /2\. Story/ }).click();
  await expect(page.getByLabel(/Change any words you like/)).toHaveValue(/The clues lead to the garden\./);
  await page.getByRole("button", { name: "← Pick a different story" }).click();
  await expect(cards).toHaveCount(3);
  expect(sent.filter(isPitch)).toHaveLength(2);
});

test("🔊 reads each story the AI helper pitched, for children who can't read them yet", async ({ page }) => {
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
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await page.getByRole("button", { name: "✨ Watch my clips" }).click();
  const pick = page.locator(".story-pick");
  await expect(pick).toBeVisible({ timeout: 60_000 });
  await pick.getByRole("button", { name: "Read this out loud" }).first().click();
  expect(await said()).toBe("Pick your story. 1: The Rainbow Hunt. A tall card looks around. It sets off to find its friend. The two cards meet at last. 2: The Card Mystery. A square card has gone. The clues lead outside. It was hiding all along! 3: The Card Party. Everyone gets ready. The cards line up. Hooray, it's a party! Or get 3 more, or tell your own story.");
});

test("while the AI helper works, the crew shows the pictures it takes and what each crew is doing", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent, 9_000);
  await switchOnAi(page);
  await newFilm(page, clips);
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await pickStory(page);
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
  await pickStory(page);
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
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await pickStory(page);
  await context.setOffline(true);
  await expect(page.getByTestId("offline")).toContainText("The AI helper needs the internet.");
  await expect(page.getByRole("button", { name: "✨ Make my film" })).toBeDisabled();
  await page.getByRole("button", { name: "Make it myself" }).click();
  await expect(page.getByTestId("row").locator("button.shot")).toHaveCount(1);
  await context.setOffline(false);
});
