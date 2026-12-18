// The list of films (SPEC 4.5): make a new one, open, rename, duplicate or delete.
import { useEffect, useRef, useState } from "react";
import { formatSeconds } from "../import/messages.ts";
import { duplicateProject, filmSeconds, newProject, rename, type Project } from "../project/project.ts";
import { askToKeepStorage, projects } from "../project/store.ts";
import { Instruction } from "./ui/Say.tsx";
import { setAutoRead, useSpeech } from "./speak.ts";
import { lowPowerReason, powerChoice, setPowerChoice, type PowerChoice } from "../power.ts";

export function FilmsList({ onOpen, onAiSetup }: { onOpen: (id: string) => void; onAiSetup: () => void }) {
  const [films, setFilms] = useState<Project[] | null>(null);
  const [kept, setKept] = useState<boolean | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const load = () => void projects.all().then(setFilms);
  useEffect(load, []);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setKept).catch(() => setKept(false));
  }, []);
  useEffect(() => {
    if (deleting) dialog.current?.showModal();
    else dialog.current?.close();
  }, [deleting]);

  const create = async () => {
    const p = newProject(`Film ${(films?.length ?? 0) + 1}`);
    await projects.save(p);
    // Some browsers (Firefox) ask the grown-up first, and wait for an answer: don't wait with them.
    void askToKeepStorage().then(setKept, () => setKept(false));
    onOpen(p.id);
  };

  const save = async (p: Project) => {
    await projects.save({ ...p, updatedAt: new Date().toISOString() });
    load();
  };

  return (
    <main className="films">
      <h1 className="brand">Directed by Kids</h1>
      <Instruction>
        <p className="lead">Make a film from your clips. You're the director.</p>
        {films?.length === 0 ? <p className="note">No films yet. Press Make a new film to start.</p> : null}
      </Instruction>
      <ReadAloudSwitch />
      <div className="actions">
        <button type="button" className="main big" onClick={() => void create()}>
          ＋ Make a new film
        </button>
      </div>
      {films === null || films.length === 0 ? null : (
        <>
          <h2>Your films</h2>
          <ul className="film-grid" aria-label="Your films">
            {films.map((f) => (
              <FilmCard key={f.id} film={f} onOpen={() => onOpen(f.id)} onRename={(name) => void save(rename(f, name))}
                onDuplicate={() => void save(duplicateProject(f))} onDelete={() => setDeleting(f)} />
            ))}
          </ul>
        </>
      )}
      <section className="panel" aria-labelledby="grown-ups">
        <h2 id="grown-ups">For grown-ups</h2>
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
        <button type="button" onClick={onAiSetup}>✨ The AI helper</button>
      </section>
      <dialog ref={dialog} onClose={() => setDeleting(null)} aria-labelledby="delete-title">
        <h2 id="delete-title">Delete “{deleting?.name}”?</h2>
        <p>This can't be undone. The clips stay, so you can use them in another film.</p>
        <div className="actions">
          <button type="button" className="danger" onClick={async () => {
            if (deleting) await projects.remove(deleting.id);
            setDeleting(null);
            load();
          }}>Delete the film</button>
          <button type="button" onClick={() => setDeleting(null)}>Keep it</button>
        </div>
      </dialog>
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
        {shots === 0 ? "No clips yet" : `${shots} ${shots === 1 ? "part" : "parts"}, ${formatSeconds(filmSeconds(film))}`}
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
