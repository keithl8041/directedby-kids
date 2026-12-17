// The sound mix (SPEC 7: Web Audio, with OfflineAudioContext for export).
// OfflineAudioContext only exists on the main thread. Decoding runs in the
// browser's own audio decoder and the mix renders off the main thread.
import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from "mediabunny";
import { FPS, isClipShot, timeline, type Film, type SoundSource, type TimedClipShot } from "../film/film.ts";
import { duckCurve, schedule, talkingSpans } from "../film/sound.ts";

export const MIX_SAMPLE_RATE = 48000;

/**
 * The last stage of every mix, in the preview and the export: a gentle limiter, so turning
 * clips up (or "Make voices louder") never crackles.
 */
export function masterOut(ctx: BaseAudioContext): AudioNode {
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -6, knee: 6, ratio: 12, attack: 0.003, release: 0.25 });
  limiter.connect(ctx.destination);
  return limiter;
}

export type OpenSound = (source: SoundSource) => Promise<Blob>;

/** One shot's sound from its clip, as one buffer covering the source range it plays. */
export async function clipSound(file: File, shot: TimedClipShot): Promise<AudioBuffer | null> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return null;
    const speed = shot.speed ?? 1;
    const sourceSeconds = ((shot.endFrame - shot.startFrame) / FPS) * speed;
    // Join the shot's decoded pieces into one buffer and play it with one node.
    // (One node per decoded packet slows Web Audio down badly on long films.)
    const sink = new AudioBufferSink(track);
    const pieces: { buffer: AudioBuffer; timestamp: number }[] = [];
    for await (const { buffer, timestamp } of sink.buffers(shot.inSec, shot.inSec + sourceSeconds)) pieces.push({ buffer, timestamp });
    const first = pieces[0];
    if (!first) return null;
    const rate = first.buffer.sampleRate;
    const channels = Math.max(...pieces.map((p) => p.buffer.numberOfChannels));
    const length = Math.max(1, Math.round(sourceSeconds * rate));
    const joined = new AudioBuffer({ length, sampleRate: rate, numberOfChannels: channels });
    for (const { buffer, timestamp } of pieces) {
      // Where this piece lands, measured from the shot's in point, in samples.
      const at = Math.round((timestamp - shot.inSec) * rate);
      const skip = Math.max(0, -at);
      const n = Math.min(buffer.length - skip, length - Math.max(0, at));
      if (n <= 0) continue;
      for (let c = 0; c < channels; c++) {
        const src = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1));
        joined.getChannelData(c).set(src.subarray(skip, skip + n), Math.max(0, at));
      }
    }
    return joined;
  } finally {
    input.dispose();
  }
}

/**
 * Mixes the film's sound into one stereo track: each clip's own sound (with its volume,
 * mute and speed), then library sounds, voiceover and music. Mono plays in both ears.
 */
export async function mixFilm(film: Film, openClip: (clipId: string) => Promise<File>, openSound?: OpenSound): Promise<AudioBuffer | null> {
  const plan = timeline(film);
  if (plan.frameCount === 0) return null;
  const ctx = new OfflineAudioContext(2, Math.ceil(plan.durationSec * MIX_SAMPLE_RATE), MIX_SAMPLE_RATE);
  const out = masterOut(ctx);
  let anySound = false;
  for (const shot of plan.shots) {
    if (!isClipShot(shot) || shot.muted || (shot.volume ?? 1) === 0) continue;
    const buffer = await clipSound(await openClip(shot.clipId), shot);
    if (!buffer) continue;
    anySound = true;
    const node = new AudioBufferSourceNode(ctx, { buffer, playbackRate: shot.speed ?? 1 });
    const gain = new GainNode(ctx, { gain: shot.volume ?? 1 });
    node.connect(gain).connect(out);
    node.start(shot.startFrame / FPS);
    node.stop(shot.endFrame / FPS);
  }

  const sounds = schedule(film, plan.durationSec);
  if (sounds.length && openSound) {
    const curve = duckCurve(talkingSpans(film, plan.durationSec));
    const music = new GainNode(ctx, { gain: 1 });
    for (const p of curve) music.gain.linearRampToValueAtTime(p.gain, p.time);
    music.connect(out);
    const decoded = new Map<string, AudioBuffer>();
    for (const s of sounds) {
      const key = JSON.stringify(s.placement.source);
      let buffer = decoded.get(key);
      if (!buffer) {
        buffer = await ctx.decodeAudioData(await (await openSound(s.placement.source)).arrayBuffer());
        decoded.set(key, buffer);
      }
      anySound = true;
      const node = new AudioBufferSourceNode(ctx, { buffer });
      const gain = new GainNode(ctx, { gain: s.placement.volume });
      node.connect(gain).connect(s.isMusic ? music : out);
      node.start(s.startSec, s.offsetSec, s.durationSec);
    }
  }
  return anySound ? ctx.startRendering() : null;
}
