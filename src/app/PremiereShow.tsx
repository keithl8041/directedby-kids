// The premiere (backlog B6): full screen, curtains, "Now showing" with the film's name, the film,
// then applause and Watch again. Only for watching together: the saved film is just the film.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { soundUrl } from "../sounds/library.ts";

type Stage = "curtains" | "film" | "end";
const CURTAIN_MS = 2600;

export function PremiereShow({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [stage, setStage] = useState<Stage>("curtains");
  const [open, setOpen] = useState(false);
  // The latest close, without starting the show again when the page around it changes.
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    void box.current?.requestFullscreen?.().catch(() => undefined);
    const opening = window.setTimeout(() => setOpen(true), 900);
    const starting = window.setTimeout(() => setStage("film"), CURTAIN_MS);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(opening);
      window.clearTimeout(starting);
      window.removeEventListener("keydown", onKey);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    if (stage === "film") void video.current?.play().catch(() => undefined);
  }, [stage]);

  const clap = () => void new Audio(soundUrl("applause")).play().catch(() => undefined);

  // Straight into the page body, above everything, so no panel's styles reach it.
  return createPortal(
    <div ref={box} className={`show ${stage}${open ? " open" : ""}`} role="dialog" aria-modal="true" aria-label={`The premiere of ${title}`} data-testid="premiere-show">
      {stage === "curtains" ? (
        <div className="now-showing" data-testid="now-showing">
          <p className="now">Now showing</p>
          <p className="show-title">{title}</p>
        </div>
      ) : null}
      <video ref={video} src={url} playsInline hidden={stage !== "film"} onEnded={() => setStage("end")} data-testid="show-film" />
      {stage === "end" ? (
        <div className="show-end" data-testid="show-end">
          <p className="show-title">The end!</p>
          <div className="row center">
            <button type="button" className="main big" onClick={clap}>👏 Clap!</button>
            <button type="button" onClick={() => {
              setStage("film");
              if (video.current) video.current.currentTime = 0;
            }}>▶ Watch again</button>
          </div>
        </div>
      ) : null}
      <div className="curtain left" aria-hidden="true" />
      <div className="curtain right" aria-hidden="true" />
      <button type="button" className="show-close" onClick={() => close.current()}>✕ Close</button>
    </div>,
    document.body,
  );
}
