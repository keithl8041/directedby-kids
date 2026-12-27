import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";
import { createReadStream, readdirSync, statSync } from "node:fs";
import { join, normalize, sep } from "node:path";
import type { Plugin } from "vite";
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

/**
 * Serves models/ at /model-host/ on the dev server, standing in for the real model host.
 * Fill models/ with `node scripts/fetch-models.ts`. Never part of the build.
 */
function modelHost(): Plugin {
  const root = join(process.cwd(), "models");
  const types: Record<string, string> = { ".json": "application/json", ".wasm": "application/wasm" };
  return {
    name: "model-host",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/model-host", (req, res) => {
        const path = normalize(join(root, decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/")));
        let size = -1;
        try {
          if (path.startsWith(root + sep)) size = statSync(path).isFile() ? statSync(path).size : -1;
        } catch {
          size = -1;
        }
        if (size < 0) {
          res.statusCode = 404;
          res.end("Not found. Run: node scripts/fetch-models.ts");
          return;
        }
        res.setHeader("Content-Type", types[path.slice(path.lastIndexOf("."))] ?? "application/octet-stream");
        res.setHeader("Content-Length", String(size));
        res.setHeader("Cache-Control", "no-cache");
        createReadStream(path).pipe(res);
      });
    },
  };
}

/**
 * `vite build --mode lab` builds the editor (at /) and the phase 0 lab pages (at /lab/) into
 * dist-lab/, for the separate lab Worker (wrangler.lab.jsonc). The production build never
 * includes the lab pages.
 */
const labPages = () => ({
  index: "index.html",
  ...Object.fromEntries(readdirSync("lab").filter((f) => f.endsWith(".html")).map((f) => [`lab-${f.slice(0, -5)}`, join("lab", f)])),
});

/** The date and commit, shown at the foot of the page for problem reports. */
function buildName(): string {
  const day = new Date().toISOString().slice(0, 10);
  try {
    return `${day} ${execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim()}`;
  } catch {
    return day;
  }
}

export default defineConfig(({ mode }) => ({
  define: { __BUILD__: JSON.stringify(buildName()) },
  plugins: [react(), modelHost()],
  server: { headers: devHeaders() },
  // Scan the lab pages too, so the dev server doesn't find their packages late and reload mid-test.
  optimizeDeps: { entries: ["index.html", "lab/*.html"], include: ["@huggingface/transformers"] },
  build: mode === "lab"
    ? { outDir: "dist-lab", sourcemap: false, rollupOptions: { input: labPages() } }
    : {
        // Only index.html is built. lab/ is reachable on the dev server and never shipped.
        sourcemap: false,
      },
  test: {
    include: ["src/**/*.test.{ts,tsx}", "tests/unit/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
  },
}));
