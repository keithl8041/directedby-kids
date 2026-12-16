// Speech models we host ourselves (SPEC 5.5, 7). Every file is pinned by revision and SHA-256.
// scripts/fetch-models.ts downloads these into models/, ready to copy to the model host.
// The weights are OpenAI Whisper (Apache-2.0), converted to ONNX by onnx-community (Apache-2.0).

export type SpeechDevice = "wasm" | "webgpu";
export type Dtype = "q8" | "q4" | "fp16" | "fp32";
export type ModelFile = { bytes: number; sha256: string };
export type SpeechModel = {
  id: string;
  label: string;
  repo: string;
  revision: string;
  /** Which weights to load on each device. Transformers.js names them by dtype. */
  dtype: Record<SpeechDevice, { encoder_model: Dtype; decoder_model_merged: Dtype }>;
  files: Record<string, ModelFile>;
};

const DTYPE: SpeechModel["dtype"] = {
  wasm: { encoder_model: "q8", decoder_model_merged: "q8" },
  webgpu: { encoder_model: "fp16", decoder_model_merged: "q4" },
};

/** Files each device needs, besides the shared config and tokenizer files. */
export const WEIGHTS: Record<SpeechDevice, string[]> = {
  wasm: ["onnx/encoder_model_quantized.onnx", "onnx/decoder_model_merged_quantized.onnx"],
  webgpu: ["onnx/encoder_model_fp16.onnx", "onnx/decoder_model_merged_q4.onnx"],
};

export const SPEECH_MODELS: SpeechModel[] = [
  {
    id: "tiny",
    label: "Quick",
    repo: "onnx-community/whisper-tiny.en",
    revision: "794207fec2761281fe63a23a94b7e9f53a4efbc1",
    dtype: DTYPE,
    files: {
      "config.json": { bytes: 2197, sha256: "251ea843b5901a99efa58c0b99b8052c6019aa3e7d2baf46693a1128ff606233" },
      "generation_config.json": { bytes: 1646, sha256: "7b2e8451ed5f118e75fdd991409d72119d21d2fef1eba9723f68fb9c57fe5dc9" },
      "onnx/decoder_model_merged_q4.onnx": { bytes: 86712166, sha256: "57d4303f3bbc8bb4016273b172285236f5719c75e8a7d23b7265cfa1d71494a4" },
      "onnx/decoder_model_merged_quantized.onnx": { bytes: 30718858, sha256: "c0592d0749413c960569e1c7fb806b060d5d18f3ebad4a95cbf9a77dc6e9be52" },
      "onnx/encoder_model_fp16.onnx": { bytes: 16519192, sha256: "a89d421642a8652afd3456661060de9ee4d58b5435cf765cda0395919b11aeaf" },
      "onnx/encoder_model_quantized.onnx": { bytes: 10124993, sha256: "e93ec822f16a8fd264e7de972ad17d615ea7334b75a52d54c50c2e18dd503a25" },
      "preprocessor_config.json": { bytes: 339, sha256: "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d" },
      "tokenizer.json": { bytes: 2405679, sha256: "5eb60cec1e77aeeb6869a2bb5a8e01a84c3fe5d072d75369343021fe6f5310d0" },
      "tokenizer_config.json": { bytes: 282662, sha256: "93879c3dccdd4b976f709acd85b44778873f30c275e67026f30ca1e4c975230c" },
    },
  },
  {
    id: "base",
    label: "Better",
    repo: "onnx-community/whisper-base.en",
    revision: "51eefc0af78b103839eda9e7e4f4186acc6517fe",
    dtype: DTYPE,
    files: {
      "config.json": { bytes: 2197, sha256: "c8a0de5ed8a083565a4319db29d0c210fda35b4d6076c2d711cae53ae00f3cb1" },
      "generation_config.json": { bytes: 1556, sha256: "3479b1f44a07e41db799e22599222fee5816738036def94a39841cb9cdbb4120" },
      "onnx/decoder_model_merged_q4.onnx": { bytes: 123600371, sha256: "7770ac574b71a704191ec52becac42b4a4126af26f54ed653f31c8f16af31f99" },
      "onnx/decoder_model_merged_quantized.onnx": { bytes: 53692803, sha256: "dd4761a3f7add26afda3512abff4706920404c2517e85a9f2ff090b0c0987909" },
      "onnx/encoder_model_fp16.onnx": { bytes: 41332612, sha256: "572e94410d027b338fe74b73cccb335cc4f649485ae0b8e36663971f8bdfec7d" },
      "onnx/encoder_model_quantized.onnx": { bytes: 23201320, sha256: "6e8001198c490bbae018c0044f630c2915efb826bad957006ce36152d0ab2a10" },
      "preprocessor_config.json": { bytes: 339, sha256: "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d" },
      "tokenizer.json": { bytes: 2405679, sha256: "5eb60cec1e77aeeb6869a2bb5a8e01a84c3fe5d072d75369343021fe6f5310d0" },
      "tokenizer_config.json": { bytes: 282662, sha256: "93879c3dccdd4b976f709acd85b44778873f30c275e67026f30ca1e4c975230c" },
    },
  },
  {
    id: "small",
    label: "Best, but big",
    repo: "onnx-community/whisper-small.en",
    revision: "482fb8ba081b6e906f92efe103622316b2a0cc69",
    dtype: DTYPE,
    files: {
      "config.json": { bytes: 2203, sha256: "8825c4174cb86f94d9fa67614942f8aa17bfbbdf2fae5426d4adfd0bc5893c43" },
      "generation_config.json": { bytes: 1956, sha256: "5490747ca976d6b3765280a0697d66489020c2afa6e754244d9cd093e1639331" },
      "onnx/decoder_model_merged_q4.onnx": { bytes: 233146255, sha256: "86a8c61d69876771dda2717b6f7037deb4f55dbc54fac9d6c13520036e4ba88f" },
      "onnx/decoder_model_merged_quantized.onnx": { bytes: 156750076, sha256: "29132c41903c252d0f2b9e59ee1e7d75f7d0b64d37f3e36d1ecc4a1a1af62953" },
      "onnx/encoder_model_fp16.onnx": { bytes: 176607756, sha256: "719a2f2d4450fef5bba1cf9df585336ddd1fddcf2ed0011a274d89609b25ccd2" },
      "onnx/encoder_model_quantized.onnx": { bytes: 92326170, sha256: "dae677b93ca77f911d858238e277026fa8f95a94cb899ea443ec78ee62726edf" },
      "preprocessor_config.json": { bytes: 339, sha256: "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d" },
      "tokenizer.json": { bytes: 2405679, sha256: "5eb60cec1e77aeeb6869a2bb5a8e01a84c3fe5d072d75369343021fe6f5310d0" },
      "tokenizer_config.json": { bytes: 282662, sha256: "93879c3dccdd4b976f709acd85b44778873f30c275e67026f30ca1e4c975230c" },
    },
  },
];

/** onnxruntime-web's WebAssembly is 27 MB, over Cloudflare's 25 MiB asset limit, so it lives on the model host too. */
export const ORT_WASM = "ort-wasm-simd-threaded.asyncify.wasm";

export function modelById(id: string): SpeechModel | undefined {
  return SPEECH_MODELS.find((m) => m.id === id);
}

/** Every file a device needs for a model. */
export function filesFor(model: SpeechModel, device: SpeechDevice): string[] {
  return Object.keys(model.files).filter((p) => !p.startsWith("onnx/") || WEIGHTS[device].includes(p));
}

export function downloadBytes(model: SpeechModel, device: SpeechDevice): number {
  return filesFor(model, device).reduce((n, p) => n + (model.files[p]?.bytes ?? 0), 0);
}
