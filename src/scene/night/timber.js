import { lerp, noise } from "../math";
import { INK, sample, trace } from "./ink";
import { NIGHT as C } from "./room";

/* Wood, paper and light shared by the rooms under the living room. */

/** Colour that pooled towards the edges of a big shape, without bands. */
export const pool = (pen, poly, { dark = INK, a = 0.6, width = 46 } = {}) => {
  const { ctx } = pen;
  pen.inside(poly, () => {
    ctx.strokeStyle = dark;
    ctx.lineJoin = "round";
    trace(ctx, poly);
    const n = Math.min(34, Math.max(10, Math.round(width / 1.5)));
    for (let i = 0; i < n; i++) {
      ctx.lineWidth = width * 2 * (1 - i / n) ** 1.7 + 1;
      ctx.globalAlpha = (a / n) * (0.7 + i / n);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
};

/** Four corners, each pulled a little out of true. */
export const crooked = (pen, x, y, w, h, j = 4) => {
  const o = () => (pen.r() - 0.5) * 2 * j;
  return [
    [x + o(), y + o(), 1],
    [x + w * 0.5, y + o() * 0.6],
    [x + w + o(), y + o(), 1],
    [x + w + o() * 0.6, y + h * 0.5],
    [x + w + o(), y + h + o(), 1],
    [x + w * 0.5, y + h + o() * 0.6],
    [x + o(), y + h + o(), 1],
    [x + o() * 0.6, y + h * 0.5],
  ];
};

/** Grain running along a board. `along` 0 is horizontal, 1 is vertical. */
export const woodGrain = (
  pen,
  poly,
  { along = 0, gap = 9, light = C.woodLight, alpha = 0.5 } = {},
) => {
  pen.inside(poly, (b) => {
    const len = along ? b.h : b.w;
    const span = along ? b.w : b.h;
    const at = (u, v) => (along ? [b.x0 + v, b.y0 + u] : [b.x0 + u, b.y0 + v]);
    for (let v = gap * 0.6; v < span; v += gap * (0.6 + pen.r() * 0.9)) {
      const u0 = pen.r() * len * 0.5 - 10;
      const u1 = u0 + len * (0.3 + pen.r() * 0.7);
      const n = pen.r() * 40;
      pen.line(
        [0, 0.34, 0.7, 1].map((t) =>
          at(lerp(u0, u1, t), v + noise(n + t * 2.4) * gap * 0.42),
        ),
        {
          w: 1.3,
          alpha: alpha * (0.5 + pen.r() * 0.6),
          color: pen.r() < 0.68 ? INK : light,
          wob: 1.3,
          taper: 0.3,
          step: 14,
        },
      );
    }
    // A knot now and then
    if (len > 90 && pen.r() < 0.6) {
      const [kx, ky] = at(len * (0.2 + pen.r() * 0.6), span * 0.5);
      for (const r of [3, 6.4])
        pen.line(
          [
            [kx - r * 1.5, ky],
            [kx, ky - r * 0.7],
            [kx + r * 1.5, ky],
            [kx, ky + r * 0.7],
          ],
          { w: 1.2, closed: true, alpha: 0.7, wob: 0.6, step: 3 },
        );
    }
  });
};

/** One inked board. */
export const plank = (
  pen,
  x,
  y,
  w,
  h,
  { fill = C.wood, j = 3, line = 2.8, along = w > h ? 0 : 1, gap } = {},
) => {
  const poly = pen.shape(crooked(pen, x, y, w, h, j), {
    fill,
    w: line,
    edge: 0,
    step: 9,
  });
  pool(pen, poly, { a: 0.7, width: Math.min(26, Math.min(w, h) * 0.5) });
  woodGrain(pen, poly, { along, gap: gap ?? 8 });
  // Lit edge
  if (!along)
    pen.line(
      [
        [x + 4, y + 3.4],
        [x + w * 0.5, y + 3],
        [x + w - 6, y + 3.6],
      ],
      { w: 1.5, color: "#b08a80", alpha: 0.5, taper: 0.1, step: 20 },
    );
  return poly;
};

export const nail = (pen, x, y, r = 3.6) => {
  pen.dot(x + 1, y + 1.4, r + 0.8);
  pen.dot(x, y, r, "#8d8377");
  pen.dot(x - r * 0.3, y - r * 0.35, r * 0.36, "#efe5c8");
};

/** Paper with worn edges. Returns its outline. */
export const paper = (
  pen,
  x,
  y,
  w,
  h,
  { fill = C.bone, tear = 2.4, line = 2.2, shade = 0.22, torn = [] } = {},
) => {
  const { ctx } = pen;
  const pts = [];
  const salt = pen.r() * 90;
  const side = (x0, y0, x1, y1, nx, ny, k) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const rough = torn.includes(k);
    const n = Math.max(3, Math.round(len / (rough ? 9 : 34)));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const d =
        noise(salt + k * 9 + i * (rough ? 0.9 : 0.6)) *
        (rough ? tear * 2.4 : tear);
      pts.push([
        lerp(x0, x1, t) + nx * d,
        lerp(y0, y1, t) + ny * d,
        i === 0 || rough ? 1 : 0,
      ]);
    }
  };
  side(x, y, x + w, y, 0, -1, 0);
  side(x + w, y, x + w, y + h, 1, 0, 1);
  side(x + w, y + h, x, y + h, 0, 1, 2);
  side(x, y + h, x, y, -1, 0, 3);
  const poly = sample(pts, true, 8);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.62)";
  ctx.shadowBlur = 11;
  ctx.shadowOffsetY = 6;
  trace(ctx, poly);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  pen.wash(poly, fill, { edge: 0, blotch: 0.07 });
  pool(pen, poly, {
    dark: "#4a3216",
    a: shade * 2.4,
    width: Math.min(38, Math.min(w, h) * 0.3),
  });
  pen.line(poly, { w: line, closed: true, raw: true, wob: 0.7 });
  pen.line(poly, {
    w: line * 0.45,
    closed: true,
    raw: true,
    wob: 1.8,
    alpha: 0.4,
  });
  return poly;
};

/** Lamplight: soft-light first, then a little haze on top. */
export const lamplight = (ctx, x, y, r, a = 0.8, tint = "255,190,96") => {
  const g = (k) => {
    const f = ctx.createRadialGradient(x, y, r * 0.03, x, y, r);
    f.addColorStop(0, `rgba(${tint},${k})`);
    f.addColorStop(0.42, `rgba(${tint},${k * 0.42})`);
    f.addColorStop(1, `rgba(${tint},0)`);
    return f;
  };
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = g(a);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = g(a * 0.13);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
};

/** Dark gathering in the corners of a room. */
export const corners = (ctx, w, h, a = 0.6) => {
  const v = ctx.createRadialGradient(
    w * 0.5,
    h * 0.46,
    Math.min(w, h) * 0.3,
    w * 0.5,
    h * 0.5,
    Math.hypot(w, h) * 0.56,
  );
  v.addColorStop(0, "rgba(9,5,8,0)");
  v.addColorStop(1, `rgba(9,5,8,${a})`);
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
};

export const softShadow = (ctx, x, y, rx, ry, a = 0.6) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
  g.addColorStop(0, `rgba(5,2,4,${a})`);
  g.addColorStop(0.7, `rgba(5,2,4,${a * 0.6})`);
  g.addColorStop(1, "rgba(5,2,4,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
};

/** Teeth of a cog, as corners. */
export const cog = (cx, cy, r, n, depth = 0.24, rot = 0) => {
  const pts = [];
  for (let i = 0; i < n; i++)
    for (const [o, k] of [
      [0.04, 1],
      [0.16, 1 + depth],
      [0.44, 1 + depth],
      [0.58, 1],
    ]) {
      const a = rot + ((i + o) / n) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k, 1]);
    }
  return pts;
};
