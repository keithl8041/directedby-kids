# Directed by Kids

A browser-only movie maker for children aged 7 to 11, at directedby.kids. `SPEC.md` is the source of truth. Read the sections relevant to a task before starting it. If the spec is wrong or unclear, say so and propose a change to it; don't quietly build something different.

## Where we are

Quiet launch of the main site for Keith's children and their friends (`docs/launch-checks.md`): open to anyone with the link, not listed by search engines. Agreed next items are in `docs/backlog.md`. History is in `docs/phase-0.md` and `docs/phase-1.md`. Try changes on lab first. Deploy the main site only when Keith says so.

## Rules that can't be traded away

1. **Video never leaves the browser.** No upload, no proxy, no exceptions.
2. **The API key goes only to the AI provider.** Never to our Worker, logs, URLs, project files, error messages or test snapshots.
3. **Never write to the camera.** Folder access is read-only.
4. **Directors decide.** AI output is a suggestion until accepted, and never overwrites something changed by hand.
5. **Everything except the AI crew works without a key,** including the narrator.
6. **No accounts, analytics, cookies, ads or third-party scripts.**
7. **No GPL or AGPL code in what we ship.** This rules out `kokoro-js` and `phonemizer` (SPEC 4.9). Check what a package contains as well as its label.
8. **No footage of real children in the repo.** Private test clips live in `private-clips/`, which git ignores.
9. **Content stays suitable for age 7,** including sample text, sounds and test fixtures (SPEC 5.4 and 8).

Ask Keith before adding a server component, sending anything new to the AI, adding a dependency over 1 MB, or spending money.

## How to work

- TypeScript in strict mode, Vite, React, Vitest, Playwright, Cloudflare Workers static assets. Pin exact versions.
- The project is one plain JSON document. Preview, export, undo and the AI all work from it.
- Use one rendering path for preview and export.
- Put decoding, encoding, hashing, speech and narrator work in workers.
- Treat AI output, file names, transcripts and imported projects as untrusted. Validate them, and render text as text.
- Test against `fake-cs8/`, made by `scripts/make-fake-camera.sh` (needs ffmpeg). Its folder layout and file names are guesses until the real camera arrives.
- Check current documentation for WebCodecs, File System Access, Mediabunny, Cloudflare and the Claude API rather than relying on what you remember.
- A task is finished when it has been run in a real browser, not when it compiles. Say plainly what wasn't tested.
- Words on screen: short sentences, plain verbs, no jargon. Say "Make My Movie", not "Export".

## Commands

Keep this list correct.

- `npm run dev`: dev server with the production security headers (relaxed only for hot reload). Lab pages are at `/lab/`.
- `npm test`: unit tests (Vitest). Builds `fake-cs8/` first if it's missing (needs ffmpeg).
- `npm run test:e2e`: Playwright, the quick set that CI runs on every push. Tests tagged `@full` (each makes whole films, so they take minutes) are left out. `npm run test:e2e:full` runs everything, as the nightly CI does (`.github/workflows/full.yml`, also started by hand from the Actions tab), with `LONG_EXPORT=1` there. The speech test needs `fake-speech/` (`scripts/make-speech-clip.sh`, needs espeak-ng) and the tiny model (`node scripts/fetch-models.ts --model tiny --device wasm`), and skips without them. The `site` project serves `dist/` through `wrangler dev` so `_headers` applies; the `lab` project runs the lab pages and the `app` project runs the editor, both on the Vite dev server. The `chromium`, `firefox` and `webkit` projects run one short journey (`browsers.spec.ts`) in each engine; they need `npx playwright install chromium firefox webkit`. Set `APP_URL=https://lab.directedby.kids` to run the `app` tests against the deployed editor. Set `PW_CHROMIUM_PATH` to use an installed Chromium. Set `LONG_EXPORT=1` to add the 5-minute export test (about 10 minutes). Set `SLOW=1` to run `app-slow.spec.ts`, which times each stage with the processor slowed 4 times and the listening tool's download at 10 Mbit/s (about 4 minutes); it prints a table. Set `TOUR=1` to run `app-tour.spec.ts`, which photographs every screen at laptop and iPad size into `test-results/tour/`, for checking how each step looks. `app-offline.spec.ts` needs a real build with its service worker: run `npm run build:lab`, then `npx wrangler dev -c wrangler.lab.jsonc --port 8789`, then the app project with `APP_URL=http://127.0.0.1:8789`.
- `npm run typecheck`: strict TypeScript.
- `npm run licences`: fails on any shipped package with a licence outside the allow list, unreviewed WebAssembly, or no row in `THIRD_PARTY.md`.
- `npm run build`: production build to `dist/`, then `scripts/make-sw.ts` writes the offline service worker (`sw.js`), listing every built file. `lab/` is never included. Also writes every shipped package's licence text (`scripts/make-notices.ts`; add missing ones to `scripts/licence-texts/`). Fails if a library sound lacks its licence details (`scripts/check-sounds.ts`).
- `npm run sounds`: remake the sound library in `public/sounds/` from `scripts/make-sounds.ts` (needs ffmpeg). Add an id, as in `npm run sounds -- applause`, to remake just that one. Real recordings are cut from the originals in `scripts/recordings/`.
- `npm run deploy`: build and deploy the real site to directedby.kids with Wrangler. Needs Cloudflare access. Refuses unless on `main`, with nothing uncommitted, pushed, and with CI green for that commit (`scripts/check-release.ts`). To go back: `npx wrangler rollback`.
- `node scripts/make-share.ts`: remake `public/share.png`, the picture shown when someone sends a link.
- `node scripts/upload-models.ts [--skip-existing]`: upload the speech models and runtime in `models/` to the R2 model host, assets.directedby.kids. Fetch them first with `node scripts/fetch-models.ts --model all --device all`.
- `npm run build:lab` / `npm run deploy:lab`: build the editor (at `/`) and the lab pages (at `/lab/`) into `dist-lab/` and deploy them to lab.directedby.kids, on a separate Worker (`wrangler.lab.jsonc`).

Security headers live in `public/_headers`. The dev server and tests read the same file.
