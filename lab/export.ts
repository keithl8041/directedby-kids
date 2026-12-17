// Phase 0 render and export test page.
import { FILM_SHAPES, type ClipShot, type Film, type FilmShape } from "../src/film/film.ts";
import { library, type ClipRecord } from "../src/import/library.ts";
import { readStoredClip } from "../src/import/clipstore.ts";
import { comparePaths } from "../src/import/scan.ts";
import { formatBytes, formatSeconds } from "../src/import/messages.ts";
import { FILTERS } from "../src/render/filters.ts";
import { NoRoomError, clearExports, exportFilm, exportedFile, type ExportHandle } from "../src/render/exporter.ts";
import type { ExportReport } from "../src/render/export-types.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const shapeSel = $<HTMLSelectElement>("shape");
const filterSel = $<HTMLSelectElement>("filter");
const strength = $<HTMLInputElement>("strength");
const oneClip = $<HTMLInputElement>("one-clip");
const lengthSel = $<HTMLSelectElement>("length");
const statusEl = $("status");
const progress = $<HTMLProgressElement>("progress");
const buttons = ["make", "make-all", "make-long"].map((id) => $<HTMLButtonElement>(id));
const cancelBtn = $<HTMLButtonElement>("cancel");

for (const f of FILTERS) filterSel.add(new Option(f.name, f.id, f.id === "black-and-white", f.id === "black-and-white"));

type Result = ExportReport & {
  shape: FilmShape; peakHeap: number | null; url: string; fileSize: number;
  /** The film and its clips' sizes, so tests can check the output against the plan. */
  film: Film; clipSizes: Record<string, { width: number; height: number }>;
};
const results: Result[] = [];
(window as unknown as { labResults: Result[] }).labResults = results;

let clips: ClipRecord[] = [];
let current: ExportHandle | null = null;

async function loadClips() {
  const all = await library.all();
  clips = all.filter((c) => !c.oops && !c.cutOff).sort((a, b) => comparePaths(a.originalPath, b.originalPath));
  const total = clips.reduce((n, c) => n + c.durationSec, 0);
  $("clips-summary").textContent = clips.length
    ? `${clips.length} clips, ${formatSeconds(total)}: ${clips.map((c) => c.originalName).join(", ")}`
    : "No clips yet. Copy some on the import page first.";
  for (const b of buttons) b.disabled = clips.length === 0;
}

function makeFilm(shape: FilmShape, minSeconds = 0): Film {
  const filter = { id: filterSel.value, strength: Number(strength.value) };
  const shots: ClipShot[] = [];
  let total = 0;
  do {
    for (const c of clips) {
      const limit = Number(lengthSel.value);
      const length = limit && !minSeconds ? Math.min(limit, c.durationSec) : c.durationSec;
      shots.push({ clipId: c.id, inSec: 0, outSec: length });
      total += length;
      if (minSeconds && total >= minSeconds) break;
    }
  } while (total < minSeconds);
  if (minSeconds) {
    // Trim the last shot so the film is exactly minSeconds long.
    const last = shots.at(-1);
    if (last) last.outSec -= total - minSeconds;
  }
  if (oneClip.checked) {
    const first = shots[0];
    if (first) first.filter = filter;
    return { version: 1, shape, shots };
  }
  return { version: 1, shape, shots, filter };
}

function heapNow(): number | null {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? m.usedJSHeapSize : null;
}

async function runOne(shape: FilmShape, minSeconds = 0): Promise<Result> {
  const film = makeFilm(shape, minSeconds);
  const byId = new Map(clips.map((c) => [c.id, c]));
  const name = `film-${shape.replace(":", "x")}${minSeconds ? `-${minSeconds}s` : ""}-${Date.now()}.mp4`;
  let peak = heapNow();
  const timer = setInterval(() => {
    const h = heapNow();
    if (h !== null && (peak === null || h > peak)) peak = h;
  }, 250);
  progress.hidden = false;
  try {
    current = exportFilm(
      film,
      clips.map((c) => ({ id: c.id, storedName: c.storedName, width: c.width, height: c.height })),
      (id) => readStoredClip(byId.get(id)?.storedName ?? ""),
      name,
      (fraction, stage) => {
        progress.value = fraction;
        statusEl.textContent = `${stage} (${shape}): ${Math.round(fraction * 100)}%`;
      },
    );
    const report = await current.done;
    const file = await exportedFile(name);
    const clipSizes = Object.fromEntries(clips.map((c) => [c.id, { width: c.width, height: c.height }]));
    const result: Result = { ...report, shape, peakHeap: peak, url: URL.createObjectURL(file), fileSize: file.size, film, clipSizes };
    results.push(result);
    addRow(result);
    return result;
  } finally {
    clearInterval(timer);
    current = null;
    progress.hidden = true;
  }
}

function addRow(r: Result) {
  const row = ($("results").querySelector("tbody") as HTMLTableSectionElement).insertRow();
  row.dataset.shape = r.shape;
  const cells = [
    r.shape, `${r.width}×${r.height}`, r.videoCodec, r.audioCodec ?? "none",
    `${formatSeconds(r.durationSec)} (${r.frameCount} frames)`, `${r.seconds.toFixed(1)} s`,
    r.peakHeap === null ? "unknown" : formatBytes(r.peakHeap), r.fallbackNote ?? "",
  ];
  for (const text of cells) row.insertCell().textContent = text;
  const link = document.createElement("a");
  link.href = r.url;
  link.download = r.outputName;
  link.textContent = `Save (${formatBytes(r.fileSize)})`;
  const play = document.createElement("button");
  play.type = "button";
  play.textContent = "Play";
  play.addEventListener("click", () => {
    const player = $<HTMLVideoElement>("player");
    player.src = r.url;
    player.hidden = false;
    void player.play();
  });
  const td = row.insertCell();
  td.append(link, " ", play);
}

async function guard(fn: () => Promise<unknown>) {
  for (const b of buttons) b.disabled = true;
  cancelBtn.hidden = false;
  document.body.dataset.phase = "exporting";
  document.getElementById("error-detail")?.remove();
  try {
    await fn();
    statusEl.textContent = "Done.";
    document.body.dataset.phase = "done";
  } catch (e) {
    statusEl.textContent =
      e instanceof DOMException && e.name === "AbortError" ? "Stopped." : e instanceof NoRoomError ? e.message : `Something went wrong: ${e instanceof Error ? e.message : String(e)}`;
    // Lab only: the details behind a storage error, to copy into a bug report.
    if (e instanceof NoRoomError && e.detail) {
      const detail = document.createElement("pre");
      detail.id = "error-detail";
      detail.textContent = `Details: ${e.detail}
Clips: ${clips.map((c) => `${c.originalName} ${c.width}×${c.height} ${c.durationSec.toFixed(1)} s`).join("; ")}`;
      statusEl.after(detail);
    }
    document.body.dataset.phase = "error";
  } finally {
    for (const b of buttons) b.disabled = clips.length === 0;
    cancelBtn.hidden = true;
  }
}

$("make").addEventListener("click", () => void guard(() => runOne(shapeSel.value as FilmShape)));
$("make-all").addEventListener("click", () => void guard(async () => {
  for (const shape of FILM_SHAPES) await runOne(shape);
}));
$("make-long").addEventListener("click", () => void guard(() => runOne(shapeSel.value as FilmShape, 300)));
cancelBtn.addEventListener("click", () => current?.cancel());
window.addEventListener("beforeunload", (e) => {
  if (current) e.preventDefault();
});

// Films from earlier visits can't be saved from this page any more, so they only take up room.
void clearExports().then(loadClips).then(() => {
  document.body.dataset.ready = "true";
});
