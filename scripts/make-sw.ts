// Writes the service worker (sw.js) into a build folder, after the build (backlog B10).
// It keeps every file the editor needs, so after one visit the editor opens and works with no
// internet: in a car, or on a laptop away from wifi. Hand-written, no libraries.
// Usage: node scripts/make-sw.ts <dist folder>
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const out = process.argv[2] ?? "dist";
const SKIP = [/^_headers$/, /^_redirects$/, /^sw\.js$/, /^lab\//, /\.map$/];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [relative(out, full).split(sep).join("/")];
  });
}

const files = walk(out).filter((f) => !SKIP.some((re) => re.test(f))).sort();
// The cache's name changes whenever any file does, so a new build replaces the old copy.
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
const version = `dbk-${hash.digest("hex").slice(0, 12)}`;
const urls = ["/", ...files.filter((f) => f !== "index.html").map((f) => `/${f}`)];

const sw = `// Made by scripts/make-sw.ts at build time. Keeps the editor working with no internet.
// A new version waits until every tab of the old one is closed, so nothing changes mid-edit.
const VERSION = ${JSON.stringify(version)};
const FILES = ${JSON.stringify(urls)};

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FILES)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("dbk-") && k !== VERSION).map((k) => caches.delete(k)))));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Only our own files. Claude and the speech model host are left to the network.
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // The page: the newest from the network when there is one, the kept copy when not.
    event.respondWith(fetch(request).catch(() => caches.match("/", { cacheName: VERSION }).then((r) => r || Response.error())));
    return;
  }
  // Everything else has its version in its name, or comes with this build: the kept copy first.
  event.respondWith(caches.match(request, { cacheName: VERSION }).then((hit) => hit || fetch(request)));
});
`;
writeFileSync(join(out, "sw.js"), sw);
console.log(`Service worker: ${urls.length} files kept for offline use (${version}).`);
