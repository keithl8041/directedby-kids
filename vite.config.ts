import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { formatCsp, parseCsp, siteHeaders } from "./scripts/headers.ts";

/**
 * The dev server sends the production headers, with the changes Vite needs:
 * React's refresh script and CSS are inline, hot reload uses a websocket,
 * and the page is plain http. connect-src is otherwise unchanged, so lab pages are
 * held to the same network rules as the real site.
 */
function devHeaders(): Record<string, string> {
  const headers = { ...siteHeaders() };
  delete headers["Strict-Transport-Security"];
  const csp = parseCsp(headers["Content-Security-Policy"] ?? "");
  csp.get("script-src")?.push("'unsafe-inline'");
  csp.get("style-src")?.push("'unsafe-inline'");
  csp.get("connect-src")?.push("ws://localhost:*", "ws://127.0.0.1:*");
  csp.delete("upgrade-insecure-requests");
  headers["Content-Security-Policy"] = formatCsp(csp);
  return headers;
}

export default defineConfig({
  plugins: [react()],
  server: { headers: devHeaders() },
  build: {
    // Only index.html is built. lab/ is reachable on the dev server and never shipped.
    sourcemap: false,
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tests/unit/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
  },
});
