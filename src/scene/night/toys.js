import { clamp, easeOut, noise, rng, TAU } from "../math";
import { suit } from "../shapes";
import { createPen, ellipse, INK, sample, trace } from "./ink";
import { NIGHT as C } from "./room";

/*
  Everything in the room that moves, painted once in its own units. live.js
  turns these into sprites and puts them in place every frame.
*/

/* --------------------------------------------------------------- curtains */

// Outline of the gathered curtains by height, [y, left edge, right edge], in
// the units of `paintCurtain`. A drawn curtain starts from these edges.
export const GATHERED = {
  L: [
    [0, -6, 66],
    [90, -14, 58],
    [176, -24, 34],
    [240, -23, 14],
    [268, -22, 10],
    [330, -32, 22],
    [402, -34, 34],
    [424, -34, 20],
  ],
  R: [
    [0, -62, 6],
    [90, -50, 16],
    [170, -38, 20],
    [236, -32, 28],
    [290, -24, 14],
  ],
};

export const DRAPE = {
  L: { w: 158, h: 428, seed: 47 },
  R: { w: 156, h: 300, seed: 61 },
};

/**
 * A curtain let loose and pulled flat. The right one lost its lower half long
 * ago, so a strip of moon always gets in.
 */
export const paintDrape = (ctx, side) => {
  const { w, h, seed } = DRAPE[side];
  const pen = createPen(ctx, seed + 9);
  const long = side === "L";
  const hem = [];
  const n = 11;
  for (let i = 0; i <= n; i++) {
    const deep = i % 2 ? 0 : (long ? 14 : 34) * (0.4 + pen.r() * 0.6);
    hem.push([w - 2 - (i / n) * (w - 4), h - 6 - deep, 1]);
  }
  const poly = pen.shape(
    [[2, 0, 1], [w - 2, 0, 1], [w - 1, h * 0.5], ...hem, [1, h * 0.5]],
    { fill: C.blood, w: 3.2, edge: 0.3 },
  );
  pen.inside(poly, () => {
    for (let i = 0; i < 9; i++) {
      const x = 10 + i * ((w - 14) / 8.6);
      const p = [
        [x, 0],
        [x + 4 * noise(i * 3.1), h * 0.34],
        [x + 7 * noise(i * 1.7 + 4), h * 0.7],
        [x + 5 * noise(i * 2.3 + 8), h],
      ];
      pen.line(p, {
        w: 8,
        color: C.bloodDark,
        alpha: 0.75,
        taper: 0.08,
        wob: 2,
      });
      pen.line(
        p.map(([a, b]) => [a + 6, b]),
        { w: 2.6, color: C.bloodLight, alpha: 0.6, taper: 0.3, wob: 2 },
      );
      pen.line(p, { w: 1.7, taper: 0.2, wob: 2 });
    }
  });
  pen.hatch(poly, {
    angle: 1.1,
    gap: 8,
    w: 1.1,
    alpha: 0.45,
    len: 26,
    d: (_x, y) => (y < 50 ? 0.9 : y > h * 0.7 ? 0.6 : 0.15),
  });
  // Embroidered by hand, one suit each: spade on the left, heart on the right.
  const cx = w * 0.52;
  const cy = h * (long ? 0.42 : 0.44);
  const mark = long
    ? [
        [0, -40, 1],
        [16, -16],
        [33, 6],
        [18, 22],
        [4, 12, 1],
        [13, 36, 1],
        [-13, 36, 1],
        [-4, 12, 1],
        [-18, 22],
        [-33, 6],
        [-16, -16],
      ]
    : [
        [0, 36, 1],
        [-22, 12],
        [-33, -10],
        [-18, -27],
        [0, -12, 1],
        [18, -27],
        [33, -10],
        [22, 12],
      ];
  pen.stitches(
    mark.map(([a, b, c]) => [cx + a, cy + b, c]),
    {
      closed: true,
      gap: 10,
      len: 8,
      w: 4.2,
      color: "#eebf57",
      slant: Math.PI / 2,
      holes: false,
    },
  );
  if (long)
    pen.patch(
      [
        [w * 0.16, h * 0.74, 1],
        [w * 0.36, h * 0.725, 1],
        [w * 0.4, h * 0.81, 1],
        [w * 0.18, h * 0.82, 1],
      ],
      { fill: "#3d5a50", ink2: C.bone, print: "dots" },
    );
};

/* ---------------------------------------------------------- jack in the box */

/** The striped box, origin at the middle of its base. */
export const paintBox = (ctx) => {
  const pen = createPen(ctx, 151);
  // The dark mouth, seen when the lid is up
  pen.shape(
    [
      [-46, -47, 1],
      [46, -49, 1],
      [43, -54, 1],
      [-43, -52, 1],
    ],
    { fill: "#120b0f", w: 1.8, again: 0, edge: 0, blotch: 0 },
  );
  const box = pen.shape(
    [
      [-43, 1, 1],
      [43, -1, 1],
      [47, -49, 1],
      [-47, -47, 1],
    ],
    { fill: "#39554b", w: 2.8 },
  );
  pen.inside(box, () => {
    for (let x = -49; x < 51; x += 16)
      pen.line(
        [
          [x, 3],
          [x + 8, -53],
        ],
        { w: 5, color: C.bone, alpha: 0.55, taper: 0, wob: 0.8 },
      );
  });
  pen.shape(ellipse(0, -25, 13, 13, 9), { fill: C.blood, w: 2.2 });
  pen.line(
    [
      [-6, -25],
      [6, -25],
    ],
    { w: 2, color: C.bone },
  );
  pen.line(
    [
      [0, -31],
      [0, -19],
    ],
    { w: 2, color: C.bone },
  );
  pen.line(
    [
      [45, -27],
      [62, -29],
    ],
    { w: 3.4, taper: 0 },
  );
};

/** The lid, origin at its hinge; it is hung mirrored, hinge to the right. */
export const paintLid = (ctx) => {
  const pen = createPen(ctx, 157);
  pen.shape(
    [
      [-3, 1, 1],
      [97, -1, 1],
      [98, -8, 1],
      [-4, -6, 1],
    ],
    { fill: "#4a6a5d", w: 2.4, again: 0, blotch: 0 },
  );
  pen.dot(93, 0, 2.6, C.mustard);
};

/* ------------------------------------------------------------------- cards */

export const CARD = { w: 32, h: 45 };
const PIPS = [
  [[0, 0, 11]],
  [[0, 0, 11]],
  [
    [0, -11, 6],
    [0, 0, 6],
    [0, 11, 6],
  ],
  [
    [-5, -9, 6],
    [5, 9, 6],
  ],
  [
    [-6, -9, 5],
    [6, -9, 5],
    [-6, 9, 5],
    [6, 9, 5],
  ],
];
const SUITS = [0, 1, 2, 3, 1];
export const FACES = PIPS.length;

const cardShape = (pen, fill) => {
  const { w, h } = CARD;
  return pen.shape(
    [
      [-w / 2, -h / 2 + 3],
      [-w / 2 + 3, -h / 2],
      [w / 2 - 3, -h / 2 + 0.6],
      [w / 2, -h / 2 + 4],
      [w / 2 - 0.8, h / 2 - 3],
      [w / 2 - 4, h / 2],
      [-w / 2 + 3, h / 2 - 0.6],
      [-w / 2 + 0.4, h / 2 - 4],
    ],
    { fill, w: 2.2, step: 4, again: 0, edge: 0.22, blotch: 0.08 },
  );
};

/** A playing card, centred. Face 0..4, or -1 for its back. */
export const paintCard = (ctx, face) => {
  const pen = createPen(ctx, 170 + face);
  const { w, h } = CARD;
  if (face < 0) {
    cardShape(pen, C.bone);
    const inner = [
      [-w / 2 + 4, -h / 2 + 4, 1],
      [w / 2 - 4, -h / 2 + 4, 1],
      [w / 2 - 4, h / 2 - 4, 1],
      [-w / 2 + 4, h / 2 - 4, 1],
    ];
    const p = sample(inner, true, 6);
    trace(ctx, p);
    ctx.fillStyle = C.blood;
    ctx.fill();
    pen.inside(p, () => {
      for (let i = -5; i < 6; i++)
        for (const d of [-1, 1])
          pen.line(
            [
              [i * 6 - 24 * d, -24],
              [i * 6 + 24 * d, 24],
            ],
            { w: 1.1, color: "#d9b98a", alpha: 0.7, taper: 0, wob: 0.3 },
          );
    });
    return;
  }
  cardShape(pen, "#f1e8cf");
  const s = SUITS[face];
  const col = s % 2 ? INK : C.blood;
  for (const [x, y, r] of PIPS[face]) suit(ctx, s, x, y, r, col);
  suit(ctx, s, -w / 2 + 5.6, -h / 2 + 7, 2.8, col);
  suit(ctx, s, w / 2 - 5.6, h / 2 - 7, 2.8, col);
};

/* -------------------------------------------------------------- the others */

/** The flower of the gramophone, origin where it joins the neck. */
export const paintFlower = (ctx) => {
  const pen = createPen(ctx, 91);
  const cone = [
    [8, 7, 1],
    [-14, 13],
    [-36, 28],
    [-62, 50, 1],
    [-76, 0],
    [-60, -52, 1],
    [-34, -26],
    [-14, -9],
    [8, -7, 1],
  ];
  const cp = pen.shape(cone, { fill: "#93555a", w: 3.2, blotch: 0 });
  pen.inside(cp, () => {
    for (const v of [-0.7, -0.25, 0.2, 0.65])
      pen.line(
        [
          [2, v * 6],
          [-30, v * 24],
          [-66, v * 54],
        ],
        { w: 2, color: "#5a2a33", wob: 0.6, taper: 0.2 },
      );
  });
  const petals = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    const r = i % 2 ? 1 : 1.24;
    petals.push([
      -64 + Math.cos(a) * 21 * r,
      Math.sin(a) * 52 * r,
      i % 2 ? 0 : 1,
    ]);
  }
  pen.shape(petals, { fill: "#c08a84", w: 3, blotch: 0 });
  const throat = sample(ellipse(-63, 0, 15, 40, 12), true, 5);
  trace(ctx, throat);
  const g = ctx.createRadialGradient(-60, 0, 3, -62, 0, 42);
  g.addColorStop(0, "#130609");
  g.addColorStop(0.55, C.bloodDark);
  g.addColorStop(1, "#a4504a");
  ctx.fillStyle = g;
  ctx.fill();
  pen.line(throat, { w: 2, closed: true, raw: true, wob: 0.6 });
};

export const BALL_R = 23;

/** The patched ball, centred. */
export const paintBall = (ctx) => {
  const pen = createPen(ctx, 77);
  const r = BALL_R;
  const p = pen.shape(ellipse(0, 0, r, r, 10), {
    fill: C.bone,
    w: 2.8,
    blotch: 0,
    off: 0,
  });
  pen.inside(p, () => {
    for (const a of [0, TAU / 3, (TAU / 3) * 2]) {
      const wedge = [
        [0, 0, 1],
        [Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, 1],
        [Math.cos(a + 1.05) * r * 1.3, Math.sin(a + 1.05) * r * 1.3, 1],
      ];
      trace(ctx, sample(wedge, true, 8));
      ctx.fillStyle = C.blood;
      ctx.fill();
      for (const b of [a, a + 1.05])
        pen.line(
          [
            [0, 0],
            [Math.cos(b) * r, Math.sin(b) * r],
          ],
          { w: 1.8 },
        );
    }
  });
  pen.stitches(
    [
      [-r * 0.8, r * 0.2],
      [0, r * 0.45],
      [r * 0.8, r * 0.2],
    ],
    { gap: 6, len: 6, w: 1.3, holes: false },
  );
};

/** One rod of the television's antenna, bent by someone angry at it. */
export const paintRodOf = (ctx, side) => {
  const pen = createPen(ctx, 160 + side);
  const pts =
    side < 0
      ? [
          [-8, -382],
          [-34, -410, 1],
          [-30, -424, 1],
          [-70, -446],
        ]
      : [
          [4, -382],
          [22, -416],
          [18, -432, 1],
          [58, -458],
        ];
  const rod = pts.map(([x, y, c]) => [x + 2, y + 382, c]);
  pen.line(rod, { w: 3.2, taper: 0.04, wob: 0.7 });
  const [x, y] = rod[rod.length - 1];
  pen.dot(x, y, 5);
};

/** A petal of the wallpaper flower, its root at the origin, pointing up. */
export const paintPetal = (ctx) => {
  const pen = createPen(ctx, 181);
  pen.shape(
    [
      [0, 0, 1],
      [-8, -9],
      [-6, -21],
      [0, -28, 1],
      [6, -21],
      [8, -9],
    ],
    { fill: "#86a28a", w: 1.8, again: 0, blotch: 0, edge: 0.4, step: 4 },
  );
  pen.line(
    [
      [0, -3],
      [0.6, -21],
    ],
    { w: 1.2, color: "#3e5a4c", wob: 0.3 },
  );
};

/** What the bud was hiding. */
export const paintBloomSuit = (ctx, i) => {
  const r = 11;
  ctx.lineJoin = "round";
  ctx.save();
  suit(ctx, i, 0, 0, r, i % 2 ? "#191214" : "#b0332f");
  ctx.strokeStyle = C.bone;
  ctx.lineWidth = 3.4;
  ctx.globalCompositeOperation = "destination-over";
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();
};

/** A flame frozen at one of its shapes, burning up from the origin. */
export const paintFlame = (ctx, i) => {
  const pen = createPen(ctx, i);
  pen.shape(
    [
      [0, -26, 1],
      [6, -9],
      [4, 6],
      [-4, 6],
      [-6, -8],
    ],
    { fill: "#fff0b8", w: 1.6, ink: "#a8541f", blotch: 0, edge: 0, step: 4 },
  );
};

/** The stub that lights your way once the lamp is out, wick at the origin. */
export const paintStub = (ctx) => {
  const pen = createPen(ctx, 191);
  pen.shape(
    [
      [-6, 4, 1],
      [-2, 1],
      [6, 3, 1],
      [6, 18],
      [7, 27, 1],
      [-7, 27, 1],
      [-6, 15],
    ],
    { fill: C.bone, w: 2, again: 0, step: 4 },
  );
  pen.line(
    [
      [3, 4],
      [4.4, 11],
      [3.6, 15],
    ],
    { w: 2, color: "#fff7df", taper: 0.2, wob: 0.2 },
  );
  pen.line(
    [
      [0, 3],
      [0.4, -3],
    ],
    { w: 1.6, taper: 0, wob: 0 },
  );
  pen.shape(
    [
      [-13, 26, 1],
      [13, 26, 1],
      [9, 32, 1],
      [-9, 32, 1],
    ],
    { fill: C.mustard, w: 2, again: 0, blotch: 0 },
  );
};

/** Long scratchy cloud, `w` half wide, centred. */
export const paintCloud = (ctx, i, w) => {
  const pen = createPen(ctx, 60 + i);
  for (let j = 0; j < 5; j++)
    pen.line(
      [
        [-w * 0.5 + j * 14, j * 5],
        [0, j * 5 - 7],
        [w * 0.5 - j * 17, j * 5 + 2],
      ],
      { w: 7 - j, color: "#1d2b2c", alpha: 0.5, wob: 2.4, taper: 0.5, step: 9 },
    );
};

/* ------------------------------------------------- drawn fresh every frame */

/** Opens a wallpaper bud: `open` runs 0..1 and may overshoot. */
export const bloom = (ctx, s, m, open) => {
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(m.k, m.k);
  const o = clamp(open, 0, 1.25);
  for (let i = 0; i < 6; i++) {
    // Petals start folded upright over the bud and fall open around it.
    const rest = ((i - 2.5) / 6) * TAU;
    ctx.save();
    ctx.rotate(rest * clamp(o * 1.15) + Math.sin(i * 2.1) * 0.08 * o);
    const k = 0.45 + 0.55 * easeOut(o);
    ctx.scale(k, k * (0.9 + 0.1 * o));
    s.petal.draw(ctx);
    ctx.restore();
  }
  const k = clamp((o - 0.3) / 0.7, 0, 1.3) * 1.05;
  if (k > 0.02) {
    ctx.rotate((1 - k) * 1.2 + 0.05);
    ctx.scale(k, k);
    s.suits[m.seed % 4].draw(ctx);
  }
  ctx.restore();
};

/**
 * The spring with its hand of cards, drawn from the mouth of the box.
 * `ext` is its length 0..1.3, `bend` how far the head leans, in radians.
 */
export const drawJack = (ctx, s, ext, bend) => {
  if (ext < 0.03) return;
  const len = 74 * ext;
  // The axis is an arc, so a heavy head hangs over.
  const at = (v) => {
    const a = bend * v;
    const q = Math.abs(bend) < 0.01 ? 0 : (1 - Math.cos(a)) / bend;
    const p = Math.abs(bend) < 0.01 ? v : Math.sin(a) / bend;
    return [q * len, -p * len, a];
  };
  const turns = 6;
  const steps = turns * 12;
  for (const [w, col] of [
    [4.6, INK],
    [2.2, "#b9ac8c"],
  ]) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const v = i / steps;
      const [x, y, a] = at(v);
      const ph = v * turns * TAU;
      const rx = 11 - 3 * v;
      const lx = Math.cos(ph) * rx;
      const ly = Math.sin(ph) * 3.2;
      const px = x + lx * Math.cos(a) - ly * Math.sin(a);
      const py = y + lx * Math.sin(a) + ly * Math.cos(a);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.lineJoin = "round";
    ctx.lineWidth = w;
    ctx.strokeStyle = col;
    ctx.stroke();
  }
  const [x, y, a] = at(1);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  // Folded, the hand of cards sinks into the box with its spring.
  const tuck = clamp(ext * 2.6);
  ctx.scale(tuck, tuck);
  const fan = 0.34 + 0.12 * clamp(ext - 0.8, -0.5, 0.5);
  for (const [i, f] of [
    [-1, 2],
    [1, 1],
    [0, 0],
  ]) {
    ctx.save();
    ctx.rotate(i * fan);
    ctx.translate(i * 3, -17);
    s.cards[f].draw(ctx);
    ctx.restore();
  }
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 4.4, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = C.mustard;
  ctx.beginPath();
  ctx.ellipse(0, -0.6, 8, 3, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
};

/** A handle on a sideways axle: turning it, we only see it rise and fall. */
export const drawCrank = (ctx, x, y, reach, angle, knob) => {
  const h = Math.cos(angle) * reach;
  const near = Math.sin(angle);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 1, y + h);
  ctx.lineTo(x + 11, y + h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.4;
  ctx.stroke();
  ctx.strokeStyle = "#8a7343";
  ctx.lineWidth = 2;
  ctx.stroke();
  const r = 5 + near * 0.8;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x + 12, y + h, r + 1.3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = knob;
  ctx.beginPath();
  ctx.arc(x + 12, y + h, r - 0.4, 0, TAU);
  ctx.fill();
};

/** Smoke off a wick that has just gone out; `age` in seconds. */
export const drawSmoke = (ctx, x, y, k, age, t) => {
  const life = clamp(1 - age / 2.6);
  if (life <= 0) return;
  const pen = createPen(ctx, 7);
  const rise = 26 + 92 * easeOut(age / 2.2);
  const start = Math.max(0, age - 0.7) * 34;
  const pts = [];
  for (let i = 0; i <= 9; i++) {
    const v = i / 9;
    const h = start + (rise - start) * v;
    pts.push([
      x + Math.sin(h * 0.075 - t * 3.2) * (2 + h * 0.13) * k,
      y - h * k,
    ]);
  }
  pen.line(pts, {
    w: 5 * k,
    color: "#cfc4b2",
    alpha: 0.55 * life,
    wob: 1.4,
    taper: 0.45,
  });
  pen.line(
    pts.map(([a, b], i) => [a + (i - 3) * 1.4 * k, b + 4 * k]),
    { w: 2.4 * k, color: "#cfc4b2", alpha: 0.4 * life, wob: 2, taper: 0.5 },
  );
};

/** Short strokes around something that has just been struck. */
export const drawDing = (ctx, x, y, r, life, seed, color = C.moon) => {
  if (life <= 0) return;
  const q = rng(seed);
  const pen = createPen(ctx, seed);
  const push = easeOut(1 - life) * 16;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + q() * 0.3;
    const r0 = r + push + q() * 4;
    const r1 = r0 + (8 + q() * 9) * life;
    pen.line(
      [
        [x + Math.cos(a) * r0, y + Math.sin(a) * r0],
        [x + Math.cos(a) * r1, y + Math.sin(a) * r1],
      ],
      { w: 3.4, color, alpha: clamp(life * 1.6), taper: 0.35, wob: 0.4 },
    );
  }
};
