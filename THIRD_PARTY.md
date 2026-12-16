# Third-party components

Add a row in the same commit that adds the component. Include the licence text where the licence requires it. `npm run licences` fails if a shipped package is missing from this table.

Only what ships to the browser is listed. Build and test tools (Vite, TypeScript, Vitest, Playwright, Wrangler) are not shipped.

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

Sounds are listed in `sounds/manifest.json`.

## Licence texts

### Apache-2.0 (@anthropic-ai/sdk, @opentelemetry/api)

Licensed under the Apache License, Version 2.0. A copy is at https://www.apache.org/licenses/LICENSE-2.0. Copyright Anthropic, PBC (@anthropic-ai/sdk) and The OpenTelemetry Authors (@opentelemetry/api). Neither package ships a NOTICE file.

### MIT and Unlicense packages

standardwebhooks (MIT per its package.json; the package ships no licence file. Repository: github.com/standard-webhooks/standard-webhooks), @stablelib/base64 (Copyright (C) 2016 Dmitry Chestnykh), fast-sha256 (Unlicense, public domain), json-schema-to-ts and ts-algebra (Copyright (c) 2020 Thomas Aribart), @babel/runtime (Copyright (c) 2014-present Sebastian McKenzie and other contributors). The MIT licence text is the one given for React below, with each holder's own copyright line.

### Mediabunny (MPL-2.0)

Copyright (c) Vanilagy. Used unmodified. Mediabunny is licensed under the Mozilla Public License 2.0, a copy of which is at https://mozilla.org/MPL/2.0/. Its source code is available at https://github.com/Vanilagy/mediabunny. If we ever change a Mediabunny file, the changed file must stay under MPL-2.0 and its source must be published.

### React, react-dom, scheduler (MIT)

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
