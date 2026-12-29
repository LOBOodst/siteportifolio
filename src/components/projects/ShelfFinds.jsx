import { useMemo, useRef } from "react";
import { rng } from "../../scene/math";
import { paintChalkBox, paintKey, paintTag } from "../../scene/night/shelf";
import { Painted } from "../common/Painted";
import { calm } from "../common/physical";
import { useSwing } from "../common/useSwing";

/** Threads of a web in the corner (0, 0), sagging between uneven spokes. */
const spin = () => {
  const r = rng(21);
  const spokes = [0.02, 0.3, 0.62, 0.95, 1.26, 1.55].map((a) => {
    const l = 92 + r() * 46;
    return [Math.cos(a) * l, Math.sin(a) * l];
  });
  const lines = spokes.map(
    ([x, y]) => `M0 0Q${x * 0.5 + 3} ${y * 0.5 + 4} ${x} ${y}`,
  );
  for (const t of [0.2, 0.36, 0.52, 0.68, 0.84]) {
    let d = "";
    spokes.forEach(([x, y], i) => {
      const k = t + (r() - 0.5) * 0.07;
      const p = [x * k, y * k];
      if (!i) d = `M${p[0]} ${p[1]}`;
      else {
        const m = t * 0.84;
        const [ax, ay] = spokes[i - 1];
        d += `Q${((ax + x) / 2) * m} ${((ay + y) / 2) * m} ${p[0]} ${p[1]}`;
      }
    });
    // One ring is broken and hangs
    lines.push(t === 0.68 ? d.slice(0, d.lastIndexOf("Q")) : d);
  }
  return lines;
};

/** A cobweb under the upper plank. It shivers when something brushes it. */
export const Cobweb = () => {
  const ref = useRef(null);
  const lines = useMemo(spin, []);
  const shiver = () => {
    const el = ref.current;
    if (el.getAnimations().length || calm()) return;
    const frames = [];
    for (let i = 0; i < 9; i++) {
      const a = 0.12 * 0.66 ** i * (i % 2 ? -1 : 1);
      frames.push({
        transform: `skew(${(a * 40).toFixed(2)}deg, ${(-a * 26).toFixed(2)}deg) scale(${1 + a * 0.5})`,
      });
    }
    frames.push({ transform: "none" });
    el.animate([{ transform: "none" }, ...frames], {
      duration: 1100,
      easing: "ease-out",
    });
  };
  return (
    <svg
      ref={ref}
      className="cobweb"
      viewBox="0 0 140 140"
      aria-hidden="true"
      onPointerEnter={shiver}
      onPointerDown={shiver}
    >
      <g>
        {lines.map((d) => (
          <path key={d.slice(0, 24)} d={d} />
        ))}
      </g>
    </svg>
  );
};

/** The key to something. It hangs under the shelf and swings. */
export const HangingKey = () => {
  const ref = useSwing({ rest: 2, weight: 0.32, reach: 26 });
  return (
    <span className="shelf-key" ref={ref} aria-hidden="true">
      <Painted
        paint={(ctx, w) => {
          ctx.translate(w / 2, 5);
          ctx.scale(0.8, 0.8);
          paintKey(ctx);
        }}
      />
    </span>
  );
};

const THREAD = 200; // more than enough: the plank hides the rest

/** The free place: a chalk outline, and a tag hanging from the plank above. */
export const NextPlace = ({ children, ref }) => (
  <div className="shelf-gap" ref={ref}>
    <span className="shelf-chalk" aria-hidden="true">
      <Painted paint={paintChalkBox} />
    </span>
    <Tag>{children}</Tag>
  </div>
);

const Tag = ({ children }) => {
  const ref = useSwing({ rest: -2, weight: 0.8, reach: 14 });
  return (
    <p className="shelf-tag" ref={ref}>
      <Painted
        pad={[THREAD, 8, 8]}
        paint={(ctx, w, h) => paintTag(ctx, w, h, THREAD)}
      />
      {children}
    </p>
  );
};
