// The film's screen: plays the film from any point, with the same look as the export.
import { useEffect, useRef, useState } from "react";
import type { Film } from "../film/film.ts";
import { formatClock } from "./format.ts";
import { Player } from "../player/player.ts";
import type { BinClip } from "../project/project.ts";
import { clipUrl, soundBlob } from "./media.ts";
import { Message } from "./ui/Message.tsx";

export function Preview({ film, bin, clipsVersion, onPlayer, onTime, time, playing }: {
  film: Film; bin: BinClip[]; clipsVersion: number;
  onPlayer: (p: Player | null) => void; onTime: (t: number, playing: boolean) => void;
  time: number; playing: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<Player | null>(null);
  const sizes = useRef(new Map<string, { width: number; height: number }>());
  const [error, setError] = useState<string | null>(null);
  sizes.current = new Map(bin.map((c) => [c.clipId, { width: c.width, height: c.height }]));

  useEffect(() => {
    if (!canvas.current) return;
    let p: Player;
    try {
      p = new Player(canvas.current, { clipUrl, clipSize: (id) => sizes.current.get(id), sound: soundBlob }, film);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    p.onTime = onTime;
    player.current = p;
    onPlayer(p);
    void p.seek(0);
    return () => {
      p.destroy();
      player.current = null;
      onPlayer(null);
    };
    // The player is made once; film changes go through setFilm below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    player.current?.setFilm(film);
  }, [film, clipsVersion]);

  const duration = player.current?.duration ?? 0;
  return (
    <section className="panel preview" aria-label="Your film">
      {error ? <Message kind="problem" live={false}>{error}</Message> : null}
      <canvas ref={canvas} className="screen" data-testid="screen" />
      <div className="transport">
        <button type="button" className="main" onClick={() => {
          const p = player.current;
          if (!p) return;
          if (p.playing) p.pause();
          else void p.play();
        }} disabled={!film.shots.length}>
          {playing ? "❚❚ Pause" : "▶ Play"}
        </button>
        <label className="sr-only" htmlFor="scrub">Where in the film</label>
        <input id="scrub" type="range" min={0} max={Math.max(duration, 0.01)} step={1 / 30} value={Math.min(time, duration)}
          onChange={(e) => void player.current?.seek(Number(e.target.value))} disabled={!film.shots.length} />
        <span className="time" data-testid="time">{formatClock(time)} / {formatClock(duration)}</span>
      </div>
    </section>
  );
}
