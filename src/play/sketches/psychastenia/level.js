import { clamp } from "../../../scene/math";

/*
  The library: two floor plans (wide and phone), and the geometry the game asks
  about them. Everything is a slightly crooked box, so one local-space test
  serves for walking, for sphere casts and for light.
*/

const box = (x, y, w, h, a = 0, extra = {}) => ({
  x,
  y,
  hx: w / 2,
  hy: h / 2,
  a,
  c: Math.cos(a),
  s: Math.sin(a),
  low: false, // low things stop feet, not sight
  ...extra,
});

export const WIDE = {
  w: 1088,
  h: 556,
  wall: 22,
  reach: 1, // scales every sense: the phone plan is smaller
  pace: 1, // and every walking speed
  start: { x: 82, y: 470 },
  door: { x: 1066, y: 438, side: 1 },
  keys: [
    { x: 398, y: 74 },
    { x: 556, y: 338 },
    { x: 1002, y: 78 },
  ],
  boxes: [
    box(208, 104, 40, 164, 0.03),
    box(196, 356, 40, 150, -0.05),
    box(384, 158, 176, 40, -0.035),
    box(372, 402, 168, 40, 0.045),
    box(732, 152, 170, 40, 0.04),
    box(738, 404, 176, 40, -0.03),
    box(916, 186, 40, 150, 0.045),
    box(912, 452, 40, 164, -0.035),
    box(556, 268, 118, 82, 0.05, { low: true, table: true }),
  ],
  piles: [
    { x: 292, y: 232 },
    { x: 446, y: 350 },
    { x: 634, y: 62 },
    { x: 560, y: 470 },
    { x: 836, y: 296 },
    { x: 690, y: 226 },
    { x: 1000, y: 262 },
    { x: 96, y: 250 },
  ],
  lamps: [
    { x: 584, y: 256, r: 235, table: true },
    { x: 330, y: 62, r: 165 },
    { x: 1036, y: 128, r: 165 },
    { x: 60, y: 516, r: 150 },
  ],
  papers: [
    [120, 390],
    [480, 90],
    [640, 330],
    [820, 480],
    [985, 330],
    [300, 480],
    [800, 60],
  ],
  first: 6, // where the creature is when you come in
  // The creature's round. It stops and listens at every point.
  round: [
    { x: 800, y: 480 },
    { x: 986, y: 318 },
    { x: 820, y: 84 },
    { x: 560, y: 84 },
    { x: 300, y: 262 },
    { x: 280, y: 480 },
    { x: 560, y: 402 },
    { x: 676, y: 292 },
  ],
};

export const NARROW = {
  w: 500,
  h: 514,
  wall: 18,
  reach: 0.8,
  pace: 0.86,
  start: { x: 58, y: 458 },
  door: { x: 484, y: 92, side: 1 },
  keys: [
    { x: 66, y: 62 },
    { x: 262, y: 300 },
    { x: 436, y: 452 },
  ],
  boxes: [
    box(142, 168, 36, 158, 0.04),
    box(152, 362, 150, 36, -0.05),
    box(352, 92, 36, 148, -0.035),
    box(408, 352, 150, 36, 0.035),
    box(258, 222, 92, 66, 0.06, { low: true, table: true }),
  ],
  piles: [
    { x: 64, y: 268 },
    { x: 264, y: 92 },
    { x: 296, y: 408 },
    { x: 396, y: 236 },
  ],
  lamps: [
    { x: 280, y: 212, r: 190, table: true },
    { x: 34, y: 34, r: 140 },
    { x: 466, y: 402, r: 140 },
  ],
  papers: [
    [70, 350],
    [250, 440],
    [420, 180],
    [220, 60],
  ],
  first: 0,
  round: [
    { x: 420, y: 268 },
    { x: 256, y: 128 },
    { x: 222, y: 60 },
    { x: 206, y: 296 },
    { x: 250, y: 458 },
    { x: 330, y: 306 },
  ],
};

/* ------------------------------------------------------- local-space tests */

// Ray against a box centred on the origin; distance, or Infinity.
const slab = (ox, oy, dx, dy, hx, hy) => {
  let t0 = 0;
  let t1 = 1e9;
  for (let axis = 0; axis < 2; axis++) {
    const o = axis ? oy : ox;
    const d = axis ? dy : dx;
    const h = axis ? hy : hx;
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(o) > h) return Infinity;
    } else {
      const a = (-h - o) / d;
      const b = (h - o) / d;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    }
  }
  return t0 <= t1 ? t0 : Infinity;
};

/** Ray against a circle; distance, or Infinity. */
export const rayCircle = (ox, oy, dx, dy, cx, cy, r) => {
  const fx = cx - ox;
  const fy = cy - oy;
  const along = fx * dx + fy * dy;
  const off = fx * fx + fy * fy - along * along;
  if (off > r * r) return Infinity;
  const half = Math.sqrt(r * r - off);
  if (along + half < 0) return Infinity;
  return Math.max(0, along - half);
};

/*
  A sphere swept along a ray touches a box exactly when its centre touches the
  same box grown by the radius, with round corners. So a sphere cast is two
  grown boxes plus four circles.
*/
const castBox = (b, ox, oy, dx, dy, r) => {
  const px = ox - b.x;
  const py = oy - b.y;
  const lx = px * b.c + py * b.s;
  const ly = -px * b.s + py * b.c;
  const ldx = dx * b.c + dy * b.s;
  const ldy = -dx * b.s + dy * b.c;
  let t = slab(lx, ly, ldx, ldy, b.hx + r, b.hy);
  if (!r) return t;
  t = Math.min(t, slab(lx, ly, ldx, ldy, b.hx, b.hy + r));
  for (let i = 0; i < 4; i++) {
    const cx = i & 1 ? b.hx : -b.hx;
    const cy = i & 2 ? b.hy : -b.hy;
    t = Math.min(t, rayCircle(lx, ly, ldx, ldy, cx, cy, r));
  }
  return t;
};

export const createLevel = (narrow) => {
  const plan = narrow ? NARROW : WIDE;
  const { w, h, wall, boxes } = plan;
  const tall = boxes.filter((b) => !b.low);

  /** SphereCast: how far a sphere of radius r travels before touching a wall. */
  const cast = (ox, oy, dx, dy, r, max) => {
    let t = max;
    for (const b of tall) t = Math.min(t, castBox(b, ox, oy, dx, dy, r));
    const m = wall + r;
    if (dx > 1e-9) t = Math.min(t, (w - m - ox) / dx);
    else if (dx < -1e-9) t = Math.min(t, (m - ox) / dx);
    if (dy > 1e-9) t = Math.min(t, (h - m - oy) / dy);
    else if (dy < -1e-9) t = Math.min(t, (m - oy) / dy);
    return Math.max(0, t);
  };

  /** Same, but for feet: low furniture counts too. */
  const clear = (x0, y0, x1, y1, r) => {
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 1) return true;
    const dx = (x1 - x0) / d;
    const dy = (y1 - y0) / d;
    for (const b of boxes) if (castBox(b, x0, y0, dx, dy, r) < d) return false;
    return true;
  };

  /** Pushes a circle out of the furniture. `p` is changed in place. */
  const push = (p, r) => {
    for (const b of boxes) {
      const px = p.x - b.x;
      const py = p.y - b.y;
      const lx = px * b.c + py * b.s;
      const ly = -px * b.s + py * b.c;
      const qx = clamp(lx, -b.hx, b.hx);
      const qy = clamp(ly, -b.hy, b.hy);
      let nx = lx - qx;
      let ny = ly - qy;
      let d = Math.hypot(nx, ny);
      let out = r - d;
      if (d < 1e-6) {
        // The centre is inside: leave by the nearest side.
        const ex = b.hx - Math.abs(lx);
        const ey = b.hy - Math.abs(ly);
        nx = ex < ey ? Math.sign(lx) || 1 : 0;
        ny = ex < ey ? 0 : Math.sign(ly) || 1;
        d = 1;
        out = Math.min(ex, ey) + r;
      }
      if (out <= 0) continue;
      nx = (nx / d) * out;
      ny = (ny / d) * out;
      p.x += nx * b.c - ny * b.s;
      p.y += nx * b.s + ny * b.c;
    }
    p.x = clamp(p.x, wall + r, w - wall - r);
    p.y = clamp(p.y, wall + r, h - wall - r);
  };

  /*
    What can be seen from a point: a ray to each corner of each bookcase and a
    hair to either side of it, sorted by angle. Fills `poly` as x, y pairs and
    returns how many points it wrote.
  */
  const corners = [];
  for (const b of tall)
    for (const [ax, ay] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      corners.push(
        b.x + ax * b.hx * b.c - ay * b.hy * b.s,
        b.y + ax * b.hx * b.s + ay * b.hy * b.c,
      );
  for (const [x, y] of [
    [wall, wall],
    [w - wall, wall],
    [w - wall, h - wall],
    [wall, h - wall],
  ])
    corners.push(x, y);
  const angles = new Float32Array((corners.length / 2) * 3);
  const poly = new Float32Array(angles.length * 2);
  const sight = (x, y, bleed = 0) => {
    let n = 0;
    for (let i = 0; i < corners.length; i += 2) {
      const a = Math.atan2(corners[i + 1] - y, corners[i] - x);
      angles[n++] = a - 0.0006;
      angles[n++] = a;
      angles[n++] = a + 0.0006;
    }
    angles.sort();
    for (let i = 0; i < n; i++) {
      const dx = Math.cos(angles[i]);
      const dy = Math.sin(angles[i]);
      const t = cast(x, y, dx, dy, 0, 2000) + bleed;
      poly[i * 2] = x + dx * t;
      poly[i * 2 + 1] = y + dy * t;
    }
    return n;
  };

  /* ---- finding a way: breadth-first distances on a coarse grid ---- */
  const CELL = 20;
  const cols = Math.ceil(w / CELL);
  const rows = Math.ceil(h / CELL);
  const BODY = 17;
  const free = new Uint8Array(cols * rows);
  const probe = { x: 0, y: 0 };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * CELL;
      const y = (j + 0.5) * CELL;
      probe.x = x;
      probe.y = y;
      push(probe, BODY);
      free[j * cols + i] =
        Math.abs(probe.x - x) < 0.01 && Math.abs(probe.y - y) < 0.01 ? 1 : 0;
    }
  const field = new Int16Array(cols * rows);
  const queue = new Int32Array(cols * rows);
  let goalCell = -1;
  const cellAt = (x, y) =>
    clamp(Math.floor(y / CELL), 0, rows - 1) * cols +
    clamp(Math.floor(x / CELL), 0, cols - 1);
  const nearestFree = (x, y) => {
    const c = cellAt(x, y);
    if (free[c]) return c;
    let best = c;
    let bd = 1e9;
    for (let i = 0; i < free.length; i++) {
      if (!free[i]) continue;
      const d =
        (((i % cols) + 0.5) * CELL - x) ** 2 +
        ((Math.floor(i / cols) + 0.5) * CELL - y) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  };
  const flood = (x, y) => {
    const g = nearestFree(x, y);
    if (g === goalCell) return;
    goalCell = g;
    field.fill(-1);
    field[g] = 0;
    queue[0] = g;
    let head = 0;
    let tail = 1;
    while (head < tail) {
      const c = queue[head++];
      const i = c % cols;
      const d = field[c] + 1;
      if (i > 0 && free[c - 1] && field[c - 1] < 0) {
        field[c - 1] = d;
        queue[tail++] = c - 1;
      }
      if (i < cols - 1 && free[c + 1] && field[c + 1] < 0) {
        field[c + 1] = d;
        queue[tail++] = c + 1;
      }
      if (c >= cols && free[c - cols] && field[c - cols] < 0) {
        field[c - cols] = d;
        queue[tail++] = c - cols;
      }
      if (c < cols * (rows - 1) && free[c + cols] && field[c + cols] < 0) {
        field[c + cols] = d;
        queue[tail++] = c + cols;
      }
    }
  };
  /*
    The path from (x, y) to the goal, straightened: from each point, run down
    the distance field and keep the furthest cell still in a straight line.
    Fills `path` as x, y pairs; path.length is the number of values used.
  */
  const path = [];
  const route = (x, y, gx, gy) => {
    flood(gx, gy);
    path.length = 0;
    let cx = x;
    let cy = y;
    let c = nearestFree(x, y);
    for (let leg = 0; leg < 9; leg++) {
      if (clear(cx, cy, gx, gy, BODY - 2)) {
        path.push(gx, gy);
        return path;
      }
      let look = c;
      let bx = ((c % cols) + 0.5) * CELL;
      let by = (Math.floor(c / cols) + 0.5) * CELL;
      for (let n = 0; n < 60 && field[look] > 0; n++) {
        const i = look % cols;
        const d = field[look] - 1;
        if (i > 0 && field[look - 1] === d) look -= 1;
        else if (i < cols - 1 && field[look + 1] === d) look += 1;
        else if (look >= cols && field[look - cols] === d) look -= cols;
        else look += cols;
        const lx = ((look % cols) + 0.5) * CELL;
        const ly = (Math.floor(look / cols) + 0.5) * CELL;
        if (!clear(cx, cy, lx, ly, BODY - 2)) break;
        bx = lx;
        by = ly;
        c = look;
      }
      path.push(bx, by);
      cx = bx;
      cy = by;
      if (field[c] === 0) break;
    }
    return path;
  };

  const reachable = (x, y) => free[cellAt(x, y)] === 1;

  return {
    plan,
    w,
    h,
    wall,
    boxes,
    tall,
    cast,
    clear,
    push,
    sight,
    poly,
    route,
    path,
    reachable,
  };
};
