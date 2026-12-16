// Removes the speech runtime WebAssembly that Vite copies into the lab build.
// The page loads it from the model host instead (src/speech/host.ts), and at 27 MB
// it is over Cloudflare's 25 MiB limit for one asset, so the deploy would fail.
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const dir = join("dist-lab", "assets");
for (const name of readdirSync(dir)) {
  if (name.startsWith("ort-wasm") && name.endsWith(".wasm")) {
    rmSync(join(dir, name));
    console.log(`Removed ${name} (served by the model host)`);
  }
}
