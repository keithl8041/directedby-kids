import { defineConfig, devices } from "@playwright/test";

const port = 8788;
const labPort = 5174;
// Some machines already have Chromium installed somewhere fixed.
const executablePath = process.env.PW_CHROMIUM_PATH;
const launch = () => (executablePath ? { launchOptions: { executablePath } } : {});

export default defineConfig({
  testDir: "tests/e2e",
  // Tests tagged @full each make whole films, so they take minutes. Every push runs the quick
  // set (which still makes one film, and one in each browser engine); FULL=1 runs them all,
  // as the nightly CI does (.github/workflows/full.yml).
  ...(process.env.FULL ? {} : { grepInvert: /@full/ }),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  globalSetup: "./tests/global-setup.ts",
  use: { trace: "off" },
  projects: [
    {
      // The production build, served the way Cloudflare does so _headers is really applied.
      name: "site",
      testMatch: "site.spec.ts",
      use: { ...devices["Desktop Chrome"], ...launch(), baseURL: `http://127.0.0.1:${port}` },
    },
    {
      // The editor, on the dev server (same server as the lab pages).
      name: "app",
      testMatch: "app-*.spec.ts",
      use: {
        ...devices["Desktop Chrome"],
        ...launch(),
        // APP_URL runs these tests against a deployed copy, e.g. https://lab.directedby.kids
        baseURL: process.env.APP_URL ?? `http://localhost:${labPort}`,
        permissions: ["microphone"],
        launchOptions: {
          ...(executablePath ? { executablePath } : {}),
          // A pretend microphone, so voiceover can be tested without a person.
          args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
        },
      },
    },
    {
      // The same short journey in each browser engine (backlog B8, tests/e2e/browsers.spec.ts).
      name: "chromium",
      testMatch: "browsers.spec.ts",
      use: { ...devices["Desktop Chrome"], ...launch(), baseURL: process.env.APP_URL ?? `http://localhost:${labPort}` },
    },
    {
      name: "firefox",
      testMatch: "browsers.spec.ts",
      use: { ...devices["Desktop Firefox"], baseURL: process.env.APP_URL ?? `http://localhost:${labPort}` },
    },
    {
      // Playwright's WebKit, which is close to Safari but not the same (on Windows it has no WebCodecs).
      name: "webkit",
      testMatch: "browsers.spec.ts",
      use: { ...devices["Desktop Safari"], baseURL: process.env.APP_URL ?? `http://localhost:${labPort}` },
    },
    {
      // Phase 0 lab pages exist only on the dev server.
      name: "lab",
      testMatch: "lab-*.spec.ts",
      use: { ...devices["Desktop Chrome"], ...launch(), baseURL: `http://localhost:${labPort}` },
    },
  ],
  webServer: [
    {
      command: `npm run build && npx wrangler dev --ip 127.0.0.1 --port ${port}`,
      url: `http://127.0.0.1:${port}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { WRANGLER_SEND_METRICS: "false" },
    },
    {
      command: `npx vite --port ${labPort} --strictPort`,
      url: `http://localhost:${labPort}/lab/`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
