// Testing each file as it arrives (SPEC 4.7, "Formats").
import { ALL_FORMATS, BlobSource, Input } from "mediabunny";

export type Problem = "empty" | "unreadable" | "no-video" | "cant-play";

export type ProbeResult =
  | {
      ok: true;
      durationSec: number;
      width: number;
      height: number;
      fps: number;
      videoCodec: string;
      audioCodec: string | null;
      /** The file says it is longer than the video it holds: only the start was saved. */
      cutOff: boolean;
    }
  | { ok: false; problem: Problem; detail?: string };

export async function probe(file: Blob, options: { checkDecode: boolean }): Promise<ProbeResult> {
  if (file.size === 0) return { ok: false, problem: "empty" };
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    if (!(await input.canRead())) return { ok: false, problem: "unreadable" };
    const video = await input.getPrimaryVideoTrack();
    if (!video) return { ok: false, problem: "no-video" };
    const audio = await input.getPrimaryAudioTrack();
    if (options.checkDecode && !(await video.canDecode())) {
      return { ok: false, problem: "cant-play", detail: video.codec ?? "unknown codec" };
    }
    const durationSec = await input.computeDuration();
    const claimed = await input.getDurationFromMetadata();
    const stats = await video.computePacketStats(100);
    return {
      ok: true,
      durationSec,
      width: video.displayWidth,
      height: video.displayHeight,
      fps: Math.round(stats.averagePacketRate * 100) / 100,
      videoCodec: video.codec ?? "unknown",
      audioCodec: audio?.codec ?? null,
      cutOff: claimed !== null && claimed - durationSec > 0.5,
    };
  } catch (e) {
    return { ok: false, problem: "unreadable", detail: e instanceof Error ? e.message : String(e) };
  } finally {
    input.dispose();
  }
}

export type Shape = "16:9" | "9:16" | "4:3" | "3:4" | "1:1" | "other";

export function shapeOf(width: number, height: number): Shape {
  const ratio = width / height;
  const shapes: [Shape, number][] = [["16:9", 16 / 9], ["9:16", 9 / 16], ["4:3", 4 / 3], ["3:4", 3 / 4], ["1:1", 1]];
  for (const [name, r] of shapes) if (Math.abs(ratio - r) / r < 0.03) return name;
  return "other";
}
