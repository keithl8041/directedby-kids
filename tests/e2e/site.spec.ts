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
