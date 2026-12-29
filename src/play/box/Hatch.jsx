import { useEffect, useRef } from "react";
import { prepare } from "../../components/common/Decor";
import { paintGear, paintLid } from "./boxPaint";

const GEARS = [
  { r: 21, teeth: 12, x: 22, y: 40, turn: 9, seed: 5 },
  { r: 14.5, teeth: 8, x: 51.5, y: 25, turn: -6, seed: 8, fill: "#a9b0a6" },
  { r: 11, teeth: 6, x: 47, y: 51, turn: 5, seed: 12, fill: "#a5623f" },
];

const Art = ({ size, paint, style, className }) => {
  const ref = useRef(null);
  const once = useRef(paint);
  useEffect(() => {
    const ctx = prepare(ref.current, size, size);
    ctx.translate(size / 2, size / 2);
    once.current(ctx);
  }, [size]);
  return (
    <canvas ref={ref} className={className} style={style} aria-hidden="true" />
  );
};

/** Round hatch in the base of the box: open it and the works show. */
export const Hatch = ({ open, turning, onToggle, label }) => (
  <button
    type="button"
    aria-pressed={open}
    onClick={onToggle}
    className="play-xray"
  >
    <span className="hatch" data-turning={turning || undefined}>
      <span className="hatch-hole">
        {GEARS.map((g) => {
          const size = Math.ceil(g.r * 2 + 6);
          return (
            <Art
              key={g.seed}
              size={size}
              paint={(ctx) => paintGear(ctx, g.r, g.teeth, g.seed, g.fill)}
              className="hatch-gear"
              style={{
                left: g.x - size / 2,
                top: g.y - size / 2,
                animationDuration: `${Math.abs(g.turn)}s`,
                animationDirection: g.turn < 0 ? "reverse" : "normal",
              }}
            />
          );
        })}
      </span>
      <Art size={76} paint={(ctx) => paintLid(ctx, 34)} className="hatch-lid" />
    </span>
    <span className="play-xray-label">{label}</span>
  </button>
);
