// A message in a box: info (blue), good (green) or problem (pink). Each kind always has the
// same icon and colour, so children learn what a box means. Problems are announced straight
// away; other messages politely. Every message has a 🔊 to hear it (backlog B1). Text only: never HTML.
import { useRef, type ReactNode } from "react";
import { Say } from "./Say.tsx";

export type MessageKind = "info" | "good" | "problem";

const ICON: Record<MessageKind, string> = { info: "💡", good: "✅", problem: "⚠️" };

export function Message({ kind = "info", children, testId, live = true }: {
  kind?: MessageKind;
  children: ReactNode;
  testId?: string;
  /** False for a message that's there from the start, so it isn't read out on every visit. */
  live?: boolean;
}) {
  const role = !live ? undefined : kind === "problem" ? "alert" : "status";
  const words = useRef<HTMLDivElement>(null);
  return (
    <div className={`message${kind === "info" ? "" : ` ${kind}`}`} role={role}>
      <span className="icon" aria-hidden="true">{ICON[kind]}</span>
      <div className="words" data-testid={testId} ref={words}>{children}</div>
      <Say of={words} auto={live} />
    </div>
  );
}
