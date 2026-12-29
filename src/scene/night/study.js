import { clamp, lerp, noise, TAU } from "../math";
import { suit } from "../shapes";
import { createPen, ellipse, grain, INK, inBands, sample, trace } from "./ink";
import { NIGHT as C, paintLantern } from "./room";
import {
  corners,
  crooked,
  lamplight,
  nail,
  paper,
  pool,
  softShadow,
  woodGrain,
} from "./timber";

/*
  The study: old green wallpaper, his page pinned in the middle of it, and the
  desk where the worlds get written down. Nothing here is drawn over the text.
*/

const SEPIA = "#4a3216";
const COVERS = ["#7d2b2c", "#39554b", "#a8843a", "#4c3350", "#5b2f27"];

/** Striped wallpaper with playing-card suits printed on it, badly. */
function* paintPaper(ctx, pen, w, h) {
  ctx.fillStyle = "#22302c";
  ctx.fillRect(0, 0, w, h);
  const n = Math.max(3, Math.round(w / 82));
  const bw = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * bw;
    const sway = (y) =>
      7 * noise(y * 0.006 + i * 0.8) + 3 * noise(y * 0.021 + i * 3.1);
    const l = [];
    const r = [];
    for (let y = -20; y <= h + 30; y += 34) {
      l.push([x + 10 + sway(y), y]);
      r.unshift([x + bw - 10 + sway(y + 40), y]);
    }
    trace(ctx, [...l, ...r]);
    ctx.fillStyle = "#2c3e38";
    ctx.fill();
    for (const side of [l, r])
      pen.line(side, { w: 1.7, alpha: 0.7, taper: 0, wob: 0.8, step: 24 });
    pen.line(
      l.map(([a, b]) => [a - 6, b]),
      { w: 1, color: "#48625a", alpha: 0.5, taper: 0, wob: 0.6, step: 24 },
    );
    for (let y = 70 + (i % 2) * 92; y < h; y += 184) {
      const cx = x + bw / 2 + sway(y);
      const s = (i + Math.floor(y / 184)) % 4;
      ctx.globalAlpha = 0.5;
      suit(ctx, s, cx, y, 8.5, "#46635a");
      ctx.globalAlpha = 1;
      for (const d of [-1, 1])
        for (const u of [-1, 1])
          pen.line(
            [
              [cx, y + u * 15],
              [cx + d * 13, y + u * 21],
              [cx + d * 17, y + u * 34],
              [cx + d * 7, y + u * 40],
              [cx + d * 8, y + u * 31],
            ],
            { w: 1.7, color: "#46635a", alpha: 0.75, wob: 0.6, taper: 0.3 },
          );
    }
    yield;
  }
  // Damp, creeping in from the edges
  for (let i = 0; i < 5; i++) {
    const x = pen.r() * w;
    const y = i % 2 ? pen.r() * 120 : h - pen.r() * 160;
    const rad = 90 + pen.r() * 170;
    const g = ctx.createRadialGradient(x, y, rad * 0.4, x, y, rad);
    g.addColorStop(0, "rgba(12,8,10,.3)");
    g.addColorStop(0.6, "rgba(12,8,10,.18)");
    g.addColorStop(1, "rgba(12,8,10,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

/** The same paper as a tile, for walls that are taller than a picture. */
export const PAPER_TILE = { w: 328, h: 368 };
export const paintPaperTile = (ctx) => {
  const pen = createPen(ctx, 757);
  const { w, h } = PAPER_TILE;
  ctx.fillStyle = "#1c2825";
  ctx.fillRect(0, 0, w, h);
  const bw = w / 4;
  for (let i = 0; i < 4; i++) {
    const x = i * bw;
    // Whole turns only, so the tile meets itself
    const sway = (y, o) =>
      5 * Math.sin((y / h) * TAU + i * 1.7 + o) +
      2 * Math.sin((y / h) * TAU * 3 + i * 2.9 + o);
    const l = [];
    const r = [];
    for (let y = -23; y <= h + 23; y += 23) {
      l.push([x + 10 + sway(y, 0), y]);
      r.unshift([x + bw - 10 + sway(y, 0.6), y]);
    }
    trace(ctx, [...l, ...r]);
    ctx.fillStyle = "#24332e";
    ctx.fill();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = INK;
    ctx.globalAlpha = 0.7;
    for (const side of [l, r]) {
      trace(ctx, side, false);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let j = 0; j < 2; j++) {
      const y = 46 + j * 184 + (i % 2) * 92;
      const cx = x + bw / 2 + sway(y, 0.3);
      ctx.globalAlpha = 0.45;
      suit(ctx, (i + j * 2) % 4, cx, y, 8.5, "#46635a");
      ctx.globalAlpha = 1;
      for (const d of [-1, 1])
        for (const u of [-1, 1])
          pen.line(
            [
              [cx, y + u * 15],
              [cx + d * 13, y + u * 21],
              [cx + d * 17, y + u * 34],
              [cx + d * 7, y + u * 40],
              [cx + d * 8, y + u * 31],
            ],
            { w: 1.7, color: "#3c564e", alpha: 0.75, wob: 0.6, taper: 0.3 },
          );
    }
  }
  grain(ctx, 0, 0, w, h, 0.4);
};

/* ------------------------------------------------------------ on the desk */

const inkLine = (pen, pts, o = {}) =>
  pen.line(pts, { w: 1.8, color: SEPIA, wob: 0.8, ...o });

const notebook = (pen, x, y, w, h, color, mark, lean = 0) => {
  const { ctx } = pen;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  // Pages first, then the cloth spine facing us
  pen.shape(crooked(pen, 3, -h + 3, w - 5, h - 5, 1), {
    fill: C.boneDim,
    w: 1.8,
    again: 0,
  });
  const spine = pen.shape(
    [
      [0, 0, 1],
      [-5, -h * 0.5],
      [1, -h, 1],
      [w * 0.5, -h - 2],
      [w, -h + 1, 1],
      [w + 4, -h * 0.5],
      [w - 1, 1, 1],
      [w * 0.5, 2],
    ],
    { fill: color, w: 2.8, edge: 0 },
  );
  pool(pen, spine, { a: 0.7, width: h * 0.6 });
  for (const bx of [w * 0.12, w * 0.88]) {
    pen.line(
      [
        [bx, -h + 1],
        [bx - 1, 0],
      ],
      { w: 3, color: "#c9ad68", taper: 0, wob: 0.4 },
    );
  }
  // Sewn by hand, because the glue gave up
  pen.stitches(
    [
      [w * 0.18, -h * 0.24],
      [w * 0.4, -h * 0.22],
    ],
    { gap: 8, len: 7, w: 1.4, holes: false, color: "#c2352f" },
  );
  if (mark >= 0) {
    pen.shape(crooked(pen, w * 0.45, -h * 0.84, w * 0.26, h * 0.66, 1), {
      fill: C.bone,
      w: 1.6,
      again: 0,
    });
    suit(ctx, mark, w * 0.58, -h * 0.5, h * 0.2, mark % 2 ? INK : C.blood);
  }
  ctx.restore();
};

const paintInkwell = (pen, x, y) => {
  // Feather first: it leans back out of the neck
  const quill = [
    [x + 2, y - 26],
    [x + 20, y - 74],
    [x + 54, y - 122],
  ];
  pen.shape(
    [
      [x + 14, y - 64, 1],
      [x + 14, y - 96],
      [x + 38, y - 130],
      [x + 66, y - 140, 1],
      [x + 62, y - 112],
      [x + 40, y - 84],
      [x + 22, y - 62, 1],
    ],
    { fill: C.bone, w: 2.4 },
  );
  pen.line(quill, { w: 3, taper: 0.1 });
  for (let i = 0; i < 6; i++) {
    const t = 0.42 + i * 0.09;
    const qx = lerp(x + 8, x + 56, t);
    const qy = lerp(y - 44, y - 124, t);
    for (const d of [-1, 1])
      pen.line(
        [
          [qx, qy],
          [qx + (d > 0 ? 13 : -5), qy - (d > 0 ? 2 : 14)],
        ],
        { w: 1.2, alpha: 0.6, taper: 0.5 },
      );
  }
  pen.shape(
    [
      [x - 24, y, 1],
      [x + 25, y, 1],
      [x + 22, y - 20],
      [x + 10, y - 26, 1],
      [x + 10, y - 36, 1],
      [x - 9, y - 36, 1],
      [x - 9, y - 26, 1],
      [x - 22, y - 20],
    ],
    { fill: "#2c3f49", w: 2.8 },
  );
  pen.line(
    [
      [x - 17, y - 18],
      [x - 18, y - 6],
    ],
    { w: 2.4, color: "#a9c3c4", alpha: 0.7 },
  );
};

const paintCup = (pen, x, y) => {
  pen.shape(ellipse(x, y - 3, 38, 7, 12), { fill: C.boneDim, w: 2.4 });
  pen.line(ellipse(x + 27, y - 22, 12, 11, 10), { w: 7, closed: true });
  pen.line(ellipse(x + 27, y - 22, 12, 11, 10), {
    w: 3.4,
    closed: true,
    color: C.bone,
  });
  const cup = pen.shape(
    [
      [x - 26, y - 38, 1],
      [x + 26, y - 40, 1],
      [x + 21, y - 14],
      [x + 9, y - 4, 1],
      [x - 10, y - 4, 1],
      [x - 21, y - 14],
    ],
    { fill: C.bone, w: 2.8 },
  );
  pen.inside(cup, () => {
    pen.line(
      [
        [x - 28, y - 18],
        [x, y - 14],
        [x + 28, y - 20],
      ],
      { w: 4, color: C.blood, taper: 0 },
    );
  });
  pen.shape(ellipse(x, y - 39, 26, 5.6, 12), { fill: "#5a3320", w: 2.2 });
};

/** An open notebook lying flat: a coast on one page, notes on the other. */
const paintOpenBook = (pen, x, y, k) => {
  const p = (pts) => pts.map(([a, b, c]) => [x + a * k, y + b * k, c]);
  pen.shape(
    p([
      [-122, 4, 1],
      [-108, -46, 1],
      [0, -40],
      [112, -48, 1],
      [128, 4, 1],
      [0, 12],
    ]),
    { fill: C.bloodDark, w: 3 },
  );
  for (const d of [-1, 1]) {
    const leaf = pen.shape(
      p([
        [0, 5, 1],
        [d * 60, -4],
        [d * 116, 0, 1],
        [d * 101, -50, 1],
        [d * 50, -53],
        [0, -42, 1],
      ]),
      { fill: "#e6dabb", w: 2.2, edge: 0 },
    );
    pool(pen, leaf, { dark: SEPIA, a: 0.4, width: 24 });
  }
  const o = { w: 1.5, color: SEPIA, taper: 0.1, wob: 0.8 };
  for (let i = 0; i < 6; i++)
    pen.line(
      p([
        [18 + i * 1.5, -36 + i * 6.6],
        [50, -43 + i * 6.8],
        [(i % 3 === 2 ? 70 : 92) + i * 2, -41 + i * 6.8],
      ]),
      o,
    );
  pen.line(
    p([
      [-92, -38],
      [-70, -32],
      [-76, -22],
      [-52, -16],
      [-60, -8],
      [-34, -4],
    ]),
    { ...o, w: 2 },
  );
  for (const [mx, my] of [
    [-44, -30],
    [-34, -26],
    [-24, -32],
  ])
    pen.line(
      p([
        [mx - 6, my + 7, 1],
        [mx, my - 5, 1],
        [mx + 7, my + 6, 1],
      ]),
      o,
    );
  pen.stitches(
    p([
      [-1, -38],
      [1, 2],
    ]),
    { gap: 9, len: 8, w: 1.5, color: "#c2352f", holes: false },
  );
};

const paintDesk = (ctx, pen, w, y, h, wide) => {
  // Table top across the whole room, seen a little from above
  const depth = wide ? 58 : 44;
  softShadow(ctx, w / 2, y - 4, w * 0.62, 26, 0.6);
  const top = pen.shape(
    [
      [-14, y + 4, 1],
      [w * 0.5, y - 3],
      [w + 14, y + 5, 1],
      [w + 14, y + depth, 1],
      [w * 0.5, y + depth + 5],
      [-14, y + depth - 3, 1],
    ],
    { fill: "#5d3b43", w: 3.2, edge: 0, step: 26 },
  );
  woodGrain(pen, top, { gap: 7, light: "#a98a78" });
  pool(pen, top, { a: 0.5, width: 30 });
  // Front of the desk: an apron with two shallow drawers
  const f = pen.shape(
    [
      [-14, y + depth - 2, 1],
      [w * 0.5, y + depth + 4],
      [w + 14, y + depth, 1],
      [w + 14, h + 8, 1],
      [-14, h + 8, 1],
    ],
    { fill: "#3d2632", w: 3, edge: 0, step: 26 },
  );
  woodGrain(pen, f, { gap: 9, alpha: 0.4 });
  const dh = h - (y + depth) - 22;
  if (dh > 18) {
    const list = wide ? [0.12, 0.38, 0.64] : [0.06, 0.54];
    for (const t of list) {
      const dw = w * (wide ? 0.22 : 0.4);
      const d = pen.shape(crooked(pen, w * t, y + depth + 13, dw, dh, 3), {
        fill: "#4a2d3a",
        w: 2.6,
        edge: 0,
        step: 16,
      });
      pool(pen, d, { a: 0.6, width: 20 });
      pen.shape(ellipse(w * t + dw / 2, y + depth + 13 + dh / 2, 10, 7, 9), {
        fill: C.mustard,
        w: 2.4,
      });
    }
  }
  pen.line(
    [
      [0, y + depth + 1],
      [w * 0.5, y + depth + 7],
      [w, y + depth + 3],
    ],
    { w: 1.8, color: "#c9a08c", alpha: 0.5, taper: 0, step: 26 },
  );
  return depth;
};

/**
 * `at.photo`, `at.page`: his portrait and his text. `at.desk`: the strip at
 * the bottom that the desk may use.
 */
export function* paintStudy(ctx, w, h, at) {
  const pen = createPen(ctx, 733);
  const wide = w > 1000;
  yield* paintPaper(ctx, pen, w, h);
  yield;
  const desk = at.desk[0];
  const y = desk.y + desk.h * (wide ? 0.6 : 0.6);

  const page = at.page[0];
  const lamp = wide
    ? { x: Math.max(70, desk.x + 40), y: y + 14 }
    : { x: w - 44, y: y + 10 };
  lamplight(
    ctx,
    page.x + page.w * 0.4,
    page.y + page.h * 0.4,
    wide ? 780 : 420,
    0.6,
  );
  yield;
  lamplight(ctx, lamp.x, lamp.y - 90, wide ? 560 : 320, 0.95);
  yield;

  // Where other papers used to hang
  if (wide)
    for (const [px, py, pw, ph] of [
      [desk.x - 74, page.y + 40, 58, 74],
      [w - 150, page.y - 60, 78, 58],
    ]) {
      pen.line(crooked(pen, px, py, pw, ph, 3), {
        w: 1.4,
        closed: true,
        color: "#55706a",
        alpha: 0.6,
      });
      nail(pen, px + pw / 2, py + 4, 2.6);
    }

  corners(ctx, w, h, 0.52);
  yield;
  const depth = paintDesk(ctx, pen, w, y, h, wide);
  yield;

  // On the desk, from the lamp outwards
  const line = y + depth * 0.42;
  const cx = desk.x;
  const cw = desk.w;
  if (wide) {
    let sy = line + 6;
    for (const [dx, bw, bh, c, m, l] of [
      [0, 176, 30, 0, 1, 0],
      [10, 160, 26, 1, -1, 0.012],
      [-4, 170, 32, 2, 0, -0.02],
      [16, 140, 24, 3, 3, 0.01],
    ]) {
      notebook(pen, cx + cw * 0.2 + dx, sy, bw, bh, COVERS[c], m, l);
      sy -= bh;
      yield;
    }
    paintOpenBook(pen, cx + cw * 0.535, line + 16, 1.12);
    yield;
    paintInkwell(pen, cx + cw * 0.7, line + 4);
    paintCup(pen, cx + cw * 0.83, line + 12);
    yield;
    // One leaning on the others at the end of the desk
    notebook(pen, cx + cw * 0.905, line + 8, 132, 28, COVERS[4], 2, 0);
    notebook(pen, cx + cw * 0.92, line - 20, 108, 24, COVERS[1], -1, -0.015);
  } else {
    let sy = line + 4;
    for (const [dx, bw, bh, c, m] of [
      [0, 118, 24, 0, 1],
      [8, 104, 21, 2, 0],
      [-3, 112, 23, 3, -1],
    ]) {
      notebook(pen, 20 + dx, sy, bw, bh, COVERS[c], m, 0);
      sy -= bh;
    }
    paintOpenBook(pen, w * 0.6, line + 13, 0.62);
  }
  paintDeskLamp(ctx, pen, lamp.x, line + 2, wide ? 1.15 : 0.82);
  yield* inBands(ctx, w, h, () => grain(ctx, 0, 0, w, h, 0.42));
}

/** The lantern from upstairs, standing on the desk with its chain down. */
const paintDeskLamp = (ctx, pen, x, y, k) => {
  softShadow(ctx, x, y + 2, 44 * k, 8, 0.7);
  pen.line(
    [
      [x + 12 * k, y - 92 * k],
      [x + 40 * k, y - 60 * k],
      [x + 52 * k, y - 4],
      [x + 70 * k, y + 2],
    ],
    { w: 3.4, taper: 0.05, wob: 1.6 },
  );
  ctx.save();
  ctx.translate(x, y - 176 * k);
  ctx.scale(k, k);
  ctx.beginPath();
  ctx.rect(-60, 68, 130, 120);
  ctx.clip();
  paintLantern(ctx);
  pen.shape(
    [
      [1, 147],
      [-5, 137],
      [2, 118, 1],
      [7, 136],
    ],
    { fill: "#fff3c4", w: 1.4, edge: 0, blotch: 0 },
  );
  ctx.restore();
  lamplight(ctx, x, y - 40 * k, 130 * k, 0.8, "255,214,140");
};

/** The page he wrote about himself, torn from a sewn notebook. */
export const paintPage = (ctx, w, h) => {
  const pen = createPen(ctx, 811);
  // A second sheet peeks out behind it
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(0.014);
  paper(pen, -w / 2 + 6, -h / 2 + 2, w - 4, h + 4, {
    fill: "#c2b48e",
    torn: [1],
  });
  ctx.restore();
  paper(pen, 0, 0, w, h, { fill: "#e9dfc4", torn: [3], shade: 0.2, tear: 2.2 });
  // Old binding holes with the thread still in them
  for (let y = 34; y < h - 24; y += 52) {
    pen.dot(13, y, 2.8, "#3a2a1c");
    if (Math.round(y / 52) % 3 !== 1)
      pen.line(
        [
          [13, y],
          [-4, y + 7],
          [-9, y + 18],
        ],
        { w: 2, color: "#b7322c", taper: 0.2, wob: 1 },
      );
  }
  for (const [x, y] of [
    [w * 0.5, 9],
    [w - 14, h - 14],
  ])
    nail(pen, x, y, 4);
  // Two drops from the pen
  pen.dot(w - 42, h - 34, 5, "#3a2a1c");
  pen.dot(w - 30, h - 44, 2.4, "#3a2a1c");
  pen.dot(w - 52, h - 25, 1.6, "#3a2a1c");
};

/* ------------------------------------------------------ pinned to the wall */

/** A map of nowhere: coast, mountains, and the road sewn on in red. */
export const paintMap = (ctx, w, h) => {
  const pen = createPen(ctx, 901);
  const sheet = paper(pen, 0, 0, w, h, { fill: "#d8c89c", torn: [2], tear: 3 });
  pen.inside(sheet, () => {
    const X = (t) => t * w;
    const Y = (t) => t * h;
    const coast = [
      [0.02, 0.2],
      [0.18, 0.13],
      [0.34, 0.22],
      [0.4, 0.12],
      [0.62, 0.1],
      [0.78, 0.2],
      [0.72, 0.34],
      [0.9, 0.46],
      [0.8, 0.62],
      [0.86, 0.76],
      [0.62, 0.86],
      [0.5, 0.78],
      [0.36, 0.9],
      [0.2, 0.8],
      [0.24, 0.66],
      [0.06, 0.56],
      [0.14, 0.4],
    ].map(([a, b]) => [X(a), Y(b)]);
    const land = pen.shape(coast, {
      fill: "#c9b27a",
      w: 2.4,
      ink: SEPIA,
      edge: 0,
      blotch: 0.12,
    });
    pool(pen, land, { dark: "#6b4a20", a: 0.6, width: 14 });
    // Water lines echo the coast
    for (const k of [1.07, 1.14])
      inkLine(
        pen,
        coast.map(([a, b]) => [
          w / 2 + (a - w / 2) * k,
          h / 2 + (b - h / 2) * k,
        ]),
        { w: 1, closed: true, alpha: 0.5 },
      );
    const peak = (x, y, s) => {
      inkLine(
        pen,
        [
          [x - 13 * s, y + 9 * s, 1],
          [x - 1 * s, y - 13 * s, 1],
          [x + 13 * s, y + 10 * s, 1],
        ],
        { w: 2 },
      );
      for (let i = 0; i < 4; i++)
        inkLine(
          pen,
          [
            [x + (1 + i * 2.6) * s, y + (-8 + i * 4) * s],
            [x + (3 + i * 1.4) * s, y + 9 * s],
          ],
          { w: 1.1, alpha: 0.8 },
        );
    };
    for (const [a, b, s] of [
      [0.42, 0.34, 1],
      [0.52, 0.29, 1.2],
      [0.63, 0.36, 0.9],
      [0.5, 0.42, 0.8],
    ])
      peak(X(a), Y(b), s * clamp(w / 210, 0.7, 1.3));
    for (const [a, b] of [
      [0.3, 0.6],
      [0.36, 0.64],
      [0.27, 0.68],
      [0.66, 0.6],
      [0.71, 0.66],
    ]) {
      inkLine(pen, [
        [X(a), Y(b) + 7],
        [X(a), Y(b)],
      ]);
      inkLine(pen, ellipse(X(a), Y(b) - 4, 4.6, 5.6, 7), {
        closed: true,
        w: 1.5,
      });
    }
    // Compass, without letters
    const cx = X(0.85);
    const cy = Y(0.16);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const r = i % 2 ? 9 : 20;
      inkLine(
        pen,
        [
          [cx, cy],
          [cx + Math.cos(a) * r, cy + Math.sin(a) * r],
        ],
        { w: i % 2 ? 1.2 : 2, taper: 0.4 },
      );
    }
    // The road, one stitch per day
    const road = [
      [X(0.16), Y(0.34)],
      [X(0.32), Y(0.46)],
      [X(0.44), Y(0.56)],
      [X(0.58), Y(0.52)],
      [X(0.7), Y(0.46)],
      [X(0.62), Y(0.72)],
    ];
    const l = sample(road, false, 4);
    for (let i = 0; i < l.length - 3; i += 5)
      pen.line([l[i], l[i + 2]], { w: 2.4, color: "#b7322c", taper: 0 });
    const [ex, ey] = road[road.length - 1];
    for (const d of [-1, 1])
      pen.line(
        [
          [ex - 7 * d, ey - 7],
          [ex + 7 * d, ey + 7],
        ],
        { w: 3, color: "#b7322c", taper: 0.1 },
      );
  });
  // Fold lines
  for (const t of [0.33, 0.67])
    pen.line(
      [
        [w * t, 2],
        [w * t + 2, h - 2],
      ],
      { w: 1.2, color: SEPIA, alpha: 0.4, taper: 0 },
    );
  nail(pen, w * 0.5, 8, 4.4);
};

/** A page from a bestiary, but only the evidence: tracks, a horn, an egg. */
export const paintBestiary = (ctx, w, h) => {
  const pen = createPen(ctx, 947);
  paper(pen, 0, 0, w, h, { fill: "#e2d6b4", torn: [0], tear: 2.6 });
  const k = w / 170;
  const p = (pts) => pts.map(([a, b, c]) => [a * k, b * k, c]);
  // Horn, cut to show the rings
  const horn = pen.shape(
    p([
      [30, 92, 1],
      [34, 62],
      [58, 34],
      [94, 28, 1],
      [72, 48],
      [62, 72],
      [62, 94, 1],
    ]),
    { fill: "#c3ad78", w: 2.4, ink: SEPIA },
  );
  pen.inside(horn, () => {
    for (let i = 0; i < 8; i++)
      inkLine(
        pen,
        p([
          [26 + i * 6, 88 - i * 8],
          [48 + i * 5, 92 - i * 7],
          [66 + i * 4, 84 - i * 5],
        ]),
        { w: 1.5 },
      );
  });
  // The egg, and how it opened
  const egg = pen.shape(ellipse(118 * k, 84 * k, 21 * k, 27 * k, 11), {
    fill: "#8fa38a",
    w: 2.4,
    ink: SEPIA,
  });
  pen.inside(egg, () => {
    for (let i = 0; i < 13; i++)
      pen.dot(
        (100 + pen.r() * 36) * k,
        (60 + pen.r() * 48) * k,
        (1 + pen.r() * 2) * k,
        "#4b5f52",
      );
  });
  inkLine(
    pen,
    p([
      [98, 78, 1],
      [106, 84, 1],
      [112, 74, 1],
      [120, 85, 1],
      [128, 76, 1],
      [139, 82, 1],
    ]),
    { w: 2.6 },
  );
  // Tracks: three toes, then four, then none
  const track = (x, y, a, toes) => {
    for (let i = 0; i < toes; i++) {
      const t = a + (i - (toes - 1) / 2) * 0.52;
      pen.line(
        [
          [x * k, y * k],
          [(x + Math.cos(t) * 13) * k, (y + Math.sin(t) * 13) * k],
        ],
        { w: 4 * k, color: SEPIA, taper: 0.4, wob: 0.4 },
      );
    }
    pen.dot(x * k, y * k, 4 * k, SEPIA);
  };
  track(38, 152, -0.5, 3);
  track(66, 146, -0.3, 3);
  track(94, 152, -0.2, 4);
  track(124, 146, -0.1, 4);
  // Notes in a hand nobody else can read
  for (let i = 0; i < 4; i++) {
    const y = 176 + i * 11;
    if (y * k > h - 12) break;
    const n = i === 3 ? 72 : 118;
    const pts = [];
    for (let x = 0; x <= n; x += 5)
      pts.push([26 + x, y + (x % 10 ? 2.4 : -2.2) * (0.5 + pen.r())]);
    inkLine(pen, p(pts), { w: 1.4, alpha: 0.85, taper: 0 });
  }
  inkLine(
    pen,
    p([
      [80, 24],
      [104, 16],
      [128, 18],
    ]),
    { w: 1.3 },
  );
  nail(pen, w * 0.46, 8, 4.4);
};

/** Family tree of three factions that don't talk to each other. */
export const paintFactions = (ctx, w, h) => {
  const pen = createPen(ctx, 977);
  paper(pen, 0, 0, w, h, { fill: "#d9cba6", torn: [1], tear: 2.6 });
  const k = w / 150;
  const at = [
    [74, 30, 0],
    [34, 74, 1],
    [112, 78, 2],
    [66, 112, 3],
  ];
  const link = (a, b, c) =>
    pen.line(
      [
        [a[0] * k, a[1] * k],
        [((a[0] + b[0]) / 2 + 8) * k, ((a[1] + b[1]) / 2 + 4) * k],
        [b[0] * k, b[1] * k],
      ],
      { w: 2, color: c, taper: 0, wob: 1 },
    );
  link(at[0], at[1], SEPIA);
  link(at[0], at[2], SEPIA);
  link(at[1], at[3], "#b7322c");
  link(at[2], at[3], SEPIA);
  for (const [x, y, s] of at) {
    pen.shape(
      [
        [(x - 16) * k, (y - 17) * k, 1],
        [(x + 16) * k, (y - 18) * k, 1],
        [(x + 15) * k, (y + 5) * k],
        [x * k, (y + 20) * k, 1],
        [(x - 15) * k, (y + 5) * k],
      ],
      { fill: s % 2 ? "#e9dfc4" : "#c9b27a", w: 2.3, ink: SEPIA },
    );
    suit(pen.ctx, s, x * k, y * k, 9 * k, s % 2 ? "#33241c" : "#93292b");
  }
  nail(pen, w * 0.5, 7, 4);
};

/** Spilled ink behind large words, so they read over any picture. */
export const paintDarkness = (ctx, w, h, seed) => {
  const pen = createPen(ctx, 1030 + seed * 13);
  const pts = [];
  const n = 72;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    // A soft-cornered box, pushed about by noise
    const c = Math.cos(a);
    const s = Math.sin(a);
    const q = 1 / Math.max(Math.abs(c) ** 5 + Math.abs(s) ** 5, 0.001) ** 0.2;
    const f =
      q *
      (1.04 +
        0.07 * noise(i * 0.42 + seed * 9) +
        0.035 * noise(i * 1.3 + seed));
    pts.push([w / 2 + c * f * (w / 2 + 20), h / 2 + s * f * (h / 2 + 16)]);
  }
  const poly = sample(pts, true, 9);
  ctx.save();
  ctx.shadowColor = "rgba(9,5,8,.9)";
  ctx.shadowBlur = 12;
  trace(ctx, poly);
  ctx.fillStyle = "rgba(14,9,12,.88)";
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 9; i++)
    pen.dot(
      pen.r() * w,
      pen.r() < 0.5 ? -22 - pen.r() * 18 : h + 22 + pen.r() * 18,
      1.4 + pen.r() ** 2 * 5,
      "#0e090c",
    );
};
