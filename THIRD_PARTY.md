# Third-party components

Add a row in the same commit that adds the component. Include the licence text where the licence requires it. `npm run licences` fails if a shipped package is missing from this table.

Only what ships to the browser is listed. Build and test tools (Vite, TypeScript, Vitest, Playwright, Wrangler) are not shipped.

| Component | Version | Licence | Used for | Changed? |
|---|---|---|---|---|
| react | 19.3.1 | MIT | Interface | No |
| react-dom | 19.3.1 | MIT | Interface | No |
| scheduler | 0.28.0 | MIT | Part of react-dom | No |
| mediabunny | 1.66.8 | MPL-2.0 | Reading video files; later, decoding and encoding | No |

Sounds are listed in `sounds/manifest.json`.

## Licence texts

### Mediabunny (MPL-2.0)

Copyright (c) Vanilagy. Used unmodified. Mediabunny is licensed under the Mozilla Public License 2.0, a copy of which is at https://mozilla.org/MPL/2.0/. Its source code is available at https://github.com/Vanilagy/mediabunny. If we ever change a Mediabunny file, the changed file must stay under MPL-2.0 and its source must be published.

### React, react-dom, scheduler (MIT)

Copyright (c) Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
