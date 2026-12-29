import { clamp, lerp, noise, Spring, TAU } from "../../math";
import { suit } from "../../shapes";
import { createPen, ellipse, grain, INK, inBands, sample, trace } from "../ink";
import { NIGHT as C } from "../room";
import { crooked, pool } from "../timber";
import { at, plate, radial } from "./kit";

/*
  Tea for far too many. The table has no end that anybody has seen, the chairs
  disagree with each other, and the garden is coming in to sit down.
*/

const CUPS = ["#e8dcbd", "#8d2a2b", "#39554b", "#d3a03c", "#c9a7a0"];

/** Where the table is: v runs from the far end (0) to under our nose (1). */
const tablePath = (W, H, wide) => {
  const vx = wide ? W * 0.735 : W * 0.56;
  const vy = wide ? H * 0.36 : H * 0.27;
  const nx = wide ? W * 0.7 : W * 0.47;
  const ny = wide ? H * 1.02 : H * 0.8;
  const near = wide ? Math.min(W * 0.245, 400) : W * 0.42;
  return (v, side = 0) => {
    const e = v ** 1.75;
    const bend = Math.sin(v * 5.2 + 0.6) * (1 - v) * (wide ? 62 : 34);
    const half = lerp(7, near, e);
    return {
      x: lerp(vx, nx, e) + bend + side * half,
      y: lerp(vy, ny, e) - Math.sin(v * 7) * 5 * v,
      k: lerp(0.05, wide ? 1.12 : 0.74, e),
      half,
    };
  };
};

function* paintGarden(ctx, pen, W, H, T) {
  const far = T(0);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1a0f1a");
  g.addColorStop(0.5, "#2c1826");
  g.addColorStop(1, "#160d13");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // A sick yellow evening at the far end
  radial(ctx, far.x, far.y - 40, Math.max(W, H) * 0.42, [
    [0, "rgba(232,206,120,.95)"],
    [0.16, "rgba(190,150,80,.7)"],
    [0.45, "rgba(110,64,58,.4)"],
    [1, "rgba(60,30,44,0)"],
  ]);
  yield;
  // Hedges closing in, layer after layer
  for (const [k, c, n] of [
    [0.3, "#4a2c36", 9],
    [0.55, "#38202c", 7],
    [1, "#241420", 5],
  ])
    for (const d of [-1, 1]) {
      const pts = [[far.x + d * 26 * k, far.y + 12, 1]];
      const reach = (d < 0 ? far.x : W - far.x) + 40;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        pts.push([
          far.x + d * (30 * k + reach * t * (0.4 + k * 0.6)),
          far.y -
            (20 +
              260 * t ** 0.8 * k +
              90 * k * Math.abs(noise(i * 1.9 + k * 7 + d))) +
            t * 20,
        ]);
      }
      pts.push([far.x + d * reach, H, 1], [far.x + d * 40, H, 1]);
      const poly = pen.shape(pts, { fill: c, w: 2.4, edge: 0.1, step: 12 });
      yield;
      pen.hatch(poly, {
        angle: 1.2 * d,
        gap: 13,
        len: 40,
        w: 1.6,
        alpha: 0.45,
        d: (_, y) => clamp((y - far.y + 60) / 320),
      });
      yield;
    }
  // The lawn is a chessboard that gave up halfway
  const rows = 12;
  for (let j = 1; j < rows; j++)
    for (let i = -12; i < 12; i++) {
      if ((i + j) % 2 || noise(i * 3.3 + j * 7.1) > 0.45) continue;
      const v0 = (j / rows) ** 0.8;
      const v1 = ((j + 0.94) / rows) ** 0.8;
      const a = T(v0, i * 0.92);
      const b = T(v0, (i + 1) * 0.92);
      const c = T(v1, (i + 1) * 0.92);
      const d = T(v1, i * 0.92);
      trace(ctx, [
        [a.x, a.y + 90 * a.k],
        [b.x, b.y + 90 * b.k],
        [c.x, c.y + 90 * c.k],
        [d.x, d.y + 90 * d.k],
      ]);
      ctx.fillStyle = "rgba(147,132,98,.24)";
      ctx.fill();
    }
}

/** One chair, origin at its seat. `side` -1 faces right, 1 faces left. */
const paintChair = (ctx, pen, i, side) => {
  const h = [250, 200, 290, 170, 226, 262][i % 6];
  const w = [84, 104, 70, 112, 90, 78][i % 6];
  const lean = [0.09, -0.06, 0.03, -0.12, 0.13, -0.03][i % 6] + side * 0.05;
  const c = [C.wood, "#5a1a20", "#33473f", C.woodLight, "#4c3350", "#6d4a2a"][
    i % 6
  ];
  ctx.save();
  ctx.rotate(lean);
  // Legs
  for (const x of [-w * 0.42, w * 0.42]) {
    const l = [
      [x, 0],
      [x * 1.15, 60],
      [x * 1.05, 128],
    ];
    pen.line(l, { w: 15, taper: 0 });
    pen.line(l, { w: 9, taper: 0, color: c });
  }
  const back = pen.shape(
    [
      [-w / 2, 6, 1],
      [-w * 0.46, -h * 0.5],
      [-w * 0.56, -h * 0.9, 1],
      [-w * 0.2, -h * 0.94],
      [i % 2 ? -4 : 8, -h * 1.12, 1],
      [w * 0.24, -h * 0.94],
      [w * 0.54, -h * 0.92, 1],
      [w * 0.45, -h * 0.5],
      [w / 2, 6, 1],
    ],
    { fill: c, w: 4, edge: 0.35 },
  );
  pen.hatch(back, {
    gap: 8,
    len: 26,
    angle: 1.4,
    alpha: 0.4,
    d: (x) => (side * x < 0 ? 0.9 : 0.1),
  });
  // A suit cut out of the back: the light comes through
  if (i % 3 !== 1) {
    suit(ctx, i, 0, -h * 0.6, w * 0.25, "#0d080c");
    suit(ctx, i, 1.5, -h * 0.6 + 2, w * 0.21, "#b0884a");
  } else
    for (const x of [-0.24, 0, 0.24])
      pen.line(
        [
          [w * x, -h * 0.2],
          [w * x * 1.2, -h * 0.84],
        ],
        { w: 8, taper: 0.1 },
      );
  ctx.restore();
};

function* paintTable(ctx, pen, T) {
  const n = 46;
  const edge = (s, drop = 0) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const p = T(i / n, s);
      return [p.x + noise(i * 0.8 + s * 5) * 7 * p.k, p.y + drop * p.k];
    });
  // The cloth hangs over the sides in points
  for (const s of [-1, 1]) {
    const hem = [];
    for (let i = 0; i <= n; i++) {
      const p = T(i / n, s);
      hem.push([p.x + s * 16 * p.k, p.y + (i % 2 ? 92 : 58) * p.k, 1]);
    }
    const side = pen.shape([...edge(s), ...hem.reverse()], {
      fill: "#9c8d6c",
      w: 2.4,
      edge: 0.2,
      step: 12,
    });
    pen.hatch(side, { gap: 8, angle: 1.45, len: 40, alpha: 0.42 });
    yield;
  }
  const top = [...edge(-1), ...edge(1).reverse()];
  trace(ctx, top);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#d9cca6";
  ctx.fillRect(0, 0, 9999, 9999);
  // Checks, stretched by the perspective
  const rows = 30;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < 8; i++) {
      if ((i + j) % 2) continue;
      const v = [j / rows, (j + 1) / rows].map((x) => x ** 0.72);
      const s = [i, i + 1].map((x) => (x / 8) * 2 - 1);
      const q = [
        T(v[0], s[0]),
        T(v[0], s[1]),
        T(v[1], s[1]),
        T(v[1], s[0]),
      ].map((p) => [p.x, p.y]);
      trace(ctx, q);
      ctx.fillStyle = noise(i * 5 + j) > 0.5 ? "#8a3432" : "#74292b";
      ctx.globalAlpha = 0.82;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  ctx.restore();
  pen.line(top, { w: 3.2, closed: true, raw: true });
}

/* What stands on it. Origin: middle of the base. */
const teapot = (pen, c, c2) => {
  pen.line(
    [
      [-58, -66],
      [-96, -74],
      [-94, -26],
      [-52, -22],
    ],
    { w: 15, taper: 0 },
  );
  pen.line(
    [
      [-58, -66],
      [-96, -74],
      [-94, -26],
      [-52, -22],
    ],
    { w: 8, taper: 0, color: c },
  );
  pen.shape(
    [
      [48, -20, 1],
      [82, -40],
      [94, -88, 1],
      [112, -88, 1],
      [104, -44],
      [54, 0, 1],
    ],
    { fill: c, w: 3.6 },
  );
  const b = pen.shape(
    [
      [-34, 0, 1],
      [36, 0, 1],
      [66, -40],
      [40, -88],
      [0, -94],
      [-40, -88],
      [-66, -42],
    ],
    { fill: c, w: 4 },
  );
  pen.inside(b, () => {
    for (const y of [-34, -58])
      pen.line(
        [
          [-80, y],
          [0, y + 9],
          [80, y - 2],
        ],
        { w: 6, color: c2, taper: 0, wob: 1.6 },
      );
  });
  suit(pen.ctx, 0, 0, -45, 15, c2);
  pen.shape(ellipse(0, -96, 27, 9, 10), { fill: c, w: 3.2 });
  pen.shape(ellipse(1, -110, 9, 10, 8), { fill: C.mustard, w: 3 });
  pen.line(
    [
      [-46, -66],
      [-50, -40],
      [-38, -16],
    ],
    { w: 5, color: "#fff4d8", alpha: 0.45, taper: 0.4 },
  );
};

const cup = (pen, c, y = 0) => {
  const ear = sample(ellipse(37, y - 26, 13, 13, 9), true, 2);
  pen.line(ear, { w: 11, closed: true, raw: true, wob: 0.4 });
  pen.line(ear, { w: 5, closed: true, raw: true, wob: 0.4, color: c });
  pen.shape(
    [
      [-32, y - 48, 1],
      [33, y - 50, 1],
      [26, y - 14],
      [12, y, 1],
      [-13, y, 1],
      [-26, y - 14],
    ],
    { fill: c, w: 3.4 },
  );
  pen.shape(ellipse(0, y - 49, 32, 8, 12), { fill: "#4a2a1c", w: 2.8 });
};

const saucer = (pen, y = 0) =>
  pen.shape(ellipse(0, y, 48, 10, 12), { fill: C.bone, w: 3 });

const THINGS = {
  pot: (pen) => teapot(pen, "#6f8f80", C.bone),
  pot2: (pen) => teapot(pen, "#8d2a2b", C.mustard),
  cup: (pen) => {
    saucer(pen);
    cup(pen, CUPS[0], -3);
  },
  tower: (pen) => {
    saucer(pen);
    [0, 1, 2, 3].forEach((i) => {
      at(
        pen.ctx,
        [0, 7, -6, 9][i],
        -3 - i * 43,
        1 - i * 0.05,
        () => {
          if (i) saucer(pen);
          cup(pen, CUPS[(i * 2 + 1) % 5], -3);
        },
        [0, 0.06, -0.09, 0.13][i],
      );
    });
  },
  clock: (pen) => {
    // Stopped at tea time, out of politeness
    pen.shape(
      [
        [-40, 0, 1],
        [40, 0, 1],
        [30, -22],
        [46, -70],
        [0, -118, 1],
        [-46, -70],
        [-30, -22],
      ],
      { fill: "#4c3350", w: 4 },
    );
    pen.shape(ellipse(0, -60, 29, 28, 11), { fill: C.bone, w: 3.4 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      pen.dot(Math.cos(a) * 22, -60 + Math.sin(a) * 21, 1.8);
    }
    pen.line(
      [
        [0, -60],
        [-15, -66],
      ],
      { w: 4, taper: 0.1 },
    );
    pen.line(
      [
        [0, -60],
        [1, -80],
      ],
      { w: 3, taper: 0.1 },
    );
  },
  candle: (pen) => {
    pen.shape(ellipse(0, -2, 34, 8, 11), { fill: "#8a6a32", w: 3 });
    pen.shape(
      [
        [-12, -4, 1],
        [12, -4, 1],
        [11, -82, 1],
        [-10, -86, 1],
      ],
      { fill: C.bone, w: 3.2 },
    );
    pen.line(
      [
        [9, -80],
        [14, -56],
        [11, -34],
      ],
      { w: 7, color: "#f6eed6", taper: 0.3 },
    );
    pen.shape(
      [
        [0, -88],
        [-9, -104],
        [2, -132, 1],
        [11, -104],
      ],
      { fill: "#f3b13d", w: 2.6, blotch: 0 },
    );
  },
  cake: (pen) => {
    pen.shape(ellipse(0, -2, 62, 12, 12), { fill: C.boneDim, w: 3.2 });
    pen.shape(
      [
        [-46, -6, 1],
        [46, -8, 1],
        [42, -58, 1],
        [-44, -52, 1],
      ],
      { fill: "#6d4a2a", w: 3.6 },
    );
    pen.shape(
      [
        [-48, -56, 1],
        [44, -62, 1],
        [46, -40],
        [30, -28],
        [22, -42],
        [6, -26],
        [-10, -40],
        [-26, -22],
        [-48, -38],
      ],
      { fill: "#c9a7a0", w: 3.2 },
    );
    pen.shape(ellipse(-2, -70, 11, 11, 8), { fill: C.blood, w: 3 });
    // Somebody already asked for a slice with a knife this big
    pen.line(
      [
        [30, -52],
        [66, -122],
      ],
      { w: 9, taper: 0.05 },
    );
    pen.line(
      [
        [30, -52],
        [66, -122],
      ],
      { w: 4.6, taper: 0.05, color: "#c9cdc4" },
    );
  },
};

const SEATING = [
  ["cup", 0.2, 0.3],
  ["pot", 0.27, -0.3],
  ["cup", 0.33, 0.52],
  ["tower", 0.4, -0.46],
  ["candle", 0.44, 0.1],
  ["cup", 0.5, 0.6],
  ["clock", 0.56, -0.42],
  ["pot2", 0.63, 0.32],
  ["cup", 0.68, -0.64],
  ["candle", 0.72, -0.1],
  ["tower", 0.77, 0.7],
  ["cake", 0.83, -0.38],
  ["cup", 0.88, 0.28],
];

const VINES = [
  // From the right wall, over the evening
  [
    19,
    [
      [1.02, 0.42],
      [0.95, 0.36],
      [0.965, 0.22],
      [0.9, 0.12],
      [0.8, 0.155],
      [0.7, 0.1],
      [0.6, 0.14],
    ],
  ],
  // Out of the ground on the left
  [
    22,
    [
      [0.0, 0.6],
      [0.05, 0.7],
      [0.035, 0.82],
      [0.12, 0.89],
      [0.22, 0.84],
      [0.33, 0.92],
      [0.45, 0.87],
    ],
  ],
  // Creeping up behind the last chair
  [
    16,
    [
      [1.02, 0.98],
      [0.95, 0.9],
      [0.965, 0.78],
      [0.92, 0.7],
      [0.945, 0.6],
    ],
  ],
  [
    13,
    [
      [0.01, 0.3],
      [0.05, 0.2],
      [0.14, 0.15],
      [0.22, 0.19],
      [0.3, 0.135],
    ],
  ],
];
const VINES_TALL = [
  [
    11,
    [
      [1.04, 0.36],
      [0.92, 0.32],
      [0.95, 0.2],
      [0.82, 0.13],
      [0.6, 0.16],
      [0.4, 0.125],
    ],
  ],
  [
    11,
    [
      [-0.04, 0.56],
      [0.08, 0.5],
      [0.05, 0.38],
      [0.15, 0.31],
      [0.1, 0.22],
    ],
  ],
];

/** A vine drawn up to `t` of its length, with thorns, and buds near the end. */
const drawVine = (pen, l, t, w) => {
  const n = Math.floor(l.length * t);
  if (n < 4) return;
  const part = l.slice(0, n);
  pen.line(part, { w, raw: true, taper: 0.6, wob: 1.6, color: "#0a0608" });
  pen.line(part, {
    w: w * 0.32,
    raw: true,
    taper: 0.6,
    wob: 1.6,
    color: "#4f3a34",
  });
  for (let i = 5; i < n - 2; i += 5) {
    const a =
      Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0]) +
      (i % 10 ? 1.15 : -1.15);
    const s = w * 1.35 * clamp((n - i) / 14);
    const [x, y] = l[i];
    const c = Math.cos(a);
    const q = Math.sin(a);
    // A thorn: wide at the stem, bent a little backwards
    pen.ctx.fillStyle = "#0a0608";
    pen.ctx.beginPath();
    pen.ctx.moveTo(x - q * w * 0.42, y + c * w * 0.42);
    pen.ctx.quadraticCurveTo(
      x + c * s * 0.4,
      y + q * s * 0.4,
      x + c * s,
      y + q * s,
    );
    pen.ctx.quadraticCurveTo(
      x + c * s * 0.3 + q * w * 0.3,
      y + q * s * 0.3 - c * w * 0.3,
      x + q * w * 0.42,
      y - c * w * 0.42,
    );
    pen.ctx.fill();
  }
  // Buds that opened the wrong way round
  if (t < 0.6) return;
  for (const i of [0.42, 0.7, 0.9]) {
    const j = Math.floor(l.length * i);
    if (j >= n - 2) continue;
    const r = w * 0.95 * clamp((t - 0.6) * 3);
    const side = i === 0.7 ? 1 : -1;
    const bx = l[j][0];
    const by = l[j][1] + side * w * 1.1;
    const o = {
      fill: "#a02c2d",
      w: Math.max(1.6, w * 0.16),
      again: 0,
      blotch: 0,
      step: 4,
    };
    pen.shape(ellipse(bx, by, r, r * 0.92, 8), o);
    pen.shape(ellipse(bx + r * 0.1, by - r * 0.1, r * 0.55, r * 0.5, 7), {
      ...o,
      fill: "#6a1a1f",
    });
  }
};

export const tea = {
  id: "tea",
  *paint(W, H, wide, res) {
    const base = plate(W, H, res);
    const { ctx } = base;
    const pen = createPen(ctx, 1409);
    const T = tablePath(W, H, wide);
    yield* paintGarden(ctx, pen, W, H, T);
    yield;
    // Chairs from the far end forward, both sides
    const seats = [0.16, 0.22, 0.29, 0.37, 0.46, 0.56, 0.68, 0.82];
    for (let i = 0; i < seats.length * 2; i++) {
      const s = i % 2 ? 1 : -1;
      const p = T(seats[i >> 1], s * 1.16);
      at(ctx, p.x + s * 26 * p.k, p.y + 30 * p.k, p.k * 1.02, () =>
        paintChair(ctx, pen, i, s),
      );
      yield;
    }
    yield* paintTable(ctx, pen, T);
    yield;
    // Evening from behind, night from everywhere else
    const far = T(0);
    yield* inBands(ctx, W, H, () => {
      ctx.globalCompositeOperation = "multiply";
      radial(ctx, far.x, lerp(far.y, H, 0.42), Math.max(W, H) * 0.86, [
        [0, "#fff6dc"],
        [0.3, "#c9ac96"],
        [0.62, "#5f4a5c"],
        [1, "#2a1f2f"],
      ]);
      ctx.globalCompositeOperation = "source-over";
      grain(ctx, 0, 0, W, H, 0.34);
    });

    // Loose things get their own little pictures so they can hop
    const things = [];
    for (const [name, v, s] of SEATING) {
      const i = things.length;
      const p = T(v, s);
      const k = p.k * 1.02;
      const r = Math.max(0.6, k * res);
      const pic = plate(270, 260, r);
      pic.ctx.translate(135, 232);
      radial(
        pic.ctx,
        0,
        2,
        70,
        [
          [0, "rgba(20,8,10,.6)"],
          [1, "rgba(20,8,10,0)"],
        ],
        1,
        0.24,
      );
      THINGS[name](createPen(pic.ctx, 1500 + i * 7));
      things.push({
        ...p,
        k,
        name,
        pic: pic.canvas,
        hop: new Spring(0, 210, 11),
        v,
        i,
      });
      yield;
    }

    // Suits on threads
    const hung = [
      [0.5, 0.2, 0.9, 0],
      [0.6, 0.3, 0.7, 1],
      [0.84, 0.17, 0.8, 2],
      [0.92, 0.33, 1, 3],
      [0.7, 0.13, 0.55, 0],
      [0.985, 0.2, 0.6, 1],
    ]
      .slice(0, wide ? 6 : 4)
      .map(([x, y, k, s], i) => {
        const size = (wide ? 34 : 25) * k;
        const pic = plate(size * 3, size * 3, res);
        const p2 = createPen(pic.ctx, 1700 + i);
        pic.ctx.translate(size * 1.5, size * 1.5);
        const card = p2.shape(
          crooked(p2, -size, -size * 1.34, size * 2, size * 2.68, 2),
          { fill: "#e6dabb", w: 2.6, edge: 0 },
        );
        pool(p2, card, { dark: "#4a3216", a: 0.4, width: 14 });
        suit(pic.ctx, s, 0, 0, size * 0.62, s % 2 ? INK : C.blood);
        return {
          x: (wide ? x : 0.12 + (x - 0.5) * 1.75) * W,
          y: (wide ? y + 0.03 : y * 0.8 + 0.04) * H,
          size,
          pic: pic.canvas,
          a: new Spring((i % 2 ? 1 : -1) * 0.06, 16, 0.7),
        };
      });
    const vines = (wide ? VINES : VINES_TALL).map(([w, pts], i) => ({
      w: wide ? w * clamp(H / 900, 0.7, 1.3) : w,
      late: i * 0.45,
      l: sample(
        pts.map(([x, y]) => [x * W, y * H]),
        false,
        7,
      ),
    }));
    let wave = 0;

    const near = (x, y, r) => (p) =>
      Math.hypot(p.x - x, p.y - 40 * p.k - y) < r;
    return {
      base: base.canvas,
      start() {
        wave = 0.001;
      },
      poke(x, y) {
        // A fist on the table: the jump travels
        for (const c of things) {
          const d = Math.hypot(c.x - x, c.y - y);
          c.kickAt = d / 1500;
          c.power = clamp(1.25 - d / 900, 0.35, 1);
        }
        for (const h of hung) h.a.kick((h.x > x ? 1 : -1) * 1.5);
      },
      move(x, y, dx) {
        for (const c of things)
          if (Math.abs(c.hop.vel) < 40 && near(x, y, 52 * c.k + 12)(c))
            c.hop.kick(-240);
        for (const h of hung)
          if (Math.hypot(h.x - x, h.y - y) < h.size * 1.5)
            h.a.kick(clamp(-dx * 0.05, -0.8, 0.8));
      },
      live(g, t, dt, still, age) {
        if (wave && age > 0.75) {
          wave = 0;
          if (!still)
            for (const c of things) {
              c.kickAt = 0.1 + (1 - c.v) * 0.7;
              c.power = 0.7;
            }
        }
        for (const h of hung) {
          if (!still) {
            h.a.kick(noise(t * 0.4 + h.x) * 0.16 * dt * 8);
            h.a.step(dt);
          }
          g.save();
          g.translate(h.x, -20);
          g.rotate(still ? 0.04 : h.a.v);
          g.strokeStyle = "#c2352f";
          g.lineWidth = 1.7;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(0, h.y - h.size * 1.2);
          g.stroke();
          g.drawImage(
            h.pic,
            -h.size * 1.5,
            h.y - h.size * 1.5,
            h.size * 3,
            h.size * 3,
          );
          g.restore();
        }
        for (const c of things) {
          if (c.kickAt > 0) {
            c.kickAt -= dt;
            if (c.kickAt <= 0) c.hop.kick(-560 * c.power);
          }
          if (!still) c.hop.step(dt);
          // Nothing sinks into the table: the spring only lifts
          const up = Math.min(0, c.hop.v);
          const squash = clamp(c.hop.v * 0.012, 0, 0.09);
          g.save();
          g.translate(c.x, c.y + up * c.k * 1.6);
          g.rotate(
            clamp(c.hop.vel * 0.00022, -0.12, 0.12) * (c.i % 2 ? 1 : -1),
          );
          g.scale(c.k * (1 + squash), c.k * (1 - squash));
          g.drawImage(c.pic, -135, -232, 270, 260);
          if (c.name === "candle") {
            const f = still ? 0.8 : 0.7 + 0.3 * noise(t * 6 + c.i * 9);
            g.globalCompositeOperation = "screen";
            g.globalAlpha = f;
            const w = g.createRadialGradient(0, -108, 2, 0, -108, 120);
            w.addColorStop(0, "rgba(255,196,96,.75)");
            w.addColorStop(1, "rgba(255,160,70,0)");
            g.fillStyle = w;
            g.fillRect(-130, -230, 260, 240);
          } else if (c.name === "cup" && !still) {
            // Steam
            g.strokeStyle = "#f3e9cf";
            g.lineWidth = 3;
            g.lineCap = "round";
            for (const o of [-8, 8]) {
              g.globalAlpha = 0.2 + 0.1 * noise(t + c.i + o);
              g.beginPath();
              for (let q = 0; q <= 6; q++) {
                const sy = -58 - q * 11;
                const sx =
                  o + Math.sin(t * 1.6 + q * 0.8 + c.i * 2 + o) * q * 1.7;
                if (q) g.lineTo(sx, sy);
                else g.moveTo(sx, sy);
              }
              g.stroke();
            }
          }
          g.restore();
        }
        // The garden comes in last
        for (const v of vines) {
          const grow = still ? 1 : clamp((age - 0.6 - v.late) / 3);
          drawVine(createPen(g, 1801), v.l, 1 - (1 - grow) ** 2.4, v.w);
        }
      },
    };
  },
};
