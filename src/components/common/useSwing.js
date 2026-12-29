import { useEffect, useRef } from "react";
import { clamp, Spring } from "../../scene/math";
import { calm } from "./physical";

/*
  A pendulum for anything that hangs. Moving the pointer across it pushes it the
  way your hand goes; keyboard focus gives it a nudge. It keeps its rhythm for a
  few swings and then the loop stops until somebody touches it again.
*/

/**
 * Returns a ref for the hanging element. `rest` is the angle it settles at in
 * degrees, `weight` makes it slower and harder to push, `reach` caps the swing.
 */
export const useSwing = ({ rest = 0, weight = 1, reach = 5 } = {}) => {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const s = new Spring(rest, 26 / weight, 1.15 / Math.sqrt(weight));
    const place = () => {
      el.style.transform = `rotate(${s.v.toFixed(3)}deg)`;
    };
    place();
    if (calm()) return;

    let raf = 0;
    let last = 0;
    const step = (now) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      s.step(dt);
      if (Math.abs(s.v - rest) > reach) s.vel *= 0.9;
      if (Math.abs(s.v - rest) < 0.012 && Math.abs(s.vel) < 0.03) {
        s.set(rest);
        raf = 0;
        el.style.willChange = "";
      } else raf = requestAnimationFrame(step);
      place();
    };
    const push = (v) => {
      s.vel = clamp(s.vel + v, -22, 22);
      if (raf) return;
      last = performance.now();
      el.style.willChange = "transform";
      raf = requestAnimationFrame(step);
    };
    const move = (e) => {
      // Lower on the picture means a longer lever
      const box = el.getBoundingClientRect();
      const lever = 0.35 + 0.65 * clamp((e.clientY - box.top) / box.height);
      push((-clamp(e.movementX || 0, -40, 40) * 0.2 * lever) / weight);
    };
    const tap = (e) => {
      if (e.pointerType === "mouse") return;
      const box = el.getBoundingClientRect();
      push(e.clientX < box.left + box.width / 2 ? -9 : 9);
    };
    const nudge = () => push(7 / weight);
    const target = el.closest("a, [data-swing]") || el;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting || !raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
      s.set(rest);
      place();
    });
    io.observe(el);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", tap);
    target.addEventListener("focus", nudge);
    el.addEventListener("swing", nudge);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", tap);
      target.removeEventListener("focus", nudge);
      el.removeEventListener("swing", nudge);
    };
  }, [rest, weight, reach]);
  return ref;
};
