// While the AI helper makes the film (backlog B4): a film crew at work, not a spinner.
// The stills appear as the camera crew takes them; three crew cards light up in turn; and in the
// long wait for the editor, short lines change at a calm pace. The lines only say what any edit
// involves, never that something particular happened.
import { useEffect, useState } from "react";
import { Progress } from "./ui/Progress.tsx";

export type Crew = "camera" | "sound" | "editor";

const CREW: { id: Crew; icon: string; working: string; done: string }[] = [
  { id: "camera", icon: "🎥", working: "The camera crew is watching your clips", done: "The camera crew has watched your clips" },
  { id: "sound", icon: "🎧", working: "The sound crew is listening", done: "The sound crew has listened" },
  { id: "editor", icon: "✂", working: "The editor is cutting your film", done: "The editor has cut your film" },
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
/** The most stills to show at once; the newest stay. */
const SHOW = 24;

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
  useEffect(() => {
    if (crew !== "editor") return;
    setLine(0);
    const t = window.setInterval(() => setLine((n) => (n + 1) % EDITOR_LINES.length), LINE_SECONDS * 1000);
    return () => window.clearInterval(t);
  }, [crew]);

  return (
    <div className="crew" data-testid="making-film">
      <ol className="crew-cards" aria-label="The film crew">
        {CREW.map((c, i) => {
          const state = i < at ? "done" : i === at ? "working" : "waiting";
          return (
            <li key={c.id} className={`crew-card ${state}`} data-crew={c.id} data-state={state}>
              <span className="crew-icon" aria-hidden="true">{c.icon}</span>
              <span>{state === "done" ? `${c.done} ✓` : state === "working" ? `${c.working}…` : c.working}</span>
            </li>
          );
        })}
      </ol>
      {stills.length ? (
        <ul className="crew-stills" aria-label={`${stills.length} ${stills.length === 1 ? "picture" : "pictures"} from your clips`} data-testid="crew-stills">
          {stills.slice(-SHOW).map((src) => <li key={src}><img src={src} alt="" /></li>)}
        </ul>
      ) : null}
      <Progress text={crew === "editor" ? (EDITOR_LINES[line] ?? text) : `${text}…`} fraction={fraction} onStop={onStop} />
    </div>
  );
}
