# Phase 0: prove the risky parts

Find out whether the design works before building an interface. Plain test pages are enough: no styling, no app structure, nothing to polish. Keep them under `/lab`, and keep `/lab` out of the production build.

Record results in the table at the end as you go. A clear "no" is a good result.

## Claude Code does

### 1. Scaffold
Vite, React, strict TypeScript, Vitest, Playwright, Cloudflare Workers static assets, and CI running types, tests and the licence check. Add the security headers from SPEC section 7 now, because they affect every later test.

**Pass:** builds, tests run in CI, and a preview deploys once Keith has connected Cloudflare.

### 2. Import
Run `scripts/make-fake-camera.sh`. Build a page that picks a folder read-only, finds the videos and copies them to private browser storage, following SPEC 4.7.

**Pass, using the fake card:**
- 12 clips open from the main folder, including the duplicate and the cut-off clip, plus 1 from the second folder
- `MOV_0012` (unreadable) and `MOV_0013` (empty) are reported by name
- the `._` file, `.Trashes` and `README.TXT` are ignored
- `MOV_0003` and `MOV_0011` are spotted as the same footage
- the two different clips called `MOV_0001` are both kept
- the 0.4-second clip is flagged "Oops?", and the 2000-01-01 date is ignored
- importing again copies nothing new
- the source folder is byte-for-byte unchanged

**Built.** The test page is `/lab/import.html` on the dev server (`npm run dev`, then open http://localhost:5173/lab/import.html). The logic is in `src/import/` so phase 1 can reuse it. Every rule above has an automated test: unit tests on the card in Node (`tests/unit/inspect.test.ts`), and browser tests (`tests/e2e/lab-import.spec.ts`) that run the page against a copy of the card, including a cable pulled out mid-copy. What only a person can check is the real USB stick on a Mac and Windows: see the results table.

**How to run the USB test.** Plug in the stick, open the page in Chrome or Edge and press **From my camera**. Choose the stick itself. If the browser refuses it, choose `DCIM` instead, and note which one worked. Check the table against the list above, then press **Copy 11 clips**. For the cable test: press **Delete all copied clips**, import again, and pull the stick out while a big clip (MOV_0001, 0002 or 0008) is copying. Plug it back in and press **Carry on**. The browser may ask for permission again.

### 3. Render and export
Join the normal fake clips into one film with one WebGL filter, and export an MP4 for each of the four shapes.

**Pass:**
- H.264 and AAC, at 30 fps, length within one frame of the plan
- beep and white flash line up at the start, middle and end, within one frame
- the 18 fps clip has repeated frames, not blended ones
- a 5-minute export finishes without running out of memory. Record the time taken and peak memory.

**Built.** The test page is `/lab/export.html`. Import the fake card first on `/lab/import.html`, because it uses the copied clips. The film model is in `src/film/` and the renderer and exporter in `src/render/`. The same WebGL renderer draws each frame for both preview and export. Clips of another shape sit on a blurred copy of themselves. `tests/e2e/lab-export.spec.ts` exports all four shapes and checks the codecs, the length, the flashes against the beeps, the repeated frames in the 18 fps clip, and the black-and-white filter on one clip. The 5-minute test runs only with `LONG_EXPORT=1`, because it takes about 10 minutes.

**AAC.** Chromium on Linux has no AAC encoder, so the page falls back to Opus inside the MP4 and says so. Chrome on Mac and Windows should have AAC; check it there. Mediabunny's AAC add-on is labelled MPL-2.0 but is built from libavcodec, which is LGPL, so I left it out (rule 7).

**Storage.** The film is written to the browser's private storage through a sync access handle in the worker. Before starting, the export checks there's room, and if there isn't it says so in plain words. It also clears old films when the page opens. On 2026-12-17, Keith's normal Chrome 158 profile refused to grow a film past 48 to 80 MB, although Chrome reported 10.7 GB free and the disk had 39 GB free. It failed the same way with `createWritable` and with a sync access handle. Clearing the site's data and turning off extensions didn't help. Incognito and a new profile worked, and so did ten portrait phone-like clips in a clean Chrome 158 profile here. So the old profile's storage is damaged, and our code isn't at fault. A child's laptop could get into the same state. Phase 1 should decide what happens then: keep short films in memory, or save straight to a file the child picks (SPEC 4.6). The lab page shows the write details when storage fails.

### 4. AI plan
Pull stills from the clips in `private-clips/`, and call Claude straight from the browser using a key typed into the page. Return the `EditPlan` from SPEC 5.6 and validate it.

**Pass:** five runs give five plans that are valid after the repair rules. Record tokens and cost per run for `claude-sonnet-5-5` and `claude-haiku-5-5`. Confirm the key goes nowhere except `api.anthropic.com`.

**Built.** The test page is `/lab/ai.html`. Import clips first on `/lab/import.html`; to use `private-clips/`, choose that folder with **From my laptop**. The page makes up to 3 stills per clip (40 per film, 512 px), shows them before anything is sent, and lets you remove any. The key lives only in the password box and is cleared by **Forget key**. Plans are checked and repaired by `src/ai/editPlan.ts`. Each run shows tokens and cost. `tests/e2e/lab-ai.spec.ts` uses a stand-in for the API and checks that every request goes to `api.anthropic.com` and that the key is in no other request, no URL, and not in local storage, session storage or cookies. It does not yet check IndexedDB. Real runs need Keith's key.

I added one field to the plan, `safetyMessage`, so Claude can say plainly when it won't use a clip. Keith agreed, and SPEC 5.6 now has it.

### 5. Speech to text
Transcribe a noisy clip of children talking, with the model running in a worker.

**Pass:** Keith reads the transcript beside the clip and judges it good enough to find a key line. Record model size, time taken, and whether it needed WebGPU.

**Built.** The test page is `/lab/speech.html`. Run `node scripts/fetch-models.ts --model all --device all` first: it downloads the pinned Whisper files into `models/` (git-ignored) and checks each SHA-256. The dev server serves that folder at `/model-host/`, standing in for the model host. In production the models and the 27 MB runtime WebAssembly (over Cloudflare's 25 MiB asset limit) come from `https://assets.directedby.kids/`, which doesn't exist yet. Code is in `src/speech/`; it runs in a worker. `scripts/make-speech-clip.sh` makes `fake-speech/speech.mp4`: two synthetic voices (espeak-ng, a test tool only) over pink noise, no real children.

Results on the fake clip (24.5 s), headless Chromium on Linux, processor only (no WebGPU here):

| Model | Download | Load | Listening, 1 thread | Listening, 2 threads | Transcript |
|---|---|---|---|---|---|
| tiny.en | 41.5 MB | 1.5 s | 2.8 s | 2.1 s | First line garbled, the rest right |
| base.en | 77 MB | 2.0 s | 4.9 s | - | "candy bear" for "teddy bear", otherwise right |
| small.en | 249 MB | 3.4 s | 13.8 s | 8.7 s | "candy bear", otherwise right |

Times are lines, not words, and are accurate to about a second. Threads need cross-origin isolation, so `public/_headers` also sends `Cross-Origin-Embedder-Policy: require-corp`. Every browser test passes with it.

Results on the same clip in real Chrome on Keith's Windows desktop (Ryzen 7 9800X3D, GeForce RTX 5080), 4 threads. Seconds; "sound" is getting the sound out of the clip.

| Model | Ran on | Load | Sound | Listening | Transcript |
|---|---|---|---|---|---|
| tiny.en | Processor | 1.0 | 1.1 | 0.9 | First line garbled ("Tandy Mayor"), "Lord" for "Look", the rest right |
| base.en | Processor | 0.8 | 1.1 | 1.5 | "Tandy Mare", "Ound him", otherwise right |
| small.en | Processor | 1.6 | 1.3 | 3.9 | "candy bear", otherwise right |
| tiny.en | Graphics card | 0.8 | 1.3 | 2.2 | Worse than on the processor: line 3 garbled |
| base.en | Graphics card | 1.0 | 1.3 | 1.1 | "candy bear", "Ound him", otherwise right |
| small.en | Graphics card | 2.0 | 1.1 | 1.2 | "candy bear", otherwise right |

WebGPU works. It makes small.en about three times faster but doesn't help the tiny model. A desktop this fast is far quicker than a typical school laptop, so these times are a best case.

Tests: `tests/unit/speech.test.ts` covers resampling and transcript clean-up. `tests/e2e/lab-speech.spec.ts` runs the tiny model on the clip and checks threads are used, most words are heard, "found him" is found near the right time, clicking a line moves the video, and nothing goes to another site. CI makes the clip (espeak-ng) and fetches the tiny model, so it runs there too.

Keith's phone clips were tried on 2026-12-17; see Results.

### Deployed

- **https://directedby.kids** is the real site's build: a "coming soon" page with a link to the test pages. Deploy with `npm run deploy`.
- **https://lab.directedby.kids** has the lab pages, on their own Worker (`wrangler.lab.jsonc`), so the real build still never contains them. Deploy with `npm run deploy:lab`.
- The model host is **https://assets.directedby.kids**: an R2 bucket, `directedby-kids-assets`, with CORS for directedby.kids and lab.directedby.kids only (`scripts/r2-cors.json`). Upload with `node scripts/upload-models.ts`, which checks every file's SHA-256 first. All three models for both devices plus the runtime WebAssembly come to 1.1 GB.
- Speech works on the lab site. In real Chrome on Keith's desktop on 2026-12-17, with a first download from the host: tiny on the processor loaded in 6.6 s and listened in 1.0 s; base on the processor, 10.1 s and 1.6 s; small on the graphics card, 49.7 s and 2.2 s. The transcripts matched the dev server's. Every request went to lab.directedby.kids or assets.directedby.kids.
- The runtime's own script (53 KB) is served from the site itself. Its threads start by loading it, and a worker can only load a script from its own site. When it was bundled into the speech worker, the threads ran the worker's code instead and model loading hung with no error.
- Cloudflare adds a bot-check script to every page. Our CSP blocks it, so it never runs, but each page logs an error. Turn it off in the dashboard: directedby.kids, Security, Bots.

## Keith does

- [x] Put your full legal name in `LICENSE`
- [x] Connect the repo and `directedby.kids` to Cloudflare
- [ ] Turn off Cloudflare's bot check for directedby.kids (Security, Bots), so no script is added to our pages
- [x] Decide whether to turn on R2 for the model host, `assets.directedby.kids`
- [ ] Create a Claude Console API key with a low spending limit. Type it into the test page only, never into a chat or file.
- [ ] Put about 10 phone clips in `private-clips/`, at least one with children talking over noise. On iPhone, set Camera > Formats to Most Compatible first.
- [ ] Copy the **contents** of `fake-cs8/` to an empty USB stick, including hidden files
- [ ] On a Mac **and** a Windows laptop: import from the stick, then repeat and pull it out halfway
- [ ] On both: play an exported film and check the picture and sound

Automated tests can't cover the USB steps. They are the main thing only a person can prove.

## Results

| Test | Mac | Windows | Pass? | Notes |
|---|---|---|---|---|
| Browser accepts the drive itself | | | | |
| Browser accepts the `DCIM` folder | | | | |
| Import rules | | | Automated: yes | All 8 rules pass in headless Chromium on Linux, from a folder handle and from the folder picker. Not yet tried from a real USB stick. |
| Stick pulled out mid-copy, then carry on | | | Automated: yes | Simulated read error partway through a clip: finished clips kept, no partial file left, Carry on finishes. A real unplug may fail differently. |
| Export, all four shapes | | | Automated: yes | Linux, headless Chromium: H.264 at 30 fps, length exact to the frame, 18 fps clip repeats frames. Sound was Opus, not AAC (no AAC encoder on Linux). Windows (Chromium, Keith's desktop): all four shapes pass, and AAC is available. Check AAC on a Mac. |
| Sync at start, middle and end | | | Automated: yes | Every flash and beep matched; worst gap 0 ms in all four shapes and the 5-minute film. |
| 5-minute export: time and memory | | Yes | Linux and Windows: yes | 16:9, 51 shots, 9,000 frames: 610 s (encode 461 s, render 143 s) with software WebGL and encoding. Peak memory across all Chromium processes 1.95 GB; page heap 16 MB. File 207 MB. Windows (Keith's desktop, Ryzen 7 9800X3D, RTX 5080), 2026-12-17: Chrome 158 took 23 s (encode 20 s) with 1.56 GB peak memory; Playwright's Chromium took 259 s (encode 195 s) with 1.86 GB, because it encodes in software. Sync within 9 ms in both. A school laptop will be slower; still to measure. |
| AI plan, 5 runs: valid count and cost | | Yes | Yes | `claude-sonnet-5-5`, Keith's 10 phone clips, 2026-12-17: 5 of 5 plans valid on the first attempt. 7,586 input and 1,025 to 1,198 output tokens per run, $0.025 to $0.027 a run ($0.131 for all 5), 8.6 to 10.5 s. One run needed one repair (the story summary was shortened or cleaned). `claude-haiku-5-5`, same clips: 5 of 5 valid on the first attempt, 1,587 to 2,179 output tokens, $0.0016 to $0.0018 a run ($0.0085 for all 5), 8.6 to 12.2 s. One run needed one repair (shot 3's times were clamped to the clip). Haiku costs about 15 times less, takes about as long, and writes longer plans. Whether its plans are as good needs a person to compare them. |
| Transcript useful? | | Yes | Yes, with a catch | Fake clip: yes with base or small, on Linux and Windows, processor or graphics card. Keith's 10 phone clips (Pixel, 5 to 15 s, Chrome 158, 2026-12-17): where people talk, small on the graphics card got nearly every word and split lines sensibly. Base on the processor was close but misheard a few words. Each clip took under 1 s to listen to, and the models loaded in 1 to 2 s from the browser's cache. **The catch:** on the 6 clips with no talking, Whisper made up text, "." or "Thank you." Lines with no words are now dropped. "Thank you." can't be dropped by its text alone, so phase 1 needs a check for whether anyone is talking, such as a voice detector or Whisper's no-speech score. Transcripts aren't kept in the repo. |

**Finish by** writing a short summary: what worked, what didn't, and which parts of `SPEC.md` should change. Then stop and wait for Keith.

## Summary (draft)

This is a draft. It can't be final until Keith has done the USB stick tests and tried exports on a Mac.

**What worked**
- **Import.** All 8 rules pass from a folder and from the file picker, on Linux and on Windows. A simulated cable pull keeps finished clips and carries on. Still unproven: a real stick on a Mac and on Windows.
- **Render and export.** One WebGL renderer serves preview and export. All four shapes are exact to the frame, with sound and picture in sync. An 18 fps clip gets repeated frames. A 5-minute film exported in 610 s using software rendering and 1.95 GB of memory. Windows Chromium has AAC; Linux falls back to Opus and says so.
- **AI plan.** Against a stand-in API: bad JSON is retried once, bad plans are repaired, and the key goes only to `api.anthropic.com`. The key isn't in any other request, URL, cookie, local or session storage, IndexedDB, the Cache API or private file storage. With Keith's key and 10 phone clips, Sonnet and Haiku each gave 5 valid plans out of 5, at about $0.026 and $0.0017 a run.
- **Speech to text.** Whisper runs in a worker, in the browser, with no upload. On the fake noisy clip, base and small catch nearly every word and tiny garbles some. WebGPU works and makes small about three times faster. On Keith's phone clips, small caught nearly every word, but Whisper makes up "Thank you." on clips with no talking (see Results).
- **Deploy.** It's an assets-only Worker with the full security headers and cross-origin isolation, live at directedby.kids, with the lab on lab.directedby.kids.

**What didn't, or isn't proven**
- Cloudflare adds a bot-check script to every page. The CSP blocks it, but the setting should be turned off (rule 6). Bot Fight Mode is off, but on 2026-12-17 the script was still there 10 minutes later. JavaScript detections must be off too.
- A damaged Chrome profile can refuse to save a film even with plenty of space free (see step 3, Storage). Phase 1 needs a fallback.
- Every number comes from a fast desktop or a Linux server. Nothing yet comes from a typical school laptop, which matters most for speech and export times.

**Changes to SPEC.md** (Keith agreed to all 5 on 2026-12-17; made, except the `main` branch and `www` points in 4)
1. **5.6:** add `safetyMessage` (a plain sentence when Claude won't use a clip), or drop it from the code.
2. **5.x model names:** withdrawn. I said `claude-haiku-5-5` didn't exist, but it does: Keith's runs on 2026-12-17 used it. SPEC names it again.
3. **7, Security:** add `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. Speech needs them for threads. Every model and sound on the R2 host must then be sent with CORS (or CORP) headers.
4. **7, Cloudflare:** say the lab may run on `lab.directedby.kids` as a separate Worker during phase 0, and that zone bot checks must stay off. Production currently deploys from this branch; the spec says `main`. Also: redirect `www`, which isn't done yet.
5. **5.5:** a speech default worth testing on real laptops is base on the processor, or small when WebGPU is available.
