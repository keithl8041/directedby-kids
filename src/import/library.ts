// What has been copied so far, and the saved camera folder (SPEC 4.7 "Next time").
// IndexedDB, with a schema version.

export type ClipRecord = {
  id: string;
  /** Name in the browser's private storage, e.g. "3f2a....mp4". */
  storedName: string;
  fingerprint: string;
  originalName: string;
  originalPath: string;
  size: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  audioCodec: string | null;
  /** ISO time, or null when the camera's date couldn't be believed. */
  recordedAt: string | null;
  oops: boolean;
  cutOff: boolean;
  importedAt: string;
};

const DB_NAME = "directedby-kids";
const DB_VERSION = 3;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      // Each step only adds stores, so it is safe to run on any older version.
      if (!db.objectStoreNames.contains("clips")) {
        const clips = db.createObjectStore("clips", { keyPath: "id" });
        clips.createIndex("fingerprint", "fingerprint", { unique: false });
      }
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings");
      // Version 2: films (src/project/store.ts).
      if (!db.objectStoreNames.contains("projects")) db.createObjectStore("projects", { keyPath: "id" });
      // Version 3: what the AI helper learned about each clip (src/ai/analyse.ts).
      if (!db.objectStoreNames.contains("analysis")) db.createObjectStore("analysis", { keyPath: "clipId" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Couldn't open the browser's storage"));
  });
}

export async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? new Error("Storage error"));
      tx.onabort = () => reject(tx.error ?? new Error("Storage error"));
    });
  } finally {
    db.close();
  }
}

export const library = {
  all: () => run<ClipRecord[]>("clips", "readonly", (s) => s.getAll() as IDBRequest<ClipRecord[]>),
  add: (clip: ClipRecord) => run("clips", "readwrite", (s) => s.put(clip)),
  remove: (id: string) => run("clips", "readwrite", (s) => s.delete(id)),
  clear: () => run("clips", "readwrite", (s) => s.clear()),
  async fingerprints(): Promise<Map<string, ClipRecord>> {
    return new Map((await library.all()).map((c) => [c.fingerprint, c]));
  },
  getCamera: () => run<FileSystemDirectoryHandle | undefined>("settings", "readonly", (s) => s.get("camera") as IDBRequest<FileSystemDirectoryHandle | undefined>),
  setCamera: (handle: FileSystemDirectoryHandle) => run("settings", "readwrite", (s) => s.put(handle, "camera")),
  forgetCamera: () => run("settings", "readwrite", (s) => s.delete("camera")),
};
