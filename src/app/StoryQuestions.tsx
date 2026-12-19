// The story questions (backlog B16). First, what kind of film it is; then one question at a
// time, with answers to tap or their own to type, and Skip and Back on every one. Their story
// builds up beside the questions as they go. They can also write it all themselves.
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  KINDS, KINDS_THEN, MAX_ANSWER, cleanAnswer, kindById, readKinds, readQuestion, storySentences, surprise, type Kind, type StoryAnswers,
} from "./storyQuestions.ts";
import { Instruction } from "./ui/Say.tsx";
import { useSayAnswer, type SayAnswer } from "./useSayAnswer.ts";

type Stage = { at: "kinds" } | { at: "ask"; index: number } | { at: "done" } | { at: "own" };

/** How long a tapped answer stays lit before the next question, so it's clear it was chosen. */
const ADVANCE_MS = 450;

export function StoryQuestions({ answers, story, disabled, make, onAnswers, onOwn }: {
  answers: StoryAnswers | undefined;
  story: string;
  disabled: boolean;
  /** ✨ Make my film, shown once the story is ready: after the questions, or with their own words. */
  make: ReactNode;
  onAnswers: (a: StoryAnswers | undefined) => void;
  /** Their own words, typed. */
  onOwn: (text: string) => void;
}) {
  const kind = kindById(answers?.kind);
  const [stage, setStage] = useState<Stage>(() => (kind ? { at: "done" } : story.trim() ? { at: "own" } : { at: "kinds" }));
  const pendingAdvance = useRef(0);
  useEffect(() => () => window.clearTimeout(pendingAdvance.current), []);
  // 🎤: one listening tool for all the questions. The words go to the question they were said for.
  const [heard, setHeard] = useState<{ questionId: string; words: string } | null>(null);
  const sayingFor = useRef("");
  const mic = useSayAnswer((words) => setHeard({ questionId: sayingFor.current, words: words.slice(0, MAX_ANSWER) }));

  const go = (s: Stage) => {
    window.clearTimeout(pendingAdvance.current);
    setStage(s);
  };
  const after = (index: number, k: Kind) => (index + 1 < k.questions.length ? { at: "ask", index: index + 1 } as const : { at: "done" } as const);
  const answer = (k: Kind, id: string, text: string) => onAnswers({ kind: k.id, answers: { ...(answers?.kind === k.id ? answers.answers : {}), [id]: cleanAnswer(text) } });

  const sentences = storySentences(answers);
  const soFar = kind && stage.at !== "own" && stage.at !== "kinds" ? (
    <aside className="story-so-far" aria-labelledby="so-far-title">
      <h3 id="so-far-title">{stage.at === "done" ? "📜 Your story" : "📜 Your story so far"}</h3>
      {sentences.length ? (
        <ol>
          {sentences.map((s) => {
            const index = kind.questions.findIndex((q) => q.id === s.questionId);
            return (
              <li key={s.questionId}>
                <span>{s.text}</span>
                <button type="button" className="quiet" disabled={disabled} aria-label={`Change: ${s.text}`} onClick={() => go({ at: "ask", index })}>✏️</button>
              </li>
            );
          })}
        </ol>
      ) : <p className="note">Your answers will make your story here.</p>}
    </aside>
  ) : null;

  if (stage.at === "own") {
    return (
      <div className="story-questions">
        <Instruction>
          <h2>Write your story</h2>
          <label htmlFor="story">Who's in it? What happens? How does it end? Then press ✨ Make my film.</label>
        </Instruction>
        <textarea id="story" rows={4} maxLength={500} value={story} disabled={disabled}
          placeholder="Our teddy goes missing and we search the whole house. We find him hiding in the washing basket!"
          onChange={(e) => onOwn(e.target.value)} />
        {make}
        <div className="row">
          <button type="button" className="quiet" disabled={disabled} onClick={() => {
            onAnswers(undefined);
            onOwn("");
            go({ at: "kinds" });
          }}>← Answer questions instead</button>
        </div>
      </div>
    );
  }

  if (stage.at === "kinds" || !kind) {
    return (
      <div className="story-questions">
        <Instruction say={readKinds()}>
          <h2 id="kinds-title">What kind of film is it?</h2>
          <p>Pick one. {KINDS_THEN}</p>
        </Instruction>
        <div className="kind-cards" role="group" aria-labelledby="kinds-title">
          {KINDS.map((k) => (
            <button key={k.id} type="button" className="kind-card" disabled={disabled} aria-pressed={answers?.kind === k.id} onClick={() => {
              if (answers?.kind !== k.id) onAnswers({ kind: k.id, answers: {} });
              go({ at: "ask", index: 0 });
            }}>
              <span className="kind-icon" aria-hidden="true">{k.icon}</span> {k.name}
            </button>
          ))}
          <button type="button" className="kind-card" disabled={disabled} onClick={() => {
            onAnswers(surprise());
            go({ at: "done" });
          }}>
            <span className="kind-icon" aria-hidden="true">🎲</span> Surprise me
          </button>
          <button type="button" className="kind-card" disabled={disabled} onClick={() => {
            onAnswers(undefined);
            go({ at: "own" });
          }}>
            <span className="kind-icon" aria-hidden="true">✏️</span> I'll write it myself
          </button>
        </div>
      </div>
    );
  }

  if (stage.at === "done") {
    return (
      <div className="story-questions with-story">
        <div className="question-card done-card">
          <Instruction>
            <h2>{sentences.length ? "🎉 That's your story!" : "You skipped them all. That's fine!"}</h2>
            <p>{sentences.length ? "Now press ✨ Make my film. Press ✏️ first to change a bit." : "Press ✨ Make my film, and the AI helper will make up a story from your clips."}</p>
          </Instruction>
          {make}
          <div className="row done-more">
            <button type="button" className="quiet" disabled={disabled} onClick={() => go({ at: "ask", index: 0 })}>← Go through the questions again</button>
            <button type="button" className="quiet" disabled={disabled} onClick={() => go({ at: "kinds" })}>Pick a different kind of film</button>
          </div>
        </div>
        {soFar}
      </div>
    );
  }

  const index = Math.min(stage.index, kind.questions.length - 1);
  const q = kind.questions[index]!;
  const current = answers?.answers[q.id] ?? "";
  return (
    <div className="story-questions with-story">
      <QuestionCard key={`${kind.id}-${q.id}`} kind={kind} index={index} current={current} disabled={disabled}
        mic={mic.state} heard={heard?.questionId === q.id ? heard.words : null}
        onSay={() => {
          sayingFor.current = q.id;
          void mic.start();
        }}
        onStopSaying={mic.stop}
        onTap={(text) => {
          answer(kind, q.id, text);
          window.clearTimeout(pendingAdvance.current);
          pendingAdvance.current = window.setTimeout(() => setStage(after(index, kind)), ADVANCE_MS);
        }}
        onTyped={(text) => {
          if (cleanAnswer(text)) answer(kind, q.id, text);
          go(after(index, kind));
        }}
        onSkip={() => go(after(index, kind))}
        onBack={() => go(index === 0 ? { at: "kinds" } : { at: "ask", index: index - 1 })} />
      {soFar}
    </div>
  );
}

function QuestionCard({ kind, index, current, disabled, mic, heard, onSay, onStopSaying, onTap, onTyped, onSkip, onBack }: {
  kind: Kind; index: number; current: string; disabled: boolean;
  mic: SayAnswer; heard: string | null; onSay: () => void; onStopSaying: () => void;
  onTap: (text: string) => void; onTyped: (text: string) => void; onSkip: () => void; onBack: () => void;
}) {
  const q = kind.questions[index]!;
  const own = q.chips.includes(current) ? "" : current;
  const [typed, setTyped] = useState(own);
  // Said words go in the box, so they can be changed before they're used.
  useEffect(() => {
    if (heard !== null) setTyped(heard);
  }, [heard]);
  const inputId = `answer-${q.id}`;
  return (
    <section className="question-card" aria-labelledby="question-title">
      <ol className="question-dots" aria-label={`Question ${index + 1} of ${kind.questions.length}`}>
        {kind.questions.map((x, i) => <li key={x.id} className={i < index ? "past" : i === index ? "now" : ""} aria-hidden="true" />)}
      </ol>
      <Instruction say={readQuestion(q)}>
        <h2 id="question-title"><span className="question-icon" aria-hidden="true">{q.icon}</span> {q.ask}</h2>
      </Instruction>
      <div className="answer-chips" role="group" aria-labelledby="question-title">
        {q.chips.map((c) => (
          <button key={c} type="button" className="chip" disabled={disabled} aria-pressed={current === c} onClick={() => onTap(c)}>
            {c.charAt(0).toUpperCase() + c.slice(1)}
          </button>
        ))}
      </div>
      <form className="own-answer" onSubmit={(e) => {
        e.preventDefault();
        onTyped(typed);
      }}>
        <label htmlFor={inputId}>Or type your own:</label>
        <input id={inputId} type="text" maxLength={MAX_ANSWER} value={typed} placeholder={q.hint} disabled={disabled}
          onChange={(e) => setTyped(e.target.value)} />
        <button type="submit" disabled={disabled || !typed.trim()}>✓ Use my words</button>
      </form>
      {mic.phase !== "off" ? (
        <div className="say-answer row" data-testid="say-answer">
          {mic.phase === "recording"
            ? <button type="button" className="main" onClick={onStopSaying}>⏹ Stop</button>
            : <button type="button" disabled={disabled || mic.phase === "hearing"} onClick={onSay}>🎤 Say it instead</button>}
          <span className="note" role="status">
            {mic.phase === "recording" ? "🔴 Say your answer, then press Stop."
              : mic.phase === "hearing" ? "Working out your words…"
              : mic.phase === "problem" ? mic.text : ""}
          </span>
        </div>
      ) : null}
      <div className="question-nav">
        <button type="button" disabled={disabled} onClick={onBack}>← Last question</button>
        <button type="button" disabled={disabled} onClick={onSkip}>Skip →</button>
      </div>
    </section>
  );
}
