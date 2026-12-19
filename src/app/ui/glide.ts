// A picture glides from where it was to where it lands (backlog B14), so a child sees
// where their clip went instead of the screen jumping. A copy of the picture flies on
// top of the page; the real card fades in under it at the end. Off with reduced motion.

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Takes a snapshot of `from` now, then, once the change has been drawn, glides it to the
 * element `findTarget` returns. Call it just before making the change.
 */
export function glide(from: Element | null, findTarget: () => Element | null, ms = 450): void {
  if (!from || reduced()) return;
  const start = from.getBoundingClientRect();
  if (!start.width || !start.height) return;
  const ghost = from.cloneNode(true) as HTMLElement;
  Object.assign(ghost.style, {
    position: "fixed", left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px`,
    margin: "0", zIndex: "50", pointerEvents: "none", transformOrigin: "top left", boxShadow: "0 8px 24px rgb(29 21 48 / 0.3)",
  });
  ghost.setAttribute("aria-hidden", "true");
  // Two frames: React commits, then the browser lays out the new place.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const target = findTarget();
    if (!target) return;
    // Bring the landing place into view first; the copy still starts where the child pressed.
    target.scrollIntoView({ block: "nearest" });
    const end = target.getBoundingClientRect();
    if (!end.width || !end.height) return;
    document.body.append(ghost);
    const dx = end.left - start.left;
    const dy = end.top - start.top;
    const sx = end.width / start.width;
    const sy = end.height / start.height;
    const land = target.animate([{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], { duration: ms, easing: "ease-out" });
    const fly = ghost.animate(
      [
        { transform: "none" },
        { transform: `translate(${dx / 2}px, ${dy / 2 - 40}px) scale(${(1 + sx) / 2}, ${(1 + sy) / 2}) rotate(-3deg)`, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
      ],
      { duration: ms, easing: "ease-in-out" },
    );
    const done = () => {
      ghost.remove();
      land.cancel();
    };
    fly.onfinish = done;
    fly.oncancel = done;
  }));
}
