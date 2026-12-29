import { clamp } from "../../../scene/math";

/*
  The test room and the ballistics.

  Units are metres and seconds. x goes right, y up, z away from the player.
  The camera never turns: it sits at EYE and looks down the range, so a point
  only needs one division to land on the screen.

  The bullet is a real projectile, not a line trace. Every step does
      v += g * dt,  p += v * dt
  and then tests the segment it just travelled. The arc you see while holding
  runs the very same function ahead of time, so the preview cannot lie.
*/

export const EYE = 2.2;
export const SPEED = 24; // muzzle speed, m/s
export const GRAVITY = 14; // m/s2, heavier than real so the drop is readable
export const DT = 1 / 60;
export const BALL = 0.13;
export const REACH = 0.12; // forgiveness added around every target
export const AIM_FAR = 40; // the barrel points at this depth of the aim ray
export const MUZZLE_Z = 1.6;
export const MAX_SAMPLES = 150;

export const layoutFor = (w, h, narrow) => {
  const f = w * (narrow ? 1.14 : 0.65);
  const cx = w / 2;
  const cy = Math.round(h * 0.55); // horizon
  const moon = narrow
    ? { x: w * 0.63, y: h * 0.165, r: h * 0.12 }
    : { x: w * 0.615, y: h * 0.17, r: h * 0.155 };
  return {
    w,
    h,
    narrow,
    f,
    cx,
    cy,
    moon,
    side: narrow ? 9 : 14, // half width of the room
    back: 36,
    wall: 5,
    // x of the last target, so that the arc that reaches it starts at the moon
    lastX: ((moon.x - cx) / f) * 30,
    lens: narrow ? 61 : clamp(h * 0.19, 84, 112),
  };
};

export const px = (L, x, z) => L.cx + (x / z) * L.f;
export const py = (L, y, z) => L.cy - ((y - EYE) / z) * L.f;

/* ------------------------------------------------------------- the bullet */

export const createBall = () => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  t: 0,
});

/** Aims a ball from the muzzle at a point of the screen. */
export const launch = (L, ball, mx, my, ax, ay) => {
  const x0 = ((mx - L.cx) / L.f) * MUZZLE_Z;
  const y0 = EYE - ((my - L.cy) / L.f) * MUZZLE_Z;
  const dx = ((ax - L.cx) / L.f) * AIM_FAR - x0;
  const dy = EYE - ((ay - L.cy) / L.f) * AIM_FAR - y0;
  const dz = AIM_FAR - MUZZLE_Z;
  const k = SPEED / Math.hypot(dx, dy, dz);
  ball.x = x0;
  ball.y = y0;
  ball.z = MUZZLE_Z;
  ball.vx = dx * k;
  ball.vy = dy * k;
  ball.vz = dz * k;
  ball.t = 0;
};

/** One fixed step. The same code moves the bullet and predicts the arc. */
export const stepBall = (b, dt = DT) => {
  b.vy -= GRAVITY * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.t += dt;
};

/**
 * Segment against a box that stands on `y0`. Returns where along the segment
 * it enters (0..1), or -1. The classic slab test.
 */
export const segBox = (ax, ay, az, bx, by, bz, box, pad = 0) => {
  let near = 0;
  let far = 1;
  for (let i = 0; i < 3; i++) {
    const a = i === 0 ? ax : i === 1 ? ay : az;
    const d = (i === 0 ? bx : i === 1 ? by : bz) - a;
    const lo = (i === 0 ? box.x0 : i === 1 ? box.y0 : box.z0) - pad;
    const hi = (i === 0 ? box.x1 : i === 1 ? box.y1 : box.z1) + pad;
    if (Math.abs(d) < 1e-7) {
      if (a < lo || a > hi) return -1;
      continue;
    }
    let t0 = (lo - a) / d;
    let t1 = (hi - a) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    if (t0 > near) near = t0;
    if (t1 < far) far = t1;
    if (near > far) return -1;
  }
  return near;
};

/* ------------------------------------------------------------ the targets */

/*
  Each target is one or more blue blocks. `wave` says when it pops up. The one
  on the rail moves on a sine, so its future position is known exactly and the
  prediction can ask "where will it be when the bullet gets there?".
*/
export const makeTargets = (L) => {
  const k = L.narrow ? 0.62 : 1;
  const block = (x, y, z, s) => ({
    x,
    y,
    z,
    s,
    x0: x,
    y0: y,
    vx: 0,
    vy: 0,
    vz: 0,
    axis: 0,
    turn: 0,
    spin: 0,
    yaw: 0.35,
    loose: false,
    hit: false,
  });
  return [
    {
      id: "near",
      wave: 0,
      z: 12,
      blocks: [block(-3.3 * k, 0, 12, 1.7)],
    },
    {
      id: "stack",
      wave: 0,
      z: 20,
      blocks: [
        block(1.5 * k, 0, 20, 1.6),
        block(1.5 * k + 1.72, 0, 20.1, 1.6),
        block(1.5 * k + 0.9, 1.6, 20, 1.5),
      ],
    },
    {
      id: "rail",
      wave: 1,
      z: 24,
      rail: { x: -3.4 * k, span: 4.2 * k, period: 7 },
      blocks: [block(-3.4 * k, 0.55, 24, 1.8)],
    },
    {
      id: "moon",
      wave: 1,
      z: 30,
      blocks: [block(L.lastX + 0.1, 0, 30, 1.7), block(L.lastX, 1.7, 30, 1.7)],
    },
  ].map((t) => ({ ...t, up: 0, upV: 0, shown: false, down: false, phase: 0 }));
};

/** The low wall in front of the last target. */
export const coverBox = (L) => ({
  x0: L.lastX - 2.5,
  x1: L.lastX + 2.5,
  y0: 0,
  y1: 2.25,
  z0: 26,
  z1: 26.9,
});

/** Position of the moving block `ahead` seconds from now. */
export const railX = (t, ahead = 0) =>
  t.rail.x +
  Math.sin(((t.phase + ahead) / t.rail.period) * Math.PI * 2) * t.rail.span;

const box = { x0: 0, x1: 0, y0: 0, y1: 0, z0: 0, z1: 0 };
export const blockBox = (t, b, ahead = 0) => {
  const cx = t.rail && !b.loose ? railX(t, ahead) : b.x;
  const h = b.s / 2;
  box.x0 = cx - h;
  box.x1 = cx + h;
  box.y0 = b.y;
  box.y1 = b.y + b.s;
  box.z0 = b.z - h;
  box.z1 = b.z + h;
  return box;
};

/**
 * What does this segment touch? Fills `out` with the closest contact.
 * `ahead` moves the rail target forward in time: 0 for the real bullet,
 * the sample's own time for the prediction.
 */
export const trace = (L, targets, cover, a, b, ahead, out) => {
  out.kind = null;
  out.at = 2;
  for (const t of targets) {
    if (!t.shown || t.down || t.up < 0.6) continue;
    for (const k of t.blocks) {
      const at = segBox(
        a.x,
        a.y,
        a.z,
        b.x,
        b.y,
        b.z,
        blockBox(t, k, ahead),
        BALL + REACH,
      );
      if (at >= 0 && at < out.at) {
        out.at = at;
        out.kind = "target";
        out.target = t;
        out.block = k;
      }
    }
  }
  if (cover.up > 0.6) {
    const at = segBox(a.x, a.y, a.z, b.x, b.y, b.z, cover, BALL);
    if (at >= 0 && at < out.at) {
      out.at = at;
      out.kind = "cover";
    }
  }
  if (b.y < BALL && a.y > b.y) {
    const at = clamp((a.y - BALL) / (a.y - b.y));
    if (at < out.at) {
      out.at = at;
      out.kind = "floor";
    }
  }
  if (b.z > L.back && b.y < L.wall) {
    const at = clamp((L.back - a.z) / (b.z - a.z));
    if (at < out.at) {
      out.at = at;
      out.kind = "wall";
    }
  }
  if (Math.abs(b.x) > L.side && b.y < L.wall) {
    const e = Math.sign(b.x) * L.side;
    const at = clamp((e - a.x) / (b.x - a.x || 1e-6));
    if (at < out.at) {
      out.at = at;
      out.kind = "side";
    }
  }
  if (b.z > 70) {
    out.kind = "gone";
    out.at = 1;
  }
  if (!out.kind) return false;
  const k = out.at;
  out.x = a.x + (b.x - a.x) * k;
  out.y = a.y + (b.y - a.y) * k;
  out.z = a.z + (b.z - a.z) * k;
  return true;
};

/**
 * Runs the whole flight ahead of time. `arc` keeps every sample in flat
 * arrays, allocated once: position, vertical speed, and how it ends.
 */
export const createArc = () => ({
  n: 0,
  x: new Float32Array(MAX_SAMPLES),
  y: new Float32Array(MAX_SAMPLES),
  z: new Float32Array(MAX_SAMPLES),
  vy: new Float32Array(MAX_SAMPLES),
  vx: 0,
  vz: 0,
  vy0: 0,
  time: 0,
  end: { kind: null, at: 0, x: 0, y: 0, z: 0, target: null, block: null },
});

const probe = createBall();
const before = createBall();
export const predict = (L, targets, cover, arc, start) => {
  Object.assign(probe, start);
  arc.vx = probe.vx;
  arc.vz = probe.vz;
  arc.vy0 = probe.vy;
  arc.n = 0;
  arc.end.kind = null;
  for (let i = 0; i < MAX_SAMPLES; i++) {
    arc.x[i] = probe.x;
    arc.y[i] = probe.y;
    arc.z[i] = probe.z;
    arc.vy[i] = probe.vy;
    arc.n = i + 1;
    before.x = probe.x;
    before.y = probe.y;
    before.z = probe.z;
    stepBall(probe);
    if (trace(L, targets, cover, before, probe, probe.t, arc.end)) {
      arc.time = probe.t;
      break;
    }
  }
  return arc;
};
