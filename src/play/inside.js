import { TAU } from "../scene/math";

/*
  Pencils for the "see inside" views of Garage War and Space Shooter Pro:
  arrows, dashed rings. All allocation-free.
*/

export const TONE = {
  blue: "#8fc0d8",
  red: "#ff7a6e",
  gold: "#f0c25a",
  bone: "#f7f3ee",
  green: "#a8d58c",
  halo: "rgba(13,8,11,.88)",
};

const SOLID = [];
export const DASH = [5, 5];
export const DOTS = [1.5, 5];

export const segment = (ctx, x0, y0, x1, y1, color, w = 1.6, dash = SOLID) => {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.setLineDash(dash);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.setLineDash(SOLID);
};

export const arrow = (ctx, x, y, dx, dy, color, w = 2.4) => {
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const ux = dx / len;
  const uy = dy / len;
  const h = Math.min(11, len * 0.5);
  const ex = x + dx;
  const ey = y + dy;
  ctx.lineCap = "round";
  segment(ctx, x, y, ex - ux * h * 0.7, ey - uy * h * 0.7, TONE.halo, w + 2.6);
  segment(ctx, x, y, ex - ux * h * 0.7, ey - uy * h * 0.7, color, w);
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - ux * h - uy * h * 0.5, ey - uy * h + ux * h * 0.5);
  ctx.lineTo(ex - ux * h + uy * h * 0.5, ey - uy * h - ux * h * 0.5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};

export const ring = (ctx, x, y, r, color, w = 1.6, dash = SOLID) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.setLineDash(dash);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.setLineDash(SOLID);
};

/** A number the way the reader's language writes it. */
export const num = (v, digits, lang) => {
  const s = v.toFixed(digits);
  return lang === "en" ? s : s.replace(".", ",");
};
