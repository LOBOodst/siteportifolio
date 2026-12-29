import { clamp, lerp, noise, rng, TAU } from "../../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  sample,
  trace as tracePoly,
} from "../../../scene/night/ink";
import { NIGHT } from "../../../scene/night/room";
import { suit } from "../../../scene/shapes";
import { makeSprite } from "../../../scene/sprite";
import { coverBox, EYE, px, py } from "./range";

/*
  The grey test level, redrawn as a room of grey card under a huge moon.
  Everything here is painted once per size and then only copied.
*/

export const G = {
  wallL: "#4a444c",
  wallB: "#645d64",
  wallR: "#766e6e",
  floorA: "#837b74",
  floorB: "#6a6363",
  blue: "#3d6ea8",
  blueDark: "#284a76",
  blueLight: "#6b9acc",
  yellow: "#ecb23f",
  yellowDark: "#9a6a26",
  red: "#c2352f",
  bone: NIGHT.bone,
  chalk: "#d9d2c4",
  ink: INK,
};

const quad = (a, b, c, d) => [
  [...a, 1],
  [...b, 1],
  [...c, 1],
  [...d, 1],
];

/* ---------------------------------------------------------------- the sky */

const paintSky = (ctx, L, pen, u) => {
  const { w, cy, moon } = L;
  const g = ctx.createLinearGradient(0, -20, 0, cy);
  g.addColorStop(0, "#241a2c");
  g.addColorStop(0.38, "#41344a");
  g.addColorStop(0.72, "#6b5f5c");
  g.addColorStop(1, "#a2966a");
  ctx.fillStyle = g;
  ctx.fillRect(-30, -30, w + 60, cy + 60);
  const halo = ctx.createRadialGradient(
    moon.x,
    moon.y,
    moon.r * 0.7,
    moon.x,
    moon.y,
    moon.r * 3.4,
  );
  halo.addColorStop(0, "rgba(240,222,156,0.62)");
  halo.addColorStop(0.4, "rgba(206,188,128,0.26)");
  halo.addColorStop(1, "rgba(200,186,136,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(-30, -30, w + 60, cy + 60);

  // The moon, close enough to use as a target.
  const m = pen.shape(ellipse(moon.x, moon.y, moon.r, moon.r * 0.98, 14), {
    fill: "#eadfa9",
    w: 2.6 * u,
    edge: 0.16,
    blotch: 0.1,
  });
  pen.inside(m, () => {
    for (const [dx, dy, r] of [
      [-0.42, -0.3, 0.2],
      [0.3, -0.48, 0.13],
      [0.46, 0.22, 0.24],
      [-0.2, 0.5, 0.15],
      [-0.66, 0.24, 0.1],
    ]) {
      pen.shape(
        ellipse(
          moon.x + dx * moon.r,
          moon.y + dy * moon.r,
          r * moon.r,
          r * moon.r * 0.86,
          9,
        ),
        { fill: "#cdbd83", w: 1.4 * u, edge: 0.2, blotch: 0.1, again: 0 },
      );
    }
  });
  // Long scratchy clouds crossing the sky.
  const r = pen.r;
  for (const [x, y, len, n] of [
    [moon.x - moon.r * 1.5, moon.y + moon.r * 0.5, moon.r * 2.3, 6],
    [w * 0.06, cy * 0.24, w * 0.24, 6],
    [w * 0.8, cy * 0.44, w * 0.2, 5],
    [w * 0.28, cy * 0.5, w * 0.16, 4],
  ]) {
    for (let i = 0; i < n; i++) {
      const y0 = y + i * 5.5 * u;
      const a = x + (r() - 0.3) * len * 0.25;
      const b = a + len * (0.55 + r() * 0.5);
      pen.line(
        [
          [a, y0],
          [(a + b) / 2, y0 - 4 * u * r()],
          [b, y0 + 2 * u * r()],
        ],
        { w: (2.6 - i * 0.18) * u, alpha: 0.5, wob: 1.6 * u, taper: 0.4 },
      );
    }
  }

  // Hills and one crooked house, far behind the wall.
  const base = py(L, L.wall, L.back) + 30 * u;
  const top = base - 30 * u;
  const hills = [[-30, base + 90 * u, 1]];
  for (let x = -30; x <= w + 30; x += 46 * u)
    hills.push([
      x,
      top - 34 * u * noise(x * 0.0046 + 3.2) - 10 * u * noise(x * 0.02),
    ]);
  hills.push([w + 30, base + 90 * u, 1]);
  pen.shape(hills, { fill: "#3b3639", w: 2 * u, edge: 0.1 });
  const hx = L.narrow ? w * 0.2 : w * 0.285;
  const hy = top - 34 * u * noise(hx * 0.0046 + 3.2) + 4 * u;
  const H = 62 * u;
  pen.shape(
    [
      [hx - 0.22 * H, hy, 1],
      [hx - 0.27 * H, hy - 0.62 * H, 1],
      [hx - 0.4 * H, hy - 0.6 * H, 1],
      [hx + 0.02 * H, hy - 1.35 * H, 1],
      [hx + 0.34 * H, hy - 0.66 * H, 1],
      [hx + 0.22 * H, hy - 0.66 * H, 1],
      [hx + 0.26 * H, hy, 1],
    ],
    { fill: "#2b2529", w: 2 * u, edge: 0.1 },
  );
  ctx.fillStyle = "#e0ad4a";
  ctx.fillRect(hx - 0.06 * H, hy - 0.55 * H, 0.14 * H, 0.2 * H);
  pen.line(
    [
      [hx + 0.01 * H, hy - 0.56 * H],
      [hx + 0.01 * H, hy - 0.34 * H],
    ],
    { w: 1.6 * u, taper: 0 },
  );
  // A bare tree on the other side.
  const tx = w * (L.narrow ? 0.93 : 0.87);
  const ty = top - 34 * u * noise(tx * 0.0046 + 3.2) + 6 * u;
  const branch = (x, y, a, len, wd) => {
    const x1 = x + Math.cos(a) * len;
    const y1 = y + Math.sin(a) * len;
    pen.line(
      [
        [x, y],
        [
          (x + x1) / 2 + (r() - 0.5) * len * 0.3,
          (y + y1) / 2 + (r() - 0.5) * len * 0.2,
        ],
        [x1, y1],
      ],
      { w: wd, taper: 0.1, wob: 0.6 },
    );
    if (len < 13 * u) return;
    branch(x1, y1, a - 0.35 - r() * 0.5, len * 0.68, wd * 0.62);
    branch(x1, y1, a + 0.3 + r() * 0.5, len * 0.6, wd * 0.55);
  };
  branch(tx, ty, -1.75, 34 * u, 6 * u);
};

/* -------------------------------------------------------------- the room */

const paintWalls = (L, pen, u) => {
  const { side, back, wall } = L;
  const zn = (side * L.f) / (L.w / 2 + 40);
  const P = (x, y, z) => [px(L, x, z), py(L, y, z)];

  const panel = (pts, fill, lines, dark) => {
    const poly = pen.shape(pts, { fill, w: 0, edge: 0.18, blotch: 0.16 });
    pen.inside(poly, () => {
      if (dark)
        pen.hatch(poly, {
          angle: dark,
          gap: 9 * u,
          w: 1.1 * u,
          alpha: 0.32,
          len: 46 * u,
        });
      for (const [a, b, k] of lines)
        pen.line([a, b], {
          w: 1.5 * u * k,
          alpha: 0.72,
          wob: 0.8 * u,
          taper: 0.02,
        });
    });
    pen.line(pts, { w: 3 * u, closed: true, wob: 1 * u, step: 8 });
    return poly;
  };

  // Back wall
  const bl = [];
  for (let x = -side + 2; x < side; x += 2)
    bl.push([P(x, 0, back), P(x, wall, back), x % 4 ? 0.7 : 1]);
  for (let y = 1; y < wall; y++)
    bl.push([P(-side, y, back), P(side, y, back), 0.7]);
  panel(
    quad(
      P(-side, wall, back),
      P(side, wall, back),
      P(side, 0, back),
      P(-side, 0, back),
    ),
    G.wallB,
    bl,
    0,
  );
  // Side walls, the left one in shadow
  for (const s of [-1, 1]) {
    const lines = [];
    for (let z = back - 2; z > zn; z -= 2)
      lines.push([
        P(s * side, 0, z),
        P(s * side, wall, z),
        clamp(24 / z, 0.7, 1.4),
      ]);
    for (let y = 1; y < wall; y++)
      lines.push([P(s * side, y, zn), P(s * side, y, back), 0.9]);
    panel(
      quad(
        P(s * side, wall, back),
        P(s * side, wall, zn),
        P(s * side, 0, zn),
        P(s * side, 0, back),
      ),
      s < 0 ? G.wallL : G.wallR,
      lines,
      s < 0 ? 1.1 : 0,
    );
  }
  // The top edge of the card, catching the moon
  pen.line(
    [P(-side, wall, zn), P(-side, wall, back)].concat([
      [...P(side, wall, back), 1],
      P(side, wall, zn),
    ]),
    { w: 2.2 * u, color: "#a59c93", wob: 0.8, taper: 0 },
  );

  // One wall panel was cut out and sewn back in.
  const z0 = back;
  const sx = L.narrow ? -7 : -9.4;
  const seam = [P(sx, 4, z0), P(sx + 2.8, 4.1, z0), P(sx + 2.9, 2, z0)];
  pen.patch(
    [
      ...quad(
        P(sx, 4, z0),
        P(sx + 2.8, 4.1, z0),
        P(sx + 2.9, 2, z0),
        P(sx - 0.1, 2.1, z0),
      ),
    ],
    { fill: "#4f5d58", ink2: "#7d8a7c", print: "plaid", w: 1.4 * u },
  );
  pen.stitches([...seam, P(sx - 0.1, 2.1, z0)], {
    closed: true,
    gap: 8 * u,
    len: 8 * u,
    w: 1.3 * u,
    holes: false,
  });
};

const paintFloor = (ctx, L, pen, u) => {
  const { side, back, w, h } = L;
  const zNear = (EYE * L.f) / (h - L.cy + 30);
  const wide = Math.ceil((w / 2 + 40) / (L.f / back)) + 2;
  const clip = [
    [px(L, -side, back), L.cy + (EYE / back) * L.f, 1],
    [px(L, side, back), L.cy + (EYE / back) * L.f, 1],
    [px(L, side, zNear), h + 30, 1],
    [px(L, -side, zNear), h + 30, 1],
  ];
  pen.inside(sample(clip, true, 60), () => {
    ctx.fillStyle = G.floorB;
    ctx.fillRect(-30, L.cy, w + 60, h - L.cy + 40);
    const r = rng(5);
    for (let z = Math.floor(zNear / 2) * 2; z < back; z += 2) {
      const a = Math.max(z, zNear);
      const b = z + 2;
      for (let x = -wide - (wide % 2); x < wide; x += 2) {
        const odd = (x / 2 + z / 2) & 1;
        const q = [
          [px(L, x, a), py(L, 0, a)],
          [px(L, x + 2, a), py(L, 0, a)],
          [px(L, x + 2, b), py(L, 0, b)],
          [px(L, x, b), py(L, 0, b)],
        ];
        if (q[1][0] < -40 || q[0][0] > w + 40) {
          r();
          continue;
        }
        tracePoly(ctx, q);
        ctx.fillStyle = odd ? G.floorA : G.floorB;
        ctx.fill();
        const v = r() - 0.5;
        ctx.fillStyle =
          v > 0
            ? `rgba(255,240,205,${v * 0.12})`
            : `rgba(10,5,10,${-v * 0.26})`;
        ctx.fill();
      }
    }
    // Seams of the card
    for (let z = Math.ceil(zNear / 2) * 2; z < back; z += 2) {
      const y = py(L, 0, z);
      pen.line(
        [
          [-30, y],
          [w * 0.5, y + noise(z) * 1.4 * u],
          [w + 30, y],
        ],
        {
          w: clamp(13 / z, 0.55, 2.2) * u,
          alpha: 0.8,
          wob: clamp(9 / z, 0.3, 1.4) * u,
          taper: 0,
          step: 12,
        },
      );
    }
    for (let x = -wide - (wide % 2); x < wide; x += 2) {
      const a = [px(L, x, zNear), py(L, 0, zNear)];
      const b = [px(L, x, back), py(L, 0, back)];
      if ((a[0] < -60 && b[0] < -60) || (a[0] > w + 60 && b[0] > w + 60))
        continue;
      pen.line([b, a], {
        w: 2 * u,
        alpha: 0.75,
        wob: 1 * u,
        taper: 0.55,
        step: 14,
      });
    }
    // Moonlight on the card, shadow everywhere else.
    const mx = lerp(L.cx, L.moon.x, 0.8);
    const g = ctx.createRadialGradient(
      mx,
      L.cy + 80 * u,
      10,
      mx,
      L.cy + 120 * u,
      L.w * 0.62,
    );
    g.addColorStop(0, "rgba(246,228,170,0.30)");
    g.addColorStop(0.45, "rgba(120,104,90,0)");
    g.addColorStop(1, "rgba(14,8,14,0.55)");
    ctx.fillStyle = g;
    ctx.fillRect(-30, L.cy, w + 60, h - L.cy + 40);
    // Shadow where the walls meet the floor
    const s = ctx.createLinearGradient(
      0,
      py(L, 0, back),
      0,
      py(L, 0, back) + 26 * u,
    );
    s.addColorStop(0, "rgba(14,8,14,0.5)");
    s.addColorStop(1, "rgba(14,8,14,0)");
    ctx.fillStyle = s;
    ctx.fillRect(-30, py(L, 0, back), w + 60, 26 * u);
  });
};

const paintMarks = (ctx, L, pen, u) => {
  const P = (x, y, z) => [px(L, x, z), py(L, y, z)];
  // Chalk lines across the floor every ten metres, and a crooked sign on each.
  const signs = L.narrow
    ? [
        [10, -3.05, 1.5],
        [20, 5.6, 2.9],
        [30, -6.6, 4],
      ]
    : [
        [10, -5.9, 1.15],
        [20, -10.2, 2.1],
        [30, 12, 3],
      ];
  for (const [z, x, tall] of signs) {
    pen.line([P(-L.side, 0, z), P(L.side, 0, z)], {
      w: clamp(46 / z, 1.6, 4) * u,
      color: G.chalk,
      alpha: 0.5,
      wob: 1.4 * u,
      taper: 0.03,
    });
    const s = L.f / z;
    const [bx, by] = P(x, 0, z);
    const H = tall * s;
    const pw = (L.narrow ? 17 : 23) * 1.25;
    const lean = z === 20 ? 0.07 : -0.06;
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = "rgba(10,6,10,0.4)";
    ctx.beginPath();
    ctx.ellipse(6, 1, pw * 0.7, 4 * u, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(lean);
    pen.shape(quad([-3 * u, -H], [3.4 * u, -H], [2.6 * u, 1], [-2.6 * u, 1]), {
      fill: NIGHT.woodLight,
      w: 1.7 * u,
      again: 0,
    });
    pen.shape(
      [
        [-pw, -H - pw * 0.42, 1],
        [pw * 0.9, -H - pw * 0.56, 1],
        [pw * 1.06, -H + pw * 0.34, 1],
        [-pw * 0.94, -H + pw * 0.48, 1],
      ],
      { fill: "#cfc3a4", w: 2 * u, edge: 0.3 },
    );
    ctx.fillStyle = "#1c1417";
    ctx.font = `400 ${L.narrow ? 17 : 22}px Amarante, Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.rotate(-0.05);
    ctx.fillText(`${z} m`, 1, -H - pw * 0.02);
    ctx.restore();
  }

  // Toy rails for the moving block.
  const k = L.narrow ? 0.62 : 1;
  const x0 = -8.6 * k;
  const x1 = 1.9 * k;
  for (let x = x0; x <= x1; x += 0.7)
    pen.line([P(x, 0, 23.1), P(x, 0, 24.9)], {
      w: 3.2 * u,
      color: "#3a2530",
      taper: 0,
      wob: 0.5,
    });
  for (const z of [23.4, 24.6])
    pen.line([P(x0 - 0.3, 0.05, z), P(x1 + 0.3, 0.05, z)], {
      w: 2.6 * u,
      color: "#1a1316",
      taper: 0,
      wob: 0.4,
    });

  // Someone worked it out on the wall in chalk: aim high, let it fall.
  const wall = L.narrow
    ? { z0: 31, z1: 22.5, y: 1.1, k: 0.8 }
    : { z0: 33, z1: 21.5, y: 0.9, k: 1 };
  const W = (t, y) =>
    P(-L.side, wall.y + y * wall.k, lerp(wall.z1, wall.z0, t));
  const ch = { color: G.chalk, alpha: 0.62, wob: 1 * u };
  const arc = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    arc.push(W(0.08 + t * 0.78, 0.35 + 10.4 * t * (1 - t) * 0.92));
  }
  for (let i = 0; i < 12; i += 1)
    pen.line(
      [
        arc[i],
        [
          lerp(arc[i][0], arc[i + 1][0], 0.6),
          lerp(arc[i][1], arc[i + 1][1], 0.6),
        ],
      ],
      {
        ...ch,
        w: 2.2 * u,
        taper: 0,
      },
    );
  pen.line([W(0.08, 0.35), W(0.5, 3.4)], { ...ch, w: 1.2 * u, alpha: 0.4 });
  pen.line(
    [W(0.84, 0.75), W(0.96, 0.75), W(0.96, 0), W(0.84, 0)].map((p) => [
      ...p,
      1,
    ]),
    {
      ...ch,
      w: 2 * u,
      closed: true,
    },
  );
  pen.line([W(0, 0), W(0.1, 0.5)], { ...ch, w: 4 * u });
};

export const paintRoom = (ctx, L) => {
  const pen = createPen(ctx, 41);
  const u = L.h / 612;
  paintSky(ctx, L, pen, u);
  paintFloor(ctx, L, pen, u);
  paintWalls(L, pen, u);
  paintMarks(ctx, L, pen, u);
  const v = ctx.createRadialGradient(
    L.cx,
    L.cy,
    L.w * 0.3,
    L.cx,
    L.cy,
    L.w * 0.68,
  );
  v.addColorStop(0, "rgba(12,6,12,0)");
  v.addColorStop(1, "rgba(12,6,12,0.62)");
  ctx.fillStyle = v;
  ctx.fillRect(-30, -30, L.w + 60, L.h + 60);
  grain(ctx, -30, -30, L.w + 60, L.h + 60, 0.42);
};

/* ------------------------------------------------------------- the pieces */

/** The low wall that hides the last target, front face and top. */
const paintCover = (ctx, L, s) => {
  const pen = createPen(ctx, 77);
  const b = coverBox(L);
  const s1 = L.f / b.z1;
  const w = (b.x1 - b.x0) * s;
  const h = b.y1 * s;
  const u = s / 27;
  // Drawn with its base centre on the origin; the back edge follows the camera
  const mid = ((b.x0 + b.x1) / 2) * s;
  const X = (x, z) => x * z - mid;
  const Y = (y, z) => -((y - EYE) * z) - EYE * s;
  const top = quad(
    [X(b.x0, s1), Y(b.y1, s1)],
    [X(b.x1, s1), Y(b.y1, s1)],
    [X(b.x1, s), Y(b.y1, s)],
    [X(b.x0, s), Y(b.y1, s)],
  );
  pen.shape(top, { fill: "#a0978d", w: 1.6 * u, again: 0 });
  const f = pen.shape(
    quad([-w / 2, -h], [w / 2, -h], [w / 2, 0], [-w / 2, 0]),
    { fill: "#8a8179", w: 2.2 * u, edge: 0.34 },
  );
  pen.inside(f, () => {
    for (let i = 1; i < 5; i++)
      pen.line(
        [
          [-w / 2 + (w * i) / 5, -h],
          [-w / 2 + (w * i) / 5, 0],
        ],
        { w: 1.2 * u, alpha: 0.7, taper: 0, wob: 0.6 },
      );
    pen.line(
      [
        [-w / 2, -h * 0.52],
        [w / 2, -h * 0.5],
      ],
      { w: 1.2 * u, alpha: 0.7, taper: 0, wob: 0.6 },
    );
    pen.hatch(f, {
      angle: 1,
      gap: 7 * u,
      w: 0.9 * u,
      alpha: 0.4,
      len: 24 * u,
      d: (x, y) => clamp(0.2 + (y + h) / h) * (x > 0 ? 0.9 : 0.4),
    });
  });
  pen.stitches(
    [
      [-w * 0.3, -h],
      [-w * 0.27, -h * 0.72],
      [-w * 0.31, -h * 0.5],
    ],
    { gap: 6 * u, len: 8 * u, w: 1.3 * u, holes: false },
  );
};

/**
 * A wind-up toy rifle with a flared mouth. Local space: the mouth sits on the
 * origin and the barrel runs along +x towards the player, getting bigger.
 */
const paintGun = (ctx) => {
  const pen = createPen(ctx, 23);
  const iron = "#46414d";
  const brass = "#c1923a";
  const hw = (x) => lerp(15, 60, clamp(x / 360) ** 1.05);
  // wooden stock under the barrel
  const wood = pen.shape(
    [
      [58, 8, 1],
      [70, hw(70) + 12],
      [170, hw(170) + 22],
      [300, hw(300) + 34],
      [470, 142],
      [500, 60, 1],
      [380, 10, 1],
    ],
    { fill: "#6b3f3c", w: 3.4, edge: 0.4 },
  );
  pen.inside(wood, () => {
    for (let i = 0; i < 9; i++)
      pen.line(
        [
          [70 + i * 6, 14 + i * 7],
          [230, 30 + i * 11 + pen.r() * 6],
          [480, 60 + i * 13],
        ],
        { w: 1.3, alpha: 0.55, wob: 2 },
      );
    pen.hatch(wood, {
      angle: 0.5,
      gap: 8,
      w: 1.3,
      alpha: 0.5,
      len: 40,
      d: (x, y) => clamp((y - hw(x)) / 40),
    });
  });
  // barrel
  const barrel = pen.shape(
    [
      [6, -14, 1],
      [30, -hw(30) + 2],
      [200, -hw(200)],
      [500, -hw(500) - 6, 1],
      [500, 56, 1],
      [200, hw(200) - 4],
      [30, hw(30) - 2],
      [6, 14, 1],
    ],
    { fill: iron, w: 3.4, edge: 0.34 },
  );
  pen.inside(barrel, () => {
    // long highlight, then the shaded belly
    ctx.globalAlpha = 0.55;
    pen.shape(
      [
        [20, -8, 1],
        [220, -26],
        [500, -40, 1],
        [500, -26, 1],
        [220, -15],
        [20, -4, 1],
      ],
      { fill: "#a8a2a8", w: 0, edge: 0, blotch: 0 },
    );
    ctx.globalAlpha = 1;
    pen.hatch(barrel, {
      angle: 0.12,
      gap: 5,
      w: 1.5,
      alpha: 0.65,
      len: 60,
      d: (_x, y) => clamp((y - 2) / 26),
    });
  });
  // flared mouth
  pen.shape(
    [
      [-2, -27],
      [10, -24],
      [26, -15, 1],
      [30, 0],
      [26, 15, 1],
      [10, 24],
      [-2, 27],
      [-9, 0],
    ],
    { fill: brass, w: 3.2, edge: 0.4 },
  );
  pen.line(
    [
      [2, -20],
      [-3, 0],
      [2, 20],
    ],
    { w: 2, alpha: 0.7 },
  );
  // brass bands
  for (const x of [104, 236]) {
    const a = hw(x);
    pen.shape(
      [
        [x - 7, -a - 4, 1],
        [x + 9, -a - 5, 1],
        [x + 13, 0],
        [x + 11, a + 14, 1],
        [x - 5, a + 12, 1],
        [x - 2, 0],
      ],
      { fill: brass, w: 2.6, edge: 0.4 },
    );
  }
  // red thread wound around it, with one loose end
  for (let i = 0; i < 9; i++) {
    const x = 142 + i * 7;
    pen.line(
      [
        [x, -hw(x) - 3],
        [x + 5, 0],
        [x + 3, hw(x) + 16],
      ],
      { w: 4.6, color: i % 3 === 1 ? "#8a2322" : G.red, wob: 1, taper: 0.05 },
    );
  }
  pen.line(
    [
      [204, hw(200) + 12],
      [214, hw(200) + 44],
      [196, hw(200) + 58],
      [208, hw(200) + 84],
    ],
    { w: 2.6, color: G.red, taper: 0.05 },
  );
  // a brass spade for a front sight
  ctx.save();
  ctx.translate(40, -hw(40) - 9);
  ctx.rotate(-0.72);
  suit(ctx, 1, 0, 0, 14, INK);
  suit(ctx, 1, 0, 0, 10.5, brass);
  ctx.restore();
  // the socket the key turns in
  pen.shape(ellipse(304, 6, 17, 17, 9), { fill: brass, w: 2.6, edge: 0.4 });
};

const paintKey = (ctx) => {
  const pen = createPen(ctx, 9);
  const o = { fill: "#d6a748", w: 2.6, edge: 0.36 };
  pen.shape(
    [
      [-5, -4, 1],
      [5, -4, 1],
      [5, -24, 1],
      [-5, -24, 1],
    ],
    o,
  );
  for (const s of [-1, 1]) {
    pen.shape(ellipse(s * 15, -36, 14, 12, 9, s * 0.4), o);
    pen.shape(ellipse(s * 16, -37, 6, 5, 7, s * 0.4), {
      fill: "#2a1c22",
      w: 1.8,
      edge: 0,
      again: 0,
    });
  }
  pen.shape(ellipse(0, 0, 8, 8, 8), o);
};

/** The plank you shoot from. The spare balls lie in its groove. */
const paintBench = (ctx, w, h) => {
  const pen = createPen(ctx, 31);
  const poly = pen.shape(
    [
      [-40, 5, 1],
      [w * 0.3, 1],
      [w * 0.7, 6],
      [w + 40, 2, 1],
      [w + 40, h + 30, 1],
      [-40, h + 30, 1],
    ],
    { fill: "#43293a", w: 3.4, edge: 0.2 },
  );
  pen.inside(poly, () => {
    for (let i = 0; i < 6; i++) {
      const y = 9 + i * (h / 6);
      pen.line(
        [
          [-30, y],
          [w * 0.35, y + 5 * pen.r()],
          [w * 0.7, y - 4 * pen.r()],
          [w + 30, y + 3],
        ],
        { w: 1.4, alpha: 0.6, wob: 2.4 },
      );
    }
    pen.line(
      [
        [-30, 5],
        [w * 0.3, 4],
        [w + 30, 6],
      ],
      { w: 2.2, color: "#8b6076", alpha: 0.7, wob: 1.4 },
    );
  });
};

/* ------------------------------------------------------------ everything */

const PAD = 18; // room for the camera shake

export const createArt = (L) => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const { w, h } = L;
  const room = makeSprite(w + PAD * 2, h + PAD * 2, PAD, PAD, dpr, (ctx) =>
    paintRoom(ctx, L),
  );
  // The far end of the room again, larger, for the lens and the slow moment.
  const top = L.cy - h * 0.3;
  const bh = h * 0.5;
  const res = Math.min(dpr * 2.3, 4096 / w);
  const far = makeSprite(w, bh, 0, -top, res, (ctx) => paintRoom(ctx, L));
  far.top = top;

  const s = L.f / 26;
  const b = coverBox(L);
  const cw = (b.x1 - b.x0) * s + 40;
  const ch = b.y1 * s + 40;
  const cover = makeSprite(cw, ch, cw / 2, ch - 10, dpr * 2.2, (ctx) =>
    paintCover(ctx, L, s),
  );
  const gk = L.narrow ? 0.52 : 1;
  const gun = makeSprite(620, 330, 40, 110, dpr * gk, paintGun);
  const key = makeSprite(80, 80, 40, 60, dpr * gk, paintKey);
  const benchH = L.narrow ? 34 : 46;
  const bench = makeSprite(w + 40, benchH + 30, 20, 10, dpr, (ctx) =>
    paintBench(ctx, w, benchH),
  );
  return { room, far, cover, gun, key, bench, benchH, gk, dpr, u: h / 612 };
};
