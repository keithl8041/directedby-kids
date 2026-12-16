// Where files live on the model host. The same layout in models/ and on the host.
import { ORT_WASM, type SpeechModel } from "./models.ts";

/** Pinned by revision, so a file at a path never changes and can be cached for good. */
export function modelPath(model: SpeechModel, file: string): string {
  return `models/${model.repo}/${model.revision}/${file}`;
}

export function ortPath(version: string): string {
  return `ort/${version}/${ORT_WASM}`;
}
