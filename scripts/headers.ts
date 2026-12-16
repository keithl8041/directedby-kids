// Reads public/_headers so the dev server, tests and Cloudflare all use the same rules.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type HeaderRule = { path: string; headers: Record<string, string> };

export const headersFile = fileURLToPath(new URL("../public/_headers", import.meta.url));

export function parseHeaders(text: string): HeaderRule[] {
  const rules: HeaderRule[] = [];
  let current: HeaderRule | undefined;
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === "" || raw.trim().startsWith("#")) continue;
    if (!/^\s/.test(raw)) {
      current = { path: raw.trim(), headers: {} };
      rules.push(current);
      continue;
    }
    if (!current) throw new Error(`Header line before any path: ${raw}`);
    const line = raw.trim();
    if (line.startsWith("!")) {
      delete current.headers[line.slice(1).trim()];
      continue;
    }
    const colon = line.indexOf(":");
    if (colon < 1) throw new Error(`Not a header line: ${raw}`);
    current.headers[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  return rules;
}

export function readHeaders(): HeaderRule[] {
  return parseHeaders(readFileSync(headersFile, "utf8"));
}

/** Headers for every page, from the `/*` rule. */
export function siteHeaders(): Record<string, string> {
  const all = readHeaders().find((r) => r.path === "/*");
  if (!all) throw new Error("public/_headers has no /* rule");
  return all.headers;
}

export function parseCsp(csp: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const part of csp.split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) out.set(name, values);
  }
  return out;
}

export function formatCsp(csp: Map<string, string[]>): string {
  return [...csp].map(([k, v]) => [k, ...v].join(" ")).join("; ");
}
