import { clamp, lerp, noise, rng, TAU } from "../math";

/*
  A nervous dip pen for canvas.

  Everything on the night side is drawn with it: lines are filled ribbons whose
  width follows "pressure", they drift off course a little, taper at the ends,
  and overshoot. Points are [x, y] or [x, y, 1], where 1 marks a hard corner.
*/

export const INK = "#0d0a0c";

/** Samples a list of points into a dense polyline, smooth except at corners. */
export const sample = (pts, closed = false, step = 7) => {
  const n = pts.length;
  if (n < 2) return pts.map((p) => [p[0], p[1]]);
  const out = [];
  const at = (i) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p1 = at(i);
    const p2 = at(i + 1);
    const p0 = p1[2] ? p1 : at(i - 1);
    const p3 = p2[2] ? p2 : at(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.round(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) =>
        0.5 *
        (2 * b +
          (c - a) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
};

export const trace = (ctx, line, closed = true) => {
  ctx.beginPath();
  for (let i = 0; i < line.length; i++) {
    if (i) ctx.lineTo(line[i][0], line[i][1]);
    else ctx.moveTo(line[i][0], line[i][1]);
  }
  if (closed) ctx.closePath();
};

export const bounds = (line) => {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  for (const [x, y] of line) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
};

export const ellipse = (cx, cy, rx, ry, n = 10, rot = 0) => {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    pts.push([
      cx + x * Math.cos(rot) - y * Math.sin(rot),
      cy + x * Math.sin(rot) + y * Math.cos(rot),
    ]);
  }
  return pts;
};

export const createPen = (ctx, seed = 1) => {
  const r = rng(seed);
  let salt = seed * 13.37;

  /** One pen line. */
  const line = (
    pts,
    {
      w = 2.2,
      color = INK,
      alpha = 1,
      wob = 1.1,
      taper = 0.16,
      closed = false,
      step = 6,
      raw = false,
    } = {},
  ) => {
    const l = raw ? pts : sample(pts, closed, step);
    const n = l.length;
    if (n < 2) return;
    salt += 7.31;
    const s0 = salt;
    let total = 0;
    const acc = [0];
    for (let i = 1; i < n; i++) {
      total += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
      acc.push(total);
    }
    if (total < 0.5) return;
    const left = [];
    const right = [];
    for (let i = 0; i < n; i++) {
      const a = l[Math.max(0, i - 1)];
      const b = l[Math.min(n - 1, i + 1)];
      let dx = b[0] - a[0];
      let dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1;
      dx /= d;
      dy /= d;
      const s = acc[i];
      const off =
        wob * (noise(s * 0.021 + s0) + 0.45 * noise(s * 0.083 + s0 * 1.7));
      let press = 0.78 + 0.42 * noise(s * 0.017 + s0 * 2.3);
      if (!closed && taper > 0) {
        const e = Math.max(4, total * taper);
        press *= clamp(0.22 + (s / e) * 0.78, 0, 1);
        press *= clamp(0.12 + ((total - s) / e) * 0.88, 0, 1);
      }
      const hw = (w * Math.max(0.16, press)) / 2;
      const x = l[i][0] - dy * off;
      const y = l[i][1] + dx * off;
      left.push([x - dy * hw, y + dx * hw]);
      right.push([x + dy * hw, y - dx * hw]);
    }
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (let i = 1; i < n; i++) ctx.lineTo(left[i][0], left[i][1]);
    if (closed) {
      ctx.closePath();
      ctx.moveTo(right[0][0], right[0][1]);
      for (let i = 1; i < n; i++) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fill("evenodd");
    } else {
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha /= alpha || 1;
  };

  /** Runs `fn` clipped to a polyline. */
  const inside = (poly, fn) => {
    ctx.save();
    trace(ctx, poly);
    ctx.clip();
    fn(bounds(poly));
    ctx.restore();
  };

  /** Broken parallel strokes. `d(x, y)` returns how dense they are, 0..1. */
  const hatch = (
    poly,
    {
      angle = 0.9,
      gap = 7,
      w = 1.2,
      color = INK,
      alpha = 0.7,
      len = 34,
      d = null,
      wob = 0.8,
    } = {},
  ) => {
    inside(poly, (b) => {
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const R = Math.hypot(b.w, b.h) / 2 + 10;
      const mx = (b.x0 + b.x1) / 2;
      const my = (b.y0 + b.y1) / 2;
      for (let v = -R; v < R; v += gap * (0.7 + r() * 0.6)) {
        let u = -R + r() * len;
        while (u < R) {
          const L = len * (0.5 + r());
          const px = mx + ca * (u + L / 2) - sa * v;
          const py = my + sa * (u + L / 2) + ca * v;
          const dens = d ? d(px, py) : 1;
          if (
            r() < dens &&
            px > b.x0 - L &&
            px < b.x1 + L &&
            py > b.y0 - L &&
            py < b.y1 + L
          ) {
            const j = (r() - 0.5) * 0.12;
            const cj = Math.cos(angle + j);
            const sj = Math.sin(angle + j);
            line(
              [
                [px - (cj * L) / 2, py - (sj * L) / 2],
                [px + (cj * L) / 2, py + (sj * L) / 2],
              ],
              { w, color, alpha: alpha * (0.6 + r() * 0.4), wob, taper: 0.4 },
            );
          }
          u += L * (0.9 + r() * 0.5);
        }
      }
    });
  };

  /** Colour laid down like a wash: uneven, darker where it pooled at the edge. */
  const wash = (
    poly,
    color,
    { edge = 0.32, blotch = 0.14, dark = INK } = {},
  ) => {
    trace(ctx, poly);
    ctx.fillStyle = color;
    ctx.fill();
    inside(poly, (b) => {
      const n = blotch ? 5 : 0;
      for (let i = 0; i < n; i++) {
        const x = lerp(b.x0, b.x1, r());
        const y = lerp(b.y0, b.y1, r());
        const rad = (0.25 + r() * 0.45) * Math.max(b.w, b.h);
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        const c = i % 2 ? "255,240,205" : "8,4,10";
        g.addColorStop(0, `rgba(${c},${blotch * (i % 2 ? 0.55 : 1.1)})`);
        g.addColorStop(0.8, `rgba(${c},${blotch * 0.4})`);
        g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(b.x0, b.y0, b.w, b.h);
      }
      if (edge) {
        ctx.strokeStyle = dark;
        ctx.lineJoin = "round";
        const m = Math.min(b.w, b.h);
        for (const [lw, a] of [
          [0.34, 0.3],
          [0.17, 0.42],
          [0.07, 0.6],
        ]) {
          trace(ctx, poly);
          ctx.globalAlpha = edge * a;
          ctx.lineWidth = Math.min(46, m * lw);
          ctx.stroke();
        }
      }
    });
  };

  /** A filled, inked shape. The colour sits slightly off its outline. */
  const shape = (
    pts,
    {
      fill = null,
      w = 2.6,
      ink = INK,
      wob = 1.2,
      off = 1.2,
      edge = 0.32,
      blotch = 0.14,
      step = 7,
      again = 0.35,
      closed = true,
    } = {},
  ) => {
    const poly = sample(pts, closed, step);
    if (fill) {
      ctx.save();
      ctx.translate((r() - 0.3) * off, (r() - 0.4) * off);
      wash(poly, fill, { edge, blotch });
      ctx.restore();
    }
    if (w) {
      line(poly, { w, color: ink, wob, closed, raw: true });
      // The pen goes over it a second time, not quite in the same place.
      if (again) {
        line(poly, {
          w: w * 0.45,
          color: ink,
          wob: wob * 2.1,
          closed,
          raw: true,
          alpha: again,
        });
      }
    }
    return poly;
  };

  /** Thread sewn across a seam. */
  const stitches = (
    pts,
    {
      gap = 13,
      len = 11,
      w = 1.7,
      color = "#cdbf9b",
      slant = 0.35,
      holes = true,
      cross = 0,
      closed = false,
    } = {},
  ) => {
    const l = sample(pts, closed, 3);
    let acc = gap * 0.5;
    for (let i = 1; i < l.length; i++) {
      const dx = l[i][0] - l[i - 1][0];
      const dy = l[i][1] - l[i - 1][1];
      const d = Math.hypot(dx, dy) || 1;
      acc += d;
      if (acc < gap) continue;
      acc = (r() - 0.5) * gap * 0.35;
      const a = Math.atan2(dy, dx) + Math.PI / 2 + slant + (r() - 0.5) * 0.4;
      const h = (len * (0.8 + r() * 0.5)) / 2;
      const [x, y] = l[i];
      const ends = [
        [x - Math.cos(a) * h, y - Math.sin(a) * h],
        [x + Math.cos(a) * h, y + Math.sin(a) * h],
      ];
      line(
        [
          [ends[0][0] + 1, ends[0][1] + 1.6],
          [ends[1][0] + 1, ends[1][1] + 1.6],
        ],
        {
          w: w * 1.1,
          color: INK,
          alpha: 0.5,
          wob: 0.3,
          taper: 0,
        },
      );
      if (holes) {
        ctx.fillStyle = INK;
        for (const e of ends) {
          ctx.beginPath();
          ctx.arc(e[0], e[1], w * 0.8, 0, TAU);
          ctx.fill();
        }
      }
      line(ends, { w, color, wob: 0.4, taper: 0.1 });
      if (r() < cross) {
        const b = a + 1.2;
        line(
          [
            [x - Math.cos(b) * h, y - Math.sin(b) * h],
            [x + Math.cos(b) * h, y + Math.sin(b) * h],
          ],
          { w, color, wob: 0.4, taper: 0.1 },
        );
      }
    }
  };

  /** A scrap of printed cloth, frayed and sewn down. */
  const patch = (
    pts,
    {
      fill = "#7a2a2c",
      print = "stripe",
      ink2 = "#c9a65a",
      angle = 0.3,
      w = 2,
    } = {},
  ) => {
    const poly = shape(pts, { fill, w, edge: 0.3 });
    inside(poly, (b) => {
      const cx = (b.x0 + b.x1) / 2;
      const cy = (b.y0 + b.y1) / 2;
      const R = Math.hypot(b.w, b.h) / 2;
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      if (print === "dots") {
        for (let y = -R; y < R; y += 9)
          for (let x = -R; x < R; x += 9) {
            ctx.fillStyle = ink2;
            ctx.globalAlpha = 0.75;
            ctx.beginPath();
            ctx.arc(
              x + (Math.round(y / 9) % 2 ? 4.5 : 0) + r(),
              y + r(),
              1.5 + r() * 0.8,
              0,
              TAU,
            );
            ctx.fill();
          }
      } else {
        for (let v = -R; v < R; v += 9) {
          line(
            [
              [-R, v],
              [R, v],
            ],
            { w: 3, color: ink2, alpha: 0.65, taper: 0, wob: 1 },
          );
          if (print === "plaid")
            line(
              [
                [v, -R],
                [v, R],
              ],
              { w: 2, color: ink2, alpha: 0.45, taper: 0, wob: 1 },
            );
        }
      }
      ctx.globalAlpha = 1;
    });
    return poly;
  };

  const dot = (x, y, rad, color = INK) => {
    ctx.fillStyle = color;
    trace(
      ctx,
      sample(
        ellipse(
          x,
          y,
          rad * (0.9 + r() * 0.2),
          rad * (0.9 + r() * 0.2),
          7,
          r() * 3,
        ),
        true,
        2,
      ),
    );
    ctx.fill();
  };

  return { ctx, r, line, shape, wash, hatch, inside, stitches, patch, dot };
};

/** Paper tooth: a tile of soft noise multiplied over finished artwork. */
let grainTile = null;
export const grain = (ctx, x, y, w, h, alpha = 0.5) => {
  if (!grainTile) {
    grainTile = document.createElement("canvas");
    grainTile.width = 220;
    grainTile.height = 220;
    const g = grainTile.getContext("2d");
    const img = g.createImageData(220, 220);
    const r = rng(99);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = r();
      const c = v > 0.5 ? 255 : 0;
      img.data[i] = c;
      img.data[i + 1] = c;
      img.data[i + 2] = c;
      img.data[i + 3] = Math.abs(v - 0.5) ** 2 * 170;
    }
    g.putImageData(img, 0, 0);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ctx.createPattern(grainTile, "repeat");
  ctx.fillRect(x, y, w, h);
  ctx.restore();
};

/**
 * Lays `wash` over a whole drawing a band at a time, for paintings made in
 * slices: without a graphics card one big wash takes as long as a hundred
 * strokes. Bands end on whole pixels, so they leave no seam.
 */
export function* inBands(ctx, w, h, wash) {
  const k = ctx.getTransform().d;
  const n = Math.ceil((w * h * k * k) / 6e5);
  const edge = (i) => Math.round((i / n) * h * k) / k;
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-1, edge(i), w + 2, edge(i + 1) - edge(i) + (i === n - 1 ? 1 : 0));
    ctx.clip();
    wash();
    ctx.restore();
    yield;
  }
}
