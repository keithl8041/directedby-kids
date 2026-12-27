// Browsers that can't do everything (backlog B8): the support check hides features to see the
// screens a browser without them would get.
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fakeCard } from "../fake-card.ts";

const hide = (page: Page, names: string[]) =>
  page.addInitScript((list: string[]) => {
    for (const n of list) Object.defineProperty(window, n, { value: undefined, configurable: true });
  }, names);

test("everything there: no warnings, and the check sees all it needs", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Make a new film/ })).toBeVisible();
  await expect(page.getByTestId("unsupported")).toHaveCount(0);
});

test("no video reading: a friendly screen, with what's missing for grown-ups", async ({ page }) => {
  await hide(page, ["VideoDecoder"]);
  await page.goto("/");
  await expect(page.getByTestId("unsupported")).toBeVisible();
  await expect(page.getByText("Directed by Kids needs Chrome or Edge on a laptop for now.")).toBeVisible();
  await page.getByText("For grown-ups: what this browser is missing").click();
  await expect(page.getByTestId("missing")).toContainText("Reading video (WebCodecs VideoDecoder)");
  await expect(page.getByRole("button", { name: /Make a new film/ })).toHaveCount(0);
});

test("no video making: editing works, and Premiere says films can't be saved here", async ({ page }) => {
  await hide(page, ["VideoEncoder"]);
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4")]);
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "4. Premiere" }).click();
  await expect(page.getByText("This browser can't save films yet. Try Chrome or Edge on a laptop.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "🎬 Make My Movie" })).toHaveCount(0);
  await page.getByText("For grown-ups: what this browser is missing").click();
  await expect(page.getByTestId("missing")).toContainText("Making video (WebCodecs VideoEncoder)");
});

test("if the clip checker can't start, the clip says so instead of the page waiting forever", async ({ page }) => {
  // As in a browser that can't load the checker's worker (Linux WebKit in CI did this).
  await page.route(/inspect\.worker/, (route) => route.fulfill({ status: 500, body: "no" }));
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Use my clips/ }).click();
  await page.getByTestId("files").setInputFiles([join(fakeCard, "DCIM", "100MEDIA", "MOV_0001.MP4")]);
  await expect(page.getByText("This browser couldn't check this clip. Try Chrome or Edge on a laptop.")).toBeVisible({ timeout: 30_000 });
});
