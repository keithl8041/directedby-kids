// Step 1: getting clips in (SPEC 4.7) and the film's own clips (SPEC 4.1).
// Uses the phase 0 importer: read-only camera access, copy one clip at a time, check, then keep.
import { useEffect, useRef, useState } from "react";
import { Importer, type Candidate, type ImportState, type Origin } from "../import/importer.ts";
import { Inspector } from "../import/inspector.ts";
import { library, type ClipRecord } from "../import/library.ts";
import {
  cameraGoneText, finishedFilesText, finishedText, formatBytes, interruptedText, noRoomText, nothingFoundText, refusedFolderText,
} from "../import/messages.ts";
import { mergeScans, scanDirectory, scanFiles, type ScanResult } from "../import/scan.ts";
import { MAX_CLIPS, addClips, placeClip, removeClip, renameClip, type BinClip } from "../project/project.ts";
import { CameraGuide } from "./CameraGuide.tsx";
import type { StepProps } from "./Editor.tsx";
import { formatLength } from "./format.ts";
import { clipRecord, clipUrl, thumbnail } from "./media.ts";
import { Message } from "./ui/Message.tsx";
import { Progress } from "./ui/Progress.tsx";
import { Instruction } from "./ui/Say.tsx";
import { glide } from "./ui/glide.ts";

const toBin = (r: ClipRecord): BinClip => ({
  clipId: r.id, name: r.originalName.replace(/\.[^.]+$/, ""), durationSec: r.durationSec, width: r.width, height: r.height,
});

export function ClipsStep(props: StepProps) {
  const { project, edit, clipsVersion, clipsChanged } = props;
  const [state, setState] = useState<ImportState>(Importer.emptyState());
  const [say, setSay] = useState<string | null>(null);
  const [camera, setCamera] = useState<FileSystemDirectoryHandle | undefined>();
  const [others, setOthers] = useState<ClipRecord[]>([]);
  const [watching, setWatching] = useState<string | null>(null);
  const importer = useRef<Importer | null>(null);
  const inspector = useRef<Inspector | null>(null);
  const added = useRef(new Set<string>());

  // The importer lives as long as this step is open.
  useEffect(() => {
    const ins = new Inspector();
    inspector.current = ins;
    importer.current = new Importer((file) => ins.inspect(file), (s) => setState({ ...s, candidates: [...s.candidates] }));
    void library.getCamera().then(setCamera).catch(() => undefined);
    return () => {
      importer.current?.cancel();
      ins.close();
    };
  }, []);

  // Each clip goes into the film as soon as its copy is checked, so an unplugged camera loses nothing.
  useEffect(() => {
    const done = state.candidates.filter((c) => c.copy === "done" && c.inspection?.fingerprint && !added.current.has(c.path));
    if (!done.length) return;
    for (const c of done) added.current.add(c.path);
    void library.fingerprints().then(async (known) => {
      const records = done.map((c) => known.get(c.inspection?.fingerprint ?? "")).filter((r): r is ClipRecord => !!r);
      await clipsChanged();
      edit((p) => addClips(p, records.map(toBin)));
    });
  }, [state, edit, clipsChanged]);

  useEffect(() => {
    void library.all().then((all) => {
      const inFilm = new Set(project.bin.map((c) => c.clipId));
      setOthers(all.filter((r) => !inFilm.has(r.id) && !r.oops).sort((a, b) => b.importedAt.localeCompare(a.importedAt)));
    });
  }, [project.bin, clipsVersion]);

  const start = async (scan: ScanResult, origin: Origin, keep?: Set<string>) => {
    setSay(null);
    added.current.clear();
    if (!scan.videos.length && !scan.unsupported.length) {
      setState(Importer.emptyState());
      setSay(nothingFoundText);
      return;
    }
    await importer.current?.load(scan, origin, keep);
  };

  const fromCamera = async (handle: FileSystemDirectoryHandle, keep?: Set<string>) => {
    try {
      await start(await scanDirectory(handle), { kind: "camera", handle }, keep);
      return true;
    } catch (e) {
      if (e instanceof DOMException && (e.name === "NotFoundError" || e.name === "NotReadableError")) {
        setSay(cameraGoneText);
        return false;
      }
      throw e;
    }
  };

  const chooseCamera = async () => {
    if (!window.showDirectoryPicker) {
      setSay("This browser can't open a camera folder. Use From this laptop.");
      return;
    }
    let handle: FileSystemDirectoryHandle;
    try {
      // Read only: we never write to, rename or delete anything on the camera.
      handle = await window.showDirectoryPicker({ id: "camera", mode: "read" });
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setSay(refusedFolderText);
      return;
    }
    setCamera(handle);
    await library.setCamera(handle);
    await fromCamera(handle);
  };

  const permitted = async (handle: FileSystemDirectoryHandle) =>
    (await handle.queryPermission?.({ mode: "read" })) === "granted" || (await handle.requestPermission?.({ mode: "read" })) === "granted";

  const cameraAgain = async () => {
    if (!camera) return;
    // The permission request must come straight from this click.
    if (!(await permitted(camera))) {
      setSay("The browser needs your OK to look at the camera. Press the button again, or choose From my camera.");
      return;
    }
    await fromCamera(camera);
  };

  const carryOn = async () => {
    const imp = importer.current;
    const origin = imp?.state.origin;
    if (!imp || origin?.kind !== "camera") {
      setSay("Choose the clips again, and we'll skip the ones already copied.");
      return;
    }
    if (!(await permitted(origin.handle))) return;
    if (await fromCamera(origin.handle, imp.pending())) await imp.copy();
  };

  // Drag and drop: files or whole folders, anywhere on the page.
  useEffect(() => {
    const over = (e: DragEvent) => {
      e.preventDefault();
      document.body.classList.add("dragging");
    };
    const leave = () => document.body.classList.remove("dragging");
    const drop = async (e: DragEvent) => {
      e.preventDefault();
      leave();
      const items = [...(e.dataTransfer?.items ?? [])].filter((i) => i.kind === "file");
      // Ask for every handle before the first await, while the drop data is still readable.
      const handles = items.map((i) => i.getAsFileSystemHandle?.() ?? Promise.resolve(null));
      const files = items.map((i) => i.getAsFile());
      const resolved = await Promise.all(handles);
      const scans: ScanResult[] = [];
      const loose: File[] = [];
      const dirs: FileSystemDirectoryHandle[] = [];
      for (const [n, handle] of resolved.entries()) {
        if (handle instanceof FileSystemDirectoryHandle) {
          dirs.push(handle);
          scans.push(await scanDirectory(handle, handle.name + "/"));
        } else if (handle instanceof FileSystemFileHandle) loose.push(await handle.getFile());
        else {
          const f = files[n];
          if (f) loose.push(f);
        }
      }
      scans.push(scanFiles(loose));
      const [onlyDir] = dirs;
      const origin: Origin = dirs.length === 1 && loose.length === 0 && onlyDir ? { kind: "camera", handle: onlyDir } : { kind: "files" };
      await start(mergeScans(scans), origin);
    };
    const warn = (e: BeforeUnloadEvent) => {
      if (importer.current?.state.phase === "copying") e.preventDefault();
    };
    document.addEventListener("dragover", over);
    document.addEventListener("dragleave", leave);
    document.addEventListener("drop", drop);
    window.addEventListener("beforeunload", warn);
    return () => {
      document.removeEventListener("dragover", over);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("drop", drop);
      window.removeEventListener("beforeunload", warn);
    };
    // start only uses refs and setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const imp = importer.current;
  const ticked = state.candidates.filter((c) => c.ticked);
  const busy = state.phase === "checking" || state.phase === "copying";

  return (
    <>
      <section className="panel" aria-labelledby="get-clips">
        <Instruction>
        <h2 id="get-clips">Get your clips</h2>
        <div className="dropzone">
          <div className="row center">
            <button type="button" className="main" onClick={() => void chooseCamera()} disabled={busy}>📷 From my camera</button>
            {camera ? <button type="button" onClick={() => void cameraAgain()} disabled={busy}>Get new clips from my camera</button> : null}
            <label className="button">
              💻 From this laptop
              <input className="sr-only" type="file" multiple accept="video/*,.mp4,.mov,.m4v,.webm" data-testid="files" disabled={busy}
                onChange={async (e) => {
                  const input = e.currentTarget;
                  if (input.files?.length) await start(scanFiles(input.files), { kind: "files" });
                  input.value = "";
                }} />
            </label>
          </div>
          <p className="note">Or drag clips or a whole folder onto this page.</p>
        </div>
        </Instruction>
        <CameraGuide />
        <details className="field">
          <summary>Camera not showing up?</summary>
          <ul>
            <li>Try another cable. Lots of cables only charge and can't send clips.</li>
            <li>Check the camera is switched on, then try another USB port.</li>
            <li>If the camera has a USB setting, choose “storage” or “disk”.</li>
            <li>Or put the memory card in a card reader.</li>
            <li>Still stuck? A grown-up can copy the clips with Image Capture (Mac) or Photos or File Explorer (Windows), then use From this laptop.</li>
          </ul>
        </details>
        {project.bin.length >= MAX_CLIPS ? <Message kind="problem" live={false}>This film has {MAX_CLIPS} clips, which is the most it can have. Take some out to add others.</Message> : null}
        {say ? <Message>{say}</Message> : null}
        <ImportView state={state} ticked={ticked} importer={imp} onCarryOn={() => void carryOn()} />
      </section>

      <section className="panel" aria-labelledby="film-clips">
        <h2 id="film-clips">Clips in this film</h2>
        {project.bin.length === 0 ? (
          <ul className="cards" data-testid="bin-empty">
            <EmptySlot />
          </ul>
        ) : (
          <>
            <ul className="cards" data-testid="bin">
              {project.bin.map((c) => (
                <BinCard key={c.clipId} clip={c} version={clipsVersion}
                  onWatch={() => setWatching(c.clipId)}
                  onRename={(name) => edit((p) => renameClip(p, c.clipId, name))}
                  onAdd={() => edit((p) => placeClip(p, c.clipId))}
                  onRemove={() => edit((p) => removeClip(p, c.clipId))} />
              ))}
            </ul>
          </>
        )}
      </section>

      {others.length ? (
        <section className="panel" aria-labelledby="other-clips">
          <h2 id="other-clips">Clips you copied before</h2>
          <ul className="cards">
            {others.map((r) => (
              <li key={r.id} className="clip-card">
                <Thumb clipId={r.id} sec={Math.min(0.5, r.durationSec / 2)} version={clipsVersion} />
                <span className="name">{r.originalName}</span>
                <span className="note">{formatLength(r.durationSec)}</span>
                <button type="button" onClick={(e) => {
                  glide(e.currentTarget.closest("li")?.querySelector("img, .thumb-empty") ?? null,
                    () => document.querySelector(`[data-testid="bin"] [data-clip="${CSS.escape(r.id)}"] img, [data-testid="bin"] [data-clip="${CSS.escape(r.id)}"] .thumb-empty`));
                  edit((p) => addClips(p, [toBin(r)]));
                }}>＋ Add to this film</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {watching ? <WatchClip clipId={watching} onClose={() => setWatching(null)} /> : null}
    </>
  );
}

function ImportView({ state, ticked, importer, onCarryOn }: { state: ImportState; ticked: Candidate[]; importer: Importer | null; onCarryOn: () => void }) {
  if (state.phase === "idle") return null;
  const room = importer?.hasRoom() ?? true;
  const copyable = state.candidates.filter((c) => c.status !== "problem" && c.status !== "checking");
  return (
    <div data-phase={state.phase} data-testid="import">
      {state.phase === "checking" ? <p className="status" role="status">Looking at your clips… {state.candidates.filter((c) => c.status !== "checking").length} of {state.candidates.length}</p> : null}
      {state.phase === "choosing" && copyable.length ? (
        <p className="status" role="status">
          {ticked.length ? `${ticked.length} new ${ticked.length === 1 ? "clip" : "clips"} ticked, ${formatBytes(state.room.needed)}.` : "Tick the clips you want."}
          {!room ? ` ${noRoomText}` : ""}
        </p>
      ) : null}
      {state.phase === "copying" ? (
        <Progress text={`Copying clip ${state.copiedCount + 1} of ${ticked.length + state.copiedCount}…`} fraction={progressOf(state)} onStop={() => importer?.cancel()} />
      ) : null}
      {state.phase === "finished" ? <Message>{state.origin?.kind === "camera" ? finishedText : finishedFilesText} {state.copiedCount} added to your film.</Message> : null}
      {state.phase === "finished" && state.origin?.kind === "camera" ? (
        <p className="note">
          For grown-ups: we never delete anything from the camera, so its card will fill up. Once you've checked the clips play here,
          you can delete them from the camera in Finder (Mac) or File Explorer (Windows).
        </p>
      ) : null}
      {state.phase === "interrupted" ? (
        <Message kind="problem">
          {interruptedText(state.copiedCount)} <button type="button" onClick={onCarryOn}>Carry on</button>
        </Message>
      ) : null}
      {state.phase === "cancelled" ? <Message>Stopped. {state.copiedCount} copied and added to your film.</Message> : null}
      {state.phase === "choosing" || state.phase === "checking" ? (
        <>
          <ul className="cards" aria-label="Clips found">
            {state.candidates.map((c) => (
              <li key={c.path} className={`clip-card${c.ticked ? " ticked" : ""}${c.status === "problem" ? " problem" : ""}`} data-status={c.status}>
                <label className="tick">
                  <input type="checkbox" checked={c.ticked} disabled={c.status === "problem" || c.status === "checking"}
                    onChange={(e) => importer?.setTicked(c.path, e.target.checked)} />
                  <span className="name">{c.name}</span>
                </label>
                {c.inspection?.probe.ok ? <span className="note">{formatLength(c.inspection.probe.durationSec)}</span> : null}
                {c.message ? <span className="note">{c.message}</span> : null}
              </li>
            ))}
          </ul>
          {state.phase === "choosing" && copyable.length ? (
            <div className="actions">
              <button type="button" className="main" disabled={!ticked.length || !room} onClick={() => void importer?.copy()}>
                Copy {ticked.length} {ticked.length === 1 ? "clip" : "clips"}
              </button>
              <WatchAll candidates={copyable} />
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

/**
 * Plays every clip found, one after another, before anything is copied. The camera has
 * no screen, so this is the first time the directors see what they filmed (SPEC 4.8).
 */
function WatchAll({ candidates }: { candidates: Candidate[] }) {
  const [at, setAt] = useState<number | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = at !== null ? candidates[at] : undefined;
  useEffect(() => {
    if (!current) return;
    let url = "";
    let live = true;
    // Read straight from the camera: reading never changes anything on it.
    void current.source.getFile().then((f) => {
      if (!live) return;
      url = URL.createObjectURL(f);
      setSrc(url);
    }, () => setAt((n) => (n === null ? null : n + 1)));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [current]);
  useEffect(() => {
    if (at !== null && !dialog.current?.open) dialog.current?.showModal();
    if (at !== null && at >= candidates.length) dialog.current?.close();
  }, [at, candidates.length]);
  return (
    <>
      <button type="button" onClick={() => setAt(0)}>▶ Watch them all</button>
      <dialog ref={dialog} onClose={() => {
        setAt(null);
        setSrc(null);
      }} aria-label="Watch your clips" className="wide">
        {current ? (
          <>
            <p className="status">{current.name}: {(at ?? 0) + 1} of {candidates.length}</p>
            {src ? <video key={src} src={src} autoPlay controls
              onEnded={() => setAt((n) => (n === null ? null : n + 1))} onError={() => setAt((n) => (n === null ? null : n + 1))} /> : null}
          </>
        ) : null}
        <p className="actions">
          <button type="button" onClick={() => setAt((n) => (n === null ? null : n + 1))}>Next clip ▶</button>
          <button type="button" onClick={() => dialog.current?.close()}>Close</button>
        </p>
      </dialog>
    </>
  );
}

function progressOf(state: ImportState): number {
  const total = state.candidates.filter((c) => c.copy).reduce((n, c) => n + (c.inspection?.size ?? 0), 0);
  const done = state.candidates.reduce((n, c) => n + (c.copy === "done" ? (c.inspection?.size ?? 0) : c.copy === "copying" ? (c.copiedBytes ?? 0) : 0), 0);
  return total ? done / total : 0;
}

export function Thumb({ clipId, sec, version }: { clipId: string; sec: number; version: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    thumbnail(clipId, sec).then((u) => live && setSrc(u), () => live && setSrc(null));
    return () => {
      live = false;
    };
  }, [clipId, sec, version]);
  return src ? <img src={src} alt="" /> : <div className="thumb-empty" />;
}

/**
 * Where the film's clips will go, the same size as a clip card, so the first clip takes
 * its place without moving anything else (backlog B14).
 */
function EmptySlot() {
  return (
    <li className="clip-card slot">
      <div className="thumb-empty slot-thumb" aria-hidden="true">🎬</div>
      <span className="name">Your clips go here</span>
      <span className="note">No clips yet.</span>
      {/* Keeps the height of a real card's buttons. */}
      <div className="row keep-space" aria-hidden="true">
        <button type="button" tabIndex={-1}>Rename</button>
        <button type="button" tabIndex={-1}>＋ Use again</button>
        <button type="button" tabIndex={-1}>Take out</button>
      </div>
    </li>
  );
}

function BinCard({ clip, version, onWatch, onRename, onAdd, onRemove }: {
  clip: BinClip; version: number; onWatch: () => void; onRename: (name: string) => void; onAdd: () => void; onRemove: () => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const missing = !clipRecord(clip.clipId) && version > 0;
  return (
    <li className={`clip-card${missing ? " problem" : ""}`} data-clip={clip.clipId}>
      <button type="button" className="thumb-button" onClick={onWatch} aria-label={`Watch ${clip.name}`} disabled={missing}>
        <Thumb clipId={clip.clipId} sec={Math.min(0.5, clip.durationSec / 2)} version={version} />
      </button>
      {renaming ? (
        <form onSubmit={(e) => {
          e.preventDefault();
          onRename(new FormData(e.currentTarget).get("name")?.toString() ?? "");
          setRenaming(false);
        }}>
          <label className="sr-only" htmlFor={`rename-${clip.clipId}`}>Clip name</label>
          <input id={`rename-${clip.clipId}`} name="name" type="text" defaultValue={clip.name} maxLength={60} autoFocus onBlur={(e) => e.currentTarget.form?.requestSubmit()} />
        </form>
      ) : <span className="name">{clip.name}</span>}
      <span className="note">{missing ? "This clip isn't in the browser any more." : formatLength(clip.durationSec)}</span>
      <div className="row">
        <button type="button" onClick={() => setRenaming(true)}>Rename</button>
        <button type="button" onClick={onAdd} disabled={missing}>＋ Use again</button>
        <button type="button" className="danger" onClick={onRemove}>Take out</button>
      </div>
    </li>
  );
}

function WatchClip({ clipId, onClose }: { clipId: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    dialog.current?.showModal();
    void clipUrl(clipId).then(setSrc);
  }, [clipId]);
  return (
    <dialog ref={dialog} onClose={onClose} aria-label="Watch the clip" className="wide">
      {src ? <video src={src} controls autoPlay /> : null}
      <p><button type="button" onClick={() => dialog.current?.close()}>Close</button></p>
    </dialog>
  );
}
