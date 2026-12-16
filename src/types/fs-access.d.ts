// Parts of the File System Access API that TypeScript's DOM types leave out (Chrome and Edge).
// https://developer.mozilla.org/docs/Web/API/File_System_API

type FileSystemPermissionMode = "read" | "readwrite";

interface FileSystemHandle {
  queryPermission?(descriptor?: { mode?: FileSystemPermissionMode }): Promise<PermissionState>;
  requestPermission?(descriptor?: { mode?: FileSystemPermissionMode }): Promise<PermissionState>;
}

interface FileSystemFileHandle {
  move(newName: string): Promise<void>;
  move(destination: FileSystemDirectoryHandle, newName?: string): Promise<void>;
}

interface DirectoryPickerOptions {
  id?: string;
  mode?: FileSystemPermissionMode;
  startIn?: FileSystemHandle | "desktop" | "documents" | "downloads" | "music" | "pictures" | "videos";
}

interface Window {
  showDirectoryPicker?(options?: DirectoryPickerOptions): Promise<FileSystemDirectoryHandle>;
}

interface DataTransferItem {
  getAsFileSystemHandle?(): Promise<FileSystemHandle | null>;
}
