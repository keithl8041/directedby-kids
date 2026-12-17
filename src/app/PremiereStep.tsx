// Step 4: Make My Movie, watch it full screen, and save the MP4 (SPEC 3 and 4.6).
import { useEffect, useRef, useState } from "react";
import { FILM_SHAPES, isClipShot, suggestShape, timeline, type FilmShape } from "../film/film.ts";
import { setShape } from "../project/project.ts";
import type { ExportClip } from "../render/export-types.ts";
import { NoRoomError, clearExports, exportFilm, exportedFile, type ExportHandle } from "../render/exporter.ts";
import type { StepProps } from "./Editor.tsx";
import { formatClock } from "./format.ts";
import { clipFile, clipRecord, soundBlob } from "./media.ts";

const SHAPE_NAMES: Record<FilmShape, string> = {
  "16:9": "Wide (like TV)",
  "9:16": "Tall (like a phone)",
  "4:3": "Classic",
  "1:1": "Square",
};

type Making = { phase: "idle" } | { phase: "making"; fraction: number; stage: string } | { phase: "done"; url: string; note: string | null } | { phase: "error"; message: string };

const SAFE_NAME = /[^\p{L}\p{N} _-]+/gu;

export function PremiereStep({ project, edit, player, visible }: StepProps & { visible: boolean }) {
  const [making, setMaking] = useState<Making>({ phase: "idle" });
  const handle = useRef<ExportHandle | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const plan = timeline(project.film);
  const suggested = suggestShape(project.bin);
  const missing = project.film.shots.some((s) => isClipShot(s) && !clipRecord(s.clipId));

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
    const clips: ExportClip[] = [];
    for (const c of project.bin) {
      const rec = clipRecord(c.clipId);
      if (rec) clips.push({ id: c.clipId, storedName: rec.storedName, width: rec.width, height: rec.height });
    }
    const outputName = `${crypto.randomUUID()}.mp4`;
    setMaking({ phase: "making", fraction: 0, stage: "Getting ready" });
    // Leave out parts whose clip has gone from the browser, rather than failing.
    const film = { ...project.film, shots: project.film.shots.filter((s) => !isClipShot(s) || clips.some((c) => c.id === s.clipId)) };
    const h = exportFilm(film, clips, clipFile, outputName, (fraction, stage) => setMaking({ phase: "making", fraction, stage }), soundBlob);
    handle.current = h;
    h.done.then(async (report) => {
      const file = await exportedFile(report.outputName);
      setMaking({ phase: "done", url: URL.createObjectURL(file), note: report.fallbackNote });
    }, (e: unknown) => {
      if (e instanceof DOMException && e.name === "AbortError") setMaking({ phase: "idle" });
      else if (e instanceof NoRoomError) setMaking({ phase: "error", message: e.message });
      else {
        console.error(e);
        setMaking({ phase: "error", message: "Something went wrong making your film. Try again. If it keeps happening, ask a grown-up to try another browser." });
      }
    }).finally(() => {
      handle.current = null;
    });
  };

  const fileName = `${project.name.replace(SAFE_NAME, "").trim() || "My film"}.mp4`;

  return (
    <section className="panel premiere" aria-labelledby="premiere-title">
      <h2 id="premiere-title">Premiere</h2>
      {plan.frameCount === 0 ? <p>Your film is empty. Add some clips first.</p> : (
        <>
          <div className="field">
            <span id="shape-label">Shape of your film</span>
            <div className="choices" role="group" aria-labelledby="shape-label">
              {FILM_SHAPES.map((s) => (
                <button key={s} type="button" aria-pressed={project.film.shape === s} disabled={making.phase === "making"} onClick={() => edit((p) => setShape(p, s))}>
                  {SHAPE_NAMES[s]}{s === suggested ? " ⭐" : ""}
                </button>
              ))}
            </div>
            <p className="note">⭐ Most of your clips are this shape. Clips of another shape sit on a blurry copy of themselves.</p>
          </div>
          <p>Your film is {formatClock(plan.durationSec)} long.</p>
          {missing ? <p className="message warn">Some clips aren't in this browser any more. Those parts will be left out.</p> : null}
          {making.phase === "making" ? (
            <div data-testid="making">
              <p className="status" role="status">{making.stage}… {Math.round(making.fraction * 100)}%</p>
              <progress max={1} value={making.fraction} />
              <p className="row"><button type="button" onClick={() => handle.current?.cancel()}>Stop</button>
                <span className="note">You can keep this page open and wait. Closing it stops the film.</span></p>
            </div>
          ) : (
            <p><button type="button" className="main" style={{ fontSize: "1.4rem", minHeight: 64 }} onClick={make}>🎬 Make My Movie</button></p>
          )}
          {making.phase === "error" ? <p className="message warn" role="alert">{making.message}</p> : null}
          {making.phase === "done" ? (
            <div data-testid="made">
              <p className="status" role="status">🎉 Your film is ready!</p>
              {making.note ? <p className="message">{making.note}</p> : null}
              <video ref={video} src={making.url} controls playsInline data-testid="film" />
              <p className="row">
                <button type="button" className="main" onClick={() => void video.current?.requestFullscreen?.().then(() => video.current?.play())}>⛶ Watch full screen</button>
                <a className="button main" href={making.url} download={fileName}>💾 Save my movie</a>
              </p>
              <p className="note">Saving puts “{fileName}” in your Downloads folder.</p>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
