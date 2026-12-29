import { clamp, lerp, noise, TAU } from "../math";
import { createPen, ellipse, grain, inBands, sample } from "./ink";
import { NIGHT as C, paintLantern } from "./room";
import {
  cog,
  corners,
  crooked,
  lamplight,
  nail,
  paper,
  plank,
  pool,
  softShadow,
  woodGrain,
} from "./timber";

/*
  The workshop. The furniture is painted around the text it carries: every
  painter gets the measured boxes of the real page.
*/

const BRASS = "#a8843a";
const STEEL = "#8f9691";
const GREEN = "#39554b";

/* ----------------------------------------------------- the room behind it */

function* paintWall(ctx, pen, w, floor) {
  ctx.fillStyle = "#1d151a";
  ctx.fillRect(0, 0, w, floor);
  // Upright boards, none of them the same width
  let x = -20;
  while (x < w) {
    const bw = 74 + pen.r() * 66;
    const lean = (pen.r() - 0.5) * 8;
    const poly = sample(
      [
        [x + 1, -8, 1],
        [x + bw - 1, -8, 1],
        [x + bw - 1 + lean, floor + 6, 1],
        [x + 1 + lean, floor + 6, 1],
      ],
      true,
      60,
    );
    pen.wash(poly, pen.r() < 0.4 ? "#2a1e25" : "#251a21", {
      edge: 0.22,
      blotch: 0.05,
    });
    pen.line(
      [
        [x, -8],
        [x + lean * 0.5 + noise(x) * 3, floor * 0.5],
        [x + lean, floor + 6],
      ],
      { w: 2.6, taper: 0, wob: 1.4, step: 26 },
    );
    for (let i = 0; i < 3; i++) {
      const gx = x + bw * (0.2 + pen.r() * 0.6);
      const gy = pen.r() * floor;
      pen.line(
        [
          [gx, gy],
          [gx + 3 * noise(gy), gy + 80],
          [gx + lean * 0.2, gy + 150 + pen.r() * 120],
        ],
        { w: 1.3, color: "#3b2b34", taper: 0.4, wob: 2.2, step: 18 },
      );
    }
    x += bw;
    yield;
  }
}

function* paintFloorBoards(ctx, pen, w, y, h) {
  ctx.fillStyle = "#1a1115";
  ctx.fillRect(0, y, w, h - y);
  const rows = [0, 0.26, 0.6, 1.05];
  for (let i = 0; i < rows.length - 1; i++) {
    const y0 = y + (h - y) * rows[i];
    const y1 = y + (h - y) * rows[i + 1];
    let x = -60 - pen.r() * 160;
    while (x < w) {
      const bw = (160 + pen.r() * 220) * (0.7 + i * 0.3);
      const poly = pen.shape(
        [
          [x, y0, 1],
          [x + bw, y0, 1],
          [x + bw + 9, y1, 1],
          [x + 7, y1, 1],
        ],
        {
          fill: pen.r() < 0.5 ? "#3a2530" : "#33202a",
          w: 2.2,
          again: 0,
          step: 24,
          blotch: 0.08,
        },
      );
      woodGrain(pen, poly, { gap: 9, alpha: 0.4 });
      x += bw;
      yield;
    }
  }
  const g = ctx.createLinearGradient(0, y - 4, 0, y + 46);
  g.addColorStop(0, "rgba(6,3,5,.8)");
  g.addColorStop(1, "rgba(6,3,5,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y - 4, w, 60);
  plank(pen, -12, y - 26, w + 24, 26, { fill: C.woodDark, j: 2 });
  // Shavings that nobody swept
  for (let i = 0; i < w / 130; i++) {
    const cx = pen.r() * w;
    const cy = y + 20 + pen.r() * (h - y - 30);
    const s = (pen.r() < 0.5 ? 1 : -1) * (0.8 + pen.r() * 0.7);
    const curl = [];
    for (let a = 0; a < 9; a += 0.6)
      curl.push([
        cx + (Math.cos(a) * (9 - a * 0.7) + a * 2) * s,
        cy + Math.sin(a) * (5 - a * 0.36),
      ]);
    pen.line(curl, { w: 4.4, wob: 0.3, taper: 0.1, step: 3 });
    pen.line(curl, {
      w: 2.4,
      color: pen.r() < 0.5 ? "#a08a62" : "#7d6750",
      wob: 0.3,
      taper: 0.1,
      step: 3,
    });
  }
}

/** A board with holes in it, hung from two chains, in a crooked frame. */
function* paintPegboard(ctx, pen, b) {
  const pad = 24;
  const x = b.x - pad;
  const y = b.y - pad + 6;
  const w = b.w + pad * 2;
  const h = b.h + pad * 2 - 8;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.75)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#1b2723";
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  const board = pen.shape(
    [
      [x, y + 5, 1],
      [x + w * 0.5, y + 1],
      [x + w, y - 3, 1],
      [x + w + 4, y + h * 0.5],
      [x + w - 2, y + h + 3, 1],
      [x + w * 0.5, y + h],
      [x + 5, y + h - 3, 1],
      [x - 3, y + h * 0.5],
    ],
    { fill: "#35504a", w: 3, edge: 0, blotch: 0.16, step: 16 },
  );
  yield;
  pool(pen, board, { a: 0.9, width: 90 });
  yield;
  pen.inside(board, () => {
    ctx.fillStyle = "#141d1a";
    for (let v = y + 18; v < y + h - 8; v += 19)
      for (let u = x + 18; u < x + w - 8; u += 19) {
        ctx.beginPath();
        ctx.arc(
          u + noise(u + v) * 0.8,
          v + noise(v * 3 + u) * 0.8,
          1.9,
          0,
          TAU,
        );
        ctx.fill();
      }
  });
  yield;
  // The frame, four sticks that disagree about corners
  const o = { fill: C.wood, j: 3 };
  plank(pen, x - 12, y - 12, 17, h + 26, { ...o, along: 1 });
  plank(pen, x + w - 5, y - 16, 17, h + 30, { ...o, along: 1 });
  plank(pen, x - 20, y - 14, w + 38, 17, o);
  plank(pen, x - 16, y + h - 6, w + 34, 18, o);
  for (const [nx, ny] of [
    [x - 4, y - 5],
    [x + w + 4, y - 7],
    [x - 3, y + h + 3],
    [x + w + 3, y + h + 4],
  ])
    nail(pen, nx, ny);
  pen.stitches(
    [
      [x + w + 4, y + h * 0.34],
      [x + w + 4, y + h * 0.34 + 74],
    ],
    { gap: 12, len: 20, w: 2, color: "#c2352f" },
  );
}

/**
 * The free corner of the board: somebody painted round the tools, so that
 * everyone knows what is missing. The hammer is back; the spanner isn't.
 */
const paintSpares = (pen, cell) => {
  const { ctx } = pen;
  const k = Math.min(1.5, cell.w / 128, cell.h / 150);
  const x = cell.x + (cell.w - 118 * k) / 2;
  const y = cell.y + (cell.h - 104 * k) / 2;
  const at = (pts) => pts.map(([a, b, c]) => [x + a * k, y + b * k, c]);
  const chalk = { w: 2.2, color: "#8fa892", alpha: 0.75, wob: 1, closed: true };
  const head = [
    [0, 0, 1],
    [44, -5, 1],
    [56, 6],
    [44, 14, 1],
    [2, 19, 1],
  ];
  pen.line(
    at([
      ...head.slice(0, 4),
      [30, 16, 1],
      [27, 104, 1],
      [15, 103, 1],
      [15, 18, 1],
      head[4],
    ]),
    chalk,
  );
  pen.line(
    at([
      [84, 8],
      [94, -4, 1],
      [96, 9, 1],
      [106, 8, 1],
      [108, -5, 1],
      [118, 10],
      [108, 28],
      [106, 88],
      [114, 104, 1],
      [90, 105, 1],
      [96, 88],
      [94, 28],
    ]),
    chalk,
  );
  ctx.save();
  ctx.translate(x + 22 * k, y + 6 * k);
  ctx.rotate(0.075);
  ctx.translate(-x - 22 * k, -y - 6 * k);
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 6;
  const handle = pen.shape(
    at([
      [16, 12, 1],
      [28, 12, 1],
      [26, 60],
      [29, 101, 1],
      [15, 102, 1],
      [18, 60],
    ]),
    { fill: "#7d5c3c", w: 2.8 },
  );
  woodGrain(pen, handle, { along: 1, gap: 5 });
  const iron = pen.shape(at(head), { fill: "#6d7871", w: 3 });
  ctx.restore();
  pen.hatch(iron, {
    gap: 5,
    len: 12,
    alpha: 0.5,
    d: (_, v) => (v > y + 6 * k ? 0.9 : 0.1),
  });
  pen.line(
    at([
      [5, 3],
      [40, -1],
    ]),
    { w: 1.8, color: "#cfd6c8", alpha: 0.7, taper: 0.2 },
  );
  // Red thread keeps the head on
  for (const v of [21, 25, 29])
    pen.line(
      at([
        [15, v],
        [30, v - 2],
      ]),
      { w: 2.4, color: "#c2352f", taper: 0.1 },
    );
  nail(pen, x + 22 * k, y - 7 * k);
};

const paintChest = (ctx, pen, b, first, last) => {
  const x = b.x - 16;
  const w = b.w + 32;
  const y = first.y - 18;
  const h = last.y + last.h + 20 - y;
  softShadow(ctx, x + w / 2, y + h + 34, w * 0.62, 18, 0.8);
  // Legs
  for (const [lx, d] of [
    [x + 20, -1],
    [x + w - 20, 1],
  ])
    pen.shape(
      [
        [lx - 14, y + h - 4, 1],
        [lx + 14, y + h - 4, 1],
        [lx + 6 + d * 5, y + h + 18],
        [lx + d * 16, y + h + 38, 1],
        [lx + d * 5 - 5, y + h + 36, 1],
        [lx - 8, y + h + 16],
      ],
      { fill: C.woodDark, w: 2.8 },
    );
  const body = pen.shape(
    [
      [x - 2, y + 2, 1],
      [x + w * 0.5, y - 2],
      [x + w + 5, y - 3, 1],
      [x + w - 1, y + h * 0.5],
      [x + w + 6, y + h + 2, 1],
      [x + w * 0.5, y + h + 5],
      [x - 6, y + h - 1, 1],
      [x + 1, y + h * 0.5],
    ],
    { fill: C.wood, w: 3.6, edge: 0, step: 14 },
  );
  pool(pen, body, { a: 0.7, width: 40 });
  woodGrain(pen, body, { along: 1, gap: 12 });
  // Dark behind the drawers
  pen.shape(crooked(pen, b.x - 5, first.y - 6, b.w + 10, h - 26, 2), {
    fill: "#140d11",
    w: 2.2,
    blotch: 0,
    edge: 0,
    step: 16,
  });
  plank(pen, x - 16, y - 16, w + 34, 20, { fill: C.woodLight, j: 3 });
  plank(pen, x - 9, y + h - 6, w + 20, 15, { fill: C.woodLight, j: 2 });
};

/** The line the photographs dry on, from peg to peg. */
const paintLine = (pen, pegs, w) => {
  if (!pegs?.length) return;
  const pts = [[-10, pegs[0].y - 34]];
  pegs.forEach((p, i) => {
    const q = pegs[i - 1];
    if (q) pts.push([(p.x + q.x + p.w) / 2, Math.max(p.y, q.y) + 9]);
    pts.push([p.x + p.w / 2, p.y + 3]);
  });
  pts.push([w + 10, pegs[pegs.length - 1].y - 40]);
  pen.line(
    pts.map(([x, y]) => [x + 2, y + 6]),
    { w: 3, color: "#060304", alpha: 0.5, taper: 0, wob: 0.6 },
  );
  pen.line(pts, { w: 3.6, taper: 0, wob: 0.6 });
  pen.line(pts, { w: 2, color: C.boneDim, taper: 0, wob: 0.6 });
};

const paintVice = (pen, x, y) => {
  // Bolted to the end of the bench, holding a stick that will never dry
  pen.shape(
    [
      [x - 6, y - 78, 1],
      [x + 2, y - 78, 1],
      [x + 6, y - 20, 1],
      [x - 4, y - 20, 1],
    ],
    { fill: "#8f7f5c", w: 2.2 },
  );
  const jaw = pen.shape(
    [
      [x - 32, y - 40, 1],
      [x - 6, y - 42, 1],
      [x - 5, y - 24, 1],
      [x - 20, y - 20],
      [x - 22, y + 2, 1],
      [x - 38, y + 2, 1],
      [x - 36, y - 20],
    ],
    { fill: "#5f6b64", w: 2.8 },
  );
  pen.hatch(jaw, { gap: 5, len: 11, alpha: 0.5 });
  pen.shape(
    [
      [x + 5, y - 42, 1],
      [x + 26, y - 40, 1],
      [x + 25, y - 22],
      [x + 14, y - 16, 1],
      [x + 6, y - 22, 1],
    ],
    { fill: "#5f6b64", w: 2.8 },
  );
  pen.line(
    [
      [x + 24, y - 30],
      [x + 52, y - 29],
    ],
    { w: 7, taper: 0 },
  );
  pen.line(
    [
      [x + 24, y - 30],
      [x + 50, y - 29],
    ],
    { w: 3.6, taper: 0, color: STEEL },
  );
  pen.line(
    [
      [x + 50, y - 50],
      [x + 53, y - 8],
    ],
    { w: 4.4, taper: 0 },
  );
  pen.dot(x + 50, y - 51, 4.6, C.mustard);
  pen.dot(x + 53, y - 7, 4.6, C.mustard);
};

const paintOilLamp = (ctx, pen, x, y, k = 1) => {
  const p = (pts) => pts.map(([a, b, c]) => [x + a * k, y + b * k, c]);
  lamplight(ctx, x, y - 62 * k, 300 * k, 0.95);
  pen.shape(
    p([
      [-24, 0, 1],
      [24, 0, 1],
      [15, -12],
      [22, -24],
      [0, -34],
      [-22, -24],
      [-15, -12],
    ]),
    { fill: BRASS, w: 2.8 },
  );
  const glass = p([
    [-10, -36, 1],
    [10, -36, 1],
    [20, -58],
    [9, -84],
    [8, -104, 1],
    [-8, -104, 1],
    [-9, -84],
    [-19, -58],
  ]);
  pen.shape(glass, { fill: "#d08a3a", w: 2.6, edge: 0.2, blotch: 0 });
  pen.shape(
    p([
      [0, -42],
      [-7, -56],
      [1, -78, 1],
      [8, -56],
    ]),
    { fill: "#fff0b8", w: 1.4, edge: 0, blotch: 0 },
  );
  pen.line(
    p([
      [-14, -52],
      [-13, -66],
      [-7, -80],
    ]),
    { w: 2, color: "#fff3cf", alpha: 0.8 },
  );
  lamplight(ctx, x, y - 62 * k, 110 * k, 0.8, "255,214,140");
};

const paintBench = (ctx, pen, b, w, floor) => {
  // `b` is the row the jars stand on; its bottom edge is the table top.
  const y = b.y + b.h;
  const x0 = Math.max(6, b.x - 46);
  const x1 = Math.min(w - 6, b.x + b.w + 46);
  const tilt = (x) => lerp(5, -6, clamp((x - x0) / (x1 - x0)));
  const legs = [x0 + 44, lerp(x0, x1, 0.36), lerp(x0, x1, 0.66), x1 - 46];
  softShadow(ctx, (x0 + x1) / 2, floor + 16, (x1 - x0) * 0.56, 24, 0.85);
  legs.forEach((lx, i) => {
    const out = [-20, 5, -7, 22][i];
    const thin = i === 1 || i === 2;
    pen.shape(
      [
        [lx - (thin ? 9 : 15), y + 16, 1],
        [lx + (thin ? 9 : 15), y + 14, 1],
        [lx + 8 + out * 0.3, lerp(y, floor, 0.5)],
        [lx + 10 + out, floor + (thin ? 2 : 18), 1],
        [lx - 8 + out, floor + (thin ? 3 : 19), 1],
        [lx - 10 + out * 0.4, lerp(y, floor, 0.55)],
      ],
      { fill: thin ? C.woodDark : C.wood, w: 3, edge: 0.4 },
    );
  });
  // Shelf underneath, with what the workshop keeps meaning to throw away
  const sy = lerp(y + 60, floor, 0.62);
  if (floor - y > 128) {
    plank(pen, x0 + 34, sy, x1 - x0 - 74, 13, { fill: C.wood, j: 3 });
    let bx = x0 + 66;
    let i = 0;
    while (bx < x1 - 190) {
      const bw = 62 + pen.r() * 52;
      const bh = 26 + pen.r() * 16;
      if (i % 3 === 1) {
        // Rolled plans
        for (const [dx, dy, r] of [
          [0, 0, 11],
          [23, 1, 10],
          [12, -18, 10],
        ]) {
          pen.shape(ellipse(bx + 14 + dx, sy - 10 + dy, r, r, 9), {
            fill: C.boneDim,
            w: 2,
          });
          pen.line(ellipse(bx + 14 + dx, sy - 10 + dy, r * 0.5, r * 0.5, 7), {
            w: 1.3,
            closed: true,
          });
        }
        bx += 82;
      } else {
        const c = [C.bloodDark, GREEN, "#4c3350", "#5b3f27"][i % 4];
        const box = pen.shape(crooked(pen, bx, sy - bh, bw, bh, 2), {
          fill: c,
          w: 2.6,
        });
        pen.hatch(box, { gap: 6, len: 16, alpha: 0.5, angle: 0.4 });
        pen.shape(crooked(pen, bx - 3, sy - bh - 7, bw + 6, 10, 1.4), {
          fill: c,
          w: 2.2,
        });
        pen.shape(
          crooked(pen, bx + bw * 0.3, sy - bh * 0.66, bw * 0.36, 11, 1),
          { fill: C.boneDim, w: 1.4, again: 0 },
        );
        bx += bw + 14;
      }
      // Gaps where something was borrowed and never came back
      if (pen.r() < 0.45) bx += 70 + pen.r() * 150;
      i++;
    }
  }
  // Table top: one thick slab, dropped at the left
  const top = pen.shape(
    [
      [x0 - 8, y + tilt(x0), 1],
      [(x0 + x1) / 2, y + 2],
      [x1 + 8, y + tilt(x1), 1],
      [x1 + 5, y + tilt(x1) + 25, 1],
      [(x0 + x1) / 2, y + 26],
      [x0 - 4, y + tilt(x0) + 24, 1],
    ],
    { fill: C.woodLight, w: 3.4, step: 18 },
  );
  woodGrain(pen, top, { gap: 6, light: "#a98a78" });
  pen.line(
    [
      [x0, y + tilt(x0) + 3],
      [(x0 + x1) / 2, y + 5],
      [x1, y + tilt(x1) + 3],
    ],
    { w: 1.8, color: "#c9a08c", alpha: 0.6, taper: 0.05, step: 24 },
  );
  // Saw cuts and a burn along the front
  for (let i = 0; i < 9; i++) {
    const cx = lerp(x0 + 20, x1 - 20, pen.r());
    pen.line(
      [
        [cx, y + 2],
        [cx + 3, y + 12 + pen.r() * 8],
      ],
      { w: 2.6, taper: 0.4 },
    );
  }
  return { x0, x1, y, tilt };
};

export function* paintWorkshop(ctx, w, h, at) {
  const pen = createPen(ctx, 611);
  const wide = Boolean(at.chest && at.board && at.bench && w > 1090);
  const floor = h - (wide ? 86 : 56);
  yield* paintWall(ctx, pen, w, floor);
  yield* paintFloorBoards(ctx, pen, w, floor, h);
  yield;

  // The lamp hangs in the gap over the pegboard
  const lamp = wide
    ? { x: at.board[0].x + at.board[0].w - 78, y: at.board[0].y - 58, k: 0.86 }
    : { x: w - 46, y: at.sign[0].y + 26, k: 0.7 };
  lamplight(ctx, lamp.x, lamp.y, wide ? 760 : 360, 0.95);
  yield;

  for (const b of at.board) {
    yield* paintPegboard(ctx, pen, b);
    yield;
    if (at.ghost) paintSpares(pen, at.ghost[0]);
    yield;
  }
  if (at.drawer?.length)
    paintChest(
      ctx,
      pen,
      at.chest[0],
      at.drawer[0],
      at.drawer[at.drawer.length - 1],
    );
  yield;
  if (wide) paintLine(pen, at.peg, w);
  if (at.bench) {
    const t = paintBench(ctx, pen, at.bench[0], w, floor);
    yield;
    if (wide) {
      paintVice(pen, t.x0 + 44, t.y + t.tilt(t.x0) + 2);
      paintOilLamp(ctx, pen, t.x1 - 34, t.y + t.tilt(t.x1) + 3, 0.94);
    }
  }
  yield;
  yield* inBands(ctx, w, h, () => corners(ctx, w, h, 0.5));
  paintLamp(ctx, pen, lamp);
  yield;
  yield* inBands(ctx, w, h, () => grain(ctx, 0, 0, w, h, 0.4));
}

const paintLamp = (ctx, pen, { x, y, k }) => {
  const top = y - 142 * k;
  pen.line(
    [
      [x + 3, -6],
      [x + 1, top * 0.5],
      [x, top + 4],
    ],
    { w: 3.6, taper: 0, wob: 0.8, step: 16 },
  );
  pen.line(
    [
      [x + 3, -6],
      [x + 1, top * 0.5],
      [x, top + 4],
    ],
    { w: 1.6, color: C.boneDim, taper: 0, wob: 0.8, step: 16 },
  );
  ctx.save();
  ctx.translate(x, top);
  ctx.scale(k, k);
  paintLantern(ctx);
  // The flame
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
  lamplight(ctx, x, y, 120 * k, 0.7, "255,214,140");
};

/* ----------------------------------------------------------- small pieces */

/** The name of an area, painted on a board. */
export const paintSign = (ctx, w, h, seed) => {
  const pen = createPen(ctx, 90 + seed * 17);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(2, 3, w - 4, h - 6);
  ctx.restore();
  const lean = seed % 2 ? 5 : -5;
  const poly = pen.shape(
    [
      [-4, lean * 0.5, 1],
      [w * 0.5, -3],
      [w + 3, -lean * 0.6, 1],
      [w - 7, h * 0.34, 1],
      [w + 5, h * 0.6, 1],
      [w - 1, h + lean * 0.4, 1],
      [w * 0.5, h + 3],
      [2, h - lean * 0.3, 1],
      [-6, h * 0.5],
    ],
    { fill: "#452b38", w: 3.2, edge: 0, step: 10 },
  );
  pool(pen, poly, { a: 0.8, width: 26 });
  woodGrain(pen, poly, { gap: 8, alpha: 0.32 });
  nail(pen, 11, 12);
  nail(pen, w - 15, 11);
};

/** A paper label on a string, with a hole in the top. */
export const paintTag = (ctx, w, h, seed) => {
  const pen = createPen(ctx, 210 + seed * 23);
  const tint = [C.bone, "#dfd3b0", "#e6d9c2"][seed % 3];
  paper(pen, 0, 0, w, h, { fill: tint, torn: seed % 2 ? [2] : [] });
  if (seed % 3 === 1) {
    // A tea ring in the corner
    pen.line(ellipse(w - 22, h - 14, 21, 20, 10), {
      w: 2.4,
      color: "#b09a68",
      alpha: 0.35,
      closed: true,
    });
  }
};

/** The face of one drawer. */
export const paintDrawer = (ctx, w, h, seed) => {
  const pen = createPen(ctx, 330 + seed * 29);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.7)";
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(2, 2, w - 4, h - 4);
  ctx.restore();
  const face = pen.shape(crooked(pen, 0, 0, w, h, 3), {
    fill: ["#4d2f42", "#553545", "#482d3c", "#56313c"][seed % 4],
    w: 3,
    edge: 0,
    step: 12,
  });
  pool(pen, face, { a: 0.8, width: 34 });
  woodGrain(pen, face, { gap: 9, alpha: 0.36 });
  pen.line(crooked(pen, 7, 7, w - 14, h - 14, 1.6), {
    w: 1.6,
    closed: true,
    color: "#1c1016",
    step: 14,
  });
  pen.line(
    [
      [9, 8],
      [w - 10, 7],
    ],
    { w: 1.3, color: "#a07a80", alpha: 0.55, taper: 0.05, step: 24 },
  );
  // Handle: each one was replaced with whatever was at hand
  const kx = w - 38;
  const ky = h * 0.5 + 4;
  pen.dot(kx + 2, ky + 4, 17, "rgba(8,3,6,.55)");
  if (seed % 4 === 0) {
    pen.shape(ellipse(kx, ky, 15, 15, 10), { fill: C.mustard, w: 2.8 });
    pen.line(ellipse(kx, ky, 9, 9, 9), { w: 1.4, closed: true, alpha: 0.7 });
    pen.dot(kx - 5, ky - 6, 2.4, "#f3e0a4");
  } else if (seed % 4 === 1) {
    // A cloth button
    pen.shape(ellipse(kx, ky, 16, 15, 10), { fill: C.bone, w: 2.8 });
    pen.line(ellipse(kx, ky, 11, 10, 9), { w: 1.3, closed: true, alpha: 0.6 });
    for (const [a, b] of [
      [-4, -4],
      [4, 4],
      [4, -4],
      [-4, 4],
    ])
      pen.dot(kx + a, ky + b, 2);
    pen.line(
      [
        [kx - 4, ky - 4],
        [kx + 4, ky + 4],
      ],
      { w: 2.2, color: "#c2352f", taper: 0 },
    );
    pen.line(
      [
        [kx + 4, ky - 4],
        [kx - 4, ky + 4],
      ],
      { w: 2.2, color: "#c2352f", taper: 0 },
    );
  } else if (seed % 4 === 2) {
    // A ring through a loop
    pen.line(ellipse(kx, ky + 6, 13, 14, 11), { w: 6.4, closed: true });
    pen.line(ellipse(kx, ky + 6, 13, 14, 11), {
      w: 3.2,
      closed: true,
      color: STEEL,
    });
    pen.shape(ellipse(kx, ky - 9, 7, 5, 8), { fill: BRASS, w: 2.2 });
  } else {
    // The top of a chess pawn
    pen.shape(ellipse(kx, ky + 7, 14, 7, 10), { fill: "#241820", w: 2.6 });
    pen.shape(ellipse(kx, ky - 5, 12, 12, 10), { fill: "#33212c", w: 2.8 });
    pen.dot(kx - 4, ky - 9, 2.6, "#a98a93");
  }
  if (seed % 4 === 2)
    pen.stitches(
      [
        [2, h * 0.3],
        [2, h * 0.76],
      ],
      { gap: 11, len: 15, w: 1.8, color: "#c2352f" },
    );
};

const JAR_NECK = 24;
/** A jar as wide as its text, with something loose inside. */
export const paintJar = (ctx, w, h, seed) => {
  const pen = createPen(ctx, 450 + seed * 37);
  softShadow(ctx, w / 2, h - 2, w * 0.54, 9, 0.75);
  const body = [
    [w * 0.05, h - 3, 1],
    [w * 0.5, h + 1],
    [w * 0.95, h - 3, 1],
    [w * 1.0, h * 0.62],
    [w * 0.99, h * 0.32],
    [w * 0.86, JAR_NECK + 12],
    [w * 0.84, JAR_NECK - 4, 1],
    [w * 0.16, JAR_NECK - 4, 1],
    [w * 0.14, JAR_NECK + 12],
    [w * 0.01, h * 0.32],
    [0, h * 0.62],
  ];
  const glass = pen.shape(body, {
    fill: ["#58755f", "#5f7058", "#4b6c65"][seed % 3],
    w: 3,
    edge: 0,
    step: 10,
  });
  pool(pen, glass, { a: 0.9, width: 46 });
  pen.inside(glass, () => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "rgba(8,14,12,.5)");
    g.addColorStop(0.2, "rgba(8,14,12,.1)");
    g.addColorStop(0.75, "rgba(8,14,12,.16)");
    g.addColorStop(1, "rgba(8,14,12,.62)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  // Shine
  pen.line(
    [
      [w * 0.055, h * 0.34],
      [w * 0.035, h * 0.6],
      [w * 0.07, h * 0.86],
    ],
    { w: 5, color: "#d8e2c2", alpha: 0.5, taper: 0.35 },
  );
  // Lid
  const lid = pen.shape(
    [
      [w * 0.12, JAR_NECK, 1],
      [w * 0.5, JAR_NECK + 3],
      [w * 0.88, JAR_NECK - 2, 1],
      [w * 0.86, 3, 1],
      [w * 0.5, 0],
      [w * 0.13, 5, 1],
    ],
    { fill: [BRASS, "#7d2b2c", "#6c4658"][seed % 3], w: 3 },
  );
  pen.hatch(lid, { angle: 1.5, gap: 8, len: 30, w: 1.4, alpha: 0.6 });
  pen.line(
    [
      [w * 0.16, 7],
      [w * 0.84, 5],
    ],
    { w: 1.8, color: "#f0d9a0", alpha: 0.5, taper: 0.05 },
  );
};

/** What is inside each jar: cogs, keys, or beads on one thread. */
export const paintJarStuff = (ctx, w, h, kind) => {
  const pen = createPen(ctx, 520 + kind * 11);
  const base = h - 4;
  if (kind === 0) {
    for (const [x, y, r, n, c] of [
      [0.17, 13, 17, 8, "#7a5a2a"],
      [0.34, 21, 24, 9, "#5f6b64"],
      [0.53, 14, 18, 8, BRASS],
      [0.7, 24, 26, 10, "#6b4a2c"],
      [0.87, 14, 17, 8, STEEL],
      [0.46, 45, 14, 7, C.blood],
    ]) {
      const cx = w * x;
      const cy = base - y;
      const g = pen.shape(cog(cx, cy, r * 0.82, n, 0.24, x * 9), {
        fill: c,
        w: 2.4,
        step: 4,
        wob: 0.7,
      });
      pen.hatch(g, { gap: 5, len: 10, alpha: 0.4 });
      pen.shape(ellipse(cx, cy, r * 0.26, r * 0.26, 7), {
        fill: "#131b18",
        w: 1.8,
        blotch: 0,
      });
    }
    return;
  }
  if (kind === 1) {
    for (const [x, y, a, c] of [
      [0.14, 12, 0.1, BRASS],
      [0.4, 15, -0.32, STEEL],
      [0.66, 10, 0.06, C.mustard],
      [0.3, 32, 0.5, "#7a5a2a"],
      [0.76, 32, 2.6, STEEL],
      [0.55, 40, -0.9, C.mustard],
    ]) {
      ctx.save();
      ctx.translate(w * x, base - y);
      ctx.rotate(a);
      const o = { w: 6.6, taper: 0, wob: 0.4 };
      const bow = ellipse(0, 0, 10, 10, 9);
      pen.line(bow, { ...o, closed: true });
      pen.line(
        [
          [10, 0],
          [48, 0],
        ],
        o,
      );
      for (const kx of [38, 46])
        pen.line(
          [
            [kx, 0],
            [kx, 11],
          ],
          o,
        );
      const i = { w: 3.2, taper: 0, wob: 0.4, color: c };
      pen.line(bow, { ...i, closed: true });
      pen.line(
        [
          [10, 0],
          [48, 0],
        ],
        i,
      );
      for (const kx of [38, 46])
        pen.line(
          [
            [kx, 0],
            [kx, 10],
          ],
          i,
        );
      ctx.restore();
    }
    return;
  }
  // Every bead knows which one it hangs on to
  const beads = [
    [0.1, 12],
    [0.22, 14],
    [0.32, 30],
    [0.43, 13],
    [0.55, 26],
    [0.65, 12],
    [0.76, 30],
    [0.88, 13],
  ].map(([x, y]) => [w * x, base - y]);
  pen.line(beads, { w: 3, color: "#c2352f", taper: 0, wob: 1.4 });
  beads.forEach(([x, y], i) => {
    const r = 11 + (i % 3) * 2;
    pen.shape(
      i % 2
        ? crooked(pen, x - r, y - r, r * 2, r * 2, 1.6)
        : ellipse(x, y, r, r, 9),
      {
        fill: [C.bone, C.blood, C.mustard, "#4c3350", C.boneDim][i % 5],
        w: 2.5,
      },
    );
    pen.dot(x, y, 2.8);
    pen.dot(x - r * 0.4, y - r * 0.45, 1.8, "#fff6dc");
  });
};

/** An instant photograph on card, with a wooden peg or a thread hole. */
export const paintShot = (ctx, w, h, seed, side) => {
  const pen = createPen(ctx, 700 + seed * 19);
  paper(pen, 0, 0, w, h, { fill: "#e6dcc4", tear: 1.2, shade: 0.16 });
  if (side) {
    nail(pen, 3, 14, 3.4);
    return;
  }
  const x = w / 2;
  for (const d of [-1, 1])
    pen.shape(
      [
        [x + d * 1, -15, 1],
        [x + d * 7, -17, 1],
        [x + d * 6, 12, 1],
        [x + d * 1, 14, 1],
      ],
      { fill: d < 0 ? "#b79a63" : "#8f7443", w: 2, again: 0 },
    );
  pen.line(
    [
      [x - 8, -3],
      [x + 8, -4],
    ],
    { w: 3, color: "#5f6b64", taper: 0 },
  );
};

/* ---------------------------------- the thing each skill is remembered by */

const cable = (pen, pts, color, w = 5) => {
  pen.line(pts, { w: w + 3, taper: 0, wob: 0.8 });
  pen.line(pts, { w, taper: 0, wob: 0.8, color });
};

const THINGS = {
  // One hand holds the strings: the pieces only move when it says so
  "engine-0": (pen) => {
    for (const [x, y] of [
      [-34, 66],
      [0, 78],
      [34, 64],
    ]) {
      pen.line(
        [
          [x * 0.9, 18],
          [x, y - 22],
        ],
        { w: 1.6, color: C.boneDim, taper: 0 },
      );
      const c = x ? "#2b1d26" : C.bone;
      pen.shape(
        [
          [x - 11, y + 18, 1],
          [x + 11, y + 18, 1],
          [x + 8, y + 10],
          [x + 4, y - 4],
          [x - 4, y - 4],
          [x - 8, y + 10],
        ],
        { fill: c, w: 2.4 },
      );
      pen.shape(ellipse(x, y - 11, 8.5, 8.5, 9), { fill: c, w: 2.4 });
      pen.dot(x - 3, y - 14, 1.8, x ? "#a98a93" : "#fffbe8");
    }
    cable(
      pen,
      [
        [-40, 22],
        [0, 14],
        [40, 18],
      ],
      C.woodLight,
      7,
    );
    cable(
      pen,
      [
        [-5, 0],
        [0, 14],
        [6, 32],
      ],
      "#8a5f55",
      7,
    );
  },
  // A chessboard with the cheapest way across already sewn in
  "engine-1": (pen) => {
    const { ctx } = pen;
    ctx.save();
    ctx.translate(-40, 6);
    ctx.rotate(-0.06);
    pen.shape(crooked(pen, 0, 0, 82, 82, 3), { fill: C.woodLight, w: 3 });
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = (i + j) % 2 ? "#241820" : "#cbb98c";
        ctx.fillRect(7 + i * 13.7 + noise(i + j * 5), 7 + j * 13.7, 13.2, 13.2);
      }
    pen.line(crooked(pen, 7, 7, 68, 68, 1), { w: 1.8, closed: true });
    const way = [
      [14, 68],
      [14, 41],
      [41, 41],
      [41, 28],
      [68, 28],
      [68, 14],
    ].map((p) => [...p, 1]);
    pen.line(way, { w: 4.4, taper: 0, wob: 0.4 });
    pen.line(way, { w: 2.6, color: "#d8473d", taper: 0, wob: 0.4 });
    for (const [x, y] of way) pen.dot(x, y, 3.4, "#d8473d");
    pen.dot(68, 14, 6, C.mustard);
    ctx.restore();
  },
  // Set square and compasses
  "engine-2": (pen) => {
    const { ctx } = pen;
    pen.shape(
      [
        [-38, 86, 1],
        [30, 90, 1],
        [-30, 14, 1],
      ],
      { fill: "#a3956f", w: 2.8 },
    );
    ctx.save();
    ctx.globalAlpha = 0.95;
    pen.shape(
      [
        [-26, 76, 1],
        [6, 78, 1],
        [-23, 42, 1],
      ],
      { fill: "#22312c", w: 2.2, blotch: 0 },
    );
    ctx.restore();
    for (let i = 0; i < 9; i++)
      pen.line(
        [
          [-34 + i * 7, 87],
          [-34 + i * 7, i % 3 ? 82 : 79],
        ],
        { w: 1.3, taper: 0 },
      );
    for (const d of [-1, 1])
      cable(
        pen,
        [
          [16, 10],
          [16 + d * 10, 50],
          [16 + d * 20, 92],
        ],
        d > 0 ? STEEL : BRASS,
        4.4,
      );
    pen.shape(ellipse(16, 9, 8, 8, 9), { fill: BRASS, w: 2.6 });
    pen.line(
      [
        [6, 48],
        [16, 44],
        [27, 48],
      ],
      { w: 3, color: STEEL, taper: 0 },
    );
  },
  // Clockwork that comes apart: each wheel does one job
  "engine-3": (pen) => {
    for (const [x, y, r, n, c, rot] of [
      [-16, 36, 25, 9, "#7a5a2a", 0.1],
      [22, 62, 18, 7, "#5f6b64", 0.42],
      [-20, 78, 12, 6, C.blood, 0.2],
    ]) {
      const g = pen.shape(cog(x, y, r * 0.84, n, 0.25, rot), {
        fill: c,
        w: 2.7,
        step: 4,
        wob: 0.7,
      });
      pen.hatch(g, {
        gap: 5,
        len: 12,
        alpha: 0.5,
        d: (a, b) => (a + b > x + y + 4 ? 0.9 : 0.05),
      });
      pen.shape(ellipse(x, y, r * 0.3, r * 0.3, 8), {
        fill: "#17211d",
        w: 2,
        blotch: 0,
      });
    }
    // Wind-up key
    cable(
      pen,
      [
        [22, 62],
        [44, 40],
      ],
      C.mustard,
      4.4,
    );
    for (const d of [-1, 1])
      pen.shape(ellipse(48 + d * 7, 35 + d * 7, 9, 6.4, 9, 0.8), {
        fill: C.mustard,
        w: 2.4,
      });
  },
  // A rack of marbles. The red thread runs through the empty places
  "engine-4": (pen) => {
    pen.shape(crooked(pen, -46, 14, 92, 58, 3), { fill: C.wood, w: 3 });
    const full = [1, 1, 0, 1, 0, 1, 1, 0, 1, 1];
    const at = (i) => [-35 + (i % 5) * 17.6, 30 + Math.floor(i / 5) * 26];
    const free = full.map((v, i) => (v ? null : at(i))).filter(Boolean);
    full.forEach((v, i) => {
      const [x, y] = at(i);
      pen.shape(ellipse(x, y, 8, 8, 9), { fill: "#160d12", w: 2, blotch: 0 });
      if (!v) return;
      pen.shape(ellipse(x, y - 1.5, 7, 7, 9), {
        fill: [C.mustard, C.bone, "#6b93b0", C.blood][i % 4],
        w: 2,
      });
      pen.dot(x - 2.2, y - 4, 1.7, "#fffbe8");
    });
    const way = [[-60, 20], ...free, [22, 88]];
    pen.line(way, { w: 4, taper: 0.05, wob: 1 });
    pen.line(way, { w: 2.3, color: "#d8473d", taper: 0.05, wob: 1 });
  },
};

/** Tools on the pegboard hang from (0, 0). */
export const THING = { w: 124, h: 108, x: 62, y: 8 };
export const paintThing = (ctx, id) => {
  const pen = createPen(ctx, 800 + id.charCodeAt(0) + id.charCodeAt(7) * 7);
  ctx.translate(THING.x, THING.y);
  THINGS[id]?.(pen);
  nail(pen, 0, 0, 4.4);
};

/** What sticks out of each drawer; it stands on (0, 0) and points up. */
const PEEK = {
  // Ear trumpet: it hears before it sees
  "gameplay-0": (pen) => {
    cable(
      pen,
      [
        [18, 12],
        [14, -14],
        [-2, -26],
      ],
      BRASS,
      8,
    );
    pen.shape(
      [
        [0, -34, 1],
        [-26, -58],
        [-42, -52],
        [-40, -26],
        [-28, -12],
        [4, -18, 1],
      ],
      { fill: BRASS, w: 2.8 },
    );
    pen.shape(ellipse(-35, -35, 8, 23, 10, 0.32), { fill: "#1a1014", w: 2.4 });
    for (const [r, a] of [
      [16, 0.9],
      [26, 0.6],
      [36, 0.36],
    ])
      pen.line(
        [-0.62, 0, 0.62].map((t) => [
          -40 + Math.cos(Math.PI + 0.32 + t) * r,
          -36 + Math.sin(Math.PI + 0.32 + t) * r,
        ]),
        { w: 2.2, color: C.bone, alpha: a, taper: 0.3 },
      );
  },
  // A lever with three notches: exactly one of them at a time
  "gameplay-1": (pen) => {
    pen.shape(
      [
        [-30, 12, 1],
        [30, 12, 1],
        [30, -8],
        [0, -30],
        [-30, -8],
      ],
      { fill: "#5f6b64", w: 2.8 },
    );
    for (const a of [-2.3, -1.57, -0.84])
      pen.dot(Math.cos(a) * 26, 4 + Math.sin(a) * 26, 4.4, "#1a1014");
    cable(
      pen,
      [
        [0, 6],
        [22, -46],
      ],
      STEEL,
      5,
    );
    pen.shape(ellipse(24, -51, 9.5, 9.5, 9), { fill: C.blood, w: 2.6 });
    pen.dot(21, -54, 2.4, "#e98b7c");
    pen.dot(0, 5, 4.6, C.mustard);
  },
  // A magnet and a spring that has finally stopped shaking
  "gameplay-2": (pen) => {
    const u = [
      [-34, 10, 1],
      [-34, -24],
      [-16, -46],
      [2, -24],
      [2, 10, 1],
    ];
    pen.line(u, { w: 17, taper: 0, wob: 0.5 });
    pen.line(u, { w: 12, taper: 0, wob: 0.5, color: C.blood });
    for (const x of [-34, 2])
      pen.line(
        [
          [x, 12],
          [x, -4],
        ],
        { w: 12, taper: 0, wob: 0.3, color: C.bone },
      );
    const coil = [];
    for (let i = 0; i < 9; i++)
      coil.push([i % 2 ? 40 : 20, 12 - i * 7.6 + (i % 2 ? 2 : 0)]);
    pen.line(coil, { w: 5.6, taper: 0, wob: 0.3 });
    pen.line(coil, { w: 2.8, taper: 0, wob: 0.3, color: "#b9c0b8" });
  },
  // Four plugs, one per person on the sofa
  "gameplay-3": (pen) => {
    [
      [-36, -30, C.blood],
      [-13, -48, C.mustard],
      [11, -40, "#4f7a66"],
      [34, -26, "#6b93b0"],
    ].forEach(([x, y, c], i) => {
      cable(
        pen,
        [
          [x * 0.4, 14],
          [x * 0.6 + (i % 2 ? 6 : -6), y * 0.4],
          [x, y],
        ],
        "#2b2026",
        3.6,
      );
      pen.shape(
        [
          [x - 7, y + 4, 1],
          [x + 7, y + 4, 1],
          [x + 8, y - 13, 1],
          [x - 8, y - 13, 1],
        ],
        { fill: c, w: 2.4 },
      );
      for (const d of [-3.4, 3.4])
        pen.line(
          [
            [x + d, y - 13],
            [x + d, y - 22],
          ],
          { w: 3, color: "#d5d8cd", taper: 0 },
        );
    });
  },
};
export const PEEK_BOX = { w: 124, h: 92, x: 74, y: 74 };
export const paintPeek = (ctx, id) => {
  const pen = createPen(ctx, 900 + id.charCodeAt(9) * 13);
  ctx.translate(PEEK_BOX.x, PEEK_BOX.y);
  PEEK[id]?.(pen);
};
