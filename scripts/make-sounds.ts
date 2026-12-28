// Makes the sound library. Most of it is made from code: simple synthesised effects and
// short music loops, so there's no licence question (SPEC 4.4). A few are real recordings,
// cut from the originals in scripts/recordings/, each with its own source and licence.
// Writes public/sounds/*.ogg (Opus) and src/sounds/manifest.json. Needs ffmpeg.
// Usage: node scripts/make-sounds.ts [id ...]   With ids, only those .ogg files are rewritten.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RATE = 48000;
const out = join(process.cwd(), "public", "sounds");

type Sound = { id: string; name: string; group: string; make: () => Float32Array };

// A little synthesiser. Everything is a function of time in seconds.
const TAU = Math.PI * 2;
let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
const buffer = (sec: number) => new Float32Array(Math.round(sec * RATE));
const env = (t: number, a: number, d: number) => (t < a ? t / a : Math.exp(-(t - a) / d));
const note = (n: number) => 440 * 2 ** ((n - 69) / 12);

function add(buf: Float32Array, start: number, sec: number, f: (t: number) => number) {
  const s0 = Math.round(start * RATE);
  for (let i = 0; i < sec * RATE && s0 + i < buf.length; i++) buf[s0 + i] = (buf[s0 + i] ?? 0) + f(i / RATE);
}

/** One-pole low-pass filter, in place. */
function lowpass(buf: Float32Array, hz: number | ((t: number) => number)) {
  let y = 0;
  for (let i = 0; i < buf.length; i++) {
    const f = typeof hz === "number" ? hz : hz(i / RATE);
    const a = 1 - Math.exp((-TAU * f) / RATE);
    y += a * ((buf[i] ?? 0) - y);
    buf[i] = y;
  }
  return buf;
}

/** Tone with a few harmonics, phase-accumulated so pitch can glide. */
function tone(buf: Float32Array, start: number, sec: number, hz: (t: number) => number, amp: (t: number) => number, harmonics = [1]) {
  let phase = 0;
  add(buf, start, sec, (t) => {
    phase += hz(t) / RATE;
    return amp(t) * harmonics.reduce((s, h, k) => s + Math.sin(TAU * phase * (k + 1)) * h, 0);
  });
}

function noise(buf: Float32Array, start: number, sec: number, amp: (t: number) => number, hz = 4000) {
  const part = buffer(sec);
  for (let i = 0; i < part.length; i++) part[i] = rand() * amp(i / RATE);
  lowpass(part, hz);
  add(buf, start, sec, (t) => part[Math.round(t * RATE)] ?? 0);
}

function normalise(buf: Float32Array, peak = 0.8) {
  const max = buf.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;
  for (let i = 0; i < buf.length; i++) buf[i] = ((buf[i] ?? 0) / max) * peak;
  // Short fades so nothing clicks.
  const fade = Math.min(480, buf.length / 4);
  for (let i = 0; i < fade; i++) {
    buf[i] = (buf[i] ?? 0) * (i / fade);
    buf[buf.length - 1 - i] = (buf[buf.length - 1 - i] ?? 0) * (i / fade);
  }
  return buf;
}

const kick = (b: Float32Array, at: number, v = 1) => tone(b, at, 0.3, (t) => 50 + 90 * Math.exp(-t * 30), (t) => v * Math.exp(-t * 12));
const snare = (b: Float32Array, at: number, v = 0.5) => noise(b, at, 0.2, (t) => v * Math.exp(-t * 25), 6000);
const hat = (b: Float32Array, at: number, v = 0.15) => noise(b, at, 0.05, (t) => v * Math.exp(-t * 80), 12000);

/** Repeats a bar pattern; `chords` are MIDI note lists, one per bar. */
function music(bpm: number, chords: number[][], fn: (b: Float32Array, bar: number, beat: number, chord: number[]) => void, bars = chords.length) {
  const beat = 60 / bpm;
  const b = buffer(bars * 4 * beat + 1);
  for (let bar = 0; bar < bars; bar++) fn(b, bar, beat, chords[bar % chords.length] ?? [60]);
  return b;
}

const SOUNDS: Sound[] = [
  { id: "boing", name: "Boing", group: "Funny", make: () => {
    const b = buffer(0.9);
    tone(b, 0, 0.9, (t) => 180 + 120 * Math.sin(TAU * 9 * t) * Math.exp(-t * 3), (t) => env(t, 0.005, 0.25), [1, 0.3]);
    return b;
  } },
  { id: "slide-up", name: "Slide whistle up", group: "Funny", make: () => {
    const b = buffer(0.8);
    tone(b, 0, 0.8, (t) => 500 + 1400 * (t / 0.8) ** 1.5, (t) => env(t, 0.03, 0.6) * (1 + 0.1 * Math.sin(TAU * 7 * t)));
    return b;
  } },
  { id: "slide-down", name: "Slide whistle down", group: "Funny", make: () => {
    const b = buffer(0.9);
    tone(b, 0, 0.9, (t) => 1900 - 1500 * (t / 0.9) ** 0.8, (t) => env(t, 0.03, 0.7) * (1 + 0.1 * Math.sin(TAU * 7 * t)));
    return b;
  } },
  { id: "pop", name: "Pop", group: "Funny", make: () => {
    const b = buffer(0.25);
    tone(b, 0, 0.25, (t) => 900 * Math.exp(-t * 20) + 200, (t) => Math.exp(-t * 40));
    return b;
  } },
  { id: "ta-da", name: "Ta-da!", group: "Epic", make: () => {
    const b = buffer(2);
    const chord = [60, 64, 67, 72];
    for (const n of chord) tone(b, 0, 0.18, () => note(n), (t) => env(t, 0.01, 0.1) * 0.5, [1, 0.6, 0.4, 0.3, 0.2]);
    for (const n of chord) tone(b, 0.22, 1.7, () => note(n) * (1 + 0.004 * Math.sin(TAU * 5 * 0.3)), (t) => env(t, 0.02, 0.9) * 0.5, [1, 0.6, 0.4, 0.3, 0.2]);
    return lowpass(b, 3500);
  } },
  { id: "drum-roll", name: "Drum roll", group: "Epic", make: () => {
    const b = buffer(2.6);
    for (let t = 0; t < 1.8; t += 0.045) snare(b, t, 0.15 + 0.25 * (t / 1.8));
    kick(b, 1.85, 1);
    noise(b, 1.85, 0.7, (t) => 0.6 * Math.exp(-t * 4), 9000);
    return b;
  } },
  { id: "whoosh", name: "Whoosh", group: "Epic", make: () => {
    const b = buffer(1);
    noise(b, 0, 1, (t) => Math.sin(Math.PI * t) ** 2, 3000);
    return lowpass(b, (t) => 400 + 3000 * Math.sin(Math.PI * t));
  } },
  { id: "ghost", name: "Friendly ghost", group: "Creepy", make: () => {
    const b = buffer(2.4);
    tone(b, 0, 2.4, (t) => 330 + 60 * Math.sin(TAU * 0.6 * t) + 8 * Math.sin(TAU * 6 * t), (t) => Math.sin((Math.PI * t) / 2.4) * 0.6, [1, 0.2]);
    return b;
  } },
  { id: "creak", name: "Creaky door", group: "Creepy", make: () => {
    const b = buffer(1.6);
    for (let t = 0; t < 1.5; t += 1 / (40 + 30 * Math.sin(t * 3))) noise(b, t, 0.02, (x) => 0.6 * Math.exp(-x * 200), 2500);
    tone(b, 0, 1.6, (t) => 180 + 60 * Math.sin(TAU * 0.7 * t), () => 0.08, [1, 0.5, 0.3]);
    return b;
  } },
  { id: "sparkle", name: "Magic sparkle", group: "Magic", make: () => {
    const b = buffer(1.4);
    [84, 88, 91, 96, 100, 103].forEach((n, i) => tone(b, i * 0.08, 0.9, () => note(n), (t) => env(t, 0.003, 0.25) * 0.4, [1, 0.2]));
    return b;
  } },
  { id: "ding", name: "Ding", group: "Magic", make: () => {
    const b = buffer(1.8);
    tone(b, 0, 1.8, () => note(88), (t) => env(t, 0.002, 0.6), [1, 0, 0.3, 0, 0.1]);
    return b;
  } },
  { id: "knock", name: "Knock knock", group: "Things", make: () => {
    const b = buffer(1.1);
    for (const at of [0, 0.22, 0.6]) {
      tone(b, at, 0.15, (t) => 140 + 80 * Math.exp(-t * 40), (t) => Math.exp(-t * 35));
      noise(b, at, 0.05, (t) => 0.4 * Math.exp(-t * 90), 1800);
    }
    return b;
  } },
  { id: "footsteps", name: "Footsteps", group: "Things", make: () => {
    const b = buffer(2.2);
    for (let i = 0; i < 5; i++) {
      tone(b, i * 0.42, 0.18, (t) => 90 + 40 * Math.exp(-t * 30), (t) => 0.8 * Math.exp(-t * 28));
      noise(b, i * 0.42, 0.12, (t) => 0.35 * Math.exp(-t * 40), 1200);
    }
    return b;
  } },
  { id: "rain", name: "Rain", group: "Weather", make: () => {
    const b = buffer(6);
    noise(b, 0, 6, () => 0.25, 5000);
    for (let i = 0; i < 260; i++) noise(b, Math.abs(rand()) * 5.9, 0.03, (t) => 0.5 * Math.exp(-t * 150), 7000);
    return b;
  } },
  { id: "wind", name: "Wind", group: "Weather", make: () => {
    const b = buffer(6);
    noise(b, 0, 6, (t) => 0.6 + 0.4 * Math.sin(TAU * 0.25 * t), 900);
    return lowpass(b, (t) => 300 + 250 * Math.sin(TAU * 0.3 * t));
  } },
  { id: "thunder", name: "Far-off thunder", group: "Weather", make: () => {
    const b = buffer(3.5);
    noise(b, 0, 3.5, (t) => env(t, 0.08, 0.9) * (1 + 0.5 * Math.sin(TAU * 3 * t)), 400);
    return lowpass(b, 300);
  } },
  { id: "music-happy", name: "Happy song", group: "Music", make: () =>
    music(120, [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], (b, bar, beat, ch) => {
      const t0 = bar * 4 * beat;
      for (let k = 0; k < 8; k++) tone(b, t0 + k * beat / 2, beat, () => note((ch[k % 3] ?? 60) + 12), (t) => env(t, 0.005, 0.18) * 0.3, [1, 0.3]);
      tone(b, t0, 4 * beat, () => note((ch[0] ?? 60) - 12), (t) => env(t, 0.01, 1) * 0.4, [1, 0.5]);
      for (let k = 0; k < 4; k++) {
        kick(b, t0 + k * beat, 0.5);
        hat(b, t0 + k * beat + beat / 2);
      }
    }, 8) },
  { id: "music-funny", name: "Funny song", group: "Music", make: () =>
    music(140, [[60, 64, 67], [62, 65, 69], [67, 71, 74], [60, 64, 67]], (b, bar, beat, ch) => {
      const t0 = bar * 4 * beat;
      const bass = [ch[0] ?? 60, (ch[0] ?? 60) + 7, (ch[0] ?? 60) + 12, (ch[0] ?? 60) + 7];
      bass.forEach((n, k) => tone(b, t0 + k * beat, beat * 0.5, () => note(n - 24), (t) => env(t, 0.005, 0.08) * 0.6, [1, 0.5, 0.3]));
      [0, 1.5, 2, 3].forEach((x, k) => tone(b, t0 + x * beat, beat * 0.4, () => note((ch[k % 3] ?? 60) + 12), (t) => env(t, 0.004, 0.06) * 0.3, [1, 0, 0.3]));
      for (let k = 0; k < 4; k++) (k % 2 ? snare : hat)(b, t0 + k * beat, 0.2);
    }, 8) },
  { id: "music-epic", name: "Epic song", group: "Music", make: () =>
    lowpass(music(90, [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]], (b, bar, beat, ch) => {
      const t0 = bar * 4 * beat;
      for (const n of ch) tone(b, t0, 4 * beat, () => note(n), (t) => env(t, 0.3, 3) * 0.18, [1, 0.5, 0.33, 0.25, 0.2]);
      tone(b, t0, 4 * beat, () => note((ch[0] ?? 57) - 24), (t) => env(t, 0.05, 2) * 0.5, [1, 0.5]);
      kick(b, t0, 1);
      kick(b, t0 + 1.5 * beat, 0.7);
      kick(b, t0 + 2 * beat, 1);
      snare(b, t0 + 3 * beat, 0.5);
    }, 8), 4000) },
  { id: "music-creepy", name: "Mysterious song", group: "Music", make: () =>
    music(70, [[57, 60, 64], [56, 60, 63], [57, 60, 64], [53, 57, 60]], (b, bar, beat, ch) => {
      const t0 = bar * 4 * beat;
      for (const n of ch) tone(b, t0, 4 * beat, () => note(n) * (1 + 0.003 * Math.sin(TAU * 0.5 * bar)), (t) => Math.sin((Math.PI * t) / (4 * beat)) * 0.15, [1, 0.2]);
      [0, 1, 2, 3].forEach((k) => tone(b, t0 + k * beat, beat, () => note((ch[k % 3] ?? 57) + 12), (t) => env(t, 0.002, 0.3) * 0.2, [1, 0, 0.2]));
    }, 8) },
];

// Real recordings, for sounds that code can't make convincingly.
const RECORDINGS = [
  {
    id: "applause", name: "Applause", group: "Things", from: "applause-40-people.ogg", sec: 6.5,
    // Turned up with the peaks held, no low rumble, and faded out before the room noise.
    filter: "aformat=channel_layouts=mono,aresample=48000,highpass=f=100,volume=6dB,alimiter=limit=0.85:level=false,afade=t=in:d=0.05,afade=t=out:st=5.5:d=1",
    source: "https://bigsoundbank.com/applause-from-40-people-7-s3523.html (cut from the original)",
    author: "Joseph Sardin, BigSoundBank",
    licence: "CC0 1.0 (public domain)",
  },
];

function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
const unknown = only.filter((id) => ![...SOUNDS, ...RECORDINGS].some((s) => s.id === id));
if (unknown.length) throw new Error(`No sound called ${unknown.join(", ")}`);
const wanted = (id: string) => !only.length || only.includes(id);
const tmp = mkdtempSync(join(tmpdir(), "sounds-"));
const manifest = [];
try {
  for (const s of SOUNDS) {
    const samples = normalise(s.make(), s.group === "Music" ? 0.7 : 0.85);
    const file = `${s.id}.ogg`;
    if (wanted(s.id)) {
      const wavPath = join(tmp, `${s.id}.wav`);
      writeFileSync(wavPath, wav(samples));
      execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", wavPath, "-c:a", "libopus", "-b:a", s.group === "Music" ? "48k" : "40k", join(out, file)]);
      console.log(`made ${file}`);
    }
    manifest.push({
      id: s.id, name: s.name, group: s.group, file,
      durationSec: Math.round((samples.length / RATE) * 1000) / 1000,
      source: "Made by scripts/make-sounds.ts in this repo",
      author: "Directed by Kids",
      licence: "Own work, same terms as this repo",
    });
  }
  for (const { from, sec, filter, ...s } of RECORDINGS) {
    const file = `${s.id}.ogg`;
    if (wanted(s.id)) {
      // -map_metadata -1: the credit is in the manifest, not in tags inside the file.
      execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-t", String(sec), "-i", join(process.cwd(), "scripts", "recordings", from), "-map_metadata", "-1", "-af", filter, "-c:a", "libopus", "-b:a", "64k", join(out, file)]);
      console.log(`made ${file}`);
    }
    manifest.push({ id: s.id, name: s.name, group: s.group, file, durationSec: sec, source: s.source, author: s.author, licence: s.licence });
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
writeFileSync(join(process.cwd(), "src", "sounds", "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`${manifest.length} sounds in the library`);
