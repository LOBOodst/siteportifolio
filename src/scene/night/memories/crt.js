import { clamp, damp, lerp, noise, TAU } from "../../math";
import { createPen, ellipse, grain, sample, trace } from "../ink";
import { NIGHT as C } from "../room";
import { crooked, pool, woodGrain } from "../timber";
import { at, fillShape, plate, radial } from "./kit";

/*
  A child's room at night. Two cushions on the floor, two controllers, one old
  television, and far too much sky in the window.
*/

const SKY = ["#0e151d", "#1b2a34", "#3a5054"];
const LIGHT = "196,226,196";

// The window, in the local units of the scene (origin: under the TV)
const PANE = [
  [-262, -196, 1],
  [-272, -380],
  [-256, -566, 1],
  [0, -582],
  [268, -560, 1],
  [282, -380],
  [264, -204, 1],
  [0, -192],
];
/** The glass alone, without the bars: what the sky's light may touch. */
const clipGlass = (ctx) => {
  trace(ctx, sample(PANE, true, 10));
  ctx.clip();
  ctx.beginPath();
  for (const [x, w] of [
    [-290, 194],
    [-81, 164],
    [101, 190],
  ])
    for (const [y, h] of [
      [-590, 191],
      [-384, 200],
    ])
      ctx.rect(x, y, w, h);
  ctx.clip();
};
const SCREEN = [
  [-72, -58, 1],
  [-76, -104],
  [-70, -150, 1],
  [0, -156],
  [70, -151, 1],
  [75, -104],
  [70, -57, 1],
  [0, -53],
];

// A comet falls past the window. Each strand of its tail: turn, length, width.
const COMET = { x: 128, y: -352, a: Math.PI + 0.46, r: 13 };
const STRANDS = [
  [0, 520, 64],
  [-0.15, 380, 26],
  [0.17, 330, 22],
];
const HEAD = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * TAU + 0.2;
  const r = COMET.r * (i % 2 ? 0.92 : 1.6 + 0.35 * Math.sin(i * 1.9));
  return [COMET.x + Math.cos(a) * r, COMET.y + Math.sin(a) * r];
});

/** Outline of one strand: thin at the head, wide and frayed at the end. */
const strand = ([turn, len, width], n = 14) => {
  const mid = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const a = COMET.a + turn * t;
    return {
      x: COMET.x + Math.cos(a) * len * t,
      y: COMET.y + Math.sin(a) * len * t,
      a: a + Math.PI / 2,
      w: lerp(COMET.r * 0.55, width / 2, t) * (1 + 0.12 * Math.sin(i * 2.6)),
    };
  });
  const side = (k) =>
    mid.map((p) => [
      p.x + Math.cos(p.a) * p.w * k,
      p.y + Math.sin(p.a) * p.w * k,
    ]);
  return [...side(1), ...side(-1).reverse()];
};

/** The comet's light alone, bright at the head and gone at the end. */
const paintComet = (ctx, alpha) => {
  const end = (l) => [
    COMET.x + Math.cos(COMET.a) * l,
    COMET.y + Math.sin(COMET.a) * l,
  ];
  for (const s of STRANDS) {
    const g = ctx.createLinearGradient(COMET.x, COMET.y, ...end(s[1]));
    g.addColorStop(0, `rgba(238,242,216,${alpha})`);
    g.addColorStop(0.35, `rgba(206,222,196,${alpha * 0.62})`);
    g.addColorStop(1, "rgba(160,190,176,0)");
    trace(ctx, strand(s));
    ctx.fillStyle = g;
    ctx.fill();
  }
  radial(ctx, COMET.x, COMET.y, 150, [
    [0, `rgba(240,244,214,${alpha})`],
    [0.1, `rgba(236,242,212,${alpha * 0.8})`],
    [0.22, `rgba(214,230,200,${alpha * 0.26})`],
    [0.5, `rgba(214,230,200,${alpha * 0.08})`],
    [1, "rgba(214,230,200,0)"],
  ]);
  trace(ctx, HEAD);
  ctx.fillStyle = `rgba(246,247,226,${alpha})`;
  ctx.fill();
};

const paintSky = (ctx, pen) => {
  const pane = sample(PANE, true, 10);
  pen.inside(pane, () => {
    const g = ctx.createLinearGradient(0, -580, 0, -190);
    SKY.forEach((c, i) => {
      g.addColorStop(i / 2, c);
    });
    ctx.fillStyle = g;
    ctx.fillRect(-300, -600, 600, 420);
    // Ink strokes for the depth of it
    pen.hatch(pane, {
      angle: -0.35,
      gap: 12,
      len: 70,
      w: 1.4,
      color: "#0a1016",
      alpha: 0.5,
      d: (_, y) => clamp((-300 - y) / 240),
    });
    for (let i = 0; i < 70; i++) {
      const x = -270 + pen.r() * 540;
      const y = -570 + pen.r() * 300;
      pen.dot(x, y, 0.7 + pen.r() * 1.5, pen.r() < 0.3 ? "#f0e6b4" : "#a9bdb4");
    }
    paintComet(ctx, 0.85);
    // Ink along the tail, and around the small ragged star that pulls it
    for (const [turn, from, to] of [
      [-0.13, 40, 250],
      [-0.06, 26, 420],
      [0.02, 60, 470],
      [0.09, 30, 300],
      [0.15, 70, 240],
    ])
      pen.line(
        [from, (from + to) / 2, to].map((l) => [
          COMET.x + Math.cos(COMET.a + (turn * l) / to) * l,
          COMET.y + Math.sin(COMET.a + (turn * l) / to) * l,
        ]),
        { w: 2, color: "#15222a", alpha: 0.7, taper: 0.5, wob: 1.4 },
      );
    pen.line(HEAD, { w: 3, closed: true, raw: true });
    // Clouds in front of it, and hills that end the world
    for (const [x, y, w] of [
      [-190, -330, 120],
      [-60, -470, 150],
      [150, -430, 170],
      [40, -290, 200],
    ])
      for (let i = 0; i < 4; i++)
        pen.line(
          [
            [x - w / 2 + pen.r() * 30, y + i * 7],
            [x, y + i * 6 - 5],
            [x + w / 2 - pen.r() * 34, y + i * 7 + 2],
          ],
          {
            w: 5.5 - i * 0.7,
            color: "#24363e",
            alpha: 0.85,
            taper: 0.45,
            wob: 2,
          },
        );
    fillShape(
      ctx,
      [
        [-300, -190, 1],
        [-300, -262],
        [-210, -286],
        [-130, -250],
        [-40, -262],
        [60, -236],
        [150, -270],
        [240, -248],
        [300, -266],
        [300, -190, 1],
      ],
      "#182428",
    );
    fillShape(
      ctx,
      [
        [-300, -190, 1],
        [-300, -226],
        [-180, -238],
        [-60, -216],
        [90, -226],
        [210, -212],
        [300, -230],
        [300, -190, 1],
      ],
      "#0d1417",
    );
  });
};

const paintFrame = (ctx, pen) => {
  const bar = (pts, w) => {
    pen.line(pts, { w: w + 4, taper: 0, wob: 1 });
    pen.line(pts, { w: w - 1, taper: 0, wob: 0.8, color: "#3f2935" });
  };
  bar(
    [
      [-92, -578],
      [-84, -390],
      [-94, -194],
    ],
    11,
  );
  bar(
    [
      [96, -574],
      [88, -380],
      [94, -198],
    ],
    11,
  );
  bar(
    [
      [-268, -396],
      [0, -388],
      [278, -400],
    ],
    10,
  );
  const o = PANE.map(([x, y, c]) => [x * 1.075, (y + 385) * 1.09 - 385, c]);
  ctx.save();
  const a = sample(o, true, 9);
  const b = sample(PANE, true, 9);
  ctx.beginPath();
  for (const l of [a, b]) {
    ctx.moveTo(l[0][0], l[0][1]);
    for (const p of l) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
  }
  ctx.fillStyle = "#4a2d3d";
  ctx.fill("evenodd");
  ctx.restore();
  pen.line(a, { w: 3.6, closed: true, raw: true });
  pen.line(b, { w: 3, closed: true, raw: true });
  // Sill
  const sill = pen.shape(
    [
      [-306, -190, 1],
      [304, -196, 1],
      [312, -174, 1],
      [-300, -168, 1],
    ],
    { fill: "#5a3a4a", w: 3.2, edge: 0.2 },
  );
  woodGrain(pen, sill, { gap: 6 });
  // Curtains, pushed aside so nothing is missed
  for (const d of [-1, 1]) {
    const cloth = pen.shape(
      [
        [d * 246, -600, 1],
        [d * 350, -602, 1],
        [d * 344, -440],
        [d * 356, -260],
        [d * 372, -128, 1],
        [d * 344, -140, 1],
        [d * 326, -122, 1],
        [d * 304, -142, 1],
        [d * 300, -280],
        [d * 270, -430],
      ],
      { fill: C.blood, w: 3.4, edge: 0.4 },
    );
    pen.inside(cloth, () => {
      for (const x of [286, 312, 336])
        pen.line(
          [
            [d * x, -600],
            [d * (x + 6), -400],
            [d * (x + 20), -130],
          ],
          { w: 5, color: C.bloodDark, alpha: 0.8, wob: 2 },
        );
    });
  }
  pen.line(
    [
      [-384, -604],
      [0, -616],
      [384, -606],
    ],
    { w: 9, taper: 0 },
  );
  pen.line(
    [
      [-384, -606],
      [0, -618],
      [384, -608],
    ],
    { w: 4, taper: 0, color: "#8c6a2f" },
  );
};

const paintSet = (ctx, pen) => {
  // A crate, and the television nobody wanted downstairs any more
  const crate = pen.shape(crooked(pen, -104, -34, 206, 40, 3), {
    fill: "#4a2f36",
    w: 3,
    edge: 0.3,
  });
  woodGrain(pen, crate, { gap: 8 });
  const box = pen.shape(
    [
      [-98, -32, 1],
      [100, -34, 1],
      [112, -80],
      [104, -174, 1],
      [0, -184],
      [-106, -172, 1],
      [-112, -84],
    ],
    { fill: "#4b3440", w: 3.6, edge: 0.3 },
  );
  pool(pen, box, { a: 0.5, width: 26 });
  trace(
    ctx,
    sample(
      SCREEN.map(([x, y, c]) => [x * 1.12, (y + 104) * 1.14 - 104, c]),
      true,
      6,
    ),
  );
  ctx.fillStyle = "#150d12";
  ctx.fill();
  const tube = sample(SCREEN, true, 6);
  pen.inside(tube, () => {
    // Two halves of one picture: it was never played alone
    const g = ctx.createLinearGradient(0, -156, 0, -54);
    g.addColorStop(0, "#b9d8bb");
    g.addColorStop(0.49, "#6f9a86");
    g.addColorStop(0.5, "#cfe3bd");
    g.addColorStop(1, "#7fa58c");
    ctx.fillStyle = g;
    ctx.fillRect(-90, -170, 180, 130);
    for (const [y, d] of [
      [-120, 1],
      [-70, -1],
    ])
      fillShape(
        ctx,
        [
          [-90, y + 18, 1],
          [-90, y],
          [d * -40, y - 9],
          [d * 10, y + 3],
          [d * 48, y - 7],
          [90, y],
          [90, y + 18, 1],
        ],
        "#3d5e54",
        5,
      );
    ctx.fillStyle = "#1b2a2a";
    ctx.fillRect(-90, -106, 180, 4);
    ctx.globalAlpha = 0.22;
    for (let y = -160; y < -50; y += 4) ctx.fillRect(-90, y, 180, 1.6);
    ctx.globalAlpha = 1;
  });
  pen.line(tube, { w: 3, closed: true, raw: true });
  for (const x of [84, 94]) pen.dot(x, -46, 3.6, C.mustard);
  // Antenna
  for (const [d, h] of [
    [-1, 62],
    [1, 44],
  ])
    pen.line(
      [
        [d * 5, -182],
        [d * 34, -182 - h * 0.6, 1],
        [d * 62, -184 - h],
      ],
      { w: 3.2, taper: 0.03 },
    );
  pen.dot(-62, -246, 4.4);
  pen.dot(62, -228, 4.4);
};

const cushion = (pen, x, y, k, fill, print) => {
  const p = pen.shape(
    [
      [x - 74 * k, y + 8 * k],
      [x - 66 * k, y - 22 * k],
      [x - 26 * k, y - 26 * k],
      [x, y - 17 * k],
      [x + 28 * k, y - 27 * k],
      [x + 68 * k, y - 20 * k],
      [x + 75 * k, y + 9 * k],
      [x + 40 * k, y + 27 * k],
      [x - 38 * k, y + 27 * k],
    ],
    { fill, w: 3.2, edge: 0.4 },
  );
  pen.inside(p, () => {
    for (let i = -4; i < 5; i++)
      pen.line(
        [
          [x + i * 20 * k, y - 32 * k],
          [x + i * 24 * k, y + 32 * k],
        ],
        { w: 5 * k, color: print, alpha: 0.5, taper: 0, wob: 1.4 },
      );
  });
  // Somebody was sitting here a minute ago
  pen.line(
    [
      [x - 32 * k, y - 9 * k],
      [x, y - 1 * k],
      [x + 34 * k, y - 10 * k],
    ],
    { w: 2.4, taper: 0.3 },
  );
};

const pad = (pen, x, y, k, rot) => {
  const { ctx } = pen;
  at(
    ctx,
    x,
    y,
    k,
    () => {
      pen.shape(
        [
          [-34, -10],
          [0, -14],
          [34, -10],
          [46, 18],
          [32, 26],
          [15, 12],
          [-15, 12],
          [-32, 27],
          [-46, 18],
        ],
        { fill: "#2b2229", w: 2.8 },
      );
      pen.dot(-19, 1, 6, "#8d8377");
      pen.dot(19, 1, 5, C.blood);
      pen.dot(9, 5, 3, C.mustard);
    },
    rot,
  );
};

const paintRoom = (ctx, pen, W, H, S) => {
  const { x, y, k } = S;
  // Wall: faded stripes, stars that somebody cut out by hand
  ctx.fillStyle = "#2a2430";
  ctx.fillRect(0, 0, W, y + 10);
  for (let i = 0, u = -10; u < W; i++, u += 46 + pen.r() * 8) {
    const l = [];
    for (let v = -10; v < y + 20; v += 40)
      l.push([u + 4 * noise(v * 0.01 + i), v]);
    pen.line(l, { w: 13, color: "#312a38", taper: 0, wob: 1, step: 30 });
    pen.line(l, { w: 1.3, alpha: 0.6, taper: 0, wob: 1, step: 30 });
  }
  // Floorboards run towards us
  ctx.fillStyle = "#33222b";
  ctx.fillRect(0, y, W, H - y);
  for (let i = -16; i < 17; i++) {
    const a = x + i * 58 * k;
    const b = x + i * 150 * k;
    pen.line(
      [
        [a, y],
        [lerp(a, b, 0.5), lerp(y, H, 0.5)],
        [b, H + 10],
      ],
      { w: 2.6, taper: 0, wob: 1.6, step: 24 },
    );
  }
  for (let i = 0; i < 26; i++) {
    const v = pen.r();
    const cy = lerp(y, H, v ** 1.3);
    const cx = pen.r() * W;
    pen.line(
      [
        [cx, cy],
        [cx + (30 + v * 60) * k, cy + 2],
      ],
      { w: 2, alpha: 0.7, taper: 0.1 },
    );
  }
  pen.shape(
    [
      [-10, y - 18 * k, 1],
      [W + 10, y - 20 * k, 1],
      [W + 10, y + 4, 1],
      [-10, y + 4, 1],
    ],
    { fill: "#3a2531", w: 3, edge: 0.2, step: 30, blotch: 0 },
  );
};

const paintThings = (_ctx, pen) => {
  // Left: a stack of boxes with the names worn off, and a paper rocket
  let by = 0;
  for (const [w, h, c, dx] of [
    [124, 22, "#39554b", 0],
    [116, 18, C.bloodDark, 7],
    [122, 20, "#4c3350", -4],
    [104, 17, "#8a6a32", 9],
    [112, 19, "#2c3f49", 2],
  ]) {
    const b = pen.shape(crooked(pen, -318 + dx, by - h, w, h, 1.6), {
      fill: c,
      w: 2.6,
    });
    pen.hatch(b, { gap: 6, len: 12, alpha: 0.35 });
    pen.shape(crooked(pen, -306 + dx, by - h + 5, 32, h - 10, 0.8), {
      fill: C.boneDim,
      w: 1.4,
      again: 0,
    });
    by -= h;
  }
  // The rug, worn through where the cushions go
  for (const [r, c] of [
    [1, "#4c2226"],
    [0.82, "#6f654d"],
    [0.68, "#5a1a20"],
  ])
    pen.shape(
      ellipse(4, 126, 330 * r, 78 * r, 20).map(([a, b], i) => [
        a + 5 * noise(i * 1.7),
        b + 3 * noise(i * 2.3),
      ]),
      { fill: c, w: 2.6 },
    );
  // Cables, then what they lead to
  for (const pts of [
    [
      [-40, 0],
      [-96, 40],
      [-30, 74],
      [-128, 100],
      [-116, 128],
    ],
    [
      [44, 0],
      [120, 34],
      [62, 66],
      [140, 88],
      [116, 124],
    ],
  ]) {
    pen.line(pts, { w: 5, taper: 0, wob: 1 });
    pen.line(pts, { w: 2, taper: 0, wob: 1, color: "#6a5964" });
  }
  cushion(pen, -122, 156, 1.15, "#39554b", "#7f9b84");
  cushion(pen, 128, 152, 1.15, "#7a5a2a", C.mustard);
  pad(pen, -112, 138, 0.9, -0.16);
  pad(pen, 122, 134, 0.9, 0.2);
  // A glass of milk, gone warm
  pen.shape(
    [
      [218, 70, 1],
      [246, 70, 1],
      [241, 112, 1],
      [223, 112, 1],
    ],
    { fill: "#9db0a4", w: 2.6 },
  );
  pen.shape(
    [
      [221, 84, 1],
      [243, 84, 1],
      [240, 110, 1],
      [224, 110, 1],
    ],
    { fill: C.bone, w: 1.4, again: 0 },
  );
};

const paintBed = (_, pen) => {
  // The corner of a bed with a quilt made of other quilts
  const top = -118;
  pen.shape(
    [
      [316, -196, 1],
      [340, -200, 1],
      [344, 58, 1],
      [320, 60, 1],
    ],
    { fill: C.wood, w: 3.2 },
  );
  pen.shape(ellipse(328, -206, 15, 14, 9), { fill: C.woodLight, w: 3 });
  const cols = [C.blood, "#39554b", C.boneDim, "#4c3350", "#8a6a32", "#2c3f49"];
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 7; i++) {
      const px = 338 + i * 56;
      const py = top + j * 50 + 5 * noise(i * 1.1 + j);
      const sq = pen.shape(crooked(pen, px, py, 58, 52, 3), {
        fill: cols[(i * 2 + j * 3) % cols.length],
        w: 2,
      });
      if ((i + j) % 3 === 0)
        pen.hatch(sq, { gap: 7, len: 20, alpha: 0.4, angle: 0.8 });
      pen.stitches(
        [
          [px + 4, py + 2],
          [px + 54, py + 2],
        ],
        { gap: 11, len: 8, w: 1.4, holes: false },
      );
    }
};

export const crt = {
  id: "crt",
  *paint(W, H, wide, res) {
    const base = plate(W, H, res);
    const { ctx } = base;
    const pen = createPen(ctx, 1201);
    const S = wide
      ? {
          x: W * 0.71,
          y: H * 0.7,
          k: Math.min((H * 0.7 - 84) / 616, (W * 0.58) / 760),
        }
      : { x: W * 0.5, y: H * 0.5, k: Math.min((H * 0.5 - 76) / 616, W / 640) };
    paintRoom(ctx, pen, W, H, S);
    yield;
    for (const part of [
      paintSky,
      paintFrame,
      paintBed,
      paintSet,
      paintThings,
    ]) {
      at(ctx, S.x, S.y, S.k, () => part(ctx, pen));
      yield;
    }
    // Everything the television doesn't reach is night
    const [lx, ly] = [S.x, S.y - 90 * S.k];
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    radial(
      ctx,
      lx,
      ly,
      Math.max(W, H) * 1.05,
      [
        [0, "#f4ffe9"],
        [0.13, "#c3d4bb"],
        [0.3, "#646e76"],
        [0.55, "#33323f"],
        [1, "#1d1b29"],
      ],
      1,
      0.94,
    );
    ctx.restore();
    // The window keeps its own light
    ctx.save();
    ctx.translate(S.x, S.y);
    ctx.scale(S.k, S.k);
    clipGlass(ctx);
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.5;
    paintComet(ctx, 0.9);
    ctx.restore();
    yield;
    grain(ctx, 0, 0, W, H, 0.34);
    yield;

    // Light layers, laid over the room every frame
    const glow = plate(W / 2, H / 2, res * 0.7);
    glow.ctx.scale(0.5, 0.5);
    radial(glow.ctx, lx, ly, 470 * S.k, [
      [0, `rgba(${LIGHT},.8)`],
      [0.16, `rgba(${LIGHT},.42)`],
      [0.42, `rgba(${LIGHT},.17)`],
      [1, `rgba(${LIGHT},0)`],
    ]);
    // It spills forward over the boards, between the cushions
    const f = glow.ctx.createLinearGradient(0, S.y, 0, S.y + 260 * S.k);
    f.addColorStop(0, `rgba(${LIGHT},.55)`);
    f.addColorStop(1, `rgba(${LIGHT},0)`);
    glow.ctx.fillStyle = f;
    // Laid down a bit wider each time: soft edges without ctx.filter, which
    // Safari doesn't have.
    glow.ctx.globalAlpha = 0.2;
    for (let d = -27; d <= 27; d += 9) {
      trace(glow.ctx, [
        [S.x - 80 * S.k - d, S.y + 4],
        [S.x + 80 * S.k + d, S.y + 4],
        [S.x + 270 * S.k + d, S.y + 260 * S.k],
        [S.x - 270 * S.k - d, S.y + 260 * S.k],
      ]);
      glow.ctx.fill();
    }

    yield;

    const sky = plate(W / 2, H / 2, res * 0.7);
    sky.ctx.scale(0.5, 0.5);
    at(sky.ctx, S.x, S.y, S.k, () => {
      sky.ctx.save();
      clipGlass(sky.ctx);
      paintComet(sky.ctx, 0.5);
      sky.ctx.restore();
      // and its light lands on the floor, bars and all
      for (const [a, b] of [
        [-250, -98],
        [-82, 82],
        [98, 250],
      ]) {
        trace(sky.ctx, [
          [a, 8],
          [b, 8],
          [b * 1.5 - 70, 220],
          [a * 1.5 - 70, 220],
        ]);
        const m = sky.ctx.createLinearGradient(0, 0, 0, 230);
        m.addColorStop(0, "rgba(214,228,204,.2)");
        m.addColorStop(1, "rgba(214,228,204,0)");
        sky.ctx.fillStyle = m;
        sky.ctx.fill();
      }
    });

    const tube = sample(SCREEN, true, 6);
    const st = { on: 1, want: 1, off: 0, sky: 0 };
    return {
      base: base.canvas,
      poke() {
        st.off = st.off > 0 ? 0 : 3.4;
      },
      live(g, t, dt, still) {
        st.off = Math.max(0, st.off - dt);
        st.want = st.off > 0 ? 0 : 1;
        st.on = still ? st.want : damp(st.on, st.want, st.want ? 5 : 16, dt);
        st.sky = still ? 1 - st.on : damp(st.sky, 1 - st.want, 2.2, dt);
        const flick = still
          ? 0.86
          : 0.8 + 0.13 * noise(t * 7.3) + 0.09 * noise(t * 21);
        g.save();
        g.globalCompositeOperation = "screen";
        g.globalAlpha = clamp(st.on * flick);
        g.drawImage(glow.canvas, 0, 0, W, H);
        g.globalAlpha = clamp(0.45 + st.sky * 0.55);
        g.drawImage(sky.canvas, 0, 0, W, H);
        g.restore();
        at(g, S.x, S.y, S.k, () => {
          trace(g, tube);
          g.clip();
          if (st.on < 0.98) {
            g.globalAlpha = 1 - st.on;
            g.fillStyle = "#0c0f10";
            g.fillRect(-90, -170, 180, 130);
            // The last line of light
            g.globalAlpha = clamp(st.on * 5);
            g.fillStyle = "#e9f6dd";
            g.fillRect(
              -74 * clamp(st.on * 1.6),
              -106,
              148 * clamp(st.on * 1.6),
              3.4,
            );
          } else if (!still) {
            // The picture rolls, as it does
            const roll = ((t * 34) % 170) - 170;
            g.globalAlpha = 0.16;
            g.fillStyle = "#f3ffe6";
            g.fillRect(-90, roll + 6, 180, 26);
          }
        });
        if (still) return;
        // A few stars that can't keep still
        g.save();
        g.fillStyle = "#f4efcf";
        for (let i = 0; i < 9; i++) {
          const a = i * 2.39;
          const sx = S.x + (-220 + ((i * 97) % 440)) * S.k;
          const sy = S.y + (-548 + ((i * 53) % 150)) * S.k;
          g.globalAlpha = 0.35 + 0.35 * noise(t * 1.7 + a * 9);
          g.beginPath();
          g.arc(sx, sy, 1.7 * S.k + 0.4, 0, TAU);
          g.fill();
        }
        g.restore();
      },
    };
  },
};
