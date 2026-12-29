import { lerp, noise } from "../math";
import { hatMark } from "../shapes";
import { createPen, ellipse, sample } from "./ink";
import { NIGHT as C } from "./room";
import { pool } from "./timber";

/*
  Scraps of cloth sewn on for people who poke at things. Each patch is drawn in
  a 96 x 96 box, and the tag that announces it is cut from the same cloth.
*/

export const PATCH = 96;

/** A cut piece of cloth: threads stick out along its edge. */
const cloth = (pen, x, y, w, h, fill, salt = 0) => {
  const { ctx } = pen;
  const pts = [];
  const side = (x0, y0, x1, y1, nx, ny, k) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.round(len / 15));
    for (let i = 0; i < n; i++) {
      const d = noise(salt + k * 7 + i * 0.7) * 2.4;
      pts.push([
        lerp(x0, x1, i / n) + nx * d,
        lerp(y0, y1, i / n) + ny * d,
        i ? 0 : 1,
      ]);
    }
  };
  side(x, y, x + w, y, 0, -1, 0);
  side(x + w, y, x + w, y + h, 1, 0, 1);
  side(x + w, y + h, x, y + h, 0, 1, 2);
  side(x, y + h, x, y, -1, 0, 3);
  const poly = sample(pts, true, 6);
  // Loose threads first, so the cloth covers their ends
  for (let i = 0; i < poly.length; i++) {
    if (pen.r() > 0.42) continue;
    const [px, py] = poly[i];
    const a = Math.atan2(py - y - h / 2, (px - x - w / 2) * (h / w));
    const l = 3 + pen.r() * 5;
    const b = a + (pen.r() - 0.5) * 1.2;
    pen.line(
      [
        [px - Math.cos(b) * 2, py - Math.sin(b) * 2],
        [px + Math.cos(b) * l, py + Math.sin(b) * l],
      ],
      { w: 1.8, taper: 0.4, wob: 0.8 },
    );
  }
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 5;
  pen.shape(poly, { fill, w: 0, blotch: 0.1, edge: 0 });
  ctx.restore();
  pen.inside(poly, () => {
    // Weave
    for (let v = 0; v < Math.max(w, h); v += 3.4) {
      const o = { w: 1, alpha: 0.13, taper: 0, wob: 0.5, step: 24 };
      if (v < h)
        pen.line(
          [
            [x, y + v],
            [x + w, y + v],
          ],
          o,
        );
      if (v < w)
        pen.line(
          [
            [x + v, y],
            [x + v, y + h],
          ],
          { ...o, color: v % 2 ? "#fff" : "#000", alpha: 0.09 },
        );
    }
  });
  pool(pen, poly, { a: 0.42, width: Math.min(w, h) * 0.18 });
  pen.line(poly, { w: 2.4, closed: true, raw: true });
  return poly;
};

/** Where the needle goes, clockwise from the top left. */
export const seam = (x, y, w, h, gap = 11) => {
  const out = [];
  const side = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.round(len / gap));
    const a = Math.atan2(y1 - y0, x1 - x0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      out.push({
        x: lerp(x0, x1, t) + noise(i * 1.7 + a) * 1.2,
        y: lerp(y0, y1, t) + noise(i * 1.3 + a * 2) * 1.2,
        a: a + Math.PI / 2 + 0.5 + noise(i * 2.1 + a * 3) * 0.3,
      });
    }
  };
  side(x, y, x + w, y);
  side(x + w, y, x + w, y + h);
  side(x + w, y + h, x, y + h);
  side(x, y + h, x, y);
  return out;
};

export const paintStitch = (pen, s, len = 10, color = "#d0403a") => {
  const c = (Math.cos(s.a) * len) / 2;
  const n = (Math.sin(s.a) * len) / 2;
  const l = (o) => [
    [s.x - c + o, s.y - n + o * 1.5],
    [s.x + c + o, s.y + n + o * 1.5],
  ];
  pen.line(l(1), { w: 3, alpha: 0.6, taper: 0, wob: 0.2 });
  pen.dot(s.x - c, s.y - n, 1.6);
  pen.dot(s.x + c, s.y + n, 1.6);
  pen.line(l(0), { w: 2.3, color, taper: 0.1, wob: 0.3 });
};

/* ---------------------------------------------------------- what is on them */

const hat = (pen) => hatMark(pen.ctx, 48, 48, 56);

const toys = (pen) => {
  // A spinning top, leaning, still going
  const { ctx } = pen;
  ctx.save();
  ctx.translate(48, 50);
  ctx.rotate(0.24);
  pen.line(
    [
      [0, -32],
      [0, -16],
    ],
    { w: 5, taper: 0 },
  );
  const body = pen.shape(
    [
      [-5, -17, 1],
      [5, -17, 1],
      [25, -4],
      [19, 9],
      [4, 24],
      [0, 31, 1],
      [-4, 24],
      [-19, 9],
      [-25, -4],
    ],
    { fill: C.mustard, w: 2.6 },
  );
  pen.inside(body, () => {
    pen.shape(
      [
        [-30, -5, 1],
        [0, -1],
        [30, -5, 1],
        [30, 5, 1],
        [0, 10],
        [-30, 5, 1],
      ],
      { fill: C.blood, w: 2, blotch: 0 },
    );
    pen.line(
      [
        [-12, -12],
        [-15, -3],
        [-10, 12],
      ],
      { w: 3, color: "#f6dd98", alpha: 0.8 },
    );
  });
  pen.dot(0, -33, 4.4);
  ctx.restore();
  for (const [x, y, w] of [
    [20, 74, 15],
    [62, 78, 14],
    [14, 65, 8],
  ])
    pen.line(
      [
        [x, y],
        [x + w * 0.5, y + 3],
        [x + w, y + 1],
      ],
      { w: 2.2, color: C.bone, alpha: 0.85, taper: 0.4 },
    );
};

const opened = (pen) => {
  // A picture that turned out to be a door
  pen.shape(
    [
      [22, 18, 1],
      [72, 16, 1],
      [74, 78, 1],
      [21, 79, 1],
    ],
    { fill: "#a0752f", w: 2.8 },
  );
  const p = pen.shape(
    [
      [30, 26, 1],
      [65, 25, 1],
      [66, 70, 1],
      [29, 71, 1],
    ],
    { fill: "#f3dc9a", w: 2.4, blotch: 0.05 },
  );
  pen.inside(p, () => {
    for (const [r, a] of [
      [30, 0.16],
      [18, 0.22],
    ]) {
      pen.ctx.globalAlpha = a;
      pen.dot(50, 52, r, "#fff6d8");
      pen.ctx.globalAlpha = 1;
    }
  });
  const leaf = pen.shape(
    [
      [29, 26, 1],
      [48, 33, 1],
      [48, 77, 1],
      [29, 71, 1],
    ],
    { fill: "#36564e", w: 2.6 },
  );
  pen.hatch(leaf, { gap: 5, len: 9, alpha: 0.4 });
  pen.dot(43.5, 55, 3);
  pen.dot(43, 54.4, 1.7, C.mustard);
};

const played = (pen) => {
  // A page from the sketchbook that plays
  const { ctx } = pen;
  ctx.save();
  ctx.translate(48, 48);
  ctx.rotate(-0.1);
  pen.shape(
    [
      [-23, -29, 1],
      [13, -30, 1],
      [24, -19, 1],
      [23, 28, 1],
      [-24, 29, 1],
    ],
    { fill: C.bone, w: 2.6 },
  );
  pen.line(
    [
      [13, -30, 1],
      [12, -18, 1],
      [24, -19, 1],
    ],
    { w: 2 },
  );
  pen.shape(
    [
      [-9, -14, 1],
      [15, 1, 1],
      [-10, 15, 1],
    ],
    { fill: C.blood, w: 2.6 },
  );
  for (const y of [-22, 22])
    pen.line(
      [
        [-17, y],
        [-4, y - 1],
        [4, y],
      ],
      { w: 1.7, alpha: 0.6 },
    );
  ctx.restore();
};

const debug = (pen) => {
  // The box everything is inside of, and its axes
  const back = [
    [38, 22],
    [74, 24],
    [73, 58],
    [38, 56],
  ];
  const front = [
    [22, 38],
    [58, 40],
    [57, 75],
    [22, 73],
  ];
  const o = { w: 2.6, color: "#a9cf98", taper: 0, wob: 0.8 };
  pen.line(
    back.map((p) => [...p, 1]),
    { ...o, closed: true, alpha: 0.7 },
  );
  for (let i = 0; i < 4; i++)
    pen.line([back[i], front[i]], { ...o, alpha: 0.8 });
  pen.line(
    front.map((p) => [...p, 1]),
    { ...o, closed: true, w: 3.2 },
  );
  for (const [x, y] of front) pen.dot(x, y, 3.4, C.bone);
  const axis = (x, y, color) => {
    pen.line(
      [
        [40, 57],
        [x, y],
      ],
      { w: 3.4, color, taper: 0 },
    );
    pen.dot(x, y, 3.6, color);
  };
  axis(40, 34, "#8fc27f");
  axis(62, 58, "#e06a5f");
};

const KINDS = {
  hat: [hat, "#2b2024", 3],
  toys: [toys, "#33473f", 11],
  opened: [opened, "#4b2c3b", 23],
  played: [played, "#6d3a2c", 31],
  debug: [debug, "#22303a", 47],
};

/** `sewn` 0 leaves only the holes and a chalk line where it will go. */
export const paintPatch = (ctx, id, sewn = true) => {
  const [draw, fill, seed] = KINDS[id];
  const pen = createPen(ctx, 900 + seed);
  if (!sewn) {
    const chalk = pen.shape(
      [
        [9, 10, 1],
        [87, 8, 1],
        [88, 87, 1],
        [8, 88, 1],
      ],
      { fill: "#21171b", w: 0, blotch: 0.06, edge: 0.3 },
    );
    const l = sample(chalk, true, 3);
    for (let i = 0; i < l.length - 6; i += 12)
      pen.line(l.slice(i, i + 6), {
        w: 2,
        raw: true,
        color: "#b3a197",
        alpha: 0.75,
        taper: 0.2,
      });
    for (const s of seam(17, 18, 62, 61, 16)) pen.dot(s.x, s.y, 1.7, "#665258");
    return;
  }
  cloth(pen, 8, 9, 80, 79, fill, seed);
  draw(pen);
  for (const s of seam(13, 14, 70, 69, 13)) paintStitch(pen, s);
};

/** The cloth of the tag, without its stitches: those are sewn on live. */
export const paintTagCloth = (ctx, w, h) => {
  const pen = createPen(ctx, 977);
  cloth(pen, 0, 0, w, h, "#ddcfab", 5);
  // One corner had already been mended
  pen.patch(
    [
      [w - 30, h - 17, 1],
      [w - 7, h - 19, 1],
      [w - 6, h - 6, 1],
      [w - 29, h - 5, 1],
    ],
    { fill: "#8d2a2b", ink2: C.bone, print: "dots", w: 1.6 },
  );
};

export const paintNeedle = (ctx, x, y, a, len = 26) => {
  const pen = createPen(ctx, 3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const l = [
    [0, 0],
    [-len, 0],
  ];
  pen.line(l, { w: 4.6, taper: 0.4, wob: 0 });
  pen.line(l, { w: 2.2, taper: 0.4, wob: 0, color: "#dfe0d4" });
  pen.line(ellipse(-len * 0.86, 0, 2.6, 1, 6), {
    w: 0.9,
    closed: true,
    wob: 0,
  });
  ctx.restore();
};
