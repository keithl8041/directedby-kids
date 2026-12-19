// The listening tool's early download (backlog B21): only when it's agreed to and sensible.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = { consent: true as boolean | null, key: "sk-test" as string | null, low: false, here: false, room: true };
const loads: string[] = [];

vi.mock("../../src/ai/listeningTool.ts", () => ({
  speechChoice: async () => ({ modelId: "base", device: "wasm", bytes: 100 }),
  speechConsent: { get: async () => state.consent },
  roomFor: async () => state.room,
}));
vi.mock("../../src/ai/keyStore.ts", () => ({ aiKey: { get: async () => state.key } }));
vi.mock("../../src/power.ts", () => ({ lowPower: () => state.low }));
vi.mock("../../src/speech/speech.ts", () => ({
  modelIsHere: async () => state.here,
  SpeechWorker: class {
    // Never finishes, like a download that's still going.
    load(modelId: string) {
      loads.push(modelId);
      return new Promise(() => undefined);
    }
    close() {}
  },
}));

const connection: { saveData?: boolean } = {};
const nav = { onLine: true, connection };

beforeEach(() => {
  Object.assign(state, { consent: true, key: "sk-test", low: false, here: false, room: true });
  loads.length = 0;
  nav.onLine = true;
  connection.saveData = false;
  vi.stubGlobal("navigator", nav);
  vi.resetModules();
});

afterEach(() => vi.unstubAllGlobals());

const early = () => import("../../src/ai/early.ts");

describe("fetchEarly", () => {
  it("downloads when listening is agreed to, and hands the download to the crew once", async () => {
    const { fetchEarly, takeEarly, fetchingEarly } = await early();
    await fetchEarly();
    await fetchEarly();
    expect(loads).toEqual(["base"]);
    expect(fetchingEarly()).toBe(true);
    expect(takeEarly("base", "wasm")).not.toBeNull();
    expect(takeEarly("base", "wasm")).toBeNull();
  });

  const cases: [string, () => void][] = [
    ["listening isn't agreed to", () => (state.consent = false)],
    ["listening hasn't been asked about", () => (state.consent = null)],
    ["there's no AI key", () => (state.key = null)],
    ["low-power mode is on", () => (state.low = true)],
    ["the browser's data saver is on", () => (connection.saveData = true)],
    ["it's offline", () => (nav.onLine = false)],
    ["the listening tool is already here", () => (state.here = true)],
    ["there isn't room", () => (state.room = false)],
  ];
  for (const [when, set] of cases) {
    it(`doesn't download when ${when}`, async () => {
      set();
      const { fetchEarly, fetchingEarly } = await early();
      await fetchEarly();
      expect(loads).toEqual([]);
      expect(fetchingEarly()).toBe(false);
    });
  }
});
