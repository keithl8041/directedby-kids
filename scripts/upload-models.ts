// Uploads the speech models and runtime WebAssembly in models/ to the R2 bucket behind
// https://assets.directedby.kids/. Run `node scripts/fetch-models.ts --model all --device all` first:
// it checks every file's SHA-256, and this script checks them again before sending.
// Paths are pinned by revision or version, so a path never changes and can be cached for good.
// Usage: node scripts/upload-models.ts [--skip-existing]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ORT_WASM, SPEECH_MODELS, filesFor } from "../src/speech/models.ts";
import { modelPath, ortPath } from "../src/speech/paths.ts";
import { PRODUCTION_MODEL_HOST } from "../src/speech/host.ts";

const BUCKET = "directedby-kids-assets";
const skipExisting = process.argv.includes("--skip-existing");
const root = join(process.cwd(), "models");
const wrangler = join(process.cwd(), "node_modules", "wrangler", "bin", "wrangler.js");
const types: Record<string, string> = { ".json": "application/json", ".wasm": "application/wasm", ".onnx": "application/octet-stream" };
const sha256 = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

type Item = { key: string; file: string; sha256: string | undefined };
const items: Item[] = [];
for (const model of SPEECH_MODELS) {
  const paths = new Set([...filesFor(model, "wasm"), ...filesFor(model, "webgpu")]);
  for (const p of paths) items.push({ key: modelPath(model, p), file: join(root, modelPath(model, p)), sha256: model.files[p]?.sha256 });
}
const ortVersion = (JSON.parse(readFileSync("node_modules/onnxruntime-web/package.json", "utf8")) as { version: string }).version;
items.push({ key: ortPath(ortVersion), file: join(root, ortPath(ortVersion)), sha256: sha256(join("node_modules/onnxruntime-web/dist", ORT_WASM)) });

for (const item of items) {
  if (!existsSync(item.file)) throw new Error(`${item.file} is missing. Run node scripts/fetch-models.ts --model all --device all`);
  if (item.sha256 && sha256(item.file) !== item.sha256) throw new Error(`${item.file} doesn't match its SHA-256. Fetch it again.`);
}

for (const item of items) {
  if (skipExisting) {
    const res = await fetch(PRODUCTION_MODEL_HOST + item.key, { method: "HEAD" }).catch(() => null);
    if (res?.ok) {
      console.log(`have ${item.key}`);
      continue;
    }
  }
  const type = types[item.key.slice(item.key.lastIndexOf("."))] ?? "application/octet-stream";
  console.log(`put  ${item.key}`);
  execFileSync(process.execPath, [wrangler, "r2", "object", "put", `${BUCKET}/${item.key}`, "--remote", "--file", item.file, "--content-type", type, "--cache-control", "public, max-age=31536000, immutable"], {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false" },
  });
}
console.log(`Uploaded ${items.length} files to ${BUCKET}`);
