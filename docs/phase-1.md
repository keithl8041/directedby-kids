# Phase 1: editor without AI

SPEC 10: clips, cutting, undo, autosave, four filters, titles, a small sound library, voiceover, own music, export.
*Done when two children make a one-minute film without adult help.* That test is Keith's; everything below is checked in a real browser first.

Keith said go on 2026-12-17. The USB stick and Mac checks from phase 0 are still open; if a real stick behaves differently, import may need rework.

## Decisions made while building

These are calls I made so the work could carry on. Each can be changed.

- **One clip library, many films.** Clips are copied once into the browser and shared by every film. Each film keeps its own list of clips (its "bin"). Removing a clip from a film doesn't delete the copy.
- **New clips go straight into the film,** in recording order, so there is something to play at once. Directors then cut and reorder.
- **Story (flow step 2) waits for phase 2.** Its main part is the AI pitches. Steps here: Clips, Cut, Magic, Premiere.
- **Beginning, Middle and End** are labels over one row of clips, not three separate rows.
- **The four filters:** Black and White, Old Film, Sunny and Dream. The other four come in phase 3.
- **Transitions** aren't in the phase 1 list, so cuts only.
- **Sound library: our own sounds,** made by `scripts/make-sounds.ts` from code, so there's no licence question. They're simple. A better library (for example CC0 packs) needs Keith's OK, as it adds files over 1 MB.
- **The sound list is `src/sounds/manifest.json`,** not `sounds/manifest.json` as SPEC 4.4 says, because the app reads it at build time. The sound files are in `public/sounds/`. Proposed SPEC change: name that path.
- **Music lowers under voiceover.** Talking in the clips themselves isn't detected yet.
- **Preview** plays clips through hidden `<video>` elements and draws every frame with the same WebGL renderer, filters and titles as export. Export decodes frame by frame, so the two can differ by a frame at a cut, never in look.
- **The editor runs on lab.directedby.kids** while it's being built. directedby.kids stays "coming soon" until Keith says otherwise, because phase 3 (privacy pages, the `.kids` checks) comes before a public launch.

## Steps

1. **Project document and undo.** One JSON document per film, pure edit functions, unlimited undo and redo, autosave to IndexedDB, list of films with rename, duplicate and delete. Unit tests for every edit and for undo.
2. **Editor shell.** Films list, the four steps, Undo and Redo always visible, the preview player.
3. **Clips.** The three ways in from SPEC 4.7, using the phase 0 importer. Clip cards with picture, length, play, rename, remove.
4. **Cut.** One row of clips. Trim handles with the frame shown live, split at the playhead, reorder by dragging or with buttons, duplicate, delete. Per clip: volume, mute, slow motion, speed up.
5. **Look.** Four filters for one clip or the whole film, each with a strength slider.
6. **Words.** Opening title, caption, "meanwhile" card and the "Directed by" credit (SPEC 4.3).
7. **Sound.** Library sounds placed at the playhead, own music, voiceover with a 3-2-1 countdown and retake. Music lowers under voiceover.
8. **Premiere.** Make My Movie with progress, cancel and a warning if the tab closes. Watch full screen, then save the MP4.

## Progress

Each step lists what was tested in a real browser and what wasn't.

### 2026-12-17: first pass of every step

Everything below was run in Chrome through Playwright, on the dev server and on the deployed lab site (lab.directedby.kids) with the real security headers. Tests: `tests/unit/project.test.ts` (edits, undo, sound timing), `tests/e2e/app-editor.spec.ts` and `tests/e2e/app-sound.spec.ts`.

- **Films list:** new, open, rename, duplicate, delete with a check first. The browser is asked to keep the storage, and the page says plainly that clearing site data deletes films.
- **Undo and redo:** always visible, also Ctrl+Z and Ctrl+Shift+Z. A slider or trim drag is one step. Text boxes keep their own undo.
- **Autosave:** 0.4 s after each change and when leaving. Tested by reloading mid-edit.
- **Clips:** From my camera (read-only folder access), Get new clips from my camera, From this laptop, drag and drop, all using the phase 0 importer. Watch them all before copying. Clips go into the film as each copy is checked, so a pulled cable keeps what's done. Help for a camera that doesn't show up, and a note for grown-ups on clearing the card. Up to 100 clips a film.
- **Cut:** one row with Beginning, Middle and End labels. One "Make voices louder" button (SPEC 4.8), with a gentle limiter on every mix so louder never crackles. Trim handles show the frame being chosen. Split at the playhead, move by dragging or with buttons, copy, delete. Slow motion, speed up, volume, sound off.
- **Look:** Black and White, Old Film, Sunny and Dream, for the whole film or one part, each with a strength slider. Old Film's flicker is 1.3 times a second and 4% bright, under the three-flashes rule.
- **Words:** opening title, "words on their own" cards, captions, and the "Directed by" card with "directedby.kids" small underneath. Blank names read "Directed by kids". Four styles.
- **Sound:** 16 effects and 4 songs, made by `scripts/make-sounds.ts` (884 KB). Voiceover with 3-2-1 and Try that again. Own music (MP3, WAV, M4A). Music lowers under voiceover. The export test checks a sound at 2 s, voiceover from 4 s and own music at 7 s land at those times.
- **Premiere:** shape choice with the most common shape starred, Make My Movie with progress and Stop, a warning if the tab is closed, watch full screen, Save my movie (downloads "<film name>.mp4").

**Checked by eye** from screenshots: the preview and the exported film both show the title card, a caption, the filters, and portrait and square clips on a blurred background.

**Not tested yet:**
- Real camera folder access (`showDirectoryPicker` can't be driven by Playwright). The same importer passed in phase 0.
- Music getting quieter under voiceover is unit-tested, but not measured in an exported film.
- How it feels to a 7-year-old. That's the "two children make a one-minute film" test.
- Mac, and Edge.

**Not done:**
- The picture guide (SPEC 4.7 step 1) is our own simple drawings, with Mac and Windows folder windows. The drive name in it ("NO NAME", "USB Drive") is a guess until the real camera arrives.
- Thumbnails of clips before they're copied. "Watch them all" plays them instead.
- What happens when a browser won't save the film (the damaged-profile case from phase 0). Waiting for Keith's choice.

**CI:** green on 2026-12-17 (18 browser tests in 6.9 minutes on Linux). It had been red since `b49c95e` in phase 0, because the "not enough room" test relied on a Chrome quota override that doesn't work in Linux CI. Only local runs were being checked, so this went unnoticed for a day. The test now fakes the storage numbers in the page.
