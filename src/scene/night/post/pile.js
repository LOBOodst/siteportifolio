import { clamp } from "../../math";

/*
  A small rigid-body world for a heap of letters: boxes, friction, resting
  contacts. Contacts are solved with sequential impulses and remembered between
  steps, which is what lets a pile come to rest. Units are pixels and seconds.
*/

const GRAVITY = 1900;
const STEP = 1 / 120;
const ROUNDS = 9;
const SLOP = 0.6;
const TOP_SPEED = 2600;

const corners = (b) => {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  return [
    [-b.hw, -b.hh],
    [b.hw, -b.hh],
    [b.hw, b.hh],
    [-b.hw, b.hh],
  ].map(([x, y]) => [b.x + c * x - s * y, b.y + s * x + c * y]);
};
/** Outward normal of side i, in the order of `corners`. */
const normal = (b, i) => {
  const c = Math.cos(b.a);
  const s = Math.sin(b.a);
  return [
    [s, -c],
    [c, s],
    [-s, c],
    [-c, -s],
  ][i];
};

/** The side of `a` that `b` is least deep behind. */
const leastDeep = (a, pa, pb) => {
  let best = Number.NEGATIVE_INFINITY;
  let side = 0;
  for (let i = 0; i < 4; i++) {
    const [nx, ny] = normal(a, i);
    let near = Number.POSITIVE_INFINITY;
    for (const [x, y] of pb)
      near = Math.min(near, nx * (x - pa[i][0]) + ny * (y - pa[i][1]));
    if (near > best) {
      best = near;
      side = i;
    }
  }
  return [best, side];
};

/** Up to two touching points between boxes a and b, normal from a to b. */
const touch = (a, b) => {
  const R = a.r + b.r;
  if (Math.abs(a.x - b.x) > R || Math.abs(a.y - b.y) > R) return [];
  const pa = corners(a);
  const pb = corners(b);
  const [da, sa] = leastDeep(a, pa, pb);
  if (da > 0) return [];
  const [db, sb] = leastDeep(b, pb, pa);
  if (db > 0) return [];
  const flip = db > da + 0.4;
  const [ref, pr, side, inc, pi] = flip
    ? [b, pb, sb, a, pa]
    : [a, pa, sa, b, pb];
  const [nx, ny] = normal(ref, side);
  let face = 0;
  let low = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 4; i++) {
    const [mx, my] = normal(inc, i);
    const d = mx * nx + my * ny;
    if (d < low) {
      low = d;
      face = i;
    }
  }
  const v0 = pr[side];
  const v1 = pr[(side + 1) % 4];
  const len = Math.hypot(v1[0] - v0[0], v1[1] - v0[1]);
  const tx = (v1[0] - v0[0]) / len;
  const ty = (v1[1] - v0[1]) / len;
  // Keep the part of the other box's side that lies in front of this one
  const p = pi[face];
  const q = pi[(face + 1) % 4];
  const u0 = (p[0] - v0[0]) * tx + (p[1] - v0[1]) * ty;
  const u1 = (q[0] - v0[0]) * tx + (q[1] - v0[1]) * ty;
  const out = [];
  for (const [u, id] of [
    [clamp(u0, 0, len), 0],
    [clamp(u1, 0, len), 1],
  ]) {
    const k = Math.abs(u1 - u0) < 1e-6 ? id : (u - u0) / (u1 - u0);
    if (k < -0.001 || k > 1.001) continue;
    const x = p[0] + (q[0] - p[0]) * k;
    const y = p[1] + (q[1] - p[1]) * k;
    const deep = (x - v0[0]) * nx + (y - v0[1]) * ny;
    if (deep > 0) continue;
    out.push({
      x,
      y,
      deep,
      nx: flip ? -nx : nx,
      ny: flip ? -ny : ny,
      id: `${flip ? 1 : 0}${side}${face}${id}`,
    });
  }
  return out;
};

export const createPile = () => {
  const boxes = [];
  let held = null;
  let memory = new Map();
  let serial = 0;
  let still = 0;
  let left = 0;

  const add = (x, y, hw, hh, more = {}) => {
    const fixed = more.fixed;
    const m = hw * hh * 0.004;
    const b = {
      id: serial++,
      x,
      y,
      a: 0,
      vx: 0,
      vy: 0,
      va: 0,
      hw,
      hh,
      r: Math.hypot(hw, hh),
      im: fixed ? 0 : 1 / m,
      ii: fixed ? 0 : 3 / (m * (hw * hw + hh * hh)),
      hit: 0,
      ...more,
    };
    boxes.push(b);
    still = 0;
    return b;
  };

  const push = (b, px, py, rx, ry) => {
    b.vx += px * b.im;
    b.vy += py * b.im;
    b.va += (rx * py - ry * px) * b.ii;
  };

  const contacts = () => {
    const now = new Map();
    const list = [];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (!a.im && !b.im) continue;
        for (const c of touch(a, b)) {
          const key = `${a.id}:${b.id}:${c.id}`;
          const old = memory.get(key);
          c.a = a;
          c.b = b;
          c.ax = c.x - a.x;
          c.ay = c.y - a.y;
          c.bx = c.x - b.x;
          c.by = c.y - b.y;
          c.pn = old?.pn ?? 0;
          c.pt = old?.pt ?? 0;
          const k = (rx, ry, nx, ny, o) => {
            const r = rx * ny - ry * nx;
            return o.im + r * r * o.ii;
          };
          c.mn =
            1 / (k(c.ax, c.ay, c.nx, c.ny, a) + k(c.bx, c.by, c.nx, c.ny, b));
          c.mt =
            1 / (k(c.ax, c.ay, -c.ny, c.nx, a) + k(c.bx, c.by, -c.ny, c.nx, b));
          c.bias = (0.18 / STEP) * Math.max(0, -c.deep - SLOP);
          const vn = speed(c, c.nx, c.ny);
          if (vn < -240) c.bias += -vn * 0.16;
          if (!old) {
            a.hit = Math.max(a.hit, -vn);
            b.hit = Math.max(b.hit, -vn);
          }
          now.set(key, c);
          list.push(c);
        }
      }
    memory = now;
    return list;
  };
  const speed = (c, nx, ny) => {
    const { a, b } = c;
    const vx = b.vx - b.va * c.by - a.vx + a.va * c.ay;
    const vy = b.vy + b.va * c.bx - a.vy - a.va * c.ax;
    return vx * nx + vy * ny;
  };
  const both = (c, px, py) => {
    push(c.a, -px, -py, c.ax, c.ay);
    push(c.b, px, py, c.bx, c.by);
  };

  const pull = () => {
    const { b, lx, ly, tx, ty } = held;
    const c = Math.cos(b.a);
    const s = Math.sin(b.a);
    const rx = c * lx - s * ly;
    const ry = s * lx + c * ly;
    const want = (d) => clamp(d * 16, -TOP_SPEED, TOP_SPEED);
    const vx = want(tx - b.x - rx) - (b.vx - b.va * ry);
    const vy = want(ty - b.y - ry) - (b.vy + b.va * rx);
    const m = 1 / (b.im + (rx * rx + ry * ry) * b.ii);
    push(b, vx * m * 0.8, vy * m * 0.8, rx, ry);
  };

  const step = () => {
    for (const b of boxes) {
      if (!b.im) continue;
      b.vy += GRAVITY * STEP;
      if (b === held?.b) b.va *= 0.96;
    }
    const list = contacts();
    for (const c of list)
      both(c, c.nx * c.pn - c.ny * c.pt, c.ny * c.pn + c.nx * c.pt);
    for (let i = 0; i < ROUNDS; i++) {
      if (held) pull();
      for (const c of list) {
        const n0 = c.pn;
        c.pn = Math.max(0, n0 + c.mn * (c.bias - speed(c, c.nx, c.ny)));
        const dn = c.pn - n0;
        both(c, c.nx * dn, c.ny * dn);
        const t0 = c.pt;
        const lim = 0.55 * c.pn;
        c.pt = clamp(t0 - c.mt * speed(c, -c.ny, c.nx), -lim, lim);
        const dt = c.pt - t0;
        both(c, -c.ny * dt, c.nx * dt);
      }
    }
    let moving = Boolean(held);
    for (const b of boxes) {
      if (!b.im) continue;
      const v = Math.hypot(b.vx, b.vy);
      if (v > TOP_SPEED) {
        b.vx *= TOP_SPEED / v;
        b.vy *= TOP_SPEED / v;
      }
      // Paper: the air takes some of it, and slow letters give up
      const slow = v < 26 && Math.abs(b.va) < 0.5 ? 0.965 : 0.9985;
      b.vx *= slow;
      b.vy *= slow;
      b.va = clamp(b.va * (slow < 0.99 ? 0.95 : 0.995), -14, 14);
      b.x += b.vx * STEP;
      b.y += b.vy * STEP;
      b.a += b.va * STEP;
      if (v > 17 || Math.abs(b.va) > 0.12) moving = true;
    }
    still = moving ? 0 : still + STEP;
  };

  return {
    boxes,
    add,
    remove(b) {
      const i = boxes.indexOf(b);
      if (i >= 0) boxes.splice(i, 1);
      if (held?.b === b) held = null;
      still = 0;
    },
    run(dt) {
      left = Math.min(left + dt, 0.05);
      while (left >= STEP) {
        step();
        left -= STEP;
      }
    },
    /** Lets everything come to rest without showing it, a few steps at a time. */
    *settle(seconds) {
      for (let i = 0; i * STEP < seconds && still < 0.4; i++) {
        step();
        if (i % 4 === 3) yield;
      }
      still = 9;
    },
    get asleep() {
      return still > 0.5;
    },
    at(x, y) {
      for (let i = boxes.length - 1; i >= 0; i--) {
        const b = boxes[i];
        if (!b.im) continue;
        const c = Math.cos(b.a);
        const s = Math.sin(b.a);
        const dx = x - b.x;
        const dy = y - b.y;
        if (
          Math.abs(c * dx + s * dy) < b.hw * 1.3 &&
          Math.abs(-s * dx + c * dy) < b.hh * 1.5
        )
          return b;
      }
      return null;
    },
    grab(b, x, y) {
      const c = Math.cos(b.a);
      const s = Math.sin(b.a);
      const dx = x - b.x;
      const dy = y - b.y;
      held = { b, lx: c * dx + s * dy, ly: -s * dx + c * dy, tx: x, ty: y };
      still = 0;
    },
    pull(x, y) {
      if (!held) return;
      held.tx = x;
      held.ty = y;
      still = 0;
    },
    drop() {
      held = null;
      still = 0;
    },
    get held() {
      return held?.b ?? null;
    },
    nudge(b, vx, vy, va) {
      b.vx += vx;
      b.vy += vy;
      b.va += va;
      still = 0;
    },
  };
};
