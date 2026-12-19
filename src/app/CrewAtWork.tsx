// While the AI helper makes the film (backlog B4, B17): a little film set, not a spinner.
// The camera crew flashes and hangs each still on a line as it's taken; the sound crew's
// sound bars bounce; the editor snips a moving film strip. A clapperboard claps as each crew
// finishes, and crew waiting their turn have a snack. In the long wait for the editor, short
// lines change at a calm pace, and there are film facts to tap through. The lines only say
// what any edit involves, never that something particular happened.
import { useEffect, useRef, useState } from "react";
import { FILM_FACTS, nextFact } from "./filmFacts.ts";
import { Progress } from "./ui/Progress.tsx";

export type Crew = "camera" | "sound" | "editor";

const CREW: { id: Crew; icon: string; name: string; working: string; done: string }[] = [
  { id: "camera", icon: "🎥", name: "Camera crew", working: "The camera crew is watching your clips", done: "The camera crew has watched your clips" },
  { id: "sound", icon: "🎧", name: "Sound crew", working: "The sound crew is listening", done: "The sound crew has listened" },
  { id: "editor", icon: "✂️", name: "Editor", working: "The editor is cutting your film", done: "The editor has cut your film" },
];

export const EDITOR_LINES = [
  "Choosing the best bits…",
  "Putting them in order…",
  "Trimming the starts and ends…",
  "Thinking about a title…",
  "Picking sounds and music…",
  "Watching it back…",
];
const LINE_SECONDS = 4;
/** The most stills to hang on the line at once; the newest stay. */
const SHOW = 16;

export function CrewAtWork({ crew, text, fraction, stills, onStop }: {
  crew: Crew;
  text: string;
  fraction: number | null;
  /** Picture addresses (object URLs), oldest first. */
  stills: string[];
  onStop: () => void;
}) {
  const at = CREW.findIndex((c) => c.id === crew);
  const [line, setLine] = useState(0);
  const [fact, setFact] = useState<number | null>(null);
  useEffect(() => {
    if (crew !== "editor") return;
    setLine(0);
    const t = window.setInterval(() => setLine((n) => (n + 1) % EDITOR_LINES.length), LINE_SECONDS * 1000);
    return () => window.clearInterval(t);
  }, [crew]);

  // The clapperboard claps over a crew the moment it finishes.
  const [clap, setClap] = useState<Crew | null>(null);
  const was = useRef(at);
  useEffect(() => {
    if (at > was.current) setClap(CREW[at - 1]?.id ?? null);
    was.current = at;
  }, [at]);

  // Bring the film set into view as the crew starts.
  const set = useRef<HTMLDivElement>(null);
  // (In braces: newer browsers return a promise from scrollIntoView, and an effect must return nothing.)
  useEffect(() => {
    set.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const shown = stills.slice(-SHOW);
  return (
    <div className="crew" data-testid="making-film" ref={set}>
      <div className="film-set">
        {shown.length ? (
          <ul className="washing-line" aria-label={`${stills.length} ${stills.length === 1 ? "picture" : "pictures"} from your clips`} data-testid="crew-stills">
            {shown.map((src) => <li key={src}><img src={src} alt="" /></li>)}
          </ul>
        ) : <div className="washing-line empty" aria-hidden="true" />}
        <ol className="crew-cards" aria-label="The film crew">
          {CREW.map((c, i) => {
            const state = i < at ? "done" : i === at ? "working" : "waiting";
            return (
              <li key={c.id} className={`crew-card ${state}`} data-crew={c.id} data-state={state}>
                <div className="crew-stage" aria-hidden="true">
                  <span className="crew-icon">{c.icon}</span>
                  {state === "working" ? <CrewProp crew={c.id} /> : null}
                  {state === "waiting" ? <span className="crew-snack">🍪</span> : null}
                  {state === "done" ? <span className={`clapper${clap === c.id ? " clap" : ""}`} onAnimationEnd={() => setClap(null)}><span className="clapper-arm" /><span className="clapper-board">✓</span></span> : null}
                </div>
                <span className="crew-name">{c.name}</span>
                <span className="crew-says">{state === "done" ? `${c.done} ✓` : state === "working" ? `${c.working}…` : "Waiting their turn"}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <Progress text={crew === "editor" ? (EDITOR_LINES[line] ?? text) : `${text}…`} fraction={fraction} onStop={onStop} />
      <div className="film-fact">
        <button type="button" onClick={() => setFact((f) => (f === null ? Math.floor(Math.random() * FILM_FACTS.length) : nextFact(f)))}>
          🍿 {fact === null ? "Tell me a film fact" : "Another film fact"}
        </button>
        {fact !== null ? <p className="fact" role="status" data-testid="film-fact">{FILM_FACTS[fact]}</p> : null}
      </div>
    </div>
  );
}

/** What each crew does while it works: a camera flash, bouncing sound bars, snipping film. */
function CrewProp({ crew }: { crew: Crew }) {
  if (crew === "camera") return <span className="prop-flash" />;
  if (crew === "sound") return <span className="prop-bars">{[0, 1, 2, 3, 4].map((i) => <span key={i} />)}</span>;
  return <span className="prop-film"><span /></span>;
}
