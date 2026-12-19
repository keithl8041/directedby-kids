// Sound recorded from the microphone, as the listening tool wants it (backlog B22). Each browser
// records in its own format (WebM or Ogg with Opus, or MP4 with AAC in Safari); the browser that
// made the recording can always decode it.
import { mixToMono, resample, WHISPER_RATE } from "./resample.ts";

/** One channel at 16 kHz, from a recording made with MediaRecorder. */
export async function samplesOf(recording: Blob): Promise<Float32Array> {
  const ctx = new AudioContext();
  try {
    const sound = await ctx.decodeAudioData(await recording.arrayBuffer());
    const planes = Array.from({ length: sound.numberOfChannels }, (_, ch) => sound.getChannelData(ch));
    return resample(mixToMono(planes), sound.sampleRate, WHISPER_RATE);
  } finally {
    void ctx.close();
  }
}
