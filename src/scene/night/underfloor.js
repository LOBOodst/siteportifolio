import { clamp, lerp, noise } from "../math";
import { suit } from "../shapes";
import { createPen, ellipse, grain, INK } from "./ink";
import { NIGHT as C } from "./room";
import { cog, nail, plank, pool } from "./timber";

/*
  What is between two floors of a house: joists, dust, a pipe, and everything
  that ever rolled into a gap. Each floor kept what fell from the room above.
*/

const at = (pen, x, y, a, fn, k = 1) => {
  const { ctx } = pen;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(k, k);
  fn(pen);
  ctx.restore();
};

/* ---- things people lost. All stand on (0, 0). */

const card = (s, back) => (pen) => {
  const p = pen.shape(
    [
      [-15, -44, 1],
      [15, -44, 1],
      [15, 0, 1],
      [-15, 0, 1],
    ],
    { fill: back ? C.blood : C.bone, w: 2.4 },
  );
  if (back) {
    pen.inside(p, () => {
      for (let i = -6; i < 8; i++)
        for (const d of [-1, 1])
          pen.line(
            [
              [-20, i * 8 - 22 - d * 14],
              [20, i * 8 - 22 + d * 14],
            ],
            { w: 1.1, color: C.bone, alpha: 0.6, taper: 0 },
          );
    });
    return;
  }
  const red = s === 1 || s === 3;
  suit(pen.ctx, s, 0, -22, 8.5, red ? "#a02c2d" : INK);
  suit(pen.ctx, s, -9.5, -38, 3, red ? "#a02c2d" : INK);
  suit(pen.ctx, s, 9.5, -6, 3, red ? "#a02c2d" : INK);
};

const pawn = (fill) => (pen) => {
  pen.shape(
    [
      [-13, 0, 1],
      [-12, -7],
      [-6, -11],
      [-4, -25],
      [-9, -29, 1],
      [9, -29, 1],
      [4, -25],
      [6, -11],
      [12, -7],
      [13, 0, 1],
    ],
    { fill, w: 2.4 },
  );
  pen.shape(ellipse(0, -36, 8, 8, 9), { fill, w: 2.4 });
};

const rook = (fill) => (pen) => {
  const p = pen.shape(
    [
      [-14, 0, 1],
      [-13, -8],
      [-8, -13],
      [-8, -32],
      [-13, -36, 1],
      [-13, -48, 1],
      [-7, -48, 1],
      [-7, -43, 1],
      [-3, -43, 1],
      [-3, -48, 1],
      [3, -48, 1],
      [3, -43, 1],
      [7, -43, 1],
      [7, -48, 1],
      [13, -48, 1],
      [13, -36, 1],
      [8, -32],
      [8, -13],
      [13, -8],
      [14, 0, 1],
    ],
    { fill, w: 2.4, step: 4, wob: 0.7 },
  );
  pen.hatch(p, { gap: 5, len: 8, alpha: 0.5, d: (x) => (x > 2 ? 0.9 : 0) });
};

const pencil =
  (fill, len = 74) =>
  (pen) => {
    pen.shape(
      [
        [0, -9, 1],
        [len, -9, 1],
        [len, 0, 1],
        [0, 0, 1],
      ],
      { fill, w: 2.2 },
    );
    pen.line(
      [
        [2, -6],
        [len - 2, -6],
      ],
      { w: 1.6, color: "#f1d9a0", alpha: 0.6, taper: 0 },
    );
    pen.shape(
      [
        [len, -9, 1],
        [len + 17, -4, 1],
        [len, 0, 1],
      ],
      { fill: C.bone, w: 2 },
    );
    pen.dot(len + 15, -4, 2.4);
    pen.shape(
      [
        [-9, -9, 1],
        [0, -9, 1],
        [0, 0, 1],
        [-9, 0, 1],
      ],
      { fill: "#b0706c", w: 2 },
    );
  };

const marble = (fill) => (pen) => {
  pen.shape(ellipse(0, -9, 9, 9, 9), { fill, w: 2.2 });
  pen.line(
    [
      [-5, -6],
      [0, -12],
      [5, -7],
    ],
    { w: 2.4, color: "#e9ddb8", alpha: 0.9 },
  );
  pen.dot(-3.4, -13, 1.8, "#fff8e2");
};

const button = (fill) => (pen) => {
  pen.shape(ellipse(0, -4, 12, 5, 10), { fill, w: 2 });
  for (const x of [-3.4, 3.4]) pen.dot(x, -4.4, 1.5);
};

const screw = (pen) => {
  const l = [
    [0, -4],
    [24, -5],
  ];
  pen.line(l, { w: 7, taper: 0.3 });
  pen.line(l, { w: 3.6, taper: 0.3, color: "#9aa099" });
  for (let i = 1; i < 6; i++)
    pen.line(
      [
        [i * 3.6 + 2, -8],
        [i * 3.6 + 4, -1],
      ],
      { w: 1.2 },
    );
  pen.shape(
    [
      [-4, -10, 1],
      [1, -9, 1],
      [1, 1, 1],
      [-4, 2, 1],
    ],
    { fill: "#9aa099", w: 2 },
  );
};

const gear = (r, fill) => (pen) => {
  pen.shape(cog(0, -r, r * 0.82, 8, 0.22, 0.2), {
    fill,
    w: 2.4,
    step: 3,
    wob: 0.6,
  });
  pen.shape(ellipse(0, -r, r * 0.3, r * 0.3, 8), { fill: "#0f0a0c", w: 2 });
};

const spool = (pen) => {
  const p = pen.shape(
    [
      [-11, -27, 1],
      [11, -27, 1],
      [13, -15],
      [11, -3, 1],
      [-11, -3, 1],
      [-13, -15],
    ],
    { fill: "#a52f2c", w: 2.2 },
  );
  pen.inside(p, () => {
    for (let i = 0; i < 9; i++)
      pen.line(
        [
          [-15, -26 + i * 3],
          [15, -25 + i * 3],
        ],
        { w: 1.2, color: i % 3 ? C.bloodDark : "#dd6a58", taper: 0 },
      );
  });
  for (const y of [-32, -4])
    pen.shape(
      [
        [-16, y, 1],
        [16, y, 1],
        [15, y + 5, 1],
        [-15, y + 5, 1],
      ],
      { fill: C.woodLight, w: 2.2 },
    );
};

/** A tin car with one wheel gone. */
const car = (pen) => {
  const b = pen.shape(
    [
      [-34, -8, 1],
      [-34, -20],
      [-20, -23, 1],
      [-12, -36],
      [10, -36],
      [18, -23, 1],
      [34, -20],
      [36, -8, 1],
    ],
    { fill: "#3f6a63", w: 2.6 },
  );
  pen.hatch(b, {
    gap: 5,
    len: 10,
    alpha: 0.4,
    d: (_, y) => (y > -16 ? 0.9 : 0),
  });
  pen.shape(
    [
      [-11, -24, 1],
      [-7, -32],
      [7, -32],
      [12, -24, 1],
    ],
    { fill: "#120c0f", w: 2 },
  );
  pen.shape(ellipse(-19, -7, 8, 8, 9), { fill: "#2b2024", w: 2.4 });
  pen.dot(-19, -7, 2.6, C.mustard);
  pen.line(ellipse(21, -7, 6, 6, 8), { w: 1.8, closed: true });
  // The key that winds it up
  pen.line(
    [
      [-34, -15],
      [-43, -15],
    ],
    { w: 3.4, taper: 0 },
  );
  pen.shape(ellipse(-48, -15, 5.4, 8, 8), { fill: C.mustard, w: 2.2 });
};

/** A paper boat, for whoever was bored. */
const boat = (pen) => {
  pen.shape(
    [
      [-30, -16, 1],
      [30, -17, 1],
      [18, 0, 1],
      [-18, 0, 1],
    ],
    { fill: C.bone, w: 2.4 },
  );
  pen.shape(
    [
      [-13, -16, 1],
      [0, -38, 1],
      [14, -16, 1],
    ],
    { fill: "#cdbb90", w: 2.4 },
  );
  pen.line(
    [
      [0, -37],
      [-1, -16],
    ],
    { w: 1.6 },
  );
};

const stone = (r) => (pen) => {
  const p = pen.shape(
    [
      [-r, 0],
      [-r * 0.8, -r * 0.7],
      [r * 0.1, -r * 0.95],
      [r * 0.9, -r * 0.5],
      [r, 0],
    ],
    { fill: "#3a2f33", w: 2.4 },
  );
  pen.hatch(p, { gap: 5, len: 8, alpha: 0.5, d: (x) => (x > 0 ? 0.9 : 0.1) });
};

/* ---- what the house itself put there */

const joist = (pen, x, y, w, h, lit) => {
  const p = pen.shape(
    [
      [x, y, 1],
      [x + w, y + 1, 1],
      [x + w - 2, y + h, 1],
      [x + 2, y + h, 1],
    ],
    { fill: lit ? "#5f3f48" : "#4b303c", w: 2.8, edge: 0 },
  );
  pool(pen, p, { a: 0.7, width: 18 });
  pen.inside(p, () => {
    const cx = x + w * (0.25 + pen.r() * 0.5);
    const cy = y + h * (0.4 + pen.r() * 0.5);
    for (let q = 5; q < h * 1.2; q += 5 + pen.r() * 3)
      pen.line(ellipse(cx, cy, q * 0.9, q, 10), {
        w: 1.3,
        closed: true,
        alpha: 0.7,
        wob: 1.3,
        color: pen.r() < 0.7 ? INK : "#8d6470",
      });
    pen.line(
      [
        [cx, cy],
        [cx + 10, cy - h * 0.3],
        [cx + 13, cy - h * 0.7],
      ],
      { w: 2, taper: 0.5 },
    );
  });
};

const cobweb = (pen, x, y, d, s) => {
  const rays = [0.02, 0.4, 0.82, 1.22, 1.52];
  const o = { w: 1.1, color: "#a89a90", alpha: 0.42, taper: 0.1, wob: 0.4 };
  const p = (a, r) => [x + d * Math.cos(a) * r, y + Math.sin(a) * r];
  for (const a of rays) pen.line([p(a, 0), p(a, s)], o);
  for (const r of [0.34, 0.58, 0.82])
    for (let i = 0; i < rays.length - 1; i++)
      pen.line(
        [
          p(rays[i], s * r),
          p((rays[i] + rays[i + 1]) / 2, s * r * 0.86),
          p(rays[i + 1], s * r),
        ],
        o,
      );
};

/** Dust that has drifted into the corners, with its lit crest. */
const drift = (pen, x0, x1, y, h, color, seed) => {
  const l = [];
  for (let x = x0; x <= x1; x += 9) {
    const t = (x - x0) / (x1 - x0);
    const e = Math.max(1 - t * 2.4, (t - 0.55) * 2.1, 0.12);
    l.push([x, y - h * clamp(e) * (0.8 + 0.3 * noise(x * 0.05 + seed))]);
  }
  pen.shape([...l, [x1, y + 6, 1], [x0, y + 6, 1]], {
    fill: color,
    w: 1.8,
    blotch: 0.06,
    edge: 0,
    again: 0,
  });
  for (let i = 0; i < (x1 - x0) / 9; i++) {
    const [px, py] = l[Math.floor(pen.r() * l.length)];
    pen.dot(px + pen.r() * 8, py + 2 + pen.r() * 7, 0.7 + pen.r(), "#8b7667");
  }
};

/** Something fine running down through a crack in the boards. */
const trickle = (pen, x, y0, y1, color) => {
  for (let y = y0; y < y1 - 6; y += 2.2)
    pen.dot(x + (pen.r() - 0.5) * 4, y, 0.7 + pen.r() * 0.9, color);
  pen.shape(
    [
      [x - 34, y1 + 2, 1],
      [x - 14, y1 - 9],
      [x, y1 - 20],
      [x + 13, y1 - 10],
      [x + 35, y1 + 2, 1],
    ],
    { fill: color, w: 2, edge: 0.2 },
  );
};

const tube = (pen, pts, w, color, shine) => {
  pen.line(pts, { w: w + 5, taper: 0, wob: 0.6 });
  pen.line(pts, { w, taper: 0, wob: 0.6, color });
  pen.line(
    pts.map(([x, y]) => [x, y - w * 0.24]),
    { w: w * 0.2, taper: 0.02, wob: 0.6, color: shine, alpha: 0.7 },
  );
};

const root = (pen, x, y, a, len, w) => {
  if (w < 1.1 || len < 9) return;
  const l = [[x, y]];
  let t = a;
  const kids = [];
  for (let d = 0; d < len; d += 9) {
    t += (pen.r() - 0.5) * 0.9;
    x += Math.cos(t) * 9;
    y += Math.sin(t) * 9;
    l.push([x, y]);
    if (pen.r() < 0.3) kids.push([x, y, t + (pen.r() < 0.5 ? 0.9 : -0.9), d]);
  }
  pen.line(l, { w: w + 2.4, taper: 0.6, wob: 1.2 });
  pen.line(l, { w, taper: 0.6, wob: 1.2, color: "#5a3f37" });
  for (const [kx, ky, ka, d] of kids)
    root(pen, kx, ky, ka, (len - d) * 0.65, w * 0.6);
};

/* ---- one list of finds for each floor */

const LOST = {
  // Under the gallery, over the workshop
  workshop: [
    [gear(17, "#8a6a32"), 0.12],
    [screw, 0],
    [spool, 0],
    [gear(11, "#6d7871"), -0.3],
    [pencil(C.mustard, 60), 0],
    [car, 0.05],
    [button("#36564e"), 0],
    [screw, 0],
  ],
  // Under the workshop, over the study
  study: [
    [card(0), 0.34],
    [rook("#e3d3ab"), 0],
    [marble("#2f5b66"), 0],
    [card(1, true), -0.5],
    [pawn("#4b2c3b"), 0],
    [boat, -0.04],
    [card(3), 1.2],
    [pencil("#8d2a2b", 66), 0],
    [button(C.mustard), 0],
    [pawn("#e3d3ab"), 1.45],
  ],
  // Under the study, over the cellar
  cellar: [
    [stone(16), 0],
    [marble("#8d2a2b"), 0],
    [boat, 0.1],
    [stone(22), 0],
    [card(2), -1.25],
    [button("#e3d3ab"), 0],
    [stone(12), 0],
  ],
};

/** `pipeX` is where the mail pipe passes on its way to the cellar, if it does. */
export const paintUnderfloor = (ctx, w, h, { under = "study", pipeX = 0 }) => {
  const seed = { workshop: 21, study: 35, cellar: 58 }[under];
  const pen = createPen(ctx, seed);
  const top = 15;
  const base = h - 22;

  ctx.fillStyle = "#0c0709";
  ctx.fillRect(0, 0, w, h);
  // The far side, barely
  for (let x = -20; x < w; x += 26 + pen.r() * 10)
    pen.line(
      [
        [x, top],
        [x + 3, h * 0.5],
        [x, base],
      ],
      { w: 9, color: "#170f12", taper: 0, wob: 1.6 },
    );

  const gaps = [];
  let x = -14 - pen.r() * 30;
  while (x < w) {
    const jw = 44 + pen.r() * 14;
    const next = x + jw + (w > 700 ? 210 : 128) + pen.r() * 70;
    gaps.push([x + jw, next, x, jw]);
    x = next;
  }

  if (under === "workshop")
    tube(
      pen,
      [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => [
        lerp(-20, w + 20, t),
        top + 19 + noise(t * 9) * 3,
      ]),
      9,
      "#8f5a34",
      "#e0a874",
    );
  if (under === "study")
    for (const [d, c] of [
      [0, "#2c2126"],
      [8, "#4a2027"],
    ]) {
      // Old wiring, stapled up and forgotten
      const l = [];
      for (const [a, b] of gaps)
        l.push([a, top + 9 + d], [(a + b) / 2, top + 24 + d + pen.r() * 8]);
      pen.line(l, { w: 6, taper: 0, wob: 0.6, step: 9 });
      pen.line(l, { w: 3.2, taper: 0, wob: 0.6, color: c, step: 9 });
    }

  for (const [i, [a, b, jx, jw]] of gaps.entries()) {
    drift(
      pen,
      a - 4,
      b + 4,
      base + 2,
      17,
      under === "cellar" ? "#33262a" : "#46373a",
      seed + i * 3,
    );
    joist(pen, jx, top - 2, jw, base - top + 4, i % 3 === 1);
    if (pen.r() < 0.5) cobweb(pen, a, top, 1, 24 + pen.r() * 16);
    else if (i % 2) cobweb(pen, b, top, -1, 24 + pen.r() * 14);
  }

  // The post on its way down
  const inGap = (px) => pipeX && Math.abs(px - pipeX) < 74;
  if (under === "cellar")
    for (const [a, b] of gaps)
      if (pen.r() < 0.75) {
        const rx = lerp(a, b, 0.2 + pen.r() * 0.6);
        if (!inGap(rx)) root(pen, rx, top - 4, 1.5, 66 + pen.r() * 40, 6.5);
      }
  if (under === "workshop") {
    const [a, b] = gaps[Math.min(1, gaps.length - 1)];
    trickle(pen, lerp(a, b, 0.42), top, base, "#c08f56");
  }

  const lost = LOST[under];
  let n = 0;
  for (const [i, [a, b]] of gaps.entries()) {
    const room = b - a;
    const many = room > 200 ? 2 : 1;
    for (let j = 0; j < many; j++) {
      const px = a + room * (many === 1 ? 0.55 : j ? 0.76 : 0.3);
      const [thing, turn] = lost[n++ % lost.length];
      if (inGap(px) || px > w - 10) continue;
      if (under === "workshop" && i === 1 && !j) continue;
      at(pen, px + (pen.r() - 0.5) * 16, base - 2, turn, thing, 0.94);
    }
  }

  if (pipeX) {
    const r = 31;
    const p = pen.shape(
      [
        [pipeX - r, 4, 1],
        [pipeX + r, 4, 1],
        [pipeX + r, h, 1],
        [pipeX - r, h, 1],
      ],
      { fill: "#50625a", w: 3.4, edge: 0, blotch: 0.2 },
    );
    pool(pen, p, { a: 0.85, width: 25 });
    pen.hatch(p, {
      gap: 6,
      len: 20,
      angle: 1.25,
      alpha: 0.55,
      d: (u) => (u > pipeX + r * 0.25 ? 0.9 : 0.04),
    });
    pen.line(
      [
        [pipeX - r * 0.52, 16],
        [pipeX - r * 0.52, h],
      ],
      { w: 4, color: "#c4cfb8", alpha: 0.5, taper: 0.05 },
    );
    const y = h * 0.46;
    pen.shape(
      [
        [pipeX - r - 7, y, 1],
        [pipeX + r + 7, y - 2, 1],
        [pipeX + r + 7, y + 17, 1],
        [pipeX - r - 7, y + 18, 1],
      ],
      { fill: "#80602f", w: 2.6, edge: 0.4 },
    );
    for (const o of [-0.72, 0, 0.72]) {
      pen.dot(pipeX + o * r, y + 9, 3.3);
      pen.dot(pipeX + o * r - 0.6, y + 8.4, 1.8, "#cda25a");
    }
  }

  // The boards people walk on, and the ceiling of the room below
  for (const [y, t, fill, len] of [
    [-3, top + 2, "#6b4652", 330],
    [base, 11, "#4a303a", 250],
  ])
    for (let px = -pen.r() * 160; px < w; ) {
      const l = len * (0.6 + pen.r() * 0.7);
      plank(pen, px, y, l - 1.5, t, { fill, j: 1, line: 2.4, gap: 6 });
      if (y < 0)
        for (const o of [9, l - 11]) nail(pen, px + o, y + t * 0.55, 2.2);
      px += l;
    }
  const lip = [[-10, base + 10, 1]];
  for (let px = -10; px <= w + 10; px += 13)
    lip.unshift([
      px,
      base + 16 + 3.4 * noise(px * 0.021 + seed) + 1.6 * noise(px * 0.13),
    ]);
  lip.push([-10, base + 10, 1]);
  lip.unshift([w + 10, base + 10, 1]);
  pen.shape(lip, { fill: "#2a1f23", w: 2.4, step: 12, blotch: 0.05, edge: 0 });
  grain(ctx, 0, 0, w, h, 0.36);
};
