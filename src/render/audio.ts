// The sound mix (SPEC 7: Web Audio, with OfflineAudioContext for export).
// OfflineAudioContext only exists on the main thread. Decoding runs in the
// browser's own audio decoder and the mix renders off the main thread.
import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from "mediabunny";
import { FPS, timeline, type Film } from "../film/film.ts";

export const MIX_SAMPLE_RATE = 48000;

/** Mixes every shot's sound into one stereo track. Mono clips play in both ears. */
export async function mixFilm(film: Film, openClip: (clipId: string) => Promise<File>): Promise<AudioBuffer | null> {
  const plan = timeline(film);
  if (plan.frameCount === 0) return null;
  const ctx = new OfflineAudioContext(2, Math.ceil(plan.durationSec * MIX_SAMPLE_RATE), MIX_SAMPLE_RATE);
  let anySound = false;
  for (const shot of plan.shots) {
    const input = new Input({ source: new BlobSource(await openClip(shot.clipId)), formats: ALL_FORMATS });
    try {
      const track = await input.getPrimaryAudioTrack();
      if (!track) continue;
      anySound = true;
      const shotStart = shot.startFrame / FPS;
      const shotEnd = shot.endFrame / FPS;
      // Join the shot's decoded pieces into one buffer and play it with one node.
      // (One node per decoded packet slows Web Audio down badly on long films.)
      const sink = new AudioBufferSink(track);
      const pieces: { buffer: AudioBuffer; timestamp: number }[] = [];
      for await (const { buffer, timestamp } of sink.buffers(shot.inSec, shot.inSec + (shotEnd - shotStart))) pieces.push({ buffer, timestamp });
      const first = pieces[0];
      if (!first) continue;
      const rate = first.buffer.sampleRate;
      const channels = Math.max(...pieces.map((p) => p.buffer.numberOfChannels));
      const length = Math.round((shotEnd - shotStart) * rate);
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
      const node = new AudioBufferSourceNode(ctx, { buffer: joined });
      node.connect(ctx.destination);
      node.start(shotStart);
    } finally {
      input.dispose();
    }
  }
  return anySound ? ctx.startRendering() : null;
}
