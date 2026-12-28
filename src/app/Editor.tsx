// One film being made. Holds the project, its undo history and autosave, and the
// four steps. Steps can be visited in any order (SPEC 3).
import { useCallback, useEffect, useRef, useState } from "react";
import type { Player } from "../player/player.ts";
import { apply, canRedo, canUndo, redo, startHistory, undo, type History } from "../project/history.ts";
import { backToFilmStory, rename, storyMovedOn, takeAiFilm, type Project } from "../project/project.ts";
import { projects } from "../project/store.ts";
import { OUT_OF_ROOM, isQuotaError } from "../render/space.ts";
import { ClipsStep } from "./ClipsStep.tsx";
import type { Applied } from "../ai/apply.ts";
import { fetchEarly } from "../ai/early.ts";
import { ChangeStep } from "./ChangeStep.tsx";
import { refreshClips } from "./media.ts";
import { PremiereStep } from "./PremiereStep.tsx";
import { PlanReminder, PlanStep } from "./PlanStep.tsx";
import { Preview } from "./Preview.tsx";
import { StoryStep } from "./StoryStep.tsx";
import { Message } from "./ui/Message.tsx";

export type Step = "plan" | "clips" | "story" | "change" | "premiere";
const ALL_STEPS: { id: Step; label: string; next: string; back: string }[] = [
  // Only for a film started from an idea (SPEC 4.10).
  { id: "plan", label: "📝 Plan", next: "", back: "Back to the plan" },
  { id: "clips", label: "1. Clips", next: "Next: get your clips →", back: "Back to the clips" },
  { id: "story", label: "2. Story", next: "Next: tell your story →", back: "Back to the story" },
  { id: "change", label: "3. Change it", next: "Next: change it →", back: "Back to changing it" },
  { id: "premiere", label: "4. Premiere", next: "Next: the premiere →", back: "" },
];

const stepsFor = (p: Project) => ALL_STEPS.filter((s) => s.id !== "plan" || p.plan);

/** Whether a step has what it needs, so it gets a tick on the path (backlog B15). */
function stepDone(id: Step, p: Project): boolean {
  if (id === "plan") return !!p.plan?.parts.length;
  if (id === "clips") return p.bin.length > 0;
  if (id === "story") return p.film.shots.length > 0 || !!p.story?.trim();
  if (id === "change") return p.film.shots.length > 0;
  return false;
}

/** Changes the project. Changes with the same merge key close together are one undo step. */
export type Edit = (change: (p: Project) => Project, mergeKey?: string) => void;

export type StepProps = {
  project: Project;
  edit: Edit;
  selected: number | null;
  select: (index: number | null) => void;
  player: Player | null;
  time: number;
  playing: boolean;
  clipsVersion: number;
  /** Reloads the list of copied clips. Resolves once the new clips can be played. */
  clipsChanged: () => Promise<void>;
  goTo: (step: Step) => void;
  /** The AI's version of the film, shown in the player until the directors keep it or not. */
  pending: Applied | null;
  setPending: (a: Applied | null) => void;
  onAiSetup: () => void;
  /** A step says it's busy (the AI helper making the film), so Next waits. */
  setBusy: (busy: boolean) => void;
};

const SAVE_DELAY = 400;

/** Where a film opens: its plan or no clips yet, its story, or straight to changing it once there's a film. */
function firstStep(p: Project): Step {
  if (!p.bin.length) return p.plan ? "plan" : "clips";
  // Films made before the AI helper have no story field; they open where they left off.
  if (p.ai || p.story === undefined) return "change";
  return "story";
}

export function Editor({ filmId, onClose, onAiSetup }: { filmId: string; onClose: () => void; onAiSetup: () => void }) {
  const [history, setHistory] = useState<History<Project> | null>(null);
  const [missing, setMissing] = useState(false);
  const [step, setStep] = useState<Step>("clips");
  const [selected, setSelected] = useState<number | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [clipsVersion, setClipsVersion] = useState(0);
  // Why the last save failed: no room, or something else (logged, so it can be found).
  const [saveError, setSaveError] = useState<"room" | "other" | null>(null);
  const [pending, setPending] = useState<Applied | null>(null);
  const [busy, setBusy] = useState(false);
  // A film was made, then changed: the finished movie is out of date.
  const [remake, setRemake] = useState(false);
  const saved = useRef<Project | null>(null);

  useEffect(() => {
    let live = true;
    void Promise.all([projects.get(filmId), refreshClips()]).then(([p]) => {
      if (!live) return;
      if (!p) return setMissing(true);
      saved.current = p;
      setHistory(startHistory(p));
      setStep(firstStep(p));
      setClipsVersion((v) => v + 1);
    });
    return () => {
      live = false;
    };
  }, [filmId]);

  const present = history?.present ?? null;

  // Autosave shortly after each change, and straight away when leaving.
  const flush = useCallback(() => {
    const p = latest.current;
    if (!p || p === saved.current) return;
    saved.current = p;
    projects.save({ ...p, updatedAt: new Date().toISOString() }).then(() => setSaveError(null), (e: unknown) => {
      console.error("Saving the film failed", e);
      setSaveError(isQuotaError(e) ? "room" : "other");
    });
  }, []);
  const latest = useRef<Project | null>(null);
  latest.current = present;
  useEffect(() => {
    if (!present || present === saved.current) return;
    const t = setTimeout(flush, SAVE_DELAY);
    return () => clearTimeout(t);
  }, [present, flush]);
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  const edit: Edit = useCallback((change, mergeKey) => {
    setHistory((h) => (h ? apply(h, change(h.present), mergeKey ?? null) : h));
  }, []);
  const doUndo = useCallback(() => setHistory((h) => (h ? undo(h) : h)), []);
  const doRedo = useCallback(() => setHistory((h) => (h ? redo(h) : h)), []);

  // Keep the selection on a real shot after undo, delete and so on.
  useEffect(() => {
    if (present && selected !== null && selected >= present.film.shots.length) setSelected(present.film.shots.length ? present.film.shots.length - 1 : null);
  }, [present, selected]);

  // Once the film has a clip, get the listening tool ready in the background, if it's agreed to (backlog B21).
  const hasClip = !!present?.bin.length;
  useEffect(() => {
    if (hasClip) void fetchEarly();
  }, [hasClip]);

  // Keyboard: Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y, and Space to play. Text boxes keep their own undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) &&
        !(e.target instanceof HTMLInputElement && (e.target.type === "range" || e.target.type === "checkbox"));
      if (typing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        doRedo();
      } else if (e.key === " " && player && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (player.playing) player.pause();
        else void player.play();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doUndo, doRedo, player]);

  const onTime = useCallback((t: number, isPlaying: boolean) => {
    setTime(t);
    setPlaying(isPlaying);
  }, []);

  if (missing) {
    return (
      <main className="films">
        <Message kind="problem" live={false}>We can't find that film in this browser. It may have been deleted.</Message>
        <button type="button" onClick={onClose}>← My films</button>
      </main>
    );
  }
  if (!history || !present) return <main className="films"><p>Opening your film…</p></main>;

  const props: StepProps = {
    project: present, edit, selected, select: setSelected, player, time, playing, clipsVersion,
    clipsChanged: () => refreshClips().then(() => setClipsVersion((v) => v + 1)),
    goTo: setStep,
    pending,
    setPending,
    onAiSetup,
    setBusy,
  };
  // The player shows the AI's version on the Story step while the directors decide. On every other
  // step it shows their own film, because that's the one the tools there change.
  const shown = (step === "story" && pending?.project) || present;
  const STEPS = stepsFor(present);
  const showPlayer = step === "change" || (step === "story" && !!pending);

  return (
    <div className="editor">
      <header className="topbar">
        <button type="button" onClick={() => {
          flush();
          onClose();
        }}>← My films</button>
        <label className="sr-only" htmlFor="film-name">Film name</label>
        <input id="film-name" className="film-name" type="text" defaultValue={present.name} key={present.name} maxLength={60}
          onBlur={(e) => edit((p) => rename(p, e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }} />
        <button type="button" onClick={doUndo} disabled={!canUndo(history)} aria-keyshortcuts="Control+Z">↶ Undo</button>
        <button type="button" onClick={doRedo} disabled={!canRedo(history)} aria-keyshortcuts="Control+Shift+Z">↷ Redo</button>
      </header>
      {saveError ? (
        <Message kind="problem">
          {saveError === "room" ? `We couldn't save your latest change. ${OUT_OF_ROOM}` : "We couldn't save your latest change. Try that again."}
        </Message>
      ) : null}
      <h1 className="sr-only">{present.name}: {STEPS.find((s) => s.id === step)?.label}</h1>
      <nav className="steps" aria-label="Steps">
        {STEPS.map((s, i) => {
          const at = STEPS.findIndex((x) => x.id === step);
          const done = i < at && stepDone(s.id, present);
          return (
            <span key={s.id} className="step-on-path">
              {i > 0 ? <span className="path-arrow" aria-hidden="true">→</span> : null}
              <button type="button" aria-current={step === s.id ? "step" : undefined} className={done ? "done" : undefined} onClick={() => setStep(s.id)}>
                {s.label}{s.id === "premiere" && remake ? <span className="remake"> 🎬 Make it again</span> : null}{done ? <span className="tick" aria-label=", done"> ✓</span> : null}
              </button>
            </span>
          );
        })}
      </nav>
      <main className={`workspace${showPlayer ? "" : " wide"}`}>
        <div>
          {step === "plan" ? <PlanStep project={present} edit={edit} /> : null}
          {(step === "clips" || step === "change") && present.plan?.parts.length ? <PlanReminder plan={present.plan} edit={edit} /> : null}
          <WhichFilm step={step} project={present} edit={edit} pending={pending} setPending={setPending} goTo={setStep} />
          {step === "clips" ? <ClipsStep {...props} /> : null}
          {step === "story" ? <StoryStep {...props} /> : null}
          {step === "change" ? <ChangeStep {...props} /> : null}
          {/* Kept alive on every step, so a film being made carries on while the directors keep editing. */}
          <div hidden={step !== "premiere"}><PremiereStep {...props} visible={step === "premiere"} onRemake={setRemake} /></div>
        </div>
        {/* The player stays alive on every step, so it doesn't reload when the director moves around. */}
        <div className="player-side" hidden={!showPlayer}>
          <Preview film={shown.film} bin={shown.bin} clipsVersion={clipsVersion} onPlayer={setPlayer} onTime={onTime} time={time} playing={playing} />
        </div>
      </main>
      <StepBar step={step} project={present} busy={(step === "story" && !!pending) || busy} remake={remake} goTo={setStep} />
    </div>
  );
}

/**
 * Says so when the film being changed isn't the one the directors may think it is: a new one is
 * waiting for their yes or no, or they've picked another story and not made it yet.
 */
function WhichFilm({ step, project, edit, pending, setPending, goTo }: Pick<StepProps, "project" | "edit" | "pending" | "setPending" | "goTo"> & { step: Step }) {
  if (step !== "story" && step !== "change" && step !== "premiere") return null;
  if (pending) {
    if (step === "story") return null;
    return (
      <Message testId="which-film">
        <p>This is the film you had before. Your new film is waiting. Which one do you want?</p>
        <div className="row">
          <button type="button" className="main" onClick={() => {
            edit((p) => takeAiFilm(p, pending.project));
            setPending(null);
          }}>✅ Use the new film</button>
          <button type="button" onClick={() => goTo("story")}>👀 Look at the new film</button>
          <button type="button" className="quiet" onClick={() => setPending(null)}>Keep this one</button>
        </div>
      </Message>
    );
  }
  if (!storyMovedOn(project)) return null;
  return (
    <Message live={false} testId="which-film">
      <p>{step === "story"
        ? "Your film still tells the story you had before. Press ✨ Make my film to make it tell this one."
        : "This film tells the story you had before, not your new one."}</p>
      <div className="row">
        {step === "story" ? null : <button type="button" className="main" onClick={() => goTo("story")}>✨ Make the new story</button>}
        <button type="button" onClick={() => edit(backToFilmStory)}>↩ Keep the story in my film</button>
      </div>
    </Message>
  );
}

/**
 * Back on the left, Next on the right, always on screen (backlog B15). Next is the main
 * button except on Story, where Make my film is. It waits while a step is busy, and
 * wobbles once when it becomes ready.
 */
function StepBar({ step, project, busy, remake, goTo }: { step: Step; project: Project; busy: boolean; remake: boolean; goTo: (s: Step) => void }) {
  const STEPS = stepsFor(project);
  const at = STEPS.findIndex((s) => s.id === step);
  const prev = STEPS[at - 1];
  const next = STEPS[at + 1];
  const blocked = (step === "clips" && !project.bin.length) || (step === "plan" && !project.plan?.parts.length);
  const ready = !!next && !blocked && !busy;
  // Wobble when Next turns from not ready to ready, not when a step opens ready.
  const [wobble, setWobble] = useState(false);
  const was = useRef(ready);
  useEffect(() => {
    if (ready && !was.current) setWobble(true);
    was.current = ready;
  }, [ready]);
  useEffect(() => setWobble(false), [step]);
  // On Story, ✨ Make my film is the main button. On Plan, it's Print until something is filmed.
  const main = step !== "story" && (step !== "plan" || project.plan?.parts.some((x) => x.done));
  return (
    <nav className="stepbar" aria-label="Back and next">
      {prev ? <button type="button" onClick={() => goTo(prev.id)}>← {prev.back}</button> : <span />}
      {next ? (
        <span className="stepbar-next">
          {blocked ? <span className="note">{step === "plan" ? "Pick an idea first." : "Add a clip first."}</span> : null}
          {remake && next.id === "premiere" ? <span className="note" role="status">Your changes aren't in your movie yet.</span> : null}
          <button type="button" className={`${main ? "main big" : "big"}${wobble ? " wobble" : ""}`} disabled={!ready}
            onAnimationEnd={() => setWobble(false)} onClick={() => goTo(next.id)}>{remake && next.id === "premiere" ? "Next: make it again →" : next.next}</button>
        </span>
      ) : null}
    </nav>
  );
}
