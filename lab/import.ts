// Phase 0 import test page. Plain DOM on purpose: this is a test bench, not the app.
import { removeAllClips, removePartials, readStoredClip } from "../src/import/clipstore.ts";
import { Importer, type Candidate, type ImportState, type Origin } from "../src/import/importer.ts";
import { Inspector } from "../src/import/inspector.ts";
import { library } from "../src/import/library.ts";
import {
  cameraGoneText, finishedFilesText, finishedText, formatBytes, formatSeconds, interruptedText,
  noRoomText, nothingFoundText, refusedFolderText,
} from "../src/import/messages.ts";
import { shapeOf } from "../src/import/probe.ts";
import { mergeScans, scanDirectory, scanFiles, type ScanResult } from "../src/import/scan.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const statusEl = $("status");
const copyBtn = $<HTMLButtonElement>("copy");
const cancelBtn = $<HTMLButtonElement>("cancel");
const carryOnBtn = $<HTMLButtonElement>("carry-on");
const againBtn = $<HTMLButtonElement>("camera-again");
const progress = $<HTMLProgressElement>("progress");
const tbody = document.querySelector("#clips tbody") as HTMLTableSectionElement;

const inspector = new Inspector();
const importer = new Importer((file) => inspector.inspect(file), render);
let savedCamera: FileSystemDirectoryHandle | undefined;

function say(text: string) {
  statusEl.textContent = text;
}

function cell(row: HTMLTableRowElement, text: string) {
  const td = row.insertCell();
  td.textContent = text; // always text, never HTML: file names are untrusted
  return td;
}

function renderRow(c: Candidate): HTMLTableRowElement {
  const row = document.createElement("tr");
  row.dataset.path = c.path;
  row.dataset.status = c.status;
  if (c.copy) row.dataset.copy = c.copy;
  const tick = document.createElement("input");
  tick.type = "checkbox";
  tick.checked = c.ticked;
  tick.disabled = c.status === "problem" || c.status === "checking" || importer.state.phase === "copying";
  tick.setAttribute("aria-label", `Copy ${c.path}`);
  tick.addEventListener("change", () => importer.setTicked(c.path, tick.checked));
  row.insertCell().append(tick);
  cell(row, c.path);
  const p = c.inspection?.probe;
  cell(row, p?.ok ? formatSeconds(p.durationSec) : "");
  cell(row, p?.ok ? `${shapeOf(p.width, p.height)} (${p.width}×${p.height})` : "");
  cell(row, p?.ok ? String(p.fps) : "");
  cell(row, c.recordedAt ? c.recordedAt.toLocaleString() : c.inspection ? "no date" : "");
  cell(row, c.inspection ? formatBytes(c.inspection.size) : "");
  cell(row, c.status === "checking" ? "Checking…" : (c.message ?? ""));
  const copied = c.copy === "copying" && c.inspection ? `${Math.round(((c.copiedBytes ?? 0) / c.inspection.size) * 100)}%` : (c.copy ?? "");
  cell(row, copied);
  return row;
}

function render(state: ImportState) {
  tbody.replaceChildren(...state.candidates.map(renderRow));
  $("ignored-count").textContent = String(state.ignored.length);
  $("ignored").replaceChildren(...state.ignored.map((i) => {
    const li = document.createElement("li");
    li.dataset.path = i.path;
    li.textContent = `${i.path}: ${i.reason}`;
    return li;
  }));
  $("ordering").textContent = state.ordering ? `Sorted by ${state.ordering.by} (${state.ordering.reason}).` : "";

  const ticked = importer.selected();
  const { available, needed } = state.room;
  $("room").textContent = state.phase === "choosing"
    ? `${ticked.length} ticked, ${formatBytes(needed)}. ${available === null ? "Free space unknown." : `${formatBytes(available)} free.`}`
    : "";
  copyBtn.textContent = `Copy ${ticked.length} ${ticked.length === 1 ? "clip" : "clips"}`;
  copyBtn.disabled = state.phase !== "choosing" || ticked.length === 0 || !importer.hasRoom();
  cancelBtn.hidden = state.phase !== "copying";
  carryOnBtn.hidden = state.phase !== "interrupted";
  document.body.dataset.phase = state.phase;

  const total = ticked.length + state.copiedCount;
  progress.hidden = state.phase !== "copying";
  if (state.phase === "copying" && state.current) {
    const size = state.current.inspection?.size ?? 1;
    progress.max = total;
    progress.value = state.copiedCount + (state.current.copiedBytes ?? 0) / size;
    say(`Copying clip ${state.copiedCount + 1} of ${total}: ${state.current.name}`);
  } else if (state.phase === "checking") {
    const done = state.candidates.filter((c) => c.status !== "checking").length;
    say(`Looking at clip ${done} of ${state.candidates.length}…`);
  } else if (state.phase === "choosing") {
    if (!state.candidates.length) say(nothingFoundText);
    else if (!importer.hasRoom()) say(noRoomText);
    else say(ticked.length ? "Untick any clips you don't want, then press Copy." : "Nothing new to copy.");
  } else if (state.phase === "finished") {
    say(state.origin?.kind === "camera" ? finishedText : finishedFilesText);
    void showLibrary();
  } else if (state.phase === "interrupted") {
    say(interruptedText(state.copiedCount));
    void showLibrary();
  } else if (state.phase === "cancelled") {
    say(`Stopped. ${state.copiedCount} copied.`);
  }
  (window as unknown as { labState: ImportState }).labState = state;
}

async function start(scan: ScanResult, origin: Origin, keep?: Set<string>) {
  if (!scan.videos.length && !scan.unsupported.length) {
    importer.state = { ...Importer.emptyState(), ignored: scan.ignored, phase: "choosing" };
    render(importer.state);
    return;
  }
  await importer.load(scan, origin, keep);
}

async function fromCamera(handle: FileSystemDirectoryHandle, keep?: Set<string>) {
  try {
    await start(await scanDirectory(handle), { kind: "camera", handle }, keep);
  } catch (e) {
    if (e instanceof DOMException && (e.name === "NotFoundError" || e.name === "NotReadableError")) {
      say(cameraGoneText);
      return false;
    }
    throw e;
  }
  return true;
}

async function permitted(handle: FileSystemDirectoryHandle): Promise<boolean> {
  if ((await handle.queryPermission?.({ mode: "read" })) === "granted") return true;
  return (await handle.requestPermission?.({ mode: "read" })) === "granted";
}

$("camera").addEventListener("click", async () => {
  if (!window.showDirectoryPicker) {
    say("This browser can't open a camera folder. Use From this laptop.");
    return;
  }
  let handle: FileSystemDirectoryHandle;
  try {
    // Read only: we never write to, rename or delete anything on the camera.
    handle = await window.showDirectoryPicker({ id: "camera", mode: "read" });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return;
    say(refusedFolderText);
    return;
  }
  savedCamera = handle;
  await library.setCamera(handle);
  againBtn.hidden = false;
  await fromCamera(handle);
});

againBtn.addEventListener("click", async () => {
  if (!savedCamera) return;
  // The permission request must come straight from this click.
  if (!(await permitted(savedCamera))) {
    say("The browser needs your OK to look at the camera. Press the button again, or choose From my camera.");
    return;
  }
  await fromCamera(savedCamera);
});

carryOnBtn.addEventListener("click", async () => {
  const origin = importer.state.origin;
  const keep = importer.pending();
  if (origin?.kind !== "camera") {
    say("Choose the clips again, and we'll skip the ones already copied.");
    return;
  }
  if (!(await permitted(origin.handle))) return;
  if (await fromCamera(origin.handle, keep)) await importer.copy();
});

copyBtn.addEventListener("click", () => void importer.copy());
cancelBtn.addEventListener("click", () => importer.cancel());

for (const id of ["files", "folder"]) {
  const input = $<HTMLInputElement>(id);
  input.addEventListener("change", async () => {
    if (input.files?.length) await start(scanFiles(input.files), { kind: "files" });
    input.value = "";
  });
}

// Drag and drop: files or whole folders, anywhere on the page.
document.addEventListener("dragover", (e) => {
  e.preventDefault();
  document.body.classList.add("dragging");
});
document.addEventListener("dragleave", () => document.body.classList.remove("dragging"));
document.addEventListener("drop", async (e) => {
  e.preventDefault();
  document.body.classList.remove("dragging");
  const items = [...(e.dataTransfer?.items ?? [])].filter((i) => i.kind === "file");
  // Ask for every handle before the first await, while the drop data is still readable.
  const handles = items.map((i) => i.getAsFileSystemHandle?.() ?? Promise.resolve(null));
  const files = items.map((i) => i.getAsFile());
  const resolved = await Promise.all(handles);
  const scans: ScanResult[] = [];
  const loose: File[] = [];
  const dirs: FileSystemDirectoryHandle[] = [];
  for (const [n, handle] of resolved.entries()) {
    if (handle instanceof FileSystemDirectoryHandle) {
      dirs.push(handle);
      scans.push(await scanDirectory(handle, handle.name + "/"));
    } else if (handle instanceof FileSystemFileHandle) {
      loose.push(await handle.getFile());
    } else {
      const f = files[n];
      if (f) loose.push(f);
    }
  }
  scans.push(scanFiles(loose));
  const [onlyDir] = dirs;
  const origin: Origin = dirs.length === 1 && loose.length === 0 && onlyDir ? { kind: "camera", handle: onlyDir } : { kind: "files" };
  await start(mergeScans(scans), origin);
});

window.addEventListener("beforeunload", (e) => {
  if (importer.state.phase === "copying") e.preventDefault();
});

// Copied clips
async function showLibrary() {
  const clips = await library.all();
  $("library").replaceChildren(...clips.map((c) => {
    const li = document.createElement("li");
    li.dataset.fingerprint = c.fingerprint;
    const play = document.createElement("button");
    play.type = "button";
    play.textContent = "Play";
    play.addEventListener("click", async () => {
      const player = $<HTMLVideoElement>("player");
      URL.revokeObjectURL(player.src);
      player.src = URL.createObjectURL(await readStoredClip(c.storedName));
      player.hidden = false;
      await player.play();
    });
    li.append(play, ` ${c.originalPath}: ${formatSeconds(c.durationSec)}, ${c.width}×${c.height}, ${c.fps} fps, ${formatBytes(c.size)}${c.recordedAt ? "" : ", no date"}`);
    return li;
  }));
}
$("refresh-library").addEventListener("click", () => void showLibrary());
$("clear-library").addEventListener("click", async () => {
  await library.clear();
  await removeAllClips();
  await showLibrary();
  say("Deleted all copied clips.");
});

void (async () => {
  await removePartials();
  savedCamera = await library.getCamera();
  againBtn.hidden = !savedCamera;
  await showLibrary();
  document.body.dataset.ready = "true";
})();
