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

## AI first (Keith's change of direction, 2026-12-17)

Keith: the manual editor is too much work up front. The product is AI-first: children bring clips and type what the film is about, the AI makes a finished first cut, and then they change anything. Plan: `C:\Users\keith\.claude\plans\deep-petting-spindle.md`. Keith's choices: listen to speech from the start; with no story, the AI picks one; Sonnet 5.5 by default.

### Iteration 1: built

- **Flow:** My films → 1. Clips → 2. Story → 3. Change it → 4. Premiere. Cut and Magic are now tabs inside Change it.
- **For grown-ups: the AI helper.** Says what is sent, to whom, and who pays. The key is checked, then held in memory. "Remember on this laptop" is unticked by default. Forget key. A spending limit per film ($1 by default), kept outside the film so Undo can't reset it.
- **Make my film** (`src/ai/makeFilm.ts`):
  - Stills come from each clip. Loudness is measured in quarter seconds. Speech is transcribed only after the children agree to the one-off download (101.6 MB for small.en here). Each clip's results are cached, and the cache is versioned.
  - The AI sees short clip IDs (c1, c2…), the story, the stills, timed speech, and loud and quiet moments. It never sees file names, directors' names or video.
  - It answers with a plan that is checked by `validatePlan`, then turned into an ordinary film by `applyPlan` (`src/ai/apply.ts`).
- **The AI's film** plays straight away with its story summary, the reason for each part, and the clips it left out. **Use this film** is one undo step. **Try again** and **Change my story** change nothing until used. Change it shows the AI's reason for each part and a **Not used** tray.
- **No key:** "Make it myself" goes straight to Change it with the clips in order.
- **Silence:** Whisper invents "Thank you." over clips with no talking. Two rules now drop it:
  - Lines at the clip's background level are dropped.
  - A clip's only line is dropped when it's one of Whisper's usual inventions.
  On Keith's 10 phone clips, all 6 silent clips now say "no talking", and every real line is kept.

**Tested:**
- Unit tests: `applyPlan`, loudness and the silence rules, and the catalog matching the app.
- Browser tests (`tests/e2e/app-ai.spec.ts`) use a stand-in for Claude. They cover setup, the story, Make my film, the review, Use, Undo and Redo, changing a part, the film's length, and no key. They also check what was sent: the story, stills, sound notes and short IDs, with the key only in Anthropic's auth header, and no file names, directors' names or video. A listening test checks that speech goes as text.
- All of these also passed against the deployed lab site, including the speech model loading from the model host.
- Keith's clips through the whole analysis, in real Chrome, with the stand-in answering: 13.6 s for 10 clips (85 s of video, model already cached), a 0.5 MB request with 22 stills.

**Not tested yet:**
- A real Claude answer through the new flow. That needs Keith's key on the setup screen.
- Whether the cut is any good. That's Keith's judgement, then the children's.

### Proposed SPEC changes (for Keith)

1. **Section 3, the flow:** Clips → Story (typed, optional) → the AI's first cut, offered to keep → Change it (cut, look, words, sound) → Premiere. Without a key, Story offers Make it myself.
2. **Section 10, build order:** phase 1 becomes "AI first cut, then change anything". It covers the work in this document plus the AI setup, Make my film and the review. Phase 2 becomes "directing the AI": notes, the Funnier, Scarier, Faster, Shorter and Clearer story buttons, locking hand-made changes, Use some of it, and Go film more. The narrator stays in phase 3.
3. **Section 4.4:** the sound list is `src/sounds/manifest.json` (above).

## Clean, consistent screens (backlog B0, 2026-12-18)

Screenshots before and after: `SCREENS=<label> npx playwright test --project=app app-screens` puts them in `screens/<label>/<width>/` (git-ignored).

| Screen | What was wrong | Now |
|---|---|---|
| Everywhere | About 20 raw colours, 11 font sizes (rem and px), 4 corner sizes, spacing chosen case by case | Tokens in `:root` only. `tests/unit/styles.test.ts` fails on a raw colour or px font size, and checks 22 text and background pairs for AA contrast |
| Everywhere | Three tab styles: yellow (Change it), light purple (Look/Words/Sounds), filled (steps) | One rule: filled purple is "you are here" or "the next step"; yellow is "chosen". One `Tabs` part with arrow keys |
| Everywhere | Messages: two kinds, no icons, `<p>` with mixed roles | `Message`: info 💡, good ✅, problem ⚠️; problems announced straight away |
| Everywhere | Progress done three ways (copying, AI, Make My Movie) | `Progress`: words, bar, Stop |
| Everywhere | Expanding sections had no arrow, so didn't look tappable | ▸ that turns when open |
| Everywhere | No `h1` in the editor | A hidden `h1` with the film and step |
| Change it | Tabs inside tabs (Cut and order / Look, words and sounds, then Look / Words / Sounds), and a leftover "Magic" heading | Four tabs: ✂ Cut and order, 🎨 Look, 🔤 Words, 🎵 Sounds |
| Change it | Old words: "Change them in 3. Magic", "pick it in Cut" | Point to the tabs by name |
| Change it | Speed, Filter, Change the look of: not bold like other labels | One `.label` style |
| Sounds | ▶ and ＋ name looked like two unrelated buttons | Joined into one chip |
| Clips | Four stacked buttons per card; Watch was a button and the picture | The picture is the Watch button, with ▶ Watch on it; three small buttons |
| Clips | Copy came after Watch them all | The main button comes first in its row |
| Story | Make my film sized with inline styles; no-key buttons with the grown-ups' one as main | `.big` size; Make it myself is the main button with no key |
| Premiere | Three purple buttons once the film was made, and Make My Movie still showing | Save my movie is the one main button. Make it again becomes main, with a note, if the film was changed since |
| My films | Duplicate; the AI helper button and storage note loose under the films | Make a copy; both in a For grown-ups panel |
| AI setup | "← Back to the films" | "← My films", the same as in the editor |
| Phones | The editor squashed onto a phone | One screen: "Directed by Kids works best on a laptop", with a Copy link button |

Words and icons are listed in `src/app/ui/words.md`. Buttons stay plain `<button>`s with a kind class (main, plain, quiet, danger, big), because a React wrapper added nothing; the rules for them are in `app.css` and `words.md`.

## Phone clips (backlog B7, 2026-12-18)

**What was wrong.** Phones store portrait video sideways, with a rotation flag. The preview uses a `<video>` element, which reads the flag, so it was fine there. The export decodes raw frames, and it ignored the flag, so portrait phone clips came out of Make My Movie sideways and squashed. The `app-phone` test showed it: in the finished film, the bottom of the first part was cyan where it should be blue.

**Fixed.**
- The renderer takes the frame's rotation (`FrameOptions.rotation`, from Mediabunny's `VideoSample.rotation`) and turns the picture as it samples it.
- It's one renderer, so the preview path passes 0, because the `<video>` element has already turned it.
- AI stills were already right: Mediabunny's `CanvasSink` applies the rotation.

**HEVC.** iPhones record HEVC by default. Where the browser can't decode it, the importer now says: "This clip is from a phone, in a kind of video this laptop can't play. Try it in Chrome or Edge. For next time, on an iPhone: Settings, Camera, Formats, Most Compatible." That shows at import, not at export. Playwright's Chromium has no HEVC decoder, so the test sees the message. A Chrome with hardware HEVC imports the clip instead.

**Fake phone clips** (`scripts/make-fake-phone.sh` → `fake-phone/`, built by the tests when missing). Each upright picture has a red bar at the top and a blue bar at the bottom.

| Clip | What it tests | Result |
|---|---|---|
| portrait-a, portrait-b | 720×1280 stored as 1280×720, rotation +90 and −90 | Thumbnail tall. Preview and finished film red at the top, blue at the bottom |
| vfr | 30 fps for 3 s, then 60 fps; mono 44.1 kHz | Right length. The sync square is on at 4.05 s and off at 4.5 s |
| no-sound | No sound track | Mixes and exports |
| hevc | HEVC (made only if ffmpeg has libx265) | The phone message, here |

**Keith's real Pixel clips** (`private-clips/`, 10 clips; `tests/e2e/app-private.spec.ts`, local only):
- All are H.264 1920×1080, with rotation +90 or −90.
- Four are 120 fps, and two are variable rate (29.9 fps).
- All 10 imported with no problems.
- The film was 86.0 s; the screen said 1:25.
- Preview and film pictures, checked by eye at 4 points, are upright.

**Not tried yet:** iPhone clips (HEVC, "Most Compatible" H.264, and slow motion). They need Keith to put some in `private-clips/phones/`, filmed without children. `app-private.spec.ts` picks them up from there.

## Which browsers work (backlog B8, 2026-12-18)

The editor checks what the browser can do when it opens (`src/app/support.ts`). It never checks a browser's name. There are three outcomes:
- **Everything works.**
- **Everything but Make My Movie:** there's no video encoder, or the browser can't write files from a worker. Premiere then says "This browser can't save films yet".
- **A friendly "use Chrome or Edge" screen:** there's no video decoder, no WebGL 2, no OffscreenCanvas, or no browser file storage.

In every case, **For grown-ups** lists what's missing. `<html data-support="…">` shows the result.

| | Open | Bring in clips | Preview | AI stills and speech | Make My Movie | How we know |
|---|---|---|---|---|---|---|
| Chrome 160 (Windows) | ✓ | ✓ camera folder and laptop | ✓ | ✓ | ✓ | `browsers.spec.ts` (chromium) and all the `app-*` tests |
| Edge (Windows) | ✓ | ✓ | ✓ | ✓ | ✓ | Same engine as Chrome. Voices checked (B1); the full journey not run in Edge itself |
| Firefox 162 (Windows) | ✓ | ✓ from this laptop. No camera folder: "Use From this laptop" | ✓ | not tried | ✓ made a 12 s film | `browsers.spec.ts` (firefox) |
| Playwright WebKit (Windows) | "Use Chrome or Edge" screen | — | — | — | — | `browsers.spec.ts` (webkit). Missing: WebCodecs, WebGL 2, OffscreenCanvas. This build isn't the same as Safari |
| Safari (macOS) | ? | ? | ? | ? | ? | Not tried: needs a Mac |
| iPad Safari | ? | ? | ? | ? | ? | Not tried: needs an iPad (B11) |
| Chromebook | ? | ? | ? | ? | ? | Not tried: needs a Chromebook. Same engine as Chrome, but less memory (B9) |

**Found and fixed while doing this:** in Firefox, **Make a new film** did nothing. It waited for the "keep storage?" question to be answered before opening the film, and Firefox asks the grown-up first. Copying clips waited on the same question. Neither waits now.

CI runs `browsers.spec.ts` in Chromium, Firefox and WebKit on Linux. What each engine could do there is in the test report's annotations. On Linux they may differ from Windows.
