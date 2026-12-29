import { noise, TAU } from "../../math";
import {
  bounds,
  createPen,
  ellipse,
  grain,
  inBands,
  sample,
  trace,
} from "../ink";
import { NIGHT as C } from "../room";
import { corners, lamplight, nail, plank, pool, softShadow } from "../timber";

/*
  The bottom of the house: where the post comes down. Everything that does not
  move is painted here once, behind the words. The pipe and the letters are
  live, see postroom.js.
*/

export const BEAM = 34;
/** The crate and its candle, relative to the floor and the left of the slot. */
export const crateBox = (wide) =>
  wide ? { x: 52, w: 92, h: 64 } : { x: 42, w: 62, h: 42 };

const BRICKS = ["#3d2529", "#49292a", "#33222a", "#402b30", "#542f2c"];

/** Plaster fell off here and the bricks show. */
function* breach(pen, hole, u) {
  const { ctx } = pen;
  const b = bounds(hole);
  ctx.save();
  trace(ctx, hole);
  ctx.clip();
  ctx.fillStyle = "#0f0a0c";
  ctx.fillRect(b.x0, b.y0, b.w, b.h);
  const h = 25 * u;
  const w = 62 * u;
  let row = 0;
  for (let y = b.y1 - h + 3; y > b.y0 - h; y -= h, row++)
    for (let x = b.x0 - w + (row % 2) * w * 0.5; x < b.x1; x += w) {
      const j = () => (pen.r() - 0.5) * 4.4 * u;
      const gone = pen.r() < 0.03;
      if (gone) continue;
      const p = [
        [x + 2 + j(), y + 2 + j(), 1],
        [x + w - 2 + j(), y + 2 + j(), 1],
        [x + w - 2 + j(), y + h - 2 + j(), 1],
        [x + 2 + j(), y + h - 2 + j(), 1],
      ];
      const o = pen.shape(p, {
        fill: BRICKS[Math.floor(pen.r() * BRICKS.length)],
        w: 1.9,
        again: 0,
        blotch: 0.12,
        edge: 0.34,
        step: 14,
      });
      if (pen.r() < 0.3) pen.hatch(o, { gap: 5, len: 9, alpha: 0.4, w: 1 });
      if (pen.r() < 0.4)
        pen.line(
          [
            [x + 6, y + 4.6],
            [x + w * (0.4 + pen.r() * 0.4), y + 4.4],
          ],
          { w: 1.3, color: "#8f5f50", alpha: 0.5 },
        );
      yield;
    }
  pool(pen, hole, { a: 0.8, width: 46 * u });
  ctx.restore();
  // The broken lip of the plaster
  pen.line(hole, { w: 4.4, closed: true, raw: true, color: "#33262a" });
  pen.line(hole, { w: 2.4, closed: true, raw: true });
}

const crack = (pen, x, y, a, len) => {
  const l = [[x, y]];
  let t = a;
  for (let d = 0; d < len; d += 15) {
    t += (pen.r() - 0.5) * 0.9;
    x += Math.cos(t) * 15;
    y += Math.sin(t) * 15;
    l.push([x, y, 1]);
    if (pen.r() < 0.16 && len > 60)
      crack(pen, x, y, t + (pen.r() < 0.5 ? 1 : -1), len * 0.4);
  }
  pen.line(l, { w: 2, taper: 0.7, alpha: 0.85 });
};

/** A half-moon window at the level of the garden. */
const cellarWindow = (pen, x, y, w) => {
  const { ctx } = pen;
  const h = w * 0.52;
  const arch = (o) => {
    const l = [[x - w / 2 - o, y + o * 0.7, 1]];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + (i / 10) * Math.PI;
      l.push([
        x + Math.cos(a) * (w / 2 + o),
        y + Math.sin(a) * (h + o) * (i === 4 ? 1.04 : 1),
      ]);
    }
    l.push([x + w / 2 + o, y + o * 0.7, 1]);
    return l;
  };
  const frame = pen.shape(arch(13), { fill: "#241a1e", w: 3 });
  pen.hatch(frame, { gap: 7, len: 14, alpha: 0.5 });
  const pane = sample(arch(0), true, 6);
  pen.inside(pane, () => {
    const s = ctx.createLinearGradient(0, y - h, 0, y);
    s.addColorStop(0, "#1b3037");
    s.addColorStop(1, "#4d6f69");
    ctx.fillStyle = s;
    ctx.fillRect(x - w, y - h * 1.4, w * 2, h * 2);
    pen.dot(x + w * 0.2, y - h * 0.58, w * 0.085, C.moon);
    // The garden, seen from under the grass
    for (let i = 0; i < w / 3; i++) {
      const gx = x - w / 2 + i * 3.1 + pen.r() * 3;
      const gh = h * (0.16 + pen.r() * 0.34);
      const lean = (noise(i * 0.4) + 0.2) * 12;
      pen.line(
        [
          [gx, y + 4],
          [gx + lean * 0.3, y - gh * 0.6],
          [gx + lean, y - gh],
        ],
        { w: 3, color: "#0c1012", taper: 0.55, wob: 0.4 },
      );
    }
  });
  pen.line(pane, { w: 2.8, closed: true, raw: true });
  for (const o of [-0.27, 0, 0.27]) {
    const bx = x + o * w;
    const top = y - h * Math.sqrt(1 - (o * 2) ** 2);
    pen.line(
      [
        [bx, top - 3],
        [bx + 2, (top + y) / 2],
        [bx, y + 2],
      ],
      { w: 6.4, taper: 0 },
    );
    pen.line(
      [
        [bx - 1.4, top],
        [bx + 0.4, (top + y) / 2],
        [bx - 1.4, y],
      ],
      { w: 1.6, taper: 0.1, color: "#5e6f6a", alpha: 0.8 },
    );
  }
  pen.shape(
    [
      [x - w / 2 - 20, y + 1, 1],
      [x + w / 2 + 20, y - 1, 1],
      [x + w / 2 + 16, y + 14, 1],
      [x - w / 2 - 17, y + 15, 1],
    ],
    { fill: "#2f2327", w: 2.8 },
  );
};

const crateAndCandle = (pen, x, floor, { w, h }) => {
  const { ctx } = pen;
  const u = w / 92;
  softShadow(ctx, x, floor + 2, w * 0.75, 12 * u, 0.8);
  for (let i = 0; i < 3; i++)
    plank(
      pen,
      x - w / 2 + (i % 2) * 2,
      floor - h + (i * h) / 3,
      w,
      h / 3 - 1.5,
      { fill: ["#5d3b44", "#4d303c", "#543640"][i], j: 2, gap: 7 },
    );
  for (const d of [-1, 1]) {
    plank(pen, x + d * w * 0.4 - 6 * u, floor - h - 2, 12 * u, h + 1, {
      fill: "#6a4450",
      j: 1.4,
    });
    for (const o of [0.16, 0.5, 0.84])
      nail(pen, x + d * w * 0.4, floor - h * o, 2 * u);
  }
  // A saucer full of old wax
  const y = floor - h - 3 * u;
  pen.shape(ellipse(x, y, 25 * u, 6.4 * u, 12), { fill: "#8d6b33", w: 2.4 });
  const wax = pen.shape(
    [
      [x - 11 * u, y - 1, 1],
      [x - 10 * u, y - 30 * u],
      [x - 11 * u, y - 45 * u, 1],
      [x, y - 47 * u],
      [x + 11 * u, y - 43 * u, 1],
      [x + 11 * u, y - 24 * u],
      [x + 14 * u, y - 8 * u],
      [x + 12 * u, y + 1, 1],
    ],
    { fill: "#e3d3ab", w: 2.4, edge: 0.3 },
  );
  pen.hatch(wax, {
    gap: 5,
    len: 8,
    alpha: 0.35,
    d: (px) => (px > x + 3 ? 1 : 0),
  });
  pen.line(
    [
      [x - 6 * u, y - 44 * u],
      [x - 7 * u, y - 26 * u],
      [x - 6 * u, y - 18 * u],
    ],
    { w: 5 * u, color: "#fdf3d6", taper: 0.1 },
  );
  pen.line(
    [
      [x, y - 45 * u],
      [x + 1, y - 53 * u],
    ],
    { w: 2.4, taper: 0 },
  );
};

const root = (pen, x, y, a, len, w) => {
  if (w < 1.2 || len < 12) return;
  const l = [[x, y]];
  let t = a;
  const kids = [];
  for (let d = 0; d < len; d += 12) {
    t += (pen.r() - 0.5) * 0.7 + (Math.PI / 2 - t) * 0.05;
    x += Math.cos(t) * 12;
    y += Math.sin(t) * 12;
    l.push([x, y]);
    if (pen.r() < 0.24) kids.push([x, y, t + (pen.r() < 0.5 ? 0.9 : -0.9), d]);
  }
  pen.line(l, { w: w + 2, taper: 0.7, wob: 1.6 });
  pen.line(l, { w, taper: 0.7, wob: 1.6, color: "#3a292a" });
  for (const [kx, ky, ka, d] of kids)
    root(pen, kx, ky, ka, (len - d) * 0.7, w * 0.55);
};

/** Small things nobody has come back for. */
const leftovers = (pen, x, floor) => {
  // Two wooden blocks and a third on top
  const block = (bx, by, s, fill, rot, mark) => {
    const c = Math.cos(rot);
    const n = Math.sin(rot);
    const P = (a, b) => [bx + a * c - b * n, by + a * n + b * c, 1];
    const p = pen.shape([P(-s, -s), P(s, -s), P(s, s), P(-s, s)], {
      fill,
      w: 2.4,
    });
    pen.hatch(p, { gap: 5, len: 10, alpha: 0.4, d: (u) => (u > bx ? 0.8 : 0) });
    mark(bx, by, s);
  };
  const ring = (bx, by, s) =>
    pen.line(ellipse(bx, by, s * 0.5, s * 0.5, 9), {
      w: 2.6,
      closed: true,
      color: C.bone,
      wob: 0.5,
    });
  const cross = (bx, by, s) => {
    for (const d of [-1, 1])
      pen.line(
        [
          [bx - s * 0.42 * d, by - s * 0.42],
          [bx + s * 0.42 * d, by + s * 0.42],
        ],
        { w: 2.8, color: C.bone, taper: 0.1 },
      );
  };
  const tri = (bx, by, s) =>
    pen.line(
      [
        [bx, by - s * 0.55, 1],
        [bx + s * 0.55, by + s * 0.4, 1],
        [bx - s * 0.55, by + s * 0.4, 1],
      ],
      { w: 2.6, closed: true, color: C.bone, wob: 0.5 },
    );
  softShadow(pen.ctx, x + 18, floor + 1, 48, 7, 0.7);
  block(x, floor - 14, 14, "#6d3034", 0, ring);
  block(x + 33, floor - 14, 14, "#3a5a52", 0.02, cross);
  block(x + 14, floor - 42, 13.4, "#8a6a32", -0.13, tri);
  // A marble that rolled as far as it could
  const mx = x + 78;
  pen.shape(ellipse(mx, floor - 8, 8, 8, 9), { fill: "#2f5b66", w: 2.2 });
  pen.line(
    [
      [mx - 4, floor - 5],
      [mx, floor - 10],
      [mx + 4, floor - 7],
    ],
    { w: 2.2, color: "#cfe6dc" },
  );
  pen.dot(mx - 3, floor - 11.5, 1.8, "#f4fbf2");
};

export function* paintCellar(ctx, w, h, boxes) {
  const slot = boxes.slot[0];
  const words = boxes.words[0];
  const wide = slot.x > words.x + 100;
  const floor = slot.y + slot.h;
  const u = wide ? 1 : 0.74;
  const pen = createPen(ctx, 321);

  // Damp plaster
  ctx.fillStyle = "#171013";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = pen.r() * w;
    const y = pen.r() * floor;
    const r = 80 + pen.r() * 220;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const c = i % 3 ? "44,31,36" : "8,5,7";
    g.addColorStop(0, `rgba(${c},.32)`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    if (i % 5 === 4) yield;
  }

  // Where it fell off
  const cx = slot.x + slot.w * (wide ? 0.56 : 0.5);
  const cy = slot.y + slot.h * (wide ? 0.58 : 0.55);
  const hole = [];
  const rx = wide ? slot.w * 0.62 : slot.w * 0.6;
  const ry = slot.h * (wide ? 0.56 : 0.6);
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * TAU;
    const k =
      1 +
      0.13 * noise(Math.cos(a) * 2.3 + 9 + Math.sin(a) * 1.9) +
      0.07 * noise(i * 0.83) +
      0.035 * noise(i * 2.7);
    // Squarer than an ellipse
    const q = (v) => Math.sign(v) * Math.abs(v) ** 0.72;
    hole.push([cx + q(Math.cos(a)) * rx * k, cy + q(Math.sin(a)) * ry * k]);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, floor + 4);
  ctx.clip();
  yield* breach(pen, sample(hole, true, 9), u);
  yield;
  for (const i of wide ? [6, 25, 37, 47, 56, 72] : [40, 62, 75]) {
    const [x, y] = hole[i];
    crack(
      pen,
      x,
      y,
      Math.atan2(y - cy, x - cx),
      (wide ? 60 : 30) + pen.r() * 80,
    );
  }
  ctx.restore();
  yield;

  if (wide) cellarWindow(pen, slot.x + slot.w * 0.33, slot.y + 128, 138);
  yield;

  // The last floor: one long beam
  const y = floor;
  const under = ctx.createLinearGradient(0, y, 0, h);
  under.addColorStop(0, "#0d080a");
  under.addColorStop(0.35, "#140e10");
  under.addColorStop(1, "#0f0a0c");
  ctx.fillStyle = under;
  ctx.fillRect(0, y, w, h - y);
  for (let x = -20, i = 0; x < w + 20; i++) {
    const len = (wide ? 380 : 210) + pen.r() * 190;
    plank(pen, x, y, len, BEAM * u, {
      fill: i % 2 ? "#4c303b" : "#543741",
      j: 2.2,
      gap: 7,
    });
    nail(pen, x + 14, y + BEAM * u * 0.5, 3);
    nail(pen, x + len - 14, y + BEAM * u * 0.46, 3);
    x += len;
    yield;
  }
  const shade = ctx.createLinearGradient(0, y + BEAM * u, 0, y + BEAM * u + 40);
  shade.addColorStop(0, "rgba(4,2,3,.85)");
  shade.addColorStop(1, "rgba(4,2,3,0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, y + BEAM * u, w, 40);

  const links = boxes.links[0];
  if (wide && floor - links.y - links.h > 86)
    leftovers(pen, words.x + 12, floor);

  // Foundations: stones and what the garden sent down
  const foot = h - 12;
  for (let x = -10; x < w + 20; ) {
    const s = 16 + pen.r() * 34;
    const t = 10 + pen.r() * 18;
    const p = pen.shape(ellipse(x + s / 2, foot + 6, s * 0.56, t, 8), {
      fill: pen.r() < 0.5 ? "#231a1d" : "#2a2023",
      w: 2.4,
    });
    pen.hatch(p, { gap: 6, len: 9, alpha: 0.35 });
    x += s * 0.96;
    yield;
  }
  for (const [x, l, t] of wide
    ? [
        [w * 0.015, 200, 9],
        [w * 0.985, 230, 11],
        [w * 0.93, 90, 5],
      ]
    : [[w * 0.985, 130, 6]])
    root(pen, x, y + BEAM * u - 3, Math.PI / 2, l, t);
  yield;

  // Candlelight
  const c = crateBox(wide);
  const lx = slot.x + c.x;
  const ly = floor - c.h - 62 * u;
  crateAndCandle(pen, lx, floor, c);
  yield;
  lamplight(ctx, lx, ly, 620 * u, 0.95);
  yield;
  lamplight(ctx, lx + 60 * u, ly + 20, 300 * u, 0.6);
  yield;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, floor);
  ctx.clip();
  corners(ctx, w, floor * 1.2, 0.5);
  ctx.restore();
  yield;
  // The words need a quiet wall
  const q = ctx.createRadialGradient(
    words.x + words.w * 0.42,
    words.y + words.h * 0.5,
    40,
    words.x + words.w * 0.42,
    words.y + words.h * 0.5,
    words.w * 0.86,
  );
  q.addColorStop(0, "rgba(16,10,13,.78)");
  q.addColorStop(0.6, "rgba(16,10,13,.6)");
  q.addColorStop(1, "rgba(16,10,13,0)");
  yield* inBands(ctx, w, h, () => {
    ctx.fillStyle = q;
    ctx.fillRect(0, 0, w, wide ? floor : words.y + words.h);
    grain(ctx, 0, 0, w, h, 0.3);
  });
}
