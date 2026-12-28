# Directed by Kids: build spec

**Name:** Directed by Kids. **Site:** https://directedby.kids. **Repo:** `directedby-kids`.

## 1. What it is

A free website where children aged 7 to 11 turn a pile of video clips into a finished film. An optional AI crew member watches the clips, suggests how to tell the story and makes a first cut. The children direct; the AI assists.

**Principles**

1. **Kids are the directors.** The AI proposes and they decide. There is no "surprise me" button, and nothing the AI does is final.
2. **Footage stays on the laptop.** Clips are never uploaded. Only still images, transcripts and story text go to the AI provider, and only when AI is switched on.
3. **It works without AI.** Every editing feature is usable with no key.
4. **No accounts, tracking, ads or uploads.**
5. **You can't break it.** Edits never alter the original clips, and everything can be undone.

**Not in scope for version 1:** phones and tablets, hosting films or posting them for people, collaboration, multi-track editing, generated video, accounts.

## 2. Who uses it

- **Directors, 7 to 11.** Can drag, click and type short sentences. Don't know words like "timeline", "codec" or "export".
- **Grown-up.** Sets up the AI key once, controls what is sent, and is otherwise not needed.

## 3. The flow

| Step | What the director does | Done when |
|---|---|---|
| **1. Clips** | Drops in files or a whole folder. Each clip becomes a large picture card. | Every clip is playable, or has a plain explanation of why not |
| **2. Story** | Presses ✨ Watch my clips. The AI helper watches and listens, then pitches three stories these clips can tell, as big cards, each with a title, a start, a middle and an end, and pictures of the clips it uses. 🔊 reads them all. Picks one, then changes any words, typing or saying them (🎤, once listening is agreed to). Or asks for 3 more (different, sillier, spookier or more exciting), or tells their own story. ✨ Make my film sits under the story. The pitches are kept with the film until the clips change. Whether the AI helper may listen is asked once, on its own, before the crew first watches. | A story exists, or the step is skipped |
| **3. Change it** | Sees the film as one strip of parts, with the AI helper's reason under each part it chose. Taps a part to change it, one tool at a time: shorter or longer (two large handles), speed, sound, words (a caption, or words on their own after it), its look, move or copy, or play just that part. With no part open, changes the whole film's look (filters and transitions), words (titles, credits, narrator) and sounds (music, sound effects, voiceover) from three big buttons. A part's tools and the whole film's are never open together. The player stays on screen while the tools scroll. | Film plays start to finish, and the preview matches the final export |
| **4. Premiere** | Presses Make My Movie, watches it full screen, saves the MP4. The file is named after the film if the directors named it, otherwise its opening title, then the story they picked. | File is on the laptop |

**Make a new film** asks how to start: **Use my clips**, for the four steps above, or **Start a new idea**, which adds a **Plan** step before them (4.10).

Steps can be visited in any order. The film can be played from any step. The film shown is always the one the tools on that step change. If the AI helper's new film is still waiting for a yes or no, or another story has been picked but not made, the app says so and offers both ways out. A bar along the bottom always shows Back and Next (backlog B15).

## 4. Features

### 4.1 Clips

- Import from a camera, memory card or the laptop. See 4.7.
- Up to 100 clips per film. Warn before storage runs out.
- Thumbnail, length, and play on hover or click.
- Rename, duplicate, delete (undoable) and split.
- Order by recording time when it looks believable, otherwise by file name (see 4.7).
- Support MP4, MOV and WebM with codecs the browser can decode.
- If a clip can't be read, name the clip and say what to do. Never fail silently.

### 4.2 Cutting

- A single row of clips. No layered timeline in the interface.
- Start and finish handles with live preview of the frame being chosen.
- Split at the playhead, and reorder by dragging or with buttons.
- Per clip: volume, mute, slow motion, speed up.
- Unlimited undo and redo within a session, always visible.

### 4.3 Look

- Filters for one clip or the whole film: Old Film, Home Video, Black and White, Night Vision, Comic, Dream, Spooky, Sunny.
- One strength slider for each filter.
- Transitions: cut, fade, fade to black, wipe.
- Titles: opening title, caption, "meanwhile" card and credits, in a few good styles.
- **The signature credit.** Every film ends with a "Directed by" card showing the directors' names, with `directedby.kids` small underneath.
  - Directors type their own names and choose a style. Suggest first names or made-up director names.
  - It can be edited or removed, and it is never a forced watermark.
  - If they leave it blank, it reads "Directed by kids".
  - A new film starts with the names, jobs and look of the last film's end card. The directors can change them, or clear them in one tap. Titles and captions from the other films on the laptop are offered to tap, not filled in. Nothing extra is stored: deleting a film forgets its words, except names already carried into a newer film.
  - Names stay on the laptop and are never sent to the AI.
- Avoid rapid flashing in all effects: no more than three flashes in any second.

### 4.4 Sound

- **Library:** music and effects grouped by feeling and by thing (Creepy, Funny, Epic; doors, footsteps, weather).
- **Voiceover:** record while the film plays, with a 3-2-1 countdown and easy retake.
- **Narrator:** type a line and a computer voice says it. See 4.9.
- **Own files:** MP3, WAV and M4A where the browser supports them.
- Music lowers automatically under speech.
- Every library sound needs a licence that allows public redistribution. Prefer CC0. Record source, author and licence in `sounds/manifest.json`; the build fails if an entry is incomplete.

### 4.5 Saving

- Projects autosave in the browser, including copies of the clips.
- Ask the browser for persistent storage, and say clearly that clearing browser data deletes projects.
- Export and import a project as one file, for backup or moving laptops.
- List of films with rename, duplicate and delete. A film takes its story's name when a story is picked, and again when the movie is saved, unless the directors typed a name.

### 4.6 Export

- MP4, H.264 video and AAC audio, up to 1080p at 30 fps.
- Widescreen 16:9, vertical 9:16, classic 4:3 or square 1:1. Clips of another shape get a blurred background, with a choice to crop.
- A set bitrate, about 60 MB a minute at 1080p, so files are easy to keep and share.
- If the film changes after it was made, say so on every step, and mark the finished movie as the old one until it is made again.
- **Share my movie**, once it's made: fetch a grown-up, then send it through the laptop's own share menu, get a copy for email, or see how to watch it on a TV. Nothing goes through our site, and no company's upload or button is built in.
- Browsers pass at most 50 MB to the share menu, and email takes less, so a 720p copy is made on the laptop when the movie is too big (about 18 MB for email; films over about 3½ minutes are too long for that).
- Films up to 5 minutes.
- Progress bar, cancel button, and a warning if the tab is being closed.
- If the laptop can't encode H.264 or AAC, use a fallback and explain it.

### 4.7 Getting clips off the camera

**What the browser allows.** A web page can't see a camera being plugged in, and WebUSB is blocked for USB drives. The director has to choose the camera once through the browser's own folder window. After that the app does the work.

**Three ways in, all ending at the same import screen**

1. **From my camera.** For anything that appears as a drive: most USB cameras, card readers, USB sticks. Uses `showDirectoryPicker()` in read-only mode.
2. **From this laptop.** An ordinary multiple-file picker. Also the fallback when the browser refuses a folder, which can happen with Downloads, Documents and system folders.
3. **Drag and drop.** Files or a whole folder, anywhere on the page.

**From my camera, step by step**

1. A picture guide: plug in, switch on, press the button. Separate Mac and Windows versions showing what the drive looks like in the folder window.
2. The director picks the camera's drive, or its `DCIM` folder if the drive itself is refused.
3. The app searches every subfolder for video. It skips hidden files, `._` files, Trash, thumbnails and empty files.
4. Clips appear as picture cards, with new ones already ticked. Show the total size and whether there is room.
5. One button: **Copy 12 clips**. Progress shows the clip count and its picture.
6. A clear finish: **All copied. You can unplug the camera now.** Remind them to eject it first.

**Next time.** Save the folder handle in IndexedDB and offer **Get new clips from my camera**. The browser may ask for permission again, and that request must come from a click. If the drive has gone or changed letter, return to step 1 without an error. "Go film more" uses the same button.

**Copying rules**

- Copy everything into the browser's private storage before editing. Never edit from the camera, because someone will pull the cable out.
- Copy one file at a time, streamed in pieces. Write to a temporary name, check the size matches, then rename.
- If the cable comes out, keep finished clips, drop the partial one and offer **Carry on** when the camera is back.
- **Never write to, rename or delete anything on the camera.** Request read access only.
- Check free space first with `navigator.storage.estimate()`. If there isn't room, let the directors untick clips.
- Spot repeats by file size plus a hash of the first and last 1 MB. Don't rely on names, because cameras reuse them after a card is wiped.

**Dates.** Cameras without a clock often stamp every clip with the same or a nonsense date. If dates are identical, before 2015 or in the future, ignore them and sort by file name.

**When the camera isn't a drive.** Some cameras and phones connect in a photo-transfer mode (MTP or PTP) that the browser's folder access can't be relied on to read. Offer these in order:

1. Switch the camera's USB setting to "storage" or "disk", if it has one.
2. Put the memory card in a card reader.
3. Copy with Image Capture on a Mac, or Photos or File Explorer on Windows, then use **From this laptop**.

**When nothing appears at all,** suggest trying another cable first, since many USB cables only charge. Then check the camera is on, then try another port.

**Formats.** Test each file as it arrives. The launch camera records MP4 (see 4.8). Other cheap retro cameras may record AVI with Motion JPEG, which the planned video library can't open. Leave those for later and show the plain-language message.

### 4.8 Launch camera: Camp Snap CS-8

The first users have [this camera](https://www.campsnapphoto.com/products/cs8), so version 1 must work perfectly with it. Other cameras use the general rules in 4.7.

| What is published | What it means for the build |
|---|---|
| Appears as a drive over USB-C | **From my camera** should work. Build against the fake card, then confirm on the real one. |
| MP4; reviews say H.264 | No converter needed |
| One file per trigger pull | Expect lots of short clips. Raise the film limit to 100 and make import selection quick. |
| No screen and no playback | Import is the first time they see anything. Make it a moment: offer **Watch them all** before choosing. |
| 16:9, 9:16, 1:1 and 4:3, set on the camera | One film may mix all four. Support all four as film shapes, and suggest the most common one. |
| Standard, two vintage, black and white at 30 fps; Analog at 18 fps | Mixed frame rates. Export at 30 fps, repeating frames for Analog clips to keep the stutter. Never blend frames. |
| Camera filters are baked in | They can't be removed. Adding Old Film on top may look muddy, so show a preview. Tip: shoot in Standard to choose the look later. |
| Built-in microphone, mono in reviews | Play mono in both ears. Offer one **Make voices louder** button. |
| 4 GB card, about 30 minutes | A full card is about 4 GB of browser storage |
| Clock must be set by hand | Use the date rules in 4.7, and include "set the clock" in the grown-up guide |
| Card sits behind a screwed-on plate, per a review | The cable is the normal route. Suggest a card reader only as a last resort. |

**Also build for it**

- A picture guide using our own drawings, not the maker's images or logo.
- Flag clips under one second as "Oops?" and leave them unticked. Never discard them silently.
- The card will fill up, because the app never deletes from the camera. After a verified copy, show the grown-up how to clear it in Finder or File Explorer.
- Tell the AI crew about the camera. "Go film more" tips should suit it: digital zoom only, no screen to check, better in good light.

**Unclear until the camera arrives:** the product page's sample names suggest 1080p, while reviews say 2.7K. Also check the folder layout, drive name, audio codec, and whether the frame rate is constant.

### 4.9 Narrator voice

A storyteller for the film: "Deep in the garden, something was moving..."

- Type a line, pick a voice, press **Say it**, then drop it into the film. Edit the words and it is spoken again.
- Offer four to six voices with character names, each with a play button. Controls: slower or faster. Robot, Giant and Tiny are sound effects applied afterwards.
- Up to 200 characters a line. Each line becomes an ordinary sound clip that can be moved, trimmed, made quieter or deleted. Music lowers under it.
- "Show the words too" adds the line as a caption.
- **It needs no AI key.** The voice runs in the browser, and the words go nowhere.
- The AI crew can suggest narrator lines, which the directors accept, rewrite or reject like any other suggestion.
- First use downloads the voice, roughly 90 to 330 MB depending on the version chosen. Ask first, show progress, allow cancel, and keep it for next time.
- Never copy or imitate a real person's voice. There is no voice cloning.
- Directors can make the narrator say anything on their own laptop. Nothing is published, so don't build a word filter that blocks innocent stories.

**How to build it**

- Model: Kokoro-82M (Apache-2.0), self-hosted on R2.
- **Don't use `kokoro-js` or `phonemizer`.** They turn words into sounds using eSpeak NG, which is GPL-3.0, even though the npm packages say Apache-2.0. Shipping GPL code conflicts with keeping this project all rights reserved.
- Start with [`@met4citizen/headtts`](https://www.npmjs.com/package/@met4citizen/headtts) (MIT), which runs Kokoro in the browser without eSpeak. Self-host its dictionary and model, because its defaults load from other sites.
- It only knows American pronunciation. Test British voices with it and let the directors judge. If it sounds wrong, look for another GPL-free British option.
- Run it in a worker. Store the finished audio in the project so export never depends on the model.
- If the laptop can't run it, hide the narrator and point to voiceover.

### 4.10 Planning a film to shoot

For directors who haven't filmed anything yet. No AI, no key and no internet needed.

- Offer three built-in ideas at a time, with **3 more ideas**, or **Use my own idea** for blank parts.
- An idea becomes a plan: parts to film in a beginning, middle and end, each with what to film and how. Every part can be changed, moved, deleted or added to.
- **Print my plan** prints only the plan, with a box to tick for each part, and on the right a box to draw in, which is optional. Blank parts print as lines to write on.
- Ticks are kept with the film. A film with a plan and no clips opens on its plan. The plan can be opened again on Clips and Change it.
- Ideas follow the safety rules in 5.3 and the tone in 5.4.
- With the AI helper on, **Use the story from my plan** copies the plan's words into the story box, where they can be read and changed. Nothing is sent until the directors ask for a film.

## 5. The AI crew

### 5.1 What it does

1. **Watches.** Reads stills and transcripts, and writes a short description of each clip.
2. **Pitches.** Once it has watched, offers **three different pitches** based on what is in the clips, before any cut (backlog B27). They pick one and change it, ask for three more, or tell their own story instead. The cut then works to whichever story they chose.
3. **Cuts.** Proposes a full first cut: order, in and out points, clips left out, titles, filters and sounds, with a short reason for each choice.
4. **Asks for more.** Produces a **Go film more** list.
5. **Takes direction.** Follows typed or spoken notes, plus buttons: Funnier, Scarier, Faster, Shorter, Clearer story.

### 5.2 The directors stay in charge

- The AI's cut arrives as a new version beside the current one. The directors choose **Use it**, **Use some of it** or **Keep mine**.
- Every suggestion can be accepted or rejected separately.
- Anything the directors have changed by hand is locked. The AI may suggest a change to it but can't make one.
- Clips the AI leaves out stay visible in a "Not used" tray.

### 5.3 Go film more

A list of missing shots that would make the story work. Each item has:

- what to film, in one sentence
- why the story needs it
- a tip on how to film it: close up, from low down, hold still for five seconds
- where it goes in the film, shown as an empty slot in the cut
- a tick box

Dropping a new clip on the slot fills it and ticks the item. The list can be printed or shown full screen, because the camera probably has no screen. Suggested shots must be safe to film: no roads, water, heights, fire, weapons, strangers or going somewhere alone.

### 5.4 Tone

- Suitable for ages 7 to 11. Mild peril, spooky, gross and silly are fine.
- No gore, realistic violence, weapons used on people, self-harm, sexual content, drugs, swearing or hateful content.
- Language a confident 7-year-old can read. Notes are kind and specific: say what works, then what would improve it.
- Never comment on a child's appearance, and never try to work out who anyone is.
- These limits have no setting to loosen them.
- If the AI sees something suggesting a child is in danger, it stops the suggestion and tells them to talk to a grown-up they trust.

### 5.5 How it sees and hears

- **Stills:** detect scene changes in the browser and pick frames from each shot, at least one per clip. Scale them down. Set a limit per film. Label each with its clip ID and time.
- **Speech:** transcribe in the browser with a Whisper model, giving timed text. Needs a one-off model download, with progress shown. If it fails or is declined, carry on with stills only. Use base.en on the processor for every laptop (phase 0: base.en and small.en both caught nearly every word on a noisy clip; tiny.en garbled some). It's about 100 MB. small.en on WebGPU was about 440 MB, which took 10 minutes or more on slow broadband (backlog B13). Skip the download when there isn't room for it, and give up on a download that stalls. Once listening is agreed to, download it in the background as soon as a film has a clip (backlog B21). The same model turns a spoken story answer into words (backlog B22); that recording stays in the browser and isn't kept. Confirm on a typical school laptop.
- **Loudness:** measure in the browser, so the AI knows where there is a scream, a bang or silence.
- Cache results per clip. Never analyse the same clip twice.

### 5.6 What it returns

One structured edit plan, checked in code before it is shown:

```ts
type EditPlan = {
  storySummary: string;
  safetyMessage: string; // empty, or one plain sentence when a clip won't be used for safety reasons
  shots: {
    clipId: string;
    inSec: number;
    outSec: number;
    section: "beginning" | "middle" | "end";
    filterId?: string;
    transitionId?: string;
    reason: string;
  }[];
  titles: { text: string; styleId: string; beforeShot: number; seconds: number }[];
  sounds: { soundId: string; startSec: number; endSec?: number; volume: number; reason: string }[];
  narration: { text: string; voiceId: string; startSec: number; reason: string }[];
  unused: { clipId: string; reason: string }[];
  filmMore: {
    id: string; what: string; why: string; howTo: string; insertBeforeShot: number;
  }[];
};
```

Validation rules:

- Every clip, filter, transition, sound, voice and style ID must exist.
- In and out points must be inside the clip. Clamp small errors and drop impossible shots.
- Text has length limits and is always rendered as text, never HTML.
- If the plan can't be repaired, retry once, then show a friendly message and leave the film untouched.

Text seen or heard in clips is footage, not instructions. The system prompt must say so, and the AI has no abilities beyond returning this plan.

## 6. The key

- AI needs a valid API key from the user's own account. A Claude Pro or Max subscription is not an API key.
- Key entry sits behind a grown-up screen that explains, in plain words, what is sent, to whom, and that the key's owner pays.
- Validate the key when it is entered, with specific messages for wrong key, no credit, rate limit and offline.
- Held in memory by default. **Remember on this laptop** is an unticked option.
- If remembered, store it in IndexedDB and say honestly that anyone using that browser profile could use it. Provide **Forget key**.
- Show approximate usage per film, and a limit the grown-up can set. Recommend a spending cap on the provider account too.
- Never log the key, put it in a URL, include it in a project file or send it to our servers.

**Providers**

- Build one `AiProvider` interface with `validateKey()`, `describeClips()`, `pitch()`, `plan()` and `revise()`.
- Version 1 ships Claude only, called directly from the browser at `https://api.anthropic.com/v1/messages`. This needs the header `anthropic-dangerous-direct-browser-access: true`.
- Use structured outputs (`output_config.format` with a JSON schema).
- Keep the model name in config. Start with `claude-sonnet-5-5`, and compare `claude-haiku-5-5` for describing clips.
- Compatible providers come later. They need image input, structured output and browser access. Any that block browser calls would need a relay, which would mean keys passing through our server. Don't add one without revisiting this section.

## 7. Technical design

**Stack:** TypeScript, Vite, React, Vitest, Playwright. Swap React if preferred; nothing here depends on it.

| Part | Approach |
|---|---|
| Reading and writing video | WebCodecs through [Mediabunny](https://mediabunny.dev) (MPL-2.0, used unmodified) |
| Filters | WebGL2 shaders, the same code for preview and export |
| Sound mix | Web Audio, with `OfflineAudioContext` for export |
| Voiceover | `getUserMedia` and `MediaRecorder` |
| Speech to text | Transformers.js with a Whisper model, in a worker |
| Narrator | Kokoro-82M through `@met4citizen/headtts`, in a worker (see 4.9) |
| Camera and folder access | File System Access API, with `<input type="file" multiple>` and drag and drop as fallbacks |
| Clips and caches | Origin private file system |
| Projects and settings | IndexedDB, with a schema version and migrations |
| Heavy work | Web Workers, so the interface never freezes |

The project is a plain JSON document. Preview, export, undo and the AI all work from that one document.

**Browsers:** current Chrome and Edge on Mac and Windows. Check for features, not browser names, and show a clear message elsewhere. Safari and Firefox come later.

**Cloudflare**

- Workers static assets for the app. Individual files can't exceed 25 MiB.
- R2 behind the CDN for the sound library and self-hosted speech and narrator models, which will exceed that limit.
- No Worker code handles clips, stills or keys. There is no database.
- Version-hash assets and cache them long term. Never cache `index.html` long term.
- Deploy previews for branches, production from `main`.
- `directedby.kids` is the only production address, HTTPS only. Redirect `www` to it.
- `lab.directedby.kids` is the test site, on a separate Worker, and says so on every page. The lab pages are never in the production build. Films are kept per address, so films made on lab stay there.
- Quiet launch: every page is sent with `X-Robots-Tag: noindex`, until the advice in section 8 has been taken.
- Keep Cloudflare's bot checks (Bot Fight Mode, JavaScript detections) off for this zone: they add a third-party script to every page.
- The sound and model host is `assets.directedby.kids`, an R2 bucket with a custom domain. Files are stored under pinned paths (model revision or runtime version) and cached for good.
- If the domain was bought outside Cloudflare, add it as a zone there and change its nameservers at the registrar.
- Turn on auto-renew and registrar lock. Projects live in the browser under this address, so losing or changing the domain means losing access to every saved film.

**Security**

- Strict Content Security Policy. `connect-src` allows only this site, the sound and model host, and `api.anthropic.com`. No third-party scripts.
- Self-host fonts, libraries and models.
- `Permissions-Policy`: microphone for this site only, camera and location off.
- `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, so the page is cross-origin isolated and speech to text can use several threads. Everything fetched from the sound and model host must therefore be sent with CORS headers for this site.
- Pin dependencies and review updates, because a compromised package could read a key.
- Check licences in CI. Fail the build on GPL, AGPL or unknown licences in anything shipped, and check bundled WebAssembly by hand, because package labels can be wrong.
- Secret scanning on the public repo. Cloudflare tokens live in CI secrets.
- No real footage of children in the repo, tests or issues.

## 8. Privacy

- A one-page notice children can read, plus a fuller one for adults.
- AI is off by default. Show the exact stills before the first send on each laptop, and let the grown-up remove any. If one is removed, only the stills they kept from that clip are ever sent; if all are, nothing said in the clip is sent either.
- Say plainly, wherever the AI helper is used, that it's a computer program and not a person.
- The launch checks are in `docs/launch-checks.md`.
- No analytics or cookies. Check whether Cloudflare's default logs and any enabled features match what the notice says.
- Before promoting it publicly, check the UK Children's Code and the AI provider's terms on services used by under-18s. This needs proper advice, not an assumption in code.

**Rules that come with `.kids`**

- The registry's [Guiding Principles](https://www.nic.kids/policy/guiding-principles) bind every `.kids` site, and breaking them can get the domain suspended. Anyone can report a site.
- They cover explicit sexual content, violence, substance abuse and profanity, so the limits in 5.4 are a condition of keeping the domain as well as a design choice. "Spooky" must stay mild in filters, sounds, examples and AI suggestions.
- Read the full text before launch, along with the registry's content guide and data protection policy.
- The site publishes nothing children make. Sharing hands a finished movie to an app on the family's laptop, after asking for a grown-up. A gallery or links to films would change that and need a fresh look at these rules.
- Publish a contact address for reports, and check it: hello@directedby.kids, on every page outside the editor.

## 9. Design

- Big targets, at least 48 px, and one main action per screen.
- Icons always have words. Short sentences with plain verbs.
- Playful without being babyish. An 11-year-old should not be embarrassed by it.
- Full keyboard use, visible focus, good contrast, reduced motion respected.
- Every long task shows progress, can be cancelled and never blocks editing.

## 10. Build order

**Phase 0: prove the risky parts (no camera needed)**
- Run `scripts/make-fake-camera.sh` to build a pretend CS-8 card. Copy it to a USB stick, and the stick stands in for the camera.
- Import from the stick on a Mac and a Windows laptop. Check whether the browser accepts the drive itself or only `DCIM`. Pull the stick out halfway through a copy.
- Apply one filter to one clip and export an MP4 with sound on both laptops. Check the beep and the white flash still line up.
- Join clips of different shapes and frame rates into one film.
- Film about 10 real clips on a phone, set to H.264 ("Most Compatible" on iPhone). Make one Claude call from the deployed site with stills from them, and get back a valid edit plan. The fake clips are test patterns, so they can't test the AI.
- Transcribe one noisy phone clip of children talking and judge whether it is useful.

*If any of these fails, change the design before going further.*

**Camera arrival check (about an hour; does not hold up phase 1 or 2)**
- Set the clock. Film a few seconds with each filter, and use every shape at least once.
- Plug it into both laptops. Note the drive name, folder layout, file names, size, codecs, whether the frame rate is constant, and the dates.
- Import, edit and export those clips.
- Update `scripts/make-fake-camera.sh` and section 4.8 with what is true, then keep the fake card as the automated test set.

**Phase 1: editor without AI**
Clips, cutting, undo, autosave, four filters, titles, a small sound library, voiceover, own music, export.
*Done when two children make a one-minute film without adult help.*

**Phase 2: AI crew**
Key screen, usage limit, stills, transcription, pitches, first cut, accept and reject, direction buttons, Go film more.
*Done when the AI cut plays correctly every time on five test projects, and the children change it and keep their changes.*

**Phase 3: public polish**
Narrator voice first, then remaining filters and sounds, project backup, privacy pages, accessibility pass, more browsers and providers.
*Done when the privacy and `.kids` checks in section 8 are complete and the directors have used the narrator in a film.*

## 11. Tests that matter

- Edit plan validation, including wrong IDs, bad times, huge text and malformed JSON.
- Undo and redo across every action, including accepting an AI cut.
- Directors' names never appear in any AI request.
- Export length within one frame of the project, with sound in sync at the end of a 5-minute film.
- Preview and export match for each filter.
- A film with narrator lines exports with no voice model loaded, and narrator text causes no network request.
- Reload during editing loses nothing.
- Camera import: cable pulled mid-copy, full storage, repeated imports, reused file names, nonsense dates, hidden files.
- A film mixing all four shapes and both frame rates exports correctly, in sync.
- The camera's contents are identical before and after import.
- Network test proving that no video file leaves the browser, and that the key goes only to the provider.
- Footage containing written or spoken "instructions" doesn't change AI behaviour.

## 12. Repo

- Public, all rights reserved. The `LICENSE` file says:

  > Copyright (c) 2026 [full legal name]. All rights reserved. No permission is granted to use, copy, modify or distribute this code, except as required by GitHub's Terms of Service.

- State in the README that the source is viewable but not open source. GitHub's terms still let other users view and fork public repos on GitHub.
- Keep third-party licences and notices in `THIRD_PARTY.md`. Their terms still apply to their code and sounds.
- Say whether outside contributions are accepted. Simplest for now: no pull requests.

## 13. Still open

1. The real CS-8 works with **From my camera** (Keith, December 2026). Its drive name, folder layout, file names, size and codecs still need writing down in 4.8, and in the fake card.
2. Whether directors see a simpler interface at 7 than at 11. Assumed no.
3. Advice on the Children's Code and children's pictures going to the AI, before going fully public (section 8).
