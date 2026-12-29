import { useRef, useState } from "react";
import { paintCandle, paintSconce } from "../../scene/night/shelf";
import { Painted } from "../common/Painted";
import { calm } from "../common/physical";
import { useAway } from "../common/useAway";

/** A candle flame. It only flickers while it is on screen. */
const Flame = () => {
  const ref = useRef(null);
  useAway(ref);
  return (
    <span className="flame" ref={ref}>
      <svg viewBox="0 0 30 52" aria-hidden="true">
        <path
          d="M14.6 1.6C17 11 27 19.5 26.6 33.5 26.3 43 21.5 48.6 15 48.8 8.2 49 3.5 43.2 3.7 34 3.9 26 8.8 22 11 15.5 12.3 11.4 12.6 6.5 14.6 1.6Z"
          fill="#e08a2c"
          stroke="#0d0a0c"
          strokeWidth="2"
        />
        <path
          d="M15.4 16C17 23 22 28 21.8 35.6 21.6 42.4 18.8 46 15 46.1 11 46.2 8.2 42.3 8.4 36.3 8.6 29.5 13.6 25.5 15.4 16Z"
          fill="#ffe9a6"
        />
      </svg>
    </span>
  );
};

/** Air pushed by a hand: the flame bends away and comes back. */
const duck = (e) => {
  const flame = e.currentTarget.querySelector(".flame");
  if (!flame || flame.getAnimations().length || calm()) return;
  const d = (e.movementX || 1) > 0 ? -1 : 1;
  const bend = (a) => ({
    transform: `skewX(${a * d}deg) scaleY(${1 - Math.abs(a) * 0.009})`,
  });
  flame.animate([0, 30, -14, 8, -4, 0].map(bend), {
    duration: 900,
    easing: "ease-out",
  });
};

/**
 * The lamp of the gallery. Touching it bends the flame; a click puts it out or
 * lights it again. Purely part of the room, so it stays out of the tab order.
 */
export const Sconce = () => {
  const [out, setOut] = useState(false);
  return (
    <span
      className="sconce"
      data-out={out || undefined}
      aria-hidden="true"
      onPointerEnter={duck}
      onClick={() => setOut((o) => !o)}
    >
      <Painted
        paint={(ctx, w) => {
          ctx.translate(w / 2, 42);
          paintSconce(ctx);
        }}
      />
      <Flame />
    </span>
  );
};

/** The candle end on the shelf, beside the open box. */
export const ShelfCandle = () => (
  <span className="shelf-candle" aria-hidden="true" onPointerEnter={duck}>
    <Painted
      pad={4}
      paint={(ctx, w, h) => {
        ctx.translate(w / 2, h);
        paintCandle(ctx);
      }}
    />
    <Flame />
  </span>
);
