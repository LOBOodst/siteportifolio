import { TAU } from "../../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  sample,
  trace,
} from "../../../scene/night/ink";
import { NIGHT } from "../../../scene/night/room";
import { makeSprite } from "../../../scene/sprite";
import { TILE } from "./map";

/*
  Everything inside the picture tube, in world units (the screen is 480 x 480).
  Ships are drawn with the nose up, so angle 0 always means "facing up".
*/

const C = NIGHT;
const GROUND = "#69564e";
const LIP = "#98806f";
const DEEP = "#150e10";
const PURPLE = "#74408a";
const LILAC = "#cfc6ea";
const STEEL = "#8b8a92";

/* -------------------------------------------------------------- ground */

const crack = (pen, mask, wide) => {
  const { ctx } = pen;
  const h = TILE / 2;
  const arms = [
    [1, h, 0],
    [2, TILE, h],
    [4, h, TILE],
    [8, 0, h],
  ].filter(([bit]) => mask & bit);
  const end = arms.length === 1;
  // A corner is cut short, so stairs in the map read as one slanted crack.
  const lean = arms.length === 2 ? 0.36 : 0.12;
  let cx = h + (pen.r() - 0.5) * 8;
  let cy = h + (pen.r() - 0.5) * 8;
  for (const [, ex, ey] of arms) {
    cx += (ex - h) * lean;
    cy += (ey - h) * lean;
  }
  const mid = end ? 0.6 : wide ? 8.5 : 2.6;
  const shapes = arms.map(([, ex, ey]) => {
    // Every crack is 5 wide where it leaves the tile, so neighbours meet.
    const dx = cx - ex;
    const dy = cy - ey;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const vertical = ex === h;
    const e0 = vertical ? [2.5, 0] : [0, 2.5];
    const s = vertical ? Math.sign(nx || 1) : Math.sign(ny || 1);
    const m = wide ? 6 : 2.4;
    const left = [];
    const right = [];
    for (const [t, amp] of [
      [0.34, 7],
      [0.7, 9],
    ]) {
      const kink = (pen.r() - 0.5) * amp;
      const px = ex + dx * t + nx * kink;
      const py = ey + dy * t + ny * kink;
      const w = m * (0.6 + t * 0.6);
      left.push([px + nx * w, py + ny * w, 1]);
      right.unshift([px - nx * w, py - ny * w, 1]);
    }
    return [
      [ex + e0[0] * s, ey + e0[1] * s, 1],
      ...left,
      [cx + nx * mid, cy + ny * mid, 1],
      [cx - nx * mid, cy - ny * mid, 1],
      ...right,
      [ex - e0[0] * s, ey - e0[1] * s, 1],
    ];
  });
  // The far lip catches the light, the near one is in shade
  ctx.save();
  ctx.translate(1.6, 2.6);
  for (const p of shapes) {
    trace(ctx, p);
    ctx.strokeStyle = LIP;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
  for (const p of shapes) {
    trace(ctx, p);
    ctx.fillStyle = DEEP;
    ctx.fill();
  }
  if (wide && !end) {
    // Layers of rock going down
    for (const p of shapes) {
      pen.inside(p, () => {
        pen.line(
          p.map(([x, y]) => [x + 1.5, y + 3]),
          { w: 1.4, color: "#4a3a3c", closed: true, wob: 0.8, step: 4 },
        );
      });
    }
  }
  for (const p of shapes) {
    pen.line(p.slice(0, 4), { w: 1.8, taper: 0, wob: 0.5, step: 4 });
    pen.line(p.slice(4), { w: 1.8, taper: 0, wob: 0.5, step: 4 });
  }
  // Hairline cracks running off the corners
  for (let i = 0; i < (end ? 3 : 2); i++) {
    const a = pen.r() * TAU;
    const l = 9 + pen.r() * 8;
    pen.line(
      [
        [cx, cy],
        [cx + Math.cos(a) * l * 0.6 + 2, cy + Math.sin(a) * l * 0.6, 1],
        [cx + Math.cos(a) * l, cy + Math.sin(a) * l + 2],
      ],
      { w: 1.5, taper: 0.7, wob: 0.4, step: 3 },
    );
  }
};

const crater = (pen, x, y, r) => {
  const { ctx } = pen;
  const rim = sample(ellipse(x, y, r, r * 0.72, 10), true, 2);
  trace(ctx, rim);
  ctx.fillStyle = "#463738";
  ctx.fill();
  pen.inside(rim, () => {
    trace(
      ctx,
      sample(ellipse(x + r * 0.2, y + r * 0.34, r, r * 0.7, 10), true, 2),
    );
    ctx.fillStyle = "#6d5a50";
    ctx.fill();
  });
  pen.line(rim, { w: 1.5, closed: true, raw: true, wob: 0.3 });
  pen.line(
    [
      [x - r * 0.9, y + r * 0.66],
      [x, y + r * 0.98],
      [x + r * 0.95, y + r * 0.6],
    ],
    { w: 1.5, color: LIP, taper: 0.4 },
  );
};

const paintTile = (ctx, id) => {
  const pen = createPen(ctx, 900 + id * 7);
  ctx.beginPath();
  ctx.rect(0, 0, TILE, TILE);
  ctx.clip();
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, TILE, TILE);
  // Scratches, kept away from the edges so that no seam shows
  for (let i = 0; i < 1 + (id % 3) * 2; i++) {
    const x = 6 + pen.r() * 32;
    const y = 6 + pen.r() * 36;
    pen.line(
      [
        [x, y],
        [x + 5 + pen.r() * 5, y + 1],
      ],
      { w: 1.1, color: "#3d2f31", alpha: 0.6, taper: 0.5 },
    );
  }
  if (id >= 20) crack(pen, id % 20, id >= 40);
  else if (id === 3) {
    for (let i = 0; i < 4; i++) {
      const x = 9 + pen.r() * 30;
      const y = 9 + pen.r() * 30;
      pen.shape(ellipse(x, y, 2.6 + pen.r() * 2, 2 + pen.r(), 6), {
        fill: LIP,
        w: 1.2,
        again: 0,
        blotch: 0,
        step: 2,
        wob: 0.2,
      });
    }
  } else if (id === 4) crater(pen, 20 + pen.r() * 8, 22 + pen.r() * 6, 6.5);
  else if (id === 5) {
    crater(pen, 25, 22, 13);
    crater(pen, 11, 38, 3.6);
  }
  grain(ctx, 0, 0, TILE, TILE, 0.34);
};

/** One strip with every tile the map uses. Returns where each one sits. */
export const makeAtlas = (cells, res) => {
  const ids = [...new Set(cells)].sort((a, b) => a - b);
  const px = Math.round(TILE * res);
  const canvas = document.createElement("canvas");
  canvas.width = px * ids.length;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  const slot = new Uint8Array(256);
  for (const [i, id] of ids.entries()) {
    slot[id] = i;
    ctx.save();
    ctx.translate(i * px, 0);
    ctx.scale(px / TILE, px / TILE);
    paintTile(ctx, id);
    ctx.restore();
  }
  return { canvas, slot, px };
};

/* --------------------------------------------------------------- ships */

const mirror = (pts) => [
  ...pts,
  ...pts
    .slice()
    .reverse()
    .filter(([x]) => x !== 0)
    .map(([x, y, c]) => [-x, y, c]),
];

const paintPlayer = (ctx) => {
  const pen = createPen(ctx, 311);
  for (const s of [-1, 1]) {
    const wing = pen.shape(
      [
        [s * 4, -5, 1],
        [s * 25, 11, 1],
        [s * 24, 18, 1],
        [s * 6, 14, 1],
      ],
      { fill: STEEL, w: 2.4, step: 3, wob: 0.5 },
    );
    pen.hatch(wing, { angle: 0.6, gap: 4, len: 8, w: 0.9, alpha: 0.5 });
    pen.line(
      [
        [s * 9, 1],
        [s * 23, 13],
      ],
      { w: 2, color: C.bloodLight, taper: 0.1, wob: 0.3 },
    );
    pen.shape(
      [
        [s * 4, 13, 1],
        [s * 12, 21, 1],
        [s * 10, 25, 1],
        [s * 3, 21, 1],
      ],
      { fill: "#5e5c66", w: 2, step: 3, wob: 0.4, again: 0 },
    );
  }
  pen.shape(
    mirror([
      [0, -28, 1],
      [4, -14],
      [7, 4],
      [6, 18, 1],
      [3, 23, 1],
    ]),
    { fill: "#b9b5ac", w: 2.6, step: 3, wob: 0.5 },
  );
  pen.shape(ellipse(0, -7, 3.4, 7, 8), {
    fill: C.mustard,
    w: 1.9,
    step: 2,
    wob: 0.3,
    again: 0,
  });
  pen.line(
    [
      [0, 4],
      [0, 20],
    ],
    { w: 1.6, alpha: 0.7, wob: 0.3 },
  );
  pen.stitches(
    [
      [-5, 9],
      [5, 10],
    ],
    { gap: 4, len: 5, w: 1.2, color: "#c2352f", holes: false },
  );
};

const paintKite = (ctx, tint = PURPLE) => {
  const pen = createPen(ctx, 331);
  // Flames first, so the wings sit on them
  for (const [x, y, a] of [
    [-12, 13, 2.5],
    [-8, 17, 2.1],
    [8, 17, 1.04],
    [12, 13, 0.64],
  ])
    pen.shape(
      [
        [x, y - 3, 1],
        [x + Math.cos(a) * 13, y + Math.sin(a) * 12, 1],
        [x + 1, y + 4, 1],
      ],
      { fill: "#eca03a", w: 1.5, step: 3, again: 0, blotch: 0 },
    );
  for (const s of [-1, 1]) {
    const wing = pen.shape(
      [
        [s * 6, -2, 1],
        [s * 26, 5, 1],
        [s * 29, 0, 1],
        [s * 27, 12, 1],
        [s * 8, 13, 1],
      ],
      { fill: tint, w: 2.4, step: 3, wob: 0.6 },
    );
    pen.hatch(wing, { angle: 0.4, gap: 4, len: 8, w: 1, alpha: 0.5 });
    // Two long prongs: the end it shoots from
    pen.shape(
      [
        [s * 2, 4, 1],
        [s * 3, -23, 1],
        [s * 8, -24, 1],
        [s * 11, 3, 1],
      ],
      { fill: tint, w: 2.3, step: 3, wob: 0.5 },
    );
  }
  pen.shape(ellipse(0, 9, 9, 10, 9), { fill: tint, w: 2.4, step: 3 });
  pen.shape(ellipse(0, 10, 5, 6.5, 8), {
    fill: LILAC,
    w: 1.8,
    step: 2,
    again: 0,
  });
  pen.line(
    [
      [-2, 7],
      [-1, 12],
    ],
    { w: 1.6, color: "#fff", taper: 0.3, wob: 0 },
  );
  pen.stitches(
    [
      [12, 3],
      [20, 11],
    ],
    { gap: 4.4, len: 6, w: 1.2, color: C.bone, holes: false },
  );
};

const paintHeavy = (ctx) => {
  const pen = createPen(ctx, 347);
  for (const [x, a] of [
    [-20, 2],
    [-7, 1.7],
    [7, 1.4],
    [20, 1.1],
  ])
    pen.shape(
      [
        [x - 5, 22, 1],
        [x + Math.cos(a) * 18, 22 + Math.sin(a) * 17, 1],
        [x + 5, 22, 1],
      ],
      { fill: "#eca03a", w: 1.6, step: 3, again: 0, blotch: 0 },
    );
  for (const s of [-1, 1]) {
    pen.shape(
      [
        [s * 9, -14, 1],
        [s * 40, -6, 1],
        [s * 44, 12, 1],
        [s * 33, 22, 1],
        [s * 10, 24, 1],
      ],
      { fill: "#5c2f60", w: 2.8, step: 4 },
    );
    pen.shape(
      [
        [s * 24, 0, 1],
        [s * 25, -31, 1],
        [s * 33, -31, 1],
        [s * 34, 2, 1],
      ],
      { fill: "#3a3337", w: 2.2, step: 3 },
    );
  }
  const hull = pen.shape(
    mirror([
      [0, -24],
      [13, -18],
      [19, 4],
      [13, 26, 1],
    ]),
    { fill: C.blood, w: 3, step: 4 },
  );
  pen.hatch(hull, {
    angle: 1.2,
    gap: 5,
    len: 12,
    alpha: 0.5,
    d: (x) => (x > 6 ? 0.9 : 0.05),
  });
  pen.shape(ellipse(0, -2, 7, 9, 9), { fill: LILAC, w: 2.2, step: 2 });
  pen.stitches(
    [
      [-12, 14],
      [12, 15],
    ],
    { gap: 6, len: 8, w: 1.6, color: C.bone },
  );
  pen.dot(-31, 8, 2.4, C.mustard);
  pen.dot(31, 8, 2.4, C.mustard);
};

/** The boss, nose down: an umbrella of a wing, sewn together in a hurry. */
const paintBoss = (ctx) => {
  const pen = createPen(ctx, 367);
  for (const x of [-52, -26, 26, 52])
    pen.shape(
      [
        [x - 9, -34, 1],
        [x + (x < 0 ? -5 : 5), -62, 1],
        [x + 9, -34, 1],
      ],
      { fill: "#eca03a", w: 2, step: 4, again: 0, blotch: 0 },
    );
  for (const s of [-1, 1]) {
    // Ribs and scallops, like a broken umbrella
    const panels = [
      ["#74408a", 12, 48],
      ["#5a2f6e", 46, 78],
      ["#86508f", 76, 104],
    ];
    for (const [fill, x0, x1] of panels) {
      const y = (x) => -34 + (x / 104) ** 2 * 16;
      const low = (x) => 26 - (x / 104) * 26;
      const p = pen.shape(
        [
          [s * x0, y(x0), 1],
          [s * x1, y(x1), 1],
          [s * (x1 + 2), low(x1) + 10, 1],
          [s * (x0 + x1) * 0.5, low((x0 + x1) / 2) - 6],
          [s * x0, low(x0) + 12, 1],
        ],
        { fill, w: 3, step: 4 },
      );
      pen.hatch(p, { angle: 1.4, gap: 7, len: 14, alpha: 0.35 });
    }
    pen.line(
      [
        [s * 14, -20],
        [s * 60, -18],
        [s * 106, 6],
      ],
      { w: 4.4, taper: 0.05 },
    );
    // Side guns
    pen.shape(
      [
        [s * 56, 0, 1],
        [s * 70, -2, 1],
        [s * 68, 37, 1],
        [s * 58, 38, 1],
      ],
      { fill: "#3a3337", w: 2.6, step: 4 },
    );
    pen.shape(ellipse(s * 63, 0, 11, 11, 10), {
      fill: C.mustard,
      w: 2.6,
      step: 3,
    });
    pen.dot(s * 63, 0, 3.6);
  }
  pen.patch(
    [
      [-88, -14, 1],
      [-70, -20, 1],
      [-68, 2, 1],
      [-85, 6, 1],
    ],
    { fill: "#8a6b2c", print: "plaid", ink2: C.bone },
  );
  pen.stitches(
    [
      [-88, -14],
      [-70, -20],
      [-68, 2],
      [-85, 6],
    ],
    { gap: 7, len: 8, w: 1.5, closed: true },
  );
  const hull = pen.shape(
    mirror([
      [0, -48],
      [22, -42],
      [32, -8],
      [22, 28, 1],
      [9, 34, 1],
    ]),
    { fill: C.blood, w: 3.6, step: 5 },
  );
  pen.hatch(hull, {
    angle: 1.25,
    gap: 6,
    len: 18,
    alpha: 0.5,
    d: (x) => (x > 12 ? 0.9 : 0.05),
  });
  // Cannon
  pen.shape(
    [
      [-10, 24, 1],
      [10, 24, 1],
      [8, 50, 1],
      [-8, 50, 1],
    ],
    { fill: "#2a2328", w: 3, step: 4 },
  );
  pen.line(
    [
      [-9, 44],
      [9, 44],
    ],
    { w: 2.6, color: C.mustard, taper: 0 },
  );
  // Bell jar with whatever powers it
  pen.shape(ellipse(0, -12, 17, 19, 12), { fill: "#22363a", w: 3, step: 3 });
  pen.line(
    [
      [-10, -20],
      [-5, -27],
      [2, -28],
    ],
    { w: 2.4, color: "#dfe9d6", alpha: 0.9 },
  );
  for (const x of [-24, 24]) pen.dot(x, -4, 2.6, C.mustard);
};

const paintBurst = (ctx) => {
  // An ink explosion: three ragged stars, one inside the other
  const pen = createPen(ctx, 389);
  for (const [r, fill] of [
    [27, "#c2452f"],
    [18, "#eca03a"],
    [9, "#fff0c0"],
  ]) {
    const n = 11;
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * TAU;
      const k = r * (i % 2 ? 0.62 : 0.86 + pen.r() * 0.3);
      pts.push([Math.cos(a) * k, Math.sin(a) * k, 1]);
    }
    pen.shape(pts, {
      fill,
      w: r > 20 ? 2.4 : 1.2,
      again: 0,
      step: 4,
      blotch: 0,
    });
  }
};

export const paintHeart = (ctx) => {
  const pen = createPen(ctx, 397);
  pen.shape(
    [
      [0, 10, 1],
      [-10, 0],
      [-9, -8],
      [-3, -9],
      [0, -4, 1],
      [3, -9],
      [9, -8],
      [10, 0],
    ],
    { fill: "#c2352f", w: 2.2, step: 2, wob: 0.3 },
  );
  pen.line(
    [
      [-6, -3],
      [-5, -6],
    ],
    { w: 2, color: "#f7c9bd", taper: 0.2, wob: 0 },
  );
  pen.stitches(
    [
      [2, -3],
      [1, 6],
    ],
    { gap: 3.4, len: 5, w: 1.1, color: C.bone, holes: false },
  );
};

/** A glowing shot with a hard ink edge, readable on any ground. */
const paintShot = (ctx, rx, ry, glow, core) => {
  const g = ctx.createRadialGradient(0, 0, rx * 0.4, 0, 0, ry * 2.1);
  g.addColorStop(0, `rgba(${glow},.6)`);
  g.addColorStop(1, `rgba(${glow},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-ry * 2.2, -ry * 2.2, ry * 4.4, ry * 4.4);
  for (const [k, c] of [
    [1.5, INK],
    [1.08, `rgb(${glow})`],
    [0.5, core],
  ]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * k, ry * (k > 1.2 ? 1.28 : k), 0, 0, TAU);
    ctx.fill();
  }
};

export const makeArt = (res) => {
  const make = (r, paint) => makeSprite(r * 2, r * 2, r, r, res, paint);
  const shade = (sprite, r) =>
    make(r, (ctx) => {
      sprite.draw(ctx);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = "rgba(12,6,10,.5)";
      ctx.fillRect(-r, -r, r * 2, r * 2);
    });
  const white = (sprite, r) =>
    make(r, (ctx) => {
      sprite.draw(ctx);
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "rgba(255,240,205,.72)";
      ctx.fillRect(-r, -r, r * 2, r * 2);
    });
  const ship = (r, paint) => {
    const body = make(r, paint);
    return { body, shadow: shade(body, r), hit: white(body, r) };
  };
  return {
    player: ship(34, paintPlayer),
    kite: ship(38, (c) => paintKite(c)),
    cursed: ship(38, (c) => paintKite(c, "#c23f7a")),
    heavy: ship(52, paintHeavy),
    boss: ship(118, paintBoss),
    burst: make(34, paintBurst),
    heart: make(16, paintHeart),
    shots: [
      null,
      make(14, (c) => paintShot(c, 2.6, 6, "176,236,120", "#fbffe6")),
      make(16, (c) => paintShot(c, 4.6, 4.6, "255,104,88", "#fff1dc")),
      make(22, (c) => paintShot(c, 7, 7, "236,96,190", "#fff0fa")),
      make(14, (c) => paintShot(c, 3, 5, "236,120,200", "#fff0fa")),
    ],
  };
};
