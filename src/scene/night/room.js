import { clamp, lerp, noise, rng, smoothstep, TAU } from "../math";
import { GLASS, MULLION, RAILS } from "../window";
import { createPen, ellipse, grain, INK, sample, trace } from "./ink";

/*
  The living room, painted once per size: walls, holes and torn paper, floor,
  then furniture from back to front. Whatever moves is painted into sprites
  instead (toys.js) and put in place by live.js.

  The big jobs are generators: they hand control back between strokes, so the
  page never freezes while the room is being drawn.
*/

export const NIGHT = {
  void: "#151113",
  stripeA: "#33473f",
  stripeB: "#273733",
  motif: "#4b655a",
  wood: "#4a2d3d",
  woodDark: "#301d2b",
  woodLight: "#6c4658",
  blood: "#8d2a2b",
  bloodDark: "#5a1a20",
  bloodLight: "#b34740",
  bone: "#e8dcbd",
  boneDim: "#a59877",
  mustard: "#d3a03c",
  moon: "#f0e6b4",
  plaster: "#1a1517",
};
const C = NIGHT;
/** What the room fades into when nothing is lit. */
export const DARK = "13,8,18";

const at = (ctx, it, fn, lean = 0) => {
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.scale(it.k, it.k);
  if (lean) ctx.rotate(lean);
  fn();
  ctx.restore();
};

/* ---------------------------------------------------------------- walls */

function* paintWallpaper(ctx, L, pen) {
  const { wall, s } = L;
  const poly = [wall.tl, wall.tr, wall.br, wall.bl].map((p) => [...p, 1]);
  ctx.save();
  trace(ctx, sample(poly, true, 40));
  ctx.clip();
  ctx.fillStyle = C.stripeB;
  ctx.fillRect(0, 0, L.W, L.H);
  // Stripes, each a slightly different width, pulled out of true.
  const n = Math.round((L.right - L.left) / (66 * s));
  const w = (L.right - L.left) / n;
  for (let i = 0; i < n; i += 1) {
    const x = L.left + i * w;
    const sway = (y) =>
      7 * s * noise(y * 0.006 + i * 0.8) + 4 * s * noise(y * 0.02 + i * 3.1);
    const l = [];
    const rr = [];
    for (let y = L.top - 20; y <= L.back + 30; y += 26) {
      l.push([x + 9 * s + sway(y), y]);
      rr.unshift([x + w - 9 * s + sway(y + 40), y]);
    }
    const band = [...l, ...rr];
    trace(ctx, band);
    ctx.fillStyle = C.stripeA;
    ctx.fill();
    pen.line(l, { w: 1.6 * s, alpha: 0.75, taper: 0, wob: 0.8 });
    pen.line(rr, { w: 1.6 * s, alpha: 0.75, taper: 0, wob: 0.8 });
    // A hairline beside each stripe, like cheap printing.
    pen.line(
      l.map(([px, py]) => [px - 6 * s, py]),
      { w: 1, color: C.motif, alpha: 0.6, taper: 0, wob: 0.6 },
    );
    yield;
  }
  for (const m of L.motifs) {
    paintMotif(ctx, m);
    yield;
  }

  // Damp: tide marks creeping down from the ceiling and up from the floor.
  for (let i = 0; i < 6; i++) {
    const x = lerp(L.left, L.right, pen.r());
    const up = i % 2;
    const y = up ? L.back - 40 * s : L.top;
    const rad = (70 + pen.r() * 130) * s;
    const g = ctx.createRadialGradient(x, y, rad * 0.4, x, y, rad);
    g.addColorStop(0, "rgba(12,8,10,.3)");
    g.addColorStop(0.86, "rgba(12,8,10,.18)");
    g.addColorStop(0.93, "rgba(8,5,6,.38)");
    g.addColorStop(1, "rgba(12,8,10,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    yield;
  }
  ctx.restore();
}

/**
 * One printed flower, its bud still shut. Near the pointer the live layer
 * opens it into a card suit (see `bloom` in toys.js).
 */
const paintMotif = (ctx, m) => {
  const pen = createPen(ctx, m.seed * 31 + 5);
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.scale(m.k, m.k);
  const col = C.motif;
  const leaf = (sx, sy, k) => {
    const pts = [
      [0, sy * 16, 1],
      [sx * 11 * k, sy * 22],
      [sx * 19 * k, sy * 38],
      [sx * 13 * k, sy * 50],
      [sx * 6 * k, sy * 34],
    ];
    trace(ctx, sample(pts, true, 4));
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  for (const sx of [-1, 1]) {
    leaf(sx, 1, 1);
    leaf(sx, -1, 0.8);
    // Thorned tendril
    pen.line(
      [
        [sx * 4, 18],
        [sx * 23, 12],
        [sx * 27, -6],
        [sx * 18, -14],
        [sx * 15, -5],
      ],
      { w: 2, color: col, wob: 0.5, taper: 0.3 },
    );
    pen.line(
      [
        [sx * 25, 4],
        [sx * 32, 0],
      ],
      { w: 1.6, color: col, taper: 0.5, wob: 0 },
    );
  }
  pen.line(
    [
      [0, 16],
      [0, 58],
    ],
    { w: 2, color: col, taper: 0.4, wob: 0.8 },
  );
  pen.line(
    [
      [0, -18],
      [2, -46],
      [-4, -54],
    ],
    { w: 2, color: col, taper: 0.4, wob: 0.8 },
  );
  // The bud: petals folded over each other, held by two sepals.
  const pale = "#6f8d7a";
  trace(
    ctx,
    sample(
      [
        [0, -15, 1],
        [8, -4],
        [6, 9],
        [0, 14],
        [-6, 9],
        [-8, -4],
      ],
      true,
      3,
    ),
  );
  ctx.fillStyle = col;
  ctx.fill();
  for (const sx of [-1, 1]) {
    pen.line(
      [
        [0, 14],
        [sx * 8, 7],
        [sx * 8, -5],
        [0, -15],
      ],
      { w: 1.8, color: pale, wob: 0.3, taper: 0.2 },
    );
    pen.line(
      [
        [0, 15],
        [sx * 11, 12],
        [sx * 14, 2],
      ],
      { w: 2.2, color: pale, wob: 0.3, taper: 0.4 },
    );
  }
  pen.line(
    [
      [0, -13],
      [3, -3],
      [-2, 8],
    ],
    { w: 1.5, color: pale, wob: 0.3, taper: 0.4 },
  );
  ctx.restore();
};

/** Bare plaster where the paper has been torn away; the text sits here. */
const paintTornPanel = (ctx, L, pen) => {
  const { x, y, w, h } = L.panel;
  const s = L.s;
  const torn = (grow, amp, salt) => {
    const pts = [];
    const side = (x0, y0, x1, y1, nx, ny) => {
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.round(len / 15);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const d =
          grow +
          amp *
            (noise(i * 0.21 + salt) * 1.3 + 0.5 * noise(i * 0.9 + salt * 3));
        pts.push([lerp(x0, x1, t) + nx * d, lerp(y0, y1, t) + ny * d]);
      }
    };
    side(x, y, x + w, y + 6, 0, -1);
    side(x + w, y + 6, x + w - 8, y + h, 1, 0);
    side(x + w - 8, y + h, x + 5, y + h - 5, 0, 1);
    side(x + 5, y + h - 5, x, y, -1, 0);
    return pts;
  };
  const amp = L.wide ? 9 * s : 5;
  const under = torn(5 * s, amp, 4.2);
  const hole = torn(-2 * s, amp, 4.35);

  // The torn core of the paper, pale and fibrous, with a cast shadow.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 14 * s;
  ctx.shadowOffsetY = 4 * s;
  trace(ctx, under);
  ctx.fillStyle = "#b5a883";
  ctx.fill();
  ctx.restore();
  pen.line(under, { w: 1.5, closed: true, raw: true, wob: 0.6, alpha: 0.8 });

  trace(ctx, hole);
  ctx.fillStyle = C.plaster;
  ctx.fill();
  pen.inside(hole, () => {
    // Laths showing through, kept faint: this is where people read.
    for (let ly = y + 16 * s; ly < y + h; ly += 27 * s) {
      pen.line(
        [
          [x - 10, ly],
          [x + w * 0.5, ly + 5 * s * noise(ly)],
          [x + w + 10, ly + 3],
        ],
        {
          w: 2.4,
          color: "#251d1f",
          taper: 0,
          wob: 1.4,
        },
      );
    }
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "rgba(0,0,0,.55)");
    g.addColorStop(0.08, "rgba(0,0,0,.0)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 20, y - 20, w + 40, h + 40);
  });
  pen.line(hole, { w: 2.4, closed: true, raw: true, wob: 0.8 });

  // Cracks run out from the corners.
  const crack = (cx, cy, a, n) => {
    const pts = [[cx, cy]];
    for (let i = 0; i < n; i++) {
      a += (pen.r() - 0.5) * 1.3;
      cx += Math.cos(a) * 17 * s;
      cy += Math.sin(a) * 17 * s;
      pts.push([cx, cy, 1]);
    }
    pen.line(pts, { w: 1.6, taper: 0.7, wob: 0.5, color: "#050304" });
  };
  crack(x + w - 10, y + h - 40, 3.8, 5);
  crack(x + 10, y + 34, 0.6, 4);

  // Someone tried to sew the wall shut again.
  const sx = x + w + (L.wide ? -3 : 9) * s;
  pen.stitches(
    [
      [sx, y + h * 0.42],
      [sx - 3 * s, y + h * 0.42 + 92 * s],
    ],
    { gap: 15 * s, len: 25 * s, w: 2.2 * s, slant: 0.2, color: "#c2352f" },
  );
};

const paintWainscot = (L, pen) => {
  const { s } = L;
  const h = 64 * s;
  const y = (x) => L.floorAt(x);
  const poly = [
    [L.left, y(L.left) - h, 1],
    [L.right, y(L.right) - h, 1],
    [L.right, y(L.right) + 2, 1],
    [L.left, y(L.left) + 2, 1],
  ];
  pen.shape(poly, { fill: C.woodDark, w: 2.6, edge: 0.4 });
  let x = L.left;
  while (x < L.right) {
    const w = (30 + pen.r() * 22) * s;
    const mid = x + w / 2;
    pen.line(
      [
        [x, y(x) - h],
        [x + 2, y(x) - h / 2],
        [x - 1, y(x)],
      ],
      { w: 2.4, taper: 0, wob: 1.2 },
    );
    pen.line(
      [
        [mid, y(mid) - h * 0.8],
        [mid + 2, y(mid) - h * 0.4],
        [mid - 1, y(mid) - h * 0.12],
      ],
      { w: 1, color: C.woodLight, alpha: 0.55, taper: 0.4, wob: 1.6 },
    );
    if (pen.r() < 0.3) pen.dot(mid + 4 * s, y(mid) - h * 0.5, 2.6 * s);
    x += w;
  }
  // Rail on top
  const rail = [
    [L.left - 2, y(L.left) - h - 9 * s, 1],
    [L.right + 2, y(L.right) - h - 8 * s, 1],
    [L.right + 2, y(L.right) - h + 4 * s, 1],
    [L.left - 2, y(L.left) - h + 3 * s, 1],
  ];
  pen.shape(rail, { fill: C.wood, w: 2.6 });
  pen.line(
    [
      [L.left, y(L.left) - h - 6 * s],
      [L.right, y(L.right) - h - 5 * s],
    ],
    { w: 1.6, color: C.woodLight, taper: 0, alpha: 0.8 },
  );
};

const paintCornice = (L, pen) => {
  const { s } = L;
  const y = (x) => L.topAt(x);
  pen.shape(
    [
      [L.left - 4, y(L.left) - 12 * s, 1],
      [L.right + 4, y(L.right) - 12 * s, 1],
      [L.right + 2, y(L.right) + 13 * s, 1],
      [L.left - 2, y(L.left) + 12 * s, 1],
    ],
    { fill: C.woodDark, w: 3 },
  );
  // Cut teeth, no two alike
  let x = L.left + 6 * s;
  while (x < L.right - 14 * s) {
    const w = (15 + pen.r() * 9) * s;
    const h = (12 + pen.r() * 9) * s;
    pen.shape(
      [
        [x, y(x) + 11 * s, 1],
        [x + w, y(x) + 11 * s, 1],
        [x + w * 0.56, y(x) + 11 * s + h, 1],
      ],
      { fill: C.wood, w: 1.8, again: 0, edge: 0.2, blotch: 0 },
    );
    x += w + 3 * s;
  }
};

/* ---------------------------------------------------------------- floor */

/** Tile grid with a vanishing point that nobody agreed on. */
export const floorPoint = (L, u, v) => {
  const x0 = L.left;
  const x1 = L.right;
  const ease = v ** 1.35;
  const xb = lerp(x0 - 10, x1 + 10, u);
  const xf = lerp(x0 - 250 * L.s, x1 + 340 * L.s, u);
  const x = lerp(xb, xf, ease) + Math.sin(v * 3 + u * 5) * 9 * L.s;
  const y0 = L.floorAt(clamp(x, x0, x1));
  const y =
    lerp(y0, L.front + 3, ease) +
    Math.sin(u * 9 + v * 2) * 5 * L.s * v * (1 - v) * 3;
  return [x, y];
};

function* paintFloor(ctx, L, pen) {
  const { s } = L;
  const area = [
    [L.left - 2, L.floorAt(L.left), 1],
    [L.right + 2, L.floorAt(L.right), 1],
    [L.right + 2, L.front + 4, 1],
    [L.left - 2, L.front + 4, 1],
  ];
  ctx.save();
  trace(ctx, sample(area, true, 60));
  ctx.clip();
  ctx.fillStyle = "#17110f";
  ctx.fillRect(0, L.back - 20, L.W, L.depth + 60);
  const cols = Math.round((L.right - L.left) / (84 * s));
  const rows = 5;
  // Column edges are uneven on purpose.
  const jit = rng(12);
  const us = Array.from(
    { length: cols + 1 },
    (_, i) => (i + (jit() - 0.5) * 0.35) / cols,
  );
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const light = (i + j) % 2 === 0;
      const v0 = j / rows;
      const v1 = (j + 1) / rows;
      const m = [];
      for (let a = 0; a <= 3; a++)
        m.push(floorPoint(L, lerp(us[i], us[i + 1], a / 3), v0));
      for (let a = 0; a <= 3; a++)
        m.push(floorPoint(L, lerp(us[i + 1], us[i], a / 3), v1));
      if (
        m.every((p) => p[0] < L.left - 10) ||
        m.every((p) => p[0] > L.right + 10)
      )
        continue;
      if (light) {
        pen.wash(m, pen.r() < 0.12 ? "#8d7f62" : "#a3956f", {
          edge: 0.4,
          blotch: 0.16,
        });
      } else {
        pen.wash(m, pen.r() < 0.2 ? "#33202a" : "#261a22", {
          edge: 0.3,
          blotch: 0.1,
        });
      }
      pen.line(m, { w: 1.8 * s, closed: true, raw: true, wob: 0.9 });
      if (light && pen.r() < 0.3) {
        // A cracked tile
        const c = m[Math.floor(pen.r() * 4)];
        const d = m[4 + Math.floor(pen.r() * 4)];
        pen.line(
          [c, [(c[0] + d[0]) / 2 + 9 * s, (c[1] + d[1]) / 2 - 5 * s, 1], d],
          { w: 1.5, wob: 1.4, taper: 0.3, step: 4 },
        );
      }
      if (i % 3 === 2) yield;
    }
  }
  // The wall throws its shade on the far tiles.
  const g = ctx.createLinearGradient(0, L.back - 8, 0, L.back + L.depth * 0.55);
  g.addColorStop(0, "rgba(9,5,8,.85)");
  g.addColorStop(1, "rgba(9,5,8,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, L.back - 20, L.W, L.depth);
  const side = ctx.createLinearGradient(L.left, 0, L.right, 0);
  side.addColorStop(0, "rgba(9,5,8,.72)");
  side.addColorStop(0.34, "rgba(9,5,8,.34)");
  side.addColorStop(0.62, "rgba(9,5,8,.05)");
  side.addColorStop(1, "rgba(9,5,8,.6)");
  ctx.fillStyle = side;
  ctx.fillRect(0, L.back - 20, L.W, L.depth + 60);
  ctx.restore();
  pen.line(
    [
      [L.left - 2, L.floorAt(L.left)],
      [L.right + 2, L.floorAt(L.right)],
    ],
    { w: 3.2 * s, taper: 0 },
  );
}

/** The four panes of light on the floor, in window units: x range, depth range. */
export const PANES = [
  [-92, -8, 0.02, 0.36],
  [6, 96, 0.02, 0.36],
  [-92, -8, 0.42, 0.82],
  [6, 96, 0.42, 0.82],
];

/** Where light coming through the window at `x` lands, `v` deep into the room. */
export const moonPoint = (L, x, v) => {
  const { x: wx, k } = L.items.window;
  return [
    wx + (x * (1.1 + v * 0.9) + 60 * v) * k,
    lerp(L.back + 6 * L.s, L.front - 6 * L.s, v),
  ];
};

/** Box that holds all four panes, with room for their soft edges. */
export const moonBox = (L) => {
  const pts = PANES.flatMap(([a, b, c, d]) => [
    moonPoint(L, a, c),
    moonPoint(L, b, c),
    moonPoint(L, b, d),
    moonPoint(L, a, d),
  ]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const m = 16;
  const x = Math.max(L.left, Math.min(...xs) - m);
  const y = Math.min(...ys) - m;
  return {
    x,
    y,
    w: Math.min(L.right, Math.max(...xs) + m) - x,
    h: Math.min(L.front, Math.max(...ys) + m) - y,
  };
};

/**
 * Light on whatever floor is already in `ctx`, or, as a `mask`, the shape of
 * that light in solid white.
 */
export const paintMoonlight = (ctx, L, mask = false) => {
  const y0 = L.back + 6 * L.s;
  const y1 = L.front - 6 * L.s;
  ctx.save();
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, "rgba(255,244,190,.95)");
  g.addColorStop(1, "rgba(255,244,190,.35)");
  ctx.fillStyle = mask ? "#fff" : g;
  ctx.shadowColor = mask ? "#fff" : "rgba(255,244,190,.7)";
  ctx.shadowBlur = 12;
  if (!mask) ctx.globalCompositeOperation = "soft-light";
  ctx.beginPath();
  for (const [a, b, c, d] of PANES) {
    ctx.moveTo(...moonPoint(L, a, c));
    ctx.lineTo(...moonPoint(L, b, c));
    ctx.lineTo(...moonPoint(L, b, d));
    ctx.lineTo(...moonPoint(L, a, d));
    ctx.closePath();
  }
  ctx.fill();
  if (!mask) ctx.fill();
  ctx.restore();
};

const shadowUnder = (ctx, x, y, rx, ry, a = 0.6) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
  g.addColorStop(0, `rgba(5,2,4,${a})`);
  g.addColorStop(0.7, `rgba(5,2,4,${a * 0.6})`);
  g.addColorStop(1, "rgba(5,2,4,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
};

const paintRug = (L, pen) => {
  const { x, y, rx, ry } = L.rug;
  const ring = (k, seedy) =>
    ellipse(x, y, rx * k, ry * k, 22).map(([px, py], i) => [
      px + 5 * noise(i * 1.3 + seedy),
      py + 2.5 * noise(i * 2.1 + seedy),
    ]);
  // Fringe
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * TAU;
    const px = x + Math.cos(a) * rx * 0.985;
    const py = y + Math.sin(a) * ry * 0.985;
    pen.line(
      [
        [px, py],
        [
          px + Math.cos(a) * 9 * L.s + (pen.r() - 0.5) * 7,
          py + Math.sin(a) * 5 * L.s + 4 * L.s,
        ],
      ],
      {
        w: 2.2,
        color: pen.r() < 0.5 ? C.boneDim : "#6f654d",
        wob: 0.8,
        taper: 0.4,
      },
    );
  }
  const cols = [C.bloodDark, "#8b7d5b", C.blood, "#241a22", "#7c6a43"];
  [1, 0.83, 0.68, 0.46, 0.26].forEach((k, i) => {
    pen.shape(ring(k, i * 5), { fill: cols[i], w: 2, edge: 0.3 });
  });
  pen.stitches(ring(0.76, 3), {
    closed: true,
    gap: 15,
    len: 9,
    w: 1.6,
    slant: 0.5,
    holes: false,
  });
  pen.hatch(sample(ring(1, 0), true), {
    angle: 0.05,
    gap: 5,
    w: 1,
    alpha: 0.35,
    len: 22,
  });
  // Darned hole
  pen.patch(
    [
      [x + rx * 0.5, y - ry * 0.55, 1],
      [x + rx * 0.72, y - ry * 0.4, 1],
      [x + rx * 0.68, y + ry * 0.12, 1],
      [x + rx * 0.47, y - ry * 0.02, 1],
    ],
    { fill: "#3d5a50", ink2: C.boneDim, print: "plaid" },
  );
};

/* ------------------------------------------------------------ furniture */

const paintWindowFrame = (ctx, L, pen) => {
  const it = L.items.window;
  at(ctx, it, () => {
    const outer = GLASS.map(([x, y, c]) => {
      const up = clamp(-y / 430);
      return [
        x * 1.17 + (x > 0 ? 3 : -3),
        y - 24 * smoothstep(up) + (y > -5 ? 6 : 0),
        c,
      ];
    });
    const o = sample(outer, true, 7);
    const g = sample(GLASS, true, 7);
    ctx.beginPath();
    for (const l of [o, g]) {
      ctx.moveTo(l[0][0], l[0][1]);
      for (const p of l) ctx.lineTo(p[0], p[1]);
      ctx.closePath();
    }
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.65)";
    ctx.shadowBlur = 20;
    ctx.fillStyle = C.wood;
    ctx.fill("evenodd");
    ctx.restore();
    ctx.save();
    ctx.clip("evenodd");
    for (let i = 0; i < 40; i++) {
      const a = i * 0.7;
      const x = -126 + pen.r() * 252;
      const y = -450 + pen.r() * 450;
      pen.line(
        [
          [x, y],
          [x + Math.sin(a) * 3, y + 60 + pen.r() * 60],
        ],
        {
          w: 1.4,
          color: i % 3 ? INK : C.woodLight,
          alpha: 0.6,
          wob: 2,
        },
      );
    }
    ctx.restore();
    pen.line(o, { w: 3.6, closed: true, raw: true, wob: 1.6 });
    pen.line(g, { w: 3, closed: true, raw: true, wob: 1 });
    pen.line(
      o.map(([x, y]) => [x * 0.94, y * 0.985 + 2]),
      {
        w: 1.2,
        closed: true,
        raw: true,
        wob: 1.8,
        color: C.woodLight,
        alpha: 0.75,
      },
    );

    // Bars
    const bar = (pts, w) => {
      pen.line(pts, { w: w + 4, taper: 0, wob: 1.1 });
      pen.line(pts, { w: w - 1, taper: 0, wob: 0.8, color: C.wood });
      pen.line(
        pts.map(([x, y]) => [x - 2, y - 1]),
        { w: 1.4, taper: 0, wob: 0.8, color: "#a98a78", alpha: 0.8 },
      );
    };
    bar(MULLION, 9);
    for (const rail of RAILS) bar(rail, 7);
    // One pane is broken and taped over with a cross of plaster.
    pen.line(
      [
        [40, -240],
        [58, -210, 1],
        [50, -190, 1],
        [72, -168],
      ],
      { w: 1.6, color: C.bone, alpha: 0.85, taper: 0.4 },
    );
    pen.line(
      [
        [58, -210],
        [84, -226],
      ],
      { w: 1.3, color: C.bone, alpha: 0.8, taper: 0.5 },
    );
    pen.line(
      [
        [50, -190],
        [24, -176],
      ],
      { w: 1.3, color: C.bone, alpha: 0.8, taper: 0.5 },
    );

    // Sill with a stub of candle
    pen.shape(
      [
        [-134, -4, 1],
        [130, 3, 1],
        [137, 19, 1],
        [-128, 15, 1],
      ],
      { fill: C.woodLight, w: 3.4 },
    );
    pen.hatch(
      sample(
        [
          [-134, -4, 1],
          [130, 3, 1],
          [137, 19, 1],
          [-128, 15, 1],
        ],
        true,
      ),
      { angle: 0.05, gap: 5, w: 1.1, alpha: 0.6 },
    );
    pen.shape(
      [
        [-122, 15, 1],
        [-100, 16, 1],
        [-108, 40],
        [-118, 34],
      ],
      { fill: C.wood, w: 2.4 },
    );
    pen.shape(
      [
        [104, 18, 1],
        [126, 18, 1],
        [122, 42],
        [110, 40],
      ],
      { fill: C.wood, w: 2.4 },
    );
  });
};

/** Curtain cloth, drawn into a sprite so it can sway. Origin at the rod end. */
export const paintCurtain = (ctx, side) => {
  const pen = createPen(ctx, side > 0 ? 61 : 47);
  const long = side < 0;
  const pts = long
    ? [
        [-6, 0, 1],
        [66, 2, 1],
        [58, 90],
        [34, 176],
        [14, 236],
        [10, 268],
        [22, 330],
        [34, 402],
        [18, 414, 1],
        [6, 400, 1],
        [-8, 420, 1],
        [-20, 404, 1],
        [-34, 424, 1],
        [-32, 330],
        [-22, 262],
        [-24, 180],
        [-14, 80],
      ]
    : [
        [-62, 2, 1],
        [6, 0, 1],
        [16, 90],
        [20, 170],
        [28, 236, 1],
        [14, 220, 1],
        [8, 262, 1],
        [-6, 232, 1],
        [-14, 286, 1],
        [-26, 218, 1],
        [-34, 238, 1],
        [-40, 150],
        [-52, 70],
      ];
  const poly = pen.shape(pts, { fill: C.blood, w: 3.2, edge: 0.45 });
  pen.inside(poly, () => {
    const xs = long ? [4, 20, 36, 52] : [-48, -32, -16, -2];
    for (const x of xs) {
      const p = long
        ? [
            [x, 0],
            [x * 0.92, 100],
            [x * 0.42 - 4, 236],
            [x * 0.3 - 6, 268],
            [x * 0.6 - 8, 420],
          ]
        : [
            [x, 0],
            [x * 0.94, 90],
            [x * 0.8 + 6, 180],
            [x * 0.7 + 8, 290],
          ];
      pen.line(p, {
        w: 6,
        color: C.bloodDark,
        alpha: 0.75,
        taper: 0.1,
        wob: 2,
      });
      pen.line(
        p.map(([a, b]) => [a + 5, b]),
        { w: 2.4, color: C.bloodLight, alpha: 0.6, taper: 0.3, wob: 2 },
      );
      pen.line(p, { w: 1.8, taper: 0.25, wob: 2 });
    }
  });
  pen.hatch(poly, {
    angle: 1.1,
    gap: 7,
    w: 1.1,
    alpha: 0.5,
    len: 26,
    d: (_x, y) => (y < 60 ? 0.9 : y > 240 ? 0.6 : 0.25),
  });
  if (long) {
    // Tie-back
    pen.shape(
      [
        [-28, 246, 1],
        [18, 242, 1],
        [20, 262, 1],
        [-27, 266, 1],
      ],
      { fill: C.mustard, w: 2.4 },
    );
    pen.patch(
      [
        [-24, 318, 1],
        [2, 312, 1],
        [8, 342, 1],
        [-20, 348, 1],
      ],
      { fill: "#3d5a50", ink2: C.bone, print: "dots" },
    );
    pen.stitches(
      [
        [-24, 318],
        [2, 312],
        [8, 342],
        [-20, 348],
        [-24, 318],
      ],
      { gap: 8, len: 7, w: 1.3 },
    );
  }
};

const paintRod = (ctx, L, pen) => {
  at(ctx, L.items.window, () => {
    const y = -462;
    pen.line(
      [
        [-150, y + 6],
        [0, y - 4],
        [150, y + 2],
      ],
      { w: 9, taper: 0 },
    );
    pen.line(
      [
        [-150, y + 4],
        [0, y - 6],
        [150, y],
      ],
      { w: 4, taper: 0, color: "#8c6a2f" },
    );
    for (const x of [-154, 154]) {
      pen.shape(
        [
          [x, y - 12],
          [x + 9, y],
          [x, y + 14, 1],
          [x - 9, y],
        ],
        { fill: C.mustard, w: 2.6 },
      );
    }
  });
};

const paintClock = (ctx, L, pen) => {
  const it = L.items.clock;
  shadowUnder(ctx, it.x + 10 * it.k, it.y, 92 * it.k, 17 * it.k, 0.8);
  at(
    ctx,
    it,
    () => {
      // Clawed feet
      for (const sx of [-1, 1])
        pen.shape(
          [
            [sx * 30, -26, 1],
            [sx * 56, -24, 1],
            [sx * 62, -8],
            [sx * 70, 2, 1],
            [sx * 58, -1, 1],
            [sx * 54, 4, 1],
            [sx * 46, -2, 1],
            [sx * 40, 3, 1],
            [sx * 38, -12],
          ],
          { fill: C.woodDark, w: 2.8 },
        );
      // Base, waist, hood: each leans its own way.
      const base = [
        [-62, -22, 1],
        [62, -24, 1],
        [57, -116, 1],
        [-55, -112, 1],
      ];
      pen.shape(base, { fill: C.wood, w: 3.2 });
      pen.shape(
        [
          [-44, -36, 1],
          [42, -38, 1],
          [39, -100, 1],
          [-39, -97, 1],
        ],
        { fill: C.woodDark, w: 2.2 },
      );
      const waist = [
        [-43, -112, 1],
        [45, -116, 1],
        [36, -230],
        [47, -334, 1],
        [-31, -330, 1],
        [-42, -220],
      ];
      const w = pen.shape(waist, { fill: C.wood, w: 3.2 });
      pen.hatch(w, { angle: 1.52, gap: 6, w: 1, alpha: 0.5, len: 60 });
      // Long glass door, dark inside; the pendulum is drawn live.
      pen.shape(
        [
          [-25, -128, 1],
          [27, -130, 1],
          [22, -230],
          [29, -306],
          [5, -324],
          [-17, -306],
          [-25, -220],
        ],
        { fill: "#0f0b0e", w: 2.8, edge: 0, blotch: 0 },
      );
      const hood = [
        [-60, -328, 1],
        [66, -334, 1],
        [70, -430, 1],
        [58, -442],
        [66, -474, 1],
        [30, -454],
        [10, -486, 1],
        [-14, -452],
        [-46, -466, 1],
        [-44, -438],
        [-57, -426, 1],
      ];
      const hp = pen.shape(hood, { fill: C.woodLight, w: 3.6 });
      pen.hatch(hp, {
        angle: 0.7,
        gap: 7,
        w: 1.1,
        alpha: 0.6,
        d: (x, y) => (x > 34 || y > -346 ? 0.9 : 0.15),
      });
      pen.line(
        [
          [-62, -340],
          [68, -347],
        ],
        { w: 2, taper: 0.05 },
      );
      // Dial
      pen.shape(ellipse(5, -388, 43, 42, 12, 0.2), {
        fill: C.bone,
        w: 3.6,
        edge: 0.5,
      });
      pen.line(ellipse(5, -388, 35, 34, 12, 0.2), {
        w: 1.1,
        closed: true,
        alpha: 0.8,
      });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU - Math.PI / 2 + (pen.r() - 0.5) * 0.12;
        const r0 = i % 3 ? 27 : 22;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        pen.line(
          [
            [5 + c * r0, -388 + sn * r0],
            [5 + c * 33, -388 + sn * 32],
          ],
          { w: i % 3 ? 2 : 3.6, wob: 0.4, taper: 0.2 },
        );
      }
      // Patch over a hole in the side
      pen.patch(
        [
          [-54, -96, 1],
          [-24, -104, 1],
          [-18, -72, 1],
          [-50, -66, 1],
        ],
        { fill: C.mustard, ink2: C.bloodDark, print: "stripe", angle: 0.9 },
      );
      pen.stitches(
        [
          [-54, -96],
          [-24, -104],
          [-18, -72],
          [-50, -66],
          [-54, -96],
        ],
        { gap: 9, len: 8, w: 1.4, color: C.bone },
      );
    },
    0.035,
  );
};

const BOOK = [
  "#7d2b2c",
  "#39554b",
  "#a8843a",
  "#4c3350",
  "#8f7f5c",
  "#2c3f49",
  "#5b2f27",
  "#6d6a45",
];

const ROWS = {
  y: [-32, -128, -226, -322, -410],
  top: [-124, -222, -318, -406, -480],
  tilt: [2, -4, 3, -3, 4],
  from: [-76, -80, -74, -76, -80],
  to: [70, 8, 38, 26, 30],
};
const rowY = (row, x) => ROWS.y[row] + (x / 80) * ROWS.tilt[row];

/** How the bookcase leans. */
export const SHELF_LEAN = -0.032;

/** Every book on the shelf, in the bookcase's own units. */
export const listBooks = () => {
  const r = rng(26);
  const books = [];
  ROWS.y.forEach((y, row) => {
    const tall = y - ROWS.top[row] - 6;
    const stop = ROWS.to[row];
    let x = ROWS.from[row] + 2;
    while (x < stop) {
      const w = 11 + r() * 13;
      if (x + w > stop + 5) break;
      const h = tall * (0.66 + r() * 0.3);
      const lean = r() < 0.16 ? 0.16 : (r() - 0.5) * 0.04;
      books.push({
        row,
        x,
        y: rowY(row, x) - 1,
        w,
        h,
        lean,
        color: BOOK[Math.floor(r() * BOOK.length)],
        band: 0.76 + r() * 0.1,
        title: r() < 0.6,
        seed: 300 + books.length,
      });
      x += w + 1.5 + (lean > 0.1 ? h * 0.16 : 0);
    }
  });
  return books;
};

/** One spine, standing on its bottom left corner at the origin. */
export const paintBook = (ctx, b) => {
  const pen = createPen(ctx, b.seed);
  const { w, h } = b;
  pen.shape(
    [
      [0, 0, 1],
      [w, 0, 1],
      [w + (pen.r() - 0.5) * 2, -h, 1],
      [1, -h + (pen.r() - 0.5) * 4, 1],
    ],
    { fill: b.color, w: 2, edge: 0.4, again: 0 },
  );
  const y = -h * b.band;
  pen.line(
    [
      [2, y],
      [w - 2, y],
    ],
    { w: 1.8, color: "#c9ad68", taper: 0, wob: 0.4 },
  );
  pen.line(
    [
      [2, y + 5],
      [w - 2, y + 5],
    ],
    { w: 1.1, color: "#c9ad68", taper: 0, wob: 0.4 },
  );
  if (b.title)
    pen.line(
      [
        [w / 2, -h * 0.55],
        [w / 2 + 1, -h * 0.22],
      ],
      { w: 2, color: C.bone, alpha: 0.7, taper: 0.2, wob: 1.6 },
    );
};

/** The bookcase stands with its right side out of the light. */
export const shadeShelf = (ctx) => {
  const g = ctx.createLinearGradient(-90, 0, 90, 0);
  g.addColorStop(0, "rgba(6,3,5,0)");
  g.addColorStop(0.6, "rgba(6,3,5,.08)");
  g.addColorStop(1, "rgba(6,3,5,.6)");
  return g;
};

const paintShelf = (ctx, L, pen) => {
  const it = L.items.shelf;
  shadowUnder(ctx, it.x, it.y, 130 * it.k, 18 * it.k, 0.85);
  at(
    ctx,
    it,
    () => {
      for (const sx of [-1, 1])
        pen.shape(
          [
            [sx * 62, -16, 1],
            [sx * 90, -16, 1],
            [sx * 84, 0, 1],
            [sx * 74, 2, 1],
          ],
          { fill: C.woodDark, w: 2.6 },
        );
      const body = [
        [-92, -14, 1],
        [92, -14, 1],
        [86, -190],
        [95, -350],
        [84, -502, 1],
        [-96, -492, 1],
        [-86, -340],
        [-98, -170],
      ];
      pen.shape(body, { fill: C.wood, w: 3.6 });
      pen.shape(
        [
          [-78, -28, 1],
          [79, -28, 1],
          [73, -190],
          [81, -350],
          [71, -486, 1],
          [-82, -478, 1],
          [-73, -340],
          [-84, -170],
        ],
        { fill: "#1b1118", w: 2.6, edge: 0.2 },
      );
      // Crown
      pen.shape(
        [
          [-108, -490, 1],
          [98, -500, 1],
          [94, -516, 1],
          [60, -520],
          [38, -548, 1],
          [14, -522],
          [-8, -526],
          [-34, -556, 1],
          [-52, -520],
          [-104, -508, 1],
        ],
        { fill: C.woodLight, w: 3.2 },
      );
      // Boards; the books themselves are sprites.
      ROWS.y.forEach((_, row) => {
        pen.shape(
          [
            [-84, rowY(row, -84), 1],
            [82, rowY(row, 82), 1],
            [82, rowY(row, 82) + 9, 1],
            [-84, rowY(row, -84) + 9, 1],
          ],
          { fill: C.woodLight, w: 2.4 },
        );
      });
      paintJar(pen, 44, -127);
      paintRagDoll(pen, 52, -322);
      // Candle on the lying books
      pen.shape(
        [
          [30, -414, 1],
          [72, -411, 1],
          [71, -423, 1],
          [31, -425, 1],
        ],
        { fill: BOOK[0], w: 2, again: 0 },
      );
      pen.shape(
        [
          [34, -425, 1],
          [68, -424, 1],
          [66, -435, 1],
          [36, -436, 1],
        ],
        { fill: BOOK[1], w: 2, again: 0 },
      );
      pen.shape(
        [
          [45, -436, 1],
          [57, -436, 1],
          [56, -458],
          [58, -462],
          [46, -460],
        ],
        { fill: C.bone, w: 2, again: 0 },
      );
      // A tongue of paper hanging out
      pen.shape(
        [
          [-60, -227, 1],
          [-44, -226, 1],
          [-42, -204],
          [-48, -196, 1],
          [-58, -202],
        ],
        { fill: C.boneDim, w: 1.8, again: 0 },
      );
      trace(ctx, sample(body, true, 14));
      ctx.fillStyle = shadeShelf(ctx);
      ctx.fill();
    },
    SHELF_LEAN,
  );
};

const paintJar = (pen, x, y) => {
  const jar = [
    [x - 25, y, 1],
    [x + 25, y, 1],
    [x + 27, y - 40],
    [x + 18, y - 60],
    [x + 16, y - 68, 1],
    [x - 16, y - 68, 1],
    [x - 18, y - 60],
    [x - 27, y - 40],
  ];
  pen.shape(jar, { fill: "#4f6a56", w: 2.4, edge: 0.3 });
  // Something is still in there.
  pen.shape(ellipse(x, y - 28, 16, 15, 9), { fill: C.bone, w: 2 });
  pen.dot(x + 3, y - 27, 7, C.blood);
  pen.dot(x + 4, y - 27, 3.6);
  for (const a of [2.4, 2.9, 3.5])
    pen.line(
      [
        [x + Math.cos(a) * 15, y - 28 + Math.sin(a) * 14],
        [x + Math.cos(a) * 8, y - 28 + Math.sin(a) * 6],
      ],
      { w: 1, color: C.blood, wob: 1 },
    );
  pen.shape(
    [
      [x - 19, y - 66, 1],
      [x + 19, y - 67, 1],
      [x + 17, y - 78, 1],
      [x - 18, y - 77, 1],
    ],
    { fill: "#8a6a3a", w: 2.2 },
  );
  pen.line(
    [
      [x - 19, y - 50],
      [x - 20, y - 18],
    ],
    { w: 2.6, color: "#d8e2c2", alpha: 0.6, taper: 0.4 },
  );
};

const paintRagDoll = (pen, x, y) => {
  // Sits on the edge with its legs over the side.
  for (const sx of [-1, 1]) {
    pen.line(
      [
        [x + sx * 6, y - 10],
        [x + sx * 10, y + 6],
        [x + sx * 8, y + 30],
      ],
      { w: 8, taper: 0 },
    );
    pen.line(
      [
        [x + sx * 6, y - 10],
        [x + sx * 10, y + 6],
        [x + sx * 8, y + 28],
      ],
      { w: 5, taper: 0, color: C.boneDim },
    );
    for (let i = 0; i < 4; i++)
      pen.line(
        [
          [x + sx * 8 - 3, y + i * 7],
          [x + sx * 8 + 4, y + 1 + i * 7],
        ],
        { w: 2.4, color: C.blood, taper: 0, wob: 0.3 },
      );
    pen.shape(ellipse(x + sx * 9 + sx * 3, y + 32, 7, 4.5, 7), {
      fill: INK,
      w: 1.5,
    });
  }
  pen.shape(
    [
      [x - 13, y, 1],
      [x + 14, y, 1],
      [x + 8, y - 34],
      [x - 7, y - 34],
    ],
    { fill: "#39554b", w: 2.2 },
  );
  pen.shape(ellipse(x + 2, y - 48, 16, 15, 9, 0.2), {
    fill: "#c3b48c",
    w: 2.4,
  });
  // Button eye and a stitched one
  pen.shape(ellipse(x - 4, y - 49, 4, 4, 7), { fill: C.blood, w: 1.4 });
  pen.line(
    [
      [x + 5, y - 53],
      [x + 11, y - 46],
    ],
    { w: 1.8, wob: 0.2 },
  );
  pen.line(
    [
      [x + 11, y - 53],
      [x + 5, y - 46],
    ],
    { w: 1.8, wob: 0.2 },
  );
  for (let i = -3; i < 4; i++)
    pen.line(
      [
        [x + i * 4 + 2, y - 60],
        [x + i * 6 + 2, y - 72 - (i % 2) * 5],
      ],
      { w: 2.4, color: C.bloodLight, wob: 1.6, taper: 0.4 },
    );
};

/** Local box of the TV picture, shared with the live layer. */
export const SCREEN = [
  [-122, -196, 1],
  [-128, -268],
  [-120, -338, 1],
  [-20, -347],
  [78, -340, 1],
  [84, -268],
  [80, -192, 1],
  [-20, -186],
];

/** [y, radius] of the two channel knobs, at x = 118. */
export const KNOBS = [
  [-318, 15],
  [-280, 12],
];

const paintTv = (ctx, L, pen) => {
  const it = L.items.tv;
  shadowUnder(ctx, it.x, it.y + 2 * it.k, 176 * it.k, 20 * it.k, 0.85);
  at(
    ctx,
    it,
    () => {
      // Table: four thin legs that never met a carpenter
      const leg = (a) => {
        pen.line(a, { w: 13, taper: 0, wob: 0.8 });
        pen.line(a, { w: 8, taper: 0, wob: 0.6, color: C.wood });
        pen.line(
          a.map(([x, y]) => [x - 2, y]),
          { w: 1.6, taper: 0.2, color: "#9a7470", alpha: 0.7 },
        );
      };
      leg([
        [-112, -118],
        [-116, -70],
        [-104, -40],
        [-122, 0],
      ]);
      leg([
        [112, -118],
        [122, -76],
        [108, -40],
        [128, -2],
      ]);
      leg([
        [-66, -118],
        [-70, -60],
        [-64, -16],
      ]);
      leg([
        [70, -118],
        [66, -58],
        [74, -18],
      ]);
      // Low shelf with a wind-up box on it
      pen.shape(
        [
          [-124, -46, 1],
          [126, -50, 1],
          [130, -38, 1],
          [-126, -34, 1],
        ],
        { fill: C.woodLight, w: 2.8 },
      );
      paintThread(pen);
      pen.shape(
        [
          [-146, -138, 1],
          [146, -142, 1],
          [150, -120, 1],
          [-142, -116, 1],
        ],
        { fill: C.woodLight, w: 3.2 },
      );
      pen.hatch(
        sample(
          [
            [-146, -138, 1],
            [146, -142, 1],
            [150, -120, 1],
            [-142, -116, 1],
          ],
          true,
        ),
        { angle: 0.03, gap: 5, w: 1, alpha: 0.6, len: 50 },
      );
      // Cloth trim along the edge
      let x = -142;
      let i = 0;
      while (x < 140) {
        const w = 22 + pen.r() * 7;
        pen.shape(
          [
            [x, -120, 1],
            [x + w, -121, 1],
            [x + w * 0.5 + 2, -96 - pen.r() * 9, 1],
          ],
          { fill: i++ % 2 ? C.blood : C.boneDim, w: 1.8, again: 0, edge: 0.25 },
        );
        x += w - 1;
      }
      // Set: a swollen box
      const body = [
        [-142, -142, 1],
        [138, -146, 1],
        [150, -190],
        [153, -290],
        [140, -362, 1],
        [0, -372],
        [-146, -358, 1],
        [-157, -270],
        [-152, -186],
      ];
      const b = pen.shape(body, { fill: "#5d3d46", w: 3.8 });
      pen.inside(b, () => {
        for (let j = 0; j < 13; j++) {
          const y = -360 + j * 18;
          pen.line(
            [
              [-160, y],
              [-40, y + 5 * noise(j)],
              [160, y - 6 + 7 * noise(j + 5)],
            ],
            { w: 1.4, alpha: 0.45, taper: 0, wob: 2.4 },
          );
        }
      });
      // Picture tube surround
      const rim = SCREEN.map(([px, py, c]) => [
        (px + 20) * 1.13 - 20,
        (py + 267) * 1.16 - 267,
        c,
      ]);
      pen.shape(rim, { fill: "#241620", w: 3 });
      pen.line(
        rim.map(([px, py, c]) => [
          (px + 20) * 0.95 - 20,
          (py + 267) * 0.95 - 267,
          c,
        ]),
        { w: 1.4, closed: true, color: C.mustard, alpha: 0.8 },
      );
      trace(ctx, sample(SCREEN, true, 7));
      ctx.fillStyle = "#0b090b";
      ctx.fill();
      // Dials and cloth speaker
      for (const [ky, kr] of KNOBS)
        pen.shape(ellipse(118, ky, kr, kr, 9), { fill: C.mustard, w: 2.6 });
      const spk = pen.shape(
        [
          [102, -252, 1],
          [136, -254, 1],
          [135, -178, 1],
          [101, -176, 1],
        ],
        { fill: "#7d6c4b", w: 2.4 },
      );
      pen.inside(spk, () => {
        for (let y = -252; y < -174; y += 7)
          pen.line(
            [
              [100, y],
              [138, y - 2],
            ],
            { w: 2, taper: 0, wob: 0.8 },
          );
      });
      pen.stitches(
        [
          [101, -214],
          [137, -232],
        ],
        { gap: 7, len: 10, w: 1.6, color: C.bone },
      );
      // Foot of the antenna; the rods are live.
      pen.shape(
        [
          [-22, -368],
          [16, -370],
          [10, -384],
          [-14, -383],
        ],
        { fill: C.woodDark, w: 2.6 },
      );
      const h = ctx.createLinearGradient(-150, 0, 150, 0);
      h.addColorStop(0, "rgba(240,230,180,.12)");
      h.addColorStop(0.3, "rgba(0,0,0,0)");
      h.addColorStop(1, "rgba(4,2,4,.4)");
      ctx.save();
      trace(ctx, sample(body, true, 14));
      ctx.clip();
      trace(ctx, sample(SCREEN, true, 7));
      ctx.rect(200, -400, -400, 300);
      ctx.clip("evenodd");
      ctx.fillStyle = h;
      ctx.fillRect(-170, -390, 340, 260);
      ctx.restore();
    },
    0.012,
  );
};

/** Thread from the striped box to the floor: somebody pulled it all the way. */
const paintThread = (pen) => {
  pen.line(
    [
      [-46, -60],
      [-76, -44],
      [-92, -8],
      [-60, 14],
      [-116, 30],
      [-150, 22],
    ],
    { w: 2.2, color: C.boneDim, taper: 0, wob: 1.8 },
  );
};

const contactShadow = (ctx, it, rx, ry) =>
  shadowUnder(ctx, it.x, it.y, rx * it.k, ry * it.k, 0.75);

/** The fish jar on its stool, origin between the feet. */
export const paintTank = (ctx) => {
  const pen = createPen(ctx, 131);
  // Stool
  for (const p of [
    [
      [-46, -52],
      [-52, -26],
      [-66, 0],
    ],
    [
      [46, -52],
      [50, -24],
      [66, 1],
    ],
    [
      [2, -50],
      [-2, -22],
      [5, 6],
    ],
  ]) {
    pen.line(p, { w: 11, taper: 0 });
    pen.line(p, { w: 6.5, taper: 0, color: C.wood });
  }
  pen.shape(ellipse(0, -54, 74, 11, 12), { fill: C.woodLight, w: 3 });
  paintDome(ctx, pen);
};

export const DOME = [
  [-60, -60, 1],
  [-64, -112],
  [-52, -160],
  [-22, -184],
  [14, -186],
  [50, -164],
  [64, -116],
  [61, -60, 1],
  [0, -52],
];

const paintDome = (ctx, pen) => {
  const p = sample(DOME, true, 6);
  trace(ctx, p);
  const g = ctx.createLinearGradient(0, -186, 0, -56);
  g.addColorStop(0, "#566f55");
  g.addColorStop(0.4, "#3c5547");
  g.addColorStop(1, "#1b2a26");
  ctx.fillStyle = g;
  ctx.fill();
  pen.inside(p, () => {
    // Weeds and a sunken tooth-shaped rock
    pen.shape(
      [
        [-52, -56, 1],
        [-40, -78],
        [-26, -92],
        [-18, -70],
        [-4, -56, 1],
      ],
      { fill: "#29332f", w: 2 },
    );
    for (const [x, h, b] of [
      [22, 70, 9],
      [32, 92, -8],
      [42, 58, 7],
      [-34, 60, 6],
    ])
      pen.line(
        [
          [x, -54],
          [x + b, -54 - h * 0.35],
          [x - b, -54 - h * 0.7],
          [x + b * 0.7, -54 - h],
        ],
        { w: 6, color: "#6b7a3f", wob: 0.8, taper: 0.5 },
      );
  });
  pen.line(p, { w: 3, closed: true, raw: true, wob: 1.2 });
  pen.shape(
    [
      [-9, -186, 1],
      [11, -187, 1],
      [9, -196],
      [0, -203],
      [-8, -196],
    ],
    { fill: C.mustard, w: 2.4 },
  );
};

/** The gramophone without its record, crank and flower. */
export const paintHorn = (ctx) => {
  const pen = createPen(ctx, 137);
  const box = [
    [-62, 0, 1],
    [60, -2, 1],
    [54, -52, 1],
    [-56, -50, 1],
  ];
  pen.shape(box, { fill: C.wood, w: 3.2 });
  pen.shape(
    [
      [-46, -10, 1],
      [44, -11, 1],
      [41, -42, 1],
      [-43, -41, 1],
    ],
    { fill: C.woodDark, w: 2 },
  );
  pen.stitches(
    [
      [-40, -26],
      [38, -28],
    ],
    { gap: 13, len: 14, w: 1.7, color: C.mustard, cross: 1 },
  );
  pen.shape(
    [
      [-68, -50, 1],
      [66, -53, 1],
      [63, -63, 1],
      [-65, -60, 1],
    ],
    { fill: C.woodLight, w: 2.8 },
  );
  for (const sx of [-1, 1])
    pen.shape(ellipse(sx * 52, 1, 9, 6, 7), { fill: C.woodDark, w: 2 });
  // Axle of the crank; the handle turns.
  pen.line(
    [
      [58, -30],
      [77, -31],
    ],
    { w: 3.6, taper: 0 },
  );
  // Neck of the horn; the flower itself is live so it can pulse.
  const neck = [
    [42, -62],
    [48, -92],
    [36, -118],
    [12, -124],
  ];
  pen.line(neck, { w: 14, taper: 0 });
  pen.line(neck, { w: 9, taper: 0, color: "#7c6a35" });
  pen.line(
    neck.map(([x, y]) => [x - 3, y - 1]),
    { w: 2, taper: 0.2, color: "#dcc06a" },
  );
};

/** Letter sprite: it swings on its needle, so it is drawn live. */
export const paintLetter = (ctx, pinned = true) => {
  const pen = createPen(ctx, 55);
  ctx.rotate(0.07);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 6;
  pen.shape(
    [
      [-46, -26, 1],
      [44, -31, 1],
      [48, 26, 1],
      [-43, 31, 1],
    ],
    { fill: C.bone, w: 3, edge: 0.28 },
  );
  ctx.restore();
  pen.line(
    [
      [-43, 31],
      [-8, -2],
      [48, 26],
    ],
    { w: 1.8, taper: 0.1 },
  );
  pen.shape(
    [
      [-46, -26, 1],
      [2, 11, 1],
      [44, -31, 1],
    ],
    { fill: "#d9caa4", w: 2.6, edge: 0.3 },
  );
  // Wax seal with a thumbprint
  pen.shape(ellipse(1, 6, 13, 12, 9), { fill: C.blood, w: 2.4 });
  pen.line(ellipse(1, 6, 7, 6.5, 8), {
    w: 1.6,
    closed: true,
    color: C.bloodDark,
  });
  pen.line(
    [
      [-3, 6],
      [1, 2],
      [5, 7],
    ],
    { w: 1.6, color: C.bloodDark },
  );
  if (!pinned) return;
  // Needle through the corner, thread still in its eye
  pen.line(
    [
      [-54, -46],
      [-26, -12],
    ],
    { w: 3.2, color: "#d9d7cc", taper: 0.2, wob: 0.2 },
  );
  pen.line(
    [
      [-54, -46],
      [-26, -12],
    ],
    { w: 1, taper: 0.1, wob: 0.2 },
  );
  pen.line(
    [
      [-52, -44],
      [-70, -34],
      [-62, -8],
      [-78, 14],
      [-66, 34],
    ],
    { w: 1.8, color: C.bloodLight, taper: 0.05, wob: 1 },
  );
};

/** Iron lantern sprite, hanging from its origin. */
export const paintLantern = (ctx, lit = true) => {
  const pen = createPen(ctx, 83);
  for (let y = 0; y < 74; y += 11)
    pen.line(
      ellipse((y / 11) % 2 ? 1 : -1, y + 6, (y / 11) % 2 ? 2.4 : 4.4, 6.6, 8),
      { w: 2.2, closed: true, wob: 0.4 },
    );
  pen.shape(
    [
      [-7, 78],
      [0, 70],
      [8, 78],
      [4, 86, 1],
      [-4, 86, 1],
    ],
    { fill: C.woodDark, w: 2.4 },
  );
  pen.shape(
    [
      [-34, 104, 1],
      [-10, 88],
      [2, 84],
      [12, 89],
      [35, 103, 1],
    ],
    { fill: "#2a2126", w: 3 },
  );
  const glass = [
    [-27, 105, 1],
    [29, 104, 1],
    [22, 164, 1],
    [-19, 165, 1],
  ];
  const g = ctx.createRadialGradient(1, 142, 3, 1, 138, 42);
  g.addColorStop(0, lit ? "#ffe9a6" : "#4b4450");
  g.addColorStop(0.45, lit ? "#d99a38" : "#36303b");
  g.addColorStop(1, lit ? "#6b3a1e" : "#1f1a22");
  trace(ctx, sample(glass, true, 8));
  ctx.fillStyle = g;
  ctx.fill();
  pen.shape(
    [
      [-6, 164, 1],
      [8, 164, 1],
      [7, 148],
      [-5, 147],
    ],
    { fill: C.bone, w: 1.8 },
  );
  pen.line(glass, { w: 3.2, closed: true });
  pen.line(
    [
      [0, 104],
      [2, 164],
    ],
    { w: 2.2, taper: 0 },
  );
  pen.shape(
    [
      [-26, 164, 1],
      [28, 163, 1],
      [23, 175, 1],
      [-20, 176, 1],
    ],
    { fill: "#2a2126", w: 3 },
  );
};

/* -------------------------------------------------- the cut and the front */

/** The house is sawn in half: walls and slab show what they are made of. */
const paintCutSlab = (ctx, x0, y0, w, h, seed = 5) => {
  const pen = createPen(ctx, seed);
  ctx.fillStyle = "#1c1214";
  ctx.fillRect(x0, y0, w, h);
  const y = y0;
  // Plank lip
  pen.shape(
    [
      [x0 - 6, y, 1],
      [x0 + w + 6, y, 1],
      [x0 + w + 6, y + 13, 1],
      [x0 - 6, y + 13, 1],
    ],
    { fill: C.woodLight, w: 2.6 },
  );
  pen.hatch(
    [
      [x0, y],
      [x0 + w, y],
      [x0 + w, y + 13],
      [x0, y + 13],
    ],
    { angle: 0.02, gap: 4, w: 1, alpha: 0.6, len: 60 },
  );
  pen.line(
    [
      [x0, y + 2.5],
      [x0 + w, y + 2.5],
    ],
    { w: 1.4, color: "#a07a80", taper: 0, alpha: 0.7 },
  );
  // And the plank that closes it underneath
  pen.shape(
    [
      [x0 - 6, y + h - 10, 1],
      [x0 + w + 6, y + h - 10, 1],
      [x0 + w + 6, y + h + 4, 1],
      [x0 - 6, y + h + 4, 1],
    ],
    { fill: C.wood, w: 2.4 },
  );
};

const paintSideCuts = (L, pen) => {
  for (const side of [0, 1]) {
    const x0 = side ? L.right - 1 : -6;
    const x1 = side ? L.W + 6 : L.left + 1;
    const y0 = L.top - 30;
    const y1 = L.front + 10;
    pen.shape(
      [
        [x0, y0, 1],
        [x1, y0, 1],
        [x1, y1, 1],
        [x0, y1, 1],
      ],
      { fill: "#1d1416", w: 0, edge: 0 },
    );
    // Rubble bricks
    let y = y0;
    let row = 0;
    while (y < y1) {
      const h = (15 + pen.r() * 8) * L.s;
      const half = (x1 - x0) * (row++ % 2 ? 0.36 : 0.64);
      for (const [a, b] of [
        [x0 + 2, x0 + half - 1],
        [x0 + half + 2, x1 - 3],
      ])
        pen.shape(
          [
            [a, y + 1, 1],
            [b, y + 2, 1],
            [b - 1, y + h - 2, 1],
            [a + 1, y + h - 1, 1],
          ],
          {
            fill: pen.r() < 0.5 ? "#3a2527" : "#2c1d21",
            w: 1.6,
            again: 0,
            edge: 0.3,
            blotch: 0.08,
          },
        );
      y += h;
    }
    pen.line(
      [
        [side ? L.right : L.left, y0],
        [side ? L.right + 2 : L.left - 2, (y0 + y1) / 2],
        [side ? L.right : L.left, y1],
      ],
      { w: 4 * L.s, taper: 0 },
    );
  }
};

/** Where the lamp's flame hangs when nothing swings. */
export const flameOf = (L) => {
  const lan = L.items.lantern;
  return { x: lan.x, y: lan.y + 140 * lan.k, r: 430 * L.s };
};

const warmLight = (ctx, L) => {
  const { x, y, r } = flameOf(L);
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  const g = ctx.createRadialGradient(x, y, 10, x, y, r);
  g.addColorStop(0, "rgba(255,205,110,.95)");
  g.addColorStop(0.4, "rgba(255,180,90,.4)");
  g.addColorStop(1, "rgba(255,180,90,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L.W, L.front);
  ctx.restore();
};

/** Dark in the corners. */
const vignette = (ctx, L) => {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const v = ctx.createRadialGradient(
    L.W * 0.62,
    L.H * 0.5,
    L.H * 0.3,
    L.W * 0.55,
    L.H * 0.5,
    Math.max(L.W, L.H) * 0.72,
  );
  v.addColorStop(0, "rgba(10,5,9,0)");
  v.addColorStop(1, "rgba(10,5,9,.66)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, L.W, L.front);
  ctx.restore();
};

const paperGrain = (ctx, L) => {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  grain(ctx, 0, 0, L.W, L.H, 0.42);
  ctx.restore();
};

/** Gives something painted apart the same lamplight, shade and paper. */
export const grade = (ctx, L) => {
  warmLight(ctx, L);
  vignette(ctx, L);
  paperGrain(ctx, L);
};

/**
 * The same house with no candle lit: what shows while the room is drawn. The
 * torn edge of the text panel is where the finished painting will have it.
 */
export const paintUnlit = (ctx, L) => {
  const pen = createPen(ctx, 3);
  ctx.fillStyle = C.void;
  ctx.fillRect(0, 0, L.W, L.H);
  trace(ctx, [L.wall.tl, L.wall.tr, L.wall.br, L.wall.bl]);
  ctx.fillStyle = C.stripeB;
  ctx.fill();
  paintTornPanel(ctx, L, pen);
  paintCornice(L, pen);
  paintWainscot(L, pen);
  // Night over all of it, thinner where the moon is about to come in.
  const win = L.items.window;
  const r = 620 * win.k;
  const g = ctx.createRadialGradient(
    win.x,
    win.y - 240 * win.k,
    0,
    win.x,
    win.y - 240 * win.k,
    r,
  );
  g.addColorStop(0, `rgba(${DARK},.62)`);
  g.addColorStop(1, `rgba(${DARK},.9)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L.W, L.H);
};

/**
 * The room by itself, plus `warm`: the part the lamp reaches, as it looks with
 * the lamp lit. Fading `warm` in and out over the room is the lamp.
 */
export function* paintRoom(ctx, L, warm, warmBox) {
  const pen = createPen(ctx, 3);
  ctx.fillStyle = C.void;
  ctx.fillRect(0, 0, L.W, L.H);
  yield* paintWallpaper(ctx, L, pen);
  paintTornPanel(ctx, L, pen);
  yield;
  paintCornice(L, pen);
  yield;
  paintWainscot(L, pen);
  yield;
  // Open the wall so the world outside shows through.
  at(ctx, L.items.window, () => {
    ctx.globalCompositeOperation = "destination-out";
    trace(ctx, sample(GLASS, true, 7));
    ctx.fill();
  });
  paintRod(ctx, L, pen);
  paintWindowFrame(ctx, L, pen);
  yield;
  yield* paintFloor(ctx, L, pen);
  if (L.items.clock) paintClock(ctx, L, pen);
  yield;
  if (L.items.shelf) paintShelf(ctx, L, pen);
  yield;
  paintRug(L, pen);
  yield;
  paintTv(ctx, L, pen);
  yield;
  contactShadow(ctx, L.items.tank, 98, 13);
  contactShadow(ctx, L.items.horn, 100, 13);

  warm.save();
  warm.setTransform(1, 0, 0, 1, 0, 0);
  const res = warm.canvas.width / warmBox.w;
  warm.drawImage(
    ctx.canvas,
    warmBox.x * res,
    warmBox.y * res,
    warm.canvas.width,
    warm.canvas.height,
    0,
    0,
    warm.canvas.width,
    warm.canvas.height,
  );
  warm.restore();
  yield;
  grade(warm, L);
  yield;
  vignette(ctx, L);
  paintSideCuts(L, pen);
  yield;
  paintCutSlab(ctx, 0, L.front, L.W, L.capH);
  paperGrain(ctx, L);
}

/** Things close to the viewer: threads, a web, brambles creeping in. */
export const paintFront = (ctx, L) => {
  const pen = createPen(ctx, 29);
  const { s } = L;
  if (!L.wide) return;
  // Web in the top right corner
  const cx = L.right - 2;
  const cy = L.topAt(cx) + 14 * s;
  const spokes = [1.62, 1.95, 2.3, 2.68, 3.05].map((a) => [
    Math.cos(a),
    Math.sin(a),
    (120 + pen.r() * 60) * s,
  ]);
  for (const [c, sn, R] of spokes)
    pen.line(
      [
        [cx, cy],
        [cx + c * R, cy + sn * R],
      ],
      { w: 1.3, color: C.bone, alpha: 0.5, wob: 0.8, taper: 0.1 },
    );
  for (let k = 0.2; k < 1; k += 0.17)
    for (let i = 0; i < spokes.length - 1; i++) {
      const a = spokes[i];
      const b = spokes[i + 1];
      const p = [cx + a[0] * a[2] * k, cy + a[1] * a[2] * k];
      const q = [cx + b[0] * b[2] * k, cy + b[1] * b[2] * k];
      pen.line(
        [
          p,
          [
            (p[0] + q[0]) / 2 + (cx - (p[0] + q[0]) / 2) * 0.12,
            (p[1] + q[1]) / 2 + (cy - (p[1] + q[1]) / 2) * 0.12,
          ],
          q,
        ],
        { w: 1, color: C.bone, alpha: 0.42, wob: 0.4, taper: 0 },
      );
    }
  bramble(pen, -10, L.front + 6, 1, s);
  bramble(pen, L.W + 10, L.front + 6, -1, s * 1.1);
};

const bramble = (pen, x, y, dir, s) => {
  const vine = (pts, w) => {
    const l = sample(
      pts.map(([a, b]) => [x + a * dir * s, y + b * s]),
      false,
      6,
    );
    pen.line(l, {
      w: w * s,
      raw: true,
      taper: 0.75,
      wob: 1.6,
      color: "#080506",
    });
    for (let i = 8; i < l.length - 3; i += 5) {
      const dx = l[i + 1][0] - l[i][0];
      const dy = l[i + 1][1] - l[i][1];
      const a = Math.atan2(dy, dx) + (i % 2 ? 1.2 : -1.2);
      const h = (12 - (i / l.length) * 7) * s;
      pen.line([l[i], [l[i][0] + Math.cos(a) * h, l[i][1] + Math.sin(a) * h]], {
        w: 4.4 * s,
        color: "#080506",
        taper: 0.6,
        wob: 0,
      });
    }
    return l;
  };
  vine(
    [
      [0, 0],
      [38, -44],
      [28, -108],
      [70, -150],
      [58, -196],
      [88, -214],
      [94, -190],
      [80, -186],
    ],
    12,
  );
  vine(
    [
      [10, 4],
      [80, -28],
      [132, -22],
      [170, -58],
      [204, -50],
      [206, -30],
      [190, -32],
    ],
    10,
  );
  const l = vine(
    [
      [0, -10],
      [16, -70],
      [2, -150],
      [22, -210],
      [10, -262],
    ],
    9,
  );
  // One dead rose
  const [rx, ry] = l[l.length - 1];
  pen.shape(ellipse(rx, ry, 15 * s, 13 * s, 8), { fill: C.bloodDark, w: 2.4 });
  pen.line(
    [
      [rx - 9 * s, ry + 2],
      [rx - 1, ry - 8 * s],
      [rx + 8 * s, ry],
      [rx, ry + 7 * s],
      [rx - 4 * s, ry],
    ],
    { w: 1.8, color: C.bloodLight, alpha: 0.8 },
  );
};

/* --------------------------------------------------------------- outside */

/** What the window looks onto. Painted into layers that drift separately. */
export const paintSky = (ctx, w, h) => {
  const pen = createPen(ctx, 17);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#16222a");
  g.addColorStop(0.45, "#3b5a58");
  g.addColorStop(0.8, "#8d9a72");
  g.addColorStop(1, "#b9ac74");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x = pen.r() * w;
    const y = pen.r() * h * 0.5;
    pen.line(
      [
        [x - 4, y],
        [x + 4, y],
      ],
      { w: 1.4, color: C.moon, alpha: 0.7, taper: 0.5, wob: 0 },
    );
    pen.line(
      [
        [x, y - 4],
        [x, y + 4],
      ],
      { w: 1.4, color: C.moon, alpha: 0.7, taper: 0.5, wob: 0 },
    );
  }
  // Moon, far too big
  const mx = w * 0.56;
  const my = h * 0.36;
  const mr = w * 0.33;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 2.1);
  halo.addColorStop(0, "rgba(240,230,180,.6)");
  halo.addColorStop(1, "rgba(240,230,180,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  const m = pen.shape(ellipse(mx, my, mr, mr * 1.02, 16), {
    fill: C.moon,
    w: 2.2,
    edge: 0.2,
  });
  pen.inside(m, () => {
    for (const [a, b, rr] of [
      [-0.4, -0.3, 0.2],
      [0.3, -0.42, 0.13],
      [0.42, 0.2, 0.24],
      [-0.24, 0.36, 0.17],
      [-0.02, -0.02, 0.09],
      [-0.66, 0.1, 0.1],
    ]) {
      const c = ellipse(mx + a * mr, my + b * mr, rr * mr, rr * mr * 0.9, 9);
      trace(ctx, sample(c, true, 5));
      ctx.fillStyle = "rgba(160,140,84,.45)";
      ctx.fill();
      pen.line(c, {
        w: 1.3,
        closed: true,
        alpha: 0.45,
        wob: 1.2,
        color: "#4d4124",
      });
    }
    pen.hatch(m, {
      angle: 0.8,
      gap: 8,
      w: 1.1,
      alpha: 0.35,
      color: "#4d4124",
      len: 40,
      d: (x, y) => smoothstep((x - mx + (y - my)) / mr / 1.2),
    });
  });
};

export const paintHills = (ctx, w, h) => {
  const pen = createPen(ctx, 23);
  // Far ridge with a fence of dead trees
  pen.shape(
    [
      [-20, h + 10, 1],
      [-20, h * 0.74, 1],
      [w * 0.22, h * 0.66],
      [w * 0.46, h * 0.76],
      [w * 0.8, h * 0.62],
      [w + 20, h * 0.7, 1],
      [w + 20, h + 10, 1],
    ],
    { fill: "#3f5148", w: 2.4 },
  );
  for (const [x, y, k] of [
    [0.12, 0.69, 1],
    [0.3, 0.7, 0.7],
    [0.9, 0.64, 0.8],
  ])
    deadTree(pen, w * x, h * y, 62 * k, k);
  // The near hill hunches its back, with a house that should have fallen by now
  pen.shape(
    [
      [-20, h + 10, 1],
      [-20, h * 0.92, 1],
      [w * 0.2, h * 0.88],
      [w * 0.42, h * 0.72],
      [w * 0.62, h * 0.7],
      [w * 0.74, h * 0.82],
      [w + 20, h * 0.88, 1],
      [w + 20, h + 10, 1],
    ],
    { fill: "#1b2422", w: 2.8 },
  );
  const hx = w * 0.52;
  const hy = h * 0.715;
  pen.shape(
    [
      [hx - 20, hy + 6, 1],
      [hx + 18, hy + 4, 1],
      [hx + 28, hy - 46, 1],
      [hx - 12, hy - 50, 1],
    ],
    { fill: "#15181a", w: 2.4 },
  );
  pen.shape(
    [
      [hx - 24, hy - 46, 1],
      [hx + 14, hy - 92, 1],
      [hx + 40, hy - 42, 1],
    ],
    { fill: "#0f1112", w: 2.4 },
  );
  pen.shape(
    [
      [hx + 20, hy - 74, 1],
      [hx + 30, hy - 74, 1],
      [hx + 33, hy - 96, 1],
      [hx + 23, hy - 98, 1],
    ],
    { fill: "#0f1112", w: 2 },
  );
  pen.shape(
    [
      [hx - 2, hy - 20, 1],
      [hx + 10, hy - 21, 1],
      [hx + 12, hy - 37, 1],
      [hx, hy - 37, 1],
    ],
    { fill: "#e3b04a", w: 2 },
  );
  pen.line(
    [
      [hx + 5, hy - 20],
      [hx + 6, hy - 37],
    ],
    { w: 1.6, taper: 0 },
  );
  // Crooked fence
  for (let i = 0; i < 9; i++) {
    const x = w * 0.02 + i * w * 0.048;
    const y = h * (0.925 - Math.max(0, i - 3) * 0.021);
    pen.line(
      [
        [x, y + 8],
        [x + 3 * noise(i * 3), y - 20 - pen.r() * 8],
      ],
      { w: 3.4, taper: 0.1 },
    );
  }
  pen.line(
    [
      [0, h * 0.905],
      [w * 0.2, h * 0.9],
      [w * 0.42, h * 0.79],
    ],
    { w: 2, taper: 0 },
  );
};

const deadTree = (pen, x, y, h, k) => {
  pen.line(
    [
      [x, y + 6],
      [x + 4 * k, y - h * 0.5],
      [x - 5 * k, y - h],
    ],
    { w: 7 * k, taper: 0.6, wob: 1.4 },
  );
  pen.line(
    [
      [x + 3 * k, y - h * 0.45],
      [x + 20 * k, y - h * 0.72],
      [x + 18 * k, y - h * 0.98],
    ],
    { w: 3.4 * k, taper: 0.7 },
  );
  pen.line(
    [
      [x + 1 * k, y - h * 0.6],
      [x - 18 * k, y - h * 0.8],
      [x - 28 * k, y - h * 0.76],
    ],
    { w: 3 * k, taper: 0.7 },
  );
};

/** Branch scratching the glass. Origin at the right edge of the window. */
export const paintBranch = (ctx) => {
  const pen = createPen(ctx, 37);
  const twig = (pts, w) =>
    pen.line(pts, { w, taper: 0.8, wob: 2, color: "#0b0809" });
  twig(
    [
      [40, 60],
      [-20, 24],
      [-60, 40],
      [-104, 6],
      [-150, 14],
    ],
    15,
  );
  twig(
    [
      [-30, 26],
      [-54, -14],
      [-88, -30],
      [-100, -62],
    ],
    8,
  );
  twig(
    [
      [-66, 36],
      [-90, 66],
      [-128, 72],
      [-140, 98],
    ],
    7,
  );
  twig(
    [
      [-104, 8],
      [-124, -14],
      [-150, -20],
    ],
    5,
  );
  twig(
    [
      [-54, -14],
      [-46, -44],
      [-62, -70],
    ],
    5,
  );
  twig(
    [
      [-90, 66],
      [-86, 90],
    ],
    4,
  );
  for (const [x, y] of [
    [-100, -62],
    [-140, 98],
    [-150, 14],
  ]) {
    pen.shape(
      [
        [x, y, 1],
        [x - 6, y + 9],
        [x, y + 20, 1],
        [x + 6, y + 9],
      ],
      { fill: C.bloodDark, w: 1.6, again: 0 },
    );
  }
};
