import { clamp, lerp, noise, TAU } from "../math";
import { suitPath } from "../shapes";
import { makeSprite } from "../sprite";
import { createPen, sample } from "./ink";
import { floorPoint, moonBox } from "./room";

/*
  What somebody drew on the walls and never mentioned. Chalk and red thread,
  only there when the lamp is out: a rabbit hole, a tower defence level along
  the skirting, path costs on the floor tiles, and an arrow back to the lamp.
*/

const CHALK = "#efe8d2";
const THREAD = "#f0574c";

const chalkPen = (ctx, seed) => {
  const pen = createPen(ctx, seed);
  const chalk = (pts, w = 2.2, a = 0.9, closed = false) => {
    pen.line(pts, { w, color: CHALK, alpha: a, wob: 1.2, taper: 0.1, closed });
    pen.line(pts, {
      w: w * 0.5,
      color: CHALK,
      alpha: a * 0.6,
      wob: 2.6,
      closed,
    });
  };
  const thread = (pts, gap = 11) =>
    pen.stitches(pts, {
      gap,
      len: 8,
      w: 2.4,
      color: THREAD,
      slant: Math.PI / 2,
      holes: false,
    });
  return { pen, chalk, thread };
};

const outlineSuit = (ctx, i, x, y, r, w = 1.8) => {
  ctx.beginPath();
  suitPath(ctx, i, x, y, r);
  ctx.strokeStyle = CHALK;
  ctx.lineWidth = w;
  ctx.lineJoin = "round";
  // Rough edge: the same outline twice, a hair apart.
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.translate(0.9, -0.7);
  ctx.globalAlpha = 0.35;
  ctx.stroke();
  ctx.translate(-0.9, 0.7);
  ctx.globalAlpha = 1;
};

/** A drain in the wallpaper, and what is on its way down it. */
const paintHole = (ctx) => {
  const { pen, chalk } = chalkPen(ctx, 211);
  const spiral = [];
  for (let i = 0; i <= 60; i++) {
    const v = i / 60;
    const a = v * TAU * 3.4 + 0.6;
    const r = 54 * (1 - v) ** 0.8;
    spiral.push([Math.cos(a) * r, 44 + Math.sin(a) * r * 0.42]);
  }
  chalk(spiral, 2.4, 0.95);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    chalk(
      [
        [Math.cos(a) * 60, 44 + Math.sin(a) * 26],
        [Math.cos(a) * 68, 44 + Math.sin(a) * 30],
      ],
      1.6,
      0.6,
    );
  }
  // A card
  ctx.save();
  ctx.translate(-30, -8);
  ctx.rotate(-0.5);
  chalk(
    [
      [-9, -13, 1],
      [9, -13, 1],
      [9, 13, 1],
      [-9, 13, 1],
    ],
    1.8,
    0.9,
    true,
  );
  outlineSuit(ctx, 0, 0, 0, 5, 1.6);
  ctx.restore();
  // A key
  ctx.save();
  ctx.translate(20, -34);
  ctx.rotate(0.7);
  const ring = [];
  for (let i = 0; i < 8; i++)
    ring.push([Math.cos((i / 8) * TAU) * 7, -14 + Math.sin((i / 8) * TAU) * 7]);
  chalk(ring, 2, 0.9, true);
  chalk(
    [
      [0, -7],
      [0, 18],
    ],
    2,
  );
  chalk(
    [
      [0, 17],
      [7, 17, 1],
      [7, 12],
    ],
    1.8,
  );
  ctx.restore();
  // A cup, already spilling
  ctx.save();
  ctx.translate(-14, -62);
  ctx.rotate(0.35);
  chalk(
    [
      [-11, -7, 1],
      [11, -7, 1],
      [8, 6],
      [0, 9],
      [-8, 6],
    ],
    1.9,
    0.9,
    true,
  );
  chalk(
    [
      [10, -4],
      [18, -4],
      [15, 4],
      [8, 4],
    ],
    1.7,
  );
  ctx.restore();
  for (const [x, y] of [
    [6, -48],
    [12, -40],
    [40, -4],
    [-46, 14],
  ])
    pen.dot(x, y, 1.8, CHALK);
};

const paintSuits = (ctx) => {
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate((i % 2) * 34 - 17, Math.floor(i / 2) * 40 - 20);
    ctx.rotate([-0.16, 0.12, 0.08, -0.1][i]);
    outlineSuit(ctx, i, 0, 0, 13);
    ctx.restore();
  }
};

/** Red thread, sewn in a loop that ends at the lantern. */
const paintArrow = (ctx) => {
  const { thread } = chalkPen(ctx, 223);
  thread([
    [74, 46],
    [62, 16],
    [34, 22],
    [40, 44],
    [58, 30],
    [40, 2],
    [8, -2],
  ]);
  thread(
    [
      [20, -14],
      [4, -3],
      [18, 10],
    ],
    8,
  );
};

/* ------------------------------------------------- the level on the skirting */

const CELL = 13;
const ROWS = 4;

/** A tiny tower defence level, `cols` cells long. */
const makeLevel = (cols) => {
  // The path turns every few cells, always inside the four rows.
  const lane = [0, 3, 1, 3, 0, 2, 0, 3];
  const path = [[-0.4, 1]];
  let row = 1;
  let c = 2;
  for (let i = 0; c < cols - 3; i++) {
    path.push([c, row]);
    row = lane[i % lane.length];
    path.push([c, row]);
    c += 3 + ((i * 5) % 3);
  }
  path.push([cols - 1.2, row]);
  const pts = path.map(([x, y]) => [x * CELL, (y + 0.5) * CELL, 1]);
  const line = sample(pts, false, 4);
  // Towers stand in the elbows.
  const towers = [];
  for (let i = 2; i < path.length - 3; i += 4) {
    const [x, y] = path[i];
    towers.push([(x + 1.5) * CELL, (y < 2 ? y + 1.7 : y - 0.7) * CELL]);
  }
  return {
    pts,
    line,
    towers,
    w: cols * CELL,
    h: ROWS * CELL,
    end: line.at(-1),
  };
};

const paintLevel = (ctx, lv) => {
  const { chalk, pen } = chalkPen(ctx, 227);
  for (let x = 0; x <= lv.w; x += CELL)
    for (let y = 0; y <= lv.h; y += CELL) {
      ctx.globalAlpha = 0.5;
      pen.dot(x, y, 0.9, CHALK);
    }
  ctx.globalAlpha = 1;
  chalk(lv.pts, 2.2, 0.9);
  lv.towers.forEach(([x, y], i) => {
    // A rook, because this is that kind of house
    chalk(
      [
        [x - 6, y + 7, 1],
        [x + 6, y + 7, 1],
        [x + 4, y + 3, 1],
        [x + 4, y - 3, 1],
        [x + 6, y - 7, 1],
        [x + 2, y - 7, 1],
        [x, y - 4, 1],
        [x - 2, y - 7, 1],
        [x - 6, y - 7, 1],
        [x - 4, y - 3, 1],
        [x - 4, y + 3, 1],
      ],
      1.7,
      0.95,
      true,
    );
    if (i % 2) return;
    const ring = [];
    for (let j = 0; j < 14; j++)
      ring.push([
        x + Math.cos((j / 14) * TAU) * 26,
        y + Math.sin((j / 14) * TAU) * 26,
      ]);
    pen.line(ring, { w: 1.1, color: CHALK, alpha: 0.5, closed: true, wob: 1 });
  });
  outlineSuit(ctx, 0, lv.end[0] + 9, lv.end[1], 7);
};

/** The level keeps running in the dark: three dots walk, the towers fire. */
const runLevel = (ctx, lv, t, alpha) => {
  const n = lv.line.length;
  for (let i = 0; i < 4; i++) {
    const v = (t * 0.045 + i * 0.075) % 1;
    const p = lv.line[Math.floor(v * (n - 1))];
    ctx.globalAlpha = alpha * clamp((1 - v) * 8) * clamp(v * 20);
    ctx.fillStyle = CHALK;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 3, 0, TAU);
    ctx.fill();
    for (const [x, y] of lv.towers) {
      const d = Math.hypot(p[0] - x, p[1] - y);
      const beat = (t * 1.6 + x * 0.13) % 1;
      if (d > 30 || beat > 0.28) continue;
      const q = beat / 0.28;
      ctx.strokeStyle = THREAD;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lerp(x, p[0], q * 0.7), lerp(y, p[1], q * 0.7));
      ctx.lineTo(lerp(x, p[0], q * 0.7 + 0.3), lerp(y, p[1], q * 0.7 + 0.3));
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
};

/* ------------------------------------------------------- costs on the tiles */

/** Steps from each tile to the goal, and the cheapest way there in thread. */
const paintCosts = (ctx, L, grid) => {
  const { thread } = chalkPen(ctx, 229);
  const { cols, c0, c1, r0, r1, goal, walls, from } = grid;
  const mid = (c, r) => floorPoint(L, (c + 0.5) / cols, (r + 0.5) / 5);
  const key = (c, r) => c * 10 + r;
  const cost = new Map([[key(...goal), 0]]);
  const queue = [goal];
  while (queue.length) {
    const [c, r] = queue.shift();
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const n = [c + dc, r + dr];
      if (n[0] < c0 || n[0] > c1 || n[1] < r0 || n[1] > r1) continue;
      if (
        cost.has(key(...n)) ||
        walls.some((w) => w[0] === n[0] && w[1] === n[1])
      )
        continue;
      cost.set(key(...n), cost.get(key(c, r)) + 1);
      queue.push(n);
    }
  }
  const size = 25 * L.s * (L.wide ? 1 : 1.1);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = CHALK;
  ctx.strokeStyle = CHALK;
  for (let c = c0; c <= c1; c++)
    for (let r = r0; r <= r1; r++) {
      const [x, y] = mid(c, r);
      const k = 0.72 + r * 0.12;
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(1, 0, -0.18, 0.66, 0, 0);
      ctx.rotate(noise(c * 3.1 + r) * 0.16);
      const n = cost.get(key(c, r));
      if (n === undefined) {
        ctx.lineWidth = 2.6;
        ctx.globalAlpha = 0.8;
        const q = 9 * k * L.s;
        ctx.beginPath();
        ctx.moveTo(-q, -q);
        ctx.lineTo(q, q);
        ctx.moveTo(q, -q);
        ctx.lineTo(-q, q);
        ctx.stroke();
      } else if (n === 0) outlineSuit(ctx, 1, 0, 0, 14 * k * L.s, 2.4);
      else {
        ctx.font = `${size * k}px "Amarante", serif`;
        ctx.globalAlpha = 0.85;
        ctx.fillText(String(n), 0, 0);
      }
      ctx.restore();
    }
  // Walk downhill from the start; keep to one side of the numbers.
  const pts = [];
  let [c, r] = from;
  for (let guard = 0; guard < 20; guard++) {
    const [x, y] = mid(c, r);
    pts.push([x + 15 * L.s, y + 9 * L.s]);
    const n = cost.get(key(c, r));
    if (!n) break;
    const next = [
      [c + 1, r],
      [c, r - 1],
      [c, r + 1],
      [c - 1, r],
    ].find((q) => cost.get(key(...q)) === n - 1);
    if (!next) break;
    [c, r] = next;
  }
  pts.pop();
  thread(pts, 9 * Math.max(0.8, L.s));
  const [a, b] = pts.slice(-2);
  if (!b) return;
  const g = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const q = 13 * L.s;
  thread(
    [
      [b[0] - Math.cos(g - 0.7) * q, b[1] - Math.sin(g - 0.7) * q],
      b,
      [b[0] - Math.cos(g + 0.7) * q, b[1] - Math.sin(g + 0.7) * q],
    ],
    6,
  );
};

/* ---------------------------------------------------------------- placing */

const piece = (x, y, k, w, h, ox, oy, dpr, paint, extra) => ({
  x,
  y,
  k,
  spr: makeSprite(w, h, ox, oy, k * dpr, paint),
  ...extra,
});

/** Finds room for each drawing: never under the words, never under a toy. */
export function* makeChalk(L, dpr) {
  const { items, s } = L;
  const out = [];
  const lan = items.lantern;
  const tv = items.tv;

  if (L.wide) {
    const k = tv.k;
    const x = items.shelf ? items.shelf.x - 176 * k : tv.x + 60 * k;
    out.push(
      piece(x, L.back - 476 * k, k * 0.92, 150, 170, 75, 88, dpr, paintHole),
    );
    yield;
    if (items.clock) {
      const c = items.clock;
      const top = c.y - 500 * c.k;
      out.push(
        piece(
          c.x - 6 * s,
          (L.top + top) / 2 + 16 * s,
          s,
          90,
          100,
          45,
          50,
          dpr,
          paintSuits,
        ),
      );
    }
    // The skirting board between the clock and the window
    const x0 = Math.max(L.panel.x + 6 * s, L.left + 14 * s);
    const x1 = items.window.x - 156 * items.window.k;
    const lk = (50 * s) / (ROWS * CELL);
    const lv = makeLevel(Math.floor((x1 - x0) / (CELL * lk)));
    out.push(
      piece(
        x0,
        L.floorAt((x0 + x1) / 2) - 58 * s,
        lk,
        lv.w + 20,
        lv.h + 24,
        4,
        12,
        dpr,
        (c) => paintLevel(c, lv),
        { level: lv },
      ),
    );
    yield;
  }
  out.push(
    piece(
      lan.x + 40 * lan.k,
      lan.y + 126 * lan.k,
      lan.k * (L.wide ? 0.9 : 0.8),
      100,
      90,
      8,
      28,
      dpr,
      paintArrow,
      // The way back to the light is never hard to find.
      { plain: 2.4 },
    ),
  );
  // Costs on the tiles, where the floor is empty
  const cols = Math.round((L.right - L.left) / (84 * s));
  const edge = (c, v) => floorPoint(L, c / cols, v)[0];
  const lo = items.tank.x + 80 * items.tank.k;
  const hi = L.wide ? moonBox(L).x + 116 * s : items.horn.x - 84 * items.horn.k;
  let c0 = 0;
  while (edge(c0, 0.9) < lo) c0++;
  let c1 = c0 + 1;
  while (edge(c1 + 2, L.wide ? 0.3 : 0.9) < hi) c1++;
  const grid = {
    cols,
    c0,
    c1,
    r0: L.wide ? 1 : 0,
    r1: 4,
    goal: [c1, L.wide ? 1 : 0],
    from: [c0, 4],
    walls: L.wide
      ? [
          [c0 + 1, 3],
          [c0 + 1, 2],
        ]
      : [[c0 + 1, 2]],
  };
  const box = { x: L.left, y: L.back - 10, w: L.W, h: L.depth + 20 };
  const pts = [];
  for (let c = c0; c <= c1 + 1; c++)
    for (let r = grid.r0; r <= 5; r++) pts.push(floorPoint(L, c / cols, r / 5));
  box.x = Math.min(...pts.map((p) => p[0])) - 8;
  box.w = Math.max(...pts.map((p) => p[0])) + 8 - box.x;
  out.push(
    piece(box.x, box.y, 1, box.w, box.h, -box.x, -box.y, dpr, (c) =>
      paintCosts(c, L, grid),
    ),
  );
  // This one is painted in room coordinates.
  const last = out[out.length - 1];
  last.x = 0;
  last.y = 0;
  return out;
}

/**
 * Twice per frame: under the darkness at full strength, so only a light brings
 * it out, and once more on top, just bright enough to make you go and look.
 */
export const drawChalk = (ctx, st, s, alpha, glow = false) => {
  if (alpha < 0.01) return;
  for (const p of s.chalk) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.k, p.k);
    ctx.globalAlpha = Math.min(1, alpha * (glow ? (p.plain ?? 1) : 1));
    p.spr.draw(ctx);
    if (p.level) runLevel(ctx, p.level, st.t, alpha);
    ctx.restore();
  }
};
