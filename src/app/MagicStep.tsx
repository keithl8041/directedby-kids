// Step 3, Change it: the look, the words and the sound tabs (SPEC 4.3 and 4.4).
import { useEffect, useRef, useState } from "react";
import { TITLE_STYLES, creditsText, isClipShot, isTitle, type CrewRole, type SoundPlacement, type TitleStyle } from "../film/film.ts";
import {
  LOUDER, addSound, addTitle, removeSound, setAllClipVolumes, setClipSettings, setCredits, setFilmFilter, setSound, setTitle, voicesLouder,
} from "../project/project.ts";
import { NOTHING, hasCrew, remember, sameCrew, type Remembered } from "../project/remember.ts";
import { projects, saveSoundFile } from "../project/store.ts";
import { CHOOSABLE_FILTERS, FILTERS } from "../render/filters.ts";
import { TITLE_LOOKS } from "../render/titles.ts";
import { LIBRARY, SOUND_GROUPS, librarySound, soundUrl } from "../sounds/library.ts";
import type { StepProps } from "./Editor.tsx";
import { formatClock, formatLength } from "./format.ts";
import { Message } from "./ui/Message.tsx";

// The whole film's tabs, shown under their tab in Change it (ChangeStep.tsx).
export function LookPanel(props: StepProps) {
  return (
    <div className="whole-tool" role="tabpanel" aria-labelledby="tab-look">
      <Look {...props} only="film" />
    </div>
  );
}

export function WordsPanel(props: StepProps) {
  return (
    <div className="whole-tool" role="tabpanel" aria-labelledby="tab-words">
      <Words {...props} />
    </div>
  );
}

export function SoundsPanel(props: StepProps) {
  return (
    <div className="whole-tool" role="tabpanel" aria-labelledby="tab-sounds">
      <div className="row">
        <button type="button" aria-pressed={voicesLouder(props.project)}
          onClick={() => props.edit((p) => setAllClipVolumes(p, voicesLouder(p) ? 1 : LOUDER))}>
          🔊 Make voices louder
        </button>
        <span className="note">Turns up the sound of every clip.</span>
      </div>
      <Sounds {...props} />
    </div>
  );
}

/** One part's own look, in that part's tools (backlog B18). */
export function PartLook(props: StepProps) {
  return <Look {...props} only="part" />;
}

/** Words used in the other films on this laptop, read once when the words are opened. */
function useRemembered(projectId: string): Remembered {
  const [found, setFound] = useState(NOTHING);
  useEffect(() => {
    let open = true;
    // Only a help: if the films can't be read, there's just nothing to offer.
    projects.all().then((all) => open && setFound(remember(all, projectId)), () => undefined);
    return () => {
      open = false;
    };
  }, [projectId]);
  return found;
}

/** Words to tap instead of typing them again. */
function UsedBefore({ words, value, onPick, label }: { words: string[]; value: string; onPick: (w: string) => void; label: string }) {
  const others = words.filter((w) => w !== value.trim());
  if (!others.length) return null;
  return (
    <div className="field">
      <span className="note">From your other films:</span>
      <div className="choices" role="group" aria-label={label}>
        {others.map((w) => <button key={w} type="button" onClick={() => onPick(w)}>{w}</button>)}
      </div>
    </div>
  );
}

/** Suggestions the browser shows under a text box while typing. */
function Suggestions({ id, words }: { id: string; words: string[] }) {
  return <datalist id={id}>{words.map((w) => <option key={w} value={w} />)}</datalist>;
}

/** One part's words (backlog B18): a caption along the bottom of a clip, or the words of words on their own. */
export function PartWords({ project, edit, selected, select, player }: StepProps) {
  const before = useRemembered(project.id);
  const shot = selected !== null ? project.film.shots[selected] : undefined;
  if (!shot || selected === null) return null;
  if (isTitle(shot)) {
    const setText = (text: string, mergeKey?: string) => {
      edit((p) => setTitle(p, selected, { text }), mergeKey);
      seekTo(project, player, selected);
    };
    return (
      <>
        <TextField id={`card-${selected}`} label="The words" value={shot.text} multiline onChange={(text) => setText(text, `card-text-${shot.id}`)} />
        <UsedBefore label="Words from your other films" words={selected === 0 ? before.openings : before.cards} value={shot.text} onPick={(w) => setText(w)} />
        <span id="part-style" className="label">How they look</span>
        <StylePicker id="part-style" value={shot.style} onChange={(style) => edit((p) => setTitle(p, selected, { style }))} />
      </>
    );
  }
  return (
    <>
      <TextField id="caption" label="Words along the bottom of this part" value={shot.caption ?? ""} list="used-captions" onChange={(caption) => {
        edit((p) => setClipSettings(p, selected, { caption }), `caption-${shot.id}`);
      }} />
      <Suggestions id="used-captions" words={before.captions} />
      <div className="row">
        <button type="button" onClick={() => {
          edit((p) => addTitle(p, selected + 1, "Meanwhile..."));
          select(selected + 1);
          seekTo(project, player, selected + 1);
        }}>＋ Add words after this part</button>
        <span className="note">Words on their own, like “Meanwhile…” or “The next day”.</span>
      </div>
    </>
  );
}

/** Shows the start of part `i` in the player. */
function seekTo(project: StepProps["project"], player: StepProps["player"], i: number) {
  let t = 0;
  for (let k = 0; k < i; k++) {
    const s = project.film.shots[k];
    if (s) t += isTitle(s) ? s.durationSec : (s.outSec - s.inSec) / (s.speed ?? 1);
  }
  void player?.seek(t + 0.05);
}

/** The filter for the whole film, or for the picked part. */
function Look({ project, edit, selected, only }: StepProps & { only: "film" | "part" }) {
  const shot = selected !== null ? project.film.shots[selected] : undefined;
  const clipSelected = !!shot && isClipShot(shot);
  const onPart = only === "part" && clipSelected;
  const current = onPart ? shot.filter : project.film.filter;
  const choose = (id: string | null, strength = current?.strength ?? 0.8) => {
    const filter = id ? { id, strength } : null;
    if (onPart && selected !== null) edit((p) => setClipSettings(p, selected, { filter }), id === current?.id ? `strength-${selected}` : undefined);
    else edit((p) => setFilmFilter(p, filter), id === current?.id ? "strength-film" : undefined);
  };
  return (
    <>
      <div className="field">
        <span id="filter-label" className="label">Filter</span>
        <div className="choices" role="group" aria-labelledby="filter-label">
          <button type="button" aria-pressed={!current} onClick={() => choose(null)}>{onPart ? "Same as the film" : "No filter"}</button>
          {CHOOSABLE_FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={current?.id === f.id} onClick={() => choose(f.id)}>{f.name}</button>
          ))}
        </div>
      </div>
      {current ? (
        <div className="field">
          <label htmlFor="strength">How strong: {Math.round(current.strength * 100)}%</label>
          <input id="strength" type="range" min={0.1} max={1} step={0.05} value={current.strength} onChange={(e) => choose(current.id, Number(e.target.value))} />
        </div>
      ) : null}
      <p className="note">{FILTERS.length - 1} filters. Camera filters can't be taken off, so adding one on top may look muddy. Watch the picture to check.</p>
    </>
  );
}

function StylePicker({ value, onChange, id }: { value: TitleStyle; onChange: (s: TitleStyle) => void; id: string }) {
  return (
    <div className="choices" role="group" aria-labelledby={id}>
      {TITLE_STYLES.map((s) => (
        <button key={s} type="button" aria-pressed={value === s} onClick={() => onChange(s)}>{TITLE_LOOKS[s].name}</button>
      ))}
    </div>
  );
}

/** A text box that saves as you type, with typing joined into one undo step. */
function TextField({ id, label, value, onChange, multiline, list, max = 120 }: { id: string; label: string; value: string; onChange: (v: string) => void; multiline?: boolean; list?: string; max?: number }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {multiline
        ? <textarea id={id} rows={2} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />
        : <input id={id} type="text" list={list} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

function Words({ project, edit, player }: StepProps) {
  const shots = project.film.shots;
  const opening = shots[0] && isTitle(shots[0]) ? shots[0] : null;
  const credits = project.film.credits ?? { show: true, names: "", style: "bold" as const };
  const cards = shots.map((s, i) => ({ s, i })).filter(({ s, i }) => isTitle(s) && !(i === 0 && opening));
  const show = (i: number) => seekTo(project, player, i);
  const before = useRemembered(project.id);
  const last = before.credits;
  return (
    <>
      <h3>Opening title</h3>
      {opening ? (
        <>
          <TextField id="opening" label="Title" value={opening.text} multiline onChange={(text) => {
            edit((p) => setTitle(p, 0, { text }), "opening-text");
            show(0);
          }} />
          <UsedBefore label="Titles from your other films" words={before.openings} value={opening.text} onPick={(text) => {
            edit((p) => setTitle(p, 0, { text }));
            show(0);
          }} />
          <span id="opening-style" className="label">How it looks</span>
          <StylePicker id="opening-style" value={opening.style} onChange={(style) => {
            edit((p) => setTitle(p, 0, { style }));
            show(0);
          }} />
        </>
      ) : (
        <button type="button" onClick={() => {
          edit((p) => addTitle(p, 0, project.name, "fun"));
          show(0);
        }}>＋ Add an opening title</button>
      )}

      <h3>Words on their own</h3>
      <p className="note">Like “Meanwhile…” or “The next day”. To put them after a part, tap the part, then 🔤 Words.</p>
      {cards.map(({ s, i }) => isTitle(s) ? (
        <div key={s.id ?? i} className="panel">
          <TextField id={`card-${i}`} label={`Part ${i + 1}`} value={s.text} multiline onChange={(text) => {
            edit((p) => setTitle(p, i, { text }), `card-text-${s.id}`);
            show(i);
          }} />
          <UsedBefore label={`Words from your other films, for part ${i + 1}`} words={before.cards} value={s.text} onPick={(text) => {
            edit((p) => setTitle(p, i, { text }));
            show(i);
          }} />
          <span id={`card-style-${i}`} className="sr-only">Style</span>
          <StylePicker id={`card-style-${i}`} value={s.style} onChange={(style) => edit((p) => setTitle(p, i, { style }))} />
        </div>
      ) : null)}
      <button type="button" onClick={() => {
        edit((p) => addTitle(p, shots.length, "Meanwhile..."));
        show(shots.length);
      }}>＋ Add words at the end</button>

      <h3>Directed by</h3>
      {credits.show ? (
        <>
          {last && !hasCrew(credits) ? (
            <div className="field">
              <button type="button" onClick={() => edit((p) => setCredits(p, { names: last.names, roles: last.roles ?? [], style: last.style }))}>
                👋 Same people as last time
              </button>
              <p className="note">{creditsText(last).split("\n").slice(1).filter(Boolean).join(" · ")}</p>
            </div>
          ) : null}
          {last && hasCrew(credits) && sameCrew(credits, last) ? (
            <div className="row">
              <span className="note">These are the same people as last time.</span>
              <button type="button" className="quiet" onClick={() => edit((p) => setCredits(p, { names: "", roles: [] }))}>Different people this time</button>
            </div>
          ) : null}
          <TextField id="names" list="used-names" label="Directors' names (first names or made-up director names)" max={80} value={credits.names}
            onChange={(names) => edit((p) => setCredits(p, { names }), "credits-names")} />
          <p className="note">Leave it empty and it says “Directed by kids”. Names stay on this computer.</p>
          <Suggestions id="used-names" words={before.names} />
          <Suggestions id="used-jobs" words={before.jobs} />
          <Crew roles={credits.roles ?? []} onChange={(roles) => edit((p) => setCredits(p, { roles }), "credits-roles")} />
          <span id="credits-style" className="label">How the end card looks</span>
          <StylePicker id="credits-style" value={credits.style} onChange={(style) => edit((p) => setCredits(p, { style }))} />
          <div className="row">
            <button type="button" onClick={() => void player?.seek(Math.max(0, (player?.duration ?? 0) - 1))}>Show the end card</button>
            <button type="button" className="quiet" onClick={() => edit((p) => setCredits(p, { show: false }))}>Take the end card off</button>
          </div>
        </>
      ) : <button type="button" onClick={() => edit((p) => setCredits(p, { show: true }))}>＋ Put the “Directed by” card back</button>}
    </>
  );
}

/** The jobs children usually share out. A last one they can name themselves. */
const CREW_ROLES: { role: string; icon: string }[] = [
  { role: "Camera", icon: "🎥" },
  { role: "Sound", icon: "🎧" },
  { role: "Starring", icon: "⭐" },
  { role: "Editor", icon: "✂" },
];

/** The film crew for the end card (backlog B6): who did each job. Never sent to the AI. */
function Crew({ roles, onChange }: { roles: CrewRole[]; onChange: (roles: CrewRole[]) => void }) {
  const namesFor = (role: string) => roles.find((r) => r.role === role)?.names ?? "";
  const custom = roles.find((r) => !CREW_ROLES.some((c) => c.role === r.role)) ?? { role: "", names: "" };
  const set = (role: string, names: string) => {
    const next = [...roles.filter((r) => r.role !== role), { role, names }];
    // Keep the usual jobs in their order, then the one they named.
    next.sort((a, b) => order(a.role) - order(b.role));
    onChange(next);
  };
  const order = (role: string) => {
    const i = CREW_ROLES.findIndex((c) => c.role === role);
    return i < 0 ? CREW_ROLES.length : i;
  };
  const setCustom = (change: Partial<CrewRole>) => {
    const next = { ...custom, ...change };
    onChange([...roles.filter((r) => CREW_ROLES.some((c) => c.role === r.role)), next]);
  };
  return (
    <details className="field crew-roles" open={roles.some((r) => r.names.trim())}>
      <summary>The film crew (if you like)</summary>
      <p className="note">Who did each job? They go on the end card. One name can do lots of jobs.</p>
      {CREW_ROLES.map((c) => (
        <div key={c.role} className="field">
          <label htmlFor={`role-${c.role}`}>{c.icon} {c.role}</label>
          <input id={`role-${c.role}`} type="text" list="used-names" maxLength={80} value={namesFor(c.role)} onChange={(e) => set(c.role, e.target.value)} />
        </div>
      ))}
      <div className="field">
        <label htmlFor="role-own">Another job</label>
        <div className="row">
          <input id="role-own" type="text" list="used-jobs" maxLength={24} placeholder="Snacks" value={custom.role} onChange={(e) => setCustom({ role: e.target.value })} />
          <label className="sr-only" htmlFor="role-own-names">Who did it</label>
          <input id="role-own-names" type="text" list="used-names" maxLength={80} placeholder="Who did it" value={custom.names} onChange={(e) => setCustom({ names: e.target.value })} />
        </div>
      </div>
    </details>
  );
}

function soundName(p: SoundPlacement): string {
  if (p.source.kind === "library") return librarySound(p.source.soundId)?.name ?? "Sound";
  if (p.source.kind === "music") return `🎵 ${p.source.name}`;
  return "🎤 Voiceover";
}

/** Plays a library sound once, stopping any other. */
const listen = (() => {
  let audio: HTMLAudioElement | null = null;
  return (url: string) => {
    audio?.pause();
    audio = new Audio(url);
    void audio.play().catch(() => undefined);
  };
})();

function Sounds(props: StepProps) {
  const { project, edit, time, player } = props;
  const placed = project.film.sounds ?? [];
  const [problem, setProblem] = useState<string | null>(null);
  const add = (p: Omit<SoundPlacement, "id">) => edit((x) => addSound(x, p));

  const ownMusic = async (file: File) => {
    setProblem(null);
    try {
      const ctx = new AudioContext();
      const buffer = await ctx.decodeAudioData(await file.arrayBuffer()).finally(() => void ctx.close());
      const ext = file.name.split(".").pop() ?? "audio";
      const storedName = await saveSoundFile(file, ext);
      add({ source: { kind: "music", storedName, name: file.name.replace(/\.[^.]+$/, "").slice(0, 40) }, music: true, atSec: time, durationSec: buffer.duration, volume: 0.8 });
    } catch {
      setProblem("This laptop can't play that file. Try an MP3, WAV or M4A file.");
    }
  };

  return (
    <>
      <Voiceover {...props} />

      <h3>Sound effects</h3>
      <p className="note">Press ＋ to add a sound at {formatClock(time)}, where the playhead is.</p>
      {SOUND_GROUPS.map((g) => (
        <div key={g} className="field">
          <span className="label">{g}</span>
          <div className="choices">
            {LIBRARY.filter((s) => s.group === g).map((s) => (
              <span key={s.id} className="sound-chip">
                <button type="button" aria-label={`Listen to ${s.name}`} onClick={() => listen(soundUrl(s.id))}>▶</button>
                <button type="button" onClick={() => add({ source: { kind: "library", soundId: s.id }, atSec: time, durationSec: s.durationSec, volume: 1 })}>＋ {s.name}</button>
              </span>
            ))}
          </div>
        </div>
      ))}

      <h3>Music</h3>
      <div className="choices">
        {LIBRARY.filter((s) => s.group === "Music").map((s) => (
          <span key={s.id} className="sound-chip">
            <button type="button" aria-label={`Listen to ${s.name}`} onClick={() => listen(soundUrl(s.id))}>▶</button>
            <button type="button" onClick={() => add({ source: { kind: "library", soundId: s.id }, music: true, atSec: time, durationSec: s.durationSec, volume: 0.8 })}>＋ {s.name}</button>
          </span>
        ))}
        <label className="button">
          📁 Use my own music
          <input className="sr-only" type="file" accept="audio/*,.mp3,.wav,.m4a" data-testid="music-file" onChange={(e) => {
            const f = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (f) void ownMusic(f);
          }} />
        </label>
      </div>
      {problem ? <Message kind="problem">{problem}</Message> : null}

      <h3>In your film</h3>
      {placed.length === 0 ? <p className="note">No sounds added yet.</p> : (
        <ul className="sound-list" data-testid="placed-sounds">
          {[...placed].sort((a, b) => a.atSec - b.atSec).map((s) => (
            <li key={s.id}>
              <span className="sound-name">{soundName(s)}</span>
              <span className="note">at {formatClock(s.atSec)}, {formatLength(s.durationSec)}</span>
              <button type="button" className="quiet" onClick={() => void player?.seek(s.atSec)}>Go there</button>
              <button type="button" onClick={() => edit((p) => setSound(p, s.id, { atSec: time }))}>Move to {formatClock(time)}</button>
              <label className="sr-only" htmlFor={`vol-${s.id}`}>Loudness of {soundName(s)}</label>
              <input id={`vol-${s.id}`} type="range" min={0} max={2} step={0.05} value={s.volume} onChange={(e) => edit((p) => setSound(p, s.id, { volume: Number(e.target.value) }), `sound-vol-${s.id}`)} />
              <button type="button" className="danger" onClick={() => edit((p) => removeSound(p, s.id))}>Delete</button>
            </li>
          ))}
        </ul>
      )}
      <p className="note">Music gets quieter by itself while you talk over the film.</p>
    </>
  );
}

type Recording = { phase: "idle" } | { phase: "counting"; n: number } | { phase: "recording"; from: number } | { phase: "saving" };

/** Voiceover (SPEC 4.4): talk while the film plays, after a 3-2-1 countdown. Easy to try again. */
function Voiceover({ project, edit, time, player }: StepProps) {
  const [rec, setRec] = useState<Recording>({ phase: "idle" });
  const [problem, setProblem] = useState<string | null>(null);
  const [lastTake, setLastTake] = useState<{ id: string; atSec: number } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef(0);

  useEffect(() => () => {
    clearInterval(timer.current);
    recorder.current?.state === "recording" && recorder.current.stop();
    stream.current?.getTracks().forEach((t) => t.stop());
  }, []);

  // The newest voiceover in the film is the one "Try again" replaces.
  useEffect(() => {
    if (lastTake && !(project.film.sounds ?? []).some((s) => s.id === lastTake.id)) setLastTake(null);
  }, [project, lastTake]);

  const start = async (from: number, replacing?: string) => {
    setProblem(null);
    try {
      stream.current ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      setProblem("We can't hear the microphone. Check the browser is allowed to use it, then try again.");
      return;
    }
    player?.pause();
    await player?.seek(from);
    let n = 3;
    setRec({ phase: "counting", n });
    timer.current = window.setInterval(() => {
      n -= 1;
      if (n > 0) return setRec({ phase: "counting", n });
      clearInterval(timer.current);
      begin(from, replacing);
    }, 1000);
  };

  const begin = (from: number, replacing?: string) => {
    const s = stream.current;
    if (!s) return;
    const chunks: Blob[] = [];
    const type = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
    const r = new MediaRecorder(s, type ? { mimeType: type } : undefined);
    recorder.current = r;
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = async () => {
      setRec({ phase: "saving" });
      try {
        const blob = new Blob(chunks, { type: r.mimeType || "audio/webm" });
        const ctx = new AudioContext();
        const buffer = await ctx.decodeAudioData(await blob.arrayBuffer()).finally(() => void ctx.close());
        if (buffer.duration < 0.2) throw new Error("too short");
        const storedName = await saveSoundFile(blob, "webm");
        let id = "";
        edit((p) => {
          const base = replacing ? removeSound(p, replacing) : p;
          const next = addSound(base, { source: { kind: "voiceover", storedName }, atSec: from, durationSec: buffer.duration, volume: 1 });
          id = next.film.sounds?.at(-1)?.id ?? "";
          return next;
        });
        setLastTake({ id, atSec: from });
      } catch {
        setProblem("That recording didn't work. Try again.");
      }
      setRec({ phase: "idle" });
    };
    r.start();
    setRec({ phase: "recording", from });
    void player?.play(from);
  };

  const stop = () => {
    player?.pause();
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  // Stop when the film reaches the end.
  useEffect(() => {
    if (rec.phase === "recording" && player && !player.playing && time >= player.duration - 0.05) stop();
  });

  return (
    <div className="field" data-testid="voiceover" data-phase={rec.phase}>
      <h3>🎤 Talk over your film</h3>
      {rec.phase === "counting" ? <p className="countdown" aria-live="assertive">{rec.n}</p> : null}
      {rec.phase === "recording" ? (
        <p className="row"><span className="recording" role="status">● Recording…</span> <button type="button" className="main" onClick={stop}>■ Stop</button></p>
      ) : null}
      {rec.phase === "saving" ? <p role="status">Saving…</p> : null}
      {rec.phase === "idle" ? (
        <div className="row">
          <button type="button" className="main" onClick={() => void start(time)}>● Record from {formatClock(time)}</button>
          {lastTake ? <button type="button" onClick={() => void start(lastTake.atSec, lastTake.id)}>Try that again</button> : null}
        </div>
      ) : null}
      <p className="note">Press record, wait for 3, 2, 1, then talk while your film plays. Press Stop when you're done.</p>
      {problem ? <Message kind="problem">{problem}</Message> : null}
    </div>
  );
}

