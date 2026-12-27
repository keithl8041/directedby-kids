// The pages for grown-ups, the crash screen, and the pictures check before anything goes to the AI.
import { expect, test } from "@playwright/test";
import { clips, isPitch, newFilm, standIn, switchOnAi, type Sent } from "../ai-stand-in.ts";

for (const [name, width, height] of [["phone", 375, 740], ["laptop", 1366, 768]] as const) {
  test(`privacy, the guide and credits open on a ${name}, and fit`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const about = page.getByRole("navigation", { name: "About this site" });
    for (const [link, title] of [["For grown-ups", "For grown-ups"], ["Privacy", "Privacy"], ["Credits", "Credits"]] as const) {
      // By keyboard, as well as by eye.
      await about.getByRole("link", { name: link }).focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: info.outputPath(`${name}-${title}.png`), fullPage: true });
    }
    await expect(about.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "mailto:hello@directedby.kids");
  });
}

test("a damaged film shows a kind message, and the other films still open", async ({ page }) => {
  await page.goto("/");
  await newFilm(page, clips.slice(0, 1));
  const broken = page.url();
  await page.getByRole("button", { name: "← My films" }).click();
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByRole("button", { name: "← My films" }).click();
  const id = broken.split("/").at(-1) ?? "";
  await page.evaluate((id) => new Promise<void>((resolve) => {
    const open = indexedDB.open("directedby-kids");
    open.onsuccess = () => {
      const store = open.result.transaction("projects", "readwrite").objectStore("projects");
      const get = store.get(id);
      get.onsuccess = () => {
        const p = get.result as { film: { shots: unknown[] } };
        p.film.shots = [null];
        store.put(p).onsuccess = () => {
          open.result.close();
          resolve();
        };
      };
    };
  }), id);
  await page.reload();
  await expect(page.getByText("“Film 1” is damaged, so it can't be shown.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Film 2" })).toBeVisible();

  await page.goto(broken);
  await page.reload();
  await expect(page.getByTestId("crash")).toContainText("Your films are still on this laptop.");
  await page.getByRole("button", { name: "← My films" }).click();
  await expect(page.getByRole("heading", { name: "Film 2" })).toBeVisible();
});

test("a grown-up checks the pictures before the first send; ones taken out are never sent", async ({ page }, info) => {
  test.setTimeout(2 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page, { checked: false });
  await newFilm(page, clips);
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await page.getByRole("button", { name: "✨ Watch my clips" }).click();
  const check = page.getByTestId("picture-check");
  await expect(check).toBeVisible({ timeout: 60_000 });
  expect(sent.filter(isPitch)).toHaveLength(0);

  // Don't send any: back to the start, with nothing sent, and asked again next time.
  await check.getByRole("button", { name: "Don't send any" }).click();
  await page.getByRole("button", { name: "✨ Watch my clips" }).click();
  await expect(check).toBeVisible({ timeout: 60_000 });
  expect(sent.filter(isPitch)).toHaveLength(0);

  const pictures = check.getByRole("list").getByRole("button");
  const total = await pictures.count();
  const data = async (i: number) => ((await pictures.nth(i).locator("img").getAttribute("src")) ?? "").split(",")[1] ?? "";
  const [out, stays] = [await data(0), await data(total - 1)];
  expect(out.length).toBeGreaterThan(500);
  expect(out).not.toBe(stays);
  await pictures.nth(0).click();
  await page.screenshot({ path: info.outputPath("picture-check.png"), fullPage: true });
  await check.getByRole("button", { name: `Send ${total - 1} pictures` }).click();
  await expect(page.getByRole("heading", { name: "Pick your story!" })).toBeVisible({ timeout: 60_000 });

  // Making the film sends the pictures again, without asking, and still without that one.
  await page.getByRole("button", { name: /Rainbow Hunt/ }).click();
  await page.getByRole("button", { name: "✨ Make my film" }).click();
  await expect(page.getByTestId("ai-film")).toBeVisible({ timeout: 60_000 });
  const messages = sent.filter((s) => s.url.endsWith("/v1/messages"));
  expect(messages).toHaveLength(2);
  for (const m of messages) {
    expect(m.body).toContain(stays);
    expect(m.body).not.toContain(out);
  }
});
