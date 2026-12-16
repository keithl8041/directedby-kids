// Everything we learn about a file before copying it. Runs in a worker in the browser.
import { fingerprint } from "./fingerprint.ts";
import { readMp4CreationTime } from "./mp4date.ts";
import { probe, type ProbeResult } from "./probe.ts";

export type Inspection = {
  size: number;
  lastModified: number;
  fingerprint: string | null;
  /** From the file's own header; null if missing. */
  headerDate: string | null;
  probe: ProbeResult;
};

export async function inspect(file: File, options: { checkDecode: boolean }): Promise<Inspection> {
  const base = { size: file.size, lastModified: file.lastModified };
  if (file.size === 0) return { ...base, fingerprint: null, headerDate: null, probe: { ok: false, problem: "empty" } };
  const [fp, date, result] = await Promise.all([fingerprint(file), readMp4CreationTime(file), probe(file, options)]);
  return { ...base, fingerprint: fp, headerDate: date?.toISOString() ?? null, probe: result };
}
