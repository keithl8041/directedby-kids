# Third-party components

Add a row in the same commit that adds the component. Include the licence text where the licence requires it. `npm run licences` fails if a shipped package is missing from this table.

Only what ships to the browser is listed. Build and test tools (Vite, TypeScript, Vitest, Playwright, Wrangler, espeak-ng for test clips) are not shipped. Node-only packages that a shipped package lists but browsers never load are in `scripts/not-shipped.json`, with the reason.

| Component | Version | Licence | Used for | Changed? |
|---|---|---|---|---|
| react | 19.3.1 | MIT | Interface | No |
| react-dom | 19.3.1 | MIT | Interface | No |
| scheduler | 0.28.0 | MIT | Part of react-dom | No |
| mediabunny | 1.66.8 | MPL-2.0 | Reading, decoding and encoding video | No |
| @anthropic-ai/sdk | 1.22.0 | Apache-2.0 | Calling Claude from the browser | No |
| @opentelemetry/api | 1.10.0 | Apache-2.0 | Part of @anthropic-ai/sdk (tracing hooks, unused) | No |
| standardwebhooks | 1.3.0 | MIT | Part of @anthropic-ai/sdk (unused here) | No |
| @stablelib/base64 | 1.0.1 | MIT | Part of standardwebhooks | No |
| fast-sha256 | 1.3.0 | Unlicense | Part of standardwebhooks | No |
| json-schema-to-ts | 3.1.1 | MIT | Types for @anthropic-ai/sdk (not bundled) | No |
| ts-algebra | 2.0.0 | MIT | Types for json-schema-to-ts (not bundled) | No |
| @babel/runtime | 7.29.20 | MIT | Dependency of json-schema-to-ts (not bundled) | No |
| @huggingface/transformers | 4.3.2 | Apache-2.0 | Speech to text (runs Whisper in a worker) | No |
| @huggingface/jinja | 0.5.13 | MIT | Part of @huggingface/transformers | No |
| @huggingface/tokenizers | 0.2.0 | Apache-2.0 | Part of @huggingface/transformers | No |
| onnxruntime-web | 1.31.0-dev.20260914-8d85527a0 | MIT | Runs the speech model. Its WebAssembly is served from the model host | No |
| onnxruntime-common | 1.30.0 | MIT | Part of onnxruntime-web | No |
| flatbuffers | 25.9.23 | Apache-2.0 | Part of onnxruntime-web | No |
| guid-typescript | 1.0.9 | ISC | Part of onnxruntime-web | No |
| long | 5.3.2 | Apache-2.0 | Part of onnxruntime-web | No |
| platform | 1.3.6 | MIT | Part of onnxruntime-web | No |
| protobufjs | 7.6.6 | BSD-3-Clause | Part of onnxruntime-web | No |
| @protobufjs/aspromise | 1.1.2 | BSD-3-Clause | Part of protobufjs | No |
| @protobufjs/base64 | 1.1.2 | BSD-3-Clause | Part of protobufjs | No |
| @protobufjs/codegen | 2.0.5 | BSD-3-Clause | Part of protobufjs | No |
| @protobufjs/eventemitter | 1.1.1 | BSD-3-Clause | Part of protobufjs | No |
| @protobufjs/fetch | 1.1.1 | BSD-3-Clause | Part of protobufjs | No |
| @protobufjs/float | 1.0.2 | BSD-3-Clause | Part of protobufjs | No |
| @protobufjs/path | 1.1.2 | BSD-3-Clause | Part of protobufjs | No |
| @protobufjs/pool | 1.1.0 | BSD-3-Clause | Part of protobufjs | No |
| @protobufjs/utf8 | 1.1.2 | BSD-3-Clause | Part of protobufjs | No |
| Whisper tiny.en, base.en, small.en (ONNX, onnx-community) | pinned in `src/speech/models.ts` | Apache-2.0 (model cards); OpenAI's Whisper release is MIT | Speech model weights, served from the model host | No |
| Andika (font), SIL International | Google Fonts v27, via Fontsource 5.3.1 | OFL-1.1 | Body text (`src/app/fonts/andika-*.woff2`) | Latin subset by Fontsource, as shipped |
| Fredoka (font), The Fredoka Project Authors | Google Fonts v17, via Fontsource 5.3.1 | OFL-1.1 | Headings and buttons (`src/app/fonts/fredoka.woff2`) | Latin subset by Fontsource, as shipped |

Sounds are listed in `sounds/manifest.json`.

## Licence texts

### Apache-2.0 (@anthropic-ai/sdk, @opentelemetry/api, @huggingface/transformers, @huggingface/tokenizers, flatbuffers, long, Whisper ONNX weights)

Licensed under the Apache License, Version 2.0. A copy is at https://www.apache.org/licenses/LICENSE-2.0. Copyright Anthropic, PBC (@anthropic-ai/sdk), The OpenTelemetry Authors (@opentelemetry/api), Hugging Face (@huggingface/transformers, @huggingface/tokenizers), Google Inc. (flatbuffers), Daniel Wirtz (long), and OpenAI (Whisper weights). None of these packages ships a NOTICE file.

### ONNX Runtime (MIT)

Copyright (c) Microsoft Corporation. onnxruntime-web and onnxruntime-common, including the WebAssembly build, which was checked by hand: see `scripts/reviewed-wasm.json`. The runtime's own third-party notices are at https://github.com/microsoft/onnxruntime/blob/main/ThirdPartyNotices.txt.

### BSD-3-Clause (protobufjs and @protobufjs/*)

Copyright (c) 2016, Daniel Wirtz. All rights reserved. Redistribution and use in source and binary forms, with or without modification, are permitted provided that the copyright notice, this list of conditions and the disclaimer are retained. The full text is in each package's LICENSE file.

### MIT and Unlicense packages

standardwebhooks (MIT per its package.json; the package ships no licence file. Repository: github.com/standard-webhooks/standard-webhooks), @stablelib/base64 (Copyright (C) 2016 Dmitry Chestnykh), fast-sha256 (Unlicense, public domain), json-schema-to-ts and ts-algebra (Copyright (c) 2020 Thomas Aribart), @huggingface/jinja (Copyright (c) Hugging Face), platform (Copyright 2014-2020 Benjamin Tan, Copyright 2011-2013 John-David Dalton), guid-typescript (ISC), @babel/runtime (Copyright (c) 2014-present Sebastian McKenzie and other contributors). The MIT licence text is the one given for React below, with each holder's own copyright line.

### Mediabunny (MPL-2.0)

Copyright (c) Vanilagy. Used unmodified. Mediabunny is licensed under the Mozilla Public License 2.0, a copy of which is at https://mozilla.org/MPL/2.0/. Its source code is available at https://github.com/Vanilagy/mediabunny. If we ever change a Mediabunny file, the changed file must stay under MPL-2.0 and its source must be published.

### Fonts: Andika and Fredoka (SIL Open Font License 1.1)

Andika: Copyright (c) 2004-2022 SIL International. Fredoka: Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One). Both are licensed under the SIL Open Font License, Version 1.1, which allows the fonts to be bundled with software and served with a web page. Neither copyright notice declares a Reserved Font Name. The full licence text is served with the site, at `/licences/OFL-Andika.txt` and `/licences/OFL-Fredoka.txt` (from `public/licences/`), and is at https://openfontlicense.org. The fonts are never sold on their own.

### React, react-dom, scheduler (MIT)

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
