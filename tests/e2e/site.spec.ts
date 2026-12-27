import { expect, test } from "@playwright/test";

test("home page loads with the security headers and no blocked content", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") violations.push(msg.text());
  });
  const offSite: string[] = [];
  page.on("request", (req) => {
    if (new URL(req.url()).host !== "127.0.0.1:8788") offSite.push(req.url());
  });

  const response = await page.goto("/");
  await expect(page.getByRole("heading", { name: "Directed by Kids" })).toBeVisible();

  const headers = response?.headers() ?? {};
  expect(headers["content-security-policy"]).toContain("connect-src 'self' https://assets.directedby.kids https://api.anthropic.com");
  expect(headers["permissions-policy"]).toContain("camera=()");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["cache-control"]).toBe("no-cache");
  // A quiet launch: search engines are asked not to list it.
  expect(headers["x-robots-tag"]).toContain("noindex");
  // The editor itself, not "coming soon", and not marked as the test site.
  await expect(page.getByRole("button", { name: /Make a new film/ })).toBeVisible();
  await expect(page.getByText("This is our test site")).toHaveCount(0);
  expect(violations).toEqual([]);
  expect(offSite).toEqual([]);
});

test("the CSP really blocks requests to other sites", async ({ page }) => {
  await page.goto("/");
  // Check the browser's own CSP report, so a network failure can't pass this test by accident.
  const blocked = await page.evaluate(async () => {
    const violation = new Promise<string>((resolve) => {
      document.addEventListener("securitypolicyviolation", (e) => resolve(`${e.effectiveDirective} ${e.blockedURI}`));
    });
    await fetch("https://example.com/").catch(() => undefined);
    return violation;
  });
  expect(blocked).toBe("connect-src https://example.com/");
});

test("hashed assets are cached for good", async ({ page, request }) => {
  await page.goto("/");
  const src = await page.locator("script[type=module]").first().getAttribute("src");
  expect(src).toMatch(/^\/assets\//);
  const res = await request.get(src ?? "");
  expect(res.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
});

test("lab pages are not in the production build", async ({ request }) => {
  const res = await request.get("/lab/index.html");
  expect(await res.text()).not.toContain("Phase 0 test pages");
});

test("the licence texts and the link picture are there", async ({ page, request }) => {
  const licences = await (await request.get("/licences/third-party.txt")).text();
  for (const name of ["react ", "mediabunny ", "onnxruntime-web ", "Whisper"]) expect(licences).toContain(`\n${name}`);
  expect(licences).toContain("Mozilla Public License");
  await page.goto("/");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://directedby.kids/share.png");
  expect((await request.get("/share.png")).headers()["content-type"]).toBe("image/png");
});

test("after one visit, the editor and the grown-ups' pages open with no internet", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("button", { name: /Make a new film/ })).toBeVisible();
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
});
