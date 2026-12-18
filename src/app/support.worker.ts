// Answers one question for support.ts: can this browser write files from a worker?
// (FileSystemSyncAccessHandle is only available inside workers.)
const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.postMessage(typeof FileSystemFileHandle !== "undefined" && "createSyncAccessHandle" in FileSystemFileHandle.prototype);
