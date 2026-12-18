// Makes the home-screen icons (public/icon-*.png) from public/favicon.svg, with Playwright's
// Chromium. A build tool, never shipped. Run: node scripts/make-icons.ts
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const svg = readFileSync("public/favicon.svg", "utf8");
const browser = await chromium.launch();
for (const size of [180, 192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  // Square, on the paper colour, with a margin: home screens cut icons to rounded squares.
  const inner = Math.round(size * 0.78);
  await page.setContent(`<body style="margin:0;background:#fff8ee;display:grid;place-items:center;width:${size}px;height:${size}px"><div style="width:${inner}px;height:${inner}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body>`);
  await page.screenshot({ path: `public/icon-${size}.png` });
  await page.close();
}
await browser.close();
