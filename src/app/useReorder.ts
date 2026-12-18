// Reordering the film's parts by dragging, with a finger or a mouse (backlog B11).
// Pointer events, because HTML drag and drop doesn't work with touch on iPads.
// - Touch or pen: hold for a moment to pick a part up, then slide it. A quick sideways swipe
//   scrolls the row, as children expect: the parts tell the browser they only scroll the page up
//   and down (touch-action: pan-y), so the row's sideways scrolling is done here.
// - Mouse: press and move a little.
// While a part is held, the others show where it will land, and the row scrolls by itself near
// its edges. The ◀ ▶ buttons stay for anyone who finds dragging hard, and for the keyboard.
import { useCallback, useEffect, useRef, useState } from "react";

const HOLD_MS = 300;
const SLOP_PX = 8;
const EDGE_PX = 48;

type Press = { index: number; x: number; y: number; lastX: number; id: number; touch: boolean; timer: number; el: HTMLElement; scrolling: boolean };

export function useReorder(count: number, onMove: (from: number, to: number) => void) {
  const row = useRef<HTMLOListElement>(null);
  const press = useRef<Press | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const heldRef = useRef<number | null>(null);
  const dropRef = useRef<number | null>(null);
  const swallowClick = useRef(false);

  const set = (h: number | null, d: number | null) => {
    heldRef.current = h;
    dropRef.current = d;
    setHeld(h);
    setDropAt(d);
  };

  /** Which gap the pointer is over: 0 is before the first part, count is after the last. */
  const gapAt = useCallback((x: number): number => {
    const items = row.current ? [...row.current.children] as HTMLElement[] : [];
    for (let i = 0; i < items.length; i++) {
      const r = items[i]?.getBoundingClientRect();
      if (r && x < r.left + r.width / 2) return i;
    }
    return items.length;
  }, []);

  const end = useCallback((drop: boolean) => {
    const p = press.current;
    if (p) window.clearTimeout(p.timer);
    const from = heldRef.current;
    const to = dropRef.current;
    if (drop && from !== null && to !== null && to !== from && to !== from + 1) onMove(from, to > from ? to - 1 : to);
    if (from !== null || p?.scrolling) swallowClick.current = true;
    press.current = null;
    set(null, null);
  }, [onMove]);

  // While a part is held, stop the page from scrolling under the finger.
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const stop = (e: TouchEvent) => {
      if (heldRef.current !== null && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchmove", stop, { passive: false });
    return () => el.removeEventListener("touchmove", stop);
  }, []);

  const pick = (p: Press) => {
    try {
      p.el.setPointerCapture(p.id);
    } catch {
      // The pointer may already be gone.
    }
    set(p.index, p.index);
    navigator.vibrate?.(10);
  };

  /** Spread onto each part's button. */
  const handlers = (index: number) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0 || count < 2) return;
      const touch = e.pointerType !== "mouse";
      const p: Press = { index, x: e.clientX, y: e.clientY, lastX: e.clientX, id: e.pointerId, touch, timer: 0, el: e.currentTarget, scrolling: false };
      press.current = p;
      if (touch) p.timer = window.setTimeout(() => press.current === p && pick(p), HOLD_MS);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      const moved = Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP_PX;
      if (p.scrolling) {
        if (row.current) row.current.scrollLeft -= e.clientX - p.lastX;
        p.lastX = e.clientX;
        return;
      }
      if (heldRef.current === null) {
        if (!moved) return;
        // A finger that moves before the hold is up is scrolling the row, not picking up.
        if (p.touch) {
          window.clearTimeout(p.timer);
          p.scrolling = true;
          swallowClick.current = true;
          p.lastX = e.clientX;
          return;
        }
        pick(p);
      }
      const gap = gapAt(e.clientX);
      if (gap !== dropRef.current) set(heldRef.current, gap);
      // Scroll the row near its edges.
      const box = row.current?.getBoundingClientRect();
      if (box && row.current) {
        if (e.clientX < box.left + EDGE_PX) row.current.scrollLeft -= 12;
        else if (e.clientX > box.right - EDGE_PX) row.current.scrollLeft += 12;
      }
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    onClickCapture: (e: React.MouseEvent) => {
      // The click that ends a drag isn't a tap on the part.
      if (swallowClick.current) {
        swallowClick.current = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    onContextMenu: (e: React.MouseEvent) => {
      // A long press on a touch screen opens a menu otherwise.
      if (press.current?.touch) e.preventDefault();
    },
  });

  return { row, held, dropAt, handlers };
}
