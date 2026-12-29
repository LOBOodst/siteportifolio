/*
  Small physical answers for things on the page. Each one is a spring written
  out as keyframes, so the browser can run it off the main thread.
*/

export const calm = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const EASE = "cubic-bezier(0.37, 0, 0.63, 1)";

const play = (el, frames, options) => {
  if (!el || calm()) return null;
  // Adds to whatever pose the element already has
  return el.animate(
    frames.map((transform) => ({ transform, easing: EASE })),
    { composite: "add", ...options },
  );
};

const quietFor = new WeakMap();
const busy = (el, ms) => {
  const now = performance.now();
  if ((quietFor.get(el) ?? 0) > now) return true;
  quietFor.set(el, now + ms);
  return false;
};

/** Hangs from its transform-origin and swings until it runs out of energy. */
export const swing = (el, angle = 5, { ms = 2600, delay = 0 } = {}) => {
  if (!el || busy(el, ms * 0.22)) return;
  const frames = ["rotate(0deg)"];
  let a = angle;
  for (let i = 0; i < 7; i++) {
    frames.push(`rotate(${a.toFixed(2)}deg)`);
    a *= -0.62;
  }
  frames.push("rotate(0deg)");
  play(el, frames, { duration: ms, delay });
};

/** Loose things knocking about in place. */
export const rattle = (el, power = 1) => {
  if (!el || busy(el, 260)) return;
  const frames = ["translate(0, 0) rotate(0deg)"];
  let a = power;
  for (let i = 0; i < 7; i++) {
    const d = i % 2 ? -1 : 1;
    frames.push(
      `translate(${(d * a * 1.6).toFixed(2)}px, ${(-Math.abs(a) * (i % 3 ? 1 : 2.6)).toFixed(2)}px) rotate(${(d * a * 1.7).toFixed(2)}deg)`,
    );
    a *= 0.7;
  }
  frames.push("translate(0, 0) rotate(0deg)");
  play(el, frames, { duration: 620 });
};

/** A short jump: crouch, up, land, settle. */
export const hop = (el, px = 12, delay = 0) => {
  if (!el || busy(el, 300)) return;
  play(
    el,
    [
      "translateY(0) scale(1, 1)",
      `translateY(${px * 0.16}px) scale(1.05, 0.94)`,
      `translateY(${-px}px) scale(0.97, 1.04)`,
      "translateY(0) scale(1.05, 0.94)",
      `translateY(${-px * 0.24}px) scale(0.99, 1.01)`,
      "translateY(0) scale(1, 1)",
    ],
    { duration: 560, delay },
  );
};
