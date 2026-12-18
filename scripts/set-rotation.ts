// Sets a video's display rotation in place, by writing the matrix in its MP4 track header,
// as phones do for portrait video. Used by make-fake-phone.sh, because ffmpeg 6 (Ubuntu's, in CI)
// can't set it while copying and ffmpeg 7 changed how. A test tool, never shipped.
// Usage: node scripts/set-rotation.ts <file.mp4> <degrees counter-clockwise: 0, 90, 180 or 270>
import { readFileSync, writeFileSync } from "node:fs";

const [file, degArg] = process.argv.slice(2);
const deg = Number(degArg);
if (!file || ![0, 90, 180, 270].includes(deg)) {
  console.error("Usage: node scripts/set-rotation.ts <file.mp4> <0|90|180|270>");
  process.exit(1);
}

const ONE = 0x10000;
// a, b, c, d of the matrix, as ffmpeg 8 writes them for -display_rotation.
const MATRIX: Record<number, [number, number, number, number]> = {
  0: [ONE, 0, 0, ONE],
  90: [0, -ONE, ONE, 0],
  180: [-ONE, 0, 0, -ONE],
  270: [0, ONE, -ONE, 0],
};

const buf = readFileSync(file);
let at = -1;
let done = false;
while ((at = buf.indexOf("tkhd", at + 1)) > 0) {
  const version = buf[at + 4];
  const matrix = at + 4 + (version === 1 ? 52 : 40);
  const width = buf.readUInt32BE(matrix + 36);
  if (width === 0) continue; // not the video track
  const [a, b, c, d] = MATRIX[deg] as [number, number, number, number];
  buf.writeInt32BE(a, matrix);
  buf.writeInt32BE(b, matrix + 4);
  buf.writeInt32BE(c, matrix + 12);
  buf.writeInt32BE(d, matrix + 16);
  done = true;
  break;
}
if (!done) {
  console.error(`No video track header in ${file}`);
  process.exit(1);
}
writeFileSync(file, buf);
