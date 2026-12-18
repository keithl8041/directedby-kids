// What children and grown-ups are told about clips that can't be used (backlog B7).
import { describe, expect, it } from "vitest";
import { phoneFormatText, problemMessage, problemText } from "../../src/import/messages.ts";

describe("problemMessage", () => {
  it("tells families how to avoid phone video this laptop can't play", () => {
    expect(problemMessage("cant-play", "hevc")).toBe(phoneFormatText);
    expect(problemMessage("cant-play", "hvc1.1.6.L93.B0")).toBe(phoneFormatText);
    expect(phoneFormatText).toContain("Most Compatible");
  });

  it("keeps the plain message for other kinds", () => {
    expect(problemMessage("cant-play", "av1")).toBe(problemText["cant-play"]);
    expect(problemMessage("cant-play")).toBe(problemText["cant-play"]);
    expect(problemMessage("empty", "hevc")).toBe(problemText.empty);
  });
});
