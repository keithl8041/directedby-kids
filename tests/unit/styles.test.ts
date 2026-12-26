// The stylesheet keeps to its tokens (backlog B0): no raw colours or px font sizes outside
// :root, and every pair of text and background colours is easy to read (WCAG AA).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../src/app/app.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rootBlock = /:root\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
const outside = css.replace(rootBlock, "");

const tokens = new Map<string, string>();
for (const m of rootBlock.matchAll(/(--[\w-]+):\s*([^;]+);/g)) tokens.set(m[1] ?? "", (m[2] ?? "").trim());

function rgb(token: string): [number, number, number] {
  const hex = tokens.get(token);
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`${token} is not a 6-digit colour: ${hex}`);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(rgb(a)), luminance(rgb(b))].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

describe("stylesheet", () => {
  it("uses no raw colours outside the tokens", () => {
    const raw = outside.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi) ?? [];
    expect(raw).toEqual([]);
  });

  it("uses no px font sizes outside the tokens", () => {
    expect(outside.match(/font-size:\s*[\d.]+px/g) ?? []).toEqual([]);
  });

  it("uses only tokens that exist", () => {
    const used = new Set([...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1] ?? ""));
    expect([...used].filter((t) => !tokens.has(t))).toEqual([]);
  });

  // Text on its background, as used in app.css. 4.5 for body text, 3 for big text and outlines.
  const pairs: [string, string, number][] = [
    ["--ink", "--paper", 4.5],
    ["--ink", "--card", 4.5],
    ["--ink-soft", "--paper", 4.5],
    ["--ink-soft", "--card", 4.5],
    ["--ink-soft", "--brand-tint", 4.5],
    ["--brand", "--paper", 4.5],
    ["--brand-dark", "--card", 4.5],
    ["--brand-dark", "--brand-tint", 4.5],
    ["--on-brand", "--brand", 4.5],
    ["--on-brand", "--brand-dark", 4.5],
    ["--ink", "--chosen", 4.5],
    // White words across the whole gradient, and the gradient as words on the page.
    ["--on-brand", "--glow-1", 4.5],
    ["--on-brand", "--glow-2", 4.5],
    ["--on-brand", "--glow-3", 4.5],
    ["--glow-1", "--paper", 4.5],
    ["--glow-2", "--paper", 3],
    ["--chosen-ink", "--chosen", 4.5],
    ["--chosen-ink", "--card", 4.5],
    ["--chosen-ink", "--paper", 4.5],
    ["--brand", "--brand-tint", 4.5],
    ["--ink-soft", "--tray", 4.5],
    ["--ink-soft", "--wash-cool", 4.5],
    ["--ink-soft", "--chosen", 4.5],
    ["--problem", "--paper", 4.5],
    ["--set-gold", "--screen", 4.5],
    ["--ink", "--info-tint", 4.5],
    ["--ink", "--good-tint", 4.5],
    ["--ink", "--problem-tint", 4.5],
    ["--problem", "--card", 4.5],
    ["--problem", "--problem-tint", 4.5],
    ["--ink", "--brand-tint", 4.5],
    ["--brand-dark", "--paper", 4.5],
    ["--on-brand", "--thumb", 4.5],
    // Outlines and borders that show where things are.
    ["--focus", "--card", 3],
    ["--brand", "--card", 3],
    ["--good", "--good-tint", 4.5],
  ];
  it.each(pairs)("%s on %s is easy to read", (fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
  });
});
