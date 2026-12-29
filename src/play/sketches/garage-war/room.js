import { lerp, noise, TAU } from "../../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  sample,
  trace,
} from "../../../scene/night/ink";
import { NIGHT } from "../../../scene/night/room";
import { hatMark } from "../../../scene/shapes";

/*
  The garage: one more storey of the sawn-open house. Painted once per size.
  `layout` is the only place that knows about desktop and phone.
*/

const C = NIGHT;

export const layout = (W, H, narrow) => {
  if (narrow) {
    const k = W / 640;
    return {
      W,
      H,
      narrow,
      k,
      right: W - 13,
      beam: 15,
      back: H * 0.735,
      ground: H * 0.8,
      sill: H - 13,
      car: { x: W * 0.525, y: H * 0.435 },
      bench: { x: 6, y: H * 0.85, w: W * 0.62, foot: H - 9 },
      slots: [0.12, 0.315, 0.51].map((u) => W * u),
      card: { x: 8, y: 21, w: 120, h: 75, lean: -0.03 },
      clock: { x: W - 43, y: 54, r: 20 },
      pull: 74,
      grab: 36,
    };
  }
  const k = W / 1265;
  return {
    W,
    H,
    narrow,
    k,
    right: W * 0.922,
    beam: 30,
    back: H * 0.765,
    ground: H * 0.885,
    sill: H - 20,
    car: { x: W * 0.69, y: H * 0.49 },
    bench: { x: W * 0.045, y: H * 0.735, w: W * 0.325, foot: H * 0.93 },
    slots: [0.106, 0.207, 0.308].map((u) => W * u),
    card: { x: W * 0.03, y: 52, w: W * 0.225, h: H * 0.255, lean: -0.022 },
    clock: { x: W * 0.325, y: H * 0.2, r: H * 0.078 },
    pull: 0.112 * W,
    grab: 0.055 * W,
  };
};

const paintWall = (ctx, L, pen, s) => {
  ctx.fillStyle = "#26312f";
  ctx.fillRect(0, 0, L.right, L.back + 4);
  // Boards of uneven width, tarred at the seams
  let x = -8;
  let i = 0;
  while (x < L.right) {
    const w = (50 + pen.r() * 34) * s;
    const sway = (y) => 4 * s * noise(y * 0.011 + i * 2.3);
    const l = [];
    const r = [];
    for (let y = L.beam - 6; y <= L.back + 8; y += 24) {
      l.push([x + sway(y), y]);
      r.unshift([x + w + sway(y + 60), y]);
    }
    pen.wash([...l, ...r], ["#33423e", "#2d3b38", "#384641"][i % 3], {
      edge: 0.35,
      blotch: 0.16,
    });
    pen.line(l, { w: 2.4 * s, taper: 0, wob: 1 });
    for (let j = 0; j < 3; j++) {
      const gx = x + w * (0.2 + pen.r() * 0.6);
      const gy = lerp(L.beam, L.back, pen.r());
      pen.line(
        [
          [gx, gy],
          [gx + 3 * s, gy + 40 * s],
          [gx - 2 * s, gy + 90 * s],
        ],
        { w: 1.2 * s, alpha: 0.4, taper: 0.5 },
      );
    }
    pen.dot(x + w * 0.5, L.beam + 16 * s, 2 * s);
    pen.dot(x + w * 0.5, L.back - 16 * s, 2 * s);
    x += w;
    i += 1;
  }
};

const paintWindow = (ctx, pen, x, y, w, h, s) => {
  const hole = [
    [x, y, 1],
    [x + w, y - 5 * s, 1],
    [x + w - 4 * s, y + h, 1],
    [x + 5 * s, y + h + 4 * s, 1],
  ];
  pen.shape(
    hole.map(([a, b, c]) => [
      x + w / 2 + (a - x - w / 2) * 1.16,
      y + h / 2 + (b - y - h / 2) * 1.2,
      c,
    ]),
    { fill: C.wood, w: 3.2 * s },
  );
  const p = sample(hole, true, 8);
  trace(ctx, p);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#22343a");
  g.addColorStop(1, "#7f8d6d");
  ctx.fillStyle = g;
  ctx.fill();
  pen.inside(p, () => {
    const mr = Math.min(w, h) * 0.42;
    pen.shape(ellipse(x + w * 0.62, y + h * 0.44, mr, mr, 14), {
      fill: C.moon,
      w: 1.8 * s,
      edge: 0.2,
    });
    for (const [a, b, r] of [
      [0.5, 0.36, 0.2],
      [0.74, 0.55, 0.26],
      [0.56, 0.64, 0.13],
    ]) {
      ctx.fillStyle = "rgba(160,140,84,.45)";
      trace(
        ctx,
        sample(ellipse(x + w * a, y + h * b, mr * r, mr * r, 8), true, 4),
      );
      ctx.fill();
    }
    // Roofs and a chimney across the street
    pen.shape(
      [
        [x - 4, y + h + 8, 1],
        [x - 4, y + h * 0.8, 1],
        [x + w * 0.2, y + h * 0.62, 1],
        [x + w * 0.34, y + h * 0.84, 1],
        [x + w * 0.52, y + h * 0.74, 1],
        [x + w * 0.56, y + h * 0.58, 1],
        [x + w * 0.63, y + h * 0.57, 1],
        [x + w * 0.64, y + h * 0.78, 1],
        [x + w + 6, y + h * 0.92, 1],
        [x + w + 6, y + h + 8, 1],
      ],
      { fill: "#1b2425", w: 2 * s },
    );
  });
  pen.line(hole, { w: 3 * s, closed: true });
  pen.line(
    [
      [x + w * 0.47, y - 4],
      [x + w * 0.5, y + h + 4],
    ],
    { w: 6 * s, taper: 0 },
  );
  pen.line(
    [
      [x + w * 0.47, y - 4],
      [x + w * 0.5, y + h + 4],
    ],
    { w: 3 * s, taper: 0, color: C.woodLight },
  );
};

/** Chalk outlines tell you where each tool goes. One is missing. */
const paintTools = (pen, x, y, s) => {
  const chalk = (pts, closed = true) =>
    pen.line(pts, {
      w: 1.8 * s,
      color: "#a9b2a0",
      alpha: 0.5,
      closed,
      wob: 1.2,
    });
  const spanner = (ox, oy) => [
    [ox - 4 * s, oy, 1],
    [ox - 5 * s, oy + 46 * s, 1],
    [ox - 12 * s, oy + 54 * s],
    [ox - 9 * s, oy + 68 * s, 1],
    [ox - 3 * s, oy + 60 * s, 1],
    [ox + 4 * s, oy + 60 * s, 1],
    [ox + 9 * s, oy + 69 * s, 1],
    [ox + 13 * s, oy + 54 * s],
    [ox + 5 * s, oy + 46 * s, 1],
    [ox + 4 * s, oy, 1],
    [ox + 9 * s, oy - 8 * s],
    [ox, oy - 15 * s],
    [ox - 9 * s, oy - 8 * s],
  ];
  pen.shape(spanner(x, y), { fill: "#8a8478", w: 2.4 * s, step: 4 });
  chalk(spanner(x + 40 * s, y + 4 * s));
  // Hammer
  pen.shape(
    [
      [x + 76 * s, y + 2 * s, 1],
      [x + 84 * s, y + 2 * s, 1],
      [x + 86 * s, y + 66 * s, 1],
      [x + 77 * s, y + 67 * s, 1],
    ],
    { fill: C.woodLight, w: 2.2 * s },
  );
  pen.shape(
    [
      [x + 62 * s, y - 12 * s, 1],
      [x + 98 * s, y - 14 * s, 1],
      [x + 106 * s, y - 3 * s, 1],
      [x + 97 * s, y + 5 * s, 1],
      [x + 63 * s, y + 6 * s, 1],
    ],
    { fill: "#6d6964", w: 2.6 * s },
  );
};

const paintShelf = (pen, x, y, w, s) => {
  pen.shape(
    [
      [x, y, 1],
      [x + w, y - 5 * s, 1],
      [x + w + 2, y + 6 * s, 1],
      [x, y + 11 * s, 1],
    ],
    { fill: C.woodLight, w: 2.6 * s },
  );
  const jar = (jx, jw, jh, fill, lid) => {
    pen.shape(
      [
        [jx, y - 2 * s, 1],
        [jx - 2 * s, y - jh * 0.7],
        [jx + 4 * s, y - jh, 1],
        [jx + jw - 4 * s, y - jh, 1],
        [jx + jw + 2 * s, y - jh * 0.7],
        [jx + jw, y - 3 * s, 1],
      ],
      { fill, w: 2.4 * s },
    );
    pen.shape(
      [
        [jx + 3 * s, y - jh - 7 * s, 1],
        [jx + jw - 3 * s, y - jh - 8 * s, 1],
        [jx + jw - 2 * s, y - jh + 1, 1],
        [jx + 2 * s, y - jh + 1, 1],
      ],
      { fill: lid, w: 2 * s, again: 0 },
    );
  };
  jar(x + 10 * s, 26 * s, 32 * s, "#40625a", C.mustard);
  jar(x + 44 * s, 20 * s, 24 * s, "#7a5a2a", C.bloodDark);
  // An oil can with a long thin nose
  pen.shape(
    [
      [x + 76 * s, y - 3 * s, 1],
      [x + 79 * s, y - 26 * s, 1],
      [x + 100 * s, y - 27 * s, 1],
      [x + 103 * s, y - 4 * s, 1],
    ],
    { fill: C.blood, w: 2.4 * s },
  );
  pen.line(
    [
      [x + 90 * s, y - 27 * s],
      [x + 104 * s, y - 40 * s],
      [x + 122 * s, y - 54 * s],
    ],
    { w: 3.4 * s, taper: 0.1 },
  );
};

const paintFloor = (ctx, L, pen, s) => {
  const rows = 3;
  const cols = L.narrow ? 6 : 12;
  const depth = L.sill - L.back;
  const at = (u, v) => {
    const e = v ** 1.25;
    return [
      lerp(-6, L.right + 6, 0.5 + (u - 0.5) * (1 + 0.42 * e)) +
        5 * s * noise(u * 9 + v * 4),
      L.back + depth * e + 2.5 * s * noise(u * 14 + v * 9) * (v < 1 ? 1 : 0),
    ];
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, L.back - 4, L.right, depth + 8);
  ctx.clip();
  ctx.fillStyle = "#1a1416";
  ctx.fillRect(0, L.back - 4, L.right, depth + 8);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const [u0, u1, v0, v1] = [
        i / cols,
        (i + 1) / cols,
        j / rows,
        (j + 1) / rows,
      ];
      const q = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
      const light = (i + j) % 2 === 0;
      pen.wash(q, light ? "#6f6a59" : "#2a2027", { edge: 0.42, blotch: 0.2 });
      pen.line(q, { w: 1.8 * s, closed: true, raw: true, wob: 0.8 });
      if (light && pen.r() < 0.35)
        pen.line(
          [
            q[0],
            [(q[0][0] + q[2][0]) / 2 + 8 * s, (q[0][1] + q[2][1]) / 2, 1],
            q[2],
          ],
          { w: 1.4 * s, wob: 1.4, taper: 0.4, step: 4 },
        );
    }
  // Oil, where the car has been hanging
  const ox = L.car.x + 90 * L.k;
  const oy = L.ground + 6 * s;
  trace(
    ctx,
    sample(
      [
        [ox - 62 * L.k, oy],
        [ox - 20 * L.k, oy - 9 * s],
        [ox + 46 * L.k, oy - 6 * s],
        [ox + 70 * L.k, oy + 3 * s],
        [ox + 10 * L.k, oy + 9 * s],
      ],
      true,
      5,
    ),
  );
  ctx.fillStyle = "rgba(9,6,9,.82)";
  ctx.fill();
  const g = ctx.createLinearGradient(0, L.back - 6, 0, L.back + depth * 0.7);
  g.addColorStop(0, "rgba(9,5,8,.8)");
  g.addColorStop(1, "rgba(9,5,8,.12)");
  ctx.fillStyle = g;
  ctx.fillRect(0, L.back - 6, L.right, depth + 10);
  ctx.restore();
  pen.line(
    [
      [-4, L.back],
      [L.right, L.back - 2 * s],
    ],
    { w: 3.4 * s, taper: 0 },
  );
};

/** The street past the cut wall. */
const paintOutside = (ctx, L, pen, s) => {
  const { right: x, W } = L;
  const g = ctx.createLinearGradient(0, 0, 0, L.back);
  g.addColorStop(0, "#141d22");
  g.addColorStop(0.7, "#3c5450");
  g.addColorStop(1, "#7d8763");
  ctx.fillStyle = g;
  ctx.fillRect(x, 0, W - x, L.H);
  if (L.narrow) return;
  const w = W - x;
  for (let i = 0; i < 9; i++)
    pen.dot(
      x + w * (0.35 + pen.r() * 0.6),
      L.H * (0.06 + pen.r() * 0.4),
      1.3 * s,
      C.moon,
    );
  pen.shape(
    [
      [x, L.back - 8 * s, 1],
      [x + w * 0.5, L.back - 34 * s],
      [W + 10, L.back - 20 * s, 1],
      [W + 10, L.H, 1],
      [x, L.H, 1],
    ],
    { fill: "#1d2322", w: 2.6 * s },
  );
  // A street lamp that has had enough
  pen.line(
    [
      [x + w * 0.72, L.back + 12 * s],
      [x + w * 0.69, L.H * 0.5],
      [x + w * 0.78, L.H * 0.3],
      [x + w * 0.58, L.H * 0.255],
    ],
    { w: 6 * s, taper: 0.08 },
  );
  const lx = x + w * 0.57;
  const ly = L.H * 0.285;
  const halo = ctx.createRadialGradient(lx, ly, 2, lx, ly, 48 * s);
  halo.addColorStop(0, "rgba(255,226,140,.55)");
  halo.addColorStop(1, "rgba(255,226,140,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(lx - 50 * s, ly - 50 * s, 100 * s, 100 * s);
  pen.shape(
    [
      [lx - 9 * s, ly - 9 * s, 1],
      [lx + 9 * s, ly - 10 * s, 1],
      [lx + 6 * s, ly + 11 * s, 1],
      [lx - 6 * s, ly + 11 * s, 1],
    ],
    { fill: "#f0c968", w: 2.4 * s, edge: 0.1 },
  );
};

/** What is left of the wall, sawn through, above and below the doorway. */
const paintCut = (ctx, L, pen, s) => {
  const x = L.right;
  const w = L.narrow ? 13 : 24 * s;
  const top = L.narrow ? L.beam + 24 : L.H * 0.2;
  const bricks = (y0, y1) => {
    let y = y0;
    while (y < y1) {
      const h = Math.min(15 * s + pen.r() * 4, y1 - y);
      pen.shape(
        [
          [x - w, y, 1],
          [x, y + 1, 1],
          [x, y + h, 1],
          [x - w, y + h, 1],
        ],
        {
          fill: ["#4b2f35", "#593a3c", "#41282f"][Math.floor(pen.r() * 3)],
          w: 2 * s,
          again: 0,
        },
      );
      y += h;
    }
  };
  bricks(L.beam - 4, top);
  pen.shape(
    [
      [x - w - 8 * s, top, 1],
      [x + 5 * s, top - 2, 1],
      [x + 5 * s, top + 11 * s, 1],
      [x - w - 8 * s, top + 12 * s, 1],
    ],
    { fill: C.woodLight, w: 2.8 * s },
  );
  L.doorway = { x: x - w * 0.5, top: top + 12 * s, bottom: L.back + 6 * s, w };
  ctx.fillStyle = "#2a2027";
  ctx.fillRect(x - w, L.back + 4 * s, w + 1, L.sill - L.back);
  pen.line(
    [
      [x, L.back + 2 * s],
      [x, L.sill],
    ],
    { w: 2.6 * s, taper: 0 },
  );
};

const paintBeam = (L, pen, s) => {
  const b = pen.shape(
    [
      [-8, -8, 1],
      [L.W + 8, -8, 1],
      [L.W + 8, L.beam - 5 * s, 1],
      [L.W * 0.5, L.beam + 3 * s],
      [-8, L.beam - 2 * s, 1],
    ],
    { fill: C.wood, w: 3.2 * s, step: 16 },
  );
  pen.hatch(b, { angle: 0.02, gap: 6 * s, len: 60, alpha: 0.5, w: 1.2 });
  const sill = pen.shape(
    [
      [-8, L.sill, 1],
      [L.W * 0.4, L.sill + 3 * s],
      [L.W + 8, L.sill - 1, 1],
      [L.W + 8, L.H + 8, 1],
      [-8, L.H + 8, 1],
    ],
    { fill: C.woodLight, w: 3 * s, step: 16 },
  );
  pen.hatch(sill, { angle: 0.02, gap: 5 * s, len: 70, alpha: 0.5, w: 1.2 });
};

/** Pulley blocks for the two chains. */
const paintPulleys = (L, pen, s, anchors) => {
  for (const x of anchors) {
    const r = (L.narrow ? 7 : 12) * (L.narrow ? 1 : s);
    pen.shape(
      [
        [x - r * 1.3, L.beam - 4, 1],
        [x + r * 1.3, L.beam - 4, 1],
        [x + r * 0.8, L.beam + r * 1.2, 1],
        [x - r * 0.8, L.beam + r * 1.2, 1],
      ],
      { fill: "#2a2328", w: 2.6 * s },
    );
    pen.shape(ellipse(x, L.beam + r, r, r, 10), {
      fill: "#8a6424",
      w: 2.4 * s,
    });
    pen.dot(x, L.beam + r, r * 0.25);
  }
};

const paintBench = (L, pen, s) => {
  const { x, y, w, foot } = L.bench;
  const t = (L.narrow ? 9 : 15) * (L.narrow ? 1 : s);
  const leg = (a, b) => {
    pen.shape(
      [
        [a, y + t - 2, 1],
        [a + t, y + t - 2, 1],
        [b + t * 0.8, foot, 1],
        [b, foot, 1],
      ],
      { fill: C.wood, w: 2.6 * s },
    );
  };
  leg(x + w * 0.06, x + w * 0.03);
  leg(x + w * 0.88, x + w * 0.92);
  if (!L.narrow) {
    // Drawer front, open a crack, and a box of screws below
    const d = pen.shape(
      [
        [x + w * 0.3, y + t - 2, 1],
        [x + w * 0.68, y + t - 2, 1],
        [x + w * 0.67, y + t + 34 * s, 1],
        [x + w * 0.31, y + t + 37 * s, 1],
      ],
      { fill: C.woodDark, w: 2.6 * s },
    );
    pen.hatch(d, { angle: 0.05, gap: 6, len: 40, alpha: 0.5 });
    pen.shape(ellipse(x + w * 0.49, y + t + 18 * s, 9 * s, 5 * s, 8), {
      fill: C.mustard,
      w: 2 * s,
    });
    pen.shape(
      [
        [x + w * 0.1, y + t + 62 * s, 1],
        [x + w * 0.9, y + t + 58 * s, 1],
        [x + w * 0.9, y + t + 68 * s, 1],
        [x + w * 0.1, y + t + 72 * s, 1],
      ],
      { fill: C.wood, w: 2.4 * s },
    );
  }
  const top = pen.shape(
    [
      [x - 8 * s, y - 1, 1],
      [x + w * 0.5, y + 3 * s],
      [x + w + 8 * s, y - 3 * s, 1],
      [x + w + 10 * s, y + t - 3 * s, 1],
      [x - 6 * s, y + t + 2 * s, 1],
    ],
    { fill: C.woodLight, w: 3.2 * s, step: 12 },
  );
  pen.hatch(top, { angle: 0.02, gap: 4 * s, len: 60, alpha: 0.55, w: 1.2 });
};

/** His mark on an enamel plate. Painted after the light so its red stays red. */
const paintPlate = (ctx, L, pen, s) => {
  const px = L.W * 0.385;
  const py = L.H * 0.475;
  ctx.fillStyle = "rgba(6,3,5,.4)";
  ctx.fillRect(px - 42 * s, py - 34 * s, 90 * s, 78 * s);
  pen.shape(
    [
      [px - 44 * s, py - 40 * s, 1],
      [px + 43 * s, py - 43 * s, 1],
      [px + 45 * s, py + 36 * s, 1],
      [px - 43 * s, py + 39 * s, 1],
    ],
    { fill: "#171113", w: 3 * s, edge: 0, blotch: 0 },
  );
  for (const [a, b] of [
    [-37, -33],
    [36, -36],
    [38, 29],
    [-36, 32],
  ])
    pen.dot(px + a * s, py + b * s, 2.4 * s, "#a07a30");
  hatMark(ctx, px, py - 2 * s, 60 * s);
};

const light = (ctx, x, y, r, color, a, mode = "soft-light") => {
  ctx.save();
  ctx.globalCompositeOperation = mode;
  const g = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
  g.addColorStop(0, `rgba(${color},${a})`);
  g.addColorStop(0.55, `rgba(${color},${a * 0.4})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
};

export const paintGarage = (ctx, L, anchors) => {
  const pen = createPen(ctx, 503);
  const s = L.narrow ? 0.62 : L.W / 1088;
  const { W, H } = L;
  paintOutside(ctx, L, pen, s);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, L.right, H);
  ctx.clip();
  paintWall(ctx, L, pen, s);
  if (!L.narrow) {
    paintWindow(ctx, pen, W * 0.425, H * 0.15, W * 0.085, H * 0.21, s);
    paintTools(pen, W * 0.045, H * 0.455, s);
    paintShelf(pen, W * 0.175, H * 0.505, 134 * s, s);
  }
  paintFloor(ctx, L, pen, s);
  ctx.restore();
  paintCut(ctx, L, pen, s);
  paintPulleys(L, pen, s, anchors);
  paintBeam(L, pen, s);

  // Light: a warm pool under the lamp, the moon through the window, dark corners
  const lampX = L.narrow ? W * 0.5 : W * 0.6;
  light(ctx, lampX, H * 0.3, W * 0.55, "255,206,120", 0.75);
  light(ctx, L.bench.x + L.bench.w / 2, L.bench.y, W * 0.3, "255,214,140", 0.5);
  const v = ctx.createRadialGradient(
    W * 0.55,
    H * 0.5,
    H * 0.4,
    W * 0.55,
    H * 0.5,
    W * 0.72,
  );
  v.addColorStop(0, "rgba(8,4,8,0)");
  v.addColorStop(1, "rgba(8,4,8,.62)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  grain(ctx, 0, 0, W, H, 0.4);
  if (!L.narrow) paintPlate(ctx, L, pen, s);
};

/** The bench is its own sprite: the car lands behind it. */
export const paintBenchSprite = (ctx, L) => {
  const s = L.narrow ? 0.62 : L.W / 1088;
  paintBench(L, createPen(ctx, 509), s);
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  grain(ctx, 0, 0, L.W, L.H, 0.4);
  ctx.restore();
};

/** The recipe: a torn sheet with the car as it should be. */
/** Where a point of the car is on the recipe card, in the card's own pixels. */
export const CARD_SCALE = 1 / 640;
export const onCard = ({ w, h }, [x, y]) => [
  w * (0.53 + x * CARD_SCALE),
  h * 0.62 + y * w * CARD_SCALE,
];

export const paintCard = (ctx, w, h, drawCar) => {
  const pen = createPen(ctx, 521);
  const s = Math.max(0.55, w / 240);
  const torn = [];
  const side = (x0, y0, x1, y1, nx, ny) => {
    const n = Math.max(5, Math.round(Math.hypot(x1 - x0, y1 - y0) / (13 * s)));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const d = 2.4 * s * noise(i * 1.7 + x0 + y0);
      torn.push([lerp(x0, x1, t) + nx * d, lerp(y0, y1, t) + ny * d]);
    }
  };
  side(0, 0, w, 0, 0, 1);
  side(w, 0, w, h, 1, 0);
  side(w, h, 0, h, 0, 1);
  side(0, h, 0, 0, 1, 0);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.55)";
  ctx.shadowBlur = 9 * s;
  ctx.shadowOffsetY = 4 * s;
  trace(ctx, torn);
  ctx.fillStyle = "#d9cca6";
  ctx.fill();
  ctx.restore();
  pen.wash(torn, "#d9cca6", { edge: 0.25, blotch: 0.12, dark: "#5a4320" });
  pen.line(torn, { w: 2 * s, closed: true, raw: true, wob: 0.4 });
  // Ruled lines and a tea ring
  for (let y = h * 0.16; y < h; y += 15 * s)
    pen.line(
      [
        [4, y],
        [w - 4, y + 1],
      ],
      { w: 1, color: "#7d8f8a", alpha: 0.5, taper: 0, wob: 0.6 },
    );
  pen.line(ellipse(w * 0.87, h * 0.2, 17 * s, 16 * s, 12), {
    w: 3 * s,
    color: "#8a5a2a",
    alpha: 0.35,
    closed: true,
    wob: 1.4,
  });
  drawCar();
  pen.dot(w * 0.5, 7 * s, 4.6 * s, C.blood);
  pen.dot(w * 0.5 - 1.2 * s, 5.6 * s, 1.4 * s, "#e8a59b");
};

export const paintClockFace = (ctx, r) => {
  const pen = createPen(ctx, 541);
  const s = r / 48;
  for (const sx of [-1, 1])
    pen.shape(
      ellipse(sx * r * 0.62, -r * 0.98, r * 0.34, r * 0.27, 9, sx * 0.6),
      {
        fill: C.mustard,
        w: 2.4 * s,
      },
    );
  pen.shape(ellipse(0, 0, r * 1.12, r * 1.12, 16), {
    fill: C.blood,
    w: 3.2 * s,
  });
  pen.shape(ellipse(0, 0, r * 0.92, r * 0.92, 16), {
    fill: C.bone,
    w: 2.2 * s,
    edge: 0.2,
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const l = i % 3 ? 0.1 : 0.17;
    pen.line(
      [
        [Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84],
        [Math.cos(a) * r * (0.84 - l), Math.sin(a) * r * (0.84 - l)],
      ],
      { w: (i % 3 ? 1.6 : 3) * s, taper: 0, wob: 0.2 },
    );
  }
};

/** Tin lamp shade on its cord; it swings when something heavy lands. */
export const paintShade = (ctx) => {
  const pen = createPen(ctx, 557);
  pen.line(
    [
      [0, 0],
      [1.5, 26],
      [0, 54],
    ],
    { w: 2.6, taper: 0 },
  );
  const g = ctx.createRadialGradient(0, 86, 2, 0, 88, 20);
  g.addColorStop(0, "#fff2bd");
  g.addColorStop(1, "#e0a23c");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 86, 11, 12, 0, 0, TAU);
  ctx.fill();
  pen.shape(
    [
      [-7, 52, 1],
      [7, 52, 1],
      [12, 64],
      [36, 84, 1],
      [-36, 85, 1],
      [-12, 64],
    ],
    { fill: "#2f5a52", w: 3 },
  );
  pen.line(
    [
      [-34, 83],
      [0, 87],
      [34, 82],
    ],
    { w: 2, color: "#ffe39a", alpha: 0.9 },
  );
};
