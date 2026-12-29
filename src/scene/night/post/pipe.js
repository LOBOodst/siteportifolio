import { smoothstep } from "../../math";
import { createPen, ellipse, sample } from "../ink";
import { NIGHT as C } from "../room";
import { pool } from "../timber";

/*
  The mail pipe. It is drawn once, straight, then laid along a curve in thin
  slices. Each slice can be wider than the last, so a letter shows as a lump
  that travels down the pipe.
*/

const PAD = 18;

/** The straight pipe: `len` long, `r` in radius, with its joints and repairs. */
export const pipeSkin = (len, r, res, seed = 5) => {
  const W = (r + PAD) * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(W * res);
  canvas.height = Math.ceil(len * res);
  const ctx = canvas.getContext("2d");
  ctx.scale(res, res);
  ctx.translate(W / 2, 0);
  const pen = createPen(ctx, seed);
  const side = (d) => {
    const l = [];
    for (let y = -20; y <= len + 20; y += 34)
      l.push([d * (r + (pen.r() - 0.5) * 2.4), y]);
    return l;
  };
  const body = pen.shape([...side(-1), ...side(1).reverse()], {
    fill: "#50625a",
    w: 3.4,
    edge: 0,
    blotch: 0.2,
    step: 12,
  });
  pool(pen, body, { a: 0.85, width: r * 0.8 });
  pen.hatch(body, {
    gap: 6,
    len: 20,
    angle: 1.25,
    alpha: 0.55,
    d: (x) => (x > r * 0.25 ? 0.9 : 0.04),
  });
  pen.inside(body, () => {
    // Green where the damp got in
    for (let i = 0; i < len / 70; i++) {
      const x = (pen.r() - 0.5) * r * 1.6;
      const y = pen.r() * len;
      ctx.globalAlpha = 0.3;
      pen.dot(x, y, 4 + pen.r() * 8, pen.r() < 0.6 ? "#7d9a80" : "#7a4b2c");
      ctx.globalAlpha = 1;
    }
    for (const [x, w, a] of [
      [-0.52, 4, 0.5],
      [-0.7, 1.6, 0.35],
    ]) {
      let y = 6;
      while (y < len) {
        const l = 40 + pen.r() * 90;
        pen.line(
          [
            [x * r, y],
            [x * r + 1, y + l * 0.5],
            [x * r, y + l],
          ],
          { w, color: "#c4cfb8", alpha: a, taper: 0.25 },
        );
        y += l + 14 + pen.r() * 20;
      }
    }
  });
  // Joints, with their bolts
  for (
    let y = len * 0.13, i = 0;
    y < len - r * 2.4;
    y += 128 + pen.r() * 60, i++
  ) {
    const c = pen.shape(
      [
        [-r - 7, y, 1],
        [r + 7, y - 2, 1],
        [r + 7, y + 17, 1],
        [-r - 7, y + 18, 1],
      ],
      { fill: "#80602f", w: 2.6, edge: 0.4 },
    );
    pen.hatch(c, {
      gap: 5,
      len: 9,
      alpha: 0.5,
      d: (x) => (x > r * 0.3 ? 1 : 0),
    });
    pen.line(
      [
        [-r - 3, y + 4],
        [r * 0.2, y + 3],
      ],
      { w: 1.5, color: "#e2c078", alpha: 0.7 },
    );
    for (const o of [-0.72, 0, 0.72]) {
      pen.dot(o * r, y + 9, 3.3);
      pen.dot(o * r - 0.6, y + 8.4, 1.8, "#cda25a");
    }
    if (i !== 1) continue;
    // Bandaged, like everything in this house
    const py = y + 42;
    pen.patch(
      [
        [-r - 5, py, 1],
        [r * 0.5, py - 4, 1],
        [r * 0.62, py + 40, 1],
        [-r - 5, py + 44, 1],
      ],
      { fill: C.blood, ink2: C.bone, print: "dots", w: 2.2 },
    );
    pen.stitches(
      [
        [-r - 2, py + 1],
        [r * 0.5, py - 2],
        [r * 0.6, py + 39],
        [-r - 2, py + 42],
      ],
      { gap: 9, len: 10, color: "#d9c79c" },
    );
  }
  return { canvas, W, len, r, res };
};

/** The brass lip, seen a little from below. */
export const pipeLip = (r, res) => {
  const rx = r * 1.62;
  const ry = rx * 0.46;
  const W = rx * 2 + 24;
  const H = ry * 2 + 24;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(W * res);
  canvas.height = Math.ceil(H * res);
  const ctx = canvas.getContext("2d");
  ctx.scale(res, res);
  ctx.translate(W / 2, H / 2);
  const pen = createPen(ctx, 8);
  pen.shape(ellipse(0, 0, rx, ry, 14), { fill: "#92703a", w: 3.2, step: 4 });
  pen.line(ellipse(0, 0, rx - 4, ry - 3.4, 14).slice(6, 13), {
    w: 2.2,
    color: "#eccf8c",
    alpha: 0.8,
  });
  pen.shape(ellipse(0, 1, rx * 0.8, ry * 0.7, 14), {
    fill: "#0a0607",
    w: 2.6,
    blotch: 0,
    step: 4,
  });
  return { canvas, W, H, rx, ry };
};

/** Turns corners into evenly spaced slices with a direction each. */
export const pipeRoute = (pts, step = 3) => {
  const l = sample(pts, false, step);
  const out = [];
  let s = 0;
  for (let i = 0; i < l.length; i++) {
    const a = l[Math.max(0, i - 2)];
    const b = l[Math.min(l.length - 1, i + 2)];
    if (i) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    out.push({
      x: l[i][0],
      y: l[i][1],
      a: Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2,
      s,
    });
  }
  return { at: out, len: s };
};

/** `lumps` are distances along the route where something is passing. */
export const drawPipe = (g, skin, route, lumps, shake = 0) => {
  const { at, len } = route;
  const { canvas, W, res } = skin;
  for (let i = 0; i < at.length - 1; i++) {
    const p = at[i];
    const h = at[i + 1].s - p.s;
    let k = 1 + 0.5 * smoothstep((p.s - len + skin.r * 2) / (skin.r * 2)) ** 2;
    for (const at of lumps) {
      const u = (p.s - at) / (skin.r * 0.95);
      k +=
        0.5 * Math.exp(-u * u) - 0.09 * Math.exp(-((Math.abs(u) - 2.1) ** 2));
    }
    const src = Math.min(p.s, skin.len - h - 1);
    g.save();
    g.translate(p.x + shake * Math.sin(p.s * 0.045), p.y);
    g.rotate(p.a);
    g.scale(k, 1);
    g.drawImage(
      canvas,
      0,
      src * res,
      canvas.width,
      (h + 1.4) * res,
      -W / 2,
      -0.7,
      W,
      h + 1.4,
    );
    g.restore();
  }
};
