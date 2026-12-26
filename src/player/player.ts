// Plays the film on the page. Clips play through two hidden <video> elements (one
// showing, one getting the next shot ready), and every frame is drawn with the same
// WebGL renderer, filters and words as the export. The sound clock is the master:
// pictures follow it, so picture and sound stay together.
import {
  FPS, OUTPUT_SIZE, filterFor, isClipShot, shotAt, timeline,
  type Film, type FilmShape, type SoundSource, type TimedClipShot, type TimedShot, type Timeline,
} from "../film/film.ts";
import { duckCurve, schedule, talkingSpans } from "../film/sound.ts";
import { masterOut } from "../render/audio.ts";
import { Words } from "../render/compose.ts";
import { Renderer } from "../render/renderer.ts";
import { lowPower } from "../power.ts";

export type PlayerSources = {
  /** A URL the browser can play for a stored clip. */
  clipUrl: (clipId: string) => Promise<string>;
  clipSize: (clipId: string) => { width: number; height: number } | undefined;
  sound: (source: SoundSource) => Promise<Blob>;
};

/** How far the picture may drift from the sound before the video is moved back into place. */
const DRIFT = 0.2;

type Slot = { el: HTMLVideoElement; gain: GainNode; url: string; shot: number | null };

export class Player {
  private film: Film;
  private plan: Timeline;
  private renderer: Renderer;
  private words: Words;
  private shape: FilmShape;
  private audio = playbackContext();
  private out = masterOut(this.audio);
  private slots: Slot[];
  private playingFrom: { film: number; clock: number } | null = null;
  private sounds: AudioScheduledSourceNode[] = [];
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private raf = 0;
  private stillToken = 0;
  /** Set by destroy(). A late play or seek (say, from a timer) then does nothing. */
  private gone = false;
  /** Where play() was asked to stop, for playing one part (backlog B23). Otherwise the film's end. */
  private stopAt: number | null = null;
  private current = 0;
  /** Called on every frame while playing, and after each seek. */
  onTime: (sec: number, playing: boolean) => void = () => undefined;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly sources: PlayerSources, film: Film) {
    this.film = film;
    this.plan = timeline(film);
    this.shape = film.shape;
    const { width, height } = Player.size(film.shape);
    this.renderer = new Renderer(canvas, width, height);
    this.words = new Words(width, height);
    this.slots = [this.slot(), this.slot()];
  }

  /** Half the export size: plenty for the page, and much quicker. */
  static size(shape: FilmShape) {
    const { width, height } = OUTPUT_SIZE[shape];
    // Half the film's full size, or a third on low-power laptops (backlog B9).
    const by = lowPower() ? 3 : 2;
    return { width: Math.round(width / by), height: Math.round(height / by) };
  }

  private slot(): Slot {
    const el = document.createElement("video");
    el.playsInline = true;
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    // Sped-up and slowed-down sound changes pitch, the same as in the export.
    el.preservesPitch = false;
    const gain = new GainNode(this.audio);
    this.audio.createMediaElementSource(el).connect(gain).connect(this.out);
    return { el, gain, url: "", shot: null };
  }

  get time() {
    return this.current;
  }

  get duration() {
    return this.plan.durationSec;
  }

  get playing() {
    return this.playingFrom !== null;
  }

  /** Takes a changed film. Keeps the place, and shows the new look straight away. */
  setFilm(film: Film) {
    const wasPlaying = this.playing;
    if (wasPlaying) this.stopSound();
    this.film = film;
    this.plan = timeline(film);
    if (film.shape !== this.shape) {
      this.shape = film.shape;
      const { width, height } = Player.size(film.shape);
      this.renderer = new Renderer(this.canvas, width, height);
      this.words = new Words(width, height);
    }
    for (const s of this.slots) s.shot = null;
    this.current = Math.min(this.current, this.duration);
    if (wasPlaying) void this.play(this.current);
    else void this.showStill(this.current);
  }

  /** Plays from `from`, to the end of the film or, with `until`, to just before that time. */
  async play(from = this.current >= this.duration - 1 / FPS ? 0 : this.current, until?: number) {
    if (this.gone || !this.plan.shots.length) return;
    // A still that is on its way would say the film is paused, after it has started.
    this.stillToken++;
    this.stopAt = until !== undefined && until < this.duration ? until : null;
    this.pauseVideos();
    this.stopSound();
    await this.audio.resume();
    // Get the first shot ready before the clock starts, so it doesn't start on a black frame.
    const first = shotAt(this.plan, from);
    if (first) await this.prepare(first, from);
    const clock = this.audio.currentTime + 0.05;
    this.playingFrom = { film: from, clock };
    this.current = from;
    void this.startSounds(from, clock);
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.tick);
  }

  pause() {
    if (!this.playingFrom) return;
    this.playingFrom = null;
    cancelAnimationFrame(this.raf);
    this.stopSound();
    this.pauseVideos();
    this.onTime(this.current, false);
  }

  /** Moves the playhead. Shows that frame if paused, and carries on from there if playing. */
  async seek(sec: number) {
    if (this.gone) return;
    const t = Math.max(0, Math.min(sec, this.duration));
    if (this.playing) return this.play(t);
    this.current = t;
    // Say where the playhead is straight away; the picture follows once the frame is ready.
    this.onTime(t, false);
    await this.showStill(t);
  }

  /** Shows one frame of a clip outside the film, for the trim handles. */
  async showClipFrame(clipId: string, sourceSec: number, filter?: { id: string; strength: number }) {
    this.pause();
    const token = ++this.stillToken;
    const slot = this.slots[0] as Slot;
    try {
      await this.load(slot, clipId);
    } catch {
      return;
    }
    await seekVideo(slot.el, sourceSec);
    if (token !== this.stillToken) return;
    slot.shot = null;
    const size = this.sources.clipSize(clipId) ?? { width: slot.el.videoWidth, height: slot.el.videoHeight };
    this.renderer.render(slot.el, { sourceWidth: size.width, sourceHeight: size.height, filterId: filter?.id, strength: filter?.strength, time: sourceSec });
  }

  destroy() {
    this.gone = true;
    this.pause();
    cancelAnimationFrame(this.raf);
    for (const s of this.slots) {
      s.el.removeAttribute("src");
      s.el.load();
    }
    void this.audio.close();
  }

  private tick = () => {
    const from = this.playingFrom;
    if (!from) return;
    const t = from.film + (this.audio.currentTime - from.clock);
    if (t >= this.duration) {
      this.current = this.duration;
      this.pause();
      return;
    }
    // Stop on the part's last frame, so the playhead stays on that part.
    if (this.stopAt !== null && t >= this.stopAt - 1 / FPS) {
      this.current = Math.max(from.film, this.stopAt - 1 / FPS);
      this.pause();
      return;
    }
    this.current = Math.max(from.film, t);
    const shot = shotAt(this.plan, this.current);
    if (shot) this.drawPlaying(shot, this.current);
    // Get the next shot ready a second ahead.
    const next = shot && this.plan.shots[this.plan.shots.indexOf(shot) + 1];
    if (next && isClipShot(next) && next.startFrame / FPS - this.current < 1) void this.prepare(next, next.startFrame / FPS);
    this.onTime(this.current, true);
    this.raf = requestAnimationFrame(this.tick);
  };

  private drawPlaying(shot: TimedShot, t: number) {
    if (!isClipShot(shot)) {
      for (const s of this.slots) if (!s.el.paused) s.el.pause();
      const card = this.words.card(shot);
      this.renderer.renderCard(card.source, card.key);
      return;
    }
    const slot = this.slots.find((s) => s.shot === shot.startFrame);
    if (!slot) {
      void this.prepare(shot, t);
      return;
    }
    for (const s of this.slots) if (s !== slot && !s.el.paused) s.el.pause();
    const speed = shot.speed ?? 1;
    const want = shot.inSec + (t - shot.startFrame / FPS) * speed;
    if (slot.el.playbackRate !== speed) slot.el.playbackRate = speed;
    slot.gain.gain.value = shot.muted ? 0 : (shot.volume ?? 1);
    if (Math.abs(slot.el.currentTime - want) > DRIFT) slot.el.currentTime = want;
    if (slot.el.paused) void slot.el.play().catch(() => undefined);
    this.drawVideo(slot.el, shot, t);
  }

  private drawVideo(el: HTMLVideoElement, shot: TimedClipShot, t: number) {
    if (el.readyState < 2) return;
    const size = this.sources.clipSize(shot.clipId) ?? { width: el.videoWidth, height: el.videoHeight };
    const chosen = filterFor(this.film, shot);
    const caption = shot.caption?.trim() ? this.words.caption(shot.caption.trim()) : undefined;
    this.renderer.render(el, { sourceWidth: size.width, sourceHeight: size.height, filterId: chosen?.id, strength: chosen?.strength, time: t, overlay: caption });
  }

  /** Loads a shot into a free video element and moves it to where the shot will start playing. */
  private async prepare(shot: TimedShot, at: number) {
    try {
      await this.prepareShot(shot, at);
    } catch {
      // A clip that can't be loaded shows black. The editor says which clip is missing.
    }
  }

  private async prepareShot(shot: TimedShot, at: number) {
    if (!isClipShot(shot)) return;
    if (this.slots.some((s) => s.shot === shot.startFrame)) return;
    const showing = shotAt(this.plan, this.current);
    const slot = this.slots.find((s) => s.shot === null || s.shot !== showing?.startFrame) ?? (this.slots[1] as Slot);
    slot.shot = shot.startFrame;
    await this.load(slot, shot.clipId);
    await seekVideo(slot.el, shot.inSec + (at - shot.startFrame / FPS) * (shot.speed ?? 1));
  }

  private async load(slot: Slot, clipId: string) {
    const url = await this.sources.clipUrl(clipId);
    if (slot.url === url) return;
    slot.url = url;
    slot.el.src = url;
    await new Promise<void>((resolve) => {
      if (slot.el.readyState >= 1) return resolve();
      slot.el.addEventListener("loadedmetadata", () => resolve(), { once: true });
      slot.el.addEventListener("error", () => resolve(), { once: true });
    });
  }

  private async showStill(t: number) {
    const token = ++this.stillToken;
    const shot = shotAt(this.plan, t);
    if (!shot) {
      const gl = this.canvas.getContext("webgl2");
      gl?.clearColor(0, 0, 0, 1);
      gl?.clear(gl.COLOR_BUFFER_BIT);
      this.onTime(t, false);
      return;
    }
    if (!isClipShot(shot)) {
      const card = this.words.card(shot);
      this.renderer.renderCard(card.source, card.key);
      this.onTime(t, false);
      return;
    }
    await this.prepare(shot, t);
    const slot = this.slots.find((s) => s.shot === shot.startFrame);
    if (!slot || token !== this.stillToken) return;
    await seekVideo(slot.el, shot.inSec + (t - shot.startFrame / FPS) * (shot.speed ?? 1));
    if (token !== this.stillToken) return;
    this.drawVideo(slot.el, shot, t);
    this.onTime(t, false);
  }

  private pauseVideos() {
    for (const s of this.slots) if (!s.el.paused) s.el.pause();
  }

  private buffer(source: SoundSource): Promise<AudioBuffer> {
    const key = JSON.stringify(source);
    let p = this.buffers.get(key);
    if (!p) {
      p = this.sources.sound(source).then(async (blob) => this.audio.decodeAudioData(await blob.arrayBuffer()));
      p.catch(() => this.buffers.delete(key));
      this.buffers.set(key, p);
    }
    return p;
  }

  private async startSounds(from: number, clock: number) {
    const film = this.film;
    const items = schedule(film, this.duration, from);
    if (!items.length) return;
    const music = new GainNode(this.audio, { gain: 1 });
    for (const p of duckCurve(talkingSpans(film, this.duration))) {
      const at = clock + (p.time - from);
      if (at >= this.audio.currentTime) music.gain.linearRampToValueAtTime(p.gain, at);
      else music.gain.setValueAtTime(p.gain, this.audio.currentTime);
    }
    music.connect(this.out);
    for (const s of items) {
      let buffer: AudioBuffer;
      try {
        buffer = await this.buffer(s.placement.source);
      } catch {
        continue; // a missing sound shouldn't stop the film
      }
      if (film !== this.film || !this.playingFrom || this.playingFrom.clock !== clock) return;
      // If decoding took a moment, start part-way in rather than late.
      const when = clock + (s.startSec - from);
      const late = Math.max(0, this.audio.currentTime - when);
      if (late >= s.durationSec) continue;
      const node = new AudioBufferSourceNode(this.audio, { buffer });
      const gain = new GainNode(this.audio, { gain: s.placement.volume });
      node.connect(gain).connect(s.isMusic ? music : this.out);
      node.start(when + late, s.offsetSec + late, s.durationSec - late);
      this.sounds.push(node);
    }
  }

  private stopSound() {
    for (const n of this.sounds) {
      try {
        n.stop();
      } catch {
        // already stopped
      }
    }
    this.sounds = [];
  }
}

function seekVideo(el: HTMLVideoElement, sec: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(el.currentTime - sec) < 0.01 && el.readyState >= 2) return resolve();
    const done = () => {
      el.removeEventListener("seeked", done);
      el.removeEventListener("error", done);
      resolve();
    };
    el.addEventListener("seeked", done);
    el.addEventListener("error", done);
    el.currentTime = sec;
  });
}

/**
 * The film's sound. On iPhones and iPads the silent switch mutes web sound unless the page says
 * it's playing media, so say so where the browser lets us (Safari 17 and later, backlog B11).
 */
function playbackContext(): AudioContext {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) {
    try {
      session.type = "playback";
    } catch {
      // Not allowed here: the sound may follow the silent switch.
    }
  }
  return new AudioContext({ latencyHint: "interactive" });
}
