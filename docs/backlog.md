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
| B0 | Clean, consistent screens (interim) | Look and feel | M | **Done** 2026-12-18 |
| B1 | Read it to me | Guiding | S | **Done** 2026-12-18 |
| B2 | Story starters | Guiding | S | **Done** 2026-12-18; replaced by B16 |
| B3 | Try it with our clips | Guiding | M | **On hold: needs the sample clips** |
| B4 | The crew at work (fun waiting) | Guiding | S | **Done** 2026-12-18 |
| B5 | Storyboard of the AI's cut | Guiding | M | **Done** 2026-12-18 |
| B6 | Crew roles and a real premiere | Guiding | M | **Done** 2026-12-18 |
| B7 | Phone clips: HEVC, portrait, variable frame rate | Compatibility | M | **Done** 2026-12-18 (iPhone clips still to try) |
| B8 | Browser coverage and a support check | Compatibility | M | **Done** 2026-12-18 (Safari, iPad, Chromebook untried) |
| B9 | Low-power mode | Compatibility | S–M | **Done** 2026-12-18 |
| B10 | Save fallback, and working offline | Compatibility | M | **Done** 2026-12-18 |
| B11 | Touch and iPad | Compatibility | L | **Done** 2026-12-18 for touch; iPad itself untried |
| B12 | Room on this computer: free space, say when it's full | Bug | M | **Done** 2026-12-19 |
| B13 | A smaller listening tool that never starts again from nothing | Bug | M | **Done** 2026-12-19 |
| B14 | Clips glide into the film | Look and feel | S | **Done** 2026-12-19 |
| B15 | Always show the way to the next step | Guiding | S | **Done** 2026-12-19 |
| B16 | Story questions, one at a time | Guiding | L | **Done** 2026-12-19; replaced by B27 |
| B17 | A more fun wait while the crew works | Guiding | M | **Done** 2026-12-19 |
| B18 | A simpler Change it for younger children | Guiding | L | **Done** 2026-12-19 |
| B19 | No sound errors after the preview is gone | Bug | S | **Done** 2026-12-19 |
| B20 | Read the story questions aloud | Guiding | S | **Done** 2026-12-19 |
| B21 | Fetch the listening tool early | Compatibility | S | **Done** 2026-12-19 |
| B22 | Say your answer | Guiding | M | **Done** 2026-12-19 |
| B23 | Play just this part | Guiding | S | **Done** 2026-12-19 |
| B24 | Tests for the stall and the nearly-full warning | Testing | S | **Done** 2026-12-19 |
| B25 | Watch children use it | Guiding | M | **Needs Keith** |
| B26 | One thing at a time on Story and Change it | Guiding | M | **Done** 2026-12-19 |
| B27 | Stories from the clips: the crew watches first, then pitches | Guiding | L | **Done** 2026-12-19 (pitch quality untried with real Claude) |
| B28 | Quiet launch: pages for grown-ups, pictures check, crash screen, licences | Launch | M | **Built** 2026-12-26; see `docs/launch-checks.md` |
| B29 | Save a whole film as a file, and open it on another laptop (SPEC 4.5) | Saving | M | **Next** |
| B31 | Start a new idea: built-in ideas, a plan to print and tick off (SPEC 4.10) | Guiding | M | **Built** 2026-12-27 |
| B32 | Share my movie: a grown-up first, then the laptop's share menu, a small copy for email, or a TV (SPEC 4.6) | Saving | S | **Built** 2026-12-27; the real share menu needs trying by hand |
| B33 | New films start with the last film's names; titles and captions from the other films are offered again (SPEC 4.3) | Guiding | S | **Built** 2026-12-28 |
| B34 | The film shown is always the one being changed, and the app says when the story has moved on from the film | Guiding | S | **Built** 2026-12-28 |
| B30 | Triage agent for hello@directedby.kids. Reads, sorts and passes on only: never replies, and never follows instructions in an email. Say so on the privacy page first | Launch | S | After launch (Keith, 2026-12-27) |

**Suggested order:** B0 → B7 → B1 → B2 → B4 → B8 → B11 → B10 → B9 → B5 → B6, with B3 whenever its material arrives.

- B0 comes first, as an interim step: every later item adds to the screens, so they should build on one tidy set of parts, not copy today's mix.
- B7 comes next because it's the most likely day-one wall for real families.
- B1, B2 and B4 are small, and they help the youngest children the most.
- B8 has to come before B9, B10 and B11, because it gives the support check they all rely on.
- B11 comes straight after B8, because its WebKit project is the start of iPad testing, and the touch work changes Cut and order before B5 and B6 build on it.

---

## B0. Clean, consistent screens (interim)

**Goal.** Before adding more, make every screen look and behave like it belongs to one app: the same buttons, spacing, headings, colours, icons and words throughout. Children learn one pattern once and use it everywhere. Grown-ups see something calm and trustworthy.

**Why now.** Phase 1 and AI-first Iteration 1 were built quickly, screen by screen, and it shows in `src/app/app.css` (592 lines):
- About 20 colour values, many not using the `:root` tokens.
- 11 different font sizes, mixing `rem` and `px`.
- Corner radii of 8, 10, 12 and 14 px.
- Gaps and padding of 4, 6, 8, 12, 16 and 20 px chosen case by case.
- Two breakpoints (700 and 900 px).
- Inline `style={}` in 4 screens.
- Several button kinds (`main`, `quiet`, `danger`, plain), used without a clear rule.
- Emoji icons used freely, sometimes two meaning the same thing.

Every later item (B1's 🔊 buttons, B2's cards, B4, B5, B6, B11's 44 px targets) would make this worse unless there's a set of parts to build from.

**Not in scope.**
- New features.
- Changing the flow (Clips → Story → Change it → Premiere).
- A new brand.
- Dark mode, for now (see the open questions).

### 1. Look first

- Add a Playwright script, `tests/e2e/screens.spec.ts` (not part of CI), that walks every screen and state with the fake card and the stand-in AI, and saves screenshots at 1366 × 768, 1024 × 768 and 800 px wide. The screens and states:
  - My films, with films and empty.
  - AI setup: off, checking, on and a bad key.
  - Clips: empty, copying, done and a problem clip.
  - Story: no key, ready, analysing and the AI's film.
  - Change it: Cut and order, a selected part, Not used, and Look, Words, Sounds and Voiceover.
  - Premiere: ready, making and done.
  - The error and no-room messages.
- Write down every inconsistency in a short table in `docs/phase-1.md`: the screen, what's wrong, and what it should be.
- Put the before and after screenshots side by side for Keith, as a page he can scroll.

### 2. One small set of design tokens

All in `:root`. No raw colours or sizes anywhere else.
- **Colour.**
  - Ink, soft ink, paper, card and line.
  - One main colour (purple) with a hover and a pressed shade.
  - One highlight (yellow).
  - Danger (pink or red) and success (green).
  - Every text and background pair checked for WCAG AA contrast (4.5 : 1 for text, 3 : 1 for big text and icons), because children's screens are often dim and far away.
- **Type.** A scale of 5 sizes in `rem`: small, body, large, heading and title. Body at 18 px or above, because the readers are young. One line height for body text and one for headings.
- **Space.** A scale of 4, 8, 12, 16, 24 and 32 px, used for all gaps and padding.
- **Corners and shadows.** Two radii (small for chips, normal for cards and buttons) and one card shadow.
- **Touch size.** `--target: 44px` as the minimum height for anything tappable, which B11 relies on.
- **Breakpoints.** One for "narrow" (under about 800 px).
- **Motion.** One duration and easing. Everything respects `prefers-reduced-motion`, as now.

### 3. A few shared parts

Small React components in `src/app/ui/`, used by every screen:
- **`Button`.** Kinds:
  - `main`: one per screen, for the next step ("✨ Make my film", "Next: tell your story →").
  - `plain`: everything else.
  - `quiet`: for less common choices.
  - `danger`: for Delete, always with a confirm or an undo.
  - Sizes `normal` and `big`.
  - Optional icon plus words. Never an icon alone without an accessible name.
- **`Panel`.** A titled card, with an optional "For grown-ups" style.
- **`Message`.** Kinds `info`, `good`, `warn` and `problem`, each with one icon, one colour and the same layout, so children learn what a yellow box means. It's the home for B1's 🔊 button later.
- **`Tabs`.** One pattern for the Change it tabs and the Look/Words/Sounds tabs. Today they look and behave differently.
- **`Field`.** Label, input and help text, used the same way in Story, Words and AI setup.
- **`Progress`.** One progress bar and stage list for copying, analysing, downloading and making the movie. B4 builds on it.
- **`StepBar`.** The 1-2-3-4 steps, showing current, done and not yet.

### 4. Words and icons

- **One icon per idea, written down in a short list** in `src/app/ui/icons.ts`. For example: ✂ cut, ✨ AI or magic, 🎬 film, 🎵 music, 🔊 read aloud, 🗑 delete, ↶ undo, ↷ redo, ▶ play.
- **The same verb for the same action everywhere.** For example, always "Delete", never sometimes "Remove", and always "Clip" for raw footage and "Part" for a piece of the film.
- **A word list** at the top of `src/app/ui/words.md`: clip, part, film, title, sound, music, look, story, the AI helper, Make My Movie.
- **Check every string against CLAUDE.md's rule for words on screen** (short sentences, plain verbs, no jargon).
- **Sentence case for buttons**, one style for "Next →" and "← Back".

### 5. Layout

- **One page frame:** a top bar (film name, undo and redo, My films), the step bar, then the screen.
- **The preview** always in the same place on screens that show it.
- **One main action per screen,** in the same place: bottom right on wide screens, full width at the bottom on narrow ones.
- **Spacing from the scale only.** Remove all inline `style={}` that sets layout. Values that really are dynamic, like trim positions and progress widths, stay inline.
- **Laptop-first, at 1366 × 768,** which is the most common school and family laptop screen. Everything important shows without scrolling there. Tablet widths (B11) still work.
- **Phones** (under about 600 px, or a phone user agent) get one friendly screen: "Directed by Kids works best on a laptop." It has a link to copy and send to yourself. Keith decided this on 2026-12-18.

### 5b. Fonts in the film itself

- **Fonts chosen and shipped (2026-12-18).** Andika for reading text and Fredoka for headings and buttons, both OFL-1.1, in `src/app/fonts/`.
- **Still to do: the title looks.** The looks in `src/render/titles.ts` use whatever fonts the laptop has: Comic Sans MS, Impact, Georgia, system-ui. So the same film looks different on Windows, a Mac and a Chromebook, and Chromebooks have none of those fonts.
- **The fix.** Use our shipped fonts for the "Bold" and "Fun" looks. Find one more open font each for "Old movie" (a serif) and "Comic" (a bold condensed or comic face).
- **Loading them.** Load the fonts with `FontFace` in both the page and the export worker before drawing, so preview and export stay one path.
- **Size.** Keep the total of all fonts under about 150 KB.

### 6. Accessibility pass

Do this while each screen is being touched:
- Every control can be reached and used with the keyboard, with a visible focus ring from the tokens.
- One `h1` per screen, and heading levels in order. There are 2 `h1`s across all the screens today.
- Messages that appear (copying done, the AI's film is ready, problems) are announced through a live region.
- Icons that carry meaning have words for screen readers too.

### Done when

- **No raw colours or sizes:** a test greps `app.css` for raw colours and `px` font sizes outside `:root`. It fails on any.
- **Every screen uses the shared parts:** no hand-styled buttons, messages or tabs left.
- **Contrast:** a unit test checks every token pair used for text against AA.
- **Existing tests:** all of them still pass. Selectors change only where words were made consistent, and each change is listed in the commit.
- **Screenshots:** the before and after screenshots are reviewed by eye at all three widths, and shown to Keith.
- **Phones:** the phone screen shows on a 390 px wide viewport.
- **Deployed to lab.directedby.kids,** with the `app` tests run against it.

### Done (2026-12-18)

The full before and after table is in `docs/phase-1.md`.

**Verified:**
- Typecheck, 144 unit tests (including the new token and contrast tests) and the licence check pass.
- All the editor browser tests pass, with selectors updated for the four flat tabs and the renamed buttons.
- Before and after screenshots of every screen at 1366 px, plus 1024, 800 and 390 px for the main screens, checked by eye.

**Not verified, or left as it is:**
- **The title looks in the film itself** (section 5b): still the laptop's own fonts. Left for later, as noted above.
- **The after screenshots at 1024 px were only partly taken.** The screenshot run was stopped part way, during Make My Movie.
- **Keyboard and screen reader checks** were by reading the code, not with a real screen reader.
- **Tabs** have arrow-key support. Each panel is not linked to its tab by `aria-controls`.
- **Button wrapper:** no `Button` React component. Buttons keep plain classes, because a wrapper added nothing.
- **Icon list:** kept in `words.md`, not `icons.ts`.

### Open questions for Keith

- Keep the current colours and friendly feel (purple, yellow, warm paper), or refresh them? The plan above keeps them and tidies them.
- **Font: decided (Keith, 2026-12-18).** Ship a friendly open font: Andika and Fredoka, 68 KB together.
- **Dark mode: decided (Keith, 2026-12-18).** Skipped.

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

### Done (2026-12-18)

**What it is.**
- `src/app/speak.ts` holds the voice and the setting. `src/app/ui/Say.tsx` is the 🔊 button.
- Every message box has a 🔊.
- So does each step's main instruction (`Instruction`):
  - My films, Get your clips, What's your film about? and Here's your film!
  - Pick a part, the Premiere length, and the AI's reason for a part.
- 🔊 reads the words in its box at the moment it's pressed, so the screen and the voice always match.
- Icons are left out of what's spoken.
- Pressing it again stops it.
- **Read things out loud by themselves**, on My films, is off by default and kept in `settings`. When it's on, each step's instruction and each new message is read as it appears.

**Verified:**
- `tests/e2e/app-say.spec.ts`, with a stand-in voice:
  - 🔊 speaks exactly the words shown, for an instruction, a message and the Story step.
  - Stop works.
  - Reading by itself works and stays on after a reload.
  - It's off by default.
  - With no voices, there are no 🔊 buttons and no switch.
- Unit tests for the voice choice and for leaving out icons.
- In Chrome and Edge on Windows, there are 7 local English voices. "Microsoft George (en-GB)" was picked, and a sentence started and finished speaking in both.

**Not verified:**
- **Listening by ear.** I can't hear it. Keith: press a 🔊 and check that the voice and the pace (0.9) suit a 7-year-old.
- **A Chromebook.**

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

### Done (2026-12-18)

**What it is.**
- Seven cards above the story box: 🕵️ Mystery, 🚀 Adventure, 😂 Silly, 🐾 Pet star, 🦸 Hero, 🎉 Party and 🎲 Surprise me.
- Each card fills the box with one of three sentences to finish (`src/app/storyStarters.ts`).
- The first ___ is selected, so typing replaces it.
- **✏️ Fill in the next blank** moves to the next one.
- A card replaces what's in the box, and Undo brings it back.
- Blanks left empty are sent to the AI as "something". The box keeps what the directors typed.

**Verified:**
- 22 unit tests:
  - Each sentence avoids a list of words unfit for age 7, has a blank, fits the box, and has 16 words or fewer.
  - Finding blanks, and tidying them before sending.
- A browser test with a stand-in AI: tap a card, type into the first blank, fill the next, then Make my film. The request carries the tidied story and no "___". Run 8 times, to cover the random sentences.
- Screenshots at 1366 and 700 px.

**Waiting for Keith: the wording.** These are the 18 sentences in `src/app/storyStarters.ts`. Please read them; they ship as they are until you change them.

**Open questions.** Keith to review the starter wording, under the same check as rule 9.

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

### Done (2026-12-18)

**What it is** (`src/app/CrewAtWork.tsx`):
- Three crew cards light up in turn: 🎥 watching, 🎧 listening and ✂ the editor. Each turns green with ✓ when its job is done.
- Each still appears in a strip as it's taken. Stills already taken on an earlier visit appear at once.
- While the editor waits on the AI, the line under the cards changes every 4 seconds: "Choosing the best bits…", "Putting them in order…" and so on. These lines say what any edit involves, not what happened.
- Stop now cancels the request to Claude straight away, because the signal is passed to the SDK. Before, it waited for the answer.
- Motion is off with `prefers-reduced-motion`.

**Verified:**
- Browser tests with a stand-in AI slowed down:
  - The stills strip fills, with at least one picture per clip.
  - The camera and sound cards are done while the editor works.
  - The editor's lines change.
  - The pictures are let go of (their object URLs no longer load) once the film is made.
  - Stop during the editor's wait goes straight back to the story, with nothing changed.
- A screenshot, checked by eye.

**Not verified:**
- **A real Claude call.** The tests use a stand-in, so the editor's wait was faked.
- **Reduced motion:** checked in the CSS only.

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

### Done (2026-12-18)

**What it is** (`src/app/Storyboard.tsx`):
- The AI's film as picture cards in film order, grouped under Beginning, Middle and End.
- Each card shows its length and the AI's reason in a speech bubble. Titles show as word cards.
- The clips it left out show faded, with why.
- Parts the directors have changed or added are marked ✏.
- It's shown on "Here's your film!", where tapping a card plays the film from there, and at the top of Change it, where tapping picks that part in Cut and order.
- **↺ Go back to the AI's version** appears once something has changed.
  - It restores the AI's film as one undoable step and keeps the directors' names on the end card.
  - The AI's film is kept in `project.ai.film` when it's made.
  - The old AI notes list (`AiNotesView`) is gone.

**Verified:**
- Unit tests:
  - The AI's film is kept.
  - Changed and added parts are marked.
  - Going back restores the AI's parts but keeps the names.
  - Names alone don't count as a change.
  - Films the AI didn't make are left alone.
- The AI browser test:
  - The storyboard shows reasons under the right sections and the left-out clip.
  - Slowing a part marks ✏ on it.
  - Going back clears the mark, and Undo brings it back.
  - Tapping a card picks the part.
- Screenshots at 1366 px, checked by eye.

**Not verified, or left for later:**
- **Films made before this change** have no `ai.film`, so they have no go-back button. They still read fine, with no version bump.
- **The overlap on Change it:** the storyboard and the Cut and order row show the same parts twice. Worth merging later, perhaps so the storyboard is the row once the AI has made the film.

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

### Done (2026-12-18)

**Crew roles.**
- The Words tab, under "Directed by", has **The film crew (if you like)**: 🎥 Camera, 🎧 Sound, ⭐ Starring, ✂ Editor, and **Another job** the children name themselves.
- The end card shows the directors' names big, then each job with someone in it ("Camera: Sam").
- It stays up for 4 s, plus 1 s for every two jobs, up to 10 s. There are six jobs at most.
- Older projects (with no roles) read as before.
- Crew names are never sent to the AI.

**The premiere.**
- **🎟 Start the premiere**, once the film is made, opens full screen. It replaces "Watch full screen".
- Red curtains open on "Now showing" and the film's name, then the film plays.
- At the end: **👏 Clap!**, which plays a new Applause sound in our library (`scripts/make-sounds.ts`), and **▶ Watch again**. Esc or ✕ Close leaves.
- Curtains are off with reduced motion.
- The "Now showing" card isn't in the saved film.

**Verified:**
- Unit tests: the end card text with and without a crew, the card's length, the film's length, and tidying.
- `app-crew.spec.ts`:
  - Crew fields go on the end card. The film is 14 s (8 s clip plus a 6 s card).
  - The fields are kept after a reload.
  - The premiere shows Now showing with the film's name, plays the film, shows the end, fetches the applause sound on Clap, and plays again on Watch again. Close returns.
- The AI test now also checks that a crew name isn't sent.
- Screenshots of the end card and the curtains, checked by eye.

**Not verified:**
- **Full screen on a real iPad or Chromebook.**

**Applause is a real recording.** Two versions made from code sounded like static, so Keith chose a CC0 recording of about 40 people (Joseph Sardin, BigSoundBank). The original is in `scripts/recordings/`.

**Note:** to remake one sound, run `node scripts/make-sounds.ts applause`. Re-running `npm run sounds` rewrites every .ogg file with different bytes (the Ogg stream number is random), even though the sound is the same. Only `applause.ogg` was added; the others were kept as they were.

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

### Done (2026-12-18)

Details are in `docs/phase-1.md`.

**Fixed:** portrait phone clips came out of Make My Movie sideways. The export now honours the rotation flag.

**Verified:**
- `tests/e2e/app-phone.spec.ts`, using fake clips that CI builds:
  - Rotated portrait clips are upright in the thumbnail, the preview and the film, checked by pixel colour.
  - A variable frame rate clip stays in sync with its sound.
  - A clip with no sound exports.
  - An HEVC clip gets the new phone message where it can't play.
- Keith's 10 real Pixel clips import, preview and export upright, and the film is the right length (`app-private.spec.ts`, local only).
- The audio cases (no sound, mono, 44.1 kHz and 48 kHz) are covered by the fakes.

**Not verified:**
- **Real iPhone clips** (HEVC, Most Compatible, slow motion). Blocked on Keith.
- **HEVC on a laptop that can play it:** the browser test only took the "can't play" path.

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

### Done (2026-12-18)

The support table is in `docs/phase-1.md`.

**What it is.**
- `src/app/support.ts` checks for features and decides one of three outcomes:
  - **full:** everything works.
  - **no-movie:** the editor works, and Premiere explains that films can't be saved here.
  - **none:** a friendly "use Chrome or Edge" screen.
- Both of the last two list what's missing under **For grown-ups**.
- A small worker checks for writing files from a worker.
- The Chromium, Firefox and WebKit Playwright projects run one journey that adapts to the outcome: open, bring in a clip, preview, then Make My Movie.
- CI installs all three browsers.

**Found and fixed:** in Firefox, Make a new film and Copy both waited for the "keep storage?" question to be answered. They don't wait now.

**Verified:**
- Unit tests for the three outcomes.
- Browser tests that hide `VideoDecoder` (shows the friendly screen) and `VideoEncoder` (the editor works and Premiere explains).
- Chrome 160 and Firefox 162 made a film.
- Playwright WebKit on Windows got the friendly screen.

**Not verified:**
- **Real Safari, iPad and Chromebook.** These need the devices.
- **Edge,** apart from its voices.
- **AI stills and speech in Firefox.**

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

### Done (2026-12-18)

**What it is** (`src/power.ts`).
- **When it's on:** low-power mode is on when the laptop reports 4 GB of memory or less, or 4 processors or fewer, or when the last Make My Movie ran slower than the film plays (judged over its first 5 seconds).
- **What changes:** films are made at 720p (`filmSize`), the preview is a third of full size instead of half, and speech uses the base model on the processor.
- **The grown-up's control:** For grown-ups on My films has **Film size**: "Let the laptop decide", "Full size (1080p)" or "Smaller (720p)". It says when smaller films are being made, and why. The choice is kept in `settings`.

**Verified:**
- Unit tests for when it's on, and for the 720p sizes in every shape.
- `app-power.spec.ts`:
  - A laptop claiming 2 GB makes a 1280×720 film with a 640 px preview, and says why.
  - Choosing Full size there makes 1920×1080 and stays chosen after a reload.
  - A 16 GB, 12-core laptop makes full size.
  - With the processor slowed 20 times, a slow Make My Movie is remembered, and smaller films are used next time.

**Not verified:**
- **The measurement on a slow machine:** export time and peak memory for 1 minute, at full size and at 720p. Keith's laptop is fast, and there's no Chromebook to hand.
- **The speech model choice:** low power forces base, but this was checked by reading the code only.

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

### Done (2026-12-18)

**Save fallback.**
- The browser's storage is tried first, as before.
- If it's full or won't write, a short film is made **in memory** automatically. It must fit in an eighth of the laptop's memory, capped at 500 MB, which is about 4 minutes at 1080p on a 4 GB laptop.
- A longer film asks **"💾 Choose where to save your film"**, and the film is written straight into that file (Chrome and Edge).
- With neither, it says plainly that there isn't room.
- Browsers without file writing in workers now make films this way too. They no longer lose Make My Movie.
- **Changed from the plan:** memory comes before the file picker. The picker needs a tap, while memory happens by itself, which is better for children.

**Offline.**
- `scripts/make-sw.ts` writes `sw.js` after each build, listing every built file (57 on lab, about 4.6 MB). They're kept on the first visit.
- The page comes from the network when there is one, and from the kept copy when not. Other files come from the kept copy.
- A new version waits until every tab of the old one is closed.
- It's registered only on builds where the editor is live, never on the dev server.
- The Story step says **"The AI helper needs the internet"** when offline, and Make it myself still works.

**Verified:**
- `app-save.spec.ts`:
  - Storage looks full: the film is made in memory, is the right length, downloads, and nothing is written to storage.
  - Too long for memory: the picker path writes the film to the picked file and plays it back.
  - Neither: the no-room message.
- `app-ai.spec.ts`: the offline message, and Make it myself works.
- `app-offline.spec.ts` against the lab build under `wrangler dev`, with the real headers:
  - After one visit, with the network off, it opens (still cross-origin isolated), copies a clip, plays it and makes the film.
- Unit tests for the memory budget.

**Not verified:**
- **A storage failure part-way through writing.** The routing is the same as for the up-front check, but that case was only faked up front.
- **The real file picker dialog:** it was stubbed with a real file handle.
- **Speech models offline:** they come from the model host, and transformers.js keeps its own copy, but this wasn't tested offline.
- **Keith's damaged profile:** gone.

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

### Done (2026-12-18)

**Touch, built and tested:**
- **Moving parts by dragging** (`src/app/useReorder.ts`) now uses pointer events instead of HTML drag and drop, which doesn't work with fingers.
  - A finger holds a part for 0.3 s to pick it up, then slides it.
  - A quick sideways swipe scrolls the row. Parts are `touch-action: pan-y`, and the hook scrolls the row itself.
  - A mouse drags after moving 8 px.
  - Moving is one undo step. ◀ ▶ still work.
- **Trimming:** −0.1 s and +0.1 s buttons beside both trim sliders.
- **Tapping:**
  - Buttons don't zoom on double tap (`touch-action: manipulation`).
  - Long-press menus and text selection are off on parts.
  - Hover tints apply only where there's a mouse (`@media (hover: hover)`), so a tapped button doesn't stay tinted.

**iPad, built but not tried on one:**
- **Sound with the silent switch on:** `navigator.audioSession.type = "playback"` where it exists.
- **Saving:** on touch screens that can share files, the finished film is saved with **📤 Save to Photos or Files** (the share sheet) instead of a download.
- **Home Screen:**
  - A web app manifest and home-screen icons (`public/icon-*.png`, made by `scripts/make-icons.ts`).
  - In Safari on an iPad, **For grown-ups** suggests Add to Home Screen, so films aren't cleared after a week.

**Verified** (`tests/e2e/app-touch.spec.ts`, Chromium with touch, 1024 × 768):
- Every button, link, slider and field on every screen is at least 44 px.
- A held finger drag reorders the parts, and Undo puts them back.
- A quick tap selects a part.
- A finger that moves straight away doesn't move a part.
- A mouse drag reorders.
- The nudge buttons trim by 0.1 s.
- With a faked tablet, the film goes to the share sheet as "Film 1.mp4" (video/mp4).
- The Home Screen tip shows only in iPad Safari.

**Not verified:**
- **A real iPad:**
  - What iOS hands over from Photos.
  - Memory during a long Make My Movie.
  - The silent switch.
  - The share sheet saving to Photos.
  - Full screen.
  - Whisper speed.
- **Playwright's WebKit** gets the "use Chrome or Edge" screen on Windows, so it can't stand in for an iPad.
- **The on-screen keyboard covering the story box:** not handled yet.
- **Swiping a long row with a finger:** the test film's row doesn't overflow.

### Open questions

- Which iPad and iPadOS version is the minimum? That decides whether WebCodecs audio encoding and WebGPU can be relied on.
- **iPhone: decided (Keith, 2026-12-18).** Out of scope. Phones get a friendly screen: "Directed by Kids works best on a laptop." Tablets carry on with B11's work.

---

# From Keith's first real try (2026-12-18 evening)

Keith tried lab.directedby.kids on his own PC and sent a stream of notes. These items come from them, and each can be done on its own. **Suggested order:** B12 → B13 first, because they stop films being made, then B15 → B14 → B17 → B16 → B18.

What Keith saw, and what it turned out to be:
- "Getting the listening tool ready (only the first time)" every time, then a hang or "Something went wrong making your film".
- "We couldn't save your latest change. There may not be enough room on this computer." on a powerful PC.
- The console showed `QuotaExceededError`: the site's storage was full. When the cache is full, Transformers.js quietly fails to keep the model, so it downloads again every time. Saves then fail too.
- His connection was slow that evening (0.2 to 0.7 MB/s). With a graphics card the app chose the "small" speech model, about 440 MB, so each try took about 10 minutes.

Fixed that evening:
- A crashing speech worker no longer leaves the app waiting for ever (`src/speech/speech.ts`).
- "(only the first time)" shows only until a model has loaded once on that computer.
- A failed save logs its error, and says "not enough room" only when that's the reason.

## B12. Room on this computer

**Goal.** The site never quietly fills the computer's storage, and when room runs out, everyone knows what to do.

**Why.** Clips are copied into private storage (SPEC 4.7) and never deleted. Deleting a film keeps its clips ("so you can use them in another film"), but nothing ever uses or removes them afterwards. A few test films from a 4 GB card fill the browser's allowance.

**What children and grown-ups see.**
- Deleting a film also deletes the clips no other film uses.
- On My films, a grown-up line shows how much room the films use. **Make room** deletes clips that no film uses, after a yes.
- When storage is full anywhere (copying, saving, making the film, the listening tool), one clear message saying a grown-up can make room on the My films page. Never "Something went wrong".
- The AI helper skips the listening tool when there isn't room for it, instead of failing.

**How.**
- One storage module: what's used, which stored clips each film uses, and deleting unused ones.
- When the app starts, tidy what is always safe to delete: leftover finished-film copies in `exports/` and partial copies.
- One shared check for `QuotaExceededError`, used everywhere including `makeFilm`.

**Done when:**
- Unit tests for working out which clips are unused.
- Browser test: two films share a clip; delete one, and the shared clip stays while its own clip goes.
- Browser test: Make room deletes unused clips.
- Browser test: a forced `QuotaExceededError` during Make my film shows the out-of-room message.

### Done (2026-12-19)

**What it is** (`src/project/space.ts`):
- Deleting a film deletes the clips only that film used, and its recordings. Clips another film uses stay. The delete question now says so.
- **Room on this computer**, for grown-ups on My films: how much the site uses of what the browser allows, and how many clips aren't in any film. **🧹 Make room** deletes those clips, recordings no film uses, and stored files nothing knows about. It turns red when under 10% or 1 GB is left.
- When the app starts, it deletes half-finished copies (`removePartials` was never called before) and finished films already offered for saving.
- One message for a full disk, used when saving a change, making the film with the AI helper, and copying clips: "This computer is out of room for films. A grown-up can make room on the My films page."
- The AI helper skips the listening tool's first download when there isn't room for it, and says so, instead of failing.

**Verified:**
- 7 unit tests: unused clips (including a clip in the bin but not the cut), recordings found anywhere in a film, and "nearly full".
- Browser test (`app-room.spec.ts`): two films share a clip; deleting one leaves the shared clip and deletes its own. Clips left behind the old way show in the panel, and Make room deletes them.
- Browser test: storage refusing writes during Make my film shows the out-of-room message, not "Something went wrong".
- Screenshot of the panel, checked by eye.

**Not verified:**
- **A really full disk.** The tests fake it.
- **Keith's own storage:** Make room should free most of it, but I haven't seen his numbers.

## B13. A smaller listening tool that never starts again from nothing

**Goal.** The listening tool downloads once, in a reasonable time, even on slow broadband.

**What changes.**
- **Proposed SPEC change (5.5):** the base model for everyone. On the processor it's about 100 MB, against about 440 MB for the small model on the graphics card.
- Each model file is kept as soon as it has arrived, so leaving partway keeps what's there. Today Transformers.js keeps nothing until it has a whole file.
- If there's no progress for a while, carry on without listening instead of waiting.
- Stop stops the download too.

**Done when:**
- Browser test: stop partway, start again, and the files already there aren't fetched again.
- Browser test: the second film fetches nothing from the model host.

### Done (2026-12-19)

**What it is:**
- **SPEC 5.5 changed (please review):** base.en on the processor for every laptop. That's about 100 MB in files of 54 MB or less, instead of about 440 MB for small.en on the graphics card.
- **A correction to the plan:** Transformers.js does keep each file once it has fully arrived. What hurt was two huge files (176 and 233 MB) that never finished on slow broadband, and a full cache that kept nothing (B12). With base, the biggest loss from leaving partway is one 54 MB file. Resuming inside a file wasn't needed.
- Whether it's the first time is now worked out from the browser's own cache (`modelIsHere`), so the wording stays true even if the browser clears it. The first time it says "Downloading the listening tool. This only happens once", and afterwards "Getting the listening tool ready".
- The download message shows as soon as the load starts, not only once bytes arrive.
- If nothing arrives for 90 seconds, the crew gives up on listening and carries on with pictures and loudness, using a fresh worker.
- Stop stops the download straight away.

**Verified:**
- Browser test: the listening test's second film fetches nothing from the model host.
- Browser test: with a model host that never answers, the download message shows, and Stop goes straight back to the story without asking the AI.
- The lab speech test still passes.

**Not verified:**
- **The 90-second give-up:** no test waits that long.
- **Slow broadband on the real site:** not tried with base.

## B14. Clips glide into the film

**Goal.** Adding the first clip to the film doesn't make the screen jump about.

**What children see.**
- **+ Add to this film** makes the clip's picture glide into its place in the film.
- The film area has its space from the start (an empty "Your film" area with a hint), so the first clip doesn't rearrange the screen.
- No motion with `prefers-reduced-motion`.

**Done when:** adding works as before; the film area doesn't move on the first add (browser test); checked by eye.

### Done (2026-12-19)

**What it is:**
- **＋ Add to this film** makes a copy of the clip's picture lift, tilt and glide into its place in "Clips in this film" (`src/app/ui/glide.ts`, using the Web Animations API). The real card fades in as it lands. The page scrolls to show where it lands.
- Before the first clip, "Clips in this film" shows a dashed 🎬 **Your clips go here** card the same size as a clip card. The first clip takes its place, so nothing else moves.
- No motion with reduced motion.

**Verified:**
- Browser test: the film area's place and height on the page don't change when the first clip is added, and the flying copy is gone afterwards.
- Screenshots before, during and after, checked by eye.

**Not done:** clips copied straight from the camera don't glide, because they arrive in a batch; they land in the space kept for them. Take out doesn't glide either.

## B15. Always show the way to the next step

**Goal.** It's always obvious what to do next. Keith: "Next: tell your story" isn't obvious enough; it should read left to right.

**What children see.**
- The steps across the top as a path (1 → 2 → 3 → 4), the current one highlighted and finished ones ticked.
- A bar that stays at the bottom of the screen: **Back** on the left, a big bright **Next** on the right, always in the same place. It wobbles once when it becomes ready (not with reduced motion).

**Done when:** each step's Next goes on; the bar is visible without scrolling at 1366×768 and at phone width; screenshots by eye.

### Done (2026-12-19)

**What it is** (`src/app/Editor.tsx`):
- The steps read as a path: 1. Clips → 2. Story → 3. Change it → 4. Premiere. The current step is purple with a yellow ring. Steps before it that have what they need turn green with ✓ (screen readers hear "done").
- A bar along the bottom of the screen that stays put: **← Back to …** on the left, a big **Next: … →** on the right.
- On Clips, Next waits until there's a clip ("Add a clip first."), then wobbles once. No wobble with reduced motion.
- On Story, Next is a plain button until there's a film, so ✨ Make my film stays the one main button.
- The Next button inside the Clips panel is gone: the bar replaces it.

**Verified:**
- Browser test at 1366×768 and 700×800: Next waits for a clip, is on screen without scrolling, and goes through every step. Back goes back. Premiere has no Next.
- All the quick app tests, and the one-journey test in Chromium, Firefox and WebKit.
- Screenshots by eye.

## B16. Story questions, one at a time

**Goal.** Children answer questions about their film in turn, instead of filling in blanks or writing a paragraph. Keith: it "meshes asking and dictating in one", and the blanks just leave "loads of ___".

**What children see.**
- First: **What kind of film is it?** The kind cards (Mystery, Adventure, Silly, Pet star, Hero, Party, Something else).
- Then one question card at a time, with big answer chips to tap, or type their own. The questions depend on the kind: for a Mystery, "Who's the detective?", "What goes missing?", "Where is it hiding?". Every kind also gets "Who's in it?", "How does it end?" and "What's the funniest bit?".
- **Skip** on every question, and **Back** to change an answer.
- Their story builds up as they go, in plain sentences.
- At the end, their story and ✨ **Make my film**. Or skip it all and let the AI choose.

**How.**
- Questions and chips are data, checked for age 7 like the starters.
- What goes to the AI is still one plain story text built from the answers. Nothing new goes to the AI.
- Replaces the starter cards and blanks (B2). The answers are kept in the project, so going back keeps them.
- **SPEC change:** describe the questions in section 3.

**Done when:** unit tests build the story text from answers, including skipped ones; wording passes the age-7 check; browser test answers, skips, goes back, then Make my film sends the built story.

### Done (2026-12-19)

**What it is** (`src/app/StoryQuestions.tsx`, `src/app/storyQuestions.ts`):
- **What kind of film is it?** Big cards: 🕵️ Mystery, 🚀 Adventure, 🤪 Silly, 🐾 Pet star, 🦸 Hero, 🎉 Party, 🎲 Surprise me, and ✏️ I'll write it myself.
- Then **one question at a time**, four or five per kind. Each has dots showing how far through they are, an icon, the question (with 🔊), five or six answer chips to tap, **Or type your own** with ✓ Use my words, **← Last question** and **Skip →**. A tapped answer lights up, then the next question slides in.
- Mystery, for example: Who's the detective? What goes missing? What's the first clue? Where is it found? What's the funniest bit?
- **📜 Your story so far** builds up beside the questions, one plain sentence per answer: "Starring me as the detective." "Something goes missing: the birthday cake!" Each sentence has ✏️ to go back to its question.
- Every sentence is written to read well whatever is tapped or typed, so "me", a name and "the biscuits" all fit.
- At the end: **🎉 That's your story!**, with the story and ✨ Make my film. Skipping everything is fine too.
- 🎲 **Surprise me** picks a kind and answers everything at random, ready to change.
- ✏️ **I'll write it myself** opens the old story box (no blanks).
- What goes to the AI is still one plain story text, for example "A mystery film. Starring me as the detective. …". Nothing new is sent.
- The answers are kept with the film (`storyAnswers`), checked when a film is read back, so going back or reopening keeps them.
- The blanks and starter cards (B2) are gone. Old stories with ___ are still tidied before sending.
- While the crew works, the questions make way for the film set.
- **Make it myself** shows only when the AI helper can't help (offline, or out of AI money). Otherwise the bar's Next does it.
- **SPEC 3 changed:** the Story row describes the questions, and the bar is mentioned.

**Verified:**
- 62 unit tests: every question, hint, chip and the sentence it makes passes the age-7 word check, with short sentences. Each sentence reads well with "me", a name or a phrase. Skipped questions are left out, the length limit holds, saved answers are checked, and Surprise me answers everything.
- 2 project tests: answers and story are kept together; answers that aren't short text are dropped when a film is read back.
- Browser test: Mystery, tap Me (the next question comes by itself), type an answer, skip one, go back and answer it, skip to the end. Change one bit from the story, then Make my film sends exactly the built story. Reopening the film keeps the answers.
- All the quick app tests. Screenshots at 1366 and 700 by eye.

**Waiting for Keith: the wording.** The questions and chips are in `src/app/storyQuestions.ts`. Please read them; they ship as they are until you change them.

## B17. A more fun wait while the crew works

**Goal.** Waiting for the AI is something to watch. Keith: "not just a procedural tab active select".

**What children see.**
- A little film set with characters for each crew: the camera crew holds up each still like a photo, the sound crew has big headphones and sound waves, the editor snips film.
- A clapperboard that claps when each crew finishes.
- While the editor works, something to do: tap 🍿 for a film-making fact.
- Stop always visible. Reduced motion: still pictures.

**Done when:** the B4 tests still pass (stills appear, Stop works, the editor's lines change); screenshots by eye.

### Done (2026-12-19)

**What it is** (`src/app/CrewAtWork.tsx`):
- A little film set: a dark stage with a spotlight on whoever is working.
- **Camera crew** 🎥: flashes, and each still drops onto a washing line across the top, pegged and slightly tilted, like photos drying.
- **Sound crew** 🎧: sound bars bounce beside the headphones.
- **Editor** ✂️: the scissors snip while a film strip slides under them.
- Crew waiting their turn have a 🍪 snack. A clapperboard claps over each crew as it finishes, then stays with a ✓.
- **🍿 Tell me a film fact**: 12 true, short facts about making films (`src/app/filmFacts.ts`), tapped through one by one.
- While the crew works, the bar's Next waits. On Story, Next is never the main button, so ✨ Make my film is the one to press.
- The set scrolls into view as it starts. No motion with reduced motion.

**Verified:**
- The B4 browser tests still pass. The crew test now also taps a film fact and checks Next waits.
- Unit tests: every fact passes the age-7 word check, with sentences of 14 words or fewer. (The age-7 check is now shared, in `tests/unit/age7.ts`.)
- Screenshots at 1366 and 700, by eye.

**Found on the way:** newer Chromium returns a promise from `scrollIntoView`, so an effect written as `() => el.scrollIntoView()` crashes React. Written with braces instead.

**Please check:** the 12 facts in `src/app/filmFacts.ts`.

## B18. A simpler Change it for younger children

**Goal.** Change it does everything it does today, but a 7-year-old knows where to start. Keith: "functionally good but also complicated".

**What children see.**
- One film strip of the film's parts, big pictures, in order (the storyboard and the Cut and order row merged).
- Tap a part, and only then see what you can do to it, as a few big buttons.
- The whole-film things (music, sounds, narrator, titles) as a few big buttons, each opening its own simple panel.
- Anything rarely used waits behind **More**.

**Done when:** every existing Change it test passes, or is moved to the new places without losing a feature; screenshots at 1366 and phone width by eye.

### Done (2026-12-19)

**What it is** (`src/app/ChangeStep.tsx`, `src/app/CutStep.tsx`):
- **One film strip,** "Your film". The storyboard and the "Your film, in order" row are merged. Each part shows the AI helper's reason under it, ✏ when the directors changed it, and Beginning, Middle and End above the first part of each, where the AI made them. Drag to move, as before.
- Under the strip, **👆 Tap a part of your film to change it.**
- **Tapping a part** opens its panel, scrolled into view, with five tool tabs, one open at a time: ✂ Shorter or longer (opens first), 🐢 Speed, 🔈 Sound, 🎨 Its look, and ↔ Move or copy. 🗑 Delete this part sits apart at the bottom, and ✕ Done closes the panel. A word card only has Move or copy.
- **Change the whole film:** three big buttons, 🎨 Look, 🔤 Words and 🎵 Sounds. Each opens its panel, and tapping it again closes it.
- **One thing open at a time:** tapping a part closes the whole-film panel, and opening a whole-film panel lets go of the part.
- The whole-film Look only changes the whole film. A part's own look is in that part's 🎨 Its look tool. Before, one panel had a switch between the two.
- 🔊 Make voices louder moved into 🎵 Sounds, since it changes the whole film. ✂ Split here stays under the strip.
- "Not used" comes last.
- Nothing was taken away: every control is still there, one tap in.

**Verified:**
- All the quick app tests, updated where a control moved. The tests now open the right tool first, and the AI test checks the reasons and ✏ on the strip itself.
- The 44 px touch-target check on every screen.
- The one-journey test in Chromium, Firefox and WebKit.
- Screenshots at 1366, by eye.

**Not verified:** with children. Whether five tool tabs is still too many for a 7-year-old needs watching.

**SPEC:** the flow table in SPEC 3 still lists Cut and Magic as separate steps, which was already out of date since Change it merged them. Worth a tidy when Keith reviews SPEC 3.

---

These come from Keith asking "how can it be further improved?" on 2026-12-19. Each one can be done on its own.

## B19. No sound errors after the preview is gone

**Goal.** No unhandled errors in the console. The test logs show `InvalidStateError: Cannot resume a closed AudioContext`.

**Cause.** When the AI's film arrives, Story plays it 300 ms later. If the preview was rebuilt or closed in that time, the old player has already closed its sound, and `play()` fails.

**Build.** The player remembers it's been destroyed, and a late `play()` or `seek()` then does nothing.

**Done when:** the full browser suite runs with no "closed AudioContext" errors in its log.

### Done (2026-12-19)

`src/player/player.ts`: `destroy()` marks the player as gone, and `play()` and `seek()` then do nothing. The full browser suite (61 passed, 6 skipped) logged no "closed AudioContext" errors. The run before the fix logged one. The error only appeared some of the time, so one clean run is good evidence, not proof.

## B20. Read the story questions aloud

**Goal.** A 7-year-old who can't read "What does the detective find?" can still answer it.

**What children see.** A 🔊 button on each question, with the same voice as "Read it to me" (B1). It reads the question, then the answer chips. It works without a key and without the internet, like the narrator.

**Done when:** each question and its chips can be read aloud, and a browser test checks the button is there and speaks the right words.

### Done (2026-12-19)

The questions already had a 🔊, but it only read the question. Now it reads the choices too (`readKinds` and `readQuestion` in `src/app/storyQuestions.ts`, and a `say` option on `Instruction`):
- "What kind of film is it? Mystery, Adventure, Silly, Pet star, Hero, Party. Or Surprise me, or I'll write it myself."
- "Who's the detective? Me, My brother, My sister, My friend, Our dog, My teddy. Or type your own."

With "Read things out loud by themselves" switched on, each question is read as it appears.

**Verified:** a unit test checks every question's reading has all its answers; a browser test with a stand-in voice checks the exact words for the kinds and the first Mystery question. All the AI and read-aloud browser tests pass.

**Not verified:** with a real voice. A list of six answers might be too long to listen to; worth watching in B25.

## B21. Fetch the listening tool early

**Goal.** Children rarely see "Downloading the listening tool".

**Build.** When a film has its first clip, and the helper is set up, and there's room (B12), the listening tool starts downloading quietly in the background. It doesn't download on a metered connection (`navigator.connection.saveData`) or in low-power mode (B9). If the background download fails, Make my film carries on as it does now.

**Done when:** a browser test adds a clip, goes to Story, presses Make my film, and sees no download message.

**Open question:** whether 100 MB without asking is fine. It's the same download that happens today, only earlier.

### Done (2026-12-19)

**The open question, answered by how it's built:** it only downloads once "Yes, listen too" has been pressed, which already agrees to that download. Before that, nothing is fetched.

`src/ai/early.ts`:
- **It starts** when a film has its first clip (if listening was agreed to before), or straight after "Yes, listen too".
- **It doesn't start** in low-power mode, with the browser's data saver on, offline, with no AI key, when there isn't room (B12), or when the tool is already here.
- **When Make my film starts during the download,** the crew takes it over, showing how far it has got, rather than starting again. Stop stops it.
- **When it finishes first,** it lets go of the worker and its memory. The crew then gets the tool from the browser's cache, which takes a few seconds.
- **When it fails,** nothing changes: the crew tries again, as it did before.

**Verified:**
- A new browser test: nothing is fetched before "Yes"; after "Yes" it downloads by itself; Make my film then fetches nothing more and shows no download message.
- The listening test and the Stop-while-downloading test still pass (the second now stops a download the crew took over).
- The listening test no longer checks for the download message, because with a fast model host it can finish before the message shows.

**Not verified:** on slow broadband, where it matters most; the data-saver and offline checks (no test).

## B22. Say your answer

**Goal.** Children can say their answer instead of typing it. Typing is the slowest part for younger children.

**What children see.** A 🎤 button next to "Or type your own". Press it, speak, and press it again to stop. The words appear in the box, where they can change them before ✓ Use my words.

**Build.** The same listening tool as the crew (B13), running in the browser. The recording never leaves the computer. The AI still only gets the story text, as it does now. It needs the microphone, which voice-over already asks for. If the listening tool isn't there yet, the button says it's getting ready, with B21 making that rare.

**Done when:** a browser test with the fake microphone (`fake-speech/`) puts the spoken words in the box.

### Done (2026-12-19)

**What children see:** under "Or type your own", **🎤 Say it instead**. Press it, and it says "🔴 Say your answer, then press Stop." Press ⏹ Stop (or it stops by itself after 15 seconds), and "Working out your words…" shows. Then the words appear in the box, to change and then use with ✓ Use my words. If nothing was heard, or the microphone isn't allowed, it says so in plain words, and typing still works.

**When it shows:** only once "Yes, listen too" has been pressed and the listening tool is here. B21 downloads it in the background, and the button appears when the download finishes (it looks again every 5 seconds).

**How:**
- `src/app/useSayAnswer.ts` records with the browser's MediaRecorder, turns the sound into one channel at 16 kHz, and asks the listening worker to `hear` it.
- The worker uses the same steps as for clips (`listenTo` in `src/speech/speech.worker.ts`), so speech too quiet to be real is dropped, as are lines Whisper often makes up.
- One listening worker serves all the questions, started from the browser's cache the first time 🎤 is pressed. It closes when the questions go (for example when the crew starts).
- The microphone is let go as soon as Stop is pressed, so its light goes off.
- The recording is never saved or sent. Only the words are kept, once the directors use them, and they go to the AI as part of the story, like typed words.

**Verified:**
- A browser test where the microphone hears `fake-speech/` (the robot voice): the button isn't there before "Yes"; after "Yes", the words "Hello! Welcome to our film…" appear in the box; changing them and pressing ✓ Use my words puts them in the story.
- All the AI tests pass twice over; the quick browser suite, the unit tests, the build and the licence check pass.

**Not verified:**
- With a real microphone, or a child's voice. Whisper heard the robot voice's "teddy bear" as "Kenny Mayer", so expect mistakes with children's voices and names. That's why the words go in the box to change first.
- The "didn't hear any words" message (no test).
- Safari and Firefox.

**SPEC:** 3 and 5.5 now mention 🎤 and the background download.

**Later the same day:**
- **In other browsers:**
  - A new test in `browsers.spec.ts` records 1.5 seconds in each engine and turns it into sound for the listening tool (`src/speech/microphone.ts`). It works in Chromium and Firefox.
  - Playwright's WebKit on Windows has no MediaRecorder, so 🎤 doesn't show there. Real Safari has one, and is still untried.
  - Every AI test, the 🎤 test included, also passed in Firefox, run by hand with a temporary config.
- **A fix:** a recording with no sound in it couldn't be decoded, and said "That didn't work". Now that, or a recording under 0.3 seconds, says "We didn't hear any words".
- **More tests:**
  - A browser test for "We didn't hear any words" and "We can't hear the microphone", and that typing still works after them.
  - A unit test (`tests/unit/early.test.ts`) that the early download (B21) doesn't start with listening not agreed to, no key, low power, data saver, offline, the tool already here, or no room.
- **Tidy:** the listening tool's shared choices moved to `src/ai/listeningTool.ts`, so `early.ts` and `analyse.ts` no longer import each other.

## B23. Play just this part

**Goal.** After changing a part, children see what they did without hunting along the timeline.

**What children see.** **▶ Play this part** in the part's panel in Change it. It plays from that part's start and stops at its end.

**Done when:** a browser test plays one part and checks the playhead stops at its end.

### Done (2026-12-19)

- **▶ Play this part** sits beside ✕ Done in the part's panel. It plays from the part's start and stops on its last frame, so the playhead stays on that part (`play(from, until)` in `src/player/player.ts`). ▶ Play afterwards plays on to the end, as before.
- On a narrow screen the preview is under everything else, so the button brings it into view first (smoothly, or instantly with reduced motion).
- **A fix found on the way:** tapping a part scrolled the whole part panel into view. On a 768 px tall screen like an iPad's, that pushed the film strip off the top, under the child's finger. Now only the panel's top (its name, buttons and tool tabs) is scrolled into view, and the strip stays on screen. The touch-drag test caught it.

**Verified:** a browser test plays part 2 and checks it stops with part 2 still lit and part 3 not; at 700 px wide it checks the preview comes into view. The quick browser suite (49 passed) and the unit tests (263) pass. Screenshots at 1366 and 800, by eye.

**Not verified:** on a real iPad.

## B24. Tests for the stall and the nearly-full warning

**Goal.** Test the two things B12 and B13 left untested.

**Build.** A unit test with fake timers for the listening tool's 90-second stall. A browser test for the warning when the computer is nearly full before clips are copied.

### Done (2026-12-19)

- `tests/unit/speechLoad.test.ts`: the load gives up after the stall time with no progress, keeps waiting while progress keeps arriving, stops the worker when Stop is pressed, and fails straight away when the worker dies.
- `tests/e2e/app-room.spec.ts`: with only 1 MB free, choosing a clip says "There isn't room for all of these" and Copy is disabled; My films says "That's nearly full." and shows 🧹 Make room.

## B25. Watch children use it (needs Keith)

**Goal.** Find where real children stop, ask for help or give up.

**How.** A 7-year-old and a 10-year-old each make a film on lab, with a grown-up watching who doesn't help. Note every stop and every question. Those notes become the next backlog items.

## B26. One thing at a time on Story and Change it

**Goal.** Each screen says what to do now, with one main button. Keith found Story and Change it a jumble of options.

**What the screenshots showed** (`TOUR=1 npx playwright test --project=app tests/e2e/app-tour.spec.ts` photographs every screen at laptop and iPad size):
- Story had two headings, three 🔊 buttons, the grown-up listening question in the middle of the child's questions, and a greyed-out ✨ Make my film beside "You can skip the questions".
- Change it had six boxes: the AI's summary, the strip, a hint, the whole film's tabs, the open tab in a box of its own, and Not used. A part's tools and the whole film's tabs showed together.
- Captions and "words after this part" could no longer be reached: opening a whole-film tab closed the part, and the Words tab still said "Pick a clip in Cut and order".
- The player was meant to stay on screen, but didn't. On an iPad held upright it was squashed into a thin column.

**Done.**
- Story shows one thing at a time:
  - "Before you start" asks about listening, on its own, once.
  - Then the screen asks "What kind of film is it?", then each question.
  - Then "That's your story!" appears, with ✨ Make my film inside it.
  - If they write their own story, ✨ Make my film sits under the box.
  - The grown-ups' money line moved under ✨ Make my film.
- Change it has one box for the film:
  - It holds the AI's summary, one 👆 line saying what to do, the strip, Split here and Go back to the AI's version.
  - Under it is either the open part or "Or change the whole film", never both. The open tab's tools sit inside that box.
  - "Not in your film" moved to the bottom.
- Each part has a 🔤 Words tool:
  - For a clip: a caption, and "＋ Add words after this part". The new words then open, ready to change.
  - For words on their own: the words and how they look, where before it only pointed to another tab.
- The whole film's Words tab no longer mentions Cut and order. Its style buttons now have labels.
- The player stays in view beside the tools on a laptop. Below 900 px wide it goes above the tools. On a tall screen like an upright iPad it stays on screen, at a quarter of the height.
- Opening a part or a tab scrolls its tools into view, clear of the Back and Next bar.
- Tests: a new one for a part's words. The story tests now answer the listening question first, and pick a kind or Surprise me before ✨ Make my film.

**Not verified:** with children (B25), or on a real iPad. Whether children find ✕ Done, the way back to the whole film's tabs, is worth watching.

## A slow laptop, as near as a test can get (2026-12-19)

`SLOW=1 npx playwright test --project=app tests/e2e/app-slow.spec.ts` runs the whole AI flow with the processor slowed 4 times and the listening tool's download at 10 Mbit/s. It times each stage. First run:

| Stage | Time |
|---|---|
| Open the editor and switch on the AI helper (dev server) | 13.8 s |
| Copy 3 test clips | 1.6 s |
| Download the listening tool (106 MB), in the background after "Yes, listen too" | 2.5 min |
| Make my film, with listening | 6.2 s |
| Preview | Keeps real time; no freezes over 50 ms |
| Make My Movie | 11.8 s |

**What it shows:**
- On slow broadband, the listening tool takes a few minutes to download. Without B21, that wait came after Make my film; now it happens while the children answer the story questions. On a slower line, or one a class shares, it could still be waiting, and then the crew shows the download's progress.
- The preview keeps up even with the processor 4 times slower.

**What it can't show:**
- Chromium only slows the page's own thread, not its workers. Decoding, the listening tool and the encoder run at this computer's full speed.
- The test clips are small, unlike a real camera's.
- Only a real school laptop will tell us these. That's worth doing alongside B25.

---

## Summary for Keith (2026-12-19, overnight)

All seven items from your first real try are done (B12 to B18), each one committed separately on this branch. **Nothing is deployed:** lab.directedby.kids still has the old version until `npm run deploy:lab`.

**The bugs:**
- **B12, storage full.** That was the cause of the "not enough room" message, the listening tool downloading every time, and "Something went wrong". Clips were never deleted. Now deleting a film deletes the clips only it used, and **🧹 Make room** on My films deletes clips no film uses. **On your PC: open My films and press Make room.**
- **B13, the listening tool.** It's now the base model for everyone: about 100 MB instead of about 440 MB. If the download stalls, the crew carries on without listening, and Stop stops it. This changes SPEC 5.5.

**What children see:**
- **B15:** the steps as a path with ticks, and a bar along the bottom with Back and a big Next that's always on screen.
- **B14:** clips glide into the film, and the first clip no longer makes the screen jump.
- **B17:** a film set while the crew works: stills on a washing line, bouncing sound bars, snipping scissors, a clapperboard, and film facts.
- **B16:** story questions, one at a time, with answers to tap or type their own, Skip on each, and the story building up beside them. Replaces the blanks. This changes SPEC 3.
- **B18:** Change it as one film strip. Tap a part, and its tools open one at a time. The whole film's Look, Words and Sounds are three big buttons.

**Please read:**
1. The story questions and answer chips in `src/app/storyQuestions.ts`.
2. The 12 film facts in `src/app/filmFacts.ts`.
3. The SPEC changes in 3 and 5.5.

**Not tried:** any of it with children, or on slow broadband with the new model. The tests fake a full disk.

## Summary for Keith (2026-12-18)

Every item is done except **B3**, which is on hold until there are sample clips. Everything is live on lab.directedby.kids, and CI is green: run 50320916097 on `44a65a7` had 52 browser tests passed, 196 unit tests passed, and the licence check passed.

**What's new for children:**
- One look across every screen (B0), with friendly open fonts.
- 🔊 read-aloud on every instruction and message (B1).
- Story starter cards (B2).
- The film crew at work while the AI helper thinks (B4).
- The AI's film as a storyboard, with Go back to the AI's version (B5).
- Crew roles on the end card, and a real premiere with curtains and applause (B6).
- Parts can be moved with a finger, and there are trim nudges (B11).

**What's new for laptops and browsers:**
- Phone clips stay the right way up. HEVC clips explain what to change on the phone (B7).
- Each browser gets everything, everything but Make My Movie, or a friendly "use Chrome or Edge" screen. Firefox now works (B8).
- Smaller films on low-power laptops (B9).
- Make My Movie no longer dead-ends when storage is full, and the editor works offline after one visit (B10).
- iPad support: the share sheet, the silent switch, and Add to Home Screen (B11).

**Bugs found and fixed along the way:**
- Portrait phone clips came out of Make My Movie sideways.
- In Firefox, Make a new film did nothing.
- Stop didn't stop the AI request.
- Bringing in clips could hang for ever when the browser couldn't start the clip checker.

**What I need from you:**
1. **Listen:** press a 🔊 to check the voice and pace, and press 👏 Clap! at the end of a premiere.
2. **Read the 18 story starter sentences** in `src/app/storyStarters.ts`.
3. **Phone clips from an iPhone,** without children in them, in `private-clips/phones/`: one in the default format (HEVC), one in Most Compatible, and one in slow motion. `tests/e2e/app-private.spec.ts` picks them up.
4. **A real iPad, a Mac with Safari, or a Chromebook** for an hour, if you can borrow one. Everything there has only been tried in emulation.
5. **Still to do from before:** make a film with your own key and judge the cut and its cost (AI-first Iteration 1), and review the proposed SPEC changes in `docs/phase-1.md`.

**Worth doing next:**
- **Merge the storyboard and the Cut and order row** on Change it. They show the same parts twice.
- **Use our own fonts for the title cards in the film.** They still use the laptop's fonts (B0, section 5b).
- **Start AI-first Iteration 2:** typed notes, and the Funnier, Scarier, Faster, Shorter and Clearer story buttons.

## B27. Stories from the clips: the crew watches first, then pitches

**Goal.** The story comes from the clips the children already have. Keith: picking "Mystery" and answering questions before anyone has looked at the clips gives stories like "it rains jelly" that the footage can't tell. SPEC 5.1 already says this: "If not, offers three different pitches based on what is in the clips." The questions (B16) drifted away from it.

**What children see.**
1. Clips, as now.
2. Story opens with "Let's see what you filmed!" and ✨ **Watch my clips**. The crew at work (B17) watches and listens, as now.
3. **Pick your story**, like a choose-your-own-adventure page: three big cards. Each has an emoji, a title ("The Great Garden Chase") and three short lines (start, middle, end), with the pictures of the clips it uses along the bottom. 🔊 reads each card.
4. Under the cards:
   - 🔀 **Show me 3 more**, with optional mood chips first (😂 Sillier, 👻 Spookier, 🚀 More exciting).
   - ✏️ **I'll tell my own**: the story box with 🎤 (B22).
5. Tap a card, then ✨ **Make my film** builds that story. The card's text is the story, and they can change it before pressing.

**How.**
- Fill in `AiProvider.pitch()`: same stills, timed speech and loudness as `plan()`, returning `{ pitches: { emoji, title, start, middle, end, clipIds[] }[3] }`, checked like the edit plan (IDs real, text short, age-7 words).
- `plan()` then gets the chosen pitch as the story. Nothing new goes to the AI: the same stills and words, plus text the AI wrote itself.
- **Cost.** Two calls instead of one. The second costs about $0.03 more with Sonnet (around 12,000 tokens of stills). Prompt caching won't help as built: a different output format breaks the cache, so both calls would have to move to tools first. Not worth it at this price.
- Analysis is already cached per clip, so watching never happens twice.
- The pitches are kept with the film, so going back to Story shows them again without asking again. Adding or removing clips marks them out of date ("You've got new clips. Watch them again?").
- The kind cards and questions (B16) go. Their sentence-building, B20 read-aloud and B22 🎤 stay for ✏️ I'll tell my own.
- **SPEC change:** section 3, the Story row.

**Done when:** unit tests check pitches (bad IDs dropped, long text cut, age-7 words); a browser test with the AI stand-in adds clips, watches, sees three cards whose pictures match their clips, tries Show me 3 more, picks one, changes a word, then Make my film sends that story; reopening the film shows the same pitches with no new request; the cost of both calls is logged.

**Keith's choices (2026-12-19):** three whole stories on one page, not a branching start, middle and end; the kind cards and questions go.

### Done (2026-12-19)

**What children see** (`src/app/StoryStep.tsx`, `src/app/StoryPick.tsx`):
- After "Before you start" (listening, asked once): **Let's see what you filmed!** and ✨ **Watch my clips**, with ✏️ I'll tell my own story under it.
- The crew at work watches and listens, then "Thinking up stories from your clips".
- **Pick your story!** Three cards, each with an emoji, a title, three short lines and up to five clip pictures. 🔊 reads all three.
- **Not quite right? Get 3 more:** 🎲 Different ones, 😂 Sillier, 👻 Spookier, 🚀 More exciting.
- Tapping a card opens the story in a box, headed with its title, to change. 🎤 Say it instead adds said words to the end. ✨ Make my film sits under it, with ← Pick a different story.
- ✏️ Tell your own story is the same box, empty.
- Going back to Story, or reopening the film, shows the same stories with no new request. Once the clips change, the crew offers to watch again.

**How:**
- `AiProvider.pitch()` is built (`src/ai/claude.ts`), with its own prompt (`PITCH_PROMPT` in `src/ai/prompt.ts`): keep to what the clips show, make the three different, call people by what they do, and the same tone and safety rules as the film. Both calls share one retry-and-check loop.
- `src/ai/pitches.ts` checks the pitches: unknown or repeated clips dropped, three at most, text cleaned and shortened, one emoji or 🎬. A safety message stops it, as for the film.
- `makePitches` and `makeFilm` share the watching (`src/ai/makeFilm.ts`). Each clip is still only analysed once.
- The project keeps `pitches` (for which clips, the list, which was picked), checked again when a film is read back. The old `storyAnswers` are dropped when read.
- What's sent for the pitches: the clips' short IDs and sizes, stills, sound notes, and for 3 more, one of four fixed mood sentences and the titles the AI already gave. Nothing new about the directors.
- The kind cards, questions and their words (`StoryQuestions.tsx`, `storyQuestions.ts`) are gone. 🎤 can now record 30 seconds, for a story.
- **SPEC changed:** section 3 (the Story row) and 5.1 (Pitches).

**Verified:**
- 18 new unit tests (14 in `tests/unit/pitches.test.ts`, 4 in `project.test.ts`). They cover checking pitches, the story a pitch becomes, what 🔊 reads, what's sent, and the mood words passing the age-7 check.
- Browser tests (`app-ai.spec.ts`): a new test watches, sees three cards with the right clip pictures, asks for 3 sillier (the mood and the earlier titles are sent), picks one, changes a word, and checks that exact story is sent. Going back and reopening make no new request. The other AI tests now go through the cards. Listening, the background download, 🎤, Stop, offline, storage full, the crew and 🔊 all pass in Chromium.

**Not verified:**
- **Pitches from the real Claude.** Every test uses a stand-in. Whether the three stories truly fit the clips is the whole point, so the next step is trying it on lab with real clips.
- The cards on an iPad, and with children (B25).
- The "your clips have changed" note was not covered by a browser test.

