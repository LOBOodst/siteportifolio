import { clamp, lerp, noise } from "../../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  sample,
  trace,
} from "../../../scene/night/ink";
import { NIGHT as C } from "../../../scene/night/room";
import { hatMark, suit } from "../../../scene/shapes";
import { makeSprite } from "../../../scene/sprite";
import { height, SIZE, TILES, tileAt, xOf, yOf } from "./battle";

/*
  The drawings of the board. A chessboard on a table, with old books piled on it
  for hills: one book is one step of height, and each step has its own colour.
  Drawn in "board units": a tile is 112 of them wide.
*/

export const TW = 112;
export const HZ = 24;
const SLAB = 24;

export const HUE = {
  light: "#a3966f",
  dark: "#4d394c",
  // Cover and spine of the book at each height
  books: [
    null,
    ["#9a3331", "#6b2024", "#e0b45a"],
    ["#3f7266", "#294c45", "#d8c48a"],
    ["#5d7fa3", "#3a536f", "#ecd9a0"],
  ],
  vanguard: "#a8322f",
  arcanist: "#45679a",
  foe: "#80619a",
  foeDark: "#543c69",
  bone: C.bone,
  gold: "#ffd873",
};

/* ----------------------------------------------------------------- table */

const paintTable = (ctx, L) => {
  const pen = createPen(ctx, 11);
  const { w, h, cx, cy, u, th } = L;
  ctx.fillStyle = "#33202b";
  ctx.fillRect(0, 0, w, h);
  // Planks run along one side of the board
  const k = th / TW;
  const wide = 74 * u;
  for (let i = -14; i < 26; i++) {
    const y = i * wide;
    const at = (x) => y + x * k;
    const plank = [
      [-20, at(-20), 1],
      [w + 20, at(w + 20), 1],
      [w + 20, at(w + 20) + wide, 1],
      [-20, at(-20) + wide, 1],
    ];
    if (at(w) + wide < 0 || at(0) > h) continue;
    pen.wash(
      sample(plank, true, 60),
      ["#3f2935", "#38242f", "#452e3a"][(i + 14) % 3],
      {
        edge: 0.25,
        blotch: 0.12,
      },
    );
    pen.line(
      [
        [-20, at(-20)],
        [w * 0.5, at(w * 0.5)],
        [w + 20, at(w + 20)],
      ],
      { w: 2.6, taper: 0, wob: 1.6 },
    );
    for (let j = 0; j < 3; j++) {
      const x = pen.r() * w;
      const l = (60 + pen.r() * 190) * u;
      const d = (0.2 + pen.r() * 0.6) * wide;
      pen.line(
        [
          [x, at(x) + d],
          [x + l * 0.5, at(x + l * 0.5) + d + 3 * noise(i + j)],
          [x + l, at(x + l) + d],
        ],
        { w: 1.5, alpha: 0.55, taper: 0.4, wob: 1.4 },
      );
    }
  }
  // Lamplight over the middle of the table, dark at the corners
  const g = ctx.createRadialGradient(
    cx,
    cy,
    40 * u,
    cx,
    cy,
    Math.max(w, h) * 0.66,
  );
  g.addColorStop(0, "rgba(255,196,110,.3)");
  g.addColorStop(0.45, "rgba(190,110,70,.08)");
  g.addColorStop(0.75, "rgba(12,6,10,.36)");
  g.addColorStop(1, "rgba(9,5,8,.78)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  paintBoardBase(ctx, L);
  if (!L.narrow) {
    paintCards(ctx, L);
    paintDish(ctx, L);
  }
  grain(ctx, 0, 0, w, h, 0.28);
};

/** The frame under the tiles: a folding wooden board. */
const paintBoardBase = (ctx, L) => {
  const pen = createPen(ctx, 23);
  const { cx, cy, u, th } = L;
  const a = (SIZE / 2) * TW * u + 17 * u;
  const b = (SIZE / 2) * th * u + 17 * u * (th / TW);
  const d = (SLAB + 14) * u;
  // cy is the centre of the ground floor
  for (const [grow, alpha] of [
    [30, 0.16],
    [19, 0.2],
    [9, 0.3],
  ]) {
    const q = grow * u;
    ctx.fillStyle = `rgba(8,4,7,${alpha})`;
    trace(ctx, [
      [cx - a - q * 0.4, cy + d],
      [cx, cy - b],
      [cx + a + q * 1.5, cy + d],
      [cx + q * 0.6, cy + b + d + q * 0.7],
    ]);
    ctx.fill();
  }
  for (const s of [-1, 1]) {
    const face = [
      [cx + s * a, cy, 1],
      [cx, cy + b, 1],
      [cx, cy + b + d, 1],
      [cx + s * a, cy + d, 1],
    ];
    const poly = pen.shape(face, { fill: s < 0 ? "#6c4658" : "#4a2d3d", w: 3 });
    pen.hatch(poly, {
      angle: s * -Math.atan2(b, a),
      gap: 6,
      w: 1.3,
      alpha: 0.5,
      len: 46,
      d: () => 0.6,
    });
    // Inlay
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = lerp(cx + s * a, cx, t);
      const y = lerp(cy, cy + b, t) + d * 0.52;
      if (L.narrow) {
        suit(ctx, 2, x, y, 7.5 * u, i % 2 ? C.mustard : C.bloodLight);
        continue;
      }
      // Chess names, carved along the edge they belong to
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(1, (-s * b) / a, 0, 1, 0, 0);
      ctx.font = `${Math.max(14, 19 * u)}px Amarante, Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#e0cfa2";
      ctx.fillText(s < 0 ? "abcdefg"[i] : `${i + 1}`, 0, 0);
      ctx.restore();
    }
  }
  pen.shape(
    [
      [cx - a, cy, 1],
      [cx, cy - b, 1],
      [cx + a, cy, 1],
      [cx, cy + b, 1],
    ],
    { fill: "#5d3d46", w: 3.2 },
  );
};

const paintCards = (ctx, L) => {
  const pen = createPen(ctx, 37);
  const { w, h, u } = L;
  const card = (x, y, rot, face) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(u, u * 0.86);
    ctx.fillStyle = "rgba(8,4,7,.5)";
    ctx.fillRect(-30, -42, 70, 96);
    pen.shape(
      [
        [-35, -48, 1],
        [35, -47, 1],
        [34, 49, 1],
        [-34, 48, 1],
      ],
      { fill: "#f7f3ee", w: 2.6, edge: 0.1, blotch: 0.05 },
    );
    face();
    ctx.restore();
  };
  card(w - 118 * u, h - 190 * u, 0.62, () => {
    suit(ctx, 1, 0, 2, 17, "#1c1518");
    suit(ctx, 1, -24, -35, 6, "#1c1518");
    suit(ctx, 1, 24, 36, 6, "#1c1518");
  });
  card(w - 62 * u, h - 158 * u, 0.16, () => hatMark(ctx, 0, 22, 50));
};

/** A dish for the candle, which burns live on top. */
const paintDish = (ctx, L) => {
  const pen = createPen(ctx, 41);
  const { u } = L;
  ctx.save();
  ctx.translate(L.candle.x, L.candle.y);
  ctx.scale(u, u);
  ctx.fillStyle = "rgba(8,4,7,.5)";
  trace(ctx, sample(ellipse(-10, 9, 50, 21, 12), true));
  ctx.fill();
  pen.shape(ellipse(0, 0, 44, 19, 14), { fill: "#8d7a4a", w: 3 });
  pen.line(ellipse(0, -2, 34, 13, 14), { w: 1.6, closed: true });
  pen.shape(
    [
      [39, -4],
      [52, -14],
      [63, -7],
      [57, 5],
      [44, 5],
    ],
    { fill: null, w: 5 },
  );
  pen.shape(
    [
      [-13, 2],
      [-14, -44],
      [-9, -50],
      [-3, -46],
      [5, -51],
      [13, -45],
      [13, -20],
      [16, 0],
      [8, 7],
      [-6, 7],
    ],
    { fill: C.bone, w: 2.8, edge: 0.28 },
  );
  for (const [x, a, b] of [
    [-8, -46, -22],
    [2, -46, -31],
    [9, -44, -12],
  ])
    pen.line(
      [
        [x, a],
        [x - 1, (a + b) / 2],
        [x + 1, b],
      ],
      { w: 2, alpha: 0.5 },
    );
  pen.line(
    [
      [0, -46],
      [1, -57],
    ],
    { w: 2.4, taper: 0 },
  );
  ctx.restore();
};

/* ----------------------------------------------------------------- tiles */

const paintTile = (ctx, t, th) => {
  const z = height[t];
  const x = xOf(t);
  const y = yOf(t);
  const pen = createPen(ctx, 500 + t * 7);
  const W = TW / 2;
  const H = th / 2;
  const j = () => (pen.r() - 0.5) * 1.6;
  for (let i = z - 1; i >= 0; i--) {
    // Book number i + 1, seen from its two near sides
    const [cover, spine, gilt] = HUE.books[i + 1];
    const top = (z - 1 - i) * HZ;
    const pages = (i + x + y) % 2 ? 1 : -1;
    for (const s of [-1, 1]) {
      const at = (f, dy) => [s * W * (1 - f), H * f + top + dy];
      const quad = [
        [...at(0, 0), 1],
        [...at(1, 0), 1],
        [...at(1, HZ + 1), 1],
        [...at(0, HZ + 1), 1],
      ];
      if (s === pages) {
        pen.shape(quad, {
          fill: s < 0 ? "#cbbd97" : "#9d8f70",
          w: 2,
          again: 0,
        });
        for (let l = 1; l < 5; l++)
          pen.line(
            [at(0.03, l * 4.6), at(0.5, l * 4.6 + j()), at(0.97, l * 4.6)],
            {
              w: 1.1,
              alpha: 0.6,
              taper: 0.1,
              wob: 0.6,
            },
          );
        for (const dy of [1.6, HZ - 1])
          pen.line([at(0, dy), at(1, dy)], {
            w: 4,
            color: cover,
            taper: 0,
            wob: 0.4,
          });
        for (const dy of [0, HZ])
          pen.line([at(0, dy), at(1, dy)], { w: 2, taper: 0, wob: 0.6 });
      } else {
        pen.shape(quad, {
          fill: s < 0 ? cover : spine,
          w: 2.2,
          again: 0,
          edge: 0.4,
        });
        for (const f of [0.16, 0.24, 0.8, 0.88])
          pen.line([at(f, 2), at(f, HZ - 2)], {
            w: 1.8,
            color: gilt,
            taper: 0,
            wob: 0.4,
          });
        if (pen.r() < 0.6)
          pen.line([at(0.38, HZ * 0.5), at(0.66, HZ * 0.5)], {
            w: 2.4,
            color: gilt,
            alpha: 0.75,
          });
      }
    }
  }
  const top = [
    [-W, j(), 1],
    [j(), -H, 1],
    [W, j(), 1],
    [j(), H, 1],
  ];
  const chess = (x + y) % 2;
  const poly = pen.shape(top, {
    fill: z ? HUE.books[z][0] : chess ? HUE.dark : HUE.light,
    w: 2.4,
    again: 0.3,
    edge: z ? 0.34 : 0.28,
    blotch: 0.16,
  });
  // Taller neighbours behind it keep the light away
  for (const [dx, dy, s] of [
    [-1, 0, -1],
    [0, -1, 1],
  ]) {
    const n = tileAt(x + dx, y + dy);
    const rise = n < 0 ? 0 : height[n] - z;
    if (rise <= 0) continue;
    for (const d of [0.16, 0.32]) {
      const k = d * Math.min(1.6, 0.7 + rise * 0.3);
      ctx.fillStyle = "rgba(10,5,10,.27)";
      trace(ctx, [
        [s * W, 0],
        [0, -H],
        [-s * W * k, -H * (1 - k)],
        [s * W * (1 - k), H * k],
      ]);
      ctx.fill();
    }
  }
  if (z) {
    const [, , gilt] = HUE.books[z];
    const q = 0.8;
    pen.line(
      top.map(([a, b]) => [a * q, b * q, 1]),
      { w: 1.8, color: gilt, alpha: 0.7, closed: true, wob: 0.8 },
    );
    if ((x * 5 + y * 3) % 4 === 0) {
      ctx.save();
      ctx.scale(1, th / TW);
      ctx.globalAlpha = 0.65;
      suit(ctx, x + y * 2, 0, 0, 17, gilt);
      ctx.restore();
    }
  } else
    pen.hatch(poly, {
      angle: chess ? 0.48 : -0.48,
      gap: 7,
      w: 1.2,
      alpha: chess ? 0.6 : 0.34,
      len: 30,
      d: () => 0.6,
    });
};

/* ---------------------------------------------------------------- pieces */

const paintStand = (pen, wood, trim) => {
  pen.shape(ellipse(0, 4, 23, 10.5, 14), { fill: trim, w: 2.6, again: 0 });
  pen.shape(ellipse(0, 0, 23, 10.5, 14), { fill: wood, w: 2.6, again: 0 });
};

const face = (pen, x, y, k = 1) => {
  // Button eyes and a sewn mouth
  for (const dx of [-3.4, 4.2]) pen.dot(x + dx * k, y, 1.9 * k);
  const mouth = [
    [x - 4 * k, y + 5.4 * k],
    [x + 1 * k, y + 6.6 * k],
    [x + 6 * k, y + 5 * k],
  ];
  pen.line(mouth, { w: 1.4, taper: 0.1 });
};

const glare = (pen, x, y, k = 1) => {
  for (const [dx, s] of [
    [-4.6, 1],
    [5.2, -1],
  ])
    pen.shape(
      [
        [x + (dx - 3.6) * k, y - s * 1.6 * k, 1],
        [x + (dx + 3.6) * k, y + s * 1.6 * k, 1],
        [x + dx * k, y + 3.4 * k],
      ],
      { fill: "#fdf6e6", w: 1.5, again: 0, edge: 0, blotch: 0 },
    );
};

const BODIES = {
  vanguard(pen) {
    paintStand(pen, C.woodLight, C.bloodDark);
    const coat = pen.shape(
      [
        [-15, -1],
        [-18, -14],
        [-13, -30],
        [-9, -41],
        [9, -41],
        [14, -30],
        [18, -14],
        [15, -1],
        [0, 4],
      ],
      { fill: HUE.vanguard, w: 2.8 },
    );
    pen.hatch(coat, {
      angle: 1.4,
      gap: 5,
      w: 1.3,
      len: 16,
      d: (x) => clamp(-x / 13),
    });
    pen.stitches(
      [
        [1, -38],
        [2, -20],
        [0, 0],
      ],
      { gap: 7, len: 7, w: 1.4, color: C.bone },
    );
    for (const s of [-1, 1])
      pen.shape(ellipse(s * 13, -36, 8.5, 6.4, 9, s * 0.4), {
        fill: "#8b859d",
        w: 2.4,
      });
    pen.shape(ellipse(1, -52, 11.5, 11.5, 10), { fill: C.bone, w: 2.6 });
    face(pen, 3, -51);
    pen.shape(
      [
        [-13, -51],
        [-12, -62],
        [0, -69],
        [12, -62],
        [14, -53, 1],
        [6, -57],
        [-4, -57],
      ],
      { fill: "#8b859d", w: 2.6 },
    );
    // A tuft of thread
    for (const [x, y] of [
      [-13, -80],
      [-6, -84],
      [2, -83],
      [-18, -72],
    ])
      pen.line(
        [
          [0, -67],
          [x * 0.6, -77],
          [x, y],
        ],
        { w: 2.8, color: C.bloodLight, taper: 0.4 },
      );
    pen.shape(
      [
        [5, -37, 1],
        [16, -41, 1],
        [28, -36, 1],
        [27, -20],
        [16, -8, 1],
        [6, -20],
      ],
      { fill: C.bone, w: 2.8 },
    );
    suit(pen.ctx, 0, 16.5, -26, 7, C.blood);
  },
  arcanist(pen) {
    paintStand(pen, C.woodLight, "#2c4164");
    const robe = pen.shape(
      [
        [-18, 0],
        [-13, -22],
        [-9, -44],
        [8, -44],
        [13, -22],
        [18, 0],
        [0, 5],
      ],
      { fill: HUE.arcanist, w: 2.8 },
    );
    pen.hatch(robe, {
      angle: 1.4,
      gap: 5,
      w: 1.3,
      len: 18,
      d: (x) => clamp(-x / 12),
    });
    for (const [x, y, r] of [
      [-6, -12, 4],
      [6, -22, 3.4],
      [8, -6, 3],
      [-3, -30, 2.8],
    ])
      suit(pen.ctx, 2, x, y, r, HUE.gold);
    pen.shape(
      [
        [-13, -42],
        [-15, -56],
        [-9, -68],
        [-14, -80],
        [-27, -84],
        [-10, -90],
        [4, -76],
        [13, -60],
        [12, -43],
        [0, -38],
      ],
      { fill: "#35507a", w: 2.8 },
    );
    pen.shape(ellipse(4, -53, 8.6, 9.6, 10), { fill: C.bone, w: 2.2 });
    face(pen, 5, -53, 0.9);
    pen.stitches(
      [
        [-13, -42],
        [0, -37],
        [12, -42],
      ],
      {
        gap: 6,
        len: 6,
        w: 1.4,
        color: HUE.gold,
      },
    );
  },
  pawn(pen) {
    paintStand(pen, "#4b3a58", "#2a1f33");
    const body = pen.shape(
      [
        [-17, 0],
        [-14, -10],
        [-8, -18],
        [-7, -33],
        [-12, -38],
        [12, -38],
        [7, -33],
        [8, -18],
        [14, -10],
        [17, 0],
        [0, 5],
      ],
      { fill: HUE.foeDark, w: 2.8 },
    );
    pen.hatch(body, {
      angle: 1.4,
      gap: 5,
      w: 1.3,
      len: 14,
      d: (x) => clamp(-x / 10),
    });
    pen.shape(ellipse(0, -39, 13, 4.4, 10), { fill: HUE.foe, w: 2.4 });
    const head = pen.shape(ellipse(0, -53, 14, 13.6, 11), {
      fill: HUE.foe,
      w: 2.8,
    });
    pen.hatch(head, {
      angle: 0.8,
      gap: 5,
      w: 1.2,
      len: 11,
      d: (x) => clamp((-x - 2) / 10),
    });
    glare(pen, 3, -54);
    pen.stitches(
      [
        [-3, -46],
        [4, -45],
        [10, -47],
      ],
      { gap: 4, len: 5, w: 1.4, color: INK, holes: false },
    );
    pen.line(
      [
        [-3, -67],
        [-6, -61, 1],
        [-1, -58, 1],
        [-5, -52],
      ],
      { w: 1.8 },
    );
  },
  bishop(pen) {
    paintStand(pen, "#4b3a58", "#2a1f33");
    const body = pen.shape(
      [
        [-16, 0],
        [-13, -10],
        [-7, -20],
        [-6, -42],
        [-11, -46],
        [11, -46],
        [6, -42],
        [7, -20],
        [13, -10],
        [16, 0],
        [0, 5],
      ],
      { fill: HUE.foeDark, w: 2.8 },
    );
    pen.hatch(body, {
      angle: 1.4,
      gap: 5,
      w: 1.3,
      len: 14,
      d: (x) => clamp(-x / 9),
    });
    pen.shape(ellipse(0, -47, 12, 4, 10), { fill: HUE.foe, w: 2.4 });
    const head = pen.shape(
      [
        [-10, -49],
        [-13, -61],
        [-7, -74],
        [1, -83],
        [8, -74],
        [13, -61],
        [10, -49],
        [0, -46],
      ],
      { fill: "#9a7bb0", w: 2.8 },
    );
    pen.hatch(head, {
      angle: 0.8,
      gap: 5,
      w: 1.2,
      len: 11,
      d: (x) => clamp((-x - 1) / 9),
    });
    // The cut in the hat
    pen.line(
      [
        [1, -80],
        [9, -70],
      ],
      { w: 4.4, taper: 0.1 },
    );
    pen.dot(1, -85, 3.4, HUE.foe);
    glare(pen, 2, -60, 0.92);
  },
};

const ARMS = {
  // A sewing needle for a sword
  vanguard(pen) {
    pen.line(
      [
        [0, 7],
        [0, -44],
      ],
      { w: 6.4, taper: 0.28, wob: 0.3 },
    );
    pen.line(
      [
        [0, 6],
        [0, -41],
      ],
      { w: 3.4, taper: 0.3, wob: 0.3, color: "#d9d6e2" },
    );
    pen.line(
      [
        [0, 6],
        [0, 1],
      ],
      { w: 1.4, taper: 0 },
    );
    pen.line(
      [
        [0, 5],
        [-8, 11],
        [-4, 18],
        [-12, 22],
      ],
      { w: 1.9, color: C.bloodLight },
    );
    pen.shape(ellipse(0, -4, 5, 5, 8), { fill: C.bone, w: 2.2, again: 0 });
  },
  arcanist(pen) {
    pen.line(
      [
        [0, 20],
        [0, -34],
      ],
      { w: 6, taper: 0.04, wob: 0.6 },
    );
    pen.line(
      [
        [0, 19],
        [0, -33],
      ],
      { w: 3, taper: 0.04, wob: 0.4, color: "#8a6242" },
    );
    pen.shape(ellipse(0, -35, 8, 3.2, 9), {
      fill: C.mustard,
      w: 2.2,
      again: 0,
    });
    pen.shape(
      [
        [-3, -36, 1],
        [-3, -46, 1],
        [3, -47, 1],
        [3, -36, 1],
      ],
      {
        fill: C.bone,
        w: 1.8,
        again: 0,
      },
    );
    pen.shape(ellipse(0, -5, 5, 5, 8), { fill: C.bone, w: 2.2, again: 0 });
  },
  // A fork from the cutlery drawer
  pawn(pen) {
    const metal = "#b9b3c4";
    for (const [w, color] of [
      [6.2, INK],
      [3, metal],
    ]) {
      pen.line(
        [
          [0, 18],
          [0, -24],
        ],
        { w, color, taper: 0.04, wob: 0.3 },
      );
      pen.line(
        [
          [-7, -42],
          [-7, -30],
          [0, -23],
          [7, -30],
          [7, -42],
        ],
        { w, color, taper: 0.06, wob: 0.3 },
      );
      pen.line(
        [
          [0, -25],
          [0, -42],
        ],
        { w, color, taper: 0.06, wob: 0.3 },
      );
    }
    pen.shape(ellipse(0, -2, 5, 5, 8), { fill: HUE.foe, w: 2.2, again: 0 });
  },
  // A slingshot made from a twig
  bishop(pen) {
    for (const [w, color] of [
      [7, INK],
      [3.8, "#8a6242"],
    ]) {
      pen.line(
        [
          [0, 14],
          [0, -10],
        ],
        { w, color, taper: 0.04, wob: 0.4 },
      );
      pen.line(
        [
          [-9, -26],
          [-6, -15],
          [0, -10],
          [7, -15],
          [9, -27],
        ],
        { w, color, taper: 0.1, wob: 0.4 },
      );
    }
    pen.line(
      [
        [-9, -25],
        [0, -17],
        [9, -26],
      ],
      { w: 2.2, color: C.bloodLight, taper: 0 },
    );
    pen.shape(ellipse(0, 0, 5, 5, 8), { fill: HUE.foe, w: 2.2, again: 0 });
  },
};

const paintFlame = (ctx) => {
  const pen = createPen(ctx, 71);
  pen.shape(
    [
      [0, 0],
      [-6, -7],
      [-4, -16],
      [1, -27, 1],
      [5, -15],
      [6, -6],
    ],
    { fill: "#f6a23c", w: 1.8, again: 0, edge: 0, blotch: 0 },
  );
  pen.shape(
    [
      [0, -2],
      [-3, -7],
      [0, -16, 1],
      [3, -7],
    ],
    { fill: "#fff3c4", w: 0, edge: 0, blotch: 0 },
  );
};

const paintGlow = (ctx) => {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
  g.addColorStop(0, "rgba(255,200,110,.6)");
  g.addColorStop(0.4, "rgba(250,160,70,.2)");
  g.addColorStop(1, "rgba(250,150,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-64, -64, 128, 128);
};

/** The paper card of a hero, without its numbers. */
const paintCard = (ctx, w, h, color) => {
  const pen = createPen(ctx, w);
  pen.shape(
    [
      [3, 4, 1],
      [w - 2, 1, 1],
      [w - 4, h - 2, 1],
      [1, h - 4, 1],
    ],
    { fill: C.bone, w: 2.4, edge: 0.14, blotch: 0.06 },
  );
  pen.shape(
    [
      [7, 8, 1],
      [h - 7, 7, 1],
      [h - 8, h - 8, 1],
      [8, h - 7, 1],
    ],
    { fill: color, w: 2, again: 0 },
  );
};

/* ------------------------------------------------------------------- all */

export const layoutFor = (w, h, narrow) => {
  const tw = narrow
    ? Math.min(w / (SIZE + 0.35), 58)
    : Math.min(w / 9.75, h / 5.46);
  const u = tw / TW;
  const th = narrow ? 80 : 59; // in board units
  const floor = SIZE * th * u;
  return {
    w,
    h,
    narrow,
    small: w < 900,
    u,
    th,
    // Pieces are drawn larger on a phone
    k: narrow ? u * 1.22 : u * 1.06,
    cx: w / 2,
    cy: narrow ? 100 + floor / 2 : h * 0.5 + 40 * u,
    hz: HZ * u,
    candle: { x: 118 * u, y: h - 116 * u },
  };
};

export const createArt = (L, dpr) => {
  const res = L.u * dpr;
  const pieceRes = L.k * dpr;
  const kinds = Object.keys(BODIES);
  const each = (fn) =>
    Object.fromEntries(kinds.map((kind) => [kind, fn(kind)]));
  return {
    table: makeSprite(L.w, L.h, 0, 0, dpr, (c) => paintTable(c, L)),
    tiles: Array.from({ length: TILES }, (_, t) =>
      makeSprite(
        TW + 6,
        L.th + 6 + height[t] * HZ,
        TW / 2 + 3,
        L.th / 2 + 3,
        res,
        (c) => paintTile(c, t, L.th),
      ),
    ),
    body: each((kind) =>
      makeSprite(76, 116, 38, 96, pieceRes, (c) =>
        BODIES[kind](createPen(c, kind.length * 13)),
      ),
    ),
    arm: each((kind) =>
      makeSprite(40, 84, 20, 54, pieceRes, (c) =>
        ARMS[kind](createPen(c, kind.length * 19)),
      ),
    ),
    flame: makeSprite(24, 36, 12, 32, pieceRes, paintFlame),
    glow: makeSprite(128, 128, 64, 64, 1, paintGlow),
    card: { vanguard: null, arcanist: null },
    makeCard: (cw, ch, kind) =>
      makeSprite(cw, ch, 0, 0, dpr, (c) => paintCard(c, cw, ch, HUE[kind])),
  };
};
