// The AI helper's film as a storyboard (backlog B5): picture cards in film order under Beginning,
// Middle and End, each with the AI's reason; titles as word cards; the clips it left out, faded,
// with why. Parts the directors have changed show ✏. Tapping a card plays the film from there.
// AI text is shown as text, never as HTML.
import { FPS, isTitle, shotSeconds, timeline, type Shot } from "../film/film.ts";
import { changedSinceAi, type AiNotes, type Project } from "../project/project.ts";
import { Thumb } from "./ClipsStep.tsx";
import { formatLength } from "./format.ts";

const SECTION = { beginning: "Beginning", middle: "Middle", end: "End" } as const;
type Section = keyof typeof SECTION;

type Card = { shot: Shot; index: number };

/** Groups the parts by the AI's section. Parts without one (titles, the directors' own) join the group before. */
function groups(project: Project, notes: AiNotes): { section: Section; cards: Card[] }[] {
  const out: { section: Section; cards: Card[] }[] = [];
  project.film.shots.forEach((shot, index) => {
    const section = (shot.id && notes.parts[shot.id]?.section) || (out.at(-1)?.section ?? "beginning");
    const last = out.at(-1);
    if (last && last.section === section) last.cards.push({ shot, index });
    else out.push({ section, cards: [{ shot, index }] });
  });
  return out;
}

export function Storyboard({ project, notes, clipsVersion, onPick, selected }: {
  project: Project;
  notes: AiNotes;
  clipsVersion: number;
  /** Tapped a part: its index and where it starts in the film, in seconds. */
  onPick?: (index: number, startSec: number) => void;
  selected?: number | null;
}) {
  const plan = timeline(project.film);
  const startOf = (i: number) => (plan.shots.find((s) => s.index === i)?.startFrame ?? 0) / FPS;
  const changed = changedSinceAi(project);
  const name = (clipId: string) => project.bin.find((c) => c.clipId === clipId)?.name ?? "a clip";
  const inFilm = new Set(project.film.shots.flatMap((s) => (isTitle(s) ? [] : [s.clipId])));
  const leftOut = notes.unused.filter((u) => !inFilm.has(u.clipId) && project.bin.some((c) => c.clipId === u.clipId));

  return (
    <div className="storyboard" data-testid="storyboard">
      {groups(project, notes).map((g, gi) => (
        <section key={gi} className="board-group" aria-label={SECTION[g.section]}>
          <h3 className="board-section">{SECTION[g.section]}</h3>
          <ol className="board-cards">
            {g.cards.map(({ shot, index }) => {
              const reason = shot.id ? notes.parts[shot.id]?.reason : undefined;
              const mine = !!shot.id && changed.has(shot.id);
              return (
                <li key={shot.id ?? index}>
                  <button type="button" className="board-card" aria-pressed={selected === index} data-testid="board-card"
                    aria-label={`Part ${index + 1}${isTitle(shot) ? `: words, ${shot.text}` : `: ${name(shot.clipId)}`}${mine ? ", changed by you" : ""}`}
                    onClick={() => onPick?.(index, startOf(index))}>
                    {isTitle(shot)
                      ? <span className="card-thumb">{shot.text}</span>
                      : <Thumb clipId={shot.clipId} sec={shot.inSec + 0.05} version={clipsVersion} />}
                    <span className="board-length">{index + 1}. {formatLength(shotSeconds(shot))}{mine ? " ✏" : ""}</span>
                    {reason ? <span className="bubble">{reason}</span> : null}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {leftOut.length ? (
        <section className="board-group left-out" aria-label="Not used">
          <h3 className="board-section">Not used</h3>
          <ol className="board-cards">
            {leftOut.map((u) => (
              <li key={u.clipId} className="board-card faded" data-testid="board-left-out">
                <Thumb clipId={u.clipId} sec={0.5} version={clipsVersion} />
                <span className="board-length">{name(u.clipId)}</span>
                <span className="bubble">{u.reason}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}
