// Change it: the film as one strip of parts (SPEC 4.2, backlog B18), with the AI helper's reason
// under each part it chose and ✏ on parts the directors changed. Reorder by dragging (finger or
// mouse). Tap a part, and its tools open, one at a time: shorter or longer (two handles), speed,
// sound, its own look, and move or copy. Split cuts the part under the playhead in two.
import { useEffect, useRef } from "react";
import { FPS, isClipShot, isTitle, shotSeconds, timeline, type ClipShot, type Shot, type Speed } from "../film/film.ts";
import {
  backToAi, changedSinceAi, deleteShot, differsFromAi, duplicateShot, moveShot, placeClip, setClipSettings, splitAt, trimShot, type Project,
} from "../project/project.ts";
import { Thumb } from "./ClipsStep.tsx";
import type { StepProps } from "./Editor.tsx";
import { formatLength } from "./format.ts";
import { PartLook, PartWords } from "./MagicStep.tsx";
import { useReorder } from "./useReorder.ts";
import { Instruction } from "./ui/Say.tsx";
import { Tabs } from "./ui/Tabs.tsx";

/** A part's tools, one open at a time (backlog B18). */
export type Tool = "trim" | "speed" | "sound" | "words" | "look" | "move";
const CLIP_TOOLS: { id: Tool; label: string }[] = [
  { id: "trim", label: "✂ Shorter or longer" },
  { id: "speed", label: "🐢 Speed" },
  { id: "sound", label: "🔈 Sound" },
  { id: "words", label: "🔤 Words" },
  { id: "look", label: "🎨 Its look" },
  { id: "move", label: "↔ Move or copy" },
];
/** Words on their own: change the words, or move them. */
const CARD_TOOLS = CLIP_TOOLS.filter((t) => t.id === "words" || t.id === "move");
const SECTION = { beginning: "Beginning", middle: "Middle", end: "End" } as const;

/** The small step for fine trimming: a finger covers the slider, so buttons help. */
const NUDGE = 0.1;

const SPEED_LABELS: { speed: Speed; label: string }[] = [
  { speed: 0.5, label: "🐢 Slow motion" },
  { speed: 1, label: "Normal" },
  { speed: 2, label: "🐇 Speed up" },
];

export function CutStep(props: StepProps & { tool: Tool; setTool: (t: Tool) => void }) {
  const { project, edit, selected, select, player, time, clipsVersion } = props;
  const plan = timeline(project.film);
  const reorder = useReorder(project.film.shots.length, (from, to) => {
    edit((p) => moveShot(p, from, to));
    select(to);
  });
  const shots = project.film.shots;
  const nowShot = plan.shots.find((s) => time * FPS >= s.startFrame && time * FPS < s.endFrame);
  const canSplit = !!nowShot && nowShot.index >= 0 && splitAt(project, time) !== project;
  const startOf = (i: number) => (plan.shots.find((s) => s.index === i)?.startFrame ?? 0) / FPS;
  const changed = changedSinceAi(project);
  // The AI's section for each part: parts without one (titles, the directors' own) join the one before.
  const sections: (keyof typeof SECTION)[] = [];
  shots.forEach((shot, i) => sections.push((shot.id && project.ai?.parts[shot.id]?.section) || sections[i - 1] || "beginning"));

  if (!shots.length) {
    return (
      <section className="panel">
        <h2>Your film, in order</h2>
        <p>Your film has no clips yet.</p>
        <button type="button" className="main" onClick={() => props.goTo("clips")}>Get some clips</button>
      </section>
    );
  }


  return (
    <>
      <section className="panel" aria-labelledby="row-title">
        <Instruction>
          <h2 id="row-title">Your film</h2>
          {project.ai ? <p className="status" data-testid="ai-summary">{project.ai.storySummary}</p> : null}
          {project.ai ? <p className="note">That was the AI helper's idea. It's your film: change anything you like.</p> : null}
          <p className="tap-hint">👆 {selected === null ? "Tap a part to change it, or drag it to move it." : "Tap another part, or press ✕ Done."}</p>
        </Instruction>
        <ol className={`film-row${reorder.held !== null ? " reordering" : ""}`} data-testid="row" ref={reorder.row}>
          {shots.map((shot, i) => {
            const reason = shot.id ? project.ai?.parts[shot.id]?.reason : undefined;
            const mine = !!shot.id && changed.has(shot.id);
            const sectionStarts = !!project.ai && sections[i] !== sections[i - 1];
            return (
              <li key={shot.id ?? i} className={sectionStarts ? "section-start" : undefined}>
                {sectionStarts ? <span className="row-section">{SECTION[sections[i] ?? "beginning"]}</span> : null}
                <button type="button"
                  className={`shot${nowShot?.index === i ? " playing" : ""}${reorder.dropAt === i && reorder.held !== i ? " drop-before" : ""}${reorder.dropAt === shots.length && i === shots.length - 1 ? " drop-after" : ""}${reorder.held === i ? " lifted" : ""}`}
                  aria-pressed={selected === i}
                  aria-label={`Part ${i + 1}: ${describe(project, shot)}${mine ? ", changed by you" : ""}`}
                  {...reorder.handlers(i)}
                  onClick={() => {
                    select(i);
                    void player?.seek(startOf(i));
                  }}>
                  {isTitle(shot)
                    ? <span className="card-thumb">{shot.text}</span>
                    : <Thumb clipId={shot.clipId} sec={shot.inSec + 0.05} version={clipsVersion} />}
                  <span>{i + 1}. {formatLength(shotSeconds(shot))}{!isTitle(shot) && shot.speed && shot.speed !== 1 ? (shot.speed < 1 ? " 🐢" : " 🐇") : ""}{!isTitle(shot) && shot.muted ? " 🔇" : ""}{mine ? " ✏" : ""}</span>
                  {reason ? <span className="bubble">{reason}</span> : null}
                </button>
              </li>
            );
          })}
        </ol>
        <div className="row">
          <button type="button" onClick={() => {
            edit((p) => splitAt(p, time));
            if (nowShot) select(nowShot.index + 1);
          }} disabled={!canSplit}>✂ Split here</button>
          <span className="note">Cuts the part under the playhead in two.</span>
        </div>
        {project.ai && differsFromAi(project) ? (
          <div className="row">
            <button type="button" onClick={() => {
              edit((p) => backToAi(p));
              select(null);
            }}>↺ Go back to the AI's version</button>
            <span className="note">✏ shows what you changed. Undo brings your changes back.</span>
          </div>
        ) : null}
      </section>
      {selected !== null && shots[selected] ? <ShotPanel {...props} index={selected} shot={shots[selected]} startSec={startOf(selected)} /> : null}
    </>
  );
}

/** On a narrow screen the preview is under everything else: bring it into view to watch a part. */
function showPreview() {
  const screen = document.querySelector<HTMLElement>("[data-testid=screen]");
  if (!screen) return;
  const { top, bottom } = screen.getBoundingClientRect();
  if (top < 0 || bottom > innerHeight) screen.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

/** Clips that aren't in the film at the moment (SPEC 5.2: the "Not used" tray), with the AI's reason if it left them out. */
export function NotUsed({ project, edit, clipsVersion }: StepProps) {
  const used = new Set(project.film.shots.flatMap((s) => (isClipShot(s) ? [s.clipId] : [])));
  const unused = project.bin.filter((c) => !used.has(c.clipId));
  if (!unused.length) return null;
  return (
    <section className="panel not-used" aria-labelledby="not-used-title">
      <h2 id="not-used-title">Not in your film</h2>
      <p className="note">Clips you copied that aren't in the film. Press ＋ Put it in to add one at the end.</p>
      <ul className="cards" data-testid="not-used">
        {unused.map((c) => (
          <li key={c.clipId} className="clip-card">
            <Thumb clipId={c.clipId} sec={Math.min(0.5, c.durationSec / 2)} version={clipsVersion} />
            <span className="name">{c.name}</span>
            {project.ai?.unused.find((u) => u.clipId === c.clipId) ? <span className="note">AI helper: {project.ai.unused.find((u) => u.clipId === c.clipId)?.reason}</span> : null}
            <button type="button" onClick={() => edit((p) => placeClip(p, c.clipId))}>＋ Put it in</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function describe(p: Project, shot: Shot): string {
  if (isTitle(shot)) return `words: ${shot.text}`;
  return p.bin.find((c) => c.clipId === shot.clipId)?.name ?? "clip";
}

function ShotPanel(props: StepProps & { index: number; shot: Shot; startSec: number; tool: Tool; setTool: (t: Tool) => void }) {
  const { project, edit, select, player, index, shot, startSec, tool, setTool } = props;
  const last = project.film.shots.length - 1;
  const tools = isClipShot(shot) ? CLIP_TOOLS : CARD_TOOLS;
  const open = tools.some((t) => t.id === tool) ? tool : tools[0]!.id;
  // Show the part's tools as soon as it's tapped, so it's clear something opened. Only the top of
  // the panel, so the film strip stays on screen on a short screen like an iPad's.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Instant, so the strip never slides under a finger that is about to drag.
    top.current?.scrollIntoView({ block: "nearest" });
  }, [index]);
  return (
    <section className="panel part-panel" aria-labelledby="part-title">
      <div className="part-top" ref={top}>
        <div className="part-head">
          <h2 id="part-title">Part {index + 1}: {describe(project, shot)}</h2>
          <div className="row">
            <button type="button" onClick={() => {
              showPreview();
              void player?.play(startSec, startSec + shotSeconds(shot));
            }}>▶ Play this part</button>
            <button type="button" className="quiet" onClick={() => select(null)}>✕ Done</button>
          </div>
        </div>
        {shot.id && project.ai?.parts[shot.id] ? <Instruction auto={false}><p className="note">AI helper: {project.ai.parts[shot.id]?.reason}</p></Instruction> : null}
        <Tabs label="Change this part" items={tools} current={open} onChange={setTool} />
      </div>
      <div className="part-tool" role="tabpanel" aria-labelledby={`tab-${open}`}>
        {open === "move" ? (
          <div className="row">
            <button type="button" onClick={() => {
              edit((p) => moveShot(p, index, index - 1));
              select(index - 1);
            }} disabled={index === 0}>◀ Move earlier</button>
            <button type="button" onClick={() => {
              edit((p) => moveShot(p, index, index + 1));
              select(index + 1);
            }} disabled={index === last}>Move later ▶</button>
            <button type="button" onClick={() => edit((p) => duplicateShot(p, index))}>Copy this part</button>
          </div>
        ) : open === "words" ? <PartWords {...props} />
          : open === "look" ? <PartLook {...props} /> : isClipShot(shot) ? <ClipControls {...props} shot={shot} tool={open} /> : null}
      </div>
      <div className="row part-delete">
        <button type="button" className="danger" onClick={() => {
          edit((p) => deleteShot(p, index));
          void player?.seek(startSec);
        }}>🗑 Delete this part</button>
      </div>
    </section>
  );
}

function ClipControls({ project, edit, player, index, shot, startSec, tool }: StepProps & { index: number; shot: ClipShot; startSec: number; tool: Tool }) {
  const length = project.bin.find((c) => c.clipId === shot.clipId)?.durationSec ?? shot.outSec;
  const filter = shot.filter ?? project.film.filter;
  const key = shot.id ?? String(index);
  const trim = (handle: "start" | "finish", sec: number) => {
    edit((p) => trimShot(p, index, handle, sec), `trim-${handle}-${key}`);
    void player?.showClipFrame(shot.clipId, handle === "start" ? sec : Math.max(0, sec - 1 / FPS), filter);
  };
  return (
    <>
      {tool === "trim" ? <div className="trim">
        <label htmlFor="trim-start">Start: {formatLength(shot.inSec)}</label>
        <div className="nudge-row">
          <button type="button" aria-label="Start a tenth of a second earlier" onClick={() => trim("start", Math.max(0, shot.inSec - NUDGE))}>−0.1 s</button>
          <input id="trim-start" type="range" min={0} max={length} step={1 / FPS} value={shot.inSec}
            onChange={(e) => trim("start", Number(e.target.value))} onPointerUp={() => void player?.seek(startSec)} />
          <button type="button" aria-label="Start a tenth of a second later" onClick={() => trim("start", Math.min(shot.outSec, shot.inSec + NUDGE))}>+0.1 s</button>
        </div>
        <label htmlFor="trim-finish">Finish: {formatLength(shot.outSec)}</label>
        <div className="nudge-row">
          <button type="button" aria-label="Finish a tenth of a second earlier" onClick={() => trim("finish", Math.max(shot.inSec, shot.outSec - NUDGE))}>−0.1 s</button>
          <input id="trim-finish" type="range" min={0} max={length} step={1 / FPS} value={shot.outSec}
            onChange={(e) => trim("finish", Number(e.target.value))} onPointerUp={() => void player?.seek(startSec)} />
          <button type="button" aria-label="Finish a tenth of a second later" onClick={() => trim("finish", Math.min(length, shot.outSec + NUDGE))}>+0.1 s</button>
        </div>
        <p className="note">This part plays for {formatLength(shotSeconds(shot))}.</p>
      </div> : null}
      {tool === "speed" ? <div className="field">
        <span id="speed-label" className="label">Speed</span>
        <div className="choices" role="group" aria-labelledby="speed-label">
          {SPEED_LABELS.map((s) => (
            <button key={s.speed} type="button" aria-pressed={(shot.speed ?? 1) === s.speed} onClick={() => edit((p) => setClipSettings(p, index, { speed: s.speed }))}>{s.label}</button>
          ))}
        </div>
        <p className="note">This part plays for {formatLength(shotSeconds(shot))}.</p>
      </div> : null}
      {tool === "sound" ? <div className="field">
        <label htmlFor="volume">Sound: {shot.muted ? "off" : `${Math.round((shot.volume ?? 1) * 100)}%`}</label>
        <div className="row">
          <input id="volume" type="range" min={0} max={2} step={0.05} value={shot.volume ?? 1} disabled={shot.muted}
            onChange={(e) => edit((p) => setClipSettings(p, index, { volume: Number(e.target.value) }), `volume-${key}`)} />
          <button type="button" aria-pressed={!!shot.muted} onClick={() => edit((p) => setClipSettings(p, index, { muted: !shot.muted }))}>
            {shot.muted ? "🔇 Sound off" : "🔈 Turn sound off"}
          </button>
        </div>
      </div> : null}
    </>
  );
}
