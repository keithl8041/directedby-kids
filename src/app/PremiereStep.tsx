// Step 4: Make My Movie, watch it full screen, and save the MP4 (SPEC 3 and 4.6).
import { useEffect, useMemo, useRef, useState } from "react";
import { FILM_SHAPES, filmSize, isClipShot, suggestShape, timeline, type FilmShape } from "../film/film.ts";
import { movieFileName, nameAfterStory, setShape, type Project } from "../project/project.ts";
import type { ExportClip, ExportTarget } from "../render/export-types.ts";
import { NO_ROOM, fitsInMemory } from "../render/space.ts";
import { NoRoomError, clearExports, exportFilm, exportedFile, type ExportHandle } from "../render/exporter.ts";
import type { StepProps } from "./Editor.tsx";
import { formatClock } from "./format.ts";
import { clipFile, clipRecord, soundBlob } from "./media.ts";
import { Message } from "./ui/Message.tsx";
import { Progress } from "./ui/Progress.tsx";
import { Instruction } from "./ui/Say.tsx";
import { level, useSupport } from "./support.ts";
import { MissingList } from "./ui/MissingList.tsx";
import { lowPower, rememberSlow } from "../power.ts";
import { PremiereShow } from "./PremiereShow.tsx";
import { ShareMovie, asFile } from "./ShareMovie.tsx";

const SHAPE_NAMES: Record<FilmShape, string> = {
  "16:9": "Wide (like TV)",
  "9:16": "Tall (like a phone)",
  "4:3": "Classic",
  "1:1": "Square",
};

type Making =
  | { phase: "idle" }
  | { phase: "making"; fraction: number; stage: string; film: Project["film"] }
  /** The browser's storage couldn't take the film and it's too long to make in memory: ask where to save it. */
  | { phase: "choose-file" }
  | { phase: "done"; url: string; file: Blob; note: string | null; film: Project["film"]; savedAs: string | null }
  | { phase: "error"; message: string };

type SaveFilePicker = (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<FileSystemFileHandle>;

export function PremiereStep({ project, edit, player, visible, onRemake }: StepProps & {
  visible: boolean;
  /** Tells the editor whether the finished film is out of date, so the other steps can say so. */
  onRemake: (needed: boolean) => void;
}) {
  const [making, setMaking] = useState<Making>({ phase: "idle" });
  const support = useSupport();
  const [showing, setShowing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const handle = useRef<ExportHandle | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const plan = timeline(project.film);
  const suggested = suggestShape(project.bin);
  const missing = project.film.shots.some((s) => isClipShot(s) && !clipRecord(s.clipId));

  // Whether the film has changed since the one that's made, or being made. Undoing the change counts as no change.
  const madeFilm = making.phase === "done" || making.phase === "making" ? making.film : null;
  const changed = useMemo(
    () => !!madeFilm && madeFilm !== project.film && JSON.stringify(madeFilm) !== JSON.stringify(project.film),
    [madeFilm, project.film],
  );
  const changedSince = making.phase === "done" && changed;
  useEffect(() => onRemake(changedSince), [onRemake, changedSince]);

  useEffect(() => {
    if (visible) player?.pause();
  }, [visible, player]);

  useEffect(() => {
    // Films made earlier in another visit have already been offered for saving. Clear them to free the space.
    void clearExports();
    return () => handle.current?.cancel();
  }, []);

  useEffect(() => {
    if (making.phase !== "making") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [making.phase]);

  useEffect(() => () => {
    if (making.phase === "done") URL.revokeObjectURL(making.url);
  }, [making]);

  const make = () => {
    // Without file writing in workers, go straight to another way of saving (backlog B10).
    if (support && !support.syncFiles) fallBack();
    else run({ kind: "storage" });
  };

  /** When the browser's storage is full or broken: memory for a short film, or a file the grown-up picks. */
  const fallBack = () => {
    const { width, height } = filmSize(project.film.shape, lowPower());
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    if (fitsInMemory(timeline(project.film).durationSec, width, height, memory ?? 4)) run({ kind: "memory" });
    else if ("showSaveFilePicker" in window) setMaking({ phase: "choose-file" });
    else setMaking({ phase: "error", message: NO_ROOM });
  };

  const chooseFile = async () => {
    try {
      const picker = (window as unknown as { showSaveFilePicker: SaveFilePicker }).showSaveFilePicker;
      const file = await picker({ suggestedName: fileName, types: [{ description: "Film", accept: { "video/mp4": [".mp4"] } }] });
      nameFilm();
      run({ kind: "file", handle: file });
    } catch {
      // Closed without choosing: stay here, so they can try again.
    }
  };

  const run = (target: ExportTarget) => {
    const clips: ExportClip[] = [];
    for (const c of project.bin) {
      const rec = clipRecord(c.clipId);
      if (rec) clips.push({ id: c.clipId, storedName: rec.storedName, width: rec.width, height: rec.height });
    }
    const outputName = `${crypto.randomUUID()}.mp4`;
    const stage = target.kind === "storage" ? "Getting ready" : "Making it another way";
    const madeFrom = project.film;
    setMaking({ phase: "making", fraction: 0, stage, film: madeFrom });
    setSharing(false);
    // Leave out parts whose clip has gone from the browser, rather than failing.
    const film = { ...project.film, shots: project.film.shots.filter((s) => !isClipShot(s) || clips.some((c) => c.id === s.clipId)) };
    // Slower than the film plays, over its first 5 seconds? Then use low-power mode next time (backlog B9).
    const filmSeconds = timeline(film).durationSec;
    let started = 0;
    let judged = false;
    const onProgress = (fraction: number, stage: string) => {
      setMaking({ phase: "making", fraction, stage, film: madeFrom });
      if (stage !== "Making the film" || judged) return;
      started ||= performance.now();
      const done = fraction * filmSeconds;
      if (done >= Math.min(5, filmSeconds * 0.9)) {
        judged = true;
        if ((performance.now() - started) / 1000 > done && !lowPower()) void rememberSlow();
      }
    };
    const h = exportFilm(film, clips, clipFile, outputName, onProgress, soundBlob, target, lowPower());
    handle.current = h;
    h.done.then(async (report) => {
      const file = report.film ?? (target.kind === "file" ? await target.handle.getFile() : await exportedFile(report.outputName));
      const savedAs = target.kind === "file" ? target.handle.name : null;
      setMaking({ phase: "done", url: URL.createObjectURL(file), file, note: report.fallbackNote, film: madeFrom, savedAs });
    }, (e: unknown) => {
      if (e instanceof DOMException && e.name === "AbortError") setMaking({ phase: "idle" });
      // The browser's storage is full or won't write: try another way, once.
      else if (e instanceof NoRoomError && target.kind === "storage") fallBack();
      else if (e instanceof NoRoomError) setMaking({ phase: "error", message: e.message });
      else {
        console.error(e);
        setMaking({ phase: "error", message: "Something went wrong making your film. Try again. If it keeps happening, ask a grown-up to try another browser." });
      }
    }).finally(() => {
      handle.current = null;
    });
  };

  const fileName = movieFileName(project);
  /** Once saved, the film in the app has the same name as its file, so they can be matched up. */
  const nameFilm = () => edit((p) => nameAfterStory(p));

  return (
    <section className="panel premiere" aria-labelledby="premiere-title">
      <Instruction auto={visible}>
        <h2 id="premiere-title">Premiere</h2>
        <p>{plan.frameCount === 0 ? "Your film is empty. Add some clips first." : `Your film is ${formatClock(plan.durationSec)} long.`}</p>
      </Instruction>
      {plan.frameCount === 0 ? null : (
        <>
          <div className="field">
            <span id="shape-label" className="label">Shape of your film</span>
            <div className="choices" role="group" aria-labelledby="shape-label">
              {FILM_SHAPES.map((s) => (
                <button key={s} type="button" aria-pressed={project.film.shape === s} disabled={making.phase === "making"} onClick={() => edit((p) => setShape(p, s))}>
                  {SHAPE_NAMES[s]}{s === suggested ? " ⭐" : ""}
                </button>
              ))}
            </div>
            <p className="note">⭐ Most of your clips are this shape. Clips of another shape sit on a blurry copy of themselves.</p>
          </div>
          {missing ? <Message kind="problem" live={false}>Some clips aren't in this browser any more. Those parts will be left out.</Message> : null}
          {making.phase === "making" ? (
            <>
              <Progress testId="making" text={`${making.stage}… ${Math.round(making.fraction * 100)}%`} fraction={making.fraction}
                onStop={() => handle.current?.cancel()} note="You can keep this page open and wait. Closing it stops the film." />
              {changed && visible ? <Message>You changed your film after this one started. Your new changes won't be in it. You can make it again when it's done.</Message> : null}
            </>
          ) : making.phase === "done" ? null : making.phase === "choose-file" ? (
            <>
              <Message kind="problem" live={false}>This browser hasn't got room to keep your film. Choose a place on the laptop to save it instead, like your Videos folder.</Message>
              <div className="actions">
                <button type="button" className="main big" onClick={() => void chooseFile()}>💾 Choose where to save your film</button>
              </div>
            </>
          ) : support && level(support) === "no-movie" ? (
            <>
              <Message kind="problem" live={false}>This browser can't save films yet. Try Chrome or Edge on a laptop. You can still make and change your film here.</Message>
              <MissingList support={support} />
            </>
          ) : (
            <div className="actions"><button type="button" className="main big" onClick={make}>🎬 Make My Movie</button></div>
          )}
          {making.phase === "error" ? <Message kind="problem">{making.message}</Message> : null}
          {making.phase === "done" ? (
            <div data-testid="made">
              {changedSince ? (
                <>
                  <p className="status">🎬 Your film needs making again</p>
                  {/* Only while it's on screen, so it's read out on arriving here and not on another step. */}
                  {visible ? <Message testId="remake">You changed your film. Your changes aren't in the movie yet. Press Make it again to put them in.</Message> : null}
                  <div className="actions"><button type="button" className="main big" onClick={make}>🎬 Make it again</button></div>
                  <p className="label">Your old movie, without your changes:</p>
                </>
              ) : <p className="status" role="status">🎉 Your film is ready!</p>}
              {making.note ? <Message live={false}>{making.note}</Message> : null}
              <video ref={video} className={changedSince ? "old" : undefined} src={making.url} controls playsInline data-testid="film" />
              {making.savedAs ? <Message kind="good">Your film is saved as “{making.savedAs}”, where you chose.</Message> : null}
              <div className="actions">
                {making.savedAs ? null : shareable(making.file, fileName) ? (
                  <button type="button" className={changedSince ? undefined : "main big"} onClick={() => {
                    void share(making.file, fileName);
                    nameFilm();
                  }}>{changedSince ? "📤 Save the old movie" : "📤 Save to Photos or Files"}</button>
                ) : (
                  <a className={`button${changedSince ? "" : " main big"}`} href={making.url} download={fileName} onClick={nameFilm}>{changedSince ? "💾 Save the old movie" : "💾 Save my movie"}</a>
                )}
                <button type="button" onClick={() => {
                  video.current?.pause();
                  setShowing(true);
                }}>{changedSince ? "▶ Watch the old movie" : "🎟 Start the premiere"}</button>
                {changedSince ? null : <button type="button" aria-expanded={sharing} onClick={() => setSharing(!sharing)}>💌 Share my movie</button>}
                {changedSince ? null : <button type="button" onClick={make}>🎬 Make it again</button>}
              </div>
              {sharing && !changedSince ? (
                <ShareMovie key={making.url} file={making.file} film={making.film} fileName={fileName} onSaved={nameFilm} onClose={() => setSharing(false)} />
              ) : null}
              {showing ? <PremiereShow url={making.url} title={project.name} onClose={() => setShowing(false)} /> : null}
              <p className="note">{making.savedAs ? "Make it again to save a new copy." : shareable(making.file, fileName)
                ? `Choose Save Video to put “${fileName}” in Photos, or Save to Files.`
                : `Saving puts “${fileName}” in your Downloads folder.`}</p>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

/**
 * On a tablet, a download doesn't land anywhere children can find. The share sheet can save the
 * film to Photos or Files instead (backlog B11). Laptops keep the plain download.
 */
function shareable(file: Blob, name: string): boolean {
  return matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [asFile(file, name)] });
}

async function share(file: Blob, name: string) {
  try {
    await navigator.share({ files: [asFile(file, name)], title: name });
  } catch {
    // Closed without saving, which is fine.
  }
}
