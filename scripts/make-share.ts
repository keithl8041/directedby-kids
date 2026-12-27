// Makes the picture shown when someone sends a link to the site (public/share.png), from our
// own logo and font. Run by hand after changing either: node scripts/make-share.ts
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const b64 = (f: string) => readFileSync(f).toString("base64");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
@font-face { font-family: F; src: url(data:font/woff2;base64,${b64("src/app/fonts/fredoka.woff2")}); font-weight: 300 700; }
body { margin: 0; height: 630px; display: grid; place-content: center; justify-items: center; gap: 20px; font-family: F; color: #1e1b4b;
  background: radial-gradient(#c7d2fe 2px, transparent 2px) 0 0 / 32px 32px, #ffffff; }
img { width: 210px; } h1 { font-size: 104px; margin: 0; } p { font-size: 44px; margin: 0; }
</style><img src="data:image/svg+xml;base64,${b64("public/favicon.svg")}"><h1>Directed by Kids</h1><p>Make a film from your clips. You're the director.</p>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "public/share.png" });
await browser.close();
