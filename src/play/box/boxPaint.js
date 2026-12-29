import { clamp, lerp, noise, TAU } from "../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  sample,
  trace,
} from "../../scene/night/ink";
import { NIGHT as C } from "../../scene/night/room";
import { suitPath } from "../../scene/shapes";

/* The puppet box around a playable sketch: wood, painted cloth, brass. */

/**
 * The crate. `stage` is the hole the game shows through; under it sits a base
 * where the page puts the instructions and the hatch.
 */
export const paintCrate = (ctx, W, H, stage) => {
  const pen = createPen(ctx, 133);
  const t = stage.x; // thickness of the sides
  const big = t > 16;
  const j = (k) => (pen.r() - 0.5) * k * t;
  // Nobody owned a set square.
  const f = t / 29;
  const tl = [-5 * f, -7 * f];
  const tr = [W + 5 * f, -13 * f];
  const br = [W + 8 * f, H + 5 * f];
  const bl = [-9 * f, H + 2 * f];
  const outer = [
    [...tl, 1],
    [W * 0.3, 3 * f],
    [W * 0.62, 1 * f],
    [...tr, 1],
    [W - 1 * f, H * 0.34],
    [W + 3 * f, H * 0.7],
    [...br, 1],
    [W * 0.5, H + 1 * f],
    [...bl, 1],
    [-1 * f, H * 0.66],
    [2 * f, H * 0.3],
  ];
  const poly = sample(outer, true, 9);
  const { x, y, w, h } = stage;
  const ring = () => {
    trace(ctx, poly);
    ctx.rect(x + w, y, -w, h);
  };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.75)";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 16;
  ring();
  ctx.fillStyle = C.wood;
  ctx.fill("evenodd");
  ctx.restore();
  ctx.save();
  ring();
  ctx.clip("evenodd");
  // Boards of the base, a slightly different wood each
  const baseY = y + h + t * 0.62;
  const boards = Math.max(2, Math.round((H - baseY) / 44));
  for (let i = 0; i < boards; i++) {
    const y0 = lerp(baseY, H + 4, i / boards);
    const y1 = lerp(baseY, H + 4, (i + 1) / boards);
    pen.shape(
      [
        [-20, y0 + j(0.1), 1],
        [W * 0.5, y0 + j(0.16)],
        [W + 20, y0 + j(0.1), 1],
        [W + 20, y1, 1],
        [-20, y1, 1],
      ],
      { fill: i % 2 ? "#3d2533" : "#46293a", w: 2.4, blotch: 0.1 },
    );
  }
  // Grain follows every side
  const n = Math.round((W + H) / 13);
  for (let i = 0; i < n; i++) {
    const c = pen.r() < 0.3 ? C.woodLight : INK;
    const o = { w: 1.4, alpha: 0.5, wob: 1.6, color: c };
    const px = pen.r() * W;
    const py = pen.r() < 0.4 ? y * pen.r() : lerp(y + h, H, pen.r());
    pen.line(
      [
        [px - 60, py],
        [px, py + 2],
        [px + 70, py],
      ],
      o,
    );
    if (i % 2) continue;
    const vy = pen.r() * (y + h);
    const vx = pen.r() < 0.5 ? t * pen.r() : W - t * pen.r();
    pen.line(
      [
        [vx, vy - 44],
        [vx + 2, vy],
        [vx, vy + 50],
      ],
      o,
    );
  }
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(255,222,160,.2)");
  g.addColorStop(0.25, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(5,2,5,.42)");
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, W + 40, H + 40);
  ctx.restore();

  pen.line(poly, { w: 3.6, closed: true, raw: true, wob: 1.3 });
  pen.line(poly, { w: 1.4, closed: true, raw: true, wob: 3, alpha: 0.5 });
  // Mitres
  for (const [a, b] of [
    [[x, y], tl],
    [[x + w, y], tr],
  ])
    pen.line([a, b], { w: 2.4, taper: 0.05 });
  const rim = (d) => [
    [x - d, y - d, 1],
    [x + w + d, y - d, 1],
    [x + w + d, y + h + d, 1],
    [x - d, y + h + d, 1],
  ];
  if (big) pen.line(rim(8), { w: 2, closed: true, color: C.mustard, wob: 1 });
  pen.line(rim(1.5), { w: 4, closed: true, wob: 0.6 });

  // Brass corners
  const k = clamp(t * 1.9, 24, 58);
  for (const [cx, cy, sx, sy] of [
    [...tl, 1, 1],
    [...tr, -1, 1],
    [...br, -1, -1],
    [...bl, 1, -1],
  ]) {
    if (!big && sy < 0) continue;
    const c = (a, b) => [cx + sx * (a * k - 3), cy + sy * (b * k - 3), 1];
    const m = Math.min(0.42, (t * 0.7) / k);
    pen.shape([c(0, 0), c(1, 0), c(0.92, m), c(m, m), c(m, 0.92), c(0, 1)], {
      fill: "#8c6a2f",
      w: 2.4,
      blotch: 0.2,
    });
    pen.dot(cx + sx * k * 0.78, cy + sy * m * k * 0.42, 2.4);
    pen.dot(cx + sx * m * k * 0.42, cy + sy * k * 0.78, 2.4);
  }
  // Accidents and repairs
  pen.stitches(
    [
      [W - t * 0.5, lerp(y, y + h, 0.56)],
      [W - t * 0.5 + 2, lerp(y, y + h, 0.56) + (big ? 92 : 50)],
    ],
    {
      gap: big ? 14 : 10,
      len: t * 0.9,
      w: big ? 2.4 : 1.8,
      color: "#c2352f",
      cross: 0.35,
    },
  );
  if (big) {
    const q = t * 0.62;
    const cx = t * 0.5;
    const cy = y + h * 0.3;
    const c = [
      [cx - q * 0.8, cy - q, 1],
      [cx + q * 0.7, cy - q * 0.8, 1],
      [cx + q * 0.8, cy + q * 1.1, 1],
      [cx - q * 0.7, cy + q, 1],
    ];
    pen.patch(c, { fill: "#3d5a50", ink2: C.bone, print: "dots" });
    pen.stitches(c, { gap: 9, len: 9, w: 1.6, closed: true });
  }
  // Brass eyelets for the strings
  for (const u of [0.17, 0.5, 0.83]) {
    const ex = x + w * u;
    const ey = y - (big ? 8 : 4);
    pen.shape(ellipse(ex, ey, t * 0.24 + 2, t * 0.22 + 2, 8), {
      fill: C.mustard,
      w: big ? 2.4 : 1.8,
      again: 0,
    });
    pen.dot(ex, ey, t * 0.09 + 0.8);
  }
  // Suits burnt into the top board
  const r = clamp(t * 0.26, 4, 8);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    suitPath(
      ctx,
      i,
      W * (i < 2 ? 0.27 + i * 0.13 : 0.34 + i * 0.13),
      y * 0.46,
      r,
    );
    ctx.fillStyle = INK;
    ctx.globalAlpha = 0.8;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  grain(ctx, -20, -20, W + 40, H + 40, 0.42);
  ctx.restore();
};

/** Painted cloth at the back of the closed box. */
export const paintCloth = (ctx, w, h, { sky, hills }) => {
  const pen = createPen(ctx, 71);
  const s = clamp(w / 1088, 0.5, 1.1);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, sky[1]);
  g.addColorStop(0.75, sky[0]);
  g.addColorStop(1, sky[0]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Broad brush marks
  for (let i = 0; i < 26; i++) {
    const y = pen.r() * h;
    const x = pen.r() * w;
    pen.line(
      [
        [x - 190 * s, y + 6],
        [x, y - 5 + pen.r() * 10],
        [x + 210 * s, y],
      ],
      {
        w: (18 + pen.r() * 26) * s,
        color: i % 2 ? "#fff0cd" : "#080508",
        alpha: 0.035,
        wob: 8,
        taper: 0.3,
      },
    );
  }
  // Paper moon with a crease in it
  const mx = w * 0.515;
  const my = h * 0.33;
  const mr = Math.min(w * 0.72, h) * 0.29;
  const moon = pen.shape(ellipse(mx, my, mr, mr * 0.97, 12, 0.3), {
    fill: C.moon,
    w: 2.6,
    edge: 0.2,
  });
  pen.inside(moon, () => {
    for (const [a, b, k] of [
      [-0.4, -0.3, 0.2],
      [0.35, 0.3, 0.26],
      [0.1, -0.55, 0.12],
      [-0.35, 0.45, 0.13],
    ])
      pen.shape(ellipse(mx + a * mr, my + b * mr, k * mr, k * mr * 0.9, 8), {
        fill: "#d9cb93",
        w: 1.5,
        again: 0,
      });
  });
  ctx.fillStyle = sky[1];
  ctx.globalAlpha = 0.42;
  trace(ctx, moon);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Flats cut from board
  hills.forEach((fill, i) => {
    const y0 = h * (0.74 + i * 0.12);
    const pts = [[-20, h + 30, 1]];
    for (let x = -20; x <= w + 20; x += 54 * s)
      pts.push([
        x,
        y0 +
          noise(x * (0.006 / s) + i * 9) * 52 * s +
          noise(x * (0.02 / s) + i * 4) * 12 * s,
      ]);
    pts.push([w + 20, h + 30, 1]);
    const p = pen.shape(pts, { fill, w: 3, edge: 0.2, blotch: 0.1 });
    pen.hatch(p, { angle: 0.6, gap: 12, alpha: 0.28, len: 36 });
  });
  // Edges of the box fall away into the dark.
  const v = ctx.createRadialGradient(
    w * 0.5,
    h * 0.52,
    Math.min(w, h) * 0.3,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.66,
  );
  v.addColorStop(0, "rgba(6,3,6,0)");
  v.addColorStop(1, "rgba(6,3,6,.82)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  // Sewn together from two lengths
  const sx = w * 0.29;
  pen.line(
    [
      [sx, -5],
      [sx + 6, h * 0.5],
      [sx - 2, h + 5],
    ],
    { w: 2, alpha: 0.7, taper: 0 },
  );
  pen.stitches(
    [
      [sx, 10],
      [sx + 6, h * 0.5],
      [sx - 2, h],
    ],
    { gap: 24 * s, len: 13 * s, w: 1.7, color: "#8a7d61" },
  );
  grain(ctx, 0, 0, w, h, 0.5);
};

/** One brass gear, centred. */
export const paintGear = (ctx, r, teeth, seed, fill = "#b98a3a") => {
  const pen = createPen(ctx, seed);
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const d = TAU / teeth;
    for (const [u, k] of [
      [0, 0.8],
      [0.2, 1],
      [0.52, 1],
      [0.72, 0.8],
    ])
      pts.push([Math.cos(a + d * u) * r * k, Math.sin(a + d * u) * r * k, 1]);
  }
  pen.shape(pts, { fill, w: 2, wob: 0.4, step: 4 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    pen.shape(
      ellipse(
        Math.cos(a) * r * 0.48,
        Math.sin(a) * r * 0.48,
        r * 0.14,
        r * 0.14,
        7,
      ),
      { fill: "#1b1113", w: 1.4, again: 0, wob: 0.3 },
    );
  }
  pen.shape(ellipse(0, 0, r * 0.2, r * 0.2, 7), {
    fill: C.bone,
    w: 1.6,
    again: 0,
    wob: 0.3,
  });
};

/** Round wooden door over the works, with a keyhole. */
export const paintLid = (ctx, r) => {
  const pen = createPen(ctx, 17);
  const p = pen.shape(ellipse(0, 0, r, r * 0.98, 11), {
    fill: C.woodLight,
    w: 2.8,
  });
  pen.inside(p, () => {
    for (const x of [-0.45, 0.02, 0.5])
      pen.line(
        [
          [x * r, -r],
          [x * r + 1, 0],
          [x * r, r],
        ],
        { w: 1.8, taper: 0 },
      );
  });
  ctx.fillStyle = "#100a0c";
  ctx.beginPath();
  ctx.arc(0, -r * 0.12, r * 0.2, 0, TAU);
  ctx.moveTo(-r * 0.07, -r * 0.1);
  ctx.lineTo(r * 0.07, -r * 0.1);
  ctx.lineTo(r * 0.16, r * 0.42);
  ctx.lineTo(-r * 0.16, r * 0.42);
  ctx.fill();
  // Two brass hinges on the left
  for (const y of [-0.36, 0.36]) {
    pen.shape(
      [
        [-r * 1.02, y * r - 5, 1],
        [-r * 0.56, y * r - 3, 1],
        [-r * 0.56, y * r + 3, 1],
        [-r * 1.02, y * r + 5, 1],
      ],
      { fill: C.mustard, w: 1.8, again: 0 },
    );
    pen.dot(-r * 0.66, y * r, 1.3);
  }
};

/** A board on two strings: paused, finished. */
export const paintSign = (ctx, w, h) => {
  const pen = createPen(ctx, 63);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.7)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#1b1216";
  ctx.fillRect(3, 3, w - 6, h - 6);
  ctx.restore();
  const p = pen.shape(
    [
      [2, 5, 1],
      [w * 0.5, 0],
      [w - 4, 7, 1],
      [w + 1, h * 0.5],
      [w - 2, h - 5, 1],
      [w * 0.5, h],
      [5, h - 2, 1],
      [-1, h * 0.5],
    ],
    { fill: "#35222c", w: 3.8, blotch: 0.08, edge: 0.4 },
  );
  pen.line(
    p.map(([x, y]) => [
      lerp(x, w / 2, 16 / Math.max(w, 1)),
      lerp(y, h / 2, 16 / Math.max(h, 1)),
    ]),
    { w: 1.8, color: C.mustard, closed: true, raw: true, alpha: 0.8 },
  );
  for (let i = 0; i < 26; i++) {
    const x = pen.r() * w;
    const y = 8 + pen.r() * (h - 16);
    const len = 30 + pen.r() * 50;
    pen.line(
      [
        [Math.max(6, x - len), y],
        [x, y + 2],
        [Math.min(w - 6, x + len), y],
      ],
      { w: 1.2, alpha: 0.45, wob: 1.6 },
    );
  }
  for (const x of [w * 0.16, w * 0.84]) {
    pen.dot(x, 13, 4.4);
    pen.dot(x - 1, 12, 1.7, C.boneDim);
  }
  pen.stitches(
    [
      [w - 10, h * 0.5],
      [w - 11, h * 0.5 + 44],
    ],
    { gap: 12, len: 20, w: 2.1, color: "#c2352f" },
  );
  grain(ctx, 0, 0, w, h, 0.3);
};
