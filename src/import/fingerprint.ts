// Spotting repeats (SPEC 4.7): file size plus a hash of the first and last 1 MB.
// Names are not used, because cameras reuse them after a card is wiped.

export const EDGE_BYTES = 1024 * 1024;

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function fingerprint(blob: Blob): Promise<string> {
  const head = blob.slice(0, Math.min(EDGE_BYTES, blob.size));
  // Overlaps the head for files under 2 MB. That's fine: the size is part of the fingerprint.
  const tail = blob.slice(Math.max(0, blob.size - EDGE_BYTES));
  const data = await new Blob([head, tail]).arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", data);
  return `${blob.size}-${hex(digest)}`;
}
