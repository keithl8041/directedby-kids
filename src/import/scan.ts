// Finding video files on a camera, card or folder (SPEC 4.7, step 3).
// Works on plain path strings so the same rules apply to folder handles,
// file pickers and drag and drop.

export type SourceFile = {
  /** Path inside the chosen folder, using "/" (e.g. "DCIM/100MEDIA/MOV_0001.MP4"). */
  path: string;
  name: string;
  getFile(): Promise<File>;
};

export type Ignored = { path: string; reason: string };

const VIDEO = new Set(["mp4", "mov", "m4v", "webm"]);
/** Video we recognise but can't open yet, so we name it instead of ignoring it. */
const UNSUPPORTED_VIDEO = new Set(["avi", "mts", "m2ts", "3gp", "mkv", "wmv"]);
/** Folders operating systems and cameras use for rubbish and thumbnails. */
const SKIP_FOLDERS = new Set([
  "$recycle.bin", "system volume information", "recycler", "lost.dir",
  "thumbnails", "thumbnail", "thm", ".thumbnails", "misc",
]);

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** Whether to look inside a folder. Returns the reason to skip it, or null. */
export function skipFolder(name: string): string | null {
  if (name.startsWith(".")) return "hidden folder";
  if (SKIP_FOLDERS.has(name.toLowerCase())) return "system or thumbnail folder";
  return null;
}

export type FileKind = { kind: "video" } | { kind: "unsupported-video" } | { kind: "ignore"; reason: string };

export function classifyFile(path: string): FileKind {
  const parts = path.split("/");
  const name = parts[parts.length - 1] ?? "";
  for (const folder of parts.slice(0, -1)) {
    const why = skipFolder(folder);
    if (why) return { kind: "ignore", reason: why };
  }
  if (name.startsWith("._")) return { kind: "ignore", reason: "Mac hidden file" };
  if (name.startsWith(".")) return { kind: "ignore", reason: "hidden file" };
  const ext = extensionOf(name);
  if (VIDEO.has(ext)) return { kind: "video" };
  if (UNSUPPORTED_VIDEO.has(ext)) return { kind: "unsupported-video" };
  return { kind: "ignore", reason: "not a video" };
}

export type ScanResult = { videos: SourceFile[]; unsupported: SourceFile[]; ignored: Ignored[] };

function emptyResult(): ScanResult {
  return { videos: [], unsupported: [], ignored: [] };
}

function add(result: ScanResult, file: SourceFile) {
  const kind = classifyFile(file.path);
  if (kind.kind === "video") result.videos.push(file);
  else if (kind.kind === "unsupported-video") result.unsupported.push(file);
  else result.ignored.push({ path: file.path, reason: kind.reason });
}

/** Searches every subfolder of a folder handle. Only reads: never writes, renames or deletes. */
export async function scanDirectory(dir: FileSystemDirectoryHandle, prefix = "", result = emptyResult()): Promise<ScanResult> {
  for await (const entry of dir.values()) {
    const path = prefix + entry.name;
    if (entry.kind === "directory") {
      const why = skipFolder(entry.name);
      if (why) result.ignored.push({ path: path + "/", reason: why });
      else await scanDirectory(entry, path + "/", result);
    } else {
      add(result, { path, name: entry.name, getFile: () => entry.getFile() });
    }
  }
  return result;
}

/** For the file picker and for files dropped without a folder handle. */
export function scanFiles(files: Iterable<File>): ScanResult {
  const result = emptyResult();
  for (const file of files) {
    const path = file.webkitRelativePath || file.name;
    add(result, { path, name: file.name, getFile: () => Promise.resolve(file) });
  }
  return result;
}

export function mergeScans(scans: ScanResult[]): ScanResult {
  const out = emptyResult();
  for (const s of scans) {
    out.videos.push(...s.videos);
    out.unsupported.push(...s.unsupported);
    out.ignored.push(...s.ignored);
  }
  return out;
}

/** Natural order, so MOV_2 comes before MOV_10. */
export function comparePaths(a: string, b: string): number {
  return a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });
}
