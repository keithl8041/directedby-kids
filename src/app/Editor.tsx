// One film being made. Holds the project, its undo history and autosave, and the
// four steps. Steps can be visited in any order (SPEC 3).
import { useCallback, useEffect, useRef, useState } from "react";
import type { Player } from "../player/player.ts";
import { apply, canRedo, canUndo, redo, startHistory, undo, type History } from "../project/history.ts";
import { rename, type Project } from "../project/project.ts";
import { projects } from "../project/store.ts";
import { ClipsStep } from "./ClipsStep.tsx";
import { CutStep } from "./CutStep.tsx";
import { MagicStep } from "./MagicStep.tsx";
import { refreshClips } from "./media.ts";
import { PremiereStep } from "./PremiereStep.tsx";
import { Preview } from "./Preview.tsx";

export type Step = "clips" | "cut" | "magic" | "premiere";
const STEPS: { id: Step; label: string }[] = [
  { id: "clips", label: "1. Clips" },
  { id: "cut", label: "2. Cut" },
  { id: "magic", label: "3. Magic" },
  { id: "premiere", label: "4. Premiere" },
];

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
};

const SAVE_DELAY = 400;

export function Editor({ filmId, onClose }: { filmId: string; onClose: () => void }) {
  const [history, setHistory] = useState<History<Project> | null>(null);
  const [missing, setMissing] = useState(false);
  const [step, setStep] = useState<Step>("clips");
  const [selected, setSelected] = useState<number | null>(null);
  const [player, setPlayer] = useState<Player | null>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [clipsVersion, setClipsVersion] = useState(0);
  const [saveError, setSaveError] = useState(false);
  const saved = useRef<Project | null>(null);

  useEffect(() => {
    let live = true;
    void Promise.all([projects.get(filmId), refreshClips()]).then(([p]) => {
      if (!live) return;
      if (!p) return setMissing(true);
      saved.current = p;
      setHistory(startHistory(p));
      setStep(p.bin.length ? "cut" : "clips");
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
    projects.save({ ...p, updatedAt: new Date().toISOString() }).then(() => setSaveError(false), () => setSaveError(true));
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
        <p className="message warn">We can't find that film in this browser. It may have been deleted.</p>
        <button type="button" onClick={onClose}>Back to my films</button>
      </main>
    );
  }
  if (!history || !present) return <main className="films"><p>Opening your film…</p></main>;

  const props: StepProps = {
    project: present, edit, selected, select: setSelected, player, time, playing, clipsVersion,
    clipsChanged: () => refreshClips().then(() => setClipsVersion((v) => v + 1)),
    goTo: setStep,
  };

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
      {saveError ? <p className="message warn" role="alert">We couldn't save your latest change. There may not be enough room on this computer.</p> : null}
      <nav className="steps" aria-label="Steps">
        {STEPS.map((s) => (
          <button key={s.id} type="button" aria-current={step === s.id ? "step" : undefined} onClick={() => setStep(s.id)}>{s.label}</button>
        ))}
      </nav>
      <main className={`workspace${step === "clips" || step === "premiere" ? " wide" : ""}`}>
        <div>
          {step === "clips" ? <ClipsStep {...props} /> : null}
          {step === "cut" ? <CutStep {...props} /> : null}
          {step === "magic" ? <MagicStep {...props} /> : null}
          {/* Kept alive on every step, so a film being made carries on while the directors keep editing. */}
          <div hidden={step !== "premiere"}><PremiereStep {...props} visible={step === "premiere"} /></div>
        </div>
        {/* The player stays alive on every step, so it doesn't reload when the director moves around. */}
        <div hidden={step === "clips" || step === "premiere"}>
          <Preview film={present.film} bin={present.bin} clipsVersion={clipsVersion} onPlayer={setPlayer} onTime={onTime} time={time} playing={playing} />
        </div>
      </main>
    </div>
  );
}
