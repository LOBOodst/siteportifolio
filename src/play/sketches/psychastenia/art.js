import { lerp, noise, TAU } from "../../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  trace,
} from "../../../scene/night/ink";
import { NIGHT as C } from "../../../scene/night/room";
import { suit } from "../../../scene/shapes";
import { makeSprite } from "../../../scene/sprite";

/* Everything in the library that stands still, inked once per size. */

const BOOKS = [
  "#7d2b2c",
  "#8a6a35",
  "#2f5148",
  "#c9b98e",
  "#46415f",
  "#9a4a38",
  "#5b6b52",
  "#3c2b3a",
];
/** Suits of the three keys: heart, spade, diamond. */
export const SUITS = [0, 1, 2];
export const SUIT_COLOR = ["#c2352f", "#e8dcbd", "#d3a03c"];

const paintParquet = (ctx, pen, W, H) => {
  ctx.fillStyle = "#33201f";
  ctx.fillRect(-60, -60, W + 120, H + 120);
  // Herringbone: pairs of boards that meet at right angles.
  const L = 62;
  const T = 15.5;
  const tones = ["#6a4840", "#5c3d3b", "#735045", "#543638", "#63443f"];
  const d = Math.SQRT1_2;
  const board = (x, y, dir) => {
    const ux = d * dir;
    const uy = d;
    const nx = -uy;
    const ny = ux;
    const p = [
      [x, y, 1],
      [x + ux * L, y + uy * L, 1],
      [x + ux * L + nx * T, y + uy * L + ny * T, 1],
      [x + nx * T, y + ny * T, 1],
    ];
    trace(ctx, p);
    ctx.fillStyle = tones[Math.floor(pen.r() * tones.length)];
    ctx.fill();
    if (pen.r() < 0.35) {
      const k = 0.25 + pen.r() * 0.5;
      pen.line(
        [
          [x + ux * 6 + nx * T * k, y + uy * 6 + ny * T * k],
          [x + ux * L * 0.8 + nx * T * k, y + uy * L * 0.8 + ny * T * k],
        ],
        { w: 1, alpha: 0.35, wob: 1.4, taper: 0.4, step: 14 },
      );
    }
    pen.line([p[0], p[1]], {
      w: 1.7,
      alpha: 0.75,
      wob: 0.8,
      taper: 0,
      step: 14,
    });
    pen.line([p[1], p[2]], {
      w: 1.7,
      alpha: 0.75,
      wob: 0.4,
      taper: 0,
      step: 14,
    });
  };
  const run = L * d;
  const up = T / d;
  for (let col = -1; col < W / run + 2; col++)
    for (let k = -4; k < H / up + 3; k++) {
      const down = col % 2 === 0;
      board(col * run + (down ? 0 : run), k * up, down ? 1 : -1);
    }
};

const paintRug = (ctx, pen, b) => {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.a - 0.04);
  const rx = b.hx * 1.95;
  const ry = b.hy * 1.95;
  pen.shape(ellipse(0, 0, rx, ry, 13), { fill: "#33574b", w: 2.8 });
  pen.shape(ellipse(0, 0, rx * 0.84, ry * 0.82, 12), {
    fill: "#a3956f",
    w: 2,
  });
  pen.shape(ellipse(0, 0, rx * 0.74, ry * 0.7, 12), {
    fill: "#7d2b2c",
    w: 2,
  });
  pen.stitches(ellipse(0, 0, rx * 0.95, ry * 0.94, 16), {
    gap: 15,
    len: 10,
    w: 1.6,
    closed: true,
    holes: false,
  });
  ctx.restore();
};

const paintPapers = (ctx, pen, x, y) => {
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(x + (pen.r() - 0.5) * 46, y + (pen.r() - 0.5) * 34);
    ctx.rotate(pen.r() * TAU);
    pen.shape(
      [
        [-9, -12, 1],
        [9, -11, 1],
        [8, 12, 1],
        [-9, 11, 1],
      ],
      { fill: i % 2 ? "#b9ab88" : "#cdbf9b", w: 1.5, again: 0 },
    );
    for (let q = -7; q < 8; q += 4)
      pen.line(
        [
          [-6, q],
          [5 - pen.r() * 5, q + 0.5],
        ],
        { w: 0.9, alpha: 0.7, wob: 1, taper: 0.1, step: 3 },
      );
    ctx.restore();
  }
};

const shade = (ctx, w, h, k) => {
  ctx.save();
  ctx.translate(7, 10);
  ctx.fillStyle = "rgba(9,5,9,.5)";
  ctx.fillRect(-w - k, -h - k, (w + k) * 2, (h + k) * 2);
  ctx.restore();
};

/** A bookcase from above: a tray of book tops, and spines on its near side. */
const paintCase = (ctx, pen, b) => {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.a);
  const { hx, hy } = b;
  shade(ctx, hx, hy, 1);
  const front = 15;
  const top = hy - front;
  // Carcass
  pen.shape(
    [
      [-hx, -hy, 1],
      [hx, -hy, 1],
      [hx, hy, 1],
      [-hx, hy, 1],
    ],
    { fill: C.wood, w: 3, edge: 0.4 },
  );
  // Two rows of books back to back, seen from above
  const long = hx > hy;
  const books = (from, to, put) => {
    let u = from;
    while (u < to - 4) {
      const t = Math.min(4.5 + pen.r() * 6.5, to - u);
      if (pen.r() > 0.07) put(u, t, 0.72 + pen.r() * 0.28);
      u += t;
    }
  };
  const row = (side) => {
    const put = (u, t, deep) => {
      ctx.fillStyle = BOOKS[Math.floor(pen.r() * BOOKS.length)];
      const tilt = pen.r() < 0.08 ? (pen.r() - 0.5) * 0.4 : 0;
      ctx.save();
      if (long) {
        const D = (hy * 2 - front - 9) / 2;
        const y0 = side < 0 ? -hy + 4 : -hy + 5 + D;
        ctx.translate(u + t / 2, y0 + D / 2);
        ctx.rotate(tilt);
        ctx.fillRect(-t / 2, (-D * deep) / 2, t, D * deep);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.strokeRect(-t / 2, (-D * deep) / 2, t, D * deep);
        ctx.fillStyle = "rgba(240,225,185,.5)";
        ctx.fillRect(-t / 2 + 1.6, (-D * deep) / 2 + 2, t - 3.2, D * deep - 4);
      } else {
        const D = (hx * 2 - 9) / 2;
        const x0 = side < 0 ? -hx + 4 : 0.5;
        ctx.translate(x0 + D / 2, u + t / 2);
        ctx.rotate(tilt);
        ctx.fillRect((-D * deep) / 2, -t / 2, D * deep, t);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.strokeRect((-D * deep) / 2, -t / 2, D * deep, t);
        ctx.fillStyle = "rgba(240,225,185,.5)";
        ctx.fillRect((-D * deep) / 2 + 2, -t / 2 + 1.6, D * deep - 4, t - 3.2);
      }
      ctx.restore();
    };
    if (long) books(-hx + 5, hx - 4, put);
    else books(-hy + 5, top - 4, put);
  };
  ctx.fillStyle = "#1a1016";
  ctx.fillRect(-hx + 3.5, -hy + 3.5, hx * 2 - 7, hy * 2 - front - 5);
  row(-1);
  row(1);
  // The board between the two rows
  pen.line(
    long
      ? [
          [-hx + 2, -hy + 4 + (hy * 2 - front - 9) / 2],
          [hx - 2, -hy + 4 + (hy * 2 - front - 9) / 2],
        ]
      : [
          [0, -hy + 2],
          [0, top - 2],
        ],
    { w: 3.6, color: C.woodLight, taper: 0, wob: 0.6 },
  );
  // Near side: spines standing in the dark
  ctx.fillStyle = "#1a1016";
  ctx.fillRect(-hx + 2, top - 1, hx * 2 - 4, front - 2);
  let u = -hx + 4;
  while (u < hx - 7) {
    const t = 4 + pen.r() * 5;
    if (pen.r() > 0.12) {
      const tall = front - 4 - pen.r() * 3;
      ctx.fillStyle = BOOKS[Math.floor(pen.r() * BOOKS.length)];
      ctx.fillRect(u, hy - 2.5 - tall, t - 0.8, tall);
      ctx.fillStyle = "rgba(240,215,150,.55)";
      ctx.fillRect(u + 0.6, hy - tall + 1, t - 2, 1.3);
    }
    u += t;
  }
  pen.line(
    [
      [-hx, top - 1],
      [hx, top - 1],
    ],
    { w: 2.8, taper: 0, wob: 0.7 },
  );
  pen.line(
    [
      [-hx, hy],
      [hx, hy],
    ],
    { w: 3.4, taper: 0, wob: 0.8 },
  );
  ctx.restore();
};

const paintTable = (ctx, pen, b) => {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.a);
  const { hx, hy } = b;
  ctx.fillStyle = "rgba(9,5,9,.5)";
  ctx.beginPath();
  ctx.ellipse(8, 12, hx * 1.05, hy * 1.08, 0, 0, TAU);
  ctx.fill();
  const top = pen.shape(
    [
      [-hx, -hy * 0.8],
      [-hx * 0.4, -hy],
      [hx * 0.5, -hy * 0.98],
      [hx, -hy * 0.7],
      [hx * 0.98, hy * 0.75],
      [hx * 0.4, hy],
      [-hx * 0.5, hy * 0.97],
      [-hx * 0.98, hy * 0.7],
    ],
    { fill: "#6c4658", w: 3.2, edge: 0.42 },
  );
  pen.inside(top, () => {
    for (let y = -hy + 9; y < hy; y += 11)
      pen.line(
        [
          [-hx, y + pen.r() * 4],
          [0, y + 2 + pen.r() * 4],
          [hx, y + pen.r() * 4],
        ],
        { w: 1.1, alpha: 0.5, wob: 1.6, taper: 0 },
      );
  });
  // A cold cup of tea and an open book
  const cx = -hx * 0.55;
  const cy = -hy * 0.2;
  pen.shape(ellipse(cx, cy, 13, 12, 9), { fill: "#cdbf9b", w: 1.8 });
  pen.shape(ellipse(cx, cy, 7.5, 7, 8), { fill: "#5a2a1c", w: 1.8 });
  pen.line(
    [
      [cx - 7, cy + 3],
      [cx - 13, cy + 5],
      [cx - 11, cy - 2],
    ],
    { w: 2 },
  );
  ctx.save();
  ctx.translate(-hx * 0.02, hy * 0.4);
  ctx.rotate(-0.2);
  for (const d of [-1, 1]) {
    pen.shape(
      [
        [0, -11, 1],
        [d * 18, -12, 1],
        [d * 18, 11, 1],
        [0, 11, 1],
      ],
      { fill: "#d9ccaa", w: 1.7 },
    );
    for (let y = -7; y < 9; y += 4)
      pen.line(
        [
          [d * 3, y],
          [d * (11 + pen.r() * 4), y],
        ],
        { w: 0.9, alpha: 0.7, wob: 0.8, step: 3 },
      );
  }
  ctx.restore();
  ctx.restore();
};

/** A saucer with a melted candle: the flame is drawn live. */
const paintSaucer = (ctx, pen, x, y) => {
  ctx.fillStyle = "rgba(9,5,9,.45)";
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, 14, 13, 0, 0, TAU);
  ctx.fill();
  pen.shape(ellipse(x, y, 12.5, 12, 9), { fill: "#6d5a3a", w: 1.9 });
  pen.shape(ellipse(x, y, 7, 6.6, 7), { fill: C.bone, w: 1.7, blotch: 0 });
  pen.line(
    [
      [x + 4, y + 4],
      [x + 9, y + 8],
      [x + 8, y + 12],
    ],
    { w: 3, color: C.bone, wob: 0.6 },
  );
};

/** Bookcases all the way round, and the way out sawn through one of them. */
const paintOuter = (ctx, pen, plan) => {
  const { w, h, wall } = plan;
  const strip = (x, y, len, down) => {
    ctx.save();
    ctx.translate(x, y);
    if (down) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = C.woodDark;
    ctx.fillRect(-40, -44, len + 80, 44);
    let u = -10;
    while (u < len + 10) {
      const t = 5 + pen.r() * 8;
      if (pen.r() > 0.05) {
        const tall = wall * (0.62 + pen.r() * 0.26);
        ctx.fillStyle = BOOKS[Math.floor(pen.r() * BOOKS.length)];
        ctx.fillRect(u, -3 - tall, t - 0.8, tall);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(u, -3 - tall, t - 0.8, tall);
      }
      u += t;
    }
    pen.line(
      [
        [-30, -1],
        [len / 2, 0],
        [len + 30, -1],
      ],
      { w: 4.6, color: C.woodLight, taper: 0, wob: 1 },
    );
    pen.line(
      [
        [-30, 1.6],
        [len / 2, 2.4],
        [len + 30, 1.6],
      ],
      { w: 2.6, taper: 0, wob: 1 },
    );
    ctx.restore();
  };
  // Shade at the foot of every wall
  for (const [x0, y0, x1, y1] of [
    [0, wall, 0, wall + 34],
    [0, h - wall, 0, h - wall - 18],
    [wall, 0, wall + 26, 0],
    [w - wall, 0, w - wall - 18, 0],
  ]) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(9,5,9,.6)");
    g.addColorStop(1, "rgba(9,5,9,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.save();
  ctx.translate(0, h);
  ctx.scale(1, -1);
  strip(0, wall, w, false);
  ctx.restore();
  ctx.save();
  ctx.scale(-1, 1);
  strip(-wall, 0, h, true);
  ctx.restore();
  ctx.save();
  ctx.translate(w, 0);
  ctx.save();
  strip(-wall, 0, h, true);
  ctx.restore();
  ctx.restore();
  strip(0, wall, w, false);
};

const DOOR_H = 74;
const paintDoorway = (ctx, pen, plan) => {
  const { x, y } = plan.door;
  // Frame
  pen.shape(
    [
      [x - 12, y - DOOR_H / 2 - 9, 1],
      [x + 60, y - DOOR_H / 2 - 12, 1],
      [x + 60, y + DOOR_H / 2 + 12, 1],
      [x - 13, y + DOOR_H / 2 + 8, 1],
    ],
    { fill: "#6c4658", w: 3 },
  );
  ctx.fillStyle = "#f0d08a";
  ctx.fillRect(x - 6, y - DOOR_H / 2, 70, DOOR_H);
  // Doormat
  pen.shape(
    [
      [x - 48, y - 26, 1],
      [x - 18, y - 28, 1],
      [x - 17, y + 27, 1],
      [x - 47, y + 28, 1],
    ],
    { fill: "#7d2b2c", w: 2.2 },
  );
  pen.stitches(
    [
      [x - 42, y - 23],
      [x - 42, y + 24],
    ],
    { gap: 8, len: 8, w: 1.5, holes: false },
  );
};

const paintWeb = (ctx, pen, x, y, r, a0, a1) => {
  ctx.save();
  ctx.globalAlpha = 0.5;
  const spokes = 5;
  const at = (i, d) => {
    const a = a0 + ((a1 - a0) * i) / (spokes - 1);
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  };
  const o = { color: "#c9c2ae", w: 1.2, wob: 0.6, taper: 0, step: 5 };
  for (let i = 0; i < spokes; i++) pen.line([[x, y], at(i, r)], o);
  for (let q = 1; q < 5; q++)
    for (let i = 0; i < spokes - 1; i++) {
      const d = (r * q) / 4.6;
      pen.line([at(i, d), at(i + 0.5, d * 0.86), at(i + 1, d)], o);
    }
  ctx.restore();
};

/** A library ladder leaning on a bookcase. */
const paintLadder = (pen, b) => {
  const x = b.x + b.hx + 2;
  const y = b.y - b.hy * 0.3;
  for (const s of [0, 1]) {
    const rail = [
      [x - 12, y + s * 26],
      [x + 40, y + 6 + s * 30],
    ];
    pen.line(rail, { w: 7, taper: 0, wob: 0.6 });
    pen.line(rail, { w: 3.6, taper: 0, wob: 0.6, color: "#a37d4a" });
  }
  for (let i = 0; i < 5; i++) {
    const u = x - 8 + i * 11;
    const rung = [
      [u, y + 1 + i * 1.3],
      [u + 1, y + 27 + i * 1.9],
    ];
    pen.line(rung, { w: 5, taper: 0, wob: 0.3 });
    pen.line(rung, { w: 2.2, taper: 0, wob: 0.3, color: "#c49a5c" });
  }
};

/** Floor, rugs, furniture and walls, in full light. The dark goes on later. */
export const paintLibrary = (ctx, plan) => {
  const pen = createPen(ctx, 77);
  const { w, h } = plan;
  paintParquet(ctx, pen, w, h);
  const table = plan.boxes.find((b) => b.table);
  paintRug(ctx, pen, table);
  for (const [x, y] of plan.papers) paintPapers(ctx, pen, x, y);
  for (let i = 0; i < 9; i++) {
    // Damp rings and old scratches
    const x = pen.r() * w;
    const y = pen.r() * h;
    pen.line(ellipse(x, y, 16 + pen.r() * 22, 12 + pen.r() * 18, 9), {
      w: 2.4,
      closed: true,
      alpha: 0.18,
      wob: 2,
    });
  }
  for (const b of plan.boxes)
    if (b.table) paintTable(ctx, pen, b);
    else paintCase(ctx, pen, b);
  paintLadder(pen, plan.boxes[1]);
  for (const l of plan.lamps) paintSaucer(ctx, pen, l.x, l.y);
  paintOuter(ctx, pen, plan);
  paintDoorway(ctx, pen, plan);
  const e = plan.wall;
  paintWeb(ctx, pen, w - e, h - e, 64, Math.PI, Math.PI * 1.5);
  paintWeb(ctx, pen, e, e, 52, 0, Math.PI / 2);
  grain(ctx, 0, 0, w, h, 0.45);
};

/* ------------------------------------------------------------ things */

/** The door's leaf, hinged at (0, 0) and hanging down to y = DOOR_H. */
export const paintLeaf = (ctx) => {
  const pen = createPen(ctx, 15);
  pen.shape(
    [
      [-7, 0, 1],
      [8, -1, 1],
      [8, DOOR_H + 1, 1],
      [-7, DOOR_H, 1],
    ],
    { fill: "#8d2a2b", w: 2.8 },
  );
  for (const y of [20, 40, 58])
    pen.line(
      [
        [-6, y],
        [7, y + 1],
      ],
      { w: 1.6, taper: 0 },
    );
};
export { DOOR_H };

/** A padlock the colour of its suit. */
export const paintLock = (ctx, i) => {
  const pen = createPen(ctx, 60 + i);
  pen.line(
    [
      [-5, -3],
      [-5.5, -10],
      [0, -14],
      [5.5, -10],
      [5, -3],
    ],
    { w: 3.6, taper: 0, wob: 0.4 },
  );
  pen.line(
    [
      [-5, -3],
      [-5.5, -10],
      [0, -14],
      [5.5, -10],
      [5, -3],
    ],
    { w: 1.6, taper: 0, wob: 0.4, color: C.boneDim },
  );
  pen.shape(
    [
      [-9, -4, 1],
      [9, -4, 1],
      [8, 10],
      [0, 12],
      [-8, 10],
    ],
    { fill: "#2a1f26", w: 2 },
  );
  suit(ctx, SUITS[i], 0, 3.4, 5.4, SUIT_COLOR[i]);
};

/** A key whose bow is a card suit, lying along x, bow at the origin. */
export const paintKey = (ctx, i) => {
  const pen = createPen(ctx, 40 + i);
  const metal = "#d3a03c";
  const shaft = [
    [8, 0],
    [36, 0.6],
  ];
  pen.line(shaft, { w: 7.4, taper: 0, wob: 0.4 });
  pen.line(
    [
      [29, 1],
      [29, 10],
    ],
    { w: 8, taper: 0, wob: 0.2 },
  );
  pen.line(
    [
      [36, 1],
      [36, 8],
    ],
    { w: 7, taper: 0, wob: 0.2 },
  );
  pen.line(shaft, { w: 3.4, taper: 0, wob: 0.4, color: metal });
  pen.line(
    [
      [29, 0],
      [29, 8.4],
    ],
    { w: 3.8, taper: 0, wob: 0.2, color: metal },
  );
  pen.line(
    [
      [36, -1],
      [36, 6.6],
    ],
    { w: 3.4, taper: 0, wob: 0.2, color: metal },
  );
  pen.shape(ellipse(0, 0, 12.5, 12, 9), { fill: metal, w: 2.4 });
  pen.shape(ellipse(0, 0, 8.4, 8, 8), { fill: "#1a1016", w: 1.4, blotch: 0 });
  suit(ctx, SUITS[i], 0, 0.4, 6.2, SUIT_COLOR[i]);
};

/** The empty place on the wall where that key will hang. */
export const paintSlot = (ctx, i) => {
  paintKey(ctx, i);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "#150e13";
  ctx.fillRect(-30, -30, 100, 60);
  suit(ctx, SUITS[i], 0, 0.4, 6.6, SUIT_COLOR[i]);
  ctx.globalCompositeOperation = "source-over";
};

/** One book from a stack, lying flat. */
export const paintBook = (ctx, i) => {
  const pen = createPen(ctx, 90 + i);
  pen.shape(
    [
      [-13, -9.5, 1],
      [13, -9, 1],
      [12.6, 9.5, 1],
      [-13, 9, 1],
    ],
    { fill: BOOKS[i], w: 2.2 },
  );
  pen.line(
    [
      [-9, -8],
      [-9, 8],
    ],
    { w: 1.5, color: C.mustard, alpha: 0.8, taper: 0 },
  );
  pen.line(
    [
      [-3, -3],
      [7, -3],
    ],
    { w: 1.6, color: C.bone, alpha: 0.7 },
  );
};

/** Someone small in a nightshirt, facing +x. Arms and feet are drawn live. */
export const paintSleeper = (ctx) => {
  const pen = createPen(ctx, 5);
  pen.shape(
    [
      [6, -13],
      [9, -5],
      [9, 5],
      [6, 13],
      [-3, 14.5],
      [-9, 9],
      [-10, 0],
      [-9, -9],
      [-3, -14.5],
    ],
    { fill: "#d9cfb4", w: 2.4, edge: 0.3 },
  );
  pen.line(
    [
      [-8, -7],
      [-2, -9],
    ],
    { w: 1.2, alpha: 0.6 },
  );
  pen.line(
    [
      [-8, 7],
      [-2, 9],
    ],
    { w: 1.2, alpha: 0.6 },
  );
  // Hair: badly slept on
  const hair = [
    [9.5, 0],
    [8, -6],
    [2, -9.4],
    [-6, -8.6],
    [-12, -9.4, 1],
    [-9.4, -4],
    [-14, -1, 1],
    [-9.6, 2.6],
    [-12.4, 8, 1],
    [-5, 8.4],
    [2, 9.4],
    [8, 6],
  ];
  pen.shape(hair, { fill: "#7a3a24", w: 2.2, blotch: 0.2 });
  for (const q of [-5, -1.6, 2, 5.4])
    pen.line(
      [
        [6, q * 0.5],
        [-1, q],
        [-8, q * 1.2],
      ],
      { w: 1.1, alpha: 0.75, wob: 0.8, step: 3 },
    );
  // The tip of a nose says which way
  pen.shape(
    [
      [8.6, -2.6],
      [12.4, 0],
      [8.6, 2.6],
    ],
    { fill: "#e0b894", w: 1.5, again: 0 },
  );
};

/** The creature's back: rags, seen from above, facing +x. */
export const paintRags = (ctx) => {
  const pen = createPen(ctx, 66);
  const rim = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const out = i % 2 ? 1 : 0.72 + pen.r() * 0.12;
    rim.push([
      Math.cos(a) * 27 * out - 4,
      Math.sin(a) * 22 * out,
      i % 2 ? 1 : 0,
    ]);
  }
  pen.shape(rim, { fill: "#21161f", w: 2.6, ink: "#0a0609", edge: 0.5 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    pen.line(
      [
        [Math.cos(a) * 6 - 4, Math.sin(a) * 5],
        [Math.cos(a + 0.1) * 21 - 4, Math.sin(a + 0.1) * 17],
      ],
      { w: 1.7, color: "#5d4152", alpha: 0.9, wob: 1.6, taper: 0.4 },
    );
  }
  pen.stitches(
    [
      [-24, -2],
      [-13, 1],
    ],
    { gap: 5, len: 9, w: 1.5, color: "#c2352f", holes: false },
  );
};

/** Its head: a porcelain disc with six sockets round the rim. */
export const HEAD_R = 14;
export const paintHead = (ctx) => {
  const pen = createPen(ctx, 23);
  pen.shape(ellipse(0, 0, HEAD_R + 1.5, HEAD_R, 11), {
    fill: "#d8cdb0",
    w: 2.5,
    edge: 0.42,
  });
  // A crack and its repair
  pen.line(
    [
      [-3, -13],
      [-1, -6, 1],
      [-4, 0, 1],
      [0, 5, 1],
      [-2, 12],
    ],
    { w: 1.5, wob: 0.8 },
  );
  pen.stitches(
    [
      [-3, -9],
      [-3, 9],
    ],
    { gap: 5, len: 7, w: 1.4, color: "#c2352f", holes: false },
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const big = i === 0 ? 4.1 : 3.2;
    pen.dot(Math.cos(a) * 9.4, Math.sin(a) * 9, big, "#140b10");
  }
};

/* -------------------------------------------------------------- the wall */

/** The far wall, above the bookcases: where the keys hang, and the notes. */
export const paintWall = (ctx, w, h) => {
  const pen = createPen(ctx, 12);
  ctx.fillStyle = C.stripeB;
  ctx.fillRect(0, 0, w, h);
  const n = Math.max(8, Math.round(w / 46));
  const sw = w / n;
  for (let i = 0; i < n; i++) {
    const x = i * sw;
    const l = [];
    const r = [];
    for (let y = -8; y <= h + 8; y += 12) {
      l.push([x + 5 + 3 * noise(y * 0.03 + i), y]);
      r.unshift([x + sw - 5 + 3 * noise(y * 0.03 + i * 2.1), y]);
    }
    trace(ctx, [...l, ...r]);
    ctx.fillStyle = C.stripeA;
    ctx.fill();
    pen.line(l, { w: 1.4, alpha: 0.7, taper: 0 });
    pen.line(r, { w: 1.4, alpha: 0.7, taper: 0 });
  }
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(10,6,9,.66)");
  g.addColorStop(0.45, "rgba(10,6,9,.24)");
  g.addColorStop(1, "rgba(10,6,9,.5)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Skirting and rail
  pen.shape(
    [
      [-6, h - 8, 1],
      [w + 6, h - 7, 1],
      [w + 6, h + 4, 1],
      [-6, h + 4, 1],
    ],
    { fill: C.woodLight, w: 2.4 },
  );
  pen.shape(
    [
      [-6, -6, 1],
      [w + 6, -6, 1],
      [w + 6, 4, 1],
      [-6, 5, 1],
    ],
    { fill: C.wood, w: 2.2 },
  );
  grain(ctx, 0, 0, w, h, 0.4);
};

/** Inside of an eyelid: warm black with a few veins. */
export const paintLid = (ctx, w, h) => {
  const pen = createPen(ctx, 8);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#0a0608");
  g.addColorStop(1, "#1d0d10");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < Math.round(w / 46); i++) {
    const x = pen.r() * w;
    const y0 = h * (0.2 + pen.r() * 0.5);
    const pts = [[x, y0]];
    let px = x;
    for (let k = 1; k < 6; k++) {
      px += (pen.r() - 0.5) * 34;
      pts.push([px, lerp(y0, h, k / 5)]);
    }
    pen.line(pts, {
      w: 1.6,
      color: "#4a171b",
      alpha: 0.55,
      wob: 2,
      taper: 0.5,
    });
  }
  grain(ctx, 0, 0, w, h, 0.35);
};

export const createSprites = (level, host, k, band, res) => {
  const { plan } = level;
  const s = k * res;
  return {
    base: makeSprite(plan.w, plan.h, 0, 0, s, (c) => paintLibrary(c, plan)),
    leaf: makeSprite(24, DOOR_H + 12, 12, 6, s, paintLeaf),
    locks: SUITS.map((i) =>
      makeSprite(26, 34, 13, 18, s * 1.2, (c) => paintLock(c, i)),
    ),
    keys: SUITS.map((i) =>
      makeSprite(62, 32, 16, 16, s * 1.2, (c) => paintKey(c, i)),
    ),
    slots: SUITS.map((i) =>
      makeSprite(62, 32, 16, 16, s * 1.2, (c) => paintSlot(c, i)),
    ),
    books: BOOKS.slice(0, 5).map((_, i) =>
      makeSprite(32, 26, 16, 13, s, (c) => paintBook(c, i)),
    ),
    sleeper: makeSprite(36, 36, 18, 18, s * 1.2, paintSleeper),
    rags: makeSprite(70, 60, 38, 30, s * 1.2, paintRags),
    head: makeSprite(38, 36, 19, 18, s * 1.2, paintHead),
    wall: makeSprite(host.w, band, 0, 0, res, (c) =>
      paintWall(c, host.w, band),
    ),
    lid: makeSprite(
      host.w,
      Math.ceil(host.h * 0.62),
      0,
      0,
      Math.min(res, 1),
      (c) => paintLid(c, host.w, Math.ceil(host.h * 0.62)),
    ),
  };
};
