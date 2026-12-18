// Low-power mode (backlog B9): older laptops and 4 GB Chromebooks make smaller films (720p),
// show a smaller preview and use the smaller speech model, so nothing stutters or crashes.
// Decided from what the laptop says about itself, and from a slow Make My Movie last time; a
// grown-up can choose either way. Never changes a film's shape, only its size.
import { run } from "./import/library.ts";

export type PowerChoice = "auto" | "full" | "low";

type Hints = { deviceMemoryGb?: number | undefined; cores?: number | undefined; slowBefore?: boolean };

/** What the laptop's own numbers suggest. Unknown numbers don't count against it. */
export function looksLowPower(h: Hints): boolean {
  if (h.slowBefore) return true;
  if (h.deviceMemoryGb !== undefined && h.deviceMemoryGb <= 4) return true;
  if (h.cores !== undefined && h.cores <= 4) return true;
  return false;
}

export function decide(choice: PowerChoice, h: Hints): boolean {
  return choice === "low" || (choice === "auto" && looksLowPower(h));
}

const CHOICE = "powerChoice";
const SLOW = "slowExport";

let choice: PowerChoice = "auto";
let slowBefore = false;
const hints = (): Hints => ({
  deviceMemoryGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  cores: navigator.hardwareConcurrency || undefined,
  slowBefore,
});

/** Reads the saved choice. Call once at startup; until then, the laptop's own numbers decide. */
export async function loadPower(): Promise<void> {
  const [c, s] = await Promise.all([
    run<PowerChoice | undefined>("settings", "readonly", (st) => st.get(CHOICE) as IDBRequest<PowerChoice | undefined>).catch(() => undefined),
    run<boolean | undefined>("settings", "readonly", (st) => st.get(SLOW) as IDBRequest<boolean | undefined>).catch(() => undefined),
  ]);
  choice = c ?? "auto";
  slowBefore = s === true;
}

export function lowPower(): boolean {
  return decide(choice, hints());
}

export function powerChoice(): PowerChoice {
  return choice;
}

/** Why low-power mode is on, for grown-ups, or null when it isn't. */
export function lowPowerReason(): string | null {
  if (!lowPower()) return null;
  if (choice === "low") return "You chose smaller films.";
  const h = hints();
  if (h.slowBefore) return "Making a film was slow on this laptop last time.";
  return "This laptop has little memory or few processors.";
}

export async function setPowerChoice(c: PowerChoice): Promise<void> {
  choice = c;
  await run("settings", "readwrite", (st) => st.put(c, CHOICE)).catch(() => undefined);
}

/** Make My Movie ran slower than the film plays: use low-power mode from next time. */
export async function rememberSlow(): Promise<void> {
  slowBefore = true;
  await run("settings", "readwrite", (st) => st.put(true, SLOW)).catch(() => undefined);
}
