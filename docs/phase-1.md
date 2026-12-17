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
