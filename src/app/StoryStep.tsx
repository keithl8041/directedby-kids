// Step 2: the AI helper watches the clips and pitches three stories they could tell (backlog
// B27). The directors pick one, change it, or tell their own, and the AI helper makes a first
// version of the film (SPEC 5). They watch it, then keep it or not. Nothing changes until they say.
import { useEffect, useRef, useState } from "react";
import { speechChoice, speechConsent } from "../ai/listeningTool.ts";
import { fetchEarly } from "../ai/early.ts";
import { aiHelper, aiLimit, aiSpend } from "../ai/keyStore.ts";
import { makeFilm, makePitches, type MakeStage } from "../ai/makeFilm.ts";
import { MOODS, type MoodId } from "../ai/pitches.ts";
import type { ClaudeProvider } from "../ai/claude.ts";
import { formatBytes } from "../import/messages.ts";
import { OUT_OF_ROOM, isQuotaError } from "../render/space.ts";
import { pickPitch, pitchesFresh, setPitches, setStory, tidyStory, takeAiFilm } from "../project/project.ts";
import { planStory } from "../project/plan.ts";
import type { StepProps } from "./Editor.tsx";
import { clipRecord } from "./media.ts";
import { PictureCheck } from "./PictureCheck.tsx";
import type { Still } from "../ai/prompt.ts";
import { Storyboard } from "./Storyboard.tsx";
import { Message } from "./ui/Message.tsx";
import { CrewAtWork, type Crew } from "./CrewAtWork.tsx";
import { Instruction } from "./ui/Say.tsx";
import { PitchCards, StoryBox } from "./StoryPick.tsx";

type Making = { phase: "idle" } | { phase: "making"; crew: Crew; text: string; fraction: number | null } | { phase: "error"; text: string };

/** What the Story step shows, one thing at a time: watch the clips, pick a story, or the story to change. */
type View = "start" | "pick" | "story";

function stageText(s: Exclude<MakeStage, { stage: "still" }>): { crew: Crew; text: string; fraction: number | null } {
  switch (s.stage) {
    case "pictures": return { crew: "camera", text: `Watching your clips: ${s.done + 1} of ${s.total}`, fraction: s.done / s.total };
    case "download": return { crew: "sound", text: s.first ? "Downloading the listening tool. This only happens once" : "Getting the listening tool ready", fraction: s.fraction };
    case "noRoom": return { crew: "sound", text: "There isn't room for the listening tool, so the crew will just look this time", fraction: null };
    case "listening": return { crew: "sound", text: `Listening to your clips: ${s.done + 1} of ${s.total}`, fraction: s.done / s.total };
    case "thinking": return s.for === "pitches"
      ? { crew: "editor", text: "Thinking up stories from your clips", fraction: null }
      : { crew: "editor", text: "Making your film. This takes about half a minute", fraction: null };
  }
}

export function StoryStep(props: StepProps) {
  const { project, edit, goTo, pending, setPending, player, onAiSetup, setBusy } = props;
  const [helper, setHelper] = useState<ClaudeProvider | null | undefined>(undefined);
  const [consent, setConsent] = useState<boolean | null | undefined>(undefined);
  const [downloadSize, setDownloadSize] = useState(0);
  const [making, setMaking] = useState<Making>({ phase: "idle" });
  const fresh = pitchesFresh(project);
  const [view, setView] = useState<View>(() =>
    fresh && project.pitches?.picked !== undefined ? "story" : fresh ? "pick" : project.story?.trim() ? "story" : "start");
  useEffect(() => {
    setBusy(making.phase === "making");
    return () => setBusy(false);
  }, [making.phase, setBusy]);
  const [money, setMoney] = useState<{ spent: number; limit: number } | null>(null);
  const online = useOnline();
  /** The pictures waiting for a grown-up to check, before the first send on this laptop. */
  const [checking, setChecking] = useState<{ pictures: Still[]; send: (removed: ReadonlySet<number>) => void } | null>(null);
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

  const spend = async (usage: { costUsd: number } | null) => {
    if (!usage) return;
    const spent = await aiSpend.add(project.id, usage.costUsd);
    setMoney((m) => (m ? { ...m, spent } : m));
  };

  /** Runs the crew: watching, listening, then the AI. Stop, errors and the pictures are handled the same for both jobs. */
  const runCrew = async (job: (h: ClaudeProvider, options: Parameters<typeof makeFilm>[3]) => Promise<void>) => {
    if (!helper) return;
    const controller = new AbortController();
    abort.current = controller;
    setPending(null);
    clearStills();
    setMaking({ phase: "making", crew: "camera", text: "Starting", fraction: 0 });
    try {
      await job(helper, {
        listen: consent === true,
        onStage: (s) => {
          if (s.stage === "still") {
            const url = URL.createObjectURL(s.jpeg);
            stillUrls.current.push(url);
            setStills([...stillUrls.current]);
          } else setMaking({ phase: "making", ...stageText(s) });
        },
        checkPictures: (pictures) => new Promise((resolve, reject) => {
          controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true });
          setChecking({ pictures, send: (removed) => {
            setChecking(null);
            resolve(removed);
          } });
        }),
        signal: controller.signal,
      });
    } catch (e) {
      if (controller.signal.aborted) setMaking({ phase: "idle" });
      else {
        console.error(e);
        setMaking({ phase: "error", text: isQuotaError(e) ? OUT_OF_ROOM : "Something went wrong. Your clips are fine. Try again." });
      }
    } finally {
      setChecking(null);
      clearStills();
    }
  };

  /** ✨ Watch my clips, or 3 more: the AI helper pitches stories from the clips. */
  const pitch = (mood: MoodId) => runCrew(async (h, options) => {
    const ask = { mood: MOODS.find((m) => m.id === mood)?.ask ?? "", avoid: fresh ? (project.pitches?.list ?? []).map((p) => p.title) : [] };
    const result = await makePitches(project, h, (id) => clipRecord(id), ask, options);
    await spend(result.usage);
    if (!result.ok) {
      setMaking({ phase: "error", text: result.message });
      return;
    }
    edit((p) => setPitches(p, result.pitches));
    setMaking({ phase: "idle" });
    setView("pick");
  });

  const make = () => runCrew(async (h, options) => {
    // Blanks nobody filled in go as "something", so the AI never sees "___" (backlog B2).
    const result = await makeFilm({ ...project, story: tidyStory(project.story ?? "") }, h, (id) => clipRecord(id), options);
    await spend(result.usage);
    if (!result.ok) {
      setMaking({ phase: "error", text: result.message });
      return;
    }
    setMaking({ phase: "idle" });
    setPending(result.applied);
    // Play the AI's film straight away.
    window.setTimeout(() => void player?.play(0), 300);
  });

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
            edit((p) => takeAiFilm(p, next));
            setPending(null);
            goTo("change");
          }}>✅ Use this film</button>
          <button type="button" onClick={() => void make()}>🔄 Try again</button>
          <button type="button" onClick={() => {
            player?.pause();
            setPending(null);
            setView("story");
          }}>✏️ Change my story</button>
        </div>
        <p className="note">Using it doesn't stop you changing anything. You can change every part afterwards, or press Undo.</p>
      </section>
    );
  }

  const overLimit = !!money && money.spent >= money.limit;
  const working = making.phase === "making";
  const picked = fresh && project.pitches?.picked !== undefined ? project.pitches.list[project.pitches.picked] : undefined;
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
            <h2 id="story-title">Your clips are ready!</h2>
            <p>Now put them in order. Then add words, music and sounds.</p>
          </Instruction>
          <div className="actions">
            <button type="button" className="main big" onClick={() => goTo("change")}>Make it myself</button>
            <button type="button" className="quiet" onClick={onAiSetup}>For grown-ups: switch on the AI helper</button>
          </div>
          <p className="note">The AI helper is a computer program that can suggest stories. You can make a great film without it.</p>
        </>
      ) : (
        <>
          <h2 id="story-title" className="sr-only">Your story</h2>
          {!online && !working ? (
            <Message live={false} testId="offline">The AI helper needs the internet. You can make it yourself now, or come back when you're online.</Message>
          ) : null}
          {overLimit ? <Message kind="problem" live={false}>This film has used up its AI helper money. A grown-up can raise the limit, or you can make it yourself.</Message> : null}
          {making.phase === "error" ? <Message kind="problem">{making.text}</Message> : null}
          {checking ? (
            <PictureCheck pictures={checking.pictures} onSend={checking.send} onStop={() => abort.current?.abort()} />
          ) : working ? (
            <CrewAtWork crew={making.crew} text={making.text} fraction={making.fraction} stills={stills} onStop={() => abort.current?.abort()} />
          ) : consent === null ? (
            // Asked once, before the crew first watches, so it isn't in the way later.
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
          ) : consent === undefined ? null : view === "pick" && fresh && project.pitches ? (
            <PitchCards pitches={project.pitches.list} picked={project.pitches.picked} clipsVersion={props.clipsVersion}
              onPick={(i) => {
                edit((p) => pickPitch(p, i));
                setView("story");
              }}
              onMore={(mood) => void pitch(mood)}
              onOwn={() => {
                edit((p) => setStory(p.pitches ? { ...p, pitches: { ...p.pitches, picked: undefined } } : p, ""));
                setView("story");
              }} />
          ) : view === "story" ? (
            <StoryBox story={project.story ?? ""} make={makeButton}
              heading={picked ? <><span aria-hidden="true">{picked.emoji}</span> {picked.title}</> : "✏️ Tell your own story"}
              onStory={(text) => edit((p) => setStory(p, text), "story")}>
              {fresh
                ? <button type="button" className="quiet" onClick={() => setView("pick")}>← Pick a different story</button>
                : <button type="button" className="quiet" disabled={overLimit || !online} onClick={() => void pitch("any")}>✨ Watch my clips for story ideas</button>}
            </StoryBox>
          ) : (
            <div className="question-card" data-testid="watch-ask">
              <Instruction>
                <h2>Let's see what you filmed!</h2>
                <p>The AI helper watches your clips. Then it thinks up three stories they could tell, and you pick one.</p>
                <p className="note">The AI helper is a computer program, not a person. It can get things wrong. You're the director.</p>
              </Instruction>
              {project.pitches?.list.length && !fresh ? <p className="note">Your clips have changed, so the AI helper will watch them again.</p> : null}
              <div className="actions">
                <button type="button" className="main big" disabled={overLimit || !online} onClick={() => void pitch("any")}>✨ Watch my clips</button>
              </div>
              {money && !overLimit ? <p className="note">For grown-ups: this film has used about ${money.spent.toFixed(2)} of its ${money.limit.toFixed(2)} AI limit.</p> : null}
              <div className="row">
                {project.plan && planStory(project.plan) ? (
                  <button type="button" onClick={() => {
                    const story = planStory(project.plan ?? { parts: [] });
                    edit((p) => setStory(p, story));
                    setView("story");
                  }}>📝 Use the story from my plan</button>
                ) : null}
                <button type="button" className="quiet" onClick={() => setView("story")}>✏️ I'll tell my own story</button>
              </div>
            </div>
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
