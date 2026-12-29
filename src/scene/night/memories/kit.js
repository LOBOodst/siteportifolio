import { noise } from "../../math";
import { sample, trace } from "../ink";

/* Shared by the three memories: a frame to draw in, and ink that spreads. */

/** A blank picture of W x H, at `res` pixels per unit. */
export const plate = (W, H, res) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(W * res);
  canvas.height = Math.ceil(H * res);
  const ctx = canvas.getContext("2d");
  ctx.scale(res, res);
  return { canvas, ctx };
};

export const at = (ctx, x, y, k, fn, rot = 0) => {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(k, k);
  fn();
  ctx.restore();
};

export const radial = (ctx, x, y, r, stops, rx = 1, ry = 1) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [t, c] of stops) g.addColorStop(t, c);
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
};

export const fillShape = (ctx, pts, fill, step = 10) => {
  trace(ctx, sample(pts, true, step));
  ctx.fillStyle = fill;
  ctx.fill();
};

/**
 * The hole the ink leaves in the wallpaper: a ragged rectangle. Points are
 * evenly spread along its edge.
 */
export const stain = (W, H, { x, top, bottom, seed = 1 }) => {
  const pts = [];
  const side = (x0, y0, x1, y1, nx, ny, k) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.round(len / 13);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const d =
        8 * noise(i * 0.17 + seed * 7 + k * 31) +
        4 * noise(i * 0.62 + seed * 3 + k * 17);
      pts.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]);
    }
  };
  side(x, top, W - x, top, 0, -1, 0);
  side(W - x, top, W - x, H - bottom, 1, 0, 1);
  side(W - x, H - bottom, x, H - bottom, 0, 1, 2);
  side(x, H - bottom, x, top, -1, 0, 3);
  return pts;
};

/**
 * Ink on its way from (ox, oy) to the whole `edge`. `t` runs 0..1. It goes out
 * in fingers, faster where the paper is thirstier.
 */
export const spread = (edge, ox, oy, t, salt = 0) => {
  if (t >= 1) return edge;
  let far = 0;
  for (const [x, y] of edge) far = Math.max(far, Math.hypot(x - ox, y - oy));
  const g = far * 1.9 * t;
  return edge.map(([x, y]) => {
    const dx = x - ox;
    const dy = y - oy;
    const d = Math.hypot(dx, dy) || 1;
    const a = Math.atan2(dy, dx);
    // Noise on a circle, so the first and last finger meet
    const u = Math.cos(a) * 1.7 + salt;
    const v = Math.sin(a) * 1.7 + salt * 2.3;
    const f =
      0.86 +
      0.3 * noise(u + v * 0.6) +
      0.17 * noise(u * 3.1 - v * 2.7) +
      0.09 * noise(u * 9 + v * 8);
    const r = Math.min(d, g * f);
    return [ox + (dx / d) * r, oy + (dy / d) * r];
  });
};
