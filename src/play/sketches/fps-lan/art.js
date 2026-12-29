import { noise, TAU } from "../../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  sample,
  trace,
} from "../../../scene/night/ink";
import { NIGHT as C } from "../../../scene/night/room";
import { makeSprite } from "../../../scene/sprite";
import { BALL_R, TARGET_R } from "./arena";

/*
  A greybox level as it would look on a kitchen table: graph paper, wooden toy
  blocks, a lead ball on rails and a player in a newspaper hat.
*/

export const SERVER = "#2f7396"; // the server's version of things, on paper
export const SERVER_ON_DARK = "#8fc0d8";
export const CLIENT = "#c2352f";
export const YES = "#3f7d4f";
export const RUNNER = 1.3; // how large you and your ghost are drawn

const paintPaper = (ctx, pen, plan) => {
  const { w, h } = plan;
  // The table, in case the stage is wider than the sheet
  ctx.fillStyle = "#1f1419";
  ctx.fillRect(-80, -80, w + 160, h + 160);
  const sheet = sample(
    [
      [3, 5, 1],
      [w * 0.4, 2],
      [w - 4, 4, 1],
      [w - 2, h * 0.5],
      [w - 5, h - 3, 1],
      [w * 0.6, h - 5],
      [4, h - 4, 1],
      [6, h * 0.4],
    ],
    true,
    14,
  );
  pen.wash(sheet, "#b5a985", { edge: 0.36, blotch: 0.2 });
  pen.inside(sheet, () => {
    const cell = 24;
    for (let x = 6, i = 0; x < w; x += cell, i++)
      pen.line(
        [
          [x, -4],
          [x + noise(i) * 2, h / 2],
          [x, h + 4],
        ],
        {
          w: i % 4 ? 1 : 1.9,
          color: "#4d6d74",
          alpha: i % 4 ? 0.34 : 0.55,
          taper: 0,
          wob: 0.6,
          step: 40,
        },
      );
    for (let y = 6, i = 0; y < h; y += cell, i++)
      pen.line(
        [
          [-4, y],
          [w / 2, y + noise(i + 40) * 2],
          [w + 4, y],
        ],
        {
          w: i % 4 ? 1 : 1.9,
          color: "#4d6d74",
          alpha: i % 4 ? 0.34 : 0.55,
          taper: 0,
          wob: 0.6,
          step: 40,
        },
      );
    // Folds, and a ring left by a cup
    for (const x of [w * 0.34, w * 0.67]) {
      const g = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
      g.addColorStop(0, "rgba(20,12,10,0)");
      g.addColorStop(0.48, "rgba(20,12,10,.2)");
      g.addColorStop(0.52, "rgba(255,245,215,.2)");
      g.addColorStop(1, "rgba(255,245,215,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 16, 0, 32, h);
    }
    const cx = w * 0.86;
    const cy = h * 0.2;
    pen.line(ellipse(cx, cy, 34, 32, 12), {
      w: 5,
      color: "#5b3420",
      alpha: 0.32,
      closed: true,
      wob: 1.6,
    });
    pen.line(ellipse(cx + 5, cy + 4, 33, 32, 12), {
      w: 2,
      color: "#5b3420",
      alpha: 0.3,
      closed: true,
      wob: 2,
    });
    const v = ctx.createRadialGradient(
      w / 2,
      h / 2,
      h * 0.36,
      w / 2,
      h / 2,
      w * 0.62,
    );
    v.addColorStop(0, "rgba(28,14,20,0)");
    v.addColorStop(1, "rgba(28,14,20,.52)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  });
};

/** Toy-railway track: sleepers, then two rails. */
const paintRail = (pen, rail) => {
  const pts = rail.pts.map((p) => [p[0], p[1], 1]);
  const l = sample(pts, !!rail.loop, 5);
  if (rail.loop) l.push(l[0], l[1], l[2]);
  let gone = 0;
  for (let i = 1; i < l.length; i++) {
    const dx = l[i][0] - l[i - 1][0];
    const dy = l[i][1] - l[i - 1][1];
    const d = Math.hypot(dx, dy) || 1;
    gone += d;
    if (gone < 15) continue;
    gone = 0;
    const nx = (-dy / d) * 9;
    const ny = (dx / d) * 9;
    pen.line(
      [
        [l[i][0] - nx, l[i][1] - ny],
        [l[i][0] + nx, l[i][1] + ny],
      ],
      { w: 4.4, color: "#5c4633", alpha: 0.85, taper: 0, wob: 0.5, step: 4 },
    );
  }
  for (const s of [-4.5, 4.5]) {
    const side = l.map(([x, y], i) => {
      const a = l[Math.max(0, i - 1)];
      const b = l[Math.min(l.length - 1, i + 1)];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1;
      return [x + (-dy / d) * s, y + (dx / d) * s];
    });
    pen.line(side, { w: 2.3, taper: 0, wob: 0.6, raw: true });
  }
  if (!rail.loop)
    for (const [x, y] of rail.pts) {
      pen.dot(x, y, 7);
      pen.dot(x - 1, y - 1, 4, "#8a6a35");
    }
};

const TONES = [
  { top: "#5d7f8c", side: "#38525e", trim: "#a9c4c9" },
  { top: "#d08a2e", side: "#8f5520", trim: "#f0c983" },
  { top: "#9c3a34", side: "#641f22", trim: "#dc8a78" },
];

const paintBlock = (ctx, pen, b) => {
  const T = TONES[b.tone];
  const side = 11;
  const { hx, hy } = b;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = "rgba(18,8,14,.42)";
  ctx.beginPath();
  ctx.moveTo(-hx + 4, hy);
  ctx.lineTo(hx + 1, -hy + 4);
  ctx.lineTo(hx + 14, -hy + 16);
  ctx.lineTo(hx + 14, hy + 12);
  ctx.lineTo(-hx + 14, hy + 12);
  ctx.fill();
  const j = () => (pen.r() - 0.5) * 3;
  // Near side, then the top
  pen.shape(
    [
      [-hx, hy - side - 4, 1],
      [hx, hy - side - 4, 1],
      [hx + j() * 0.4, hy, 1],
      [-hx + j() * 0.4, hy, 1],
    ],
    { fill: T.side, w: 2.8 },
  );
  const top = pen.shape(
    [
      [-hx + j() * 0.5, -hy + j() * 0.5, 1],
      [0, -hy + j() * 0.6],
      [hx + j() * 0.5, -hy + j() * 0.5, 1],
      [hx + j() * 0.3, hy - side, 1],
      [0, hy - side + j() * 0.4],
      [-hx + j() * 0.3, hy - side, 1],
    ],
    { fill: T.top, w: 3, edge: 0.3 },
  );
  pen.inside(top, () => {
    // Paint worn through to the wood, and its grain
    const long = hx > hy;
    for (let i = 0; i < 7; i++) {
      const u = (pen.r() * 2 - 1) * (long ? hy : hx);
      pen.line(
        long
          ? [
              [-hx, u],
              [0, u + 2 * noise(i)],
              [hx, u + 1],
            ]
          : [
              [u, -hy],
              [u + 2 * noise(i), 0],
              [u + 1, hy],
            ],
        { w: 1.1, alpha: 0.3, wob: 1.6, taper: 0.2 },
      );
    }
    pen.line(
      [
        [-hx + 4, -hy + 4.5],
        [hx - 5, -hy + 4],
      ],
      { w: 2.2, color: T.trim, alpha: 0.75, wob: 0.9 },
    );
    pen.line(
      [
        [-hx + 4.5, -hy + 5],
        [-hx + 4.5, hy - side - 6],
      ],
      { w: 1.8, color: T.trim, alpha: 0.55, wob: 0.9 },
    );
  });
  ctx.restore();
};

/** The rim: rulers and pencils nobody put away. */
const paintRim = (ctx, pen, plan) => {
  const { w, h, rim } = plan;
  const stick = (x, y, len, down, fill, ticks) => {
    ctx.save();
    ctx.translate(x, y);
    if (down) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = "rgba(18,8,14,.4)";
    ctx.fillRect(3, 6, len, rim - 3);
    pen.shape(
      [
        [0, 1, 1],
        [len, 0, 1],
        [len, rim - 3, 1],
        [0, rim - 2, 1],
      ],
      { fill, w: 2.6, blotch: 0.08 },
    );
    if (ticks)
      for (let u = 6, i = 0; u < len - 4; u += 8, i++)
        pen.line(
          [
            [u, rim - 3],
            [u, rim - (i % 5 ? 7 : 11)],
          ],
          { w: 1.3, taper: 0, wob: 0.2, alpha: 0.85, step: 3 },
        );
    else
      pen.line(
        [
          [6, 5],
          [len - 8, 5],
        ],
        { w: 1.8, color: "#f0c983", alpha: 0.5, wob: 0.8 },
      );
    ctx.restore();
  };
  stick(0, 0, w * 0.62, false, "#c08a3a", true);
  stick(w * 0.625, 1, w * 0.375, false, "#7d2b2c", false);
  stick(0, h - rim + 1, w * 0.36, false, "#33574b", false);
  stick(w * 0.365, h - rim + 2, w * 0.64, false, "#c08a3a", true);
  stick(rim - 2, rim, h - rim * 2, true, "#8a5a3a", false);
  stick(w, rim, h - rim * 2, true, "#8a5a3a", false);
};

export const paintArena = (ctx, plan) => {
  const pen = createPen(ctx, 52);
  paintPaper(ctx, pen, plan);
  for (const rail of plan.rails) paintRail(pen, rail);
  // Where you start: a chalk cross
  const { x, y } = plan.start;
  for (const [a, b] of [
    [
      [x - 15, y - 13],
      [x + 14, y + 14],
    ],
    [
      [x + 15, y - 14],
      [x - 14, y + 13],
    ],
  ])
    pen.line([a, b], { w: 4.4, color: CLIENT, alpha: 0.55, wob: 1.4 });
  for (const b of plan.blocks) paintBlock(ctx, pen, b);
  paintRim(ctx, pen, plan);
  grain(ctx, 0, 0, plan.w, plan.h, 0.5);
};

/* ----------------------------------------------------------- pieces */

/** The player from above, facing +x, in a hat folded from a newspaper. */
const paintRunner = (ctx) => {
  const pen = createPen(ctx, 19);
  pen.shape(
    [
      [5, -14],
      [8, -5],
      [8, 5],
      [5, 14],
      [-5, 15.4],
      [-10, 8],
      [-10, -8],
      [-5, -15.4],
    ],
    { fill: "#c8372f", w: 2.4 },
  );
  const hat = [
    [15, 0, 1],
    [2, -8],
    [-12, 0, 1],
    [2, 8],
  ];
  pen.shape(hat, { fill: "#fbf6e9", w: 2.4, edge: 0.12 });
  pen.line(
    [
      [14, 0],
      [-12, 0],
    ],
    { w: 2, wob: 0.6, taper: 0.1 },
  );
  for (const [x0, y0, x1, y1] of [
    [-6, -3, 4, -5.4],
    [-3, -1.6, 7, -2.8],
    [-6, 3, 3, 5.4],
    [-2, 1.8, 6, 2.6],
  ])
    pen.line(
      [
        [x0, y0],
        [x1, y1],
      ],
      { w: 1, alpha: 0.75, wob: 0.6, step: 3 },
    );
};

/** The same outline, in the server's ink: hatched, no colour of its own. */
const paintGhost = (ctx) => {
  const pen = createPen(ctx, 20);
  const body = [
    [5, -13],
    [8, -5],
    [15, 0, 1],
    [8, 5],
    [5, 13],
    [-4, 14],
    [-8, 7],
    [-13, 0, 1],
    [-8, -7],
    [-4, -14],
  ];
  const poly = sample(body, true, 4);
  ctx.globalAlpha = 0.42;
  trace(ctx, poly);
  ctx.fillStyle = "#bfe0ea";
  ctx.fill();
  ctx.globalAlpha = 1;
  pen.hatch(poly, {
    angle: 0.8,
    gap: 4.4,
    w: 1.5,
    len: 40,
    color: SERVER,
    alpha: 0.95,
  });
  pen.line(poly, { w: 2.8, color: SERVER, closed: true, raw: true, wob: 0.8 });
};

/** A painted plate on a stand. */
const paintTarget = (ctx) => {
  const pen = createPen(ctx, 33);
  const R = TARGET_R;
  for (const s of [-1, 1])
    pen.shape(
      [
        [s * (R - 5), -7, 1],
        [s * (R + 4), -6, 1],
        [s * (R + 4), 7, 1],
        [s * (R - 5), 6, 1],
      ],
      { fill: "#3a2a33", w: 2 },
    );
  pen.shape(ellipse(0, 0, R, R, 12), { fill: "#efe5cb", w: 2.8, edge: 0.2 });
  pen.shape(ellipse(0, 0, R * 0.74, R * 0.74, 11), {
    fill: "#b5342f",
    w: 1.5,
    again: 0,
  });
  pen.shape(ellipse(0, 0, R * 0.48, R * 0.48, 10), {
    fill: "#efe5cb",
    w: 1.5,
    again: 0,
    edge: 0.1,
  });
  pen.shape(ellipse(0, 0, R * 0.24, R * 0.24, 8), {
    fill: "#b5342f",
    w: 1.4,
    again: 0,
  });
};

const paintBall = (ctx) => {
  const pen = createPen(ctx, 44);
  const R = BALL_R;
  const poly = pen.shape(ellipse(0, 0, R, R, 12), {
    fill: "#2b2430",
    w: 2.6,
    edge: 0.5,
  });
  pen.hatch(poly, { angle: 0.6, gap: 5, w: 1.2, alpha: 0.6, len: 22 });
  pen.stitches(
    [
      [-R * 0.8, -3],
      [0, 3],
      [R * 0.8, -2],
    ],
    { gap: 6, len: 8, w: 1.7, holes: false },
  );
};

/** Verdicts, stamped with a loaded brush. */
const paintTick = (ctx, color) => {
  const pen = createPen(ctx, 71);
  const l = [
    [-13, 1],
    [-5, 11, 1],
    [14, -13],
  ];
  pen.line(l, { w: 11, color: "#f3ead2", taper: 0.05, wob: 1 });
  pen.line(l, { w: 6, color, taper: 0.1, wob: 1 });
};
const paintCross = (ctx, color, edge = "#f3ead2") => {
  const pen = createPen(ctx, 73);
  const a = [
    [-12, -11],
    [12, 12],
  ];
  const b = [
    [12, -12],
    [-11, 11],
  ];
  for (const l of [a, b])
    pen.line(l, { w: 10.5, color: edge, taper: 0.05, wob: 1 });
  for (const l of [a, b]) pen.line(l, { w: 5.6, color, taper: 0.12, wob: 1 });
};

/** A plank of dark wood for the score above and the controls below. */
const paintPlank = (ctx, w, h, seed) => {
  const pen = createPen(ctx, seed);
  ctx.fillStyle = C.woodDark;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < h / 3.4; i++) {
    const y = pen.r() * h;
    const x = pen.r() * w;
    const l = 120 + pen.r() * 260;
    pen.line(
      [
        [x - l / 2, y],
        [x, y + noise(i) * 5],
        [x + l / 2, y + 1],
      ],
      {
        w: 1.3,
        alpha: 0.65,
        wob: 1.4,
        taper: 0.3,
        color: i % 4 ? INK : "#4c3040",
      },
    );
  }
  for (const [y, c, lw] of [
    [1.5, C.woodLight, 3.4],
    [h - 1.5, C.woodLight, 3.4],
    [4.5, INK, 2],
    [h - 4.5, INK, 2],
  ])
    pen.line(
      [
        [-6, y],
        [w / 2, y + 0.6],
        [w + 6, y],
      ],
      { w: lw, color: c, taper: 0, wob: 0.7, step: 20 },
    );
  for (const x of [9, w - 9]) {
    pen.dot(x, h / 2, 3.4);
    pen.dot(x - 0.8, h / 2 - 1, 1.5, C.boneDim);
  }
  grain(ctx, 0, 0, w, h, 0.4);
};

/** A coat button: the bead on the ping slider. */
const paintButton = (ctx) => {
  const pen = createPen(ctx, 81);
  pen.shape(ellipse(0, 0, 14, 14, 11), { fill: "#c2352f", w: 2.6 });
  pen.line(ellipse(0, 0, 9.6, 9.6, 10), {
    w: 1.4,
    closed: true,
    alpha: 0.7,
    wob: 0.6,
  });
  for (const [x, y] of [
    [-3, -3],
    [3, -3],
    [-3, 3],
    [3, 3],
  ])
    pen.dot(x, y, 1.9);
  pen.line(
    [
      [-3, -3],
      [3, 3],
    ],
    { w: 1.7, color: C.bone, taper: 0, wob: 0.2 },
  );
  pen.line(
    [
      [3, -3],
      [-3, 3],
    ],
    { w: 1.7, color: C.bone, taper: 0, wob: 0.2 },
  );
};

/** A loaded brush dragged sideways, for the cheat button. */
const paintBrush = (ctx, w, h, color) => {
  const pen = createPen(ctx, 91);
  const top = [];
  const bottom = [];
  for (let x = 0; x <= w - 16; x += 14) {
    top.push([x, 3 + noise(x * 0.05) * 2.2]);
    bottom.unshift([x, h - 3 + noise(x * 0.05 + 9) * 2.2]);
  }
  trace(
    ctx,
    sample([...top, [w - 8, h * 0.3], [w - 12, h * 0.7], ...bottom], true, 5),
  );
  ctx.fillStyle = color;
  ctx.fill();
  for (let y = 5; y < h - 3; y += 3.6)
    pen.line(
      [
        [w - 34, y],
        [w - 4 - pen.r() * 12, y + pen.r() * 2 - 1],
      ],
      { w: 3.4, color, taper: 0.5, wob: 0.8 },
    );
  for (let i = 0; i < 5; i++) {
    const y = 6 + pen.r() * (h - 12);
    pen.line(
      [
        [w * (0.1 + pen.r() * 0.3), y],
        [w * (0.6 + pen.r() * 0.3), y + 1],
      ],
      { w: 1.2, color: "#2a0d10", alpha: 0.35, wob: 1 },
    );
  }
};

export const createSprites = (arena, host, k, top, bottom, res) => {
  const { plan } = arena;
  const s = k * res * 1.2;
  const piece = (r, paint) => makeSprite(r * 2, r * 2, r, r, s, paint);
  return {
    base: makeSprite(plan.w, plan.h, 0, 0, k * res, (c) => paintArena(c, plan)),
    runner: piece(19, paintRunner),
    ghost: piece(19, paintGhost),
    target: piece(TARGET_R + 7, paintTarget),
    ball: piece(BALL_R + 3, paintBall),
    tick: piece(20, (c) => paintTick(c, YES)),
    cross: piece(20, (c) => paintCross(c, CLIENT)),
    wall: makeSprite(host.w, top, 0, 0, res, (c) =>
      paintPlank(c, host.w, top, 61),
    ),
    panel: makeSprite(host.w, bottom, 0, 0, res, (c) =>
      paintPlank(c, host.w, bottom, 63),
    ),
    knob: makeSprite(34, 34, 17, 17, res * 1.2, paintButton),
    brush: (w, h, color) =>
      makeSprite(w, h, 0, 0, res, (c) => paintBrush(c, w, h, color)),
  };
};

/** Ink puddle under a moving piece. */
export const shadow = (ctx, x, y, r) => {
  ctx.fillStyle = "rgba(18,8,14,.38)";
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 6, r, r * 0.92, 0, 0, TAU);
  ctx.fill();
};
