// Phase 0 speech-to-text test page.
import { library, type ClipRecord } from "../src/import/library.ts";
import { readStoredClip } from "../src/import/clipstore.ts";
import { formatBytes } from "../src/import/messages.ts";
import { comparePaths } from "../src/import/scan.ts";
import { downloadBytes, SPEECH_MODELS, modelById, type SpeechDevice } from "../src/speech/models.ts";
import { hasWebGpu, SpeechWorker, type Loaded } from "../src/speech/speech.ts";
import type { TranscriptLine } from "../src/speech/transcript.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const modelSel = $<HTMLSelectElement>("model");
const deviceSel = $<HTMLSelectElement>("device");
const clipSel = $<HTMLSelectElement>("clip");
const player = $<HTMLVideoElement>("player");
const progress = $<HTMLProgressElement>("progress");

type Result = { clip: string; modelId: string; device: SpeechDevice; downloadBytes: number; threads: number; loadSec: number; durationSec: number; soundSec: number; listenSec: number; lines: TranscriptLine[] };
const lab = { loaded: null as Loaded | null, results: [] as Result[] };
(window as unknown as { labSpeech: typeof lab }).labSpeech = lab;

let speech: SpeechWorker | null = null;
let clips: ClipRecord[] = [];
let playerUrl: string | null = null;

function fillModels() {
  const device = deviceSel.value as SpeechDevice;
  const keep = modelSel.value || "tiny";
  modelSel.replaceChildren(...SPEECH_MODELS.map((m) => new Option(`${m.label} (${m.id}, ${formatBytes(downloadBytes(m, device))})`, m.id, false, m.id === keep)));
}

const seconds = (s: number) => `${s.toFixed(1)} s`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

async function showClip() {
  const clip = clips[clipSel.selectedIndex];
  if (playerUrl) URL.revokeObjectURL(playerUrl);
  playerUrl = null;
  $("lines").replaceChildren();
  if (!clip) return;
  playerUrl = URL.createObjectURL(await readStoredClip(clip.storedName));
  player.src = playerUrl;
}

function showLines(lines: TranscriptLine[]) {
  $("lines").replaceChildren(
    ...lines.map((line) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "line";
      button.textContent = `${clock(line.startSec)}  ${line.text}`; // text, never HTML
      button.addEventListener("click", () => {
        player.currentTime = line.startSec;
        void player.play();
      });
      item.append(button);
      return item;
    }),
  );
  if (!lines.length) $("lines").textContent = "No speech heard in this clip.";
}

function addResult(r: Result) {
  const row = document.createElement("tr");
  const cells = [r.clip, r.modelId, r.device === "webgpu" ? "Graphics card" : "Processor", formatBytes(r.downloadBytes), String(r.threads), seconds(r.loadSec), seconds(r.durationSec), seconds(r.soundSec), seconds(r.listenSec), r.listenSec ? `${(r.durationSec / r.listenSec).toFixed(1)}× real time` : "-", String(r.lines.length)];
  for (const c of cells) {
    const td = document.createElement("td");
    td.textContent = c;
    row.append(td);
  }
  $("results").append(row);
}

$("get").addEventListener("click", async () => {
  const model = modelById(modelSel.value);
  if (!model) return;
  const device = deviceSel.value as SpeechDevice;
  speech?.close();
  speech = new SpeechWorker();
  lab.loaded = null;
  $<HTMLButtonElement>("listen").disabled = true;
  $<HTMLButtonElement>("get").disabled = true;
  document.body.dataset.phase = "loading";
  progress.hidden = false;
  progress.value = 0;
  $("load-status").textContent = `Getting ${formatBytes(downloadBytes(model, device))}. This happens once.`;
  try {
    lab.loaded = await speech.load(model.id, device, (loaded, total) => {
      progress.value = total ? Math.min(1, loaded / total) : 0;
    });
    progress.value = 1;
    $("load-status").textContent = `Ready. Took ${seconds(lab.loaded.seconds)}.`;
    $<HTMLButtonElement>("listen").disabled = clips.length === 0;
    document.body.dataset.phase = "loaded";
  } catch (err) {
    $("load-status").textContent = `That didn't work: ${err instanceof Error ? err.message : String(err)}`;
    document.body.dataset.phase = "error";
  } finally {
    $<HTMLButtonElement>("get").disabled = false;
  }
});

$("listen").addEventListener("click", async () => {
  const clip = clips[clipSel.selectedIndex];
  if (!clip || !speech || !lab.loaded) return;
  $<HTMLButtonElement>("listen").disabled = true;
  document.body.dataset.phase = "listening";
  try {
    const heard = await speech.transcribe(clip.storedName, (stage) => {
      $("listen-status").textContent = stage === "sound" ? "Getting the sound…" : "Listening…";
    });
    showLines(heard.lines);
    const r: Result = { clip: clip.originalName, modelId: lab.loaded.modelId, device: lab.loaded.device, downloadBytes: lab.loaded.downloadBytes, threads: lab.loaded.threads, loadSec: lab.loaded.seconds, durationSec: heard.durationSec, soundSec: heard.soundSeconds, listenSec: heard.listenSeconds, lines: heard.lines };
    lab.results.push(r);
    addResult(r);
    $("listen-status").textContent = `Done in ${seconds(heard.soundSeconds + heard.listenSeconds)}.`;
    document.body.dataset.phase = "done";
  } catch (err) {
    $("listen-status").textContent = `That didn't work: ${err instanceof Error ? err.message : String(err)}`;
    document.body.dataset.phase = "error";
  } finally {
    $<HTMLButtonElement>("listen").disabled = false;
  }
});

deviceSel.addEventListener("change", fillModels);
clipSel.addEventListener("change", () => void showClip());

async function start() {
  if (!import.meta.env.DEV) {
    // The lab site has no model host yet (assets.directedby.kids needs R2), so say so plainly.
    $<HTMLButtonElement>("get").disabled = true;
    $("load-status").textContent = "The speech models aren't online yet, so this page only works on the dev server for now.";
  }
  if (!(await hasWebGpu())) {
    const gpu = deviceSel.querySelector<HTMLOptionElement>('option[value="webgpu"]');
    if (gpu) {
      gpu.disabled = true;
      gpu.textContent = "The graphics card (not available here)";
    }
  }
  fillModels();
  clips = (await library.all()).sort((a, b) => comparePaths(a.originalPath, b.originalPath));
  clipSel.replaceChildren(...clips.map((c) => new Option(`${c.originalName} (${seconds(c.durationSec)})`, c.id)));
  if (!clips.length) $("listen-status").textContent = "No clips yet. Copy some on the import page first.";
  await showClip();
  document.body.dataset.ready = "1";
}
void start();
