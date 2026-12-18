// Runs every browser test, including the slow @full ones that each make whole films (the
// nightly CI runs this). Extra arguments go to Playwright. Run: npm run test:e2e:full
import { spawnSync } from "node:child_process";

const result = spawnSync("npx", ["playwright", "test", ...process.argv.slice(2)], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, FULL: "1" },
});
process.exit(result.status ?? 1);
