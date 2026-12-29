import { clamp, damp, lerp, noise, TAU } from "../../../scene/math";
import { label } from "./draw";
import { CONE, PZ, SHOTS } from "./puppet";
import { blockBox, GRAVITY, px, py, railX, SPEED } from "./range";

/*
  "See inside": the maths, drawn over the running game.

  On the range: every sample of the arc, its velocity, the constant pull of
  gravity, and the straight line the bullet would follow without it.
  In the slow moment: the cone of possible shots around the part you picked.
*/

const V = "#8cc4ee"; // velocity
const GR = "#ff8a7a"; // gravity
const OK = "#a8dc8e";
const NO = "#ff8a7a";
const LINE = "#f0e6cf";

const num = (host, v, d = 1) => {
  const s = v.toFixed(d);
  return host.lang === "en" ? s : s.replace(".", ",");
};

const arrow = (ctx, x0, y0, x1, y1, color, w = 2) => {
  const d = Math.hypot(x1 - x0, y1 - y0);
  if (d < 2) return;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const h = Math.min(9, d * 0.5);
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = i ? color : "rgba(14,8,14,0.8)";
    ctx.lineWidth = i ? w : w + 2.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.moveTo(x1 - Math.cos(a - 0.45) * h, y1 - Math.sin(a - 0.45) * h);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1 - Math.cos(a + 0.45) * h, y1 - Math.sin(a + 0.45) * h);
    ctx.stroke();
  }
};

/** A torn scrap of dark card for figures to sit on. */
const slip = (ctx, x, y, w, h, alpha = 0.86) => {
  ctx.fillStyle = `rgba(20,13,17,${alpha})`;
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  for (let i = 1; i <= 8; i++)
    ctx.lineTo(x + (w * i) / 8, y + noise(i * 2.3 + w) * 2.4);
  ctx.lineTo(x + w + 2, y + h);
  for (let i = 7; i >= 0; i--)
    ctx.lineTo(x + (w * i) / 8, y + h + noise(i * 1.9 + h) * 2.4);
  ctx.closePath();
  ctx.fill();
};

const wire = (ctx, L, b) => {
  const P = (x, y, z) => [px(L, x, z), py(L, y, z)];
  const c = [
    P(b.x0, b.y0, b.z0),
    P(b.x1, b.y0, b.z0),
    P(b.x1, b.y1, b.z0),
    P(b.x0, b.y1, b.z0),
    P(b.x0, b.y0, b.z1),
    P(b.x1, b.y0, b.z1),
    P(b.x1, b.y1, b.z1),
    P(b.x0, b.y1, b.z1),
  ];
  ctx.beginPath();
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 0],
    [4, 5],
    [5, 6],
    [6, 7],
    [7, 4],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ]) {
    ctx.moveTo(c[i][0], c[i][1]);
    ctx.lineTo(c[j][0], c[j][1]);
  }
  ctx.stroke();
};

export const drawFlight = (
  ctx,
  L,
  { arc, balls, targets, cover, hold, lens, host },
) => {
  const X = (i) => px(L, arc.x[i], arc.z[i]);
  const Y = (i) => py(L, arc.y[i], arc.z[i]);

  // Collision boxes, as the segment test sees them
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = OK;
  for (const t of targets)
    if (t.shown && !t.down)
      for (const b of t.blocks) wire(ctx, L, blockBox(t, b));
  if (cover.on) {
    ctx.strokeStyle = "#d8b45e";
    wire(ctx, L, cover);
  }
  ctx.setLineDash([]);

  if (hold > 0.3 && arc.n > 4) {
    ctx.globalAlpha = clamp((hold - 0.3) * 2);
    const n = arc.n;
    // the path's shadow on the floor, with plumb lines
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "rgba(240,230,207,0.55)";
    ctx.beginPath();
    for (let i = 6; i < n; i++) {
      const y = py(L, 0, arc.z[i]);
      if (i === 6) ctx.moveTo(X(i), y);
      else ctx.lineTo(X(i), y);
    }
    for (let i = 12; i < n; i += 8) {
      ctx.moveTo(X(i), Y(i));
      ctx.lineTo(X(i), py(L, 0, arc.z[i]));
    }
    ctx.stroke();

    // Without gravity it would keep going straight.
    const T = (n - 1) / 60;
    const ez = arc.z[0] + arc.vz * T;
    const ex = arc.x[0] + arc.vx * T;
    const ey = arc.y[0] + arc.vy0 * T;
    const sx = px(L, ex, ez);
    const sy = py(L, ey, ez);
    ctx.strokeStyle = LINE;
    ctx.setLineDash([9, 7]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.setLineDash([]);
    arrow(ctx, sx, sy, X(n - 1), Y(n - 1) - 6, GR, 2);
    if (!L.narrow) {
      // On the side of the reticle that the lens and the tallies leave free
      const right = sy > 60 && (lens.k < 0.3 || lens.x < sx);
      label(
        ctx,
        `${host.words.drop} ${num(host, ey - arc.y[n - 1])} m`,
        sx + (right ? 44 : -44),
        sy + 4,
        { size: 16, align: right ? "left" : "right", color: "#ffb3a8" },
      );
    }

    // every second sample, and the vectors on a few of them
    ctx.fillStyle = "#fff6df";
    ctx.beginPath();
    for (let i = 2; i < n; i += 2) {
      const r = clamp((0.06 * L.f) / arc.z[i], 1.5, 3.6);
      ctx.moveTo(X(i) + r, Y(i));
      ctx.arc(X(i), Y(i), r, 0, TAU);
    }
    ctx.fill();
    // Same scale for all of them: gravity never changes, the velocity does.
    const long = L.narrow ? 24 : 40;
    for (let i = 10; i < n - 5; i += L.narrow ? 18 : 12) {
      const x = X(i);
      const y = Y(i);
      const dx = px(L, arc.x[i] + arc.vx * 0.05, arc.z[i] + arc.vz * 0.05) - x;
      const dy =
        py(L, arc.y[i] + arc.vy[i] * 0.05, arc.z[i] + arc.vz * 0.05) - y;
      const d = Math.hypot(dx, dy) || 1;
      const len = (long * Math.hypot(arc.vx, arc.vy[i], arc.vz)) / SPEED / d;
      arrow(ctx, x, y, x + dx * len, y + dy * len, V);
      arrow(ctx, x, y, x, y + long * 0.7, GR, 1.7);
    }

    // The rail target, where it will be when the bullet arrives
    for (const t of targets)
      if (t.rail && t.shown && !t.down) {
        const at = blockBox(t, t.blocks[0], arc.time);
        ctx.strokeStyle = V;
        ctx.lineWidth = 1.6;
        wire(ctx, L, at);
        const gx = px(L, (at.x0 + at.x1) / 2, 24);
        const gy = py(L, at.y1, 24);
        arrow(ctx, px(L, railX(t), 24), gy - 8, gx, gy - 8, V, 1.8);
        label(ctx, `+${num(host, arc.time, 2)} s`, gx, py(L, 0, 23) + 14, {
          size: 15,
          align: "center",
          color: "#bfe0ff",
        });
      }
    ctx.globalAlpha = 1;
  }

  for (const b of balls) {
    if (!b.on || b.part) continue;
    const x = px(L, b.x, b.z);
    const y = py(L, b.y, b.z);
    arrow(
      ctx,
      x,
      y,
      px(L, b.x + b.vx * 0.1, b.z + b.vz * 0.1),
      py(L, b.y + b.vy * 0.16, b.z + b.vz * 0.1),
      V,
      2.4,
    );
    if (!L.narrow)
      label(
        ctx,
        `${num(host, Math.hypot(b.vx, b.vy, b.vz))} m/s`,
        x + 14,
        y - 14,
        {
          size: 15,
          color: "#bfe0ff",
        },
      );
  }
};

/* The same flight from the side, on a page of a notebook. */

// `low` is its top on the right side, where the tallies are above it.
const pageBox = (L) =>
  L.narrow
    ? { x: 8, y: 12, low: 46, w: 152, h: 104, foot: 0 }
    : L.h < 520
      ? { x: 14, y: 14, low: 52, w: 304, h: 158, foot: 50 }
      : { x: 22, y: 22, low: 62, w: 344, h: 200, foot: 50 };

/** `right`: 0 on the left of the stage, 1 on the right. The rest is metres. */
export const createPage = () => ({ right: 0, to: 0, reach: 22, top: 4 });

/** Fits the page to the shot. It makes room when you aim where it is. */
export const framePage = (page, L, { arc, targets, aim, calm }, dt) => {
  let reach = 13;
  let top = 2.4;
  for (const t of targets) {
    if (!t.shown || t.down) continue;
    reach = Math.max(reach, t.z);
    for (const b of t.blocks) top = Math.max(top, b.y + b.s);
  }
  for (let i = 0; i < arc.n; i++) top = Math.max(top, arc.y[i]);
  if (arc.n) reach = Math.max(reach, arc.z[arc.n - 1]);
  page.reach = damp(page.reach, Math.min(reach + 2, 38), 5, dt);
  page.top = damp(page.top, top + 0.5, 5, dt);

  const { x, y, w, h } = pageBox(L);
  const near = L.narrow ? 14 : 40;
  const over = Math.max(aim.x - (x + w + near), aim.y - (y + h + near));
  if (over < 0) page.to = 1;
  else if (over > 30) page.to = 0;
  page.right = calm ? page.to : damp(page.right, page.to, 8, dt);
};

/** Where the page is right now, in stage pixels. */
export const pageRect = (page, L) => {
  const { x, y, low, w, h, foot } = pageBox(L);
  return {
    x: lerp(x, L.w - w - x, page.right),
    y: lerp(y, low, page.right),
    w,
    h,
    foot,
  };
};

export const drawPage = (
  ctx,
  L,
  { page, arc, targets, cover, hold, host, balls },
) => {
  const nar = L.narrow;
  const { x, y, w, h, foot } = pageRect(page, L);
  slip(ctx, x, y, w, h);
  const gx = x + 12;
  const gy = y + h - foot - 24;
  const kx = (w - 24) / page.reach;
  const ky = Math.min((gy - y - 10) / page.top, kx * 2.4);
  const X = (z) => gx + z * kx;
  const Y = (v) => gy - v * ky;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = LINE;
  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  ctx.lineTo(X(page.reach), Y(0));
  for (let z = 5; z < page.reach; z += 5) {
    ctx.moveTo(X(z), Y(0));
    ctx.lineTo(X(z), Y(0) + (z % 10 ? 3 : 6));
  }
  ctx.stroke();
  for (let z = 10; z < page.reach - 1; z += 10)
    label(ctx, `${z} m`, X(z), Y(0) + 15, {
      size: 14,
      align: "center",
      halo: 0,
      color: "#d5ccc5",
      weight: 500,
    });
  for (const t of targets) {
    if (!t.shown || t.down) continue;
    ctx.fillStyle = "#6b9acc";
    for (const b of t.blocks)
      ctx.fillRect(X(b.z - b.s / 2), Y(b.y + b.s), b.s * kx, b.s * ky);
  }
  if (cover.on) {
    ctx.fillStyle = "#a0978d";
    ctx.fillRect(X(cover.z0), Y(cover.y1), 0.9 * kx, cover.y1 * ky);
  }
  const n = arc.n;
  if (n > 3) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.globalAlpha = 0.45 + 0.55 * hold;
    const T = (n - 1) / 60;
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(X(arc.z[0]), Y(arc.y[0]));
    ctx.lineTo(X(arc.z[0] + arc.vz * T), Y(arc.y[0] + arc.vy0 * T));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = GR;
    ctx.beginPath();
    for (let i = 10; i < n; i += 10) {
      const s = i / 60;
      ctx.moveTo(X(arc.z[i]), Y(arc.y[0] + arc.vy0 * s));
      ctx.lineTo(X(arc.z[i]), Y(arc.y[i]));
    }
    ctx.stroke();
    ctx.strokeStyle = "#bfe0ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      if (i) ctx.lineTo(X(arc.z[i]), Y(arc.y[i]));
      else ctx.moveTo(X(arc.z[i]), Y(arc.y[i]));
    }
    ctx.stroke();
    ctx.fillStyle = "#fff6df";
    ctx.beginPath();
    for (let i = 0; i < n; i += nar ? 4 : 2) {
      ctx.moveTo(X(arc.z[i]) + 2, Y(arc.y[i]));
      ctx.arc(X(arc.z[i]), Y(arc.y[i]), nar ? 1.6 : 2, 0, TAU);
    }
    ctx.fill();
    // the barrel it leaves from
    const lean = Math.atan2(arc.vy0 * ky, arc.vz * kx);
    ctx.strokeStyle = "#c1923a";
    ctx.lineWidth = nar ? 4 : 6;
    ctx.beginPath();
    ctx.moveTo(X(arc.z[0]), Y(arc.y[0]));
    ctx.lineTo(
      X(arc.z[0]) - Math.cos(lean) * (nar ? 9 : 16),
      Y(arc.y[0]) + Math.sin(lean) * (nar ? 9 : 16),
    );
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#e0463d";
    for (const b of balls)
      if (b.on) {
        ctx.beginPath();
        ctx.arc(X(b.z), Y(b.y), 4, 0, TAU);
        ctx.fill();
      }
    ctx.restore();
  }
  if (nar) return;
  const e = arc.n - 1;
  const T = e / 60;
  const fall = arc.y[0] + arc.vy0 * T - arc.y[e];
  const o = { size: 15, halo: 0, weight: 500 };
  label(ctx, "v += g · dt", x + 14, y + h - 40, { ...o, color: "#ffb3a8" });
  label(ctx, "p += v · dt", x + 14, y + h - 18, { ...o, color: "#bfe0ff" });
  label(ctx, `v₀ = ${SPEED} m/s,  g = ${GRAVITY} m/s²`, x + 118, y + h - 40, {
    ...o,
    color: "#ece5de",
  });
  label(
    ctx,
    `${host.words.flight} ${num(host, T, 2)} s,  ${host.words.drop} ${num(host, fall)} m`,
    x + 118,
    y + h - 18,
    { ...o, color: "#ece5de" },
  );
};

/* ------------------------------------------------------- the slow moment */

export const drawChance = (ctx, L, { puppet, part, dim, stage, cam }) => {
  if (dim < 0.1) return;
  const a = puppet.aimAt(part);
  const cx = a.x;
  const cy = a.y;
  const k = L.f / PZ;
  const u = 1 / cam.k;
  ctx.globalAlpha = dim * (stage === "pick" ? 1 : 0.6);
  // one and two standard deviations of the cone
  for (const m of [1, 2]) {
    ctx.beginPath();
    ctx.arc(px(L, cx, PZ), py(L, cy, PZ), puppet.sigma * m * k, 0, TAU);
    ctx.strokeStyle = m === 1 ? LINE : "rgba(240,230,207,0.6)";
    ctx.lineWidth = 1.6 * u;
    ctx.setLineDash(m === 1 ? [] : [6 * u, 5 * u]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const [ox, oy] of CONE) {
    const x = cx + ox * puppet.sigma;
    const y = cy + oy * puppet.sigma;
    const on = puppet.partAt(x, y) === part;
    const X = px(L, x, PZ);
    const Y = py(L, y, PZ);
    const r = (on ? 4.2 : 3.2) * u;
    ctx.fillStyle = "rgba(14,8,14,0.85)";
    ctx.beginPath();
    ctx.arc(X, Y, r + 1.4 * u, 0, TAU);
    ctx.fill();
    ctx.fillStyle = on ? OK : NO;
    ctx.beginPath();
    if (on) ctx.arc(X, Y, r, 0, TAU);
    else {
      // misses are crosses, so the colour is not the only sign
      ctx.rect(X - r, Y - 0.8 * u, r * 2, 1.6 * u);
      ctx.rect(X - 0.8 * u, Y - r, 1.6 * u, r * 2);
    }
    ctx.fill();
  }
  // the joints the hit test measures distances to
  ctx.strokeStyle = "rgba(191,224,255,0.85)";
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  for (const l of ["armL", "armR", "legL", "legR"]) {
    const o = puppet.j[l];
    ctx.moveTo(px(L, o.x0, PZ), py(L, o.y0, PZ));
    ctx.lineTo(px(L, o.x1, PZ), py(L, o.y1, PZ));
    ctx.lineTo(px(L, o.x2, PZ), py(L, o.y2, PZ));
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
};

drawChance.card = (ctx, L, { puppet, part, dim, speed, host }) => {
  if (dim < 0.1) return;
  const nar = L.narrow;
  const n = puppet.chance[part];
  const w = nar ? 226 : 380;
  const h = nar ? 58 : 82;
  const x = nar ? 8 : 26;
  const y = L.h - (nar ? 40 : 50) - h;
  ctx.globalAlpha = dim;
  slip(ctx, x, y, w, h);
  const o = { halo: 0, weight: 500, alpha: dim };
  label(
    ctx,
    host.words.samples
      .replace("{a}", n)
      .replace("{b}", SHOTS)
      .replace("{c}", Math.round((n / SHOTS) * 100)),
    x + 12,
    y + 18,
    { ...o, size: nar ? 15 : 18, weight: 700, color: "#cfeebf" },
  );
  label(
    ctx,
    `σ = ${num(host, puppet.sigma, 2)} m,  ${host.words.time} × ${num(host, speed, 2)}`,
    x + 12,
    y + (nar ? 40 : 42),
    { ...o, size: nar ? 14 : 15, color: "#ece5de" },
  );
  if (!nar)
    label(ctx, host.words.solve, x + 12, y + 64, {
      ...o,
      size: 15,
      color: "#bfe0ff",
    });
  ctx.globalAlpha = 1;
};
