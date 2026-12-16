// Downloads the self-hosted speech models into models/, checking every file's SHA-256.
// models/ is what gets copied to the model host (SPEC 7). It is git-ignored.
// The dev server serves it at /model-host/, so lab pages work without the real host.
// Usage: node scripts/fetch-models.ts [--model tiny|base|small|all] [--device wasm|webgpu|all]
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ORT_WASM, SPEECH_MODELS, filesFor, type SpeechDevice } from "../src/speech/models.ts";
import { modelPath, ortPath } from "../src/speech/paths.ts";

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? fallback) : fallback;
};
const wantModel = arg("model", "tiny");
const wantDevice = arg("device", "wasm");
const devices: SpeechDevice[] = wantDevice === "all" ? ["wasm", "webgpu"] : [wantDevice as SpeechDevice];
const models = wantModel === "all" ? SPEECH_MODELS : SPEECH_MODELS.filter((m) => m.id === wantModel);
if (!models.length || devices.some((d) => d !== "wasm" && d !== "webgpu")) {
  console.error("Usage: node scripts/fetch-models.ts [--model tiny|base|small|all] [--device wasm|webgpu|all]");
  process.exit(1);
}

const root = join(process.cwd(), "models");
const sha256 = (buf: Uint8Array) => createHash("sha256").update(buf).digest("hex");

for (const model of models) {
  const paths = new Set(devices.flatMap((d) => filesFor(model, d)));
  for (const path of paths) {
    const want = model.files[path];
    if (!want) throw new Error(`${path} is not in the manifest`);
    const dest = join(root, modelPath(model, path));
    if (existsSync(dest) && sha256(readFileSync(dest)) === want.sha256) continue;
    const url = `https://huggingface.co/${model.repo}/resolve/${model.revision}/${path}`;
    process.stdout.write(`${model.id}: ${path} (${(want.bytes / 1e6).toFixed(1)} MB)... `);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    const got = sha256(buf);
    if (got !== want.sha256) throw new Error(`${path}: SHA-256 is ${got}, expected ${want.sha256}`);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(`${dest}.part`, buf);
    renameSync(`${dest}.part`, dest);
    console.log("ok");
  }
}

// The runtime's WebAssembly comes from the installed package, so it always matches the JavaScript.
const ortVersion = (JSON.parse(readFileSync("node_modules/onnxruntime-web/package.json", "utf8")) as { version: string }).version;
const wasmDest = join(root, ortPath(ortVersion));
mkdirSync(dirname(wasmDest), { recursive: true });
copyFileSync(join("node_modules/onnxruntime-web/dist", ORT_WASM), wasmDest);
console.log(`Models ready in ${root}`);
