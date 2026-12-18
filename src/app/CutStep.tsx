// Step 2: one row of clips (SPEC 4.2). Trim with two handles, split at the playhead,
// reorder by dragging (finger or mouse) or with buttons, and per clip: volume, mute and speed.
import { FPS, isClipShot, isTitle, shotSeconds, timeline, type ClipShot, type Shot, type Speed } from "../film/film.ts";
import {
  LOUDER, deleteShot, duplicateShot, moveShot, placeClip, setAllClipVolumes, setClipSettings, splitAt, trimShot, voicesLouder, type Project,
} from "../project/project.ts";
import { Thumb } from "./ClipsStep.tsx";
import type { StepProps } from "./Editor.tsx";
import { formatLength } from "./format.ts";
import { useReorder } from "./useReorder.ts";
import { Instruction } from "./ui/Say.tsx";

/** The small step for fine trimming: a finger covers the slider, so buttons help. */
const NUDGE = 0.1;

const SPEED_LABELS: { speed: Speed; label: string }[] = [
  { speed: 0.5, label: "🐢 Slow motion" },
  { speed: 1, label: "Normal" },
  { speed: 2, label: "🐇 Speed up" },
];

export function CutStep(props: StepProps) {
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
        <h2 id="row-title">Your film, in order</h2>
        <div className="section-labels" aria-hidden="true"><span>Beginning</span><span>Middle</span><span>End</span></div>
        <ol className={`film-row${reorder.held !== null ? " reordering" : ""}`} data-testid="row" ref={reorder.row}>
          {shots.map((shot, i) => (
            <li key={shot.id ?? i}>
              <button type="button"
                className={`shot${nowShot?.index === i ? " playing" : ""}${reorder.dropAt === i && reorder.held !== i ? " drop-before" : ""}${reorder.dropAt === shots.length && i === shots.length - 1 ? " drop-after" : ""}${reorder.held === i ? " lifted" : ""}`}
                aria-pressed={selected === i}
                aria-label={`Part ${i + 1}: ${describe(project, shot)}`}
                {...reorder.handlers(i)}
                onClick={() => {
                  select(i);
                  void player?.seek(startOf(i));
                }}>
                {isTitle(shot)
                  ? <span className="card-thumb">{shot.text}</span>
                  : <Thumb clipId={shot.clipId} sec={shot.inSec + 0.05} version={clipsVersion} />}
                <span>{i + 1}. {formatLength(shotSeconds(shot))}{!isTitle(shot) && shot.speed && shot.speed !== 1 ? (shot.speed < 1 ? " 🐢" : " 🐇") : ""}{!isTitle(shot) && shot.muted ? " 🔇" : ""}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="row">
          <button type="button" aria-pressed={voicesLouder(project)}
            onClick={() => edit((p) => setAllClipVolumes(p, voicesLouder(p) ? 1 : LOUDER))}>
            🔊 Make voices louder
          </button>
          <button type="button" onClick={() => {
            edit((p) => splitAt(p, time));
            if (nowShot) select(nowShot.index + 1);
          }} disabled={!canSplit}>✂ Split here</button>
          <span className="note">Splits the part under the playhead into two.</span>
        </div>
      </section>
      <NotUsed {...props} />
      {selected !== null && shots[selected] ? <ShotPanel {...props} index={selected} shot={shots[selected]} startSec={startOf(selected)} /> : (
        <Instruction><p className="note">Pick a part of your film to change it.</p></Instruction>
      )}
    </>
  );
}

/** Clips that aren't in the film at the moment (SPEC 5.2: the "Not used" tray), with the AI's reason if it left them out. */
function NotUsed({ project, edit, clipsVersion }: StepProps) {
  const used = new Set(project.film.shots.flatMap((s) => (isClipShot(s) ? [s.clipId] : [])));
  const unused = project.bin.filter((c) => !used.has(c.clipId));
  if (!unused.length) return null;
  return (
    <section className="panel" aria-labelledby="not-used-title">
      <h2 id="not-used-title">Not used</h2>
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

function ShotPanel(props: StepProps & { index: number; shot: Shot; startSec: number }) {
  const { project, edit, select, player, index, shot, startSec } = props;
  const last = project.film.shots.length - 1;
  return (
    <section className="panel" aria-labelledby="part-title">
      <h2 id="part-title">Part {index + 1}: {describe(project, shot)}</h2>
      {shot.id && project.ai?.parts[shot.id] ? <Instruction auto={false}><p className="note">AI helper: {project.ai.parts[shot.id]?.reason}</p></Instruction> : null}
      {isClipShot(shot) ? <ClipControls {...props} shot={shot} /> : <p>These are words on their own. Change them in the 🔤 Words tab.</p>}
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
        <button type="button" className="danger" onClick={() => {
          edit((p) => deleteShot(p, index));
          void player?.seek(startSec);
        }}>Delete this part</button>
      </div>
    </section>
  );
}

function ClipControls({ project, edit, player, index, shot, startSec }: StepProps & { index: number; shot: ClipShot; startSec: number }) {
  const length = project.bin.find((c) => c.clipId === shot.clipId)?.durationSec ?? shot.outSec;
  const filter = shot.filter ?? project.film.filter;
  const key = shot.id ?? String(index);
  const trim = (handle: "start" | "finish", sec: number) => {
    edit((p) => trimShot(p, index, handle, sec), `trim-${handle}-${key}`);
    void player?.showClipFrame(shot.clipId, handle === "start" ? sec : Math.max(0, sec - 1 / FPS), filter);
  };
  return (
    <>
      <div className="trim">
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
      </div>
      <div className="field">
        <span id="speed-label" className="label">Speed</span>
        <div className="choices" role="group" aria-labelledby="speed-label">
          {SPEED_LABELS.map((s) => (
            <button key={s.speed} type="button" aria-pressed={(shot.speed ?? 1) === s.speed} onClick={() => edit((p) => setClipSettings(p, index, { speed: s.speed }))}>{s.label}</button>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor="volume">Sound: {shot.muted ? "off" : `${Math.round((shot.volume ?? 1) * 100)}%`}</label>
        <div className="row">
          <input id="volume" type="range" min={0} max={2} step={0.05} value={shot.volume ?? 1} disabled={shot.muted}
            onChange={(e) => edit((p) => setClipSettings(p, index, { volume: Number(e.target.value) }), `volume-${key}`)} />
          <button type="button" aria-pressed={!!shot.muted} onClick={() => edit((p) => setClipSettings(p, index, { muted: !shot.muted }))}>
            {shot.muted ? "🔇 Sound off" : "🔈 Turn sound off"}
          </button>
        </div>
      </div>
    </>
  );
}
