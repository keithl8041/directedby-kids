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

### 4. AI plan
Pull stills from the clips in `private-clips/`, and call Claude straight from the browser using a key typed into the page. Return the `EditPlan` from SPEC 5.6 and validate it.

**Pass:** five runs give five plans that are valid after the repair rules. Record tokens and cost per run for `claude-sonnet-5-5` and `claude-haiku-5-5`. Confirm the key goes nowhere except `api.anthropic.com`.

### 5. Speech to text
Transcribe a noisy clip of children talking, with the model running in a worker.

**Pass:** Keith reads the transcript beside the clip and judges it good enough to find a key line. Record model size, time taken, and whether it needed WebGPU.

## Keith does

- [ ] Put your full legal name in `LICENSE`
- [ ] Connect the repo and `directedby.kids` to Cloudflare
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
| Export, all four shapes | | | | |
| Sync at start, middle and end | | | | |
| 5-minute export: time and memory | | | | |
| AI plan, 5 runs: valid count and cost | | | | |
| Transcript useful? | | | | |

**Finish by** writing a short summary: what worked, what didn't, and which parts of `SPEC.md` should change. Then stop and wait for Keith.
