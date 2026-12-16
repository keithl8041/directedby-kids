// Phase 0 step 4, without spending money: the Claude API is replaced by a stand-in.
// Checks the key goes only to api.anthropic.com, no video leaves the page,
// key errors are explained, and bad plans are repaired or retried.
import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const KEY = "sk-ant-api03-TEST-ONLY-not-a-real-key-0123456789";

const plan = (clip = "c1") => ({
  storySummary: "A test card goes on an adventure.",
  safetyMessage: "",
  shots: [
    { clipId: clip, inSec: 0, outSec: 3, section: "beginning", reason: "Starts the story" },
    { clipId: "c2", inSec: -0.2, outSec: 2, section: "end", filterId: "black-and-white", reason: "Ends it" },
  ],
  titles: [{ text: "The Test Card", styleId: "bold", beforeShot: 0, seconds: 3 }],
  sounds: [],
  narration: [],
  unused: [{ clipId: "c3", reason: "Same as another clip" }],
  filmMore: [{ id: "f1", what: "Film a close-up of the card.", why: "We need to see it.", howTo: "Hold still for five seconds.", insertBeforeShot: 1 }],
});

const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

function message(text: string) {
  return {
    id: "msg_test", type: "message", role: "assistant", model: "claude-sonnet-5-5",
    content: [{ type: "text", text }], stop_reason: "end_turn", stop_sequence: null,
    usage: { input_tokens: 12000, output_tokens: 900 },
  };
}

type Seen = { url: string; headers: Record<string, string>; body: string | null };

/** Records every request from the page and its workers, with all headers. */
function record(context: BrowserContext): Promise<Seen>[] {
  const seen: Promise<Seen>[] = [];
  context.on("request", (r) => seen.push(r.allHeaders().then((headers) => ({ url: r.url(), headers, body: r.postData() }))));
  return seen;
}

async function fakeAnthropic(page: Page, handler: (route: Route, path: string) => Promise<void>) {
  await page.route("https://api.anthropic.com/**", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    return handler(route, new URL(route.request().url()).pathname);
  });
}

async function importAndOpen(page: Page) {
  await page.goto("/lab/import.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
  await page.locator("#folder").setInputFiles(fakeCard);
  await expect(page.locator("body")).toHaveAttribute("data-phase", "choosing", { timeout: 60_000 });
  await page.getByRole("button", { name: /^Copy \d+ clips$/ }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "finished", { timeout: 60_000 });
  await page.goto("/lab/ai.html");
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true");
}

test("explains each kind of key problem", async ({ page }) => {
  await importAndOpen(page);
  let status = 200;
  await fakeAnthropic(page, async (route) => {
    if (status === 0) return route.abort("internetdisconnected");
    const type = { 401: "authentication_error", 402: "billing_error", 429: "rate_limit_error" }[status] ?? "ok";
    return route.fulfill({ status, headers: { ...cors, "content-type": "application/json", "retry-after": "0" }, body: JSON.stringify(status === 200 ? { data: [], has_more: false } : { type: "error", error: { type, message: "test" } }) });
  });
  await page.locator("#key").fill(KEY);
  const cases: [number, string][] = [
    [200, "The key works."],
    [401, "That key doesn't work."],
    [402, "no credit left"],
    [429, "Too many requests"],
    [0, "We can't reach Claude"],
  ];
  for (const [s, words] of cases) {
    status = s;
    await page.getByRole("button", { name: "Check key" }).click();
    await expect(page.locator("#key-status")).toContainText(words, { timeout: 20_000 });
  }
});

test("sends stills and the key only to Anthropic, and repairs or retries bad plans", async ({ page, context }) => {
  const recorded = record(context);
  await importAndOpen(page);
  const replies = ["{not json at all", JSON.stringify(plan("not-a-clip")), JSON.stringify(plan())];
  let call = 0;
  await fakeAnthropic(page, async (route, path) => {
    if (path !== "/v1/messages") return route.fulfill({ status: 404, headers: cors });
    const text = replies[Math.min(call++, replies.length - 1)] ?? "";
    return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(message(text)) });
  });

  await page.getByRole("button", { name: "Make stills" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-stills-phase", "ready", { timeout: 60_000 });
  const count = Number(await page.locator("body").getAttribute("data-stills"));
  expect(count).toBeGreaterThanOrEqual(10); // at least one per clip
  // Remove one still before sending: it must not be sent.
  await page.locator(".still").first().getByRole("button", { name: "Remove" }).click();

  await page.locator("#key").fill(KEY);
  // Run 1: malformed JSON, then a plan whose first shot names an unknown clip: valid after repair.
  await page.getByRole("button", { name: "Ask for a first cut" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
  const runs = await page.evaluate(() => (window as unknown as { labRuns: { ok: boolean; attempts: number; repairs: string[]; costUsd: number; plan: unknown }[] }).labRuns);
  expect(runs).toHaveLength(1);
  expect(runs[0]?.ok).toBe(true);
  expect(runs[0]?.attempts).toBe(2);
  expect(runs[0]?.repairs.join(" ")).toContain("unknown clip");
  expect(runs[0]?.costUsd).toBeCloseTo((2 * 24000 + 10 * 1800) / 1e6, 6);
  await expect(page.locator("#summary")).toHaveText("A test card goes on an adventure.");

  // What was sent.
  const seen = await Promise.all(recorded);
  const toAnthropic = seen.filter((s) => s.url.startsWith("https://api.anthropic.com/") && s.body);
  expect(toAnthropic.length).toBe(2);
  for (const s of toAnthropic) {
    // SDK 1.x sends the key as a bearer token.
    expect(s.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(s.headers["anthropic-dangerous-direct-browser-access"]).toBe("true");
    const body = JSON.parse(s.body ?? "{}") as { messages: { content: { type: string; source?: { media_type: string } }[] }[]; output_config: { format: { type: string } } };
    const blocks = body.messages[0]?.content ?? [];
    const images = blocks.filter((b) => b.type === "image");
    expect(images.length).toBe(count - 1);
    expect(images.every((b) => b.source?.media_type === "image/jpeg")).toBe(true);
    expect(body.output_config.format.type).toBe("json_schema");
    // No video: nothing but text and JPEG stills, and nowhere near clip size.
    expect(blocks.every((b) => b.type === "text" || b.type === "image")).toBe(true);
    expect(s.body ?? "").not.toMatch(/ftypisom|ftypmp42|AAAAIGZ0eXBpc29t/);
    expect((s.body ?? "").length).toBeLessThan(5_000_000);
  }

  // The key appears nowhere else: no other request, URL or body carries it.
  for (const s of seen) {
    expect(s.url).not.toContain(KEY);
    const elsewhere = !s.url.startsWith("https://api.anthropic.com/");
    if (elsewhere) {
      expect(JSON.stringify(s.headers)).not.toContain(KEY);
      expect(s.body ?? "").not.toContain(KEY);
    }
  }
  // Every request went to this site or to Anthropic.
  for (const s of seen) expect(s.url).toMatch(/^(http:\/\/localhost:\d+\/|https:\/\/api\.anthropic\.com\/|blob:|data:)/);
  // And the key isn't in the page's own storage.
  const stored = await page.evaluate(async () => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie }));
  expect(stored).not.toContain(KEY);
  // Nor in IndexedDB, the Cache API, or text files in private file storage.
  const deep = await page.evaluate(async () => {
    const out: string[] = [];
    const text = async (v: unknown): Promise<string> =>
      v instanceof Blob ? (v.size < 1_000_000 ? await v.text() : "") : JSON.stringify(v, (_k, x: unknown) => (x instanceof Blob || ArrayBuffer.isView(x) ? undefined : x)) ?? "";
    for (const info of await indexedDB.databases()) {
      if (!info.name) continue;
      const db = await new Promise<IDBDatabase>((ok, fail) => {
        const r = indexedDB.open(info.name as string);
        r.onsuccess = () => ok(r.result);
        r.onerror = () => fail(r.error);
      });
      for (const name of db.objectStoreNames) {
        const all = await new Promise<unknown[]>((ok, fail) => {
          const r = db.transaction(name).objectStore(name).getAll();
          r.onsuccess = () => ok(r.result);
          r.onerror = () => fail(r.error);
        });
        out.push(`idb:${info.name}/${name}`);
        for (const v of all) out.push(await text(v));
      }
      db.close();
    }
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(req.url, await text(await (await cache.match(req))?.blob()));
    }
    async function walk(dir: FileSystemDirectoryHandle, path: string) {
      for await (const [name, handle] of (dir as unknown as { entries(): AsyncIterable<[string, FileSystemHandle]> }).entries()) {
        out.push(`${path}/${name}`);
        if (handle.kind === "directory") await walk(handle as FileSystemDirectoryHandle, `${path}/${name}`);
        else out.push(await text(await (handle as FileSystemFileHandle).getFile()));
      }
    }
    await walk(await navigator.storage.getDirectory(), "opfs:");
    return out;
  });
  expect(deep.some((s) => s.startsWith("idb:")), "IndexedDB was really read").toBe(true);
  expect(deep.join("\n")).not.toContain(KEY);
});

test("gives up after one retry and leaves things untouched", async ({ page }) => {
  await importAndOpen(page);
  await fakeAnthropic(page, (route) => route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(message("[]")) }));
  await page.getByRole("button", { name: "Make stills" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-stills-phase", "ready", { timeout: 60_000 });
  await page.locator("#key").fill(KEY);
  await page.getByRole("button", { name: "Ask for a first cut" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-phase", "done", { timeout: 60_000 });
  await expect(page.locator("#runs tbody")).toContainText("didn't make sense");
  await expect(page.locator("#summary")).toHaveText("");
});
