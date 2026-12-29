import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useRef } from "react";
import { unlock } from "../../state/achievements";
import { Logo } from "../common/Logo";
import { LOGO_BOX } from "../common/logoPaths";

const [, , BOX_W, BOX_H] = LOGO_BOX.split(" ").map(Number);
// In the drawing's own units: the tip of the brim it turns on, and the band.
const HINGE = { x: 8, y: 248 };
const BAND = { x: 236, y: 146 };

/**
 * The mark, as a hat you can tip. One spring, hinged on the left tip of the
 * brim: a press gives it a shove, so pressing again in mid-air throws it
 * further. The letters under it stop it on the way down (`onLand`).
 */
export const HatButton = ({ label, paint, onLand }) => {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const angle = useMotionValue(0); // degrees, negative is up
  const falling = useRef(false);

  // It can swing up freely, but coming down it lands on the name: what the
  // spring would do below zero becomes a squash instead of a turn.
  const rotate = useTransform(angle, (a) => (a < 0 ? a : a * 0.12));
  const scaleY = useTransform(angle, (a) => (a < 0 ? 1 : 1 - a * 0.008));

  const tip = () => {
    const box = ref.current.getBoundingClientRect();
    window.dispatchEvent(
      new CustomEvent("hat:tip", {
        detail: {
          x: box.left + (box.width * BAND.x) / BOX_W,
          y: box.top + (box.height * BAND.y) / BOX_H,
        },
      }),
    );
    unlock("hat");
    if (reduced) return;

    falling.current = true;
    animate(angle, 0, {
      type: "spring",
      stiffness: 118,
      damping: 8.5,
      velocity: Math.max(-1100, Math.min(0, angle.getVelocity()) - 700),
      onUpdate: (a) => {
        if (!falling.current || a <= 0) return;
        falling.current = false;
        onLand?.();
      },
    });
  };

  return (
    <motion.button
      ref={ref}
      type="button"
      className="hero-hat"
      aria-label={label}
      onClick={tip}
      whileHover={{ y: "-4%" }}
      whileTap={{ y: "1.5%", scaleY: 0.94 }}
      transition={{ type: "spring", stiffness: 420, damping: 17 }}
      style={{ originY: 1 }}
    >
      <motion.span
        className="hero-hat-turn"
        style={{
          rotate,
          scaleY,
          originX: HINGE.x / BOX_W,
          originY: HINGE.y / BOX_H,
        }}
      >
        <Logo paint={paint} />
      </motion.span>
      <span className="hat-label hero-hat-tag" aria-hidden="true">
        {label}
      </span>
    </motion.button>
  );
};
