// Step 2: the directors say what their film is about, and the AI helper makes a first
// version of it (SPEC 5). They watch it, then keep it or not. Nothing changes until they say.
import { useEffect, useRef, useState } from "react";
import { speechChoice, speechConsent } from "../ai/listeningTool.ts";
import { fetchEarly } from "../ai/early.ts";
import { aiHelper, aiLimit, aiSpend } from "../ai/keyStore.ts";
import { makeFilm, type MakeStage } from "../ai/makeFilm.ts";
import type { ClaudeProvider } from "../ai/claude.ts";
import { formatBytes } from "../import/messages.ts";
import { OUT_OF_ROOM, isQuotaError } from "../render/space.ts";
import { setStory, setStoryAnswers } from "../project/project.ts";
import type { StepProps } from "./Editor.tsx";
import { clipRecord } from "./media.ts";
import { Storyboard } from "./Storyboard.tsx";
import { Message } from "./ui/Message.tsx";
import { CrewAtWork, type Crew } from "./CrewAtWork.tsx";
import { Instruction } from "./ui/Say.tsx";
import { StoryQuestions } from "./StoryQuestions.tsx";
import { buildStory, readAnswers, tidyStory } from "./storyQuestions.ts";

type Making = { phase: "idle" } | { phase: "making"; crew: Crew; text: string; fraction: number | null } | { phase: "error"; text: string };

function stageText(s: Exclude<MakeStage, { stage: "still" }>): { crew: Crew; text: string; fraction: number | null } {
  switch (s.stage) {
    case "pictures": return { crew: "camera", text: `Watching your clips: ${s.done + 1} of ${s.total}`, fraction: s.done / s.total };
    case "download": return { crew: "sound", text: s.first ? "Downloading the listening tool. This only happens once" : "Getting the listening tool ready", fraction: s.fraction };
    case "noRoom": return { crew: "sound", text: "There isn't room for the listening tool, so the crew will just look this time", fraction: null };
    case "listening": return { crew: "sound", text: `Listening to your clips: ${s.done + 1} of ${s.total}`, fraction: s.done / s.total };
    case "thinking": return { crew: "editor", text: "Making your film. This takes about half a minute", fraction: null };
  }
}

export function StoryStep(props: StepProps) {
  const { project, edit, goTo, pending, setPending, player, onAiSetup, setBusy } = props;
  const [helper, setHelper] = useState<ClaudeProvider | null | undefined>(undefined);
  const [consent, setConsent] = useState<boolean | null | undefined>(undefined);
  const [downloadSize, setDownloadSize] = useState(0);
  const [making, setMaking] = useState<Making>({ phase: "idle" });
  useEffect(() => {
    setBusy(making.phase === "making");
    return () => setBusy(false);
  }, [making.phase, setBusy]);
  const [money, setMoney] = useState<{ spent: number; limit: number } | null>(null);
  const online = useOnline();
  const abort = useRef<AbortController | null>(null);
  // The stills shown while the crew works, as object URLs: let go of them when done.
  const [stills, setStills] = useState<string[]>([]);
  const stillUrls = useRef<string[]>([]);
  const clearStills = () => {
    for (const u of stillUrls.current) URL.revokeObjectURL(u);
    stillUrls.current = [];
    setStills([]);
  };
  useEffect(() => clearStills, []);

  useEffect(() => {
    void aiHelper().then(setHelper);
    void speechConsent.get().then(setConsent).catch(() => setConsent(null));
    void speechChoice().then((c) => setDownloadSize(c.bytes));
    void Promise.all([aiSpend.get(project.id), aiLimit.get()]).then(([spent, limit]) => setMoney({ spent, limit }));
    return () => abort.current?.abort();
  }, [project.id]);

  const make = async () => {
    if (!helper) return;
    const controller = new AbortController();
    abort.current = controller;
    setPending(null);
    clearStills();
    setMaking({ phase: "making", crew: "camera", text: "Starting", fraction: 0 });
    try {
      // Blanks nobody filled in go as "something", so the AI never sees "___" (backlog B2).
      const result = await makeFilm({ ...project, story: tidyStory(project.story ?? "") }, helper, (id) => clipRecord(id), {
        listen: consent === true,
        onStage: (s) => {
          if (s.stage === "still") {
            const url = URL.createObjectURL(s.jpeg);
            stillUrls.current.push(url);
            setStills([...stillUrls.current]);
          } else setMaking({ phase: "making", ...stageText(s) });
        },
        signal: controller.signal,
      });
      if (result.usage) {
        const spent = await aiSpend.add(project.id, result.usage.costUsd);
        setMoney((m) => (m ? { ...m, spent } : m));
      }
      if (!result.ok) {
        clearStills();
        setMaking({ phase: "error", text: result.message });
        return;
      }
      setMaking({ phase: "idle" });
      clearStills();
      setPending(result.applied);
      // Play the AI's film straight away.
      window.setTimeout(() => void player?.play(0), 300);
    } catch (e) {
      clearStills();
      if (controller.signal.aborted) setMaking({ phase: "idle" });
      else {
        console.error(e);
        setMaking({ phase: "error", text: isQuotaError(e) ? OUT_OF_ROOM : "Something went wrong making your film. Your clips are fine. Try again." });
      }
    }
  };

  if (!project.bin.length) {
    return (
      <section className="panel">
        <h2>Story</h2>
        <p>First, get the clips for your film.</p>
        <button type="button" className="main" onClick={() => goTo("clips")}>Get my clips</button>
      </section>
    );
  }

  if (pending) {
    return (
      <section className="panel" aria-labelledby="ai-film-title" data-testid="ai-film">
        <Instruction>
          <h2 id="ai-film-title">🎬 Here's your film!</h2>
          <p className="status" data-testid="ai-summary">{pending.notes.storySummary}</p>
        </Instruction>
        <Storyboard project={pending.project} notes={pending.notes} clipsVersion={props.clipsVersion}
          onPick={(_, at) => void player?.seek(at).then(() => player?.play())} />
        <div className="actions">
          <button type="button" className="main" onClick={() => {
            const next = pending.project;
            edit(() => next);
            setPending(null);
            goTo("change");
          }}>✅ Use this film</button>
          <button type="button" onClick={() => void make()}>🔄 Try again</button>
          <button type="button" onClick={() => {
            player?.pause();
            setPending(null);
          }}>✏️ Change my story</button>
        </div>
        <p className="note">Using it doesn't stop you changing anything. You can change every part afterwards, or press Undo.</p>
      </section>
    );
  }

  const overLimit = !!money && money.spent >= money.limit;
  const working = making.phase === "making";
  // ✨ Make my film: shown when the story is ready, so there's one thing to do at a time.
  const makeButton = (
    <>
      <div className="actions">
        <button type="button" className="main big" disabled={overLimit || !online} onClick={() => void make()}>
          ✨ Make my film
        </button>
      </div>
      {money && !overLimit ? <p className="note">For grown-ups: this film has used about ${money.spent.toFixed(2)} of its ${money.limit.toFixed(2)} AI limit.</p> : null}
    </>
  );
  return (
    <section className="panel" aria-labelledby="story-title">
      {helper === undefined ? null : helper === null ? (
        <>
          <Instruction>
            <h2 id="story-title">What's your film about?</h2>
          </Instruction>
          <Message live={false}>The AI helper isn't switched on. A grown-up can switch it on, or you can make the film yourself.</Message>
          <div className="actions">
            <button type="button" className="main big" onClick={() => goTo("change")}>Make it myself</button>
            <button type="button" className="quiet" onClick={onAiSetup}>For grown-ups: switch on the AI helper</button>
          </div>
        </>
      ) : (
        <>
          <h2 id="story-title" className="sr-only">Your story</h2>
          {!online && !working ? (
            <Message live={false} testId="offline">The AI helper needs the internet. You can make it yourself now, or come back when you're online.</Message>
          ) : null}
          {overLimit ? <Message kind="problem" live={false}>This film has used up its AI helper money. A grown-up can raise the limit, or you can make it yourself.</Message> : null}
          {making.phase === "error" ? <Message kind="problem">{making.text}</Message> : null}
          {working ? (
            <CrewAtWork crew={making.crew} text={making.text} fraction={making.fraction} stills={stills} onStop={() => abort.current?.abort()} />
          ) : consent === null ? (
            // Asked once, before the questions, so it isn't in the way of them.
            <div className="question-card" data-testid="listen-ask">
              <Instruction>
                <h2>Before you start</h2>
                <p>Can the AI helper listen to what people say in your clips? It needs to download a listening tool once ({formatBytes(downloadSize)}). The sound stays on this computer.</p>
              </Instruction>
              <div className="row">
                <button type="button" className="main" onClick={() => void speechConsent.set(true).then(() => {
                  setConsent(true);
                  void fetchEarly();
                })}>Yes, listen too</button>
                <button type="button" onClick={() => void speechConsent.set(false).then(() => setConsent(false))}>No, just look</button>
              </div>
            </div>
          ) : consent === undefined ? null : (
            <StoryQuestions answers={readAnswers(project.storyAnswers)} story={project.story ?? ""} disabled={false} make={makeButton}
              onAnswers={(a) => edit((p) => setStoryAnswers(p, a, a ? buildStory(a) : p.story ?? ""), "story")}
              onOwn={(text) => edit((p) => setStory({ ...p, storyAnswers: undefined }, text), "story")} />
          )}
          {/* When the AI helper can't help, making it by hand is right here; otherwise it's the bar's Next. */}
          {!working && (!online || overLimit) ? (
            <div className="actions"><button type="button" onClick={() => goTo("change")}>Make it myself</button></div>
          ) : null}
        </>
      )}
    </section>
  );
}

/** Whether the browser thinks it's online (the AI helper needs the internet; nothing else does). */
function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener("online", on);
    window.addEventListener("offline", on);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", on);
    };
  }, []);
  return online;
}
