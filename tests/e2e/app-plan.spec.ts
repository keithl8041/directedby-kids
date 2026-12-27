// Start a new idea (SPEC 4.10): pick an idea, change it, print it, tick it off, then add the clips.
import { expect, test, type Page } from "@playwright/test";
import { clips, isPitch, standIn, switchOnAi, type Sent } from "../ai-stand-in.ts";

const startIdea = async (page: Page) => {
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.getByRole("button", { name: /Start a new idea/ }).click();
};

test("an idea becomes a plan to print and tick off, then a film", async ({ page }, info) => {
  test.setTimeout(2 * 60_000);
  await page.addInitScript(() => {
    window.print = () => void (document.documentElement.dataset.printed = "yes");
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Make a new film/ }).click();
  await page.waitForTimeout(500); // the cards slide in
  await page.screenshot({ path: info.outputPath("choose.png") });
  await page.getByRole("button", { name: /Start a new idea/ }).click();
  const next = page.getByRole("navigation", { name: "Back and next" }).getByRole("button", { name: "Next: get your clips →" });
  await expect(next).toBeDisabled();

  const cards = page.getByRole("group", { name: "Pick an idea for your film" }).getByRole("button");
  await expect(cards).toHaveCount(3);
  const before = await cards.allInnerTexts();
  await page.getByRole("button", { name: "🎲 3 more ideas" }).click();
  expect((await cards.allInnerTexts()).filter((t) => before.includes(t))).toEqual([]);
  await page.screenshot({ path: info.outputPath("ideas.png"), fullPage: true });
  const title = await cards.first().locator(".pitch-title").innerText();
  await cards.first().click();
  await expect(page.getByLabel("Film name")).toHaveValue(title);

  // Change a part, and tick one off.
  const plan = page.getByTestId("plan");
  await expect(plan.getByRole("checkbox")).toHaveCount(6);
  await plan.getByRole("button", { name: /^Change:/ }).first().click();
  await plan.getByLabel("What will we see?").fill("Our dog looks out of the window.");
  await page.screenshot({ path: info.outputPath("changing.png"), fullPage: true });
  await plan.getByRole("button", { name: /^Done changing/ }).click();
  await plan.getByRole("checkbox").first().check();
  await expect(plan).toContainText("1 of 6 filmed");
  await page.screenshot({ path: info.outputPath("plan.png"), fullPage: true });

  // On paper: the plan and nothing else, on one or two sheets.
  await plan.getByRole("button", { name: "🖨 Print my plan" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-printed", "yes");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("printed-plan")).toBeVisible();
  await expect(page.getByTestId("printed-plan")).toContainText("Our dog looks out of the window.");
  await expect(page.getByRole("navigation", { name: "Steps" })).toBeHidden();
  await page.screenshot({ path: info.outputPath("plan-print.png"), fullPage: true });
  const pdf = await page.pdf({ path: info.outputPath("plan.pdf"), format: "A4" });
  expect((pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) ?? []).length).toBeLessThanOrEqual(2);
  await page.emulateMedia({ media: null });

  // Come back later: it opens on the plan, with the tick still there.
  await page.getByRole("button", { name: "← My films" }).click();
  await expect(page.getByText("📝 Plan: 1 of 6 filmed")).toBeVisible();
  await page.getByRole("button", { name: "Open" }).click();
  await expect(plan.getByRole("checkbox").first()).toBeChecked();

  await next.click();
  await page.getByTestId("files").setInputFiles(clips.slice(0, 1));
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "3. Change it" }).click();
  await page.getByText("📝 Your plan: 1 of 6 filmed").click();
  await expect(page.getByTestId("plan-reminder")).toContainText("Our dog looks out of the window.");
  await page.screenshot({ path: info.outputPath("change.png"), fullPage: true });
});

test("your own idea starts blank, and the plan goes to the AI helper only when asked", async ({ page }, info) => {
  test.setTimeout(2 * 60_000);
  const sent: Sent[] = [];
  await standIn(page, sent);
  await switchOnAi(page);
  await startIdea(page);
  await page.getByRole("button", { name: "✏️ Use my own idea" }).click();
  await page.getByLabel("What will we see?").first().fill("A sock runs away");
  await page.emulateMedia({ media: "print" });
  await page.screenshot({ path: info.outputPath("blank-print.png"), fullPage: true });
  await page.emulateMedia({ media: null });
  await page.getByRole("button", { name: "Next: get your clips →" }).click();
  await page.getByTestId("files").setInputFiles(clips.slice(0, 1));
  await page.getByRole("button", { name: "Copy 1 clip" }).click();
  await expect(page.getByText(/All copied/)).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Next: tell your story →" }).click();
  await page.getByTestId("listen-ask").getByRole("button", { name: "No, just look" }).click();
  await page.getByRole("button", { name: "📝 Use the story from my plan" }).click();
  await expect(page.locator("#story")).toHaveValue("Beginning: A sock runs away.");
  expect(sent.filter((s) => isPitch(s) || s.body.includes("sock"))).toEqual([]);
  // Choosing a different idea is one undoable step.
  await page.getByRole("button", { name: "📝 Plan" }).click();
  await page.getByRole("button", { name: "← Pick a different idea" }).click();
  await page.getByRole("button", { name: "↶ Undo" }).click();
  await expect(page.getByTestId("plan")).toContainText("A sock runs away");
});
