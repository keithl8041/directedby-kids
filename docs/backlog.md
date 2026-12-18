# Backlog

Agreed with Keith on 2026-12-18. These come after AI-first Iteration 1 (`docs/phase-1.md`). They sit alongside Iterations 2 and 3 of the AI-first plan, not in place of them.

Each item has a goal, what the children (or grown-ups) see, how to build it, what "done" means, and the open questions. Sizes are rough: **S** is a day or less, **M** is a few days, **L** is a week or more.

The rules in `CLAUDE.md` apply to every item. The ones that come up most here:
- Nothing new goes to the AI.
- Everything except the AI works without a key.
- No third-party scripts.
- Content stays suitable for age 7.

| # | Item | Area | Size | Status |
|---|------|------|------|--------|
| B1 | Read it to me | Guiding | S | Ready |
| B2 | Story starters | Guiding | S | Ready |
| B3 | Try it with our clips | Guiding | M | **On hold: needs the sample clips** |
| B4 | The crew at work (fun waiting) | Guiding | S | Ready |
| B5 | Storyboard of the AI's cut | Guiding | M | Ready |
| B6 | Crew roles and a real premiere | Guiding | M | Ready |
| B7 | Phone clips: HEVC, portrait, variable frame rate | Compatibility | M | Ready (needs real phone clips) |
| B8 | Browser coverage and a support check | Compatibility | M | Ready |
| B9 | Low-power mode | Compatibility | S–M | Ready |
| B10 | Save fallback, and working offline | Compatibility | M | Ready |
| B11 | Touch and iPad | Compatibility | L | Ready (needs an iPad to try on) |

**Suggested order:** B7 → B1 → B2 → B4 → B8 → B11 → B10 → B9 → B5 → B6, with B3 whenever its material arrives.

- B7 comes first because it's the most likely day-one wall for real families.
- B1, B2 and B4 are small, and they help the youngest children the most.
- B8 has to come before B9, B10 and B11, because it gives the support check they all rely on.
- B11 comes straight after B8, because its WebKit project is the start of iPad testing, and the touch work changes Cut and order before B5 and B6 build on it.

---

## B1. Read it to me

**Goal.** A 7-year-old can use every screen without being able to read every word.

**What children see.**
- A small 🔊 button beside each instruction, status line, error message and AI note.
- Pressing it reads the text aloud. Pressing it again stops.
- One setting on My films, **Read things out loud automatically**, makes each new instruction play by itself. It's off by default.

**How.**
- Use the browser's `speechSynthesis`. It's built in, so there's no download, no key and nothing leaves the laptop. That keeps rule 5.
- Pick an English voice: prefer local voices (`voice.localService`) and the page's language.
- Add a `<Say text=…>` component next to the text it reads, so the words on screen and the words spoken can never drift apart. `<Say>` reads the same string.
- AI text (summaries, reasons) is read as plain text, exactly as shown.
- Add a slower rate (0.9) for clarity.
- Keep the auto-read setting in the IndexedDB `settings` store.
- When no voices are available, which happens on some Linux and Firefox builds, hide the 🔊 buttons entirely. Don't show a broken button.

**Files.**
- New: `src/app/Say.tsx`.
- Changed: each step screen.
- Settings live in `settings`, next to `speechConsent`.

**Done when:**
- Every step's main instruction and every error message has a 🔊 button.
- The browser tests stub `speechSynthesis` and check that each button speaks exactly the text on screen.
- There's no 🔊 button when `speechSynthesis.getVoices()` is empty.
- Tried by ear in Chrome and Edge on Windows.

**Open questions.**
- Should the narrator voice planned in SPEC 4.9 replace this later? Probably not. This is about reading the interface, and the narrator is part of the film.
- Some voices sound robotic. Worth a listen on a Chromebook.

---

## B2. Story starters

**Goal.** No child gets stuck at an empty "What's your film about?" box.

**What children see.**
- Above the story box, a row of big picture cards: 🕵️ Mystery, 🚀 Adventure, 😂 Silly, 🐾 Pet star, 🦸 Hero, 🎉 Party.
- Tapping a card fills the box with a fill-in sentence for that kind of story, with blanks to change. For Mystery: "Something has gone missing from ___. ___ follows the clues and finds ___."
- A **Fill in the blanks** helper moves the cursor from blank to blank.
- A 🎲 **Surprise me** card picks one at random.
- Kids can always just type their own story, and leaving the box empty is still fine, because the AI then picks the best story.

**How.**
- Keep the starters as data in `src/app/storyStarters.ts`: an emoji, a label and 2–3 sentence patterns each.
- Pick a random pattern per tap.
- Blanks are written `___`. Selecting the next blank is plain textarea selection logic.
- The starter only fills the box, so what's sent to the AI is the same story text as today. Nothing new is sent.
- Blanks a child leaves unfilled are removed before sending (turned into "something"), so the AI never sees `___`.

**Done when:**
- Unit test: the starters' text passes the age-7 check (a word list review in the test, plus by eye).
- Unit test: unfilled blanks are tidied before sending.
- Browser test: tap a card, then the story box contains the pattern, then Make my film sends tidied text.
- Fits phone width.

**Open questions.** Keith to review the starter wording. Same check as rule 9.

---

## B3. Try it with our clips (on hold)

**On hold** until we have sample clips. They must contain no real children (rule 8), must be suitable for age 7 (rule 9), and must be ours to ship.

**Goal.** A first-time visitor sees a finished film before using their own clips. It also shows parents the app working without a key.

**What they see.**
- On My films, a card: **Try it with our clips**. It makes a new film from 6–8 short sample clips (toys, a puppet pet, a bike ride, a garden).
- The film opens on Change it with a ready-made "AI cut", so it works with no key and no cost.
- A small badge says "Sample film". Kids can change it freely, and **Make a new film** starts their own.

**How.**
- Ship the clips in `public/samples/` (aim for under 15 MB in total; any bigger needs Keith's OK) along with a pre-made `EditPlan` JSON.
- Run that plan through the normal `applyPlan`, so it's exactly what the AI would have done.
- Copy the clips into OPFS like an import, so the whole editor behaves normally.

**Material needed.** Either Keith films toys and objects, or we make synthetic clips (rendered scenes). Decide who makes them and what licence they're under before building.

**Done when:** the sample film can be made, changed and exported with no key, offline, in a browser test.

---

## B4. The crew at work

**Goal.** 30–90 seconds of AI work feels like a film crew busy on your movie, not a spinner.

**What children see.**
- A strip that fills with each still as it's taken.
- Three crew cards that light up in turn:
  - 🎥 **The camera crew is watching your clips** (stills).
  - 🎧 **The sound crew is listening** (speech and loudness, with a download bar on first use).
  - ✂ **The editor is cutting your film** (the Claude call).
- Short, changing lines during the long editor wait ("Choosing the best bits…", "Finding the funny moments…", "Adding music…"), shown at a calm pace.
- **Stop** stays visible throughout.

**How.**
- `analyseClips` already reports `pictures`, `download` and `listening` stages. Add an `onStill` callback, or return stills as they're made, so the strip can show them live.
- Make object URLs from the cached JPEG blobs and revoke them when the screen closes.
- The editor stage has no real progress from Claude, so the lines are timed, not real. They must never claim something specific happened ("Found 3 funny bits" would be untrue).
- Respect `prefers-reduced-motion`: no sliding, just swaps.

**Files.** `src/app/StoryStep.tsx`, `src/ai/analyse.ts` (still callback), CSS.

**Done when:**
- Browser test: the stills strip fills with one image per still, and Stop works mid-way.
- The editor stage shows while the stand-in AI responds slowly (delay the route).
- No object URL is left behind.

---

## B5. Storyboard of the AI's cut

**Goal.** Children understand what the AI made and why, and feel safe to change it.

**What children see.**
- On the AI's film, and at the top of Change it, a strip of picture cards in film order, grouped under **Beginning / Middle / End**.
- Each card shows a still from the part, its length, and the AI's reason in a speech bubble ("A happy ending").
- Tapping a card jumps the preview there and selects that part in Cut and order.
- Title cards appear as cards with their words.
- Clips the AI left out are shown faded at the end, under **Not used**, with the AI's reason.
- A big **↺ Go back to the AI's version** button returns the film to exactly what the AI made, as one undoable step.

**How.**
- `project.ai.parts` already holds the section and reason by shot ID.
- Get the thumbnail at each shot's `inSec` from the existing thumbnail queue (`src/app/media.ts`).
- "The AI's version" means keeping a copy of the film as it was when the AI made it: `project.ai.film`, written once in `applyPlan`'s caller.
- Going back is a normal history `apply`, so Undo works.
- If a child has changed the credits names, going back must keep them. Directors decide (rule 4).
- Cards for parts the children have changed get a ✏ mark, which is useful later for Iteration 2's locking.

**Files.**
- New: `src/app/Storyboard.tsx`.
- Changed: `src/project/project.ts` (`AiNotes.film`), `src/app/AiNotesView.tsx`, `src/app/ChangeStep.tsx`.

**Done when:**
- Unit test: go back restores the AI's shots, titles and sounds but keeps the credits names.
- Browser test: change a part, go back, the change is gone, Undo brings it back.
- Tapping a card seeks the preview.
- Films made before this change (no `ai.film`) hide the button.

**Open questions.** Bump `projectVersion` for `ai.film`? It's optional, so old projects still read fine. Probably no bump needed.

---

## B6. Crew roles and a real premiere

**Goal.** A group of children share the film, and finishing feels like an event.

**What children see.**
- **Crew roles**, on Premiere, before the credits:
  - Kids add names to roles: 🎬 Director, 🎥 Camera, 🎧 Sound, ⭐ Starring, ✂ Editor, and a custom role.
  - The end credits become a short roll: "Directed by Ava and Sam / Camera: Sam / Starring: Biscuit the dog".
  - One name can have several roles.
- **Premiere mode:**
  - **🎟 Start the premiere** goes full screen.
  - Curtains open, there's a "Now showing" card with the film's name, then the film, then the credits.
  - At the end: a 👏 button (a clap sound from our library) and **Watch again**.
  - Make My Movie stays where it is. The premiere is for watching together.

**How.**
- Extend `Credits` in `src/film/film.ts` to hold `roles: {role, names}[]`.
- Keep `names` as the Director line, for older projects.
- `creditsText` builds the roll. Credits length grows with the number of lines: 4 s, plus 1 s for every 2 lines, capped at 10 s.
- The roll renders in both preview and export through the same `drawCard` path, so one renderer is kept.
- Names are never sent to the AI. The browser test already checks this; extend it to roles.
- Premiere mode uses the Fullscreen API on the preview container, with curtains as CSS.
- The "Now showing" card isn't part of the exported film. It's only the show.
- Respect `prefers-reduced-motion`.

**Done when:**
- Unit test: the credits text and length for 0, 1 and many roles.
- Old projects still read.
- Browser test: add roles, then Premiere shows them, and the export length includes the longer credits.
- Request bodies contain no role names.
- Full screen tried on Windows and a Chromebook if we have one.

---

## B7. Phone clips: HEVC, portrait, variable frame rate

**Goal.** Clips from family phones import, play and export correctly, or fail early in plain words.

**Why.**
- iPhones record HEVC by default. Chrome and Edge on Windows decode HEVC only with hardware support, and Firefox doesn't decode it at all.
- Phone video is often portrait, stored with a rotation flag, and recorded at a variable frame rate. All three can break preview and export in subtle ways: sideways video, drifting sound, wrong length.

**What exists.**
- `probe()` (`src/import/probe.ts`) already checks `canDecode()` and reports `cant-play` with "This laptop can't play this kind of video."
- It reads `displayWidth/Height`, which takes rotation into account.

**Work.**
1. **Collect real clips.** Keith records 3–4 short clips on an iPhone and an Android phone, with no children in them (rule 8), and puts them in `private-clips/phones/`:
   - iPhone, default HEVC, portrait.
   - iPhone, "Most Compatible" (H.264).
   - iPhone slow-motion, or 60 fps.
   - Android portrait.
2. **Rotation.**
   - Check that the player's `<video>` path and the export's decoder both show portrait clips upright.
   - `<video>` applies rotation itself. The export decodes raw frames, so the renderer must apply the rotation from Mediabunny's track metadata.
   - Add a fake portrait-rotated clip to `scripts/make-fake-camera.sh` (ffmpeg `-display_rotation`) so CI covers it.
3. **Variable frame rate.**
   - Export picks frames by time (`sourceTimeForFrame`), which should already handle it. Prove it with a VFR fake clip.
   - Check that sound and picture stay in sync after 60 s.
4. **HEVC.**
   - When `canDecode` fails, improve the message: "This clip is from a phone in a format this laptop can't play. On iPhone, choose Settings → Camera → Formats → Most Compatible for next time."
   - Also check the clips at the probe stage, so the child finds out at import, not at export.
5. **Odd audio.** Check that clips with no audio, mono audio or 48 kHz versus 44.1 kHz audio all mix.

**Done when:**
- Each real phone clip has been tried: import, preview, AI stills and export. Results go in `docs/phase-1.md`.
- CI covers rotated and VFR fakes.
- An HEVC clip on a laptop without support gets the new message at import.

**Open questions.** Transcoding HEVC in the browser isn't possible without a decoder, and a WASM HEVC decoder brings licensing problems. So the plan is the message, not conversion.

---

## B8. Browser coverage and a support check

**Goal.** Know exactly which browsers work, and give everyone else a friendly screen, not a broken editor.

**Work.**
1. **A support check at startup** (`src/app/support.ts`). It feature-detects each of these and records the result:
   - WebCodecs: `VideoDecoder` and `VideoEncoder`, plus `isConfigSupported` for H.264 encode at our export size.
   - `AudioEncoder` for AAC (or Opus).
   - WebGL2.
   - OPFS: `navigator.storage.getDirectory`.
   - `createSyncAccessHandle` in a worker.
   - `crossOriginIsolated`.
   - `showDirectoryPicker`, which is optional: without it, only **From this laptop** import is offered.
2. **The screens it gives.**
   - **Everything there:** nothing shown.
   - **Can edit but can't make the movie** (no H.264 encode): editing works, and Make My Movie explains "This browser can't save films yet. Try Chrome or Edge."
   - **Can't edit:** a friendly full screen: "Directed by Kids needs Chrome or Edge on a laptop for now," with what's missing listed under a **For grown-ups** fold.
3. **Playwright projects for WebKit and Firefox.**
   - Run the `app` smoke tests: open, import, preview and export.
   - Mark the known gaps with `test.fail` and a reason, so the matrix is honest and a fix flips them green.
   - Add this to CI, but keep the run under 30 minutes. Run the cross-browser projects on the smoke subset only.
4. **A support table** in `docs/phase-1.md`:
   - Columns: Chrome, Edge, Firefox, Safari (macOS), iPad Safari and Chromebook.
   - Rows: import, preview, AI, speech and export.
   - Mark each cell from a test or by hand, and say which.

**Done when:**
- The support check is unit-tested with faked globals.
- The WebKit and Firefox projects run in CI.
- The table is filled in.
- Each fallback screen has been seen by eye.

**iPad.** Keith confirmed on 2026-12-18 that iPad and touch are wanted. That work is B11.

---

## B9. Low-power mode

**Goal.** Older laptops and 4 GB Chromebooks can make a film without stuttering or crashing.

**What children see.**
- Mostly nothing: it just works.
- If the laptop is slow, preview runs smaller and Make My Movie makes a 720p film.
- A note in **For grown-ups** says "Making smaller films on this laptop to keep things smooth," with a switch to turn it off.

**How.**
- **Detect.** Any of these signals means slow:
  - `navigator.deviceMemory ≤ 4` (Chromium only).
  - `hardwareConcurrency ≤ 4`.
  - The first preview frames take over 50 ms to render.
  - Export runs slower than real time over its first 5 seconds.
- **Act.**
  - Preview at a third of the export size instead of half (`Player.size`).
  - Export at 720p (a new `OUTPUT_SIZE` tier) with a lower bitrate.
  - Speech always uses the base model.
  - Stills are made one at a time.
- Keep the choice in `settings`, and let the grown-up override it.
- Never change a film's shape, only its size.

**Files.** `src/render/exporter.ts`, `src/film/film.ts` (size tiers), `src/player/player.ts`, `src/ai/analyse.ts` (`speechChoice`), new `src/app/power.ts`.

**Done when:**
- Unit test: the signals map to the right mode.
- Browser test: force low power, then the export is 720p and the preview canvas is smaller.
- Measured on the slowest machine available: time to export 1 minute, and peak memory (the same method as Phase 0). Results go in `docs/phase-1.md`.

---

## B10. Save fallback, and working offline

**Goal.** Make My Movie never ends in a dead end. The editor also opens with no internet.

### Part 1: Save fallback

This settles the open decision from Phase 0, when Keith's damaged profile refused to write.

- **Now:** export writes to OPFS through a sync access handle, then offers the file. If OPFS is full or broken, it fails with "No room".
- **Fallback order:**
  1. OPFS, as now.
  2. **Straight to a file** with `showSaveFilePicker` (Chromium only). Ask "Where should we save your film?", then stream the export to that file. Nothing is kept in the browser's storage, so a full or broken store doesn't matter.
  3. **In memory**, for films under about 2 minutes: build in memory (Mediabunny `BufferTarget`), then download. Before starting, check the estimated size against `deviceMemory`.
  4. Otherwise: "This laptop doesn't have room to make this film. Try a shorter film, or free up some space," with **For grown-ups** details.
- The choice is automatic. Children only see "Where should we save your film?" in case 2.
- The room test and the faked quota test extend to cover each path.

### Part 2: Working offline

- Add a small hand-written service worker (no libraries) that caches the app shell and the sound library at install, version-keyed to the build.
- Cache the speech models after first download. They already come from the R2 host, and they're big, so this is opt-in through the speech consent.
- The AI needs the internet. Offline, the Story step says "The AI helper needs the internet. You can make it yourself now," and Make it myself works.
- COOP/COEP headers must still apply to cached responses. Test that `crossOriginIsolated` stays true when offline.
- Use the service worker only on the lab and real sites, not in dev.

**Done when:**
- Browser tests:
  - A faked broken OPFS falls back to save-to-file (the picker is stubbed), then to memory.
  - After one online visit, going offline (`context.setOffline(true)`) still opens the editor, plays a film and exports it.
- Tried with Keith's damaged profile, if it still exists.

**Open questions.** The service worker update policy: take a new version on the next visit, never mid-edit.

---

## B11. Touch and iPad

**Goal.** Children can make a whole film on an iPad, or on a touch-screen laptop or Chromebook, with fingers only.

There are two halves: touch everywhere, which helps every device, and iPad Safari itself, which has its own gaps. Start with touch, because it can be tested in Chromium's touch emulation before an iPad is to hand.

### Part 1: Touch everywhere

- **Big targets.** Every button, shot card and handle is at least 44 × 44 px with space between them. Audit with a browser test that measures the box of every interactive element.
- **No hover.** Nothing may be reachable only by hovering: tooltips, trim handles that appear on hover, or the play button on a thumbnail. Anything shown on hover is also shown on tap or always.
- **Reorder by dragging.** Cut and order supports dragging shots with Pointer Events, not HTML5 drag-and-drop, which doesn't work with touch on iPad.
  - Long press (about 300 ms) picks up a card, with a small lift and shadow.
  - Moving the card slides the others aside, and the row scrolls by itself near the edges.
  - The existing ← → move buttons stay, for children who find dragging hard, and for the keyboard.
  - `touch-action: none` goes only on the card being dragged, so the page still scrolls normally.
- **Trim with fingers.**
  - The trim handles get wide hit zones beyond their visible edge.
  - While dragging, a zoomed frame shows the exact picture, because the finger covers the handle.
  - A ± 0.1 s nudge pair is there for fine changes.
- **Scrubbing.** The preview timeline can be dragged with a finger, and pausing the film stays on the frame.
- **No accidents.**
  - Turn off double-tap zoom on controls (`touch-action: manipulation`) and the long-press callout and selection on cards (`-webkit-touch-callout: none`, `user-select: none`).
  - Keep pinch zoom for the page itself, for accessibility.
- **Layout.** Both landscape and portrait iPad (about 1024 × 768 to 1366 × 1024), and iPad Split View down to about 500 px wide. When the on-screen keyboard is up, the story box and its buttons stay visible (the `visualViewport` resize event).

### Part 2: iPad Safari

Check each of these first, and record the result in the B8 support table:
- `VideoDecoder`, `VideoEncoder`, `AudioEncoder`, WebGL2.
- OPFS and `createSyncAccessHandle`.
- `crossOriginIsolated` with our COOP/COEP headers.
- WebGPU, for small.en speech.

Then:
- **Bringing clips in.** There's no folder picker on iPad, so import is **From this iPad** (`<input type=file accept="video/*" multiple>`).
  - When clips come from Photos, iOS may convert HEVC to H.264 on the way in. Check what actually arrives (codec, size, rotation, date), because this could make B7 easier on iPad.
  - Check that a camera on USB-C shows up in the Files picker.
  - The camera guide gets an iPad version ("Plug the camera in, then choose it in Files").
- **Sound.**
  - On iPhone and iPad, the silent switch mutes Web Audio by default. Set `navigator.audioSession.type = "playback"` where it exists, so the film is heard.
  - Start the `AudioContext` from the first tap, and resume it after the app comes back from the background.
- **Memory.** iPad Safari kills tabs that use too much memory, without warning.
  - Measure a 1-minute and a 5-minute export on a real iPad.
  - Use low-power mode (B9) by default on iPad if needed.
  - Free decoders and frames as soon as each clip is done.
- **Saving the film.**
  - A download on iPad opens a sheet, not the Downloads folder. Offer **Save to Photos or Files** through `navigator.share({ files })`, which works on iPad Safari, and fall back to a download link.
  - Say plainly where the film went.
- **Full screen.** Element full screen works on iPad, so the premiere (B6) works. If it doesn't, use a full-window layout.
- **Keeping things.** Safari can clear storage for sites not used for 7 days unless the site is added to the Home Screen. Ask for persistent storage (already done), and tell grown-ups on iPad: "Add Directed by Kids to your Home Screen so your films are kept." Also add a web app manifest and icons, so it opens like an app (this fits B10's offline work).
- **Speech.** Whisper base on wasm may be too slow or heavy on iPad. Measure it, and if it is, offer the AI with pictures only on iPad.

### Done when

- **Browser tests in Chromium touch emulation (`hasTouch`, `isMobile`):** import, story, drag to reorder, trim with the handles, play and export, all with taps and touch drags only.
- **The 44 px target audit** passes on every screen.
- **The Playwright WebKit project** (from B8) runs the same touch suite with an iPad viewport. Mark the known gaps with `test.fail` and a reason.
- **On a real iPad** (Keith's, or a borrowed one):
  - Make a film from Photos clips, hear it with the silent switch on, and save it to Photos.
  - Record export time and whether the tab survived, in `docs/phase-1.md`.
- **On a touch-screen Windows laptop or Chromebook,** if available.

### Open questions

- Which iPad and iPadOS version is the minimum? That decides whether WebCodecs audio encoding and WebGPU can be relied on.
- iPhone is out of scope for now. The screen is too small for editing. Say so on phones: "Directed by Kids works best on a laptop or tablet."
