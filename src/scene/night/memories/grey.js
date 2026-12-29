import { clamp, easeOut, lerp, noise, TAU } from "../../math";
import { createPen, ellipse, grain, inBands } from "../ink";
import { at, fillShape, plate, radial } from "./kit";

/*
  A world that lost its colour, and one tree that kept its light. Colour comes
  back as ink: it runs out from the roots, and it follows whoever touches it.
*/

const LEAF = "#ffe7a0";

const hills = (W, H, wide) => {
  const cx = wide ? W * 0.72 : W * 0.54;
  const gy = wide ? H * 0.74 : H * 0.55;
  return { cx, gy, k: wide ? Math.min(H / 900, W / 1300) : W / 520 };
};

const ridge = (W, y, amp, f, salt) => {
  const pts = [];
  for (let x = -30; x <= W + 40; x += 34)
    pts.push([
      x,
      y + amp * noise(x * f + salt) + amp * 0.4 * noise(x * f * 3.1 + salt * 2),
    ]);
  return pts;
};

function* paintLand(ctx, pen, W, H, S) {
  const { cx, gy, k } = S;
  const g = ctx.createLinearGradient(0, 0, 0, gy);
  g.addColorStop(0, "#173c4a");
  g.addColorStop(0.4, "#2f6f74");
  g.addColorStop(0.72, "#c9836b");
  g.addColorStop(1, "#edbd74");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Wash marks in the sky, like a sheet that was wetted twice
  for (let i = 0; i < 9; i++) {
    const x = pen.r() * W;
    const y = pen.r() * gy * 0.8;
    const r = (70 + pen.r() * 170) * k;
    radial(
      ctx,
      x,
      y,
      r,
      [
        [0, "rgba(255,226,180,.14)"],
        [0.6, "rgba(255,226,180,.07)"],
        [1, "rgba(255,226,180,0)"],
      ],
      1.5,
      0.7,
    );
  }
  yield;
  // Long clouds with ink bellies
  for (let i = 0; i < 9; i++) {
    const x = pen.r() * W;
    const y = gy * (0.14 + pen.r() * 0.5);
    const w = (110 + pen.r() * 190) * k;
    const cloud = pen.shape(
      [
        [x - w, y + 7],
        [x - w * 0.5, y - 9 * k],
        [x, y - 15 * k],
        [x + w * 0.6, y - 7 * k],
        [x + w, y + 5],
        [x + w * 0.3, y + 11 * k],
        [x - w * 0.4, y + 12 * k],
      ],
      { fill: i % 2 ? "#e4a98a" : "#6f9d98", w: 1.6, edge: 0.1 },
    );
    pen.hatch(cloud, {
      gap: 6,
      len: 34,
      angle: 0.04,
      alpha: 0.5,
      d: (_, v) => (v > y ? 0.9 : 0),
    });
    yield;
  }
  // Ranges, far to near
  const rows = [
    [gy - 150 * k, 58 * k, 0.006, "#7fa39a", 3],
    [gy - 86 * k, 46 * k, 0.0085, "#4f8580", 11],
    [gy - 34 * k, 30 * k, 0.011, "#2f6664", 23],
  ];
  for (const [y, amp, f, c, salt] of rows) {
    const top = ridge(W, y, amp, f, salt);
    const poly = pen.shape([...top, [W + 40, H, 1], [-30, H, 1]], {
      fill: c,
      w: 2.4,
      edge: 0.05,
      step: 14,
    });
    yield;
    pen.hatch(poly, {
      gap: 13,
      len: 52,
      angle: 1.1,
      w: 1.4,
      alpha: 0.42,
      d: (x, v) =>
        clamp((v - y) / (120 * k)) * (noise(x * 0.01 + salt) > 0 ? 1 : 0.3),
    });
    yield;
  }
  // Arches somebody stopped building
  for (const [x, s] of [
    [cx - 250 * k, 0.8],
    [cx + 235 * k, 0.6],
    [cx - 420 * k, 0.5],
  ])
    at(ctx, x, gy - 20 * k, k * s, () => {
      const p = pen.shape(
        [
          [-74, 60, 1],
          [-70, -90],
          [-40, -160],
          [10, -178, 1],
          [20, -150, 1],
          [-14, -132],
          [-38, -84],
          [-40, 60, 1],
        ],
        { fill: "#a9a68c", w: 3 },
      );
      pen.hatch(p, { gap: 8, len: 22, alpha: 0.5, angle: 1.4 });
      for (let i = 0; i < 5; i++)
        pen.line(
          [
            [-72, 30 - i * 32],
            [-41, 28 - i * 32],
          ],
          { w: 2, taper: 0.1 },
        );
      const q = pen.shape(
        [
          [44, 60, 1],
          [40, -34, 1],
          [54, -52, 1],
          [74, -40, 1],
          [78, 60, 1],
        ],
        { fill: "#a9a68c", w: 3 },
      );
      pen.hatch(q, { gap: 8, len: 22, alpha: 0.5, angle: 1.4 });
    });
  yield;
  // The hill the tree stands on, and the ground coming towards us
  const mound = [
    [-30, gy + 60 * k],
    [cx - 470 * k, gy + 34 * k],
    [cx - 230 * k, gy + 8 * k],
    [cx - 90 * k, gy - 18 * k],
    [cx, gy - 24 * k],
    [cx + 110 * k, gy - 15 * k],
    [cx + 260 * k, gy + 16 * k],
    [W + 40, gy + 40 * k],
    [W + 40, H + 10, 1],
    [-30, H + 10, 1],
  ];
  const land = pen.shape(mound, {
    fill: "#24544c",
    w: 3,
    edge: 0.1,
    step: 14,
  });
  yield;
  pen.hatch(land, {
    gap: 12,
    len: 40,
    angle: 0.24,
    w: 1.6,
    alpha: 0.5,
    d: (_, v) => clamp((v - gy) / (170 * k)),
  });
  yield;
  // Stepping stones up to the roots
  for (let i = 0; i < 8; i++) {
    const v = i / 7;
    const x = cx + Math.sin(v * 5) * 60 * k * v - 90 * k * v * v;
    const y = lerp(gy + 14 * k, H - 24, v ** 1.5);
    const r = lerp(9, 46, v) * k;
    pen.shape(ellipse(x, y, r, r * 0.34, 9), {
      fill: "#8fae9a",
      w: 2,
      edge: 0.2,
    });
  }
  yield;
  // Flowers and tall grass, thicker near us
  for (let i = 0; i < 150; i++) {
    const v = pen.r() ** 0.7;
    const x = pen.r() * W;
    const y = lerp(gy + 40 * k, H + 10, v);
    const s = lerp(0.35, 1.25, v) * k;
    const lean = (pen.r() - 0.5) * 22 * s;
    pen.line(
      [
        [x, y],
        [x + lean * 0.4, y - 22 * s],
        [x + lean, y - 46 * s],
      ],
      {
        w: 3 * s,
        color: pen.r() < 0.5 ? "#143a34" : "#4d8a68",
        taper: 0.5,
      },
    );
    if (i % 8 === 7) yield;
    if (i % 2) continue;
    const c = ["#d8473d", "#eda54a", "#f0dcae", "#c96a86"][i % 4];
    for (let q = 0; q < 5; q++) {
      const a = (q / 5) * TAU + i;
      pen.dot(
        x + lean + Math.cos(a) * 5 * s,
        y - 48 * s + Math.sin(a) * 4.4 * s,
        3.6 * s,
        c,
      );
    }
    pen.dot(x + lean, y - 48 * s, 2.4 * s, "#3a2418");
  }
}

/** Branch tips, so the leaves know where to hang. */
const growTree = (pen, k) => {
  const limbs = [];
  const tips = [];
  const grow = (x, y, a, len, w, depth) => {
    const bend = (pen.r() - 0.5) * 0.7;
    const mx = x + Math.cos(a + bend * 0.5) * len * 0.5;
    const my = y + Math.sin(a + bend * 0.5) * len * 0.5;
    const ex = x + Math.cos(a + bend) * len;
    const ey = y + Math.sin(a + bend) * len;
    limbs.push([
      [
        [x, y],
        [mx, my],
        [ex, ey],
      ],
      w,
    ]);
    if (depth === 0) {
      tips.push([ex, ey]);
      return;
    }
    tips.push([mx, my]);
    const n = depth > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const s = n === 3 ? i - 1 : i ? 0.6 : -0.6;
      grow(
        ex,
        ey,
        a + bend * 0.4 + s * (0.62 + pen.r() * 0.3),
        len * (0.66 + pen.r() * 0.16),
        w * 0.6,
        depth - 1,
      );
    }
  };
  grow(5 * k, -96 * k, -1.5, 92 * k, 25 * k, 4);
  return { limbs, tips };
};

function* paintTree(ctx, pen, S, leaves) {
  const { cx, gy, k } = S;
  ctx.save();
  ctx.translate(cx, gy - 18 * k);
  radial(ctx, 6 * k, -210 * k, 430 * k, [
    [0, "rgba(255,231,160,.62)"],
    [0.3, "rgba(255,214,130,.3)"],
    [1, "rgba(255,200,110,0)"],
  ]);
  const { limbs, tips } = growTree(pen, k);
  // Roots like fingers, holding on
  for (const [a, l] of [
    [2.95, 118],
    [2.62, 86],
    [0.2, 120],
    [0.56, 80],
    [1.5, 46],
  ])
    pen.line(
      [
        [0, -30 * k],
        [Math.cos(a) * l * 0.42 * k, Math.sin(a) * l * 0.12 * k],
        [Math.cos(a) * l * k, Math.sin(a) * l * 0.42 * k + 6 * k],
      ],
      { w: 17 * k, color: "#1c1218", taper: 0.55, wob: 2 },
    );
  yield;
  const trunk = pen.shape(
    [
      [-30 * k, 8 * k, 1],
      [-18 * k, -46 * k],
      [-10 * k, -112 * k],
      [6 * k, -128 * k],
      [18 * k, -110 * k],
      [17 * k, -56 * k],
      [32 * k, 8 * k, 1],
      [2 * k, -4 * k],
    ],
    { fill: "#33212a", w: 3 },
  );
  for (let i = 0; i < limbs.length; i++) {
    const [pts, w] = limbs[i];
    pen.line(pts, { w: w + 2.4, taper: 0, color: "#1c1218", wob: 1 });
    if (i % 12 === 11) yield;
  }
  pen.hatch(trunk, { gap: 6, len: 30, angle: 1.45, alpha: 0.6 });
  for (const [pts, w] of limbs)
    if (w > 4 * k)
      pen.line(
        pts.map(([a, b]) => [a - w * 0.16, b]),
        { w: w * 0.34, taper: 0.1, color: "#6b4a4a", wob: 1 },
      );
  yield;
  // Leaves of light, each hung on its own thread
  for (const [x, y] of tips) {
    for (let i = 0; i < 2; i++) {
      const lx = x + (pen.r() - 0.5) * 34 * k;
      const ly = y + (6 + pen.r() * 26) * k;
      const s = (5 + pen.r() * 5.5) * k;
      pen.line(
        [
          [x, y],
          [lx, ly],
        ],
        { w: 1.1, color: "#120a0e", taper: 0 },
      );
      ctx.save();
      ctx.shadowColor = "rgba(255,214,120,.9)";
      ctx.shadowBlur = 16;
      fillShape(
        ctx,
        [
          [lx, ly - s, 1],
          [lx + s * 0.8, ly + s * 0.5],
          [lx, ly + s * 1.5],
          [lx - s * 0.8, ly + s * 0.5],
        ],
        pen.r() < 0.3 ? "#fff8dc" : LEAF,
        2,
      );
      ctx.restore();
      pen.line(
        [
          [lx, ly - s, 1],
          [lx + s * 0.8, ly + s * 0.5],
          [lx, ly + s * 1.5],
          [lx - s * 0.8, ly + s * 0.5],
        ],
        { w: 1.4, closed: true, color: "#5a3a1c", wob: 0.3, step: 3 },
      );
      leaves.push([cx + lx, gy - 18 * k + ly]);
    }
    yield;
  }
  ctx.restore();
}

export const grey = {
  id: "grey",
  *paint(W, H, wide, res) {
    const S = hills(W, H, wide);
    const colour = plate(W, H, res);
    yield* paintLand(colour.ctx, createPen(colour.ctx, 2203), W, H, S);
    yield;
    // The same world, before
    const base = plate(W, H, res);
    const b = base.ctx;
    yield* inBands(b, W, H, () => {
      b.drawImage(colour.canvas, 0, 0, W, H);
      b.globalCompositeOperation = "saturation";
      b.fillStyle = "#808080";
      b.fillRect(0, 0, W, H);
      b.globalCompositeOperation = "multiply";
      b.fillStyle = "#8d868c";
      b.fillRect(0, 0, W, H);
    });
    const leaves = [];
    yield* paintTree(b, createPen(b, 2311), S, leaves);
    yield* paintTree(colour.ctx, createPen(colour.ctx, 2311), S, []);
    for (const c of [b, colour.ctx]) {
      const v = c.createLinearGradient(0, 0, 0, H);
      v.addColorStop(0, "rgba(10,8,14,.5)");
      v.addColorStop(0.25, "rgba(10,8,14,0)");
      v.addColorStop(0.75, "rgba(10,8,14,0)");
      v.addColorStop(1, "rgba(10,8,14,.55)");
      yield* inBands(c, W, H, () => {
        c.fillStyle = v;
        c.fillRect(0, 0, W, H);
        grain(c, 0, 0, W, H, 0.4);
      });
    }

    // Blots of colour: [x, y, radius now, radius wanted, salt]
    const MAX = 46;
    let blots = [];
    let shake = 0;
    const drop = (x, y, r, from = 0) => {
      blots.push([x, y, from, r, blots.length * 3.7 + x]);
      if (blots.length > MAX) blots.splice(6, 1);
    };
    const far = Math.max(W, H);
    const seedBlots = () => {
      blots = [];
      drop(S.cx, S.gy, far * 0.46);
      drop(S.cx - W * 0.13, S.gy + H * 0.13, far * 0.2);
      drop(S.cx + W * 0.15, S.gy - H * 0.24, far * 0.19);
    };
    let last = [0, 0];

    const blotPath = (g, [x, y, r, , salt], t) => {
      const n = Math.round(clamp(r * 0.62, 40, 260));
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const u = Math.cos(a);
        const v = Math.sin(a);
        const f =
          0.84 +
          0.22 * noise(u * 1.8 + v * 1.1 + salt) +
          0.12 * noise(u * 5.3 - v * 4.1 + salt * 1.3 + t * 0.05) +
          0.06 * noise(u * 17 + v * 15 + salt) +
          0.022 * noise(u * 46 - v * 41 + salt);
        const px = x + u * r * f;
        const py = y + v * r * f;
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      }
      g.closePath();
    };

    const motes = Array.from({ length: wide ? 26 : 14 }, (_, i) => ({
      s: i * 7.7,
      p: (i * 0.137) % 1,
    }));

    return {
      base: base.canvas,
      start(still) {
        seedBlots();
        if (still) for (const q of blots) q[2] = q[3];
      },
      poke(x, y) {
        shake = 1;
        drop(x, y, 150 * S.k + 60);
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * TAU;
          const d = 110 * S.k + Math.random() * 130 * S.k;
          drop(
            x + Math.cos(a) * d,
            y + Math.sin(a) * d,
            16 + Math.random() * 40,
          );
        }
      },
      move(x, y) {
        if (Math.hypot(x - last[0], y - last[1]) < 34) return;
        last = [x, y];
        drop(x, y, 40 + 34 * S.k * Math.random(), 6);
      },
      live(g, t, dt, still, age) {
        shake = Math.max(0, shake - dt * 1.4);
        blots.forEach((q, i) => {
          if (still) {
            q[2] = q[3];
            return;
          }
          // The first ones wait for the world to arrive, then run
          if (i < 3 && age < 0.9 + i * 0.5) return;
          q[2] += (q[3] - q[2]) * (1 - Math.exp(-(i < 3 ? 0.85 : 4) * dt));
        });
        // All stains are one shape. Its edge is drawn first, so the colour
        // covers whatever part of the edge runs through another stain.
        g.save();
        g.beginPath();
        for (const q of blots) if (q[2] > 1) blotPath(g, q, t);
        g.lineJoin = "round";
        for (const [w, a, c] of [
          [15, 0.2, "#cfe0c8"],
          [5, 0.75, "#0f2c33"],
        ]) {
          g.globalAlpha = a;
          g.lineWidth = w;
          g.strokeStyle = c;
          g.stroke();
        }
        g.globalAlpha = 1;
        g.clip();
        g.drawImage(colour.canvas, 0, 0, W, H);
        g.restore();

        g.save();
        g.globalCompositeOperation = "screen";
        const beat = still ? 0.6 : 0.55 + 0.2 * Math.sin(t * 1.3) + shake * 0.5;
        radialAt(
          g,
          S.cx,
          S.gy - 230 * S.k,
          330 * S.k * (1 + shake * 0.2),
          beat,
        );
        g.fillStyle = "#fff2c0";
        for (const m of motes) {
          const p = still ? m.p : (m.p + t * 0.045) % 1;
          const [lx, ly] = leaves[Math.floor(m.s * 13) % leaves.length];
          const x = lx + noise(m.s + p * 3) * 130 * S.k * easeOut(p);
          const y = ly - p * 230 * S.k + noise(m.s * 2 + p * 5) * 26;
          g.globalAlpha = 0.85 * Math.sin(p * Math.PI);
          g.beginPath();
          g.arc(x, y, (1.4 + (m.s % 1.7)) * S.k + 0.5, 0, TAU);
          g.fill();
        }
        g.restore();
      },
    };
  },
};

const radialAt = (g, x, y, r, a) => {
  const f = g.createRadialGradient(x, y, 4, x, y, r);
  f.addColorStop(0, `rgba(255,224,150,${0.34 * a})`);
  f.addColorStop(0.5, `rgba(255,206,120,${0.13 * a})`);
  f.addColorStop(1, "rgba(255,200,110,0)");
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};
