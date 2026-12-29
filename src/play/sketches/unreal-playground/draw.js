import { clamp, lerp, noise, TAU } from "../../../scene/math";
import { suitPath } from "../../../scene/shapes";
import { G } from "./art";
import { BALL, px, py, railX } from "./range";

/* Everything that moves on the range. Nothing here allocates while it runs. */

export const FONT = '"Kreon Variable", Kreon, Georgia, serif';
export const DISPLAY = "Amarante, Georgia, serif";

/** Text with an ink halo, readable over any part of the drawing. */
export const label = (
  ctx,
  str,
  x,
  y,
  {
    size = 17,
    color = "#f7f3ee",
    align = "left",
    face = FONT,
    weight = 600,
    alpha = 1,
    halo = 5,
  } = {},
) => {
  ctx.globalAlpha = alpha;
  ctx.font = `${face === DISPLAY ? 400 : weight} ${size}px ${face}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  if (halo) {
    ctx.strokeStyle = "rgba(16,10,13,0.92)";
    ctx.lineWidth = halo;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.globalAlpha = 1;
};

/** Adds one pen stroke to the current path: thin at the ends, a little bent. */
export const stroke = (ctx, ax, ay, bx, by, w, seed = 0) => {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const off = noise(seed * 7.7 + 0.3) * Math.min(w * 0.9, d * 0.05);
  const mx = (ax + bx) / 2 + nx * off;
  const my = (ay + by) / 2 + ny * off;
  const over = w * 0.35;
  const x0 = ax - (dx / d) * over;
  const y0 = ay - (dy / d) * over;
  const x1 = bx + (dx / d) * over;
  const y1 = by + (dy / d) * over;
  const e = w * 0.3;
  const m = w * 0.72;
  ctx.moveTo(x0 + nx * e, y0 + ny * e);
  ctx.quadraticCurveTo(mx + nx * m, my + ny * m, x1 + nx * e, y1 + ny * e);
  ctx.lineTo(x1 - nx * e, y1 - ny * e);
  ctx.quadraticCurveTo(mx - nx * m, my - ny * m, x0 - nx * e, y0 - ny * e);
  ctx.closePath();
};

/* ------------------------------------------------------------- the blocks */

const FACES = [
  [0, 1, 2, 3, 0, 0, -1], // front
  [5, 4, 7, 6, 0, 0, 1], // back
  [4, 0, 3, 7, -1, 0, 0], // left
  [1, 5, 6, 2, 1, 0, 0], // right
  [4, 5, 1, 0, 0, 1, 0], // top
  [3, 2, 6, 7, 0, -1, 0], // bottom
];
const CX = [-1, 1, 1, -1, -1, 1, 1, -1];
const CY = [1, 1, -1, -1, 1, 1, -1, -1];
const CZ = [-1, -1, -1, -1, 1, 1, 1, 1];
const vx = new Float32Array(8);
const vy = new Float32Array(8);
const m = new Float32Array(9);

/** Rotation: roll by `turn` around the horizontal axis facing `axis`, after `yaw`. */
const orient = (axis, turn, yaw) => {
  const ca = Math.cos(axis);
  const sa = Math.sin(axis);
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const cy = Math.cos(yaw - axis);
  const sy = Math.sin(yaw - axis);
  // Rx(turn) * Ry(yaw - axis)
  const a00 = cy;
  const a02 = sy;
  const a10 = st * sy;
  const a11 = ct;
  const a12 = -st * cy;
  const a20 = -ct * sy;
  const a21 = st;
  const a22 = ct * cy;
  // Ry(axis) * that
  m[0] = ca * a00 + sa * a20;
  m[1] = sa * a21;
  m[2] = ca * a02 + sa * a22;
  m[3] = a10;
  m[4] = a11;
  m[5] = a12;
  m[6] = -sa * a00 + ca * a20;
  m[7] = ca * a21;
  m[8] = -sa * a02 + ca * a22;
};

export const shadow = (ctx, L, x, z, r, y = 0) => {
  const s = L.f / z;
  const k = clamp(1 - y * 0.12, 0.25, 1);
  ctx.globalAlpha = 0.42 * k;
  ctx.fillStyle = "#0c070b";
  ctx.beginPath();
  ctx.ellipse(
    px(L, x, z) - r * s * 0.12,
    py(L, 0, z),
    r * s * (1.5 - k * 0.3),
    r * s * 0.24,
    0,
    0,
    TAU,
  );
  ctx.fill();
  ctx.globalAlpha = 1;
};

/** A blue toy block, solid and turning in 3D, with a card suit on each face. */
export const drawBlock = (ctx, L, t, b, glow = 0) => {
  const up = t.up;
  if (up <= 0.02) return;
  const cx = t.rail && !b.loose ? railX(t) : b.x;
  const wide = 1 + clamp((1 - up) * 0.5, -0.3, 0.5);
  const h = b.s / 2;
  const lift =
    h * (Math.abs(Math.cos(b.turn)) + Math.abs(Math.sin(b.turn))) * up;
  const cy = b.y * up + lift;
  orient(b.axis, b.turn, b.yaw);
  for (let i = 0; i < 8; i++) {
    const lx = CX[i] * h * wide;
    const ly = CY[i] * h;
    const lz = CZ[i] * h * wide;
    const z = b.z + m[6] * lx + m[7] * ly + m[8] * lz;
    vx[i] = px(L, cx + m[0] * lx + m[1] * ly + m[2] * lz, z);
    vy[i] = py(L, cy + (m[3] * lx + m[4] * ly + m[5] * lz) * up, z);
  }
  const s = L.f / b.z;
  const w = clamp(s * 0.052, 1, 4);
  for (let i = 0; i < 6; i++) {
    const F = FACES[i];
    const [a, q, c, d] = F;
    // Screen-space winding tells which faces look at us.
    const area =
      (vx[q] - vx[a]) * (vy[d] - vy[a]) - (vy[q] - vy[a]) * (vx[d] - vx[a]);
    if (area <= 0) continue;
    const nx = m[0] * F[4] + m[1] * F[5] + m[2] * F[6];
    const ny = m[3] * F[4] + m[4] * F[5] + m[5] * F[6];
    const lit = clamp(0.42 + ny * 0.5 + nx * 0.22);
    ctx.beginPath();
    ctx.moveTo(vx[a], vy[a]);
    ctx.lineTo(vx[q], vy[q]);
    ctx.lineTo(vx[c], vy[c]);
    ctx.lineTo(vx[d], vy[d]);
    ctx.closePath();
    ctx.fillStyle = lit > 0.72 ? G.blueLight : lit > 0.38 ? G.blue : G.blueDark;
    ctx.fill();
    // The face as a unit square: grain, shade and the painted suit
    ctx.save();
    ctx.transform(
      vx[q] - vx[a],
      vy[q] - vy[a],
      vx[d] - vx[a],
      vy[d] - vy[a],
      vx[a],
      vy[a],
    );
    ctx.fillStyle = "rgba(12,10,26,0.3)";
    ctx.beginPath();
    for (let j = 0; j < 5; j++)
      stroke(ctx, 0.06, 0.62 + j * 0.085, 0.95, 0.6 + j * 0.09, 0.03, j + i);
    ctx.fill();
    ctx.beginPath();
    suitPath(ctx, i, 0.5, 0.48, 0.25);
    ctx.fillStyle = "rgba(20,12,24,0.55)";
    ctx.fill();
    ctx.beginPath();
    suitPath(ctx, i, 0.48, 0.46, 0.25);
    ctx.fillStyle = i % 2 ? "#e8dcbd" : "#d9cfb4";
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    stroke(ctx, vx[a], vy[a], vx[q], vy[q], w, i + 1);
    stroke(ctx, vx[q], vy[q], vx[c], vy[c], w, i + 2);
    stroke(ctx, vx[c], vy[c], vx[d], vy[d], w * 1.15, i + 3);
    stroke(ctx, vx[d], vy[d], vx[a], vy[a], w, i + 4);
    ctx.fillStyle = G.ink;
    ctx.fill();
    if (glow > 0.02) {
      ctx.strokeStyle = `rgba(238,122,116,${0.85 * glow})`;
      ctx.lineWidth = w * 0.7;
      ctx.beginPath();
      ctx.moveTo(vx[a], vy[a]);
      ctx.lineTo(vx[q], vy[q]);
      ctx.lineTo(vx[c], vy[c]);
      ctx.lineTo(vx[d], vy[d]);
      ctx.closePath();
      ctx.stroke();
    }
  }
};

/** The little cart under the moving block. */
export const drawCart = (ctx, L, t) => {
  if (t.up <= 0.02) return;
  const x = railX(t);
  const z = 24;
  const s = (L.f / z) * Math.min(1, t.up);
  const cx = px(L, x, z);
  const cy = py(L, 0, z);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#6c4658";
  ctx.beginPath();
  ctx.moveTo(-1.15 * s, -0.55 * s);
  ctx.lineTo(1.12 * s, -0.58 * s);
  ctx.lineTo(1.05 * s, -0.22 * s);
  ctx.lineTo(-1.08 * s, -0.2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  stroke(ctx, -1.15 * s, -0.55 * s, 1.12 * s, -0.58 * s, 0.07 * s, 1);
  stroke(ctx, 1.12 * s, -0.58 * s, 1.05 * s, -0.22 * s, 0.07 * s, 2);
  stroke(ctx, 1.05 * s, -0.22 * s, -1.08 * s, -0.2 * s, 0.07 * s, 3);
  stroke(ctx, -1.08 * s, -0.2 * s, -1.15 * s, -0.55 * s, 0.07 * s, 4);
  ctx.fillStyle = G.ink;
  ctx.fill();
  const a = -x / 0.24;
  for (const k of [-0.7, 0.7]) {
    ctx.fillStyle = G.ink;
    ctx.beginPath();
    ctx.arc(k * s, -0.16 * s, 0.26 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#c1923a";
    ctx.beginPath();
    ctx.arc(k * s, -0.16 * s, 0.19 * s, 0, TAU);
    ctx.fill();
    ctx.fillStyle = G.ink;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      const c = Math.cos(a + (i * Math.PI) / 2) * 0.18 * s;
      const d = Math.sin(a + (i * Math.PI) / 2) * 0.18 * s;
      stroke(
        ctx,
        k * s - c,
        -0.16 * s - d,
        k * s + c,
        -0.16 * s + d,
        0.06 * s,
        i,
      );
    }
    ctx.fill();
  }
  ctx.restore();
};

/* -------------------------------------------------- ribbons through space */

const N = 200;
const rx = new Float32Array(N * 2);
const ry = new Float32Array(N * 2);

/**
 * Fills a ribbon through world points i0..i1. It gets thinner with distance,
 * which is what tells the eye that the line goes away from it.
 */
const ribbon = (ctx, L, X, Y, Z, i0, i1, wid, extra, lo) => {
  const n = i1 - i0 + 1;
  if (n < 2) return;
  for (let i = 0; i < n; i++) {
    const j = i0 + i;
    const a = Math.max(i0, j - 1);
    const b = Math.min(i1, j + 1);
    const dx = px(L, X[b], Z[b]) - px(L, X[a], Z[a]);
    const dy = py(L, Y[b], Z[b]) - py(L, Y[a], Z[a]);
    const d = Math.hypot(dx, dy) || 1;
    const hw = clamp((wid * L.f) / Z[j], lo, lo * 3.4) / 2 + extra;
    const x = px(L, X[j], Z[j]);
    const y = py(L, Y[j], Z[j]);
    rx[i] = x - (dy / d) * hw;
    ry[i] = y + (dx / d) * hw;
    rx[N + i] = x + (dy / d) * hw;
    ry[N + i] = y - (dx / d) * hw;
  }
  ctx.moveTo(rx[0], ry[0]);
  for (let i = 1; i < n; i++) ctx.lineTo(rx[i], ry[i]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(rx[N + i], ry[N + i]);
  ctx.closePath();
};

/** A short thick line as a polygon, so many of them fill in one go. */
const segment = (ctx, x0, y0, x1, y1, w) => {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1;
  const ux = ((x1 - x0) / d) * 0.6;
  const uy = ((y1 - y0) / d) * 0.6;
  const nx = (-(y1 - y0) / d) * w * 0.5;
  const ny = ((x1 - x0) / d) * w * 0.5;
  ctx.moveTo(x0 + nx - ux, y0 + ny - uy);
  ctx.lineTo(x1 + nx + ux, y1 + ny + uy);
  ctx.lineTo(x1 - nx + ux, y1 - ny + uy);
  ctx.lineTo(x0 - nx - ux, y0 - ny - uy);
  ctx.closePath();
};

/** The predicted arc: pale dashes, even on screen, that crawl along the path. */
export const drawArc = (ctx, L, arc, shown, crawl, hot, thin = 1) => {
  const n = Math.floor(arc.n * shown);
  if (n < 3) return;
  const on = 13 * thin;
  const gap = 9 * thin;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    let x0 = px(L, arc.x[1], arc.z[1]);
    let y0 = py(L, arc.y[1], arc.z[1]);
    let run0 = ((crawl * thin) % (on + gap)) - on - gap;
    for (let i = 2; i < n; i++) {
      const x1 = px(L, arc.x[i], arc.z[i]);
      const y1 = py(L, arc.y[i], arc.z[i]);
      const d = Math.hypot(x1 - x0, y1 - y0);
      const w =
        clamp((0.055 * L.f) / arc.z[i], 2.3 * thin, 5.5 * thin) +
        (pass ? 0 : 2.8 * thin);
      // Every dash that overlaps this piece of the path
      while (run0 < d) {
        const a = Math.max(0, run0);
        const b = Math.min(d, run0 + on);
        if (b > a && d > 0.001)
          segment(
            ctx,
            x0 + ((x1 - x0) * a) / d,
            y0 + ((y1 - y0) * a) / d,
            x0 + ((x1 - x0) * b) / d,
            y0 + ((y1 - y0) * b) / d,
            w,
          );
        if (run0 + on + gap > d) break;
        run0 += on + gap;
      }
      run0 -= d;
      x0 = x1;
      y0 = y1;
    }
    ctx.fillStyle = pass ? (hot ? "#ff9a8c" : "#bfe0ff") : "rgba(16,10,18,0.8)";
    ctx.fill();
  }
};

/** Where it will land: a ring on the floor, or a cross on whatever it meets. */
export const drawLanding = (ctx, L, end, hot, thin = 1) => {
  if (!end.kind || end.kind === "gone") return;
  const x = px(L, end.x, end.z);
  const y = py(L, end.y, end.z);
  const s = L.f / end.z;
  const r = Math.max(6 * thin, 0.5 * s);
  const flat = end.kind === "floor" ? 0.34 : 1;
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = i ? (hot ? "#ff7e70" : "#bfe0ff") : "rgba(16,10,18,0.85)";
    ctx.lineWidth = (i ? 2 : 4.6) * thin;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * flat, 0, 0, TAU);
    ctx.moveTo(x - r * 1.5, y);
    ctx.lineTo(x - r * 0.45, y);
    ctx.moveTo(x + r * 0.45, y);
    ctx.lineTo(x + r * 1.5, y);
    if (flat === 1) {
      ctx.moveTo(x, y - r * 1.5);
      ctx.lineTo(x, y - r * 0.45);
      ctx.moveTo(x, y + r * 0.45);
      ctx.lineTo(x, y + r * 1.5);
    }
    ctx.stroke();
  }
};

/* -------------------------------------------------- ball and its red thread */

const THREAD = 150;
export const createThread = () => ({
  on: false,
  n: 0,
  x: new Float32Array(THREAD),
  y: new Float32Array(THREAD),
  z: new Float32Array(THREAD),
  v: new Float32Array(THREAD),
  slack: 0, // seconds since it went loose
  loose: false,
});

export const threadAdd = (t, x, y, z) => {
  if (t.n >= THREAD) return;
  t.x[t.n] = x;
  t.y[t.n] = y;
  t.z[t.n] = z;
  t.v[t.n] = 0;
  t.n += 1;
};

export const threadStep = (t, dt) => {
  if (!t.loose) return;
  t.slack += dt;
  if (t.slack > 3) {
    t.on = false;
    return;
  }
  // A loose thread falls, each bit at its own pace.
  for (let i = 0; i < t.n; i++) {
    if (t.y[i] <= 0.03) continue;
    t.v[i] -= (3 + 2.4 * (1 + noise(i * 0.07 + t.x[0] * 5))) * dt;
    t.v[i] *= 0.985;
    t.y[i] = Math.max(0.03, t.y[i] + t.v[i] * dt);
    t.x[i] += noise(i * 0.09 + 9) * 0.5 * dt;
  }
};

export const drawThread = (ctx, L, t, thin = 1) => {
  if (!t.on || t.n < 2) return;
  const a = clamp((3 - t.slack) / 1.1);
  ctx.globalAlpha = a;
  ctx.beginPath();
  ribbon(ctx, L, t.x, t.y, t.z, 0, t.n - 1, 0.026, 0.9 * thin, 1.5 * thin);
  ctx.fillStyle = "rgba(18,8,12,0.7)";
  ctx.fill();
  ctx.beginPath();
  ribbon(ctx, L, t.x, t.y, t.z, 0, t.n - 1, 0.026, 0, 1.5 * thin);
  ctx.fillStyle = "#e0463d";
  ctx.fill();
  ctx.globalAlpha = 1;
};

export const drawBall = (ctx, x, y, r) => {
  ctx.fillStyle = G.ink;
  ctx.beginPath();
  ctx.arc(x, y, r + Math.max(1, r * 0.16), 0, TAU);
  ctx.fill();
  ctx.fillStyle = G.red;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(70,10,20,0.55)";
  ctx.beginPath();
  ctx.arc(x, y, r, 0.35, 2.5);
  ctx.quadraticCurveTo(x + r * 0.1, y + r * 0.35, x + r * 0.94, y + r * 0.34);
  ctx.fill();
  ctx.fillStyle = "rgba(255,228,214,0.9)";
  ctx.beginPath();
  ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.24, r * 0.15, -0.6, 0, TAU);
  ctx.fill();
};

export const ballRadius = (L, z, u) =>
  Math.max(3 * u + 0.6, BALL * 1.15 * (L.f / z));

/* ------------------------------------------------------- scraps and dust */

export const createBits = (n) => {
  const list = Array.from({ length: n }, () => ({
    life: 0,
    max: 1,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    a: 0,
    va: 0,
    s: 0,
    color: "",
    dust: false,
  }));
  let next = 0;
  return {
    add(x, y, z, vx0, vy0, vz0, s, color, max, dust, spin) {
      const p = list[next];
      next = (next + 1) % n;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx0;
      p.vy = vy0;
      p.vz = vz0;
      p.s = s;
      p.color = color;
      p.life = max;
      p.max = max;
      p.dust = dust;
      p.a = spin * 3;
      p.va = spin;
    },
    step(dt) {
      for (const p of list) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.a += p.va * dt;
        if (p.dust) {
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.vz *= 0.94;
        } else {
          p.vy -= 13 * dt;
          if (p.y < 0.03 && p.vy < 0) {
            p.y = 0.03;
            p.vy *= -0.3;
            p.vx *= 0.6;
            p.vz *= 0.6;
            p.va *= 0.4;
          }
        }
      }
    },
    draw(ctx, L) {
      for (const p of list) {
        if (p.life <= 0) continue;
        const k = p.life / p.max;
        const s = L.f / p.z;
        const x = px(L, p.x, p.z);
        const y = py(L, p.y, p.z);
        if (p.dust) {
          ctx.globalAlpha = k * 0.4;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(x, y, p.s * s * (1.7 - k), 0, TAU);
          ctx.fill();
        } else {
          ctx.globalAlpha = clamp(k * 3);
          const r = Math.max(1.6, p.s * s);
          const c = Math.cos(p.a) * r;
          const d = Math.sin(p.a) * r;
          const f = 0.35 + 0.65 * Math.abs(Math.cos(p.a * 1.7));
          ctx.beginPath();
          ctx.moveTo(x - c, y - d);
          ctx.lineTo(x + d * f, y - c * f);
          ctx.lineTo(x + c, y + d);
          ctx.lineTo(x - d * f, y + c * f);
          ctx.closePath();
          ctx.fillStyle = p.color;
          ctx.fill();
          ctx.lineWidth = Math.max(0.6, r * 0.16);
          ctx.strokeStyle = G.ink;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    },
  };
};

/* ----------------------------------------------------- reticle and breath */

/**
 * The aim. The ring is your breathing: wide while you sway, closed when the
 * hand is still. The thread around it is the air you have left.
 */
export const drawReticle = (ctx, x, y, u, hold, sway, air, kick) => {
  const r = (9 + sway * 17 + kick * 14) * u;
  const still = clamp(1 - sway * 2.4);
  const arm = 7 * u;
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = i ? "#f7f3ee" : "rgba(16,10,18,0.85)";
    ctx.lineWidth = (i ? 2 : 4.8) * Math.max(0.9, u);
    ctx.beginPath();
    for (let j = 0; j < 4; j++) {
      const c = Math.cos((j * Math.PI) / 2);
      const s = Math.sin((j * Math.PI) / 2);
      ctx.moveTo(x + c * r, y + s * r);
      ctx.lineTo(x + c * (r + arm), y + s * (r + arm));
    }
    ctx.stroke();
  }
  if (hold > 0.05) {
    ctx.lineWidth = 4.6 * u;
    ctx.strokeStyle = `rgba(16,10,18,${0.7 * hold})`;
    ctx.beginPath();
    ctx.arc(x, y, r + arm + 5 * u, -Math.PI / 2, -Math.PI / 2 + TAU * air);
    ctx.stroke();
    ctx.lineWidth = 2.4 * u;
    ctx.strokeStyle = air < 0.25 ? "#ff7e70" : "#e8dcbd";
    ctx.globalAlpha = hold;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = "rgba(16,10,18,0.85)";
  ctx.beginPath();
  ctx.arc(x, y, (3.4 + still * hold * 1.6) * u + 1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = still * hold > 0.5 ? "#ff7e70" : "#f7f3ee";
  ctx.beginPath();
  ctx.arc(x, y, (2.2 + still * hold * 1.6) * u, 0, TAU);
  ctx.fill();
};

/* --------------------------------------------------------------- the lens */

/** Brass rim and the two lines that tie the lens to the spot it enlarges. */
export const drawLensRim = (ctx, x, y, r, sx, sy, sr, k) => {
  // tangent-ish leaders, like a detail in a technical drawing
  const a = Math.atan2(sy - y, sx - x);
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  ctx.globalAlpha = k;
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = i ? "#e8dcbd" : "rgba(16,10,18,0.7)";
    ctx.lineWidth = i ? 1.6 : 4;
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(x + nx * r * s, y + ny * r * s);
      ctx.lineTo(sx + nx * sr * s, sy + ny * sr * s);
    }
    ctx.moveTo(sx + sr, sy);
    ctx.arc(sx, sy, sr, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
};

export const drawLensGlass = (ctx, x, y, r) => {
  const w = Math.max(6, r * 0.09);
  ctx.lineWidth = w + 6;
  ctx.strokeStyle = G.ink;
  ctx.beginPath();
  ctx.arc(x, y, r + w / 2, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = w;
  ctx.strokeStyle = "#a87a2e";
  ctx.stroke();
  ctx.lineWidth = w * 0.4;
  ctx.strokeStyle = "#e3bc63";
  ctx.beginPath();
  ctx.arc(x, y, r + w * 0.62, 2.5, 5.4);
  ctx.stroke();
  // four screws and a glint
  for (let i = 0; i < 4; i++) {
    const a = 0.6 + (i * Math.PI) / 2;
    ctx.fillStyle = G.ink;
    ctx.beginPath();
    ctx.arc(
      x + Math.cos(a) * (r + w / 2),
      y + Math.sin(a) * (r + w / 2),
      w * 0.24,
      0,
      TAU,
    );
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,248,226,0.4)";
  ctx.lineWidth = w * 0.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.84, 3.5, 4.3);
  ctx.moveTo(x + Math.cos(4.5) * r * 0.84, y + Math.sin(4.5) * r * 0.84);
  ctx.arc(x, y, r * 0.84, 4.5, 4.62);
  ctx.stroke();
  ctx.lineCap = "butt";
};

/* ------------------------------------------------------------- score icons */

/** A small block that gets crossed out with red thread once it is down. */
export const drawTally = (ctx, x, y, s, i, done, now) => {
  const pop = 1 + 0.5 * Math.max(0, 1 - Math.abs(now) * 3) * (done ? 1 : 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pop, pop);
  ctx.rotate(noise(i * 3.3) * 0.12);
  ctx.globalAlpha = done ? 0.62 : 1;
  if (i === 4) {
    // the mannequin
    ctx.strokeStyle = G.ink;
    ctx.lineCap = "round";
    for (let p = 0; p < 2; p++) {
      ctx.strokeStyle = p ? G.yellow : G.ink;
      ctx.lineWidth = (p ? 0.17 : 0.36) * s;
      ctx.beginPath();
      ctx.moveTo(-0.62 * s, -0.12 * s);
      ctx.lineTo(0.62 * s, -0.12 * s);
      ctx.moveTo(0, -0.12 * s);
      ctx.lineTo(0, 0.24 * s);
      ctx.lineTo(-0.18 * s, 0.72 * s);
      ctx.moveTo(0, 0.24 * s);
      ctx.lineTo(0.18 * s, 0.72 * s);
      ctx.moveTo(0, -0.46 * s);
      ctx.lineTo(0, -0.43 * s);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  } else {
    const h = s * 0.52;
    ctx.fillStyle = G.blue;
    ctx.fillRect(-h, -h, h * 2, h * 2);
    ctx.beginPath();
    suitPath(ctx, i, 0, 0, h * 0.58);
    ctx.fillStyle = G.bone;
    ctx.fill();
    ctx.beginPath();
    stroke(ctx, -h, -h, h, -h, s * 0.13, i);
    stroke(ctx, h, -h, h, h, s * 0.13, i + 1);
    stroke(ctx, h, h, -h, h, s * 0.13, i + 2);
    stroke(ctx, -h, h, -h, -h, s * 0.13, i + 3);
    ctx.fillStyle = G.ink;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (done) {
    const k = clamp(now * 5);
    for (let p = 0; p < 2; p++) {
      ctx.beginPath();
      const e = s * 0.74;
      stroke(
        ctx,
        -e,
        -e * 0.8,
        lerp(-e, e, k),
        lerp(-e * 0.8, e * 0.8, k),
        s * (p ? 0.17 : 0.34),
        3,
      );
      if (k >= 1)
        stroke(ctx, e, -e * 0.85, -e, e * 0.75, s * (p ? 0.17 : 0.34), 5);
      ctx.fillStyle = p ? "#e0463d" : G.ink;
      ctx.fill();
    }
  }
  ctx.restore();
};
