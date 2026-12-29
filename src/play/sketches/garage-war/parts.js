import { TAU } from "../../../scene/math";
import { createPen, ellipse, INK, sample } from "../../../scene/night/ink";
import { NIGHT } from "../../../scene/night/room";
import { suit } from "../../../scene/shapes";
import { makeSprite } from "../../../scene/sprite";

/*
  Everything that can lie on the bench.

  Each part is drawn upright, the way its socket wants it, centred on (0, 0),
  in the same units as the car.
    type   which socket takes it; null fits nowhere
    mass   divides the impulse: heavy parts need a longer pull
    hw,hh  half size, so a turned part still rests on the bench
    round  any angle is the right angle
*/

const C = NIGHT;
const METAL = "#7b7672";
const RUBBER = "#2c2629";
const BLUE = "#3f5b78";
const GLASS = "#7fa09a";

const tyre = (pen, r, rim) => {
  const lump = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU;
    const k = r * (1 + (pen.r() - 0.5) * 0.045);
    return [Math.cos(a) * k, Math.sin(a) * k];
  });
  pen.shape(lump, { fill: RUBBER, w: 3.2, edge: 0.5 });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + pen.r() * 0.08;
    pen.line(
      [
        [Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88],
        [Math.cos(a + 0.09) * r * 0.99, Math.sin(a + 0.09) * r * 0.99],
      ],
      { w: 2, wob: 0.2, taper: 0.1 },
    );
  }
  // A worn highlight on the shoulder of the rubber
  pen.line(
    Array.from({ length: 6 }, (_, i) => {
      const a = -2.7 + i * 0.26;
      return [Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82];
    }),
    { w: 2.2, color: "#6b6065", alpha: 0.8, taper: 0.4 },
  );
  pen.shape(ellipse(0, 0, rim, rim, 12), { fill: "#171214", w: 2.4 });
};

const bigWheel = (pen) => {
  tyre(pen, 44, 29);
  pen.shape(ellipse(0, 0, 26, 26, 12), { fill: C.bone, w: 2, edge: 0.3 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.2;
    pen.line(
      [
        [Math.cos(a) * 8, Math.sin(a) * 8],
        [Math.cos(a) * 24, Math.sin(a) * 24],
      ],
      { w: 5, color: C.blood, taper: 0, wob: 0.6 },
    );
    pen.line(
      [
        [Math.cos(a + 0.13) * 9, Math.sin(a + 0.13) * 9],
        [Math.cos(a + 0.1) * 24, Math.sin(a + 0.1) * 24],
      ],
      { w: 1.3, taper: 0.2, wob: 0.6 },
    );
  }
  pen.shape(ellipse(0, 0, 9, 9, 8), { fill: C.mustard, w: 2.4 });
  pen.dot(1, 0, 2.6);
};

const smallWheel = (pen) => {
  tyre(pen, 34, 23);
  pen.shape(ellipse(0, 0, 20, 20, 10), { fill: BLUE, w: 2, edge: 0.35 });
  const star = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU - Math.PI / 2;
    const r = i % 2 ? 7 : 18;
    return [Math.cos(a) * r, Math.sin(a) * r, 1];
  });
  pen.shape(star, { fill: C.boneDim, w: 1.9, again: 0 });
  pen.shape(ellipse(0, 0, 5, 5, 7), { fill: "#1c1519", w: 1.8, blotch: 0 });
};

/** Somebody lost a wheel and had a clock to spare. */
const clockWheel = (pen) => {
  tyre(pen, 38, 31);
  pen.shape(ellipse(0, 0, 28, 28, 12), { fill: C.bone, w: 2.2, edge: 0.25 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const long = i % 3 === 0 ? 7 : 4;
    pen.line(
      [
        [Math.cos(a) * 25, Math.sin(a) * 25],
        [Math.cos(a) * (25 - long), Math.sin(a) * (25 - long)],
      ],
      { w: i % 3 ? 1.6 : 3, taper: 0, wob: 0.2 },
    );
  }
  pen.line(
    [
      [2, 3],
      [-9, -16],
    ],
    { w: 3.2, wob: 0.4, taper: 0.1 },
  );
  pen.line(
    [
      [-3, 2],
      [18, -6],
    ],
    { w: 2.4, wob: 0.4, taper: 0.1 },
  );
  pen.dot(0, 0, 4, C.blood);
};

const engine = (pen) => {
  // Oil pan, so "down" is easy to read
  pen.shape(
    [
      [-30, 20, 1],
      [30, 18, 1],
      [20, 40, 1],
      [-18, 42, 1],
    ],
    { fill: "#2a2529", w: 2.6 },
  );
  const block = pen.shape(
    [
      [-37, -10, 1],
      [35, -13, 1],
      [38, 24, 1],
      [-34, 27, 1],
    ],
    { fill: BLUE, w: 3 },
  );
  pen.hatch(block, { angle: 1.2, gap: 7, len: 14, alpha: 0.35 });
  // Two pots with fins, and the stubs they breathe through
  for (const x of [-20, 14]) {
    pen.shape(
      [
        [x - 4, -40, 1],
        [x + 5, -41, 1],
        [x + 5, -30, 1],
        [x - 5, -30, 1],
      ],
      { fill: "#1c1519", w: 2.2, again: 0 },
    );
    const pot = [
      [x - 14, -32, 1],
      [x + 13, -34, 1],
      [x + 15, -11, 1],
      [x - 13, -10, 1],
    ];
    pen.shape(pot, { fill: "#a49b87", w: 2.6 });
    for (let y = -28; y < -12; y += 5)
      pen.line(
        [
          [x - 15, y],
          [x + 16, y - 1],
        ],
        { w: 2, taper: 0.05, wob: 0.5 },
      );
  }
  // Fan belt
  pen.shape(ellipse(-12, 9, 13, 13, 10), { fill: C.mustard, w: 2.6 });
  pen.shape(ellipse(20, 6, 7, 7, 8), { fill: C.mustard, w: 2.2 });
  pen.line(
    [
      [-14, -4],
      [21, -1],
    ],
    { w: 2.6, taper: 0, wob: 0.5 },
  );
  pen.line(
    [
      [-10, 22],
      [20, 13],
    ],
    { w: 2.6, taper: 0, wob: 0.5 },
  );
  pen.dot(-12, 9, 4);
  pen.dot(20, 6, 2.4);
  pen.stitches(
    [
      [30, -12],
      [31, 22],
    ],
    { gap: 7, len: 11, w: 1.7, color: C.bloodLight },
  );
};

const DOOR = [
  [-43, -4, 1],
  [43, -9, 1],
  [46, 26],
  [39, 57, 1],
  [-39, 55, 1],
  [-46, 22],
];
const door = (paint) => (pen) => {
  const frame = [
    [-43, -2, 1],
    [-34, -54, 1],
    [-6, -59],
    [24, -57, 1],
    [43, -7, 1],
  ];
  pen.shape(frame, { fill: paint.fill, w: 3 });
  const glass = pen.shape(
    [
      [-34, -9, 1],
      [-27, -47, 1],
      [19, -50, 1],
      [32, -13, 1],
    ],
    { fill: GLASS, w: 2.4, edge: 0.4 },
  );
  pen.inside(glass, () => {
    for (const [x, w] of [
      [-12, 6],
      [2, 3],
    ])
      pen.line(
        [
          [x + 14, -52],
          [x - 8, -6],
        ],
        { w, color: "#dfe9d6", alpha: 0.55, taper: 0, wob: 0.6 },
      );
  });
  const panel = pen.shape(DOOR, { fill: paint.fill, w: 3.2 });
  paint.trim(pen, panel);
  // Handle on the side that opens
  pen.shape(
    [
      [-35, 6, 1],
      [-15, 4, 1],
      [-14, 10, 1],
      [-34, 12, 1],
    ],
    { fill: C.mustard, w: 2.2, again: 0 },
  );
};

const redDoor = door({
  fill: "#9a3130",
  trim(pen, panel) {
    pen.line(
      [
        [-40, 36],
        [0, 39],
        [42, 35],
      ],
      { w: 3, color: C.bone, alpha: 0.85, taper: 0.05 },
    );
    pen.patch(
      [
        [6, 14, 1],
        [30, 11, 1],
        [33, 31, 1],
        [9, 34, 1],
      ],
      { fill: "#2f5a52", print: "dots", ink2: C.bone, w: 1.8 },
    );
    pen.stitches(
      [
        [6, 14],
        [30, 11],
        [33, 31],
        [9, 34],
      ],
      { gap: 8, len: 7, w: 1.4, closed: true },
    );
    pen.hatch(panel, {
      angle: 1.1,
      gap: 7,
      len: 14,
      alpha: 0.4,
      d: (_, y) => (y > 42 ? 0.8 : 0.06),
    });
  },
});

const taxiDoor = door({
  fill: "#c8973a",
  trim(pen, panel) {
    pen.inside(panel, () => {
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 2; j++) {
          const x = -46 + i * 10.5;
          const y = 22 + j * 10;
          pen.shape(
            [
              [x, y, 1],
              [x + 10, y, 1],
              [x + 10, y + 10, 1],
              [x, y + 10, 1],
            ],
            {
              fill: (i + j) % 2 ? INK : C.bone,
              w: 0.8,
              again: 0,
              blotch: 0,
              edge: 0.1,
            },
          );
        }
    });
    pen.line(DOOR, { w: 3, closed: true });
  },
});

const lamp = (pen) => {
  pen.shape(
    [
      [-34, -5, 1],
      [-12, -7, 1],
      [-12, 8, 1],
      [-33, 7, 1],
    ],
    { fill: "#2f272c", w: 2.4 },
  );
  pen.dot(-27, 1, 3, C.mustard);
  const bowl = pen.shape(
    [
      [-20, -4],
      [-12, -17],
      [14, -27, 1],
      [18, 26, 1],
      [-11, 18],
      [-20, 6],
    ],
    { fill: "#b98a35", w: 3 },
  );
  pen.hatch(bowl, {
    angle: 0.3,
    gap: 5,
    len: 12,
    alpha: 0.5,
    d: (_, y) => (y > 6 ? 0.9 : 0.05),
  });
  pen.shape(ellipse(17, 0, 9, 27, 12), { fill: C.moon, w: 2.8, edge: 0.2 });
  pen.line(
    [
      [13, -14],
      [12, 4],
    ],
    { w: 2.4, color: "#fffbe6", taper: 0.3 },
  );
  pen.line(
    [
      [17, -26],
      [19, 0],
      [17, 26],
    ],
    { w: 1.4, alpha: 0.6 },
  );
};

const pipe = (pen) => {
  const tube = pen.shape(
    [
      [-8, -40, 1],
      [9, -42, 1],
      [10, 12],
      [16, 28],
      [32, 32, 1],
      [31, 48, 1],
      [8, 47],
      [-7, 30],
    ],
    { fill: METAL, w: 3 },
  );
  pen.hatch(tube, {
    angle: 1.5,
    gap: 4,
    len: 16,
    alpha: 0.5,
    d: (x, y) => (x > 4 && y < 30 ? 0.8 : 0.08),
  });
  // Heat shield with holes, a flared mouth and its lid
  pen.shape(
    [
      [-13, -20, 1],
      [14, -22, 1],
      [15, 8, 1],
      [-12, 10, 1],
    ],
    { fill: "#a49b87", w: 2.4 },
  );
  for (const [x, y] of [
    [-5, -14],
    [6, -15],
    [-5, -5],
    [7, -6],
    [-4, 4],
    [7, 3],
  ])
    pen.dot(x, y, 2.6);
  pen.shape(
    [
      [-14, -50, 1],
      [14, -53, 1],
      [10, -39, 1],
      [-9, -37, 1],
    ],
    { fill: "#3a3337", w: 2.6 },
  );
  pen.line(
    [
      [-14, -52],
      [2, -61],
      [13, -66],
    ],
    { w: 5, taper: 0.05 },
  );
  pen.stitches(
    [
      [-7, 14],
      [10, 16],
    ],
    { gap: 6, len: 9, w: 1.6, color: C.bloodLight },
  );
};

const key = (pen) => {
  pen.shape(
    [
      [-16, -6, 1],
      [40, -5, 1],
      [40, 6, 1],
      [-16, 6, 1],
    ],
    { fill: "#a87b2c", w: 2.8 },
  );
  for (const y of [-19, 19]) {
    pen.shape(ellipse(-27, y, 21, 17, 11, y > 0 ? -0.3 : 0.3), {
      fill: C.mustard,
      w: 3,
    });
    pen.shape(ellipse(-28, y * 1.05, 9, 7, 9), {
      fill: "#1a1316",
      w: 2,
      blotch: 0,
      again: 0,
    });
  }
  pen.shape(ellipse(-13, 0, 8, 9, 8), { fill: C.mustard, w: 2.6 });
  pen.shape(
    [
      [30, -9, 1],
      [43, -9, 1],
      [43, 9, 1],
      [30, 9, 1],
    ],
    { fill: "#8a6424", w: 2.4 },
  );
  pen.line(
    [
      [-40, -28],
      [-30, -34],
      [-18, -31],
    ],
    { w: 2, color: "#f3d68c", alpha: 0.9 },
  );
};

const teapot = (pen) => {
  pen.line(
    [
      [-22, -8],
      [-42, -14],
      [-46, 8],
      [-24, 16],
    ],
    { w: 9, taper: 0 },
  );
  pen.line(
    [
      [-22, -8],
      [-42, -14],
      [-46, 8],
      [-24, 16],
    ],
    { w: 4.6, taper: 0, color: C.bone },
  );
  pen.shape(
    [
      [20, 10, 1],
      [36, -2],
      [40, -20, 1],
      [48, -21, 1],
      [46, 4],
      [24, 24, 1],
    ],
    { fill: C.bone, w: 2.8 },
  );
  pen.shape(ellipse(0, 6, 30, 24, 12), { fill: C.bone, w: 3 });
  pen.shape(
    [
      [-17, -14, 1],
      [0, -24],
      [17, -15, 1],
    ],
    { fill: "#c9b88f", w: 2.6 },
  );
  pen.dot(0, -26, 4, C.blood);
  suit(pen.ctx, 0, -2, 6, 10, C.blood);
  pen.line(
    [
      [14, -8],
      [19, 2],
      [13, 10],
      [20, 20],
    ],
    { w: 1.8 },
  );
};

const boot = (pen) => {
  const b = pen.shape(
    [
      [-24, -42, 1],
      [6, -44, 1],
      [8, -8],
      [34, 4],
      [40, 24, 1],
      [-22, 26, 1],
      [-20, -6],
    ],
    { fill: "#6c4658", w: 3 },
  );
  pen.hatch(b, { gap: 6, len: 16, alpha: 0.4, d: (x) => (x < -8 ? 0.8 : 0.1) });
  pen.shape(
    [
      [-25, 24, 1],
      [42, 22, 1],
      [42, 33, 1],
      [-1, 32, 1],
      [-3, 38, 1],
      [-25, 38, 1],
    ],
    { fill: "#241a1e", w: 2.6 },
  );
  pen.stitches(
    [
      [6, -36],
      [9, -10],
      [24, 0],
    ],
    { gap: 8, len: 14, w: 1.9, color: C.bloodLight },
  );
};

export const PARTS = {
  bigWheel: {
    type: "wheel",
    mass: 1.15,
    hw: 44,
    hh: 44,
    round: true,
    paint: bigWheel,
    dust: RUBBER,
  },
  smallWheel: {
    type: "wheel",
    mass: 1,
    hw: 34,
    hh: 34,
    round: true,
    paint: smallWheel,
    dust: BLUE,
  },
  clockWheel: {
    type: "wheel",
    mass: 1.05,
    hw: 38,
    hh: 38,
    round: true,
    paint: clockWheel,
    dust: C.bone,
  },
  engine: {
    type: "engine",
    mass: 1.25,
    hw: 38,
    hh: 41,
    paint: engine,
    dust: BLUE,
  },
  redDoor: {
    type: "door",
    mass: 1.15,
    hw: 45,
    hh: 57,
    paint: redDoor,
    dust: C.blood,
  },
  taxiDoor: {
    type: "door",
    mass: 1.15,
    hw: 45,
    hh: 57,
    paint: taxiDoor,
    dust: C.mustard,
  },
  lamp: {
    type: "lamp",
    mass: 0.8,
    hw: 30,
    hh: 27,
    paint: lamp,
    dust: C.mustard,
  },
  pipe: { type: "pipe", mass: 0.95, hw: 22, hh: 54, paint: pipe, dust: METAL },
  key: { type: "key", mass: 0.85, hw: 45, hh: 36, paint: key, dust: C.mustard },
  teapot: {
    type: null,
    mass: 0.9,
    hw: 46,
    hh: 30,
    paint: teapot,
    dust: C.bone,
  },
  boot: { type: null, mass: 0.9, hw: 40, hh: 41, paint: boot, dust: C.wood },
};

const BOX = 76;

/** The part itself, and the dotted ghost its empty socket shows. */
export const makePartSprites = (k, res) => {
  const out = {};
  let seed = 40;
  for (const [id, def] of Object.entries(PARTS)) {
    seed += 7;
    const s = seed;
    const paint = (ctx) => {
      ctx.scale(k, k);
      def.paint(createPen(ctx, s));
    };
    const size = BOX * 2 * k;
    const body = makeSprite(size, size, BOX * k, BOX * k, res, paint);
    const flat = (color) =>
      makeSprite(size, size, BOX * k, BOX * k, res, (ctx) => {
        body.draw(ctx);
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = color;
        ctx.fillRect(-size, -size, size * 2, size * 2);
      });
    const mask = flat(C.bone);
    const ghost = makeSprite(size, size, BOX * k, BOX * k, res, (ctx) => {
      // The silhouette grown by a pixel or two, minus itself: a chalk outline
      const grow = Math.max(1.2, 2.4 * k);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.save();
        ctx.translate(Math.cos(a) * grow, Math.sin(a) * grow);
        mask.draw(ctx);
        ctx.restore();
      }
      ctx.globalCompositeOperation = "destination-out";
      mask.draw(ctx);
      // Rubbed out here and there, as chalk is
      const pen = createPen(ctx, s + 3);
      for (let i = 0; i < 9; i++) {
        const a = pen.r() * TAU;
        pen.line(
          [
            [0, 0],
            [Math.cos(a) * size, Math.sin(a) * size],
          ],
          { w: 5 * k + 1.5, taper: 0 },
        );
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.16;
      mask.draw(ctx);
    });
    out[id] = { body, ghost, mask };
  }
  return out;
};

/** A horseshoe magnet: every open socket has one. */
export const paintMagnet = (ctx) => {
  const pen = createPen(ctx, 611);
  const u = (r) =>
    sample(
      [
        [-r, 12, 1],
        [-r, 0],
        [-r * 0.72, -r * 0.72],
        [0, -r],
        [r * 0.72, -r * 0.72],
        [r, 0],
        [r, 12, 1],
      ],
      false,
      3,
    );
  const outer = u(13);
  const inner = u(5.5).reverse();
  pen.shape(
    [...outer, ...inner].map(([x, y]) => [x, y, 1]),
    { fill: C.blood, w: 2, step: 3, wob: 0.4 },
  );
  for (const x of [-9.2, 9.2])
    pen.shape(
      [
        [x - 4, 6, 1],
        [x + 4, 6, 1],
        [x + 4, 13, 1],
        [x - 4, 13, 1],
      ],
      { fill: C.bone, w: 1.6, again: 0, step: 3, wob: 0.3 },
    );
};
