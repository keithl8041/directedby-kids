// Title cards and captions (SPEC 4.3), drawn with a 2D canvas. The same code runs
// in the preview on the page and in the export worker, so the words look the same.
// Text is untrusted: it is only ever drawn with fillText.
import type { TitleStyle } from "../film/film.ts";

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

type Look = { background: string; ink: string; font: string; shadow: string | null; border: string | null; upper: boolean };

export const TITLE_LOOKS: Record<TitleStyle, Look & { name: string }> = {
  bold: { name: "Bold", background: "#111", ink: "#fff", font: '800 {size}px system-ui, "Segoe UI", sans-serif', shadow: null, border: null, upper: false },
  fun: { name: "Fun", background: "#5b2a86", ink: "#ffd23f", font: '900 {size}px "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif', shadow: "#ee4266", border: null, upper: false },
  "old-movie": { name: "Old movie", background: "#2b1d0e", ink: "#f3e3c3", font: '700 {size}px Georgia, "Times New Roman", serif', shadow: null, border: "#f3e3c3", upper: true },
  comic: { name: "Comic", background: "#ffd23f", ink: "#111", font: '900 {size}px Impact, "Arial Black", system-ui, sans-serif', shadow: "#fff", border: "#111", upper: true },
};

const fontOf = (look: Look, size: number) => look.font.replace("{size}", String(Math.round(size)));

/** Breaks text into lines that fit the width. Keeps the directors' own line breaks. */
export function wrapLines(ctx: Ctx2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Largest font size, up to `max`, at which the text fits the box. */
function fit(ctx: Ctx2D, look: Look, text: string, boxW: number, boxH: number, max: number): { size: number; lines: string[] } {
  for (let size = max; size > 12; size *= 0.9) {
    ctx.font = fontOf(look, size);
    const lines = wrapLines(ctx, text, boxW);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest <= boxW && lines.length * size * 1.2 <= boxH) return { size, lines };
  }
  ctx.font = fontOf(look, 12);
  return { size: 12, lines: wrapLines(ctx, text, boxW) };
}

function drawLines(ctx: Ctx2D, look: Look, lines: string[], size: number, cx: number, cy: number) {
  const lineH = size * 1.2;
  const top = cy - (lines.length * lineH) / 2 + lineH / 2;
  ctx.font = fontOf(look, size);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    const y = top + i * lineH;
    if (look.shadow) {
      ctx.fillStyle = look.shadow;
      ctx.fillText(line, cx + size * 0.06, y + size * 0.06);
    }
    ctx.fillStyle = look.ink;
    ctx.fillText(line, cx, y);
  });
}

/** A full-frame card of words. With `credits`, the first line is small and the site's name sits underneath. */
export function drawCard(ctx: Ctx2D, w: number, h: number, text: string, style: TitleStyle, credits = false) {
  const look = TITLE_LOOKS[style];
  ctx.save();
  ctx.fillStyle = look.background;
  ctx.fillRect(0, 0, w, h);
  const unit = Math.min(w, h);
  if (look.border) {
    ctx.strokeStyle = look.border;
    ctx.lineWidth = unit * 0.012;
    const m = unit * 0.05;
    ctx.strokeRect(m, m, w - 2 * m, h - 2 * m);
  }
  const shown = look.upper ? text.toLocaleUpperCase("en-GB") : text;
  if (credits) {
    const [top = "", crew = ""] = shown.split("\n\n");
    const [first = "", ...rest] = top.split("\n");
    const small = unit * 0.06;
    ctx.font = fontOf(look, small);
    if (crew) {
      // With a crew: everything moves up to make room for the roles underneath.
      drawLines(ctx, look, [first], small, w / 2, h * 0.16);
      const names = fit(ctx, look, rest.join("\n"), w * 0.8, h * 0.22, unit * 0.11);
      drawLines(ctx, look, names.lines, names.size, w / 2, h * 0.32);
      const roles = fit(ctx, look, crew, w * 0.84, h * 0.38, unit * 0.06);
      drawLines(ctx, look, roles.lines, roles.size, w / 2, h * 0.63);
    } else {
      drawLines(ctx, look, [first], small, w / 2, h * 0.3);
      const names = fit(ctx, look, rest.join("\n"), w * 0.8, h * 0.34, unit * 0.13);
      drawLines(ctx, look, names.lines, names.size, w / 2, h * 0.54);
    }
    const site = unit * 0.035;
    drawLines(ctx, { ...look, shadow: null, font: '600 {size}px system-ui, "Segoe UI", sans-serif' }, ["directedby.kids"], site, w / 2, h * 0.86);
  } else {
    const { size, lines } = fit(ctx, look, shown, w * 0.84, h * 0.7, unit * 0.14);
    drawLines(ctx, look, lines, size, w / 2, h / 2);
  }
  ctx.restore();
}

/** Words along the bottom of the picture, on a dark band so they can be read on any shot. Transparent elsewhere. */
export function drawCaption(ctx: Ctx2D, w: number, h: number, text: string) {
  ctx.clearRect(0, 0, w, h);
  const unit = Math.min(w, h);
  const look: Look = { background: "", ink: "#fff", font: '700 {size}px system-ui, "Segoe UI", sans-serif', shadow: null, border: null, upper: false };
  const { size, lines } = fit(ctx, look, text, w * 0.86, h * 0.24, unit * 0.065);
  const bandH = lines.length * size * 1.2 + size * 0.8;
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(0, h - bandH - h * 0.05, w, bandH);
  drawLines(ctx, look, lines, size, w / 2, h - h * 0.05 - bandH / 2);
}
