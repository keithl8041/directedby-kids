// The list of films (SPEC 4.5): make a new one, open, rename, duplicate or delete.
import { useEffect, useRef, useState } from "react";
import { formatSeconds } from "../import/messages.ts";
import { filmed, startPlan } from "../project/plan.ts";
import { duplicateProject, filmSeconds, newProject, rename, type Project } from "../project/project.ts";
import { withLastCrew } from "../project/remember.ts";
import { askToKeepStorage, projects } from "../project/store.ts";
import { Instruction } from "./ui/Say.tsx";
import { Crash } from "./ui/Crash.tsx";
import { Footer } from "./ui/Footer.tsx";
import { Brand } from "./ui/Brand.tsx";
import { Message } from "./ui/Message.tsx";
import { OUT_OF_ROOM, isQuotaError } from "../render/space.ts";
import { setAutoRead, useSpeech } from "./speak.ts";
import { formatBytes } from "../import/messages.ts";
import { deleteFilm, makeRoom, nearlyFull, room, type Room } from "../project/space.ts";
import { lowPowerReason, powerChoice, setPowerChoice, type PowerChoice } from "../power.ts";

export function FilmsList({ onOpen, onAiSetup }: { onOpen: (id: string) => void; onAiSetup: () => void }) {
  const [films, setFilms] = useState<Project[] | null>(null);
  const [kept, setKept] = useState<boolean | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  /** Why making or saving a film didn't work, so the button never fails silently. */
  const [problem, setProblem] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  /** Choosing how a new film starts: from clips, or from an idea. */
  const [choosing, setChoosing] = useState(false);
  const chooser = useRef<HTMLDialogElement>(null);

  const load = () => void projects.all().then(setFilms);
  useEffect(load, []);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setKept).catch(() => setKept(false));
  }, []);
  useEffect(() => {
    if (deleting) dialog.current?.showModal();
    else dialog.current?.close();
  }, [deleting]);
  useEffect(() => {
    if (choosing) chooser.current?.showModal();
    else chooser.current?.close();
  }, [choosing]);

  const failed = (e: unknown) => {
    console.error(e);
    setProblem(isQuotaError(e) ? OUT_OF_ROOM : "Something went wrong saving the film. Try again.");
  };

  const create = async (from: "clips" | "idea") => {
    setProblem(null);
    setChoosing(false);
    // Read again, as the last film may only just have been saved. If it can't be, the end card starts empty.
    const before = await projects.all().catch(() => []);
    const blank = withLastCrew(newProject(`Film ${(films?.length ?? 0) + 1}`), before);
    const p = from === "idea" ? startPlan(blank) : blank;
    try {
      await projects.save(p);
    } catch (e) {
      failed(e);
      return;
    }
    // Some browsers (Firefox) ask the grown-up first, and wait for an answer: don't wait with them.
    void askToKeepStorage().then(setKept, () => setKept(false));
    onOpen(p.id);
  };

  const save = async (p: Project) => {
    setProblem(null);
    try {
      await projects.save({ ...p, updatedAt: new Date().toISOString() });
    } catch (e) {
      failed(e);
    }
    load();
  };

  return (
    <main className="films">
      <Brand />
      <Instruction>
        <p className="lead">Make a film. You're the director.</p>
        {films?.length === 0 ? <p className="note">No films yet. Press Make a new film to start.</p> : null}
      </Instruction>
      <div className="actions">
        <button type="button" className="main big" onClick={() => {
          setProblem(null);
          setChoosing(true);
        }}>
          ＋ Make a new film
        </button>
      </div>
      {problem ? <Message kind="problem" testId="films-problem">{problem}</Message> : null}
      {films === null || films.length === 0 ? null : (
        <>
          <h2>Your films</h2>
          <ul className="film-grid" aria-label="Your films">
            {films.map((f) => (
              // One damaged film mustn't hide all the others.
              <Crash key={f.id} fallback={<li><Message kind="problem" live={false}>“{f.name}” is damaged, so it can't be shown.</Message></li>}>
                <FilmCard film={f} onOpen={() => onOpen(f.id)} onRename={(name) => void save(rename(f, name))}
                  onDuplicate={() => void save(duplicateProject(f))} onDelete={() => setDeleting(f)} />
              </Crash>
            ))}
          </ul>
        </>
      )}
      <ReadAloudSwitch />
      <section className="panel" aria-labelledby="grown-ups">
        <h2 id="grown-ups">For grown-ups</h2>
        <p><a href="#/grown-ups">New here? Read the short guide</a></p>
        <p className="note">
          Your films and clips are kept in this browser on this computer. Nothing is uploaded.{" "}
          {kept === false ? "Clearing the browser's history or site data will delete them." : "The browser has agreed to keep them, but clearing its site data will still delete them."}
        </p>
        {homeScreenTip() ? (
          <p className="note" data-testid="home-screen-tip">
            On an iPad: tap Share, then Add to Home Screen. Safari can clear films from sites that aren't on the Home Screen
            if they aren't used for a week.
          </p>
        ) : null}
        <FilmSize />
        <RoomPanel films={films} />
        <button type="button" onClick={onAiSetup}>✨ The AI helper</button>
      </section>
      <dialog ref={chooser} className="chooser" onClose={() => setChoosing(false)} aria-labelledby="choose-title">
        {choosing ? (
          <>
            <Instruction>
              <h2 id="choose-title">How do you want to start?</h2>
              <div className="pitch-cards">
                <button type="button" className="pitch-card" onClick={() => void create("clips")}>
                  <span className="pitch-head"><span className="pitch-emoji" aria-hidden="true">🎞️</span><span className="pitch-title">Use my clips</span></span>
                  <span>You've already filmed something. Put it together.</span>
                </button>
                <button type="button" className="pitch-card" onClick={() => void create("idea")}>
                  <span className="pitch-head"><span className="pitch-emoji" aria-hidden="true">📝</span><span className="pitch-title">Start a new idea</span></span>
                  <span>Plan a film and print your plan. Then go and film it.</span>
                </button>
              </div>
            </Instruction>
            <button type="button" className="quiet" onClick={() => setChoosing(false)}>← My films</button>
          </>
        ) : null}
      </dialog>
      <dialog ref={dialog} onClose={() => setDeleting(null)} aria-labelledby="delete-title">
        <h2 id="delete-title">Delete “{deleting?.name}”?</h2>
        <p>This can't be undone. Clips only this film uses are deleted from this computer too. The camera keeps its own.</p>
        <div className="actions">
          <button type="button" className="danger" onClick={async () => {
            if (deleting) await deleteFilm(deleting.id).catch((e: unknown) => console.error("Deleting the film failed", e));
            setDeleting(null);
            load();
          }}>Delete the film</button>
          <button type="button" onClick={() => setDeleting(null)}>Keep it</button>
        </div>
      </dialog>
      <Footer />
    </main>
  );
}

function FilmCard({ film, onOpen, onRename, onDuplicate, onDelete }: {
  film: Project; onOpen: () => void; onRename: (name: string) => void; onDuplicate: () => void; onDelete: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(film.name);
  const shots = film.film.shots.length;
  return (
    <li className="film-card">
      {renaming ? (
        <form className="row" onSubmit={(e) => {
          e.preventDefault();
          onRename(name);
          setRenaming(false);
        }}>
          <label className="sr-only" htmlFor={`name-${film.id}`}>Film name</label>
          <input id={`name-${film.id}`} type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoFocus />
          <button type="submit">Save</button>
        </form>
      ) : (
        <h3>{film.name}</h3>
      )}
      <p className="note">
        {shots === 0 ? (film.plan?.parts.length ? `📝 Plan: ${filmed(film.plan)} of ${film.plan.parts.length} filmed` : "No clips yet") : `${shots} ${shots === 1 ? "part" : "parts"}, ${formatSeconds(filmSeconds(film))}`}
      </p>
      <div className="row">
        <button type="button" className="main" onClick={onOpen}>Open</button>
        <button type="button" onClick={() => setRenaming(!renaming)}>Rename</button>
        <button type="button" onClick={onDuplicate}>Make a copy</button>
        <button type="button" className="danger" onClick={onDelete}>Delete</button>
      </div>
    </li>
  );
}

/** Reading things out loud by themselves (backlog B1). Off until someone switches it on. */
function ReadAloudSwitch() {
  const { voice, auto } = useSpeech();
  if (!voice) return null;
  return (
    <label className="check">
      <input type="checkbox" checked={auto} onChange={(e) => void setAutoRead(e.target.checked)} />
      🔊 Read things out loud by themselves
    </label>
  );
}

/** Safari on iPads and iPhones, not yet opened from the Home Screen (it has navigator.standalone). */
function homeScreenTip(): boolean {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone;
  return standalone === false;
}

/** For grown-ups: full-size films, or smaller ones that are kinder to older laptops (backlog B9). */
function FilmSize() {
  const [choice, setChoice] = useState<PowerChoice>(powerChoice());
  const reason = lowPowerReason();
  const pick = (c: PowerChoice) => {
    setChoice(c);
    void setPowerChoice(c);
  };
  return (
    <div className="field" data-testid="film-size">
      <span id="film-size-label" className="label">Film size</span>
      <div className="choices" role="group" aria-labelledby="film-size-label">
        <button type="button" aria-pressed={choice === "auto"} onClick={() => pick("auto")}>Let the laptop decide</button>
        <button type="button" aria-pressed={choice === "full"} onClick={() => pick("full")}>Full size (1080p)</button>
        <button type="button" aria-pressed={choice === "low"} onClick={() => pick("low")}>Smaller (720p)</button>
      </div>
      <p className="note">
        {reason ? `Making smaller films on this laptop to keep things smooth. ${reason}` : "Making full-size films."}
        {" "}Smaller films are quicker to make and kinder to older laptops and Chromebooks.
      </p>
    </div>
  );
}

/** How much room the films use, and Make room for clips no film uses (backlog B12). */
function RoomPanel({ films }: { films: Project[] | null }) {
  const [r, setR] = useState<Room | null>(null);
  const [busy, setBusy] = useState(false);
  const [freed, setFreed] = useState<number | null>(null);
  // Look again whenever the films change (a film deleted frees its clips).
  useEffect(() => void room().then(setR), [films]);
  if (!r) return null;
  const full = nearlyFull(r);
  return (
    <div className="field" data-testid="room">
      <span className="label">Room on this computer</span>
      <p className={full ? "note problem-text" : "note"}>
        {r.used !== null ? `Films and clips use ${formatBytes(r.used)}` : "Films and clips are kept here"}
        {r.used !== null && r.quota !== null ? ` of the ${formatBytes(r.quota)} this browser allows.` : "."}
        {full ? " That's nearly full." : ""}
        {r.unused.length ? ` ${r.unused.length} ${r.unused.length === 1 ? "clip isn't" : "clips aren't"} in any film (${formatBytes(r.unusedBytes)}).` : ""}
      </p>
      {r.unused.length || full ? (
        <div className="row">
          <button type="button" disabled={busy} onClick={async () => {
            setBusy(true);
            const n = await makeRoom().catch((e: unknown) => {
              console.error("Making room failed", e);
              return 0;
            });
            setFreed(n);
            setR(await room());
            setBusy(false);
          }}>🧹 Make room</button>
          <span className="note">Deletes clips that aren't in any film. Films keep all their clips.</span>
        </div>
      ) : null}
      {freed !== null ? <p className="note" role="status">{freed === 0 ? "Nothing to delete." : `Deleted ${freed} ${freed === 1 ? "clip" : "clips"}.`}</p> : null}
    </div>
  );
}
