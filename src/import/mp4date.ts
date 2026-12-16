// Reads the recording time from an MP4 or MOV file's movie header (moov/mvhd).
// Only the box headers and the mvhd box are read, wherever moov sits in the file.

const MP4_EPOCH_OFFSET = 2082844800; // seconds from 1904-01-01 to 1970-01-01

async function bytes(blob: Blob, start: number, length: number): Promise<DataView> {
  const buf = await blob.slice(start, Math.min(start + length, blob.size)).arrayBuffer();
  return new DataView(buf);
}

function type(view: DataView, at: number): string {
  return String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
}

/** Finds a box among the children in [start, end). Returns the payload range. */
async function findBox(blob: Blob, start: number, end: number, want: string): Promise<{ start: number; end: number } | null> {
  let at = start;
  while (at + 8 <= end) {
    const head = await bytes(blob, at, 16);
    if (head.byteLength < 8) return null;
    let size = head.getUint32(0);
    let headerSize = 8;
    if (size === 1) {
      if (head.byteLength < 16) return null;
      size = Number(head.getBigUint64(8));
      headerSize = 16;
    } else if (size === 0) {
      size = end - at;
    }
    if (size < headerSize) return null;
    if (type(head, 4) === want) return { start: at + headerSize, end: Math.min(at + size, end) };
    at += size;
  }
  return null;
}

/** The creation time in the file, or null if it is missing, zero or unreadable. */
export async function readMp4CreationTime(blob: Blob): Promise<Date | null> {
  try {
    const moov = await findBox(blob, 0, blob.size, "moov");
    if (!moov) return null;
    const mvhd = await findBox(blob, moov.start, moov.end, "mvhd");
    if (!mvhd) return null;
    const v = await bytes(blob, mvhd.start, 12);
    const version = v.getUint8(0);
    const seconds = version === 1 ? Number(v.getBigUint64(4)) : v.getUint32(4);
    if (seconds === 0) return null;
    return new Date((seconds - MP4_EPOCH_OFFSET) * 1000);
  } catch {
    return null;
  }
}
