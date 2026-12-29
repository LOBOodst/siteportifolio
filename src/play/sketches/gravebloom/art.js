import { clamp, lerp, noise, TAU } from "../../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  sample,
  trace,
} from "../../../scene/night/ink";
import { NIGHT as C } from "../../../scene/night/room";
import { suit } from "../../../scene/shapes";
import { makeSprite } from "../../../scene/sprite";
import { LANE, LANES, laneAngle, RINGS, TREE_R } from "./garden";

/*
  The drawings of the garden. Figures are drawn in "garden units" (the garden is
  430 of them across, from the tree to the edge) and scaled by L.u.
*/

export const K = {
  sky: "#38324f",
  skyLow: "#6b5d83",
  skyDawn: "#c98d72",
  skyDawnLow: "#f0d3a0",
  far: "#2d2640",
  hill: "#241e31",
  grass: "#34453e",
  grassLight: "#435a4c",
  soil: "#463348",
  soilLight: "#543d53",
  hole: "#171015",
  stone: "#6f6a86",
  stoneDark: "#4c4860",
  lilac: "#a98bb4",
  lilacDark: "#765c86",
  petal: "#f3ecf7",
  periwinkle: "#8f7fc4",
  glow: "223,208,255",
};
// One flower colour per ring, so a turning ring is easy to follow.
const BELLS = [
  { bell: "#c9b9e6", throat: "#5b4a8c", stripe: "#8f7fc4" },
  { bell: "#c47684", throat: "#5a1a20", stripe: "#8d3c4a" },
  { bell: "#d9ad54", throat: "#6b3a1c", stripe: "#a87530" },
];

const HILL_TREES = [0.055, 0.945];

/* ------------------------------------------------------------------- sky */

const paintSky = (ctx, L, dawn) => {
  const g = ctx.createLinearGradient(0, 0, 0, L.h * 0.55);
  g.addColorStop(0, dawn ? K.skyDawn : K.sky);
  g.addColorStop(1, dawn ? K.skyDawnLow : K.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L.w, L.h);
  const pen = createPen(ctx, dawn ? 31 : 30);
  // Clouds as long combed strokes
  for (let i = 0; i < 22; i++) {
    const y = pen.r() * L.h * 0.42;
    const x = pen.r() * L.w;
    const w = (0.12 + pen.r() * 0.3) * L.w;
    pen.line(
      [
        [x - w / 2, y + 4],
        [x - w * 0.1, y - 5 * pen.r()],
        [x + w * 0.2, y + 3],
        [x + w / 2, y - 2],
      ],
      {
        w: 3 + pen.r() * 9,
        color: dawn ? "#fbe7c0" : i % 3 ? "#241f38" : "#7f7198",
        alpha: dawn ? 0.35 : 0.3,
        wob: 2,
        taper: 0.5,
      },
    );
  }
  if (!dawn) {
    for (let i = 0; i < 26; i++) {
      const x = pen.r() * L.w;
      const y = pen.r() * L.h * 0.26;
      const s = 1.5 + pen.r() * 2;
      ctx.fillStyle = C.moon;
      ctx.globalAlpha = 0.35 + pen.r() * 0.4;
      ctx.beginPath();
      ctx.moveTo(x, y - s * 1.6);
      ctx.lineTo(x + s * 0.4, y);
      ctx.lineTo(x, y + s * 1.6);
      ctx.lineTo(x - s * 0.4, y);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  grain(ctx, 0, 0, L.w, L.h, 0.2);
};

/** Laid over everything at dawn, brightest on the horizon. */
const paintDaylight = (ctx, L) => {
  const g = ctx.createRadialGradient(
    L.w * 0.5,
    L.h * 0.12,
    0,
    L.w * 0.5,
    L.h * 0.12,
    L.w * 0.75,
  );
  g.addColorStop(0, "#fff0b8");
  g.addColorStop(0.45, "#f2ae6a");
  g.addColorStop(1, "#8f5a62");
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, L.w + 40, L.h + 40);
};

const paintMoon = (ctx) => {
  const pen = createPen(ctx, 44);
  const g = ctx.createRadialGradient(0, 0, 90, 0, 0, 170);
  g.addColorStop(0, "rgba(240,230,180,.4)");
  g.addColorStop(1, "rgba(240,230,180,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-170, -170, 340, 340);
  const disc = pen.shape(ellipse(0, 0, 112, 110, 22), {
    fill: C.moon,
    w: 2.4,
    edge: 0.18,
    blotch: 0.12,
  });
  pen.inside(disc, () => {
    for (const [x, y, r] of [
      [-42, -48, 21],
      [38, -30, 29],
      [-10, -6, 11],
      [-62, 12, 15],
      [66, 24, 13],
      [10, 48, 24],
      [-34, 66, 14],
    ])
      pen.shape(ellipse(x, y, r, r * 0.92, 10, r), {
        fill: "#d8c98c",
        w: 1.4,
        edge: 0.2,
        again: 0,
      });
    pen.hatch(sample(ellipse(0, 0, 112, 110, 18), true), {
      angle: 0.7,
      gap: 9,
      w: 1.1,
      color: "#8a7848",
      alpha: 0.5,
      len: 26,
      d: (x, y) => clamp((x + y - 30) / 90),
    });
  });
  grain(ctx, -115, -115, 230, 230, 0.25);
};

/* ------------------------------------------------------------------ land */

const deadTree = (pen, x, y, k, dir) => {
  const p = (px, py) => [x + px * k * dir, y + py * k];
  pen.shape(
    [p(-11, 6), p(-5, -34), p(2, -74), p(8, -78), p(6, -34), p(13, 6)],
    { fill: "#1b1524", w: 2.4, blotch: 0 },
  );
  for (const [w, ...pts] of [
    [
      8,
      p(3, -70),
      p(-2, -98),
      p(12, -122),
      p(30, -126),
      p(34, -112),
      p(24, -108),
    ],
    [6, p(2, -62), p(-20, -88), p(-42, -92), p(-48, -106)],
    [5, p(4, -48), p(26, -66), p(46, -64), p(56, -78)],
    [3.4, p(-20, -88), p(-22, -106), p(-34, -116)],
    [3.4, p(26, -66), p(30, -84), p(42, -94)],
  ])
    pen.line(pts, { w: w * k, taper: 0.55, wob: 1, color: "#15101c" });
};

const fence = (pen, L, x0, x1, base) => {
  const n = Math.max(3, Math.round((x1 - x0) / (17 * L.u)));
  const h = 40 * L.u;
  for (const f of [0.3, 0.78]) {
    const line = [];
    for (let i = 0; i <= n; i += 2) {
      const x = lerp(x0, x1, i / n);
      line.push([x, base(x) - h * f]);
    }
    pen.line(line, { w: 3 * L.u, taper: 0, wob: 1.2 });
  }
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n);
    const y = base(x);
    const lean = 5 * noise(i * 1.7) * L.u;
    pen.line(
      [
        [x, y + 4],
        [x + lean, y - h * (0.92 + 0.16 * noise(i))],
      ],
      { w: 3.4 * L.u, taper: 0.06, wob: 0.6 },
    );
    pen.dot(x + lean, y - h * (0.96 + 0.16 * noise(i)), 3.2 * L.u);
  }
};

/** Everything around the rings that never moves. */
const paintLand = (ctx, L) => {
  const pen = createPen(ctx, 61);
  const { w, h, cx, cy, R, tilt, u } = L;
  const ry = R * tilt;
  const crest = cy - ry * 0.62;
  // Far hills
  const far = [[-20, h + 20, 1]];
  for (let i = 0; i <= 10; i++) {
    const x = lerp(-20, w + 20, i / 10);
    far.push([x, crest - 34 * u + 26 * u * noise(i * 0.9 + 4)]);
  }
  far.push([w + 20, h + 20, 1]);
  pen.shape(far, { fill: K.far, w: 2.2, edge: 0, blotch: 0.12 });
  // A crooked chapel on the far hill
  const px = w * (L.narrow ? 0.14 : 0.2);
  const py = crest - 26 * u;
  const p = (x, y, c) => [px + x * u, py + y * u, c];
  pen.shape(
    [
      p(-24, 10, 1),
      p(-22, -26, 1),
      p(-2, -46, 1),
      p(4, -84, 1),
      p(13, -48, 1),
      p(22, -30, 1),
      p(26, 10, 1),
    ],
    { fill: "#211a30", w: 2.2, blotch: 0.1 },
  );
  pen.shape([p(1, -28, 1), p(8, -30, 1), p(9, -14, 1), p(2, -13, 1)], {
    fill: C.mustard,
    w: 1.6,
    again: 0,
    edge: 0.1,
  });
  // Near ground
  const near = [[-20, h + 20, 1]];
  const ground = (x) =>
    crest +
    16 * u +
    30 * u * ((x - cx) / (w / 2)) ** 2 +
    7 * u * noise(x * 0.02);
  for (let i = 0; i <= 14; i++) {
    const x = lerp(-20, w + 20, i / 14);
    near.push([x, ground(x)]);
  }
  near.push([w + 20, h + 20, 1]);
  const poly = pen.shape(near, { fill: K.hill, w: 2.6, edge: 0, blotch: 0.2 });
  pen.hatch(poly, {
    angle: 0.15,
    gap: 13,
    w: 1.2,
    alpha: 0.4,
    len: 40,
    d: () => 0.5,
  });
  fence(pen, L, -10, w + 10, ground);
  for (const [i, f] of HILL_TREES.entries())
    deadTree(pen, w * f, ground(w * f) + 14 * u, u * 1.15, i ? -1 : 1);

  // The mound: a round cake of earth with roots hanging from it
  const depth = 34 * u;
  const rim = (r, dy = 0, n = 40) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const rr = r * (1 + 0.012 * noise(i * 0.8 + r));
      pts.push([cx + Math.cos(a) * rr * R, cy + Math.sin(a) * rr * ry + dy]);
    }
    return pts;
  };
  // Only towards us: the far side stands against the sky
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, cy + ry * 0.1, w, h);
  ctx.clip();
  ctx.fillStyle = "rgba(8,5,9,.4)";
  trace(ctx, sample(rim(1.03, depth + 8 * u), true, 14));
  ctx.fill();
  ctx.restore();
  pen.shape(rim(1.005, depth), { fill: "#2b1d2b", w: 3, wob: 2 });
  const skirt = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI;
    skirt.push([cx + Math.cos(a) * R * 1.005, cy + Math.sin(a) * ry * 1.005]);
  }
  for (let i = 20; i >= 0; i--) {
    const a = (i / 20) * Math.PI;
    skirt.push([
      cx + Math.cos(a) * R * 1.0,
      cy + Math.sin(a) * ry * 1.0 + depth,
    ]);
  }
  pen.hatch(sample(skirt, true), { angle: 1.5, gap: 8, w: 1.6, len: 26 });
  pen.stitches(
    skirt.slice(1, 20).map(([x, y]) => [x, y + depth * 0.5]),
    {
      gap: 30 * u,
      len: 16 * u,
      w: 2 * u + 0.6,
      color: C.boneDim,
    },
  );
  const top = pen.shape(rim(1.01), { fill: K.grass, w: 3, wob: 2 });
  pen.inside(top, () => {
    // Paths of bare earth, one per lane
    for (let i = 0; i < LANES; i++) {
      const a = laneAngle(i);
      const at = (r, da) => [
        cx + Math.cos(a + da) * r * R,
        cy + Math.sin(a + da) * r * ry,
      ];
      pen.shape(
        [
          at(0.8, -0.13),
          at(0.9, -0.1),
          at(1.02, -0.13),
          at(1.02, 0.13),
          at(0.9, 0.09),
          at(0.8, 0.13),
        ],
        { fill: K.soil, w: 1.4, again: 0, edge: 0.4 },
      );
    }
    pen.hatch(top, {
      angle: 1.2,
      gap: 9,
      w: 1.3,
      color: "#141c1a",
      alpha: 0.6,
      len: 12,
      d: () => 0.6,
    });
  });
  // Grass on the lip
  for (let i = 0; i < 90; i++) {
    const a = pen.r() * TAU;
    const x = cx + Math.cos(a) * R * 1.0;
    const y = cy + Math.sin(a) * ry * 1.0;
    const s = (5 + pen.r() * 9) * u;
    pen.line(
      [
        [x, y + 3],
        [x + (pen.r() - 0.5) * s, y - s * (Math.sin(a) > 0 ? 0.6 : 1.1)],
      ],
      {
        w: 2 * u + 0.6,
        color: pen.r() < 0.5 ? K.grassLight : "#1b2523",
        taper: 0.5,
        wob: 0.5,
      },
    );
  }
  grain(ctx, 0, 0, w, h, 0.4);
};

/* ----------------------------------------------------------------- rings */

/** One ring seen from above; it is flattened and turned when drawn. */
const paintRing = (ctx, k, R) => {
  const pen = createPen(ctx, 200 + k * 17);
  const [r0, r1] = RINGS[k];
  const A = r0 * R + 1;
  const B = r1 * R;
  const wedge = (s, inA, outB, pad) => {
    const pts = [];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const a = lerp(s * LANE + pad, (s + 1) * LANE - pad, i / n);
      pts.push([Math.cos(a) * outB, Math.sin(a) * outB, i % n ? 0 : 1]);
    }
    for (let i = n; i >= 0; i--) {
      const a = lerp(s * LANE + pad, (s + 1) * LANE - pad, i / n);
      pts.push([Math.cos(a) * inA, Math.sin(a) * inA, i % n ? 0 : 1]);
    }
    return pts;
  };
  for (let s = 0; s < LANES; s++) {
    const dark = (s + k) % 2;
    const poly = pen.shape(wedge(s, A, B, 0), {
      fill: dark ? K.soilLight : K.grassLight,
      w: 1.6,
      again: 0,
      edge: 0.5,
      blotch: 0.2,
    });
    pen.hatch(poly, {
      angle: s * LANE + (dark ? 0.4 : 1.8),
      gap: 7,
      w: 1.3,
      alpha: 0.55,
      len: 15,
      color: dark ? "#1f1420" : "#18231f",
      d: () => 0.55,
    });
    const mid = laneAngle(s);
    const m = (A + B) / 2;
    const wide = B - A;
    // Some slots were mended with cloth
    if ((s * 3 + k * 5) % 7 === 1) {
      const a = mid + LANE * 0.27;
      const c = [
        Math.cos(a) * (m + wide * 0.18),
        Math.sin(a) * (m + wide * 0.18),
      ];
      const q = wide * 0.19;
      ctx.save();
      ctx.translate(c[0], c[1]);
      ctx.rotate(a + 0.3);
      const cloth = [
        [-q, -q, 1],
        [q, -q * 0.9, 1],
        [q * 0.9, q, 1],
        [-q * 0.95, q * 0.9, 1],
      ];
      pen.patch(cloth, {
        fill: k === 1 ? "#2f5148" : C.blood,
        print: s % 2 ? "dots" : "plaid",
        ink2: C.boneDim,
        w: 1.8,
      });
      pen.stitches([...cloth, cloth[0]], {
        gap: q * 0.6,
        len: 7,
        w: 1.5,
        color: C.bone,
      });
      ctx.restore();
    }
    // The hole waiting for a seed
    const hx = Math.cos(mid) * m;
    const hy = Math.sin(mid) * m;
    pen.shape(ellipse(hx, hy, 21, 21, 9, s), {
      fill: dark ? "#6d5268" : "#5b5447",
      w: 1.8,
      again: 0,
    });
    pen.shape(ellipse(hx + 1, hy, 13, 13, 8, s * 2), {
      fill: K.hole,
      w: 1.6,
      edge: 0,
      blotch: 0,
    });
    for (let i = 0; i < 5; i++) {
      const a = lerp(s * LANE, (s + 1) * LANE, 0.1 + pen.r() * 0.8);
      const rr = lerp(A, B, 0.12 + pen.r() * 0.76);
      if (Math.hypot(Math.cos(a) * rr - hx, Math.sin(a) * rr - hy) < 26)
        continue;
      pen.dot(
        Math.cos(a) * rr,
        Math.sin(a) * rr,
        1.6 + pen.r() * 1.8,
        i % 2 ? INK : "#8a7f86",
      );
    }
  }
  // Sewn together along the lane lines
  for (let s = 0; s < LANES; s++) {
    const a = s * LANE;
    pen.stitches(
      [
        [Math.cos(a) * (A + 5), Math.sin(a) * (A + 5)],
        [Math.cos(a) * (B - 5), Math.sin(a) * (B - 5)],
      ],
      { gap: 13, len: 13, w: 2, color: "#d8cba6" },
    );
  }
  for (const r of [A, B - 2])
    pen.line(ellipse(0, 0, r, r, 34), {
      w: r === A ? 3 : 4.5,
      closed: true,
      wob: 1.1,
    });
  pen.line(ellipse(0, 0, B - 7, B - 7, 34), {
    w: 1.3,
    closed: true,
    color: "#cbbf9d",
    alpha: 0.4,
    wob: 1.2,
  });
  grain(ctx, -B, -B, B * 2, B * 2, 0.45);
};

/** The little hill in the middle, where the tree and the daisies stand. */
const paintMound = (ctx, tilt) => {
  const pen = createPen(ctx, 260);
  const r = TREE_R * 430;
  const top = pen.shape(ellipse(0, 0, r, r * tilt, 20), {
    fill: K.grassLight,
    w: 3,
    edge: 0.4,
  });
  pen.hatch(top, {
    angle: 0.3,
    gap: 6,
    w: 1.3,
    color: "#1b2723",
    len: 13,
    d: () => 0.6,
  });
};

/** Light that stays still while the rings turn under it. */
const paintLight = (ctx) => {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(${K.glow},.34)`);
  g.addColorStop(0.28, `rgba(${K.glow},.13)`);
  g.addColorStop(0.55, "rgba(12,6,16,.06)");
  g.addColorStop(1, "rgba(10,5,14,.26)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
};

/* ---------------------------------------------------------------- stones */

const STONES = [
  // Standing, for the far side
  [
    [-17, 4, 1],
    [-19, -34],
    [-12, -52],
    [2, -57],
    [15, -51],
    [19, -33],
    [18, 4, 1],
  ],
  [
    [-7, 4, 1],
    [-6, -24, 1],
    [-19, -24, 1],
    [-20, -37, 1],
    [-6, -38, 1],
    [-5, -58, 1],
    [8, -57, 1],
    [8, -37, 1],
    [21, -36, 1],
    [20, -23, 1],
    [8, -23, 1],
    [9, 4, 1],
  ],
  [
    [-16, 4, 1],
    [-15, -38, 1],
    [1, -62, 1],
    [16, -40, 1],
    [18, 4, 1],
  ],
  [
    [-20, 4, 1],
    [-18, -40, 1],
    [-6, -44],
    [2, -38],
    [12, -46],
    [18, -40, 1],
    [21, 4, 1],
  ],
];
// Broken low, for the near side: they must not hide who climbs out
const STUBS = [
  [
    [-19, 5, 1],
    [-18, -14, 1],
    [-8, -8, 1],
    [-1, -19, 1],
    [9, -10, 1],
    [18, -13, 1],
    [20, 5, 1],
  ],
  [
    [-22, 6, 1],
    [-18, -11],
    [2, -17],
    [19, -12],
    [23, 6, 1],
  ],
];

const paintStone = (ctx, i, near) => {
  const pen = createPen(ctx, 300 + i);
  const pts = near ? STUBS[i % 2] : STONES[i % 4];
  pen.shape(
    [
      [-29, 7],
      [-17, -2],
      [4, -4],
      [22, -1],
      [31, 7],
      [2, 12],
    ],
    { fill: K.soil, w: 2.4 },
  );
  const poly = pen.shape(pts, { fill: i % 3 ? K.stone : "#7d7488", w: 3.2 });
  pen.hatch(poly, {
    angle: 1.1,
    gap: 6,
    w: 1.3,
    alpha: 0.6,
    len: 17,
    d: (x) => clamp((x + 6) / 20),
  });
  if (!near) {
    if (i % 4 === 1) return;
    suit(ctx, i, 0, -30, 8, K.stoneDark);
    pen.line(
      [
        [-9, -14],
        [1, -15],
        [9, -13],
      ],
      { w: 2, color: K.stoneDark },
    );
    pen.line(
      [
        [9, -48],
        [4, -38, 1],
        [9, -30, 1],
        [6, -22],
      ],
      { w: 1.6 },
    );
  } else {
    pen.line(
      [
        [-8, -4],
        [2, -5],
        [8, -3],
      ],
      { w: 2, color: K.stoneDark },
    );
  }
  for (const [x, d] of [
    [-20, -1],
    [21, 1],
  ])
    for (let j = 0; j < 3; j++)
      pen.line(
        [
          [x + j * 3 * d, 6],
          [x + (j * 3 + 4) * d, -5 - j * 2],
        ],
        { w: 2.4, color: K.grassLight, taper: 0.5, wob: 0.4 },
      );
};

/* ------------------------------------------------------------------ tree */

const blossom = (pen, x, y, r, turn) => {
  const { ctx } = pen;
  for (let i = 0; i < 6; i++) {
    const a = turn + (i / 6) * TAU;
    pen.shape(
      ellipse(
        x + Math.cos(a) * r * 0.58,
        y + Math.sin(a) * r * 0.58,
        r * 0.5,
        r * 0.32,
        7,
        a,
      ),
      { fill: K.petal, w: 1.3, again: 0, edge: 0.16, blotch: 0 },
    );
  }
  ctx.fillStyle = K.periwinkle;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.26, 0, TAU);
  ctx.fill();
};

/** The last tree. Origin at its foot. */
const paintTree = (ctx, dead) => {
  const pen = createPen(ctx, 77);
  const bark = dead ? "#4a424c" : "#5e4759";
  // Roots gripping the mound
  for (const pts of [
    [
      [-8, -14],
      [-20, -3],
      [-37, 0],
      [-46, 6],
    ],
    [
      [-3, -10],
      [-10, 4],
      [-20, 11],
    ],
    [
      [8, -14],
      [22, -2],
      [38, 1],
      [48, 5],
    ],
    [
      [4, -10],
      [10, 5],
      [22, 12],
    ],
  ]) {
    pen.line(pts, { w: 12, taper: 0.3, wob: 0.8 });
    pen.line(pts, { w: 7, taper: 0.3, wob: 0.6, color: bark });
  }
  // Branches first, so the trunk overlaps them
  const limbs = [
    [10, [2, -84], [18, -106], [44, -112], [58, -128], [50, -141], [39, -133]],
    [
      9,
      [-3, -78],
      [-22, -98],
      [-46, -100],
      [-62, -117],
      [-55, -130],
      [-45, -123],
    ],
    [7, [3, -96], [-5, -122], [6, -143], [22, -149], [25, -138]],
    [6, [22, -108], [30, -92], [47, -88], [54, -78]],
    [6, [-24, -99], [-34, -83], [-50, -80]],
  ];
  for (const [w, ...pts] of limbs) {
    pen.line(pts, { w: w + 5, taper: 0.34, wob: 0.8 });
    pen.line(pts, { w, taper: 0.4, wob: 0.6, color: bark });
  }
  const trunk = pen.shape(
    [
      [-17, 4],
      [-12, -18],
      [-15, -42],
      [-6, -66],
      [-9, -90],
      [2, -100],
      [10, -86],
      [7, -64],
      [16, -42],
      [11, -18],
      [18, 4],
      [2, 9],
    ],
    { fill: bark, w: 3.2, edge: 0.4 },
  );
  pen.hatch(trunk, {
    angle: 1.45,
    gap: 5,
    w: 1.5,
    len: 24,
    d: (x) => clamp((x + 4) / 14),
  });
  // A hollow with a keyhole in it: the garden is wound from here
  pen.shape(ellipse(-1, -40, 7.5, 11, 9), { fill: "#150d13", w: 2.4 });
  if (!dead) {
    ctx.fillStyle = C.mustard;
    ctx.beginPath();
    ctx.arc(-1, -43, 3.1, 0, TAU);
    ctx.moveTo(-1, -43);
    ctx.lineTo(-3.4, -33);
    ctx.lineTo(1.4, -33);
    ctx.fill();
    for (const [x, y, r, t] of [
      [58, -128, 12, 0.2],
      [40, -112, 9.5, 1],
      [39, -135, 8, 2],
      [-61, -117, 12, 0.6],
      [-44, -101, 9, 1.8],
      [-46, -125, 8, 0.1],
      [6, -144, 11, 0.9],
      [25, -140, 9, 1.3],
      [-6, -121, 8, 2.2],
      [54, -80, 9, 0.4],
      [-51, -80, 9, 1.1],
      [18, -104, 7.5, 0.5],
      [-20, -96, 7, 0.9],
    ])
      blossom(pen, x, y, r, t);
  }
};

/** One daisy per lane: the last defence, alive or spent. */
const paintDaisy = (ctx, spent) => {
  const pen = createPen(ctx, 88);
  if (spent) {
    pen.line(
      [
        [0, 2],
        [2, -6],
        [8, -8],
      ],
      { w: 3.4, color: "#5a5048" },
    );
    for (const [x, y, a] of [
      [8, -6, 1.2],
      [11, -7, 0.4],
      [5, -4, 2],
    ])
      pen.shape(ellipse(x, y, 5, 2.4, 7, a), {
        fill: "#7b7078",
        w: 1.6,
        again: 0,
      });
    return;
  }
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 28);
  g.addColorStop(0, `rgba(${K.glow},.55)`);
  g.addColorStop(1, `rgba(${K.glow},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(-28, -28, 56, 56);
  ctx.save();
  ctx.scale(1, 0.82);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    pen.shape(ellipse(Math.cos(a) * 8.6, Math.sin(a) * 8.6, 6.2, 3.6, 8, a), {
      fill: K.petal,
      w: 1.7,
      again: 0,
      edge: 0.14,
      blotch: 0,
    });
  }
  pen.shape(ellipse(0, 0, 4.6, 4.6, 8), {
    fill: K.periwinkle,
    w: 1.8,
    again: 0,
  });
  ctx.restore();
};

/* ---------------------------------------------------------------- plants */

/** A horn-shaped flower, pointing right, held at (0, 0). */
const paintBell = (ctx, k) => {
  const pen = createPen(ctx, 400 + k);
  const c = BELLS[k];
  const bell = pen.shape(
    [
      [-7, 0],
      [-3, -6],
      [9, -7],
      [21, -12],
      [31, -20, 1],
      [35, -8],
      [35, 8],
      [31, 20, 1],
      [21, 12],
      [9, 7],
      [-3, 6],
    ],
    { fill: c.bell, w: 3, edge: 0.3 },
  );
  pen.inside(bell, () => {
    for (const s of [-1, 0, 1])
      pen.line(
        [
          [-4, s * 2],
          [12, s * 4],
          [33, s * 13],
        ],
        { w: 2.6, color: c.stripe, taper: 0.2, wob: 0.6 },
      );
  });
  // Mouth, with a torn lip
  pen.shape(
    [
      [31, -20, 1],
      [36, -13],
      [40, -11, 1],
      [38, -3],
      [41, 2, 1],
      [38, 8],
      [38, 14, 1],
      [31, 20, 1],
      [27, 9],
      [26, 0],
      [27, -10],
    ],
    { fill: c.throat, w: 2.6 },
  );
  // Leaves holding it
  for (const s of [-1, 1])
    pen.shape(
      [
        [-9, 0],
        [-2, s * 9],
        [11, s * 11],
        [4, s * 4],
      ],
      { fill: "#5c7d58", w: 2, again: 0 },
    );
};

const paintLeaves = (ctx) => {
  const pen = createPen(ctx, 420);
  pen.shape(
    [
      [-17, 3],
      [-8, -5],
      [5, -6],
      [17, 2],
      [2, 8],
    ],
    { fill: "#5b4456", w: 2.2 },
  );
  for (const s of [-1, 1]) {
    const leaf = [
      [0, 0],
      [s * 9, -13],
      [s * 24, -14],
      [s * 29, -5],
      [s * 16, -4],
    ];
    pen.shape(leaf, { fill: "#4f7053", w: 2.4 });
    pen.line(
      [
        [s * 3, -3],
        [s * 14, -10],
        [s * 25, -8],
      ],
      { w: 1.4 },
    );
  }
};

/* --------------------------------------------------------------- zombies */

export const FOLK = {
  walker: { size: 0.86, legs: 14, body: 30, stride: 9, lean: 0.06 },
  runner: { size: 0.8, legs: 21, body: 26, stride: 17, lean: 0.4 },
  brute: { size: 1.24, legs: 11, body: 36, stride: 5.5, lean: 0.12 },
};
const SKIN = {
  walker: [K.lilac, "#4d566c", "#39405a"],
  runner: ["#9fb08f", "#b9ad8c", "#6d3a3c"],
  brute: ["#8f7ba2", "#5e3f48", "#3b2c3a"],
};

const paintHead = (ctx, kind) => {
  const pen = createPen(ctx, kind.length * 31);
  const [skin] = SKIN[kind];
  const poly = pen.shape(
    kind === "brute"
      ? [
          [-14, 1],
          [-17, -13],
          [-12, -25],
          [1, -29],
          [14, -24],
          [19, -12],
          [19, 0],
          [11, 6],
          [-6, 6],
        ]
      : [
          [-9, 0],
          [-19, -11],
          [-20, -25],
          [-10, -37],
          [6, -38],
          [18, -28],
          [19, -14],
          [14, -6],
          [12, 2],
          [0, 5],
        ],
    { fill: skin, w: 3, edge: 0.34 },
  );
  pen.hatch(poly, {
    angle: 0.9,
    gap: 5,
    w: 1.2,
    alpha: 0.55,
    len: 13,
    d: (x) => clamp((-x - 2) / 14),
  });
  const y = kind === "brute" ? -11 : -18;
  // Blank eyes, one bigger than the other
  for (const [x, dy, rx, ry] of [
    [1, 0, 5.4, 6.4],
    [13, 1, 3.8, 5],
  ]) {
    pen.shape(ellipse(x, y + dy, rx + 1.6, ry + 1.6, 9), {
      fill: "#5d4468",
      w: 0,
      edge: 0,
    });
    pen.shape(ellipse(x, y + dy, rx, ry, 9), {
      fill: "#fbf8f2",
      w: 2,
      again: 0,
      edge: 0.08,
      blotch: 0,
    });
  }
  // Mouth sewn shut
  const my = kind === "brute" ? 0 : -4;
  const mouth = [
    [-2, my + 1],
    [5, my - 1],
    [14, my],
  ];
  pen.line(mouth, { w: 2.2, taper: 0.1 });
  pen.stitches(mouth, { gap: 4.4, len: 6, w: 1.4, color: INK, holes: false });
  if (kind === "walker") {
    pen.patch(
      [
        [-14, -31, 1],
        [-4, -35, 1],
        [-2, -26, 1],
        [-12, -23, 1],
      ],
      { fill: "#7a5a4a", print: "plaid", ink2: C.boneDim, w: 1.6 },
    );
    for (const x of [2, 6, 10])
      pen.line(
        [
          [x, -37],
          [x + 2, -44],
          [x + 6, -46],
        ],
        { w: 1.7 },
      );
  } else if (kind === "runner") {
    // Went to bed, did not stay there
    pen.shape(
      [
        [-20, -26],
        [-10, -40],
        [6, -41],
        [19, -29],
        [4, -31],
        [-8, -29],
      ],
      { fill: "#4f6c8c", w: 2.6 },
    );
    pen.shape(
      [
        [-14, -36],
        [-24, -40],
        [-36, -31],
        [-26, -30],
        [-17, -28],
      ],
      { fill: "#6686a3", w: 2.4 },
    );
    pen.shape(ellipse(-37, -30, 4.6, 4.6, 8), { fill: C.bone, w: 2, again: 0 });
  }
};

const paintBody = (ctx, kind) => {
  const pen = createPen(ctx, kind.length * 57);
  const [, coat] = SKIN[kind];
  if (kind === "brute") {
    const poly = pen.shape(
      [
        [-15, -36],
        [12, -37],
        [22, -20],
        [20, 1, 1],
        [11, -3, 1],
        [4, 3, 1],
        [-6, -2, 1],
        [-14, 3, 1],
        [-20, -2],
        [-23, -20],
      ],
      { fill: coat, w: 3.2 },
    );
    pen.hatch(poly, {
      angle: 1.3,
      gap: 6,
      w: 1.3,
      len: 16,
      d: (x) => clamp(-x / 14),
    });
    // Ropes that hold the stone
    for (const l of [
      [
        [-16, -33],
        [2, -20],
        [21, -17],
      ],
      [
        [-22, -14],
        [0, -9],
        [20, -28],
      ],
    ]) {
      pen.line(l, { w: 6, taper: 0 });
      pen.line(l, { w: 3, taper: 0, color: "#b79b68" });
    }
    return;
  }
  const poly = pen.shape(
    [
      [-8, -29],
      [7, -30],
      [11, -16],
      [13, 1, 1],
      [7, -3, 1],
      [3, 3, 1],
      [-3, -2, 1],
      [-8, 3, 1],
      [-13, 0, 1],
      [-11, -16],
    ],
    { fill: coat, w: 2.8 },
  );
  pen.inside(poly, () => {
    if (kind === "runner")
      for (const x of [-8, -1, 6, 13])
        pen.line(
          [
            [x, -32],
            [x + 1, 4],
          ],
          { w: 3, color: "#8b5150", taper: 0, wob: 0.6 },
        );
    else {
      pen.line(
        [
          [1, -30],
          [3, -16],
          [2, 3],
        ],
        { w: 1.8, taper: 0 },
      );
      for (const y of [-22, -14, -7]) pen.dot(6, y, 1.7, C.boneDim);
    }
  });
  pen.hatch(poly, {
    angle: 1.2,
    gap: 5,
    w: 1.2,
    len: 12,
    d: (x) => clamp(-x / 9),
  });
};

const paintArm = (ctx, kind) => {
  const pen = createPen(ctx, kind.length * 71);
  const [skin, coat] = SKIN[kind];
  const k = kind === "brute" ? 1.35 : 1;
  ctx.scale(k, k);
  pen.shape(
    [
      [13, -3],
      [24, -4],
      [30, -8],
      [30, -2],
      [33, 0],
      [29, 3],
      [23, 3],
      [13, 3],
    ],
    { fill: skin, w: 2.2, again: 0 },
  );
  pen.shape(
    [
      [-3, -4],
      [8, -5],
      [18, -6, 1],
      [15, -1, 1],
      [18, 5, 1],
      [7, 5],
      [-3, 4],
    ],
    { fill: coat, w: 2.4 },
  );
};

const paintLeg = (ctx, kind) => {
  const pen = createPen(ctx, kind.length * 91);
  const l = FOLK[kind].legs;
  const w = kind === "brute" ? 6 : kind === "runner" ? 3 : 4;
  pen.shape(
    [
      [-w, -2, 1],
      [w, -2, 1],
      [w * 0.8, l - 4, 1],
      [-w * 0.8, l - 3, 1],
    ],
    { fill: SKIN[kind][2], w: 2.4, again: 0 },
  );
  pen.shape(
    [
      [-w * 0.9, l - 5, 1],
      [w * 0.8, l - 5],
      [w + 6, l - 1],
      [w + 5, l + 2],
      [-w, l + 2, 1],
    ],
    { fill: kind === "runner" ? SKIN.runner[0] : "#2a1f28", w: 2.2, again: 0 },
  );
};

/** The brute carries his own stone. It breaks when half his strength is gone. */
const paintLoad = (ctx, broken) => {
  const pen = createPen(ctx, 510);
  const poly = pen.shape(
    broken
      ? [
          [-14, 20, 1],
          [-15, -10, 1],
          [-7, -4, 1],
          [-1, -15, 1],
          [6, -3, 1],
          [13, -8, 1],
          [14, 20, 1],
        ]
      : [
          [-15, 21, 1],
          [-17, -22],
          [-9, -36],
          [3, -39],
          [14, -33],
          [18, -18],
          [16, 21, 1],
        ],
    { fill: K.stone, w: 3.2 },
  );
  pen.hatch(poly, {
    angle: 1.1,
    gap: 6,
    w: 1.4,
    len: 16,
    d: (x) => clamp((x + 4) / 16),
  });
  if (!broken) suit(ctx, 1, 0, -14, 9, K.stoneDark);
};

const paintShot = (ctx) => {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 20);
  g.addColorStop(0, "rgba(255,246,214,.95)");
  g.addColorStop(0.25, "rgba(255,226,150,.5)");
  g.addColorStop(1, "rgba(255,206,120,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, 40, 40);
  const pen = createPen(ctx, 520);
  pen.shape(ellipse(0, 0, 6, 4.4, 8), {
    fill: "#fff4cf",
    w: 1.8,
    again: 0,
    edge: 0,
  });
};

const glowSprite = (rgb) =>
  makeSprite(128, 128, 64, 64, 1, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
    g.addColorStop(0, `rgba(${rgb},.6)`);
    g.addColorStop(0.4, `rgba(${rgb},.2)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-64, -64, 128, 128);
  });

const paintSeed = (ctx) => {
  const pen = createPen(ctx, 530);
  pen.shape(
    [
      [0, -13, 1],
      [8, -3],
      [8, 7],
      [0, 12],
      [-8, 7],
      [-8, -3],
    ],
    { fill: C.mustard, w: 2.6 },
  );
  pen.line(
    [
      [-3, -3],
      [-3, 3],
      [0, 7],
    ],
    { w: 2, color: "#f6e2a4" },
  );
  pen.line(
    [
      [0, -12],
      [2, -18],
      [7, -20],
    ],
    { w: 2.4 },
  );
};

/* ------------------------------------------------------------------- all */

export const createArt = (L, dpr) => {
  const full = (paint, res = dpr) =>
    makeSprite(L.w, L.h, 0, 0, res, (c) => paint(c, L));
  const px = L.u * dpr;
  const fig = (w, h, ox, oy, paint) => makeSprite(w, h, ox, oy, px, paint);
  const ringRes = L.s * Math.min(dpr, 1.6);
  const near = (i) => Math.sin(laneAngle(i)) > 0;
  const folk = (kind) => ({
    head: fig(84, 72, 46, 56, (c) => paintHead(c, kind)),
    body: fig(60, 52, 30, 44, (c) => paintBody(c, kind)),
    arm: fig(60, 34, 9, 17, (c) => paintArm(c, kind)),
    leg: fig(34, 40, 14, 8, (c) => paintLeg(c, kind)),
  });
  return {
    sky: full((c) => paintSky(c, L, false)),
    dawn: full((c) => paintSky(c, L, true), 1),
    daylight: full(paintDaylight, 0.25),
    moon: makeSprite(340, 340, 170, 170, L.moonK * dpr, paintMoon),
    land: full(paintLand),
    rings: RINGS.map(([, r1], k) => {
      const s = r1 * 430 + 4;
      return makeSprite(s * 2, s * 2, s, s, ringRes, (c) =>
        paintRing(c, k, 430),
      );
    }),
    mound: makeSprite(170, 170, 85, 85, L.s * dpr, (c) =>
      paintMound(c, L.tilt),
    ),
    light: makeSprite(2, 2, 1, 1, 200, paintLight),
    stones: Array.from({ length: LANES }, (_, i) =>
      fig(76, 90, 38, 72, (c) => paintStone(c, i, near(i))),
    ),
    tree: fig(180, 190, 90, 168, (c) => paintTree(c, false)),
    treeDead: fig(180, 190, 90, 168, (c) => paintTree(c, true)),
    daisy: fig(56, 56, 28, 28, (c) => paintDaisy(c, false)),
    daisySpent: fig(44, 40, 22, 24, (c) => paintDaisy(c, true)),
    bells: [0, 1, 2].map((k) => fig(66, 54, 16, 27, (c) => paintBell(c, k))),
    leaves: fig(70, 34, 35, 20, paintLeaves),
    walker: folk("walker"),
    runner: folk("runner"),
    brute: {
      ...folk("brute"),
      load: fig(48, 74, 24, 46, (c) => paintLoad(c, false)),
      stub: fig(48, 74, 24, 46, (c) => paintLoad(c, true)),
    },
    shot: fig(40, 40, 20, 20, paintShot),
    seed: fig(34, 44, 17, 26, paintSeed),
    glowCool: glowSprite(K.glow),
    glowWarm: glowSprite("255,190,96"),
  };
};

export const layoutFor = (w, h, narrow) => {
  const tilt = narrow ? 0.8 : 0.55;
  const R = narrow
    ? Math.min(w * 0.475, (h * 0.37) / tilt)
    : Math.min(w * 0.385, h * 0.69);
  const u = R / 430;
  const cx = w / 2;
  const cy = narrow ? h - R * tilt - 24 : h - R * tilt - 30 * u;
  return {
    w,
    h,
    narrow,
    tilt,
    R,
    // On a phone the figures are drawn larger than the garden they stand in.
    u: narrow ? u * 1.5 : u,
    s: u,
    cx,
    cy,
    lift: narrow ? 5 : 11 * u,
    moonK: narrow ? 0.62 : u * 1.12,
    moonX: narrow ? w * 0.52 : cx + 20 * u,
    moonY: narrow ? 66 : h * 0.17,
  };
};
