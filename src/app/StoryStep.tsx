// Step 2: the directors say what their film is about, and the AI helper makes a first
// version of it (SPEC 5). They watch it, then keep it or not. Nothing changes until they say.
import { useEffect, useRef, useState } from "react";
import { speechChoice, speechConsent } from "../ai/analyse.ts";
import { aiHelper, aiLimit, aiSpend } from "../ai/keyStore.ts";
import { makeFilm, type MakeStage } from "../ai/makeFilm.ts";
import type { ClaudeProvider } from "../ai/claude.ts";
import { formatBytes } from "../import/messages.ts";
import { MAX_STORY, setStory } from "../project/project.ts";
import type { StepProps } from "./Editor.tsx";
import { clipRecord } from "./media.ts";
import { AiNotesView } from "./AiNotesView.tsx";
import { Message } from "./ui/Message.tsx";
import { Progress } from "./ui/Progress.tsx";
import { Instruction } from "./ui/Say.tsx";

type Making = { phase: "idle" } | { phase: "making"; text: string; fraction: number | null } | { phase: "error"; text: string };

function stageText(s: MakeStage): { text: string; fraction: number | null } {
  switch (s.stage) {
    case "pictures": return { text: `Watching your clips: ${s.done + 1} of ${s.total}`, fraction: s.done / s.total };
    case "download": return { text: "Getting the listening tool ready (only the first time)", fraction: s.fraction };
    case "listening": return { text: `Listening to your clips: ${s.done + 1} of ${s.total}`, fraction: s.done / s.total };
    case "thinking": return { text: "Making your film. This takes about half a minute", fraction: null };
  }
}

export function StoryStep(props: StepProps) {
  const { project, edit, goTo, pending, setPending, player, onAiSetup } = props;
  const [helper, setHelper] = useState<ClaudeProvider | null | undefined>(undefined);
  const [consent, setConsent] = useState<boolean | null | undefined>(undefined);
  const [downloadSize, setDownloadSize] = useState(0);
  const [making, setMaking] = useState<Making>({ phase: "idle" });
  const [money, setMoney] = useState<{ spent: number; limit: number } | null>(null);
  const abort = useRef<AbortController | null>(null);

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
    setMaking({ phase: "making", text: "Starting", fraction: 0 });
    try {
      const result = await makeFilm(project, helper, (id) => clipRecord(id), {
        listen: consent === true,
        onStage: (s) => setMaking({ phase: "making", ...stageText(s) }),
        signal: controller.signal,
      });
      if (result.usage) {
        const spent = await aiSpend.add(project.id, result.usage.costUsd);
        setMoney((m) => (m ? { ...m, spent } : m));
      }
      if (!result.ok) {
        setMaking({ phase: "error", text: result.message });
        return;
      }
      setMaking({ phase: "idle" });
      setPending(result.applied);
      // Play the AI's film straight away.
      window.setTimeout(() => void player?.play(0), 300);
    } catch (e) {
      if (controller.signal.aborted) setMaking({ phase: "idle" });
      else {
        console.error(e);
        setMaking({ phase: "error", text: "Something went wrong making your film. Your clips are fine. Try again." });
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
          <AiNotesView notes={pending.notes} bin={project.bin} />
        </Instruction>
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
  return (
    <section className="panel" aria-labelledby="story-title">
      <Instruction>
      <h2 id="story-title">What's your film about?</h2>
      <div className="field">
        <label htmlFor="story">Tell the AI helper your story. Who's in it? What happens? How does it end?</label>
        <textarea id="story" rows={5} maxLength={MAX_STORY} value={project.story ?? ""} disabled={making.phase === "making"}
          placeholder="Our teddy goes missing and we search the whole house. We find him hiding in the washing basket!"
          onChange={(e) => edit((p) => setStory(p, e.target.value), "story")} />
        <p className="note">You can leave it empty, and the AI helper will make up the best story it can from your clips.</p>
      </div>
      </Instruction>

      {helper === undefined ? null : helper === null ? (
        <>
          <Message live={false}>The AI helper isn't switched on. A grown-up can switch it on, or you can make the film yourself.</Message>
          <div className="actions">
            <button type="button" className="main big" onClick={() => goTo("change")}>Make it myself</button>
            <button type="button" className="quiet" onClick={onAiSetup}>For grown-ups: switch on the AI helper</button>
          </div>
        </>
      ) : (
        <>
          {consent === null && making.phase !== "making" ? (
            <Message live={false} testId="listen-ask">
              <p>Can the AI helper listen to what people say in your clips? It needs to download a listening tool once ({formatBytes(downloadSize)}). The sound stays on this computer.</p>
              <div className="row">
                <button type="button" onClick={() => void speechConsent.set(true).then(() => setConsent(true))}>Yes, listen too</button>
                <button type="button" onClick={() => void speechConsent.set(false).then(() => setConsent(false))}>No, just look</button>
              </div>
            </Message>
          ) : null}
          {making.phase === "making" ? (
            <Progress testId="making-film" text={`${making.text}…`} fraction={making.fraction} onStop={() => abort.current?.abort()} />
          ) : (
            <div className="actions">
              <button type="button" className="main big" disabled={consent === null || consent === undefined || overLimit} onClick={() => void make()}>
                ✨ Make my film
              </button>
              <button type="button" onClick={() => goTo("change")}>Make it myself</button>
            </div>
          )}
          {making.phase === "error" ? <Message kind="problem">{making.text}</Message> : null}
          {overLimit ? <Message kind="problem" live={false}>This film has used up its AI helper money. A grown-up can raise the limit, or you can make it yourself.</Message> : null}
          {money && !overLimit ? <p className="note">For grown-ups: this film has used about ${money.spent.toFixed(2)} of its ${money.limit.toFixed(2)} AI limit.</p> : null}
        </>
      )}
    </section>
  );
}
