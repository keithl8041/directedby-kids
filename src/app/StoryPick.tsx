// Picking the story (backlog B27). Once the crew has watched the clips, the AI helper's three
// stories are big cards, like the choices in a choose-your-own-adventure book, each with the
// pictures of the clips it uses. Then the story they picked, or their own, in a box to change,
// with 🎤 to say it instead of typing.
import type { ReactNode } from "react";
import { MOODS, readPitches, type MoodId, type Pitch } from "../ai/pitches.ts";
import { MAX_STORY } from "../project/project.ts";
import { Thumb } from "./ClipsStep.tsx";
import { Instruction } from "./ui/Say.tsx";
import { useSayAnswer } from "./useSayAnswer.ts";

/** Most clip pictures on a card. */
const PICTURES = 5;

export function PitchCards({ pitches, picked, clipsVersion, onPick, onMore, onOwn }: {
  pitches: Pitch[];
  picked: number | undefined;
  clipsVersion: number;
  onPick: (index: number) => void;
  onMore: (mood: MoodId) => void;
  onOwn: () => void;
}) {
  return (
    <div className="story-pick">
      <Instruction say={readPitches(pitches)}>
        <h2 id="pick-title">Pick your story!</h2>
        <p>The AI helper watched your clips. Here are {pitches.length === 1 ? "a story" : `${pitches.length} stories`} they could tell.</p>
      </Instruction>
      <div className="pitch-cards" role="group" aria-labelledby="pick-title">
        {pitches.map((p, i) => (
          <button key={`${i}-${p.title}`} type="button" className="pitch-card" aria-pressed={picked === i} onClick={() => onPick(i)}>
            <span className="pitch-head">
              <span className="pitch-emoji" aria-hidden="true">{p.emoji}</span>
              <span className="pitch-title">{p.title}</span>
            </span>
            <span className="pitch-lines">
              {[p.start, p.middle, p.end].filter(Boolean).map((line, n) => <span key={n}>{line}</span>)}
            </span>
            <span className="pitch-clips" aria-hidden="true">
              {p.clipIds.slice(0, PICTURES).map((id, n) => <Thumb key={`${n}-${id}`} clipId={id} sec={0.5} version={clipsVersion} />)}
            </span>
          </button>
        ))}
      </div>
      <div className="pitch-more">
        <p id="more-title">Not quite right? Get 3 more:</p>
        <div className="row" role="group" aria-labelledby="more-title">
          {MOODS.map((m) => (
            <button key={m.id} type="button" className="chip" onClick={() => onMore(m.id)}>
              <span aria-hidden="true">{m.icon}</span> {m.label}
            </button>
          ))}
        </div>
      </div>
      <div className="row">
        <button type="button" className="quiet" onClick={onOwn}>✏️ I'll tell my own story</button>
      </div>
    </div>
  );
}

/** The story, to change or write: the picked one, or their own. ✨ Make my film sits under it. */
export function StoryBox({ heading, story, make, onStory, children }: {
  heading: ReactNode;
  story: string;
  make: ReactNode;
  onStory: (text: string) => void;
  /** The way back: to the cards, or to the crew. */
  children: ReactNode;
}) {
  // Said words go on the end of the box, so they can be changed before making the film.
  const mic = useSayAnswer((words) => onStory(`${story.trim()} ${words}`.trim().slice(0, MAX_STORY)));
  return (
    <div className="story-box question-card">
      <Instruction>
        <h2>{heading}</h2>
        <label htmlFor="story">Change any words you like. Then press ✨ Make my film.</label>
      </Instruction>
      <textarea id="story" rows={4} maxLength={MAX_STORY} value={story}
        placeholder="Our teddy goes missing and we search the whole house. We find him in the washing basket!"
        onChange={(e) => onStory(e.target.value)} />
      {mic.state.phase !== "off" ? (
        <div className="say-answer row" data-testid="say-answer">
          {mic.state.phase === "recording"
            ? <button type="button" className="main" onClick={mic.stop}>⏹ Stop</button>
            : <button type="button" disabled={mic.state.phase === "hearing"} onClick={() => void mic.start()}>🎤 Say it instead</button>}
          <span className="note" role="status">
            {mic.state.phase === "recording" ? "🔴 Say your story, then press Stop."
              : mic.state.phase === "hearing" ? "Working out your words…"
              : mic.state.phase === "problem" ? mic.state.text : ""}
          </span>
        </div>
      ) : null}
      {make}
      <div className="row done-more">{children}</div>
    </div>
  );
}
