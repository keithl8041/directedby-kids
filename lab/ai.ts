// Phase 0 AI plan test page. The key lives in one variable and the password box.
import { makeCatalog, type Catalog } from "../src/ai/catalog.ts";
import { ClaudeProvider, type ClaudeOptions } from "../src/ai/claude.ts";
import { DEFAULT_MODEL, MODELS, STILLS } from "../src/ai/config.ts";
import type { EditPlan } from "../src/ai/editPlan.ts";
import type { Still } from "../src/ai/prompt.ts";
import type { PlanResult } from "../src/ai/provider.ts";
import { sharePerClip } from "../src/ai/scenes.ts";
import { StillsMaker, toBase64, type StillImage } from "../src/ai/stills.ts";
import { library, type ClipRecord } from "../src/import/library.ts";
import { comparePaths } from "../src/import/scan.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const keyInput = $<HTMLInputElement>("key");
const modelSel = $<HTMLSelectElement>("model");
for (const m of MODELS) modelSel.add(new Option(m.name, m.id, m.id === DEFAULT_MODEL, m.id === DEFAULT_MODEL));

type Run = { run: number; model: string; ok: boolean; attempts: number; inputTokens: number; outputTokens: number; costUsd: number; seconds: number; repairs: string[]; plan: EditPlan | null; message: string | null };
const runs: Run[] = [];
(window as unknown as { labRuns: Run[] }).labRuns = runs;

let clips: ClipRecord[] = [];
let catalog: Catalog | null = null;
/** Short IDs for the AI ("c1"), so it never sees storage names. */
const shortId = new Map<string, string>();
let stills: (StillImage & { url: string })[] = [];

function options(): ClaudeOptions {
  return { model: modelSel.value, effort: $<HTMLSelectElement>("effort").value as ClaudeOptions["effort"], useFallback: $<HTMLInputElement>("fallback").checked };
}

function provider(): ClaudeProvider | null {
  const key = keyInput.value.trim();
  if (!key) {
    $("key-status").textContent = "Type the API key first.";
    return null;
  }
  return new ClaudeProvider(key, options());
}

$("check").addEventListener("click", async () => {
  const p = provider();
  if (!p) return;
  $("key-status").textContent = "Checking…";
  const r = await p.validateKey();
  $("key-status").textContent = r.ok ? "The key works." : r.message;
  document.body.dataset.key = r.ok ? "ok" : r.reason;
});
$("forget").addEventListener("click", () => {
  keyInput.value = "";
  $("key-status").textContent = "Key forgotten.";
});

async function loadClips() {
  clips = (await library.all()).sort((a, b) => comparePaths(a.originalPath, b.originalPath));
  clips.forEach((c, i) => shortId.set(c.id, `c${i + 1}`));
  catalog = makeCatalog(clips.map((c) => ({ id: shortId.get(c.id) ?? c.id, durationSec: c.durationSec, width: c.width, height: c.height, fps: c.fps })));
  $("clips-summary").textContent = clips.length
    ? `${clips.length} clips: ${clips.map((c) => `${shortId.get(c.id)} = ${c.originalName}`).join(", ")}`
    : "No clips yet. Copy some on the import page first.";
  $<HTMLButtonElement>("make-stills").disabled = clips.length === 0;
}

function renderStills() {
  $("stills").replaceChildren(...stills.map((s, i) => {
    const fig = document.createElement("figure");
    fig.className = "still";
    const img = document.createElement("img");
    img.src = s.url;
    img.alt = `Clip ${s.clipId} at ${s.timeSec.toFixed(1)} seconds`;
    img.width = 160;
    const cap = document.createElement("figcaption");
    cap.textContent = `${s.clipId} at ${s.timeSec.toFixed(1)} s `;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      URL.revokeObjectURL(s.url);
      stills.splice(i, 1);
      renderStills();
    });
    cap.append(remove);
    fig.append(img, cap);
    return fig;
  }));
  const ready = stills.length > 0;
  $<HTMLButtonElement>("ask").disabled = !ready;
  $<HTMLButtonElement>("ask-five").disabled = !ready;
  document.body.dataset.stills = String(stills.length);
}

$("make-stills").addEventListener("click", async () => {
  document.body.dataset.stillsPhase = "making";
  const maker = new StillsMaker();
  const per = sharePerClip(clips.length, STILLS.perFilm, STILLS.perClip);
  for (const s of stills) URL.revokeObjectURL(s.url);
  stills = [];
  try {
    for (const [i, c] of clips.entries()) {
      $("ask-status").textContent = `Making stills: clip ${i + 1} of ${clips.length}`;
      const got = await maker.forClip(c.storedName, shortId.get(c.id) ?? c.id, per, STILLS.longSide, STILLS.jpegQuality);
      stills.push(...got.map((g) => ({ ...g, url: URL.createObjectURL(g.jpeg) })));
      if (stills.length >= STILLS.perFilm) break;
    }
    stills = stills.slice(0, STILLS.perFilm);
    $("ask-status").textContent = `${stills.length} stills ready.`;
  } catch (e) {
    $("ask-status").textContent = `Couldn't make stills: ${e instanceof Error ? e.message : String(e)}`;
  } finally {
    maker.close();
  }
  renderStills();
  document.body.dataset.stillsPhase = "ready";
});

function showPlan(plan: EditPlan) {
  $("summary").textContent = plan.safetyMessage || plan.storySummary;
  $("plan-shots").replaceChildren(...plan.shots.map((s) => {
    const li = document.createElement("li");
    li.textContent = `${s.section}: ${s.clipId} ${s.inSec.toFixed(1)}–${s.outSec.toFixed(1)} s${s.filterId ? `, ${s.filterId}` : ""}${s.transitionId ? `, ${s.transitionId}` : ""}. ${s.reason}`;
    return li;
  }));
  $("film-more").replaceChildren(...plan.filmMore.map((f) => {
    const li = document.createElement("li");
    li.textContent = `${f.what} Why: ${f.why} How: ${f.howTo} (before shot ${f.insertBeforeShot})`;
    return li;
  }));
  $("raw").textContent = JSON.stringify(plan, null, 2);
}

function addRow(r: Run) {
  const row = ($("runs").querySelector("tbody") as HTMLTableSectionElement).insertRow();
  const cells = [String(r.run), r.model, r.ok ? "yes" : `no: ${r.message ?? ""}`, String(r.attempts), String(r.inputTokens), String(r.outputTokens), r.costUsd.toFixed(4), r.seconds.toFixed(1), r.repairs.join("; ") || "none"];
  for (const c of cells) row.insertCell().textContent = c;
}

async function askOnce(): Promise<Run | null> {
  const p = provider();
  if (!p || !catalog) return null;
  const payload: Still[] = [];
  for (const s of stills) payload.push({ clipId: s.clipId, timeSec: s.timeSec, jpegBase64: await toBase64(s.jpeg) });
  const started = performance.now();
  const result: PlanResult = await p.plan(catalog, $<HTMLTextAreaElement>("story").value, payload);
  const run: Run = {
    run: runs.length + 1,
    model: result.usage?.model ?? options().model,
    ok: result.ok,
    attempts: result.usage?.attempts ?? 1,
    inputTokens: result.usage?.inputTokens ?? 0,
    outputTokens: result.usage?.outputTokens ?? 0,
    costUsd: result.usage?.costUsd ?? 0,
    seconds: (performance.now() - started) / 1000,
    repairs: result.usage?.repairs ?? [],
    plan: result.ok ? result.plan : null,
    message: result.ok ? null : result.message,
  };
  runs.push(run);
  addRow(run);
  if (result.ok) showPlan(result.plan);
  return run;
}

async function ask(times: number) {
  for (const b of ["ask", "ask-five"]) $<HTMLButtonElement>(b).disabled = true;
  document.body.dataset.phase = "asking";
  try {
    for (let i = 0; i < times; i++) {
      $("ask-status").textContent = `Asking Claude${times > 1 ? ` (${i + 1} of ${times})` : ""}…`;
      const r = await askOnce();
      if (!r) break;
    }
    const valid = runs.filter((r) => r.ok).length;
    const cost = runs.reduce((n, r) => n + r.costUsd, 0);
    $("ask-status").textContent = `${valid} of ${runs.length} plans valid. Total about $${cost.toFixed(3)}.`;
  } finally {
    for (const b of ["ask", "ask-five"]) $<HTMLButtonElement>(b).disabled = stills.length === 0;
    document.body.dataset.phase = "done";
  }
}
$("ask").addEventListener("click", () => void ask(1));
$("ask-five").addEventListener("click", () => void ask(5));

void loadClips().then(() => {
  document.body.dataset.ready = "true";
});
