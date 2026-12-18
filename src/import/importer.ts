// The import flow (SPEC 4.7 steps 3 to 6): inspect what was found, decide what
// to tick, copy one clip at a time, and carry on after the cable comes out.
import { copyIntoStorage } from "./clipstore.ts";
import { isBelievable, sortClips, type Ordering } from "./dates.ts";
import type { Inspection } from "./inspect.ts";
import { library, type ClipRecord } from "./library.ts";
import { problemText, problemMessage, noteText } from "./messages.ts";
import { comparePaths, extensionOf, type ScanResult, type SourceFile } from "./scan.ts";

export const OOPS_SECONDS = 1;

export type Status = "checking" | "new" | "oops" | "already" | "repeat" | "problem";
export type CopyState = "waiting" | "copying" | "done" | "failed";

export type Candidate = {
  path: string;
  name: string;
  source: SourceFile;
  status: Status;
  inspection?: Inspection;
  /** Believable recording time, or null. */
  recordedAt: Date | null;
  /** Shown to the directors under the clip. */
  message?: string | undefined;
  ticked: boolean;
  copy?: CopyState;
  copiedBytes?: number;
};

export type Origin = { kind: "camera"; handle: FileSystemDirectoryHandle } | { kind: "files" };

export type Phase = "idle" | "checking" | "choosing" | "copying" | "finished" | "interrupted" | "cancelled";

export type ImportState = {
  phase: Phase;
  origin: Origin | null;
  candidates: Candidate[];
  ignored: ScanResult["ignored"];
  ordering: Ordering | null;
  room: { available: number | null; needed: number };
  current: Candidate | null;
  copiedCount: number;
  error: string | null;
};

type Inspect = (file: File) => Promise<Inspection>;

export class Importer {
  state: ImportState = Importer.emptyState();
  private abort: AbortController | null = null;

  constructor(
    private readonly inspectFile: Inspect,
    private readonly onChange: (state: ImportState) => void,
  ) {}

  static emptyState(): ImportState {
    return {
      phase: "idle", origin: null, candidates: [], ignored: [], ordering: null,
      room: { available: null, needed: 0 }, current: null, copiedCount: 0, error: null,
    };
  }

  private emit() {
    this.state.room.needed = this.selected().reduce((n, c) => n + (c.inspection?.size ?? 0), 0);
    this.onChange(this.state);
  }

  selected(): Candidate[] {
    return this.state.candidates.filter((c) => c.ticked);
  }

  /** Inspects everything found. Ticks new clips; leaves repeats, copies and "Oops?" clips unticked. */
  async load(scan: ScanResult, origin: Origin, keepTicked?: Set<string>): Promise<void> {
    const candidates: Candidate[] = [...scan.videos]
      .sort((a, b) => comparePaths(a.path, b.path))
      .map((source) => ({ path: source.path, name: source.name, source, status: "checking", recordedAt: null, ticked: false }));
    for (const source of scan.unsupported) {
      candidates.push({
        path: source.path, name: source.name, source, status: "problem",
        recordedAt: null, ticked: false, message: problemText["unsupported-format"],
      });
    }
    this.state = { ...Importer.emptyState(), phase: "checking", origin, candidates, ignored: scan.ignored };
    this.emit();

    // Clips already in the library are found by their fingerprints. If the library can't be read,
    // carry on without: a clip copied twice is better than a page stuck "looking".
    const known = await library.fingerprints().catch(() => new Set<string>());
    const seen = new Map<string, Candidate>();
    for (const c of candidates) {
      if (c.status !== "checking") continue;
      try {
        c.inspection = await this.inspectFile(await c.source.getFile());
      } catch (e) {
        c.status = "problem";
        c.message = problemText[e instanceof Error && e.name === "CheckerBroken" ? "cant-check" : "cant-read"];
        this.emit();
        continue;
      }
      const ins = c.inspection;
      const date = ins.headerDate ? new Date(ins.headerDate) : new Date(ins.lastModified);
      c.recordedAt = isBelievable(date) ? date : null;
      if (!ins.probe.ok) {
        c.status = "problem";
        c.message = problemMessage(ins.probe.problem, ins.probe.detail);
      } else if (ins.fingerprint && known.has(ins.fingerprint)) {
        c.status = "already";
        c.message = noteText.already;
      } else if (ins.fingerprint && seen.has(ins.fingerprint)) {
        c.status = "repeat";
        c.message = noteText.repeat(seen.get(ins.fingerprint)?.path ?? "another clip");
      } else {
        if (ins.fingerprint) seen.set(ins.fingerprint, c);
        const oops = ins.probe.durationSec < OOPS_SECONDS;
        c.status = oops ? "oops" : "new";
        c.message = oops ? noteText.oops : ins.probe.cutOff ? noteText.cutOff : undefined;
        c.ticked = keepTicked ? keepTicked.has(c.path) && !oops : !oops;
      }
      this.emit();
    }

    const playable = candidates.filter((c) => c.status !== "problem");
    const { sorted, ordering } = sortClips(playable, comparePaths);
    this.state.candidates = [...sorted, ...candidates.filter((c) => c.status === "problem")];
    this.state.ordering = ordering;
    this.state.room.available = await freeSpace();
    this.state.phase = "choosing";
    this.emit();
  }

  setTicked(path: string, ticked: boolean) {
    const c = this.state.candidates.find((x) => x.path === path);
    if (!c || c.status === "problem" || c.status === "checking" || this.state.phase === "copying") return;
    c.ticked = ticked;
    this.emit();
  }

  hasRoom(): boolean {
    const { available, needed } = this.state.room;
    return available === null || needed <= available;
  }

  /** Copies the ticked clips, one at a time. */
  async copy(): Promise<void> {
    const queue = this.selected();
    if (!queue.length || !this.hasRoom()) return;
    // Ask to keep the clips, but don't wait: some browsers (Firefox) wait for the grown-up to answer.
    void navigator.storage.persist?.().catch(() => false);
    this.abort = new AbortController();
    const signal = this.abort.signal;
    this.state.phase = "copying";
    this.state.copiedCount = 0;
    this.state.error = null;
    for (const c of queue) c.copy = "waiting";
    this.emit();

    for (const c of queue) {
      const ins = c.inspection;
      if (!ins?.probe.ok || !ins.fingerprint) continue;
      this.state.current = c;
      c.copy = "copying";
      c.copiedBytes = 0;
      this.emit();
      const id = crypto.randomUUID();
      const storedName = `${id}.${extensionOf(c.name) || "mp4"}`;
      try {
        const file = await c.source.getFile();
        if (file.size !== ins.size) throw new Error("The clip changed since it was checked");
        await copyIntoStorage(file, storedName, ins.fingerprint, (bytes) => {
          c.copiedBytes = bytes;
          this.emit();
        }, signal);
      } catch (e) {
        c.copy = "failed";
        this.state.current = null;
        if (signal.aborted) {
          this.state.phase = "cancelled";
        } else {
          this.state.phase = "interrupted";
          this.state.error = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
        }
        this.emit();
        return;
      }
      const record: ClipRecord = {
        id, storedName, fingerprint: ins.fingerprint,
        originalName: c.name, originalPath: c.path, size: ins.size,
        durationSec: ins.probe.durationSec, width: ins.probe.width, height: ins.probe.height, fps: ins.probe.fps,
        videoCodec: ins.probe.videoCodec, audioCodec: ins.probe.audioCodec,
        recordedAt: c.recordedAt?.toISOString() ?? null,
        oops: ins.probe.durationSec < OOPS_SECONDS, cutOff: ins.probe.cutOff,
        importedAt: new Date().toISOString(),
      };
      await library.add(record);
      c.copy = "done";
      c.ticked = false;
      c.status = "already";
      c.message = noteText.already;
      this.state.copiedCount++;
      this.emit();
    }
    this.state.current = null;
    this.state.phase = "finished";
    this.emit();
  }

  cancel() {
    this.abort?.abort();
  }

  /** Clips that were ticked but not copied: what Carry on should finish. */
  pending(): Set<string> {
    return new Set(this.state.candidates.filter((c) => c.ticked && c.copy !== "done").map((c) => c.path));
  }
}

async function freeSpace(): Promise<number | null> {
  try {
    const { quota, usage } = await navigator.storage.estimate();
    return quota === undefined || usage === undefined ? null : quota - usage;
  } catch {
    return null;
  }
}
