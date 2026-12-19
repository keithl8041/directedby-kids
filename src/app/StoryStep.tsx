// Step 2: the directors say what their film is about, and the AI helper makes a first
// version of it (SPEC 5). They watch it, then keep it or not. Nothing changes until they say.
import { useEffect, useRef, useState } from "react";
import { speechChoice, speechConsent } from "../ai/analyse.ts";
import { aiHelper, aiLimit, aiSpend } from "../ai/keyStore.ts";
import { makeFilm, type MakeStage } from "../ai/makeFilm.ts";
import type { ClaudeProvider } from "../ai/claude.ts";
import { formatBytes } from "../import/messages.ts";
import { OUT_OF_ROOM, isQuotaError } from "../render/space.ts";
import { MAX_STORY, setStory } from "../project/project.ts";
import type { StepProps } from "./Editor.tsx";
import { clipRecord } from "./media.ts";
import { Storyboard } from "./Storyboard.tsx";
import { Message } from "./ui/Message.tsx";
import { CrewAtWork, type Crew } from "./CrewAtWork.tsx";
import { Instruction } from "./ui/Say.tsx";
import { BLANK, STARTERS, nextBlank, pickPattern, surprise, tidyStory, type Starter } from "./storyStarters.ts";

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
  const box = useRef<HTMLTextAreaElement>(null);
  // Puts the cursor on the next ___ so it can be typed over.
  const selectBlankNow = (text: string, from: number) => {
    const el = box.current;
    if (!el) return;
    const at = nextBlank(text, from);
    el.focus();
    if (at) el.setSelectionRange(at.start, at.end);
  };
  // The same, once the box shows new text.
  const selectBlank = (text: string, from: number) => requestAnimationFrame(() => selectBlankNow(text, from));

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
  return (
    <section className="panel" aria-labelledby="story-title">
      <Instruction>
        <h2 id="story-title">What's your film about?</h2>
        <label htmlFor="story">Tell the AI helper your story. Who's in it? What happens? How does it end?</label>
      </Instruction>
      <StoryStarters disabled={making.phase === "making"} onPick={(text) => {
        edit((p) => setStory(p, text));
        selectBlank(text, 0);
      }} />
      <div className="field">
        <textarea id="story" ref={box} rows={4} maxLength={MAX_STORY} value={project.story ?? ""} disabled={making.phase === "making"}
          placeholder="Our teddy goes missing and we search the whole house. We find him hiding in the washing basket!"
          onChange={(e) => edit((p) => setStory(p, e.target.value), "story")} />
        {(project.story ?? "").includes(BLANK) ? (
          <div className="row">
            <button type="button" onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectBlankNow(box.current?.value ?? "", box.current?.selectionEnd ?? 0)}>✏️ Fill in the next blank</button>
            <span className="note">Change each ___ to your own words.</span>
          </div>
        ) : null}
        <p className="note">You can leave it empty, and the AI helper will make up the best story it can from your clips.</p>
      </div>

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
          {!online && making.phase !== "making" ? (
            <Message live={false} testId="offline">The AI helper needs the internet. You can make it yourself now, or come back when you're online.</Message>
          ) : null}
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
            <CrewAtWork crew={making.crew} text={making.text} fraction={making.fraction} stills={stills} onStop={() => abort.current?.abort()} />
          ) : (
            <div className="actions">
              <button type="button" className="main big" disabled={consent === null || consent === undefined || overLimit || !online} onClick={() => void make()}>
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

/** Picture cards that start a story off (backlog B2). */
function StoryStarters({ onPick, disabled }: { onPick: (text: string) => void; disabled: boolean }) {
  const pick = (starter: Starter) => onPick(pickPattern(starter));
  return (
    <div className="field">
      <span className="label" id="starters-label">Stuck? Pick a kind of story to start you off:</span>
      <div className="starters" role="group" aria-labelledby="starters-label">
        {STARTERS.map((st) => (
          <button key={st.id} type="button" className="starter" disabled={disabled} onClick={() => pick(st)}>
            <span className="starter-icon" aria-hidden="true">{st.icon}</span> {st.name}
          </button>
        ))}
        <button type="button" className="starter" disabled={disabled} onClick={() => pick(surprise())}>
          <span className="starter-icon" aria-hidden="true">🎲</span> Surprise me
        </button>
      </div>
    </div>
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
