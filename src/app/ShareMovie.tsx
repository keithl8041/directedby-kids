// Ways to share a finished movie (SPEC 4.6). Nothing goes through this site: the movie is handed to
// the laptop's own share menu, or saved as a file. A grown-up is asked for first.
import { useEffect, useRef, useState } from "react";
import type { Film } from "../film/film.ts";
import { filmSize } from "../film/film.ts";
import { EMAIL_LIMIT, SEND_LIMIT, copyPlan, filmSeconds, makeSmaller } from "../render/smaller.ts";
import { Message } from "./ui/Message.tsx";
import { Progress } from "./ui/Progress.tsx";
import { Instruction } from "./ui/Say.tsx";

export function asFile(file: Blob, name: string): File {
  return new File([file], name, { type: "video/mp4" });
}

/** Whether this browser has a share menu that takes movies. */
export function canSend(name: string): boolean {
  return !!navigator.canShare?.({ files: [asFile(new Blob(["x"]), name)] });
}

type Way = "send" | "email";
type State =
  | { step: "ask" }
  | { step: "choose"; problem?: string }
  | { step: "making"; way: Way; fraction: number }
  | { step: "ready"; way: Way; file: Blob; url: string; small: boolean; problem?: string };

const LIMIT: Record<Way, number> = { send: SEND_LIMIT, email: EMAIL_LIMIT };

export function ShareMovie({ file, film, fileName, onSaved, onClose }: {
  file: Blob;
  /** The film as it was when the movie was made. */
  film: Film;
  fileName: string;
  /** Called when the movie is sent or saved, so the film can take its name. */
  onSaved: () => void;
  onClose: () => void;
}) {
  const [state, setState] = useState<State>({ step: "ask" });
  const work = useRef<{ cancel: () => void } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => () => work.current?.cancel(), []);
  // Each step replaces the last, button and all, so put the keyboard back in the box.
  useEffect(() => box.current?.focus(), [state.step]);
  const url = state.step === "ready" ? state.url : null;
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);

  const { width, height } = filmSize(film.shape);
  const planFor = (way: Way) => copyPlan(filmSeconds(film), width, height, LIMIT[way]);
  const possible = (way: Way) => file.size <= LIMIT[way] || planFor(way) !== null;
  const ready = (way: Way, made: Blob, small: boolean, problem?: string) =>
    setState({ step: "ready", way, file: made, url: URL.createObjectURL(made), small, ...(problem ? { problem } : {}) });

  const send = async (movie: Blob, small: boolean) => {
    const name = small ? smallName(fileName) : fileName;
    try {
      await navigator.share({ files: [asFile(movie, name)], title: name.replace(/\.mp4$/, "") });
      onSaved();
    } catch (e) {
      // Closed without choosing an app, which is fine.
      if (e instanceof DOMException && e.name === "AbortError") return;
      console.error(e);
      ready("send", movie, small, "The share menu didn't work. Save the movie, then a grown-up can send the file.");
    }
  };

  const start = (way: Way) => {
    if (file.size <= LIMIT[way]) {
      if (way === "send") void send(file, false);
      else ready(way, file, false);
      return;
    }
    const plan = planFor(way);
    if (!plan) return;
    setState({ step: "making", way, fraction: 0 });
    const job = makeSmaller({ file, plan, maxBytes: LIMIT[way] }, (fraction) => setState({ step: "making", way, fraction }));
    work.current = job;
    job.done.then((made) => ready(way, made, true), (e: unknown) => {
      console.error(e);
      setState({ step: "choose", problem: "The small copy didn't work. You can still save your movie with the button above." });
    });
  };

  return (
    <div className="question-card share-movie" data-testid="share" ref={box} tabIndex={-1} role="group" aria-label="Share my movie">
      {state.step === "ask" ? (
        <>
          <Instruction>
            <h2>Fetch a grown-up!</h2>
            <p>Is anyone else in your movie? Ask them, and their grown-ups, before you share it.</p>
          </Instruction>
          <div className="actions">
            <button type="button" className="main" onClick={() => setState({ step: "choose" })}>A grown-up is here, and everyone said yes</button>
            <button type="button" onClick={onClose}>Not now</button>
          </div>
        </>
      ) : state.step === "making" ? (
        <Progress testId="making-small" text={`Making a small copy… ${Math.round(state.fraction * 100)}%`} fraction={state.fraction}
          onStop={() => {
            work.current?.cancel();
            setState({ step: "choose" });
          }} note="Your big movie stays just as it is." />
      ) : state.step === "ready" ? (
        <>
          <h2>{state.small ? "Your small copy is ready" : "Your movie is ready to share"}</h2>
          {state.problem ? <Message kind="problem">{state.problem}</Message> : null}
          <p>{state.way === "send" && !state.problem ? "Press Send it, then choose an app and who it's for."
            : "Save it, then a grown-up can add it to an email or a message. It goes in your Downloads folder."}</p>
          <div className="actions">
            {state.way === "send" && !state.problem ? (
              <button type="button" className="main" onClick={() => void send(state.file, state.small)}>📨 Send it</button>
            ) : (
              <a className="button main" href={state.url} download={state.small ? smallName(fileName) : fileName} onClick={onSaved}>
                💾 Save {state.small ? "the small copy" : "it"} ({Math.max(1, Math.round(state.file.size / 1e6))} MB)
              </a>
            )}
            <button type="button" onClick={() => setState({ step: "choose" })}>Other ways to share</button>
          </div>
        </>
      ) : (
        <>
          <h2>How do you want to share it?</h2>
          {state.problem ? <Message kind="problem">{state.problem}</Message> : null}
          <ul className="share-ways">
            {canSend(fileName) && possible("send") ? (
              <li>
                <button type="button" onClick={() => start("send")}>📨 Send with an app</button>
                <p>Opens this laptop's share menu, to pick an app or something nearby.{file.size > SEND_LIMIT ? " We'll make a small copy first." : ""}</p>
              </li>
            ) : null}
            <li>
              {possible("email") ? <button type="button" onClick={() => start("email")}>✉️ Get a copy for email</button> : <p className="label">✉️ Email</p>}
              <p>{possible("email") ? "Small enough to add to an email or a message." : "This movie is too long to email. Try another way."}</p>
            </li>
            <li>
              <p className="label">📺 Watch it on a TV</p>
              <p>Save your movie. Copy it to a USB stick, then plug the stick into the TV.</p>
            </li>
          </ul>
          <div className="actions"><button type="button" onClick={onClose}>Close</button></div>
        </>
      )}
    </div>
  );
}

function smallName(fileName: string): string {
  return fileName.replace(/\.mp4$/, " (small).mp4");
}
