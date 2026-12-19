// 🔊: reads words on the screen out loud (backlog B1). It reads exactly what's shown: either
// the `text` it's given (the same string the screen shows) or, with `of`, the words inside an
// element at the moment it's pressed. Hidden when the browser has no voice.
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { say, sayIfAuto, spoken, useSpeech } from "../speak.ts";

const BLOCK = /^(P|DIV|LI|H\d|BUTTON|LABEL|SUMMARY)$/;

/** The words in an element, as shown, leaving out anything marked data-say-skip (like this button). */
export function textOf(el: Element): string {
  let out = "";
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) out += node.textContent ?? "";
    // A closed "more" section: only its title shows.
    else if (node instanceof HTMLDetailsElement && !node.open) {
      const summary = node.querySelector("summary");
      if (summary) out += ` ${textOf(summary)}. `;
    } else if (node instanceof HTMLElement && !node.hasAttribute("data-say-skip") && node.getAttribute("aria-hidden") !== "true" && !node.hidden) {
      const block = BLOCK.test(node.tagName);
      const inner = textOf(node);
      // A pause between separate things, like a heading and what follows it.
      out += block && inner && !/[.!?…:]$/.test(inner) ? ` ${inner}. ` : ` ${inner} `;
    }
  }
  return out.replace(/\s+/g, " ").replace(/\s+([.,!?])/g, "$1").trim();
}

export function Say({ text, of, auto = false }: {
  text?: string;
  of?: RefObject<HTMLElement | null>;
  /** Read it straight away when it appears, if reading automatically is switched on. */
  auto?: boolean;
}) {
  const { voice, speaking } = useSpeech();
  const words = () => text ?? (of?.current ? textOf(of.current) : "");
  useEffect(() => {
    if (auto && voice) sayIfAuto(words());
    // Only when it first appears, a voice arrives, or its words change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, voice, text]);
  if (!voice) return null;
  const now = !!speaking && speaking === spoken(words());
  return (
    <button type="button" className="say" data-say-skip aria-pressed={now} aria-label={now ? "Stop reading" : "Read this out loud"}
      title={now ? "Stop reading" : "Read this out loud"} onClick={() => say(words())}>
      🔊
    </button>
  );
}

/**
 * An instruction with a 🔊 beside it, read straight away if reading automatically is on.
 * `say` reads more than the instruction itself, such as the choices that follow it.
 */
export function Instruction({ children, auto = true, say }: { children: ReactNode; auto?: boolean; say?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="instruction" ref={ref}>
      <div className="instruction-words">{children}</div>
      {say === undefined ? <Say of={ref} auto={auto} /> : <Say text={say} auto={auto} />}
    </div>
  );
}
