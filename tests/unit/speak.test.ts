// Choosing the voice that reads the screen out loud (backlog B1).
import { describe, expect, it } from "vitest";
import { pickVoice, spoken } from "../../src/app/speak.ts";

const voice = (name: string, lang: string, localService: boolean, isDefault = false) =>
  ({ name, lang, localService, default: isDefault, voiceURI: name }) as SpeechSynthesisVoice;

describe("pickVoice", () => {
  it("prefers an English voice on this laptop, in the page's language", () => {
    const voices = [voice("Online US", "en-US", false, true), voice("Local US", "en-US", true), voice("Local GB", "en-GB", true), voice("Français", "fr-FR", true)];
    expect(pickVoice(voices, "en-GB")?.name).toBe("Local GB");
    expect(pickVoice(voices, "en-US")?.name).toBe("Local US");
  });

  it("takes an online English voice when that's all there is, and nothing when there's no English", () => {
    expect(pickVoice([voice("Online", "en_AU", false)])?.name).toBe("Online");
    expect(pickVoice([voice("Deutsch", "de-DE", true)])).toBeNull();
    expect(pickVoice([])).toBeNull();
  });
});

describe("spoken", () => {
  it("leaves icons out, so the voice doesn't read them", () => {
    expect(spoken("✨ Make my film")).toBe("Make my film");
    expect(spoken("🎬 Here's your film!  ⚠️ ")).toBe("Here's your film!");
  });
});
