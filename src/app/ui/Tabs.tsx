// Tabs inside a step. One look and one behaviour everywhere: the current tab is filled,
// and the arrow keys move between tabs (WAI-ARIA tabs pattern, manual activation).
// With no current tab, none is open, and the first one can be reached with Tab.
import { useRef } from "react";

export type TabItem<T extends string> = { id: T; label: string };

export function Tabs<T extends string>({ label, items, current, onChange }: {
  label: string;
  items: TabItem<T>[];
  current: T | null;
  onChange: (id: T) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const move = (from: number, by: number) => {
    const next = (from + by + items.length) % items.length;
    list.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} ref={list}>
      {items.map((t, i) => (
        <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={t.id === current}
          tabIndex={t.id === current || (current === null && i === 0) ? 0 : -1}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") move(i, 1);
            else if (e.key === "ArrowLeft") move(i, -1);
            else return;
            e.preventDefault();
          }}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
