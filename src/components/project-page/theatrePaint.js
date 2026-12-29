import { clamp, lerp, noise } from "../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  sample,
  trace,
} from "../../scene/night/ink";
import { NIGHT as C } from "../../scene/night/room";
import { hatMark, suitPath } from "../../scene/shapes";

/*
  The picture house of the project pages, drawn with the same pen as the room.
  Everything is painted once per size. Coordinates are CSS pixels; `s` is the
  size of the theatre against the 900px it was drawn at.
*/

const GOLD = C.mustard;

const plank = (pen, x0, y0, x1, y1, fill, s, opts = {}) =>
  pen.shape(
    [
      [x0, y0 + pen.r() * 3 * s, 1],
      [(x0 + x1) / 2, y0 + (pen.r() - 0.5) * 4 * s],
      [x1, y0 + pen.r() * 3 * s, 1],
      [x1 - pen.r() * 2 * s, y1, 1],
      [(x0 + x1) / 2, y1 + (pen.r() - 0.5) * 4 * s],
      [x0 + pen.r() * 2 * s, y1 + pen.r() * 2 * s, 1],
    ],
    { fill, w: 2.8, ...opts },
  );

/** Long broken strokes that follow the wood. */
const woodGrain = (pen, poly, { n, along = "x", s = 1, light = 0.35 }) =>
  pen.inside(poly, (b) => {
    for (let i = 0; i < n; i++) {
      const x = lerp(b.x0, b.x1, pen.r());
      const y = lerp(b.y0, b.y1, pen.r());
      const len = (40 + pen.r() * 70) * s;
      const o = {
        w: 1.3,
        alpha: 0.5,
        wob: 1.6,
        color: pen.r() < light ? C.woodLight : INK,
      };
      if (along === "x")
        pen.line(
          [
            [x - len, y],
            [x, y + 2],
            [x + len, y],
          ],
          o,
        );
      else
        pen.line(
          [
            [x, y - len],
            [x + 2, y],
            [x, y + len],
          ],
          o,
        );
    }
  });

/* --------------------------------------------------------- the theatre */

const paintColumn = (ctx, pen, x0, x1, y0, y1, side, s) => {
  const w = x1 - x0;
  const out = side < 0 ? x0 : x1;
  const inn = side < 0 ? x1 : x0;
  const d = side; // -1 left, 1 right
  const poly = pen.shape(
    [
      [inn, y0, 1],
      [inn + d * 3 * s, lerp(y0, y1, 0.3)],
      [inn + d * 1, lerp(y0, y1, 0.68)],
      [inn, y1, 1],
      [out + d * 3 * s, y1, 1],
      [out - d * 4 * s, lerp(y0, y1, 0.7)],
      [out + d * 1 * s, lerp(y0, y1, 0.34)],
      [out + d * 5 * s, y0, 1],
    ],
    { fill: "#7d5468", w: 3.2 },
  );
  // A ribbon wound around the post, never at the same pace.
  pen.inside(poly, () => {
    let y = y0 - 20 * s;
    while (y < y1 + 30 * s) {
      const h = (20 + pen.r() * 9) * s;
      const drop = w * (0.7 + pen.r() * 0.35);
      const a = side < 0 ? y : y + drop;
      const b = side < 0 ? y + drop : y;
      const band = sample(
        [
          [x0 - 8, a, 1],
          [(x0 + x1) / 2, (a + b) / 2 + 4 * s],
          [x1 + 8, b, 1],
          [x1 + 8, b + h, 1],
          [(x0 + x1) / 2, (a + b) / 2 + h + 5 * s],
          [x0 - 8, a + h, 1],
        ],
        true,
      );
      pen.wash(band, C.woodDark, { edge: 0.2, blotch: 0.1 });
      pen.line(band.slice(0, Math.floor(band.length / 2)), {
        w: 1.8,
        raw: true,
        taper: 0,
      });
      pen.line(band.slice(Math.floor(band.length / 2)), {
        w: 1.8,
        raw: true,
        taper: 0,
      });
      pen.line(
        [
          [x0 - 4, a + h + 4 * s],
          [(x0 + x1) / 2, (a + b) / 2 + h + 8 * s],
          [x1 + 4, b + h + 4 * s],
        ],
        { w: 1.1, color: "#a07a80", alpha: 0.6, taper: 0.1 },
      );
      y += h + (24 + pen.r() * 10) * s;
    }
    // Rounded: dark on the far side, a lit edge towards the stage.
    const g = ctx.createLinearGradient(out, 0, inn, 0);
    g.addColorStop(0, "rgba(6,3,6,.55)");
    g.addColorStop(0.45, "rgba(6,3,6,0)");
    g.addColorStop(0.76, "rgba(255,214,150,.2)");
    g.addColorStop(1, "rgba(6,3,6,.2)");
    ctx.fillStyle = g;
    ctx.fillRect(x0 - 20, y0 - 20, w + 40, y1 - y0 + 40);
  });
  pen.hatch(poly, {
    angle: 1.35,
    gap: 7,
    w: 1.1,
    alpha: 0.5,
    len: 26,
    d: (x) => clamp(0.8 - Math.abs(x - out) / (w * 0.45)),
  });
  // Capital and foot
  plank(pen, x0 - 8 * s, y0 - 4 * s, x1 + 5 * s, y0 + 17 * s, C.woodLight, s);
  plank(pen, x0 - 7 * s, y1 - 20 * s, x1 + 4 * s, y1 + 3 * s, C.woodLight, s);
};

/** Crooked gable: two horns, a peak that missed the middle, and his hat. */
const paintGable = (ctx, pen, W, y, h, s) => {
  const e = 22 * s;
  const px = W * 0.505;
  // Finial: a spade on a bent stick, behind the gable
  const fx = W * 0.505 + 5 * s;
  const fy = y - h * 1.02;
  pen.line(
    [
      [fx - 4 * s, fy + 20 * s],
      [fx, fy - 4 * s],
      [fx + 3 * s, fy - 16 * s],
    ],
    { w: 5.5 * s + 1, taper: 0 },
  );
  for (const [k, color] of [
    [13.5, INK],
    [10.5, GOLD],
  ]) {
    ctx.beginPath();
    suitPath(
      ctx,
      1,
      fx + 4 * s,
      fy - 24 * s,
      k * s + (color === INK ? 1.5 : 0),
    );
    ctx.fillStyle = color;
    ctx.fill();
  }
  const p = pen.shape(
    [
      [-e * 0.5, y, 1],
      [-e * 1.3, y - h * 0.2],
      [-e * 1.75, y - h * 0.52],
      [-e * 1.1, y - h * 0.95, 1],
      [-e * 0.75, y - h * 0.6],
      [W * 0.045, y - h * 0.42],
      [W * 0.14, y - h * 0.33],
      [W * 0.25, y - h * 0.39],
      [W * 0.33, y - h * 0.58],
      [W * 0.365, y - h * 0.86, 1],
      [W * 0.42, y - h * 0.78],
      [px - 4 * s, y - h * 1.08, 1],
      [W * 0.59, y - h * 0.79],
      [W * 0.648, y - h * 0.94, 1],
      [W * 0.675, y - h * 0.6],
      [W * 0.76, y - h * 0.38],
      [W * 0.87, y - h * 0.32],
      [W * 0.96, y - h * 0.42],
      [W + e * 0.8, y - h * 0.72],
      [W + e * 1.5, y - h * 1.16, 1],
      [W + e * 1.75, y - h * 0.6],
      [W + e * 1.3, y - h * 0.22],
      [W + e * 0.5, y, 1],
    ],
    { fill: C.wood, w: 3.6, edge: 0.4 },
  );
  woodGrain(pen, p, { n: Math.round(80 * s) + 16, s });
  // A sunken panel follows the outline.
  const inner = pen.shape(
    [
      [W * 0.035, y - h * 0.08, 1],
      [W * 0.05, y - h * 0.31, 1],
      [W * 0.15, y - h * 0.24],
      [W * 0.26, y - h * 0.3],
      [W * 0.345, y - h * 0.5],
      [W * 0.385, y - h * 0.68, 1],
      [W * 0.5, y - h * 0.8],
      [W * 0.63, y - h * 0.7, 1],
      [W * 0.665, y - h * 0.5],
      [W * 0.75, y - h * 0.29],
      [W * 0.86, y - h * 0.23],
      [W * 0.95, y - h * 0.31, 1],
      [W * 0.965, y - h * 0.08, 1],
    ],
    { fill: C.woodDark, w: 2.2, edge: 0.5 },
  );
  pen.line(inner, {
    w: 1.7,
    color: GOLD,
    closed: true,
    raw: true,
    wob: 1.4,
    alpha: 0.85,
  });
  // Card suits, cut out of tin and nailed on.
  const suits = [
    [0.262, 0.185, 1, C.boneDim, -0.2],
    [0.345, 0.27, 0, C.bloodLight, 0.12],
    [0.668, 0.27, 2, GOLD, 0.1],
    [0.752, 0.18, 3, C.boneDim, -0.12],
  ];
  for (const [u, v, i, color, rot] of suits) {
    ctx.save();
    ctx.translate(W * u, y - h * v);
    ctx.rotate(rot);
    const r = Math.max(5.5, 9.5 * s);
    ctx.beginPath();
    suitPath(ctx, i, 1.4, 2.2, r * 1.12);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    suitPath(ctx, i, 0, 0, r);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = INK;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.restore();
  }
  // The plaque with his mark: near-black behind it, nothing over it.
  const r = h * 0.38;
  const cy = y - h * 0.5;
  pen.shape(ellipse(px, cy, r * 1.24, r * 1.12, 9, 0.2), {
    fill: "#8c6a2f",
    w: 3.2,
  });
  pen.shape(ellipse(px, cy, r * 1.08, r * 0.96, 9, 0.2), {
    fill: "#120c0e",
    w: 2.2,
    blotch: 0,
    edge: 0,
  });
  hatMark(ctx, px, cy, r * 1.36);
  for (const [a, b] of [
    [-1.15, 0.1],
    [1.15, -0.1],
  ])
    pen.dot(px + a * r, cy + b * r, Math.max(1.8, 2.6 * s));
};

const paintValance = (ctx, pen, o, h, s) => {
  const n = Math.max(5, Math.round(o.w / (74 * s)));
  const w = o.w / n;
  ctx.save();
  ctx.beginPath();
  ctx.rect(o.x - 2, o.y - 4, o.w + 4, h * 2);
  ctx.clip();
  for (let i = 0; i < n; i++) {
    const x = o.x + i * w;
    const tip = h * (0.86 + pen.r() * 0.26);
    const p = pen.shape(
      [
        [x - 1, o.y - 6, 1],
        [x + w + 1, o.y - 6, 1],
        [x + w - 1, o.y + tip * 0.42, 1],
        [x + w * 0.76, o.y + tip * 0.86],
        [x + w * 0.5, o.y + tip],
        [x + w * 0.24, o.y + tip * 0.84],
        [x + 1, o.y + tip * 0.42, 1],
      ],
      { fill: i % 2 ? C.bloodDark : C.blood, w: 2.4, edge: 0.4 },
    );
    pen.inside(p, () => {
      for (const u of [0.28, 0.5, 0.72])
        pen.line(
          [
            [x + w * lerp(0.5, u, 0.6), o.y - 6],
            [x + w * u, o.y + tip],
          ],
          { w: 2.6 * s, color: i % 2 ? INK : C.bloodDark, alpha: 0.6 },
        );
    });
    // Moth-eaten gold fringe
    const hem = sample(
      [
        [x + 2, o.y + tip * 0.42],
        [x + w * 0.24, o.y + tip * 0.84],
        [x + w * 0.5, o.y + tip],
        [x + w * 0.76, o.y + tip * 0.86],
        [x + w - 2, o.y + tip * 0.42],
      ],
      false,
      5 * Math.max(0.7, s),
    );
    for (const [hx, hy] of hem)
      if (pen.r() < 0.9)
        pen.line(
          [
            [hx, hy - 2],
            [hx + (pen.r() - 0.5) * 2, hy + (5 + pen.r() * 3) * s],
          ],
          { w: 1.9, color: GOLD, taper: 0.2, wob: 0.3 },
        );
    pen.line(hem, { w: 2.2, color: GOLD, taper: 0, raw: true });
  }
  ctx.restore();
};

/** A tin shell with a flame behind it. The light itself is CSS. */
const paintFootlight = (pen, x, y, r) => {
  pen.shape(
    [
      [x - r, y + r * 0.2, 1],
      [x - r * 0.94, y - r * 0.5],
      [x - r * 0.1, y - r * 0.98],
      [x + r * 0.9, y - r * 0.46],
      [x + r, y + r * 0.24, 1],
    ],
    { fill: "#a87c30", w: 2.2, again: 0 },
  );
  for (const u of [-0.55, -0.02, 0.52])
    pen.line(
      [
        [x + u * r * 1.05, y - r * (0.72 - Math.abs(u) * 0.4)],
        [x + u * r * 0.4, y + r * 0.16],
      ],
      { w: 1.4, wob: 0.3, taper: 0.3 },
    );
};

export const FOOTLIGHTS = [0.12, 0.31, 0.5, 0.69, 0.88];

/**
 * Everything in front of the curtain. The stage opening stays empty: the page
 * shows the film and the curtain through it.
 *   o     the opening { x, y, w, h }
 *   rail  y of the lip that holds the tickets, or null
 */
export const paintTheatre = (ctx, { W, H, o, gable, apron, rail }) => {
  const pen = createPen(ctx, 77);
  const s = clamp(W / 900, 0.44, 1.25);
  const foot = o.y + o.h;

  // One shadow for the whole thing.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.7)";
  ctx.shadowBlur = 30 * s;
  ctx.shadowOffsetX = -8 * s;
  ctx.shadowOffsetY = 12 * s;
  ctx.fillStyle = "#0d0809";
  ctx.beginPath();
  ctx.rect(0, o.y - gable * 0.3, W, H - o.y + gable * 0.2);
  ctx.rect(o.x + o.w, o.y, -o.w, o.h);
  if (rail)
    ctx.rect(W - 6 * s, foot + apron, -(W - 12 * s), rail - foot - apron);
  ctx.fill("evenodd");
  ctx.restore();

  paintValance(ctx, pen, o, 40 * s, s);
  paintColumn(ctx, pen, 0, o.x, o.y - 4 * s, foot + apron * 0.4, -1, s);
  paintColumn(ctx, pen, o.x + o.w, W, o.y - 4 * s, foot + apron * 0.4, 1, s);

  paintGable(ctx, pen, W, o.y - 8 * s, gable, s);
  // Lintel
  const lintel = plank(
    pen,
    -13 * s,
    o.y - 17 * s,
    W + 14 * s,
    o.y + 5 * s,
    C.woodLight,
    s,
    { w: 3.2 },
  );
  woodGrain(pen, lintel, { n: Math.round(26 * s) + 6, s, light: 0 });
  pen.stitches(
    [
      [W * 0.29, o.y - 17 * s],
      [W * 0.29 + 5 * s, o.y + 4 * s],
    ],
    { gap: 7 * s, len: 24 * s, w: 2, color: "#c2352f" },
  );

  // Apron: boards seen from slightly above, with the footlights on them.
  const lip = plank(
    pen,
    o.x * 0.35,
    foot - 3 * s,
    W - o.x * 0.35,
    foot + apron,
    C.wood,
    s,
    { w: 3.2 },
  );
  pen.inside(lip, () => {
    const n = Math.round(W / (62 * s));
    for (let i = 1; i < n; i++) {
      const x = (i / n) * W;
      const lean = (x - W / 2) * 0.05;
      pen.line(
        [
          [x - lean, foot - 4],
          [x + lean, foot + apron + 4],
        ],
        { w: 1.9, taper: 0 },
      );
      if (pen.r() < 0.5) pen.dot(x + 6 * s, foot + apron * 0.5, 1.8 * s + 0.4);
    }
    const g = ctx.createLinearGradient(0, foot, 0, foot + apron);
    g.addColorStop(0, "rgba(255,206,130,.34)");
    g.addColorStop(0.5, "rgba(255,206,130,.06)");
    g.addColorStop(1, "rgba(5,2,4,.4)");
    ctx.fillStyle = g;
    ctx.fillRect(0, foot - 6, W, apron + 12);
  });
  for (const u of FOOTLIGHTS)
    paintFootlight(pen, o.x + o.w * u, foot + 3 * s, Math.max(7, 12 * s));

  // Rack: the tickets stand behind this lip.
  let y = foot + apron;
  if (rail) {
    for (const [x0, x1] of [
      [-2 * s, 15 * s],
      [W - 15 * s, W + 2 * s],
    ])
      plank(pen, x0, y - 2 * s, x1, rail + 8 * s, C.wood, s);
    y = rail;
  }
  const front = plank(pen, -9 * s, y, W + 9 * s, H - 15 * s, C.wood, s, {
    w: 3.2,
    edge: 0.4,
  });
  woodGrain(pen, front, { n: Math.round(44 * s) + 8, s });
  pen.line(
    [
      [-6 * s, y + 6 * s],
      [W * 0.5, y + 4 * s],
      [W + 6 * s, y + 6 * s],
    ],
    { w: 1.7, color: GOLD, alpha: 0.75, taper: 0.02 },
  );
  // Diamonds inlaid along the front, one lost and patched over
  const mid = (y + H - 13 * s) / 2 + 2 * s;
  const n = Math.max(5, Math.round(W / (120 * s)));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * W;
    if (i === 1) {
      const k = 15 * s;
      pen.patch(
        [
          [x - k * 1.2, mid - k * 0.8, 1],
          [x + k, mid - k * 0.9, 1],
          [x + k * 1.1, mid + k * 0.8, 1],
          [x - k, mid + k * 0.7, 1],
        ],
        { fill: "#3d5a50", ink2: C.bone, print: "dots" },
      );
      pen.stitches(
        [
          [x - k * 1.2, mid - k * 0.8, 1],
          [x + k, mid - k * 0.9, 1],
          [x + k * 1.1, mid + k * 0.8, 1],
          [x - k, mid + k * 0.7, 1],
        ],
        { gap: 8 * s, len: 7 * s, w: 1.4, closed: true },
      );
      continue;
    }
    ctx.beginPath();
    suitPath(ctx, 2, x, mid, 11 * s);
    ctx.fillStyle = i % 2 ? C.blood : C.woodDark;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  plank(pen, -14 * s, H - 17 * s, W + 13 * s, H, C.woodDark, s);

  // Repairs
  pen.stitches(
    [
      [W - o.x * 0.5, lerp(o.y, foot, 0.36)],
      [W - o.x * 0.5 + 3 * s, lerp(o.y, foot, 0.36) + 74 * s],
    ],
    {
      gap: 13 * s,
      len: o.x * 0.75,
      w: Math.max(1.6, 2.2 * s),
      color: "#c2352f",
      cross: 0.3,
    },
  );
  const q = o.x * 0.62;
  const cx = o.x * 0.48;
  const cy = lerp(o.y, foot, 0.7);
  pen.patch(
    [
      [cx - q * 0.7, cy - q * 0.8, 1],
      [cx + q * 0.6, cy - q * 0.62, 1],
      [cx + q * 0.7, cy + q * 0.8, 1],
      [cx - q * 0.6, cy + q * 0.7, 1],
    ],
    { fill: C.mustard, ink2: "#6d3a22", print: "stripe" },
  );
  pen.stitches(
    [
      [cx - q * 0.7, cy - q * 0.8, 1],
      [cx + q * 0.6, cy - q * 0.62, 1],
      [cx + q * 0.7, cy + q * 0.8, 1],
      [cx - q * 0.6, cy + q * 0.7, 1],
    ],
    { gap: 8 * s, len: 8 * s, w: 1.4, closed: true },
  );

  // Paper tooth and the light of the room, on the paint only.
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  grain(ctx, -60, -40, W + 120, H + 80, 0.45);
  const v = ctx.createLinearGradient(0, o.y - gable, 0, H);
  v.addColorStop(0, "rgba(255,216,150,.13)");
  v.addColorStop(0.35, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(5,2,5,.42)");
  ctx.fillStyle = v;
  ctx.fillRect(-60, -80, W + 120, H + 120);
  ctx.restore();
};

/* --------------------------------------------------------- the curtain */

/** One half of the curtain, shut. The edge that meets the other is on the right. */
export const paintCurtainHalf = (ctx, w, h, s, seed) => {
  const pen = createPen(ctx, seed);
  const hem = 15 * s;
  const pts = [
    [0, 0, 1],
    [w, 0, 1],
    [w - 2, h * 0.5],
    [w, h - 4, 1],
  ];
  const n = Math.max(3, Math.round(w / (52 * s)));
  for (let i = n - 1; i >= 0; i--) {
    pts.push([((i + 0.5) / n) * w, h - 2 + (i % 2) * 3 * s]);
    pts.push([(i / n) * w, h - 7 * s - pen.r() * 3 * s, 1]);
  }
  const poly = pen.shape(pts, { fill: C.blood, w: 3, edge: 0.3 });
  pen.inside(poly, () => {
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * w;
      const k = 6 * s;
      const fold = (dx) =>
        [0, 0.24, 0.5, 0.76, 1].map((v) => [
          x + dx * s + k * noise(i * 3.7 + v * 2.4),
          v * h,
        ]);
      pen.line(fold(-9), {
        w: 24 * s,
        color: C.bloodDark,
        alpha: 0.62,
        taper: 0.02,
        wob: 2,
      });
      pen.line(fold(-2), {
        w: 9 * s,
        color: "#3a1016",
        alpha: 0.7,
        taper: 0.02,
        wob: 2,
      });
      pen.line(fold(13), {
        w: 7 * s,
        color: C.bloodLight,
        alpha: 0.5,
        taper: 0.2,
        wob: 2,
      });
      pen.line(fold(0), { w: 2.2, taper: 0.05, wob: 1.8 });
    }
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(6,2,5,.72)");
    g.addColorStop(0.3, "rgba(6,2,5,.1)");
    g.addColorStop(0.78, "rgba(255,190,110,.06)");
    g.addColorStop(1, "rgba(255,190,110,.32)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  pen.hatch(poly, {
    angle: 1.25,
    gap: 9,
    w: 1.1,
    alpha: 0.45,
    len: 30,
    d: (_x, y) => (y < h * 0.24 ? 0.8 : 0.16),
  });
  // Mended by whoever had thread at hand
  const px = w * (seed % 2 ? 0.52 : 0.4);
  const py = h * (seed % 2 ? 0.58 : 0.4);
  const k = 25 * s;
  const c = [
    [px - k, py - k * 0.8, 1],
    [px + k * 0.9, py - k, 1],
    [px + k * 1.1, py + k * 0.9, 1],
    [px - k * 0.8, py + k, 1],
  ];
  pen.patch(c, {
    fill: seed % 2 ? "#3d5a50" : C.mustard,
    ink2: seed % 2 ? C.bone : "#6d3a22",
    print: seed % 2 ? "dots" : "plaid",
  });
  pen.stitches(c, { gap: 11 * s, len: 11 * s, w: 1.8, closed: true });
  // Gold braid down the leading edge and along the hem
  for (const [d, color] of [
    [0, "#8c6a2f"],
    [-3.5 * s, GOLD],
  ])
    pen.line(
      [
        [w - 8 * s + d, 0],
        [w - 10 * s + d, h * 0.5],
        [w - 8 * s + d, h],
      ],
      { w: (d ? 2.4 : 9) * s, color, taper: 0 },
    );
  pen.line(
    [
      [0, h - hem * 1.3],
      [w * 0.5, h - hem * 1.1],
      [w, h - hem * 1.3],
    ],
    { w: 5 * s, color: "#8c6a2f", taper: 0 },
  );
  for (let x = 3; x < w; x += 6 * s)
    pen.line(
      [
        [x, h - hem * 1.2],
        [x + (pen.r() - 0.5) * 3, h - 3 * s],
      ],
      { w: 2.2 * s + 0.4, color: x % 4 < 2 ? GOLD : "#a87c30", taper: 0.1 },
    );
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  grain(ctx, 0, 0, w, h, 0.4);
  ctx.restore();
};

/* ------------------------------------------------------------ the hall */

export const HALL_TILE = { w: 264, h: 420 };

/** Old green wallpaper, with a spade where the flower should be. */
export const paintHallTile = (ctx) => {
  const pen = createPen(ctx, 311);
  const { w, h } = HALL_TILE;
  ctx.fillStyle = "#1c2826";
  ctx.fillRect(0, 0, w, h);
  const sway = (y, o) =>
    4 * Math.sin((y / h) * Math.PI * 2 + o) +
    1.8 * Math.sin((y / h) * Math.PI * 6 + o * 2);
  for (let i = 0; i < 4; i++) {
    const x = 8 + i * 66;
    const o = i * 1.7;
    const l = [];
    const r = [];
    for (let y = -20; y <= h + 20; y += 20) {
      l.push([x + sway(y, o), y]);
      r.unshift([x + 48 + sway(y, o + 0.9), y]);
    }
    trace(ctx, [...l, ...r]);
    ctx.fillStyle = "#24332f";
    ctx.fill();
    for (const line of [l, r]) {
      trace(ctx, line, false);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.7;
      ctx.stroke();
    }
    trace(
      ctx,
      l.map(([a, b]) => [a - 6, b]),
      false,
    );
    ctx.strokeStyle = "#35483f";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const motif = (x, y) => {
    const o = { color: "#385046", wob: 0.7 };
    for (const d of [-1, 1]) {
      pen.line(
        [
          [x, y + 46],
          [x + d * 20, y + 34],
          [x + d * 27, y + 8],
          [x + d * 17, y - 4],
          [x + d * 13, y + 8],
        ],
        { w: 2, ...o },
      );
      pen.line(
        [
          [x, y - 30],
          [x + d * 13, y - 42],
          [x + d * 9, y - 58],
          [x + d * 2, y - 52],
        ],
        { w: 1.9, ...o },
      );
      pen.line(
        [
          [x + d * 25, y + 20],
          [x + d * 33, y + 18],
        ],
        { w: 1.7, ...o },
      );
    }
    pen.line(
      [
        [x, y + 24],
        [x + 2, y + 66],
      ],
      { w: 2, ...o },
    );
    ctx.beginPath();
    suitPath(ctx, 1, x, y - 6, 15);
    ctx.fillStyle = "#385046";
    ctx.globalAlpha = 0.8;
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  motif(32, 104);
  motif(98, 314);
  motif(164, 104);
  motif(230, 314);
};

/** Beam under the ceiling with cut teeth, no two alike. */
export const CORNICE_H = 44;
export const paintCornice = (ctx, w) => {
  const pen = createPen(ctx, 23);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#0d0809";
  ctx.fillRect(-20, -20, w + 40, 34);
  ctx.restore();
  let x = 4;
  while (x < w) {
    const tw = 15 + pen.r() * 10;
    const th = 12 + pen.r() * 10;
    pen.shape(
      [
        [x, 14, 1],
        [x + tw, 14, 1],
        [x + tw * 0.56, 15 + th, 1],
      ],
      { fill: C.wood, w: 1.8, again: 0, edge: 0.2, blotch: 0 },
    );
    x += tw + 3;
  }
  pen.shape(
    [
      [-8, -8, 1],
      [w + 8, -8, 1],
      [w + 8, 15, 1],
      [w * 0.5, 17],
      [-8, 14, 1],
    ],
    { fill: C.woodDark, w: 3, blotch: 0 },
  );
  pen.line(
    [
      [0, 5],
      [w, 6],
    ],
    { w: 1.4, color: C.woodLight, taper: 0, step: 30 },
  );
};

/** Skirting board and the first rows of a chessboard floor. */
export const FLOOR_H = 150;
export const paintFloor = (ctx, w, h) => {
  const pen = createPen(ctx, 58);
  const top = 46;
  // Skirting
  pen.shape(
    [
      [-8, 0, 1],
      [w * 0.5, 4],
      [w + 8, 1, 1],
      [w + 8, top + 3, 1],
      [-8, top + 3, 1],
    ],
    { fill: "#291a25", w: 2.8, blotch: 0 },
  );
  for (let x = 14; x < w; x += 34 + pen.r() * 26)
    pen.line(
      [
        [x, 8],
        [x + 2, 28],
        [x - 1, top],
      ],
      { w: 2.2, taper: 0 },
    );
  pen.shape(
    [
      [-8, -4, 1],
      [w + 8, -3, 1],
      [w + 8, 8, 1],
      [-8, 9, 1],
    ],
    { fill: C.wood, w: 2.6, blotch: 0 },
  );
  // Tiles: the vanishing point sits off to one side.
  const vx = w * 0.42;
  const at = (u, v) => {
    const e = v ** 1.3;
    const back = lerp(-20, w + 20, u);
    return [
      vx + (back - vx) * (1 + e * 0.75) + Math.sin(v * 3 + u * 9) * 5,
      lerp(top, h - 12, e) + Math.sin(u * 11 + v * 2) * 3 * v * (1 - v) * 3,
    ];
  };
  const cols = Math.max(8, Math.round(w / 92));
  const rows = 3;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const m = [
        at(i / cols, j / rows),
        at((i + 1) / cols, j / rows),
        at((i + 1) / cols, (j + 1) / rows),
        at(i / cols, (j + 1) / rows),
      ];
      if (m[2][0] < -10 || m[3][0] > w + 10) continue;
      const light = (i + j) % 2 === 0;
      pen.wash(m, light ? "#7d7257" : "#231820", {
        edge: 0.4,
        blotch: light ? 0.16 : 0.08,
      });
      pen.line(
        m.map((p) => [...p, 1]),
        { w: 1.9, closed: true, wob: 0.9, step: 12 },
      );
      if (light && pen.r() < 0.24)
        pen.line(
          [
            m[0],
            [(m[0][0] + m[2][0]) / 2 + 8, (m[0][1] + m[2][1]) / 2, 1],
            m[2],
          ],
          { w: 1.4, wob: 1.2, taper: 0.4 },
        );
    }
  const g = ctx.createLinearGradient(0, top, 0, h);
  g.addColorStop(0, "rgba(9,5,8,.8)");
  g.addColorStop(0.7, "rgba(9,5,8,.25)");
  g.addColorStop(1, "rgba(9,5,8,.35)");
  ctx.fillStyle = g;
  ctx.fillRect(0, top, w, h - top);
  // Sawn edge of the storey
  pen.shape(
    [
      [-8, h - 13, 1],
      [w + 8, h - 13, 1],
      [w + 8, h - 1, 1],
      [-8, h - 1, 1],
    ],
    { fill: C.woodLight, w: 2.8, blotch: 0 },
  );
  pen.line(
    [
      [0, h - 9],
      [w, h - 10],
    ],
    { w: 1.2, color: "#a07a80", alpha: 0.6, taper: 0, step: 30 },
  );
  grain(ctx, 0, 0, w, h, 0.4);
};

/** Bare plaster where the wallpaper was torn off; the words sit on it. */
export const paintTorn = (ctx, w, h, seed = 4.2) => {
  const pen = createPen(ctx, 19);
  const torn = (grow, amp, salt) => {
    const pts = [];
    const side = (x0, y0, x1, y1, nx, ny) => {
      const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 14);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const d =
          grow +
          amp *
            (noise(i * 0.21 + salt) * 1.3 + 0.5 * noise(i * 0.9 + salt * 3));
        pts.push([lerp(x0, x1, t) + nx * d, lerp(y0, y1, t) + ny * d]);
      }
    };
    side(0, 0, w, 5, 0, -1);
    side(w, 5, w - 6, h, 1, 0);
    side(w - 6, h, 4, h - 5, 0, 1);
    side(4, h - 5, 0, 0, -1, 0);
    return pts;
  };
  const under = torn(5, 8, seed);
  const hole = torn(-2, 8, seed + 0.15);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  trace(ctx, under);
  ctx.fillStyle = "#b5a883";
  ctx.fill();
  ctx.restore();
  pen.line(under, { w: 1.5, closed: true, raw: true, wob: 0.6, alpha: 0.8 });
  trace(ctx, hole);
  ctx.fillStyle = C.plaster;
  ctx.fill();
  pen.inside(hole, () => {
    for (let y = 16; y < h; y += 27)
      pen.line(
        [
          [-10, y],
          [w * 0.5, y + 5 * noise(y)],
          [w + 10, y + 3],
        ],
        { w: 2.4, color: "#251d1f", taper: 0, wob: 1.4 },
      );
    const g = ctx.createLinearGradient(0, 0, 0, 60);
    g.addColorStop(0, "rgba(0,0,0,.5)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, w + 40, 80);
  });
  pen.line(hole, { w: 2.4, closed: true, raw: true, wob: 0.8 });
  // Somebody started to sew it shut.
  pen.stitches(
    [
      [w - 3, h * 0.56],
      [w - 6, h * 0.56 + 84],
    ],
    { gap: 15, len: 25, w: 2.2, slant: 0.2, color: "#c2352f" },
  );
};

/* ------------------------------------------------------- the fact sheet */

/** Old paper, sewn down the left side and hung from a tack. */
export const paintSheet = (ctx, w, h) => {
  const pen = createPen(ctx, 91);
  const edge = (x0, y0, x1, y1, nx, ny, amp, salt) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 16);
    return Array.from({ length: n }, (_, i) => {
      const t = i / n;
      const d =
        amp * (noise(i * 0.24 + salt) * 1.2 + 0.5 * noise(i * 1.1 + salt));
      return [lerp(x0, x1, t) + nx * d, lerp(y0, y1, t) + ny * d];
    });
  };
  const poly = [
    ...edge(0, 2, w, 0, 0, -1, 2, 3),
    ...edge(w, 0, w - 3, h - 34, 1, 0, 2, 8),
    // A dog-eared corner
    [w - 5, h - 34],
    [w - 32, h - 2],
    ...edge(w - 32, h - 2, 3, h, 0, 1, 4, 14),
    ...edge(3, h, 0, 2, -1, 0, 2, 21),
  ];
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.65)";
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 10;
  trace(ctx, poly);
  ctx.fillStyle = "#d8caa6";
  ctx.fill();
  ctx.restore();
  pen.wash(poly, "#d8caa6", { edge: 0.12, blotch: 0.07, dark: "#6d4a22" });
  pen.inside(poly, () => {
    // Folded in four, once
    for (const line of [
      [
        [-5, h * 0.5],
        [w * 0.5, h * 0.5 + 3],
        [w + 5, h * 0.5 - 1],
      ],
      [
        [w * 0.52, -5],
        [w * 0.515, h * 0.5],
        [w * 0.52, h + 5],
      ],
    ]) {
      pen.line(line, { w: 5, color: "#7d5f33", alpha: 0.13, taper: 0 });
      pen.line(
        line.map(([x, y]) => [x + 2, y + 2]),
        { w: 1.6, color: "#fff4d6", alpha: 0.5, taper: 0 },
      );
    }
    // A teacup stood here.
    const cx = w * 0.86;
    const cy = h * 0.93;
    for (const [r, a, lw] of [
      [47, 0.2, 5],
      [43, 0.14, 2],
    ])
      pen.line(ellipse(cx, cy, r, r * 0.97, 12), {
        w: lw,
        color: "#6d3f1a",
        alpha: a,
        closed: true,
        wob: 1.5,
      });
    grain(ctx, -10, -10, w + 20, h + 20, 0.3);
  });
  // The turned-up corner shows its back.
  pen.shape(
    [
      [w - 5, h - 34, 1],
      [w - 32, h - 2, 1],
      [w - 27, h - 27, 1],
    ],
    { fill: "#a8976d", w: 2 },
  );
  pen.line(poly, { w: 2.3, closed: true, raw: true, wob: 0.6 });
  pen.stitches(
    [
      [13, 26],
      [15, h * 0.5],
      [13, h - 26],
    ],
    { gap: 22, len: 15, w: 2.1, color: "#b02c2a", slant: 0.5 },
  );
  // Tack
  const tx = w * 0.5;
  ctx.fillStyle = "rgba(20,8,8,.4)";
  ctx.beginPath();
  ctx.ellipse(tx + 5, 17, 11, 7, 0.4, 0, Math.PI * 2);
  ctx.fill();
  pen.shape(ellipse(tx, 9, 11, 10, 8), { fill: "#a5282b", w: 2.6 });
  pen.shape(ellipse(tx - 1, 7, 5.5, 5, 7), {
    fill: C.bloodLight,
    w: 1.6,
    again: 0,
  });
};

/* ------------------------------------------------------- the empty seat */

/** One tip-up seat from the stalls. `part` is "frame" or "seat". */
export const SEAT = { w: 170, h: 200 };
export const paintSeat = (ctx, part) => {
  const pen = createPen(ctx, part === "seat" ? 12 : 37);
  if (part === "seat") {
    // Hinge at (0, 0), opening towards the viewer
    const cushion = pen.shape(
      [
        [-52, -6, 1],
        [0, -12],
        [54, -7, 1],
        [59, 13],
        [50, 25, 1],
        [0, 30],
        [-50, 26, 1],
        [-57, 10],
      ],
      { fill: C.blood, w: 3.2, edge: 0.4 },
    );
    pen.hatch(cushion, {
      angle: 0.2,
      gap: 7,
      alpha: 0.5,
      d: (_x, y) => (y > 10 ? 0.8 : 0.1),
    });
    pen.line(
      [
        [-48, 15],
        [0, 19],
        [50, 14],
      ],
      { w: 1.8, color: GOLD, alpha: 0.8 },
    );
    return;
  }
  // Iron feet
  for (const [x, d] of [
    [-62, -1],
    [60, 1],
  ]) {
    pen.shape(
      [
        [x - 8, -84, 1],
        [x + 8, -84, 1],
        [x + 5 * d, -30],
        [x + 9, -8],
        [x + 16 * d, 2, 1],
        [x - 14, 3, 1],
        [x - 6, -30],
      ],
      { fill: "#2a1e26", w: 3 },
    );
    pen.shape(
      [
        [x - 11, -98, 1],
        [x + 12, -99, 1],
        [x + 11, -84, 1],
        [x - 11, -82, 1],
      ],
      { fill: C.woodLight, w: 2.8 },
    );
  }
  const back = pen.shape(
    [
      [-54, -64, 1],
      [-60, -120],
      [-55, -168],
      [-22, -184],
      [10, -192],
      [44, -178],
      [57, -160],
      [58, -110],
      [53, -63, 1],
    ],
    { fill: C.wood, w: 3.4 },
  );
  const cloth = pen.shape(
    [
      [-43, -72, 1],
      [-48, -118],
      [-43, -158],
      [-16, -171],
      [10, -178],
      [36, -166],
      [46, -152],
      [47, -110],
      [43, -71, 1],
    ],
    { fill: C.blood, w: 2.6, edge: 0.45 },
  );
  pen.hatch(back, { angle: 1.3, gap: 9, alpha: 0.25 });
  pen.hatch(cloth, {
    angle: 1.1,
    gap: 8,
    alpha: 0.5,
    d: (x) => (x > 12 ? 0.7 : 0.08),
  });
  // Deep-buttoned in a lozenge pattern
  for (const [x, y] of [
    [-24, -148],
    [2, -154],
    [27, -146],
    [-12, -127],
    [16, -127],
    [-27, -106],
    [2, -105],
    [29, -105],
    [-13, -84],
    [16, -84],
  ]) {
    for (const [dx, dy] of [
      [-13, 19],
      [13, 19],
    ])
      pen.line(
        [
          [x, y],
          [x + dx, y + dy],
        ],
        { w: 1.7, color: "#3a1016", taper: 0.25, alpha: 0.9 },
      );
    pen.dot(x, y, 2.6, "#3a1016");
  }
  pen.stitches(
    [
      [33, -165],
      [52, -128],
    ],
    { gap: 10, len: 17, w: 2, color: "#cdbf9b" },
  );
};
