import { prepare, usePainted } from "./Decor";

/**
 * A drawing behind (or over) its parent, repainted when the parent changes
 * size. `pad` gives it room outside the parent: a number or [top, side, bottom].
 * `paint(ctx, w, h)` draws with (0, 0) at the parent's corner.
 */
export const Painted = ({ paint, pad = 0, deps = [], className = "", cap }) => {
  const [top, side, bottom] = Array.isArray(pad) ? pad : [pad, pad, pad];
  const ref = usePainted((canvas, { width: w, height: h }) => {
    const ctx = prepare(canvas, w + side * 2, h + top + bottom, cap);
    canvas.style.left = `${-side}px`;
    canvas.style.top = `${-top}px`;
    ctx.translate(side, top);
    paint(ctx, w, h);
  }, deps);
  return (
    <canvas ref={ref} className={`painted ${className}`} aria-hidden="true" />
  );
};
