import { useEffect, useRef } from "react";
import {
  paintTool,
  TOOL,
  TOOL_COUNT,
  toolHeight,
} from "../../scene/night/storeys";
import { Prop } from "./Ink";
import { calm } from "./physical";

const STEP = 1 / 120;
const LENGTHS = Array.from({ length: TOOL_COUNT }, (_, i) => toolHeight(i));
// Long strings swing slower; the heavy gears take more to get going.
const PULL = LENGTHS.map((h) => 5200 / h);
const MASS = [1, 0.7, 1.7, 1.1, 0.8];
const GAP = 0.17; // how far one may lean towards the next before they touch

/** Things hanging over the workshop. They swing, knock and come to rest. */
export const HangingTools = () => {
  const ref = useRef(null);

  useEffect(() => {
    const row = ref.current;
    const tools = [...row.children];
    if (calm()) return undefined;

    const a = new Float32Array(TOOL_COUNT);
    const v = new Float32Array(TOOL_COUNT);
    let raf = 0;
    let last = 0;
    let seen = false;
    const tick = (now) => {
      const dt = Math.min(0.04, (now - (last || now)) / 1000 || STEP);
      last = now;
      let energy = 0;
      for (let t = 0; t < dt; t += STEP) {
        for (let i = 0; i < TOOL_COUNT; i++) {
          v[i] += (-PULL[i] * Math.sin(a[i]) - v[i] * 1.6) * STEP;
          a[i] += v[i] * STEP;
        }
        for (let i = 0; i < TOOL_COUNT - 1; i++) {
          // Positive angles swing to the left, away from the next one
          const over = a[i + 1] - a[i] - GAP;
          if (over <= 0) continue;
          a[i] += over / 2;
          a[i + 1] -= over / 2;
          const hit = v[i + 1] - v[i];
          if (hit <= 0) continue;
          const j = (1.6 * hit) / (1 / MASS[i] + 1 / MASS[i + 1]);
          v[i] += j / MASS[i];
          v[i + 1] -= j / MASS[i + 1];
        }
      }
      tools.forEach((el, i) => {
        el.style.transform = `rotate(${a[i].toFixed(4)}rad)`;
        energy += Math.abs(a[i]) * 3 + Math.abs(v[i]);
      });
      if (energy > 0.04 && seen && !document.hidden)
        raf = requestAnimationFrame(tick);
      else {
        raf = 0;
        last = 0;
      }
    };
    const kick = (i, power) => {
      v[i] += power / MASS[i];
      v[i] = Math.max(-3.4, Math.min(3.4, v[i]));
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      const i = tools.findIndex((el) => el.contains(e.target));
      if (i < 0) return;
      const push = e.movementX || 0;
      kick(i, Math.max(-1.5, Math.min(1.5, -push * 0.07)));
    };
    const onDown = (e) => {
      const i = tools.findIndex((el) => el.contains(e.target));
      if (i >= 0) kick(i, Math.random() < 0.5 ? 2.4 : -2.4);
    };
    row.addEventListener("pointermove", onMove);
    row.addEventListener("pointerdown", onDown);

    // Somebody just came down the stairs
    const io = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        if (e.intersectionRatio < 0.6) return;
        tools.forEach((_, i) => {
          kick(i, (i % 2 ? -1 : 1) * (0.5 + ((i * 7) % 5) * 0.12));
        });
      },
      { threshold: [0, 0.6] },
    );
    io.observe(row);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      row.removeEventListener("pointermove", onMove);
      row.removeEventListener("pointerdown", onDown);
    };
  }, []);

  return (
    <div className="hanging-row" aria-hidden="true" ref={ref}>
      {LENGTHS.map((h, i) => (
        <span key={i} className="hanging-tool">
          <Prop w={TOOL.w} h={h} paint={(ctx) => paintTool(ctx, i)} />
        </span>
      ))}
    </div>
  );
};
