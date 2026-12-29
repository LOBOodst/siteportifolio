import { TAU } from "../scene/math";
import { INK } from "../scene/night/ink";
import { FONT, label } from "./lettering";

/* Small things the board sketches share: loose bits, layers, words. */

export const dprOf = () => Math.min(2, window.devicePixelRatio || 1);

/**
 * Loose bits that fly, fall and fade. Every slot is made up front and reused,
 * so nothing is allocated while the sketch runs.
 */
export const createBits = (size) => {
  const all = Array.from({ length: size }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    g: 0,
    spin: 0,
    turn: 0,
    r: 1,
    life: 0,
    full: 1,
    shape: 0,
    color: "#fff",
  }));
  let next = 0;
  return {
    all,
    /** shape 0: chip, 1: petal, 2: spark. */
    add(x, y, vx, vy, g, r, life, color, shape, turn, spin) {
      const b = all[next];
      next = (next + 1) % size;
      b.x = x;
      b.y = y;
      b.vx = vx;
      b.vy = vy;
      b.g = g;
      b.r = r;
      b.life = life;
      b.full = life;
      b.color = color;
      b.shape = shape;
      b.turn = turn;
      b.spin = spin;
    },
    step(dt) {
      for (const b of all) {
        if (b.life <= 0) continue;
        b.life -= dt;
        b.vy += b.g * dt;
        b.vx *= 1 - 1.4 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.turn += b.spin * dt;
      }
    },
    draw(ctx) {
      for (const b of all) {
        if (b.life <= 0) continue;
        const k = Math.min(1, (b.life / b.full) * 2);
        const c = Math.cos(b.turn);
        const s = Math.sin(b.turn);
        ctx.globalAlpha = k;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        if (b.shape === 2) {
          const d = Math.hypot(b.vx, b.vy) || 1;
          const l = b.r * 3;
          ctx.moveTo(b.x + (b.vx / d) * l, b.y + (b.vy / d) * l);
          ctx.lineTo(
            b.x - (b.vy / d) * b.r * 0.6,
            b.y + (b.vx / d) * b.r * 0.6,
          );
          ctx.lineTo(b.x - (b.vx / d) * l, b.y - (b.vy / d) * l);
          ctx.lineTo(
            b.x + (b.vy / d) * b.r * 0.6,
            b.y - (b.vx / d) * b.r * 0.6,
          );
        } else if (b.shape === 1) {
          ctx.ellipse(b.x, b.y, b.r * 1.5, b.r * 0.7, b.turn, 0, TAU);
        } else {
          const r = b.r;
          ctx.moveTo(b.x + c * r, b.y + s * r);
          ctx.lineTo(b.x - s * r * 0.8, b.y + c * r * 0.8);
          ctx.lineTo(b.x - c * r * 0.9, b.y - s * r * 0.9);
          ctx.lineTo(b.x + s * r * 0.7, b.y - c * r * 0.7);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
};

/** A picture that is painted again only when its key changes. */
export const createLayer = () => {
  const canvas = document.createElement("canvas");
  const own = canvas.getContext("2d");
  let was = null;
  return {
    forget() {
      was = null;
    },
    draw(ctx, w, h, dpr, key, paint) {
      if (key !== was) {
        was = key;
        const pw = Math.round(w * dpr);
        const ph = Math.round(h * dpr);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        own.setTransform(dpr, 0, 0, dpr, 0, 0);
        own.clearRect(0, 0, w, h);
        paint(own);
      }
      ctx.drawImage(canvas, 0, 0, w, h);
    },
  };
};

/** A label on one line, or on two when it is wider than `room`. */
export const paragraph = (ctx, str, x, y, { room, size, ...rest }) => {
  const look = { size, edge: INK, ...rest };
  ctx.font = `600 ${size}px ${FONT}`;
  const cut = str.indexOf(" ", str.length / 2 - 3);
  if (cut < 0 || ctx.measureText(str).width <= room) {
    label(ctx, str, x, y, look);
    return;
  }
  label(ctx, str.slice(0, cut), x, y - size * 0.62, look);
  label(ctx, str.slice(cut + 1), x, y + size * 0.62, look);
};

/** A slip of paper with a word on it, cut a little crooked. */
export const slip = (
  ctx,
  str,
  x,
  y,
  {
    size = 16,
    fill = "#e8dcbd",
    color = "#1a1215",
    pad = 9,
    lean = -0.02,
  } = {},
) => {
  ctx.font = `600 ${size}px ${FONT}`;
  const w = ctx.measureText(str).width / 2 + pad;
  const h = size * 0.82;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.beginPath();
  ctx.moveTo(-w, -h + 1.5);
  ctx.lineTo(w - 2, -h);
  ctx.lineTo(w, h - 2);
  ctx.lineTo(-w + 2, h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(str, 0, 1);
  ctx.restore();
  return w * 2;
};

/** Fills {gaps} in a sentence. */
export const fill = (str, values) =>
  str.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");
