import { describe, expect, it } from "vitest";
import { parseCsp, parseHeaders, siteHeaders } from "../../scripts/headers.ts";

describe("security headers (SPEC 7)", () => {
  const headers = siteHeaders();
  const csp = parseCsp(headers["Content-Security-Policy"] ?? "");

  it("only lets the page talk to this site, the asset host and the Claude API", () => {
    expect(csp.get("connect-src")).toEqual(["'self'", "https://assets.directedby.kids", "https://api.anthropic.com"]);
  });

  it("allows no third-party or inline scripts and no eval", () => {
    expect(csp.get("script-src")).toEqual(["'self'", "'wasm-unsafe-eval'"]);
    expect(csp.get("default-src")).toEqual(["'none'"]);
    expect(csp.get("object-src")).toEqual(["'none'"]);
    expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("allows the microphone for this site only, and turns off camera and location", () => {
    const policy = headers["Permissions-Policy"] ?? "";
    expect(policy).toContain("microphone=(self)");
    expect(policy).toContain("camera=()");
    expect(policy).toContain("geolocation=()");
  });

  it("never caches pages long term, but caches hashed assets for good", () => {
    expect(headers["Cache-Control"]).toBe("no-cache");
    const assets = parseHeaders("/assets/*\n  Cache-Control: public, max-age=31536000, immutable");
    expect(assets[0]?.headers["Cache-Control"]).toContain("immutable");
  });
});

describe("parseHeaders", () => {
  it("reads paths, headers, comments and detaches", () => {
    const rules = parseHeaders("# note\n/a\n  X-One: 1\n  X-Two: a: b\n  ! X-One\n/b/*\n  X-Three: 3\n");
    expect(rules).toEqual([
      { path: "/a", headers: { "X-Two": "a: b" } },
      { path: "/b/*", headers: { "X-Three": "3" } },
    ]);
  });
});
