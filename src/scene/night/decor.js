import { clamp, lerp, noise } from "../math";
import { createPen, ellipse, INK, sample, trace } from "./ink";
import { NIGHT as C } from "./room";

/* Hand-inked pieces for the page around the room. */

/** Repeating wallpaper for the lower floors: quiet enough to read on. */
export const TILE = { w: 176, h: 440 };
export const paintTile = (ctx) => {
  const pen = createPen(ctx, 140);
  const { w, h } = TILE;
  ctx.fillStyle = "#1c1519";
  ctx.fillRect(0, 0, w, h);
  // Wobble that closes on itself, so the tile repeats without a seam
  const sway = (y, o) =>
    3.4 * Math.sin((y / h) * Math.PI * 2 + o) +
    1.6 * Math.sin((y / h) * Math.PI * 6 + o * 2);
  for (const [x, o] of [
    [8, 0],
    [96, 1.9],
  ]) {
    const l = [];
    const r = [];
    for (let y = -20; y <= h + 20; y += 20) {
      l.push([x + sway(y, o), y]);
      r.unshift([x + 70 + sway(y, o + 1), y]);
    }
    trace(ctx, [...l, ...r]);
    ctx.fillStyle = "#231a20";
    ctx.fill();
    for (const line of [l, r]) {
      ctx.strokeStyle = "#0f0a0d";
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.8;
      trace(ctx, line, false);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Thorn sprigs, printed badly
  for (const [x, y] of [
    [43, 96],
    [131, 206],
    [43, 316],
    [131, 426 - h],
    [131, 426],
  ]) {
    const o = { color: "#33262e", wob: 0.6 };
    pen.line(
      [
        [x, y + 34],
        [x + 2, y],
        [x - 3, y - 36],
      ],
      { w: 2, ...o },
    );
    for (const d of [-1, 1]) {
      pen.line(
        [
          [x, y + 14],
          [x + d * 13, y + 6],
          [x + d * 16, y - 9],
          [x + d * 8, y - 12],
        ],
        { w: 1.8, ...o },
      );
      pen.line(
        [
          [x, y - 8],
          [x + d * 9, y - 17],
          [x + d * 7, y - 27],
        ],
        { w: 1.7, ...o },
      );
      pen.line(
        [
          [x + d * 14, y + 1],
          [x + d * 20, y - 1],
        ],
        { w: 1.6, ...o },
      );
    }
  }
};

const FRAMES = [
  { fill: "#6c4658", trim: "#d3a03c" },
  { fill: "#7a5a2a", trim: "#e8dcbd" },
  { fill: "#33503f", trim: "#d3a03c" },
  { fill: "#7d2b2c", trim: "#e8dcbd" },
  { fill: "#4a3350", trim: "#b34740" },
];

/**
 * A crooked picture frame around a box of w x h at (0, 0). The canvas gives it
 * `m` of room on every side and `top` above, for the string and its nail.
 */
export const paintFrame = (ctx, w, h, seed, { m, top }) => {
  const pen = createPen(ctx, seed * 41 + 11);
  const F = FRAMES[seed % FRAMES.length];
  const t = 15;
  const j = () => (pen.r() - 0.5) * 6;
  const o = [
    [-t + j(), -t + j(), 1],
    [w * 0.5, -t + j() * 0.7],
    [w + t + j(), -t + j(), 1],
    [w + t + j() * 0.6, h * 0.5],
    [w + t + j(), h + t + j(), 1],
    [w * 0.5, h + t + j() * 0.7],
    [-t + j(), h + t + j(), 1],
    [-t + j() * 0.6, h * 0.5],
  ];
  // String over a nail
  const nx = w * (0.46 + pen.r() * 0.08);
  const ny = -t - top * 0.66;
  pen.line(
    [
      [w * 0.2, -t],
      [nx, ny],
    ],
    { w: 2.2, color: C.boneDim, taper: 0, wob: 0.8 },
  );
  pen.line(
    [
      [nx, ny],
      [w * 0.8, -t],
    ],
    { w: 2.2, color: C.boneDim, taper: 0, wob: 0.8 },
  );
  pen.dot(nx, ny, 5);
  pen.dot(nx - 1, ny - 1, 2.4, "#a59877");

  const poly = sample(o, true, 9);
  const ring = () => {
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    for (const p of poly) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    ctx.rect(w, 0, -w, h);
  };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.7)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 9;
  ring();
  ctx.fillStyle = F.fill;
  ctx.fill("evenodd");
  ctx.restore();
  ctx.save();
  ring();
  ctx.clip("evenodd");
  // Wood grain, following each side
  for (let i = 0; i < 26; i++) {
    const y = pen.r() < 0.5 ? -t * pen.r() : h + t * pen.r();
    const x = pen.r() * w;
    pen.line(
      [
        [x - 60, y],
        [x, y + 3 * noise(i)],
        [x + 70, y],
      ],
      { w: 1.4, alpha: 0.5, wob: 1.6, color: i % 3 ? INK : F.trim },
    );
    const yy = pen.r() * h;
    const xx = pen.r() < 0.5 ? -t * pen.r() : w + t * pen.r();
    pen.line(
      [
        [xx, yy - 40],
        [xx + 2, yy],
        [xx, yy + 46],
      ],
      { w: 1.4, alpha: 0.5, wob: 1.6, color: i % 3 ? INK : F.trim },
    );
  }
  const g = ctx.createLinearGradient(0, -t, 0, h + t);
  g.addColorStop(0, "rgba(255,235,190,.2)");
  g.addColorStop(0.3, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,.4)");
  ctx.fillStyle = g;
  ctx.fillRect(-m, -m, w + m * 2, h + m * 2);
  ctx.restore();
  pen.line(poly, { w: 3.4, closed: true, raw: true, wob: 1.3 });
  pen.line(poly, { w: 1.4, closed: true, raw: true, wob: 2.8, alpha: 0.5 });
  // Mitred corners
  for (const [ax, ay, k] of [
    [0, 0, 0],
    [w, 0, 2],
    [w, h, 4],
    [0, h, 6],
  ])
    pen.line(
      [
        [ax, ay],
        [o[k][0], o[k][1]],
      ],
      { w: 2.4, taper: 0.05 },
    );
  const inner = (d) => [
    [-d, -d, 1],
    [w + d, -d, 1],
    [w + d, h + d, 1],
    [-d, h + d, 1],
  ];
  pen.line(inner(5), { w: 2, closed: true, color: F.trim, wob: 1 });
  pen.line(inner(1), { w: 3, closed: true, wob: 0.5 });

  // Repairs: each frame has had its own accident
  const kind = seed % 4;
  if (kind === 0) {
    pen.stitches(
      [
        [w + t * 0.5, h * 0.3],
        [w + t * 0.5, h * 0.3 + 54],
      ],
      { gap: 12, len: t + 5, w: 2.1, color: "#c2352f", cross: 0.3 },
    );
  } else if (kind === 1) {
    const x = w * 0.16;
    pen.patch(
      [
        [x, h + 3, 1],
        [x + 46, h + 2, 1],
        [x + 50, h + t + 5, 1],
        [x - 4, h + t + 4, 1],
      ],
      { fill: "#3d5a50", ink2: C.bone, print: "dots" },
    );
    pen.stitches(
      [
        [x - 2, h + 4],
        [x - 4, h + t + 3],
      ],
      { gap: 7, len: 8, w: 1.5 },
    );
    pen.stitches(
      [
        [x + 47, h + 4],
        [x + 50, h + t + 3],
      ],
      { gap: 7, len: 8, w: 1.5 },
    );
  } else if (kind === 2) {
    const c = [
      [-t * 0.5, h - 26],
      [w * 0.04, h + t * 0.4],
    ];
    pen.line([c[0], [-t * 0.2, h - 6, 1], c[1]], { w: 2.6 });
    pen.stitches(
      [
        [-t * 0.5, h * 0.62],
        [-t * 0.5, h * 0.62 + 44],
      ],
      { gap: 10, len: t + 3, w: 2, color: C.bone },
    );
  } else {
    pen.patch(
      [
        [w - 34, -t - 4, 1],
        [w + 8, -t - 6, 1],
        [w + 10, -2, 1],
        [w - 36, -1, 1],
      ],
      { fill: C.mustard, ink2: "#6d3a22", print: "stripe" },
    );
    pen.stitches(
      [
        [w - 35, -t],
        [w - 36, -3],
      ],
      { gap: 6, len: 8, w: 1.5 },
    );
  }
  for (const [x, y] of [
    [lerp(-t, 0, 0.5), -t * 0.5],
    [w + t * 0.5, h + t * 0.5],
  ]) {
    pen.dot(x, y, 3.4);
    pen.dot(x - 0.8, y - 1, 1.3, C.boneDim);
  }
};

/* ---------------------------------------------------- the two big frames */

/** Canvas each large frame needs: `m` around the picture and `up` above it. */
export const HUNG = {
  briar: { m: 66, up: 122 },
  planks: { m: 74, up: 112 },
};

const cast = (ctx, pts, fill, blur = 20, y = 12) => {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.75)";
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = y;
  trace(ctx, sample(pts, true, 9));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
};

const nail = (pen, x, y) => {
  pen.dot(x, y + 1, 6.4);
  pen.dot(x - 1, y - 0.6, 4.2, "#8d8168");
  pen.dot(x - 2, y - 2, 1.5, C.bone);
};

/** A white rose somebody started to paint red. `r` is its radius. */
const rose = (pen, x, y, r) => {
  const { ctx } = pen;
  const RED = "#a92a2e";
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 30, r / 30);
  // Back petals, then a tighter ring, then the bud
  for (const [n, out, rx, ry, a0] of [
    [5, 15, 14.5, 12.5, 0.3],
    [4, 8, 10.5, 9.5, 0.9],
  ])
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2;
      const px = Math.cos(a) * out;
      const py = Math.sin(a) * out;
      const p = pen.shape(ellipse(px, py, rx, ry, 9, a + Math.PI / 2), {
        fill: py < 3 ? RED : C.bone,
        w: 2.5,
        again: 0,
        blotch: 0.06,
        edge: 0.22,
      });
      // The paint stops halfway down some of them
      if (py >= 3)
        pen.inside(p, () =>
          pen.shape(
            [
              [px - 20, py - 24],
              [px + 20, py - 24],
              [px + 18, py - 7],
              [px + 9, py - 8],
              [px + 6, py + 5],
              [px + 2, py - 7],
              [px - 7, py - 6],
              [px - 10, py + 1],
              [px - 14, py - 8],
            ],
            { fill: RED, w: 0, blotch: 0, edge: 0.3 },
          ),
        );
    }
  pen.shape(ellipse(0, 0, 8.6, 8, 9), { fill: RED, w: 2.4, again: 0 });
  const curl = [];
  for (let i = 0; i < 13; i++) {
    const a = i * 0.72;
    curl.push([Math.cos(a) * (7 - i * 0.48), Math.sin(a) * (6.6 - i * 0.46)]);
  }
  pen.line(curl, { w: 2, taper: 0.2, wob: 0.3 });
  // One drop on its way down
  pen.shape(
    [
      [9, 27, 1],
      [12.4, 35],
      [9, 38.5],
      [5.6, 35],
    ],
    { fill: RED, w: 1.8, again: 0, blotch: 0 },
  );
  ctx.restore();
};

/**
 * Black wood that grew thorns after it was carved: for the horror game. A
 * bramble has found it, with one rose on it.
 */
const briar = (ctx, w, h) => {
  const pen = createPen(ctx, 23);
  const s = clamp(w / 640, 0.56, 1);
  const t = 29 * s;
  const mid = w / 2;
  const o = [];
  // Along one side, pushing a thorn out now and then
  const side = (ax, ay, bx, by, nx, ny, skip) => {
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.round(len / (46 * s));
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const x = lerp(ax, bx, u);
      const y = lerp(ay, by, u);
      const j = (pen.r() - 0.5) * 5 * s;
      o.push([x + nx * j, y + ny * j, i === 0 ? 1 : 0]);
      if (i && !skip?.(u) && pen.r() < 0.4) {
        const q = (9 + pen.r() * 11) * s;
        const d = (bx - ax + (by - ay)) / len;
        const lean = (pen.r() - 0.5) * 12 * s;
        o.push([x + ny * 5 * s * d, y + nx * 5 * s * d, 1]);
        o.push([x + nx * q + ny * lean, y + ny * q + nx * lean, 1]);
        o.push([x - ny * 9 * s * d, y - nx * 9 * s * d, 1]);
        // Keep walking forward, never back over the thorn
        const last = o
          .splice(-3)
          .sort((a, b) =>
            Math.abs(bx - ax) > Math.abs(by - ay)
              ? (a[0] - b[0]) * Math.sign(bx - ax)
              : (a[1] - b[1]) * Math.sign(by - ay),
          );
        o.push(...last);
      }
    }
  };
  side(-t, -t, mid - 92 * s, -t, 0, -1);
  // Crest: two waves and a spike
  o.push(
    [mid - 92 * s, -t, 1],
    [mid - 70 * s, -t - 10 * s],
    [mid - 47 * s, -t - 7 * s],
    [mid - 34 * s, -t - 24 * s, 1],
    [mid - 22 * s, -t - 14 * s],
    [mid - 3 * s, -t - 42 * s, 1],
    [mid + 19 * s, -t - 14 * s],
    [mid + 36 * s, -t - 22 * s, 1],
    [mid + 48 * s, -t - 6 * s],
    [mid + 72 * s, -t - 11 * s],
    [mid + 95 * s, -t, 1],
  );
  side(mid + 95 * s, -t, w + t, -t + 3, 0, -1);
  side(w + t, -t + 3, w + t - 3, h + t, 1, 0);
  side(w + t - 3, h + t, -t, h + t + 4, 0, 1);
  side(-t, h + t + 4, -t, -t, -1, 0, (u) => u > 0.1 && u < 0.6);

  // Two wires over the nail
  const nx = mid + 6 * s;
  const ny = -t - 78 * s;
  for (const [x, d] of [
    [w * 0.17, 0],
    [w * 0.17, 3],
    [w * 0.84, 0],
    [w * 0.84, 3],
  ])
    pen.line(
      [
        [x + d, -t + 4],
        [lerp(x, nx, 0.5), lerp(-t, ny, 0.5) + d],
        [nx, ny],
      ],
      { w: d ? 1.2 : 2, color: d ? "#6d6148" : C.boneDim, taper: 0, wob: 0.9 },
    );
  for (const x of [w * 0.17, w * 0.84])
    pen.line(ellipse(x + 1, -t + 1, 5.5 * s, 7 * s, 7), {
      w: 2.4,
      closed: true,
      color: C.mustard,
    });

  const poly = sample(o, true, 8);
  const ring = () => {
    trace(ctx, poly);
    ctx.rect(w, 0, -w, h);
  };
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.8)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 14;
  ring();
  ctx.fillStyle = "#3a2433";
  ctx.fill("evenodd");
  ctx.restore();
  ctx.save();
  ring();
  ctx.clip("evenodd");
  for (let i = 0; i < 90; i++) {
    const along = pen.r() < 0.6;
    const c = i % 5 ? INK : "#8c6076";
    const q = -t * 1.3 * pen.r();
    if (along) {
      const x = pen.r() * w;
      const y = pen.r() < 0.5 ? q : h - q;
      pen.line(
        [
          [x - 70, y + 2],
          [x, y + noise(i) * 5],
          [x + 70, y],
        ],
        { w: 1.5, alpha: 0.6, wob: 2, color: c },
      );
    } else {
      const y = pen.r() * h;
      const x = pen.r() < 0.5 ? q : w - q;
      pen.line(
        [
          [x, y - 50],
          [x + noise(i) * 5, y],
          [x + 2, y + 50],
        ],
        { w: 1.5, alpha: 0.6, wob: 2, color: c },
      );
    }
  }
  const g = ctx.createLinearGradient(0, -t, w * 0.3, h + t);
  g.addColorStop(0, "rgba(255,214,150,.26)");
  g.addColorStop(0.35, "rgba(255,214,150,0)");
  g.addColorStop(1, "rgba(0,0,0,.45)");
  ctx.fillStyle = g;
  ctx.fillRect(-t * 3, -t * 4, w + t * 6, h + t * 7);
  ctx.restore();
  pen.line(poly, { w: 3.8, closed: true, raw: true, wob: 1.1 });
  pen.line(poly, { w: 1.4, closed: true, raw: true, wob: 2.6, alpha: 0.5 });

  // Gilt, mostly gone, and the edge against the picture
  const ringAt = (d) => [
    [-d, -d, 1],
    [w + d, -d, 1],
    [w + d, h + d, 1],
    [-d, h + d, 1],
  ];
  pen.line(ringAt(15 * s), { w: 1.8, closed: true, wob: 2, alpha: 0.9 });
  for (const [a, b] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
  ]) {
    const p = ringAt(7 * s);
    pen.line([p[a], p[b]], {
      w: 3.4,
      color: "#b98634",
      taper: 0.22,
      wob: 1.4,
    });
  }
  pen.line(ringAt(1), { w: 3.4, closed: true, wob: 0.5 });
  // Crest stone
  pen.shape(
    [
      [mid - 2 * s, -t - 27 * s, 1],
      [mid + 9 * s, -t - 9 * s, 1],
      [mid, -t + 8 * s, 1],
      [mid - 11 * s, -t - 8 * s, 1],
    ],
    { fill: C.blood, w: 2.6 },
  );
  pen.line(
    [
      [mid - 5 * s, -t - 10 * s],
      [mid - 1 * s, -t - 18 * s],
    ],
    { w: 1.8, color: "#e79a8c" },
  );
  for (const [ax, ay, ox, oy] of [
    [0, 0, -1, -1],
    [w, 0, 1, -1],
    [w, h, 1, 1],
    [0, h, -1, 1],
  ])
    pen.line(
      [
        [ax, ay],
        [ax + ox * t, ay + oy * t],
      ],
      { w: 2.4, taper: 0.05 },
    );

  // The bramble: up the left side and along the bottom
  const stem = (pts, lw) => {
    const l = sample(pts, false, 6);
    pen.line(l, { w: lw + 2.4, raw: true, taper: 0.1 });
    pen.line(l, { w: lw, raw: true, color: "#33402f", taper: 0.1 });
    for (let i = 5; i < l.length - 3; i += 5 + Math.floor(pen.r() * 4)) {
      const a = Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0]);
      const d = i % 2 ? 1.5 : -1.5;
      const q = (8 + pen.r() * 4) * s;
      pen.line(
        [l[i], [l[i][0] + Math.cos(a + d) * q, l[i][1] + Math.sin(a + d) * q]],
        { w: 4 * s, taper: 0.9 },
      );
    }
  };
  const bx = -t * 0.55;
  const by = h + t * 0.55;
  stem(
    [
      [bx - 4, by + 4],
      [bx - 22 * s, h * 0.82],
      [bx + 12 * s, h * 0.68],
      [bx - 16 * s, h * 0.52],
      [bx + 8 * s, h * 0.4],
      [bx - 20 * s, h * 0.3],
      [bx - 34 * s, h * 0.32],
      [bx - 32 * s, h * 0.37],
    ],
    4.4 * s,
  );
  stem(
    [
      [bx, by],
      [w * 0.09, by + 16 * s],
      [w * 0.18, by - 8 * s],
      [w * 0.27, by + 14 * s],
      [w * 0.35, by + 1],
      [w * 0.4, by + 18 * s],
      [w * 0.37, by + 27 * s],
    ],
    4 * s,
  );
  for (const [x, y, a] of [
    [w * 0.1, by + 19 * s, 0.5],
    [bx - 21 * s, h * 0.76, 2.6],
    [w * 0.26, by + 20 * s, 0.9],
  ])
    pen.shape(
      [
        [x, y, 1],
        [x + Math.cos(a - 0.5) * 13 * s, y + Math.sin(a - 0.5) * 13 * s],
        [x + Math.cos(a) * 25 * s, y + Math.sin(a) * 25 * s, 1],
        [x + Math.cos(a + 0.5) * 13 * s, y + Math.sin(a + 0.5) * 13 * s],
      ],
      { fill: "#46614a", w: 2, again: 0 },
    );
  rose(pen, bx + 4 * s, by - 3 * s, 34 * s);
  nail(pen, nx, ny);
};

/**
 * Four boards that never met before, bolted together: for the shooter he built
 * on his own. It hangs from a network cable, and the plug still dangles.
 */
const planks = (ctx, w, h) => {
  const pen = createPen(ctx, 58);
  const s = clamp(w / 640, 0.56, 1);
  const t = 31 * s;
  const nx = w * 0.53;
  const ny = -t - 64 * s;

  const board = (pts, fill, light) => {
    cast(ctx, pts, fill);
    const p = pen.shape(pts, { fill, w: 3.4, blotch: 0.12 });
    pen.inside(p, (b) => {
      const flat = b.w > b.h;
      for (let i = 0; i < (flat ? b.w : b.h) / 15; i++) {
        const x = lerp(b.x0, b.x1, pen.r());
        const y = lerp(b.y0, b.y1, pen.r());
        const l = 34 + pen.r() * 50;
        pen.line(
          flat
            ? [
                [x - l, y],
                [x, y + noise(i) * 2],
                [x + l, y],
              ]
            : [
                [x, y - l],
                [x + noise(i) * 2, y],
                [x, y + l],
              ],
          { w: 1.4, alpha: 0.55, wob: 1.4, color: i % 4 ? INK : light },
        );
      }
      // Paint worn down to the wood where hands and corners rub
      for (let i = 0; i < 9; i++) {
        const u = pen.r() < 0.5 ? pen.r() ** 2 * 0.3 : 1 - pen.r() ** 2 * 0.3;
        const v = pen.r();
        const x = lerp(b.x0, b.x1, flat ? u : v);
        const y = lerp(b.y0, b.y1, flat ? v : u);
        const f = [];
        for (let q = 0; q < 7; q++) {
          const a = (q / 7) * Math.PI * 2;
          const l = (2.5 + pen.r() * 6) * s;
          f.push([
            x + Math.cos(a) * l * (flat ? 2.2 : 0.8),
            y + Math.sin(a) * l * (flat ? 0.6 : 2.2),
            1,
          ]);
        }
        ctx.globalAlpha = 0.75;
        trace(ctx, f);
        ctx.fillStyle = light;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
    return p;
  };
  // Uprights first, the other two lie across them
  board(
    [
      [-t - 2, -t * 0.7, 1],
      [2, -t * 0.7, 1],
      [2, h + t * 0.8, 1],
      [-t + 4, h + t * 0.8, 1],
      [-t - 3, h * 0.5],
    ],
    "#6b4a2f",
    "#a57c50",
  );
  board(
    [
      [w - 2, -t * 0.8, 1],
      [w + t + 3, -t * 0.8, 1],
      [w + t - 3, h * 0.45],
      [w + t + 1, h + t * 0.7, 1],
      [w - 2, h + t * 0.7, 1],
    ],
    "#355349",
    "#7f6a4c",
  );
  board(
    [
      [-t * 1.5, -t * 1.12, 1],
      [w * 0.4, -t * 0.97],
      [w + t * 1.2, -t * 1.18, 1],
      [w + t * 1.27, 1, 1],
      [w * 0.5, 2],
      [-t * 1.42, 3, 1],
    ],
    "#8a6a2c",
    "#c49b52",
  );
  board(
    [
      [-t * 1.15, h - 2, 1],
      [w * 0.6, h - 1],
      [w + t * 1.62, h - 4, 1],
      [w + t * 1.52, h + t * 1.05, 1],
      [w * 0.45, h + t * 1.12],
      [-t * 1.22, h + t * 1.02, 1],
    ],
    "#5a3d50",
    "#94707f",
  );
  // A split end, held with red thread
  pen.line(
    [
      [w + t * 1.55, h + t * 0.5],
      [w + t * 0.7, h + t * 0.42],
      [w - 34 * s, h + t * 0.56],
    ],
    { w: 2.6 },
  );
  pen.stitches(
    [
      [w - 26 * s, h + t * 0.52],
      [w + t * 1.25, h + t * 0.46],
    ],
    { gap: 12 * s, len: 17 * s, w: 2, color: "#c2352f", cross: 0.25 },
  );
  pen.patch(
    [
      [w * 0.2, -t * 1.2, 1],
      [w * 0.2 + 58 * s, -t * 1.16, 1],
      [w * 0.2 + 54 * s, -1, 1],
      [w * 0.2 - 4 * s, 2, 1],
    ],
    { fill: "#3d5a50", ink2: C.bone, print: "dots" },
  );
  for (const [a, b] of [
    [-1, -5],
    [57, 53],
  ])
    pen.stitches(
      [
        [w * 0.2 + a * s, -t * 1.1],
        [w * 0.2 + b * s, -3],
      ],
      { gap: 8 * s, len: 10 * s, w: 1.7 },
    );
  // Bolts
  for (const [x, y] of [
    [-t * 0.52, -t * 0.5],
    [w + t * 0.5, -t * 0.55],
    [w + t * 0.42, h + t * 0.42],
    [-t * 0.5, h + t * 0.5],
  ]) {
    pen.shape(
      ellipse(x, y, 9 * s, 9 * s, 6, pen.r()).map((p) => [...p, 1]),
      { fill: "#94897a", w: 2.4, again: 0 },
    );
    pen.line(
      [
        [x - 5 * s, y - 2 * s],
        [x + 5 * s, y + 2 * s],
      ],
      { w: 2.2, taper: 0 },
    );
  }
  pen.line(
    [
      [-1, -1, 1],
      [w + 1, -1, 1],
      [w + 1, h + 1, 1],
      [-1, h + 1, 1],
    ],
    { w: 3.2, closed: true, wob: 0.5 },
  );

  // The cable, over the nail and down the side
  const cable = (pts) => {
    const l = sample(pts, false, 6);
    pen.line(l, { w: 7.6 * s, raw: true, wob: 0.8, taper: 0 });
    pen.line(l, {
      w: 4.4 * s,
      raw: true,
      wob: 0.8,
      taper: 0,
      color: "#7f9c86",
    });
    pen.line(
      l.map(([x, y]) => [x - 0.8, y - 1]),
      { w: 1.2, raw: true, wob: 0.8, taper: 0, color: "#d5dfc4", alpha: 0.7 },
    );
  };
  const rx = w * 0.82;
  cable([
    [rx, -t * 0.55],
    [rx + 26 * s, -t * 1.9],
    [w + t * 1.1, -t * 2],
    [w + t * 1.86, -t * 0.4],
    [w + t * 1.7, h * 0.14],
    [w + t * 1.82, h * 0.27],
  ]);
  cable([
    [w * 0.13, -t * 0.5],
    [lerp(w * 0.13, nx, 0.52), lerp(-t * 0.5, ny, 0.5) + 6 * s],
    [nx - 8 * s, ny + 2],
    [nx, ny - 7 * s],
    [nx + 9 * s, ny + 2],
    [lerp(rx, nx, 0.48), lerp(-t * 0.5, ny, 0.5) + 6 * s],
    [rx, -t * 0.5],
  ]);
  for (const x of [w * 0.13, rx])
    for (const d of [-4, 4])
      pen.line(
        [
          [x + d * s - 5 * s, -t * 0.68],
          [x + d * s + 5 * s, -t * 0.34],
        ],
        { w: 3, color: C.boneDim, taper: 0.1 },
      );
  // Plug
  const px = w + t * 1.82;
  const py = h * 0.27;
  pen.shape(
    [
      [px - 7 * s, py - 2, 1],
      [px + 8 * s, py - 3, 1],
      [px + 9 * s, py + 21 * s, 1],
      [px - 7 * s, py + 22 * s, 1],
    ],
    { fill: "#c9c4ac", w: 2.4, again: 0 },
  );
  for (const d of [-3.4, 0.6, 4.6])
    pen.line(
      [
        [px + d * s, py + 12 * s],
        [px + d * s, py + 21 * s],
      ],
      { w: 1.8, color: "#a8742a", taper: 0, wob: 0.2 },
    );
  nail(pen, nx, ny + 1);
};

/** Large frame around a picture of w x h at (0, 0). See HUNG for its room. */
export const paintHung = (ctx, w, h, kind) =>
  (kind === "planks" ? planks : briar)(ctx, w, h);

/** Where the nail is, as a part of the width and in pixels above the picture. */
export const hungPivot = (w, kind) => {
  const s = clamp(w / 640, 0.56, 1);
  return kind === "planks"
    ? [w * 0.53, (31 + 64) * s]
    : [w / 2 + 6 * s, (29 + 78) * s];
};
