import { clamp, lerp, noise, Spring, TAU } from "../../../scene/math";
import { createPen, ellipse, INK } from "../../../scene/night/ink";
import { makeSprite } from "../../../scene/sprite";
import { G } from "./art";
import { stroke } from "./draw";
import { px, py } from "./range";

/*
  The slow moment: a jointed wooden mannequin, held up by threads.

  The chance shown for each part is not a made-up number. A shot can land
  anywhere in a cone, and SHOTS fixed samples stand for that cone. The chance
  of a part is how many of those samples land on it right now, with the limbs
  swinging and the crate in the way. When you fire, one of the very same
  samples is picked, so 42% really is 27 out of 64.
*/

export const PARTS = ["head", "body", "armL", "armR", "legL", "legR"];
export const WORTH = { head: 3, body: 2, armL: 1, armR: 1, legL: 1, legR: 1 };
export const NEEDED = 3;
export const SHOTS = 64;
export const PZ = 13;
const TOP = 15; // the threads go up to here
const HIP = 1.28;

// Unit samples of a round normal distribution, spread evenly (sunflower).
export const CONE = Array.from({ length: SHOTS }, (_, i) => {
  const r = Math.sqrt(-2 * Math.log(1 - (i + 0.5) / SHOTS));
  const a = i * 2.399963;
  return [Math.cos(a) * r, Math.sin(a) * r];
});

const U = 100; // sprite units per metre
const LEN = { arm1: 0.44, arm2: 0.5, leg1: 0.6, leg2: 0.62 };

/* ------------------------------------------------------------- the pieces */

const wood = (pen, pts, o = {}) => {
  const poly = pen.shape(pts, {
    fill: G.yellow,
    w: 2.6,
    edge: 0.42,
    blotch: 0.2,
    ...o,
  });
  return poly;
};
const grainLines = (pen, poly, angle, gap = 7) =>
  pen.hatch(poly, {
    angle,
    gap,
    w: 1.1,
    color: "#5d3a18",
    alpha: 0.42,
    len: 30,
    wob: 1.2,
  });
const knob = (pen, x, y, r) => {
  pen.shape(ellipse(x, y, r, r, 9), {
    fill: G.yellowDark,
    w: 2.2,
    edge: 0.4,
  });
  pen.ctx.fillStyle = "rgba(255,236,190,0.45)";
  pen.ctx.beginPath();
  pen.ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.2, -0.6, 0, TAU);
  pen.ctx.fill();
};

/** A limb piece lying along +x: thick at the joint, thinner at the end. */
const limb = (ctx, seed, len, a, b, end) => {
  const pen = createPen(ctx, seed);
  const p = wood(pen, [
    [2, -a * 0.8, 1],
    [len * 0.3, -a * 1.12],
    [len * 0.75, -b * 1.05],
    [len - 3, -b * 0.8, 1],
    [len - 3, b * 0.8, 1],
    [len * 0.7, b * 1.1],
    [len * 0.3, a],
    [2, a * 0.8, 1],
  ]);
  grainLines(pen, p, 0.06, 5);
  if (end === "hand") {
    const h = wood(pen, [
      [len - 4, -6, 1],
      [len + 9, -9],
      [len + 24, -5],
      [len + 27, 1],
      [len + 14, 4],
      [len + 12, 11],
      [len + 5, 9],
      [len - 4, 6, 1],
    ]);
    grainLines(pen, h, 0.1, 5);
  }
  if (end === "foot") {
    wood(pen, [
      [len - 6, -8, 1],
      [len + 8, -9],
      [len + 13, 6],
      [len + 11, 24],
      [len + 2, 27],
      [len - 5, 12],
      [len - 7, 6, 1],
    ]);
  }
  knob(pen, 0, 0, a * 0.92);
};

const paintBody = (ctx) => {
  const pen = createPen(ctx, 52);
  // hips
  const hips = wood(pen, [
    [-17, -14, 1],
    [0, -18],
    [17, -14, 1],
    [22, 2],
    [12, 13],
    [0, 9],
    [-12, 13],
    [-22, 2],
  ]);
  grainLines(pen, hips, 0.1);
  knob(pen, 0, -20, 11);
  // chest
  const chest = wood(pen, [
    [-13, -26, 1],
    [-21, -44],
    [-31, -66],
    [-24, -77, 1],
    [0, -80],
    [24, -77, 1],
    [31, -66],
    [21, -44],
    [13, -26, 1],
    [0, -23],
  ]);
  grainLines(pen, chest, 1.45);
  // a sewn seam down the middle and a cloth patch where the heart would be
  pen.line(
    [
      [1, -78],
      [-1, -50],
      [1, -26],
    ],
    { w: 1.6, alpha: 0.8 },
  );
  pen.patch(
    [
      [6, -68, 1],
      [22, -66, 1],
      [20, -50, 1],
      [5, -52, 1],
    ],
    { fill: "#7a2a2c", ink2: "#d9cfb4", print: "stripe", w: 1.6 },
  );
  pen.stitches(
    [
      [6, -68, 1],
      [22, -66, 1],
      [20, -50, 1],
      [5, -52, 1],
    ],
    { closed: true, gap: 6, len: 6, w: 1.1, holes: false },
  );
};

const paintHead = (ctx) => {
  const pen = createPen(ctx, 61);
  const p = wood(pen, [
    [0, -57],
    [17, -51],
    [23, -33],
    [16, -12],
    [0, -3],
    [-16, -12],
    [-23, -33],
    [-17, -51],
  ]);
  grainLines(pen, p, 1.4, 6);
  // The pencil cross every wooden mannequin starts with. No face.
  pen.line(
    [
      [1, -56],
      [4, -32],
      [1, -5],
    ],
    { w: 1.5, alpha: 0.75 },
  );
  pen.line(
    [
      [-22, -30],
      [0, -25],
      [22, -31],
    ],
    { w: 1.5, alpha: 0.75 },
  );
};

const paintCrate = (ctx) => {
  const pen = createPen(ctx, 71);
  const p = pen.shape(
    [
      [-42, -78, 1],
      [40, -81, 1],
      [43, 1, 1],
      [-41, 2, 1],
    ],
    { fill: "#5d4a4d", w: 3, edge: 0.4 },
  );
  pen.inside(p, () => {
    for (const y of [-54, -27])
      pen.line(
        [
          [-46, y],
          [46, y + 2],
        ],
        { w: 2, taper: 0 },
      );
    pen.hatch(p, { angle: 0.05, gap: 6, w: 1, alpha: 0.4, len: 30 });
  });
  for (const s of [
    [
      [-40, -76],
      [40, -2],
    ],
    [
      [-40, -76, 1],
      [-28, -77, 1],
      [-28, 0, 1],
      [-40, 0, 1],
    ],
  ])
    if (s.length === 2) pen.line(s, { w: 7, color: "#3a2a30", taper: 0 });
    else pen.shape(s, { fill: "#6c5458", w: 2 });
  pen.shape(
    [
      [28, -79, 1],
      [40, -79, 1],
      [42, 0, 1],
      [30, 0, 1],
    ],
    { fill: "#6c5458", w: 2 },
  );
};

export const createPuppetArt = (dpr) => {
  const r = dpr * 1.7;
  return {
    arm1: makeSprite(70, 40, 14, 20, r, (c) => limb(c, 1, 44, 10, 8)),
    arm2: makeSprite(90, 44, 14, 20, r, (c) => limb(c, 2, 42, 9, 6, "hand")),
    leg1: makeSprite(90, 48, 16, 24, r, (c) => limb(c, 3, 60, 14, 10)),
    leg2: makeSprite(100, 60, 14, 22, r, (c) => limb(c, 4, 56, 11, 7, "foot")),
    body: makeSprite(80, 110, 40, 88, r, paintBody),
    head: makeSprite(60, 72, 30, 64, r, paintHead),
    crate: makeSprite(104, 100, 52, 88, r, paintCrate),
  };
};

/* ----------------------------------------------------------- the skeleton */

const hang = -Math.PI / 2;

export const createPuppet = (host, layout) => {
  let L = layout;
  const art = createPuppetArt(Math.min(2, window.devicePixelRatio || 1));
  let x0 = L.narrow ? 0 : -0.35;
  const s = {
    x: new Spring(0, 26, 2.2),
    y: new Spring(5.5, 46, 5),
    tilt: new Spring(0, 30, 2.6),
    head: new Spring(0, 60, 4),
    neck: new Spring(0, 70, 3.4),
    limbs: {},
  };
  const limbOf = (side, a1, a2, k) => ({
    side,
    t1: a1,
    t2: a2,
    a1: new Spring(a1, k, k * 0.09),
    a2: new Spring(a2, k * 1.1, k * 0.09),
    cut: false,
  });
  s.limbs.armL = limbOf(-1, 0.06, 0.12, 60);
  s.limbs.armR = limbOf(1, 0.03, 0.1, 60);
  s.limbs.legL = limbOf(-1, hang + 0.13, hang + 0.03, 44);
  s.limbs.legR = limbOf(1, hang + 0.1, hang + 0.04, 44);

  const j = {}; // joint positions in metres, written every step
  for (const k of ["armL", "armR", "legL", "legR"])
    j[k] = { x0: 0, y0: 0, x1: 0, y1: 0, x2: 0, y2: 0 };
  j.head = { x: 0, y: 0, nx: 0, ny: 0 };
  j.body = { x: 0, y: 0, tx: 0, ty: 0 };
  const crate = { x: x0 - 0.61, y: 0, w: 0.44, h: 0.8 };

  const cuts = { head: -1, body: -1, armL: -1, armR: -1, legL: -1, legR: -1 };
  const marks = [];
  let t = 0;
  let points = 0;
  let fallen = false;
  let fallV = 0;
  let baseY = HIP;

  const solve = () => {
    const cx = x0 + s.x.v;
    const cy = baseY + s.y.v;
    const c = Math.cos(s.tilt.v);
    const n = Math.sin(s.tilt.v);
    const put = (lx, ly, o, a, b) => {
      o[a] = cx + lx * c - ly * n;
      o[b] = cy + lx * n + ly * c;
    };
    put(0, 0, j.body, "x", "y");
    put(0, 0.72, j.body, "tx", "ty");
    put(0, 0.8, j.head, "nx", "ny");
    const ha = s.tilt.v + s.head.v;
    const reach = 0.29 + Math.max(-0.04, s.neck.v);
    j.head.x = j.head.nx - Math.sin(ha) * reach;
    j.head.y = j.head.ny + Math.cos(ha) * reach;
    for (const k of ["armL", "armR", "legL", "legR"]) {
      const l = s.limbs[k];
      const o = j[k];
      const arm = k[0] === "a";
      put(l.side * (arm ? 0.29 : 0.13), arm ? 0.68 : -0.02, o, "x0", "y0");
      const l1 = arm ? LEN.arm1 : LEN.leg1;
      const l2 = arm ? LEN.arm2 : LEN.leg2;
      const tl = s.tilt.v * l.side * (l.cut ? 0 : 1);
      o.x1 = o.x0 + l.side * Math.cos(l.a1.v + tl) * l1;
      o.y1 = o.y0 + Math.sin(l.a1.v + tl) * l1;
      o.x2 = o.x1 + l.side * Math.cos(l.a2.v + tl) * l2;
      o.y2 = o.y1 + Math.sin(l.a2.v + tl) * l2;
      if (fallen) {
        // Limbs pile up on the floor instead of going through it.
        if (o.y1 < 0.08) o.y1 = 0.08;
        if (o.y2 < 0.06) o.y2 = 0.06;
      }
    }
  };
  solve();

  const near = (x, y, ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
    return Math.hypot(x - ax - dx * k, y - ay - dy * k);
  };

  /** Which part covers this point of the plane? Arms are in front. */
  const partAt = (x, y, grow = 0.09) => {
    if (
      Math.abs(x - crate.x) < crate.w + grow * 0.6 &&
      y < crate.h + grow * 0.6
    )
      return "crate";
    for (const k of ["armL", "armR"]) {
      const o = j[k];
      const d = Math.min(
        near(x, y, o.x0, o.y0, o.x1, o.y1),
        near(x, y, o.x1, o.y1, o.x2, o.y2),
      );
      if (d < 0.08 + grow) return k;
    }
    if (Math.hypot((x - j.head.x) * 1.16, y - j.head.y) < 0.21 + grow * 0.5)
      return "head";
    if (near(x, y, j.body.x, j.body.y, j.body.tx, j.body.ty) < 0.25 + grow)
      return "body";
    for (const k of ["legL", "legR"]) {
      const o = j[k];
      const d = Math.min(
        near(x, y, o.x0, o.y0, o.x1, o.y1),
        near(x, y, o.x1, o.y1, o.x2, o.y2),
      );
      if (d < 0.1 + grow) return k;
    }
    return null;
  };

  const spot = { x: 0, y: 0 };
  /** Where you aim when you pick a part. */
  const aimAt = (part) => {
    if (part === "head") {
      spot.x = j.head.x;
      spot.y = j.head.y;
    } else if (part === "body") {
      spot.x = lerp(j.body.x, j.body.tx, 0.6);
      spot.y = lerp(j.body.y, j.body.ty, 0.6);
    } else {
      const o = j[part];
      const k = part[0] === "a" ? 1 : 0.72;
      spot.x = lerp(o.x0, o.x1, k);
      spot.y = lerp(o.y0, o.y1, k);
    }
    return spot;
  };

  const api = {
    j,
    crate,
    chance: { head: 0, body: 0, armL: 0, armR: 0, legL: 0, legR: 0 },
    sigma: 0.25,
    get points() {
      return points;
    },
    get fallen() {
      return fallen;
    },
    /** Zoomed in, the middle of the figure. */
    get middle() {
      return HIP + 0.12;
    },
    get x0() {
      return x0;
    },
    partAt,
    aimAt,

    measure() {
      for (const p of PARTS) {
        const a = aimAt(p);
        const ax = a.x;
        const ay = a.y;
        let n = 0;
        for (const [ox, oy] of CONE)
          if (partAt(ax + ox * api.sigma, ay + oy * api.sigma) === p) n += 1;
        api.chance[p] = n;
      }
    },

    hit(part, hx, hy, push) {
      points += WORTH[part];
      cuts[part] = 0;
      marks.push({ part, x: hx, y: hy, seed: marks.length });
      s.x.kick(push * 0.9);
      s.tilt.kick(-push * 0.8);
      s.y.kick(0.6);
      if (part === "head") {
        s.neck.t = 0.3;
        s.neck.kick(5);
        s.head.t = push > 0 ? -0.5 : 0.5;
        s.head.kick(-push * 5);
        s.head.k = 26;
        s.head.c = 1.6;
      } else if (part === "body") {
        s.x.kick(push * 1.2);
        for (const k in s.limbs) s.limbs[k].a1.kick(1.5);
      } else {
        const l = s.limbs[part];
        l.cut = true;
        l.t1 = hang + 0.05;
        l.t2 = hang + 0.02;
        l.a1.k = 20;
        l.a1.c = 1.5;
        l.a2.k = 26;
        l.a2.c = 1.3;
        l.a1.kick(part[0] === "a" ? 3 : 2);
        l.a2.kick(-6);
      }
    },

    /** Every thread goes at once. */
    collapse() {
      if (fallen) return;
      fallen = true;
      for (const p of PARTS) if (cuts[p] < 0) cuts[p] = 0;
      s.tilt.t = s.x.vel > 0 ? -1.25 : 1.25;
      s.tilt.k = 9;
      s.tilt.c = 2.4;
      for (const k in s.limbs) {
        const l = s.limbs[k];
        l.cut = true;
        l.t1 = k[0] === "a" ? -0.7 : -0.32;
        l.t2 = k[0] === "a" ? -0.25 : -0.12;
        l.a1.k = 26;
        l.a1.c = 3;
        l.a2.k = 26;
        l.a2.c = 3;
      }
    },

    /** Returns true on the step the body meets the floor. */
    step(dt) {
      t += dt;
      let landed = false;
      const calm = host.reduced ? 0.35 : 1;
      if (fallen) {
        fallV -= 13 * dt;
        baseY += fallV * dt;
        if (baseY < 0.3) {
          landed = fallV < -2;
          baseY = 0.3;
          fallV *= -0.28;
        }
      } else {
        s.x.t = noise(t * 0.5) * 0.14 * calm;
        s.tilt.t = noise(t * 0.42 + 7) * 0.07 * calm;
        for (const k in s.limbs) {
          const l = s.limbs[k];
          const w = l.cut ? 0.05 : 0.17;
          l.a1.t = l.t1 + noise(t * 0.7 + l.side * 9 + l.t1) * w * calm;
          l.a2.t = l.t2 + noise(t * 0.8 + l.side * 5 + l.t2) * w * calm;
        }
      }
      s.x.step(dt);
      s.y.step(dt);
      if (s.y.v < 0 && s.y.vel < 0 && !fallen) {
        // It comes down on its feet and bounces on the threads.
        s.y.v = 0;
        s.y.vel *= -0.4;
      }
      s.tilt.step(dt);
      s.head.step(dt);
      s.neck.step(dt);
      for (const k in s.limbs) {
        s.limbs[k].a1.step(dt);
        s.limbs[k].a2.step(dt);
      }
      for (const p of PARTS) if (cuts[p] >= 0) cuts[p] += dt;
      solve();
      return landed;
    },
    /** The stage changed shape: stand where the new picture wants it. */
    resize(next) {
      L = next;
      x0 = L.narrow ? 0 : -0.35;
      crate.x = x0 - 0.61;
      solve();
    },
    enter() {
      s.y.set(5.5);
      s.y.t = 0;
    },

    draw(ctx, hot, glow) {
      const k = L.f / PZ;
      const X = (x) => px(L, x, PZ);
      const Y = (y) => py(L, y, PZ);
      const f = k / U;

      // shadow
      ctx.globalAlpha = 0.45 * clamp(1 - s.y.v * 0.4);
      ctx.fillStyle = "#0c070b";
      ctx.beginPath();
      ctx.ellipse(X(j.body.x), Y(0), 0.75 * k, 0.13 * k, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;

      // threads
      const string = (p, x, y, topX) => {
        const c = cuts[p];
        const tx = X(x0 + topX);
        const ty = Y(TOP);
        ctx.lineWidth = Math.max(0.7, 0.014 * k);
        if (c < 0) {
          ctx.beginPath();
          ctx.moveTo(X(x), Y(y));
          ctx.lineTo(tx, ty);
          ctx.stroke();
          return;
        }
        // Cut: the upper piece jumps back up, a short end stays on the wood.
        const up = clamp(c * 2.2);
        if (up < 1) {
          const e = lerp(y + 0.3, TOP, up);
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.quadraticCurveTo(
            X(x) + Math.sin(c * 30) * 0.2 * k,
            Y(e + 0.6),
            X(x) + Math.sin(c * 24) * 0.14 * k,
            Y(e),
          );
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(X(x), Y(y));
        ctx.quadraticCurveTo(
          X(x + 0.08),
          Y(y - 0.04),
          X(x + 0.05 + Math.sin(c * 5) * 0.03),
          Y(Math.max(0.02, y - 0.2)),
        );
        ctx.stroke();
      };
      ctx.strokeStyle = "#e8dcbd";
      string("legL", j.legL.x1, j.legL.y1, -0.5);
      string("legR", j.legR.x1, j.legR.y1, 0.5);

      const piece = (sp, x, y, a, side) => {
        ctx.save();
        ctx.translate(X(x), Y(y));
        ctx.scale(side * f, f);
        ctx.rotate(-a);
        sp.draw(ctx);
        ctx.restore();
      };
      const limbDraw = (key, a, b) => {
        const l = s.limbs[key];
        const o = j[key];
        const a1 = Math.atan2(o.y1 - o.y0, (o.x1 - o.x0) * l.side);
        const a2 = Math.atan2(o.y2 - o.y1, (o.x2 - o.x1) * l.side);
        piece(a, o.x0, o.y0, a1, l.side);
        piece(b, o.x1, o.y1, a2, l.side);
      };
      limbDraw("legL", art.leg1, art.leg2);
      limbDraw("legR", art.leg1, art.leg2);

      // neck spring, only seen once the head has popped off
      const out = s.neck.v;
      if (out > 0.03) {
        ctx.strokeStyle = INK;
        for (let p = 0; p < 2; p++) {
          ctx.strokeStyle = p ? "#b9b0b4" : INK;
          ctx.lineWidth = (p ? 0.03 : 0.065) * k;
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) {
            const q = i / 24;
            const cx = lerp(j.head.nx, j.head.x, q * 0.8);
            const cy = lerp(j.head.ny, j.head.y, q * 0.8);
            const w = Math.sin(q * TAU * 4) * 0.075;
            if (i) ctx.lineTo(X(cx + w), Y(cy));
            else ctx.moveTo(X(cx), Y(cy));
          }
          ctx.stroke();
        }
      }
      ctx.save();
      ctx.translate(X(j.body.x), Y(j.body.y));
      ctx.scale(f, f);
      ctx.rotate(-s.tilt.v);
      art.body.draw(ctx);
      ctx.restore();
      ctx.save();
      ctx.translate(X(j.head.x), Y(j.head.y));
      ctx.scale(f, f);
      ctx.rotate(-s.tilt.v - s.head.v);
      ctx.translate(0, 30);
      art.head.draw(ctx);
      ctx.restore();
      limbDraw("armL", art.arm1, art.arm2);
      limbDraw("armR", art.arm1, art.arm2);

      ctx.strokeStyle = "#e8dcbd";
      string("body", j.body.tx, j.body.ty + 0.02, 0.12);
      string("head", j.head.x, j.head.y + 0.25, -0.05);
      string("armL", j.armL.x2, j.armL.y2, -1.15);
      string("armR", j.armR.x2, j.armR.y2, 1.15);

      // cracks where the wood was hit
      for (const m of marks) {
        const a = aimAt(m.part);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const q = i * 1.05 + m.seed;
          const r = (0.07 + 0.05 * Math.abs(noise(i * 3 + m.seed))) * k;
          stroke(
            ctx,
            X(a.x + m.x),
            Y(a.y + m.y),
            X(a.x + m.x) + Math.cos(q) * r,
            Y(a.y + m.y) + Math.sin(q) * r,
            0.03 * k,
            i,
          );
        }
        ctx.arc(X(a.x + m.x), Y(a.y + m.y), 0.035 * k, 0, TAU);
        ctx.fillStyle = INK;
        ctx.fill();
      }

      // outline of the part you are about to pick
      if (hot && glow > 0.02) {
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.globalAlpha = glow;
        for (let p = 0; p < 2; p++) {
          ctx.strokeStyle = p ? "#ff7e70" : "rgba(16,10,18,0.8)";
          ctx.lineWidth = p ? 0.022 * k : 0.05 * k;
          ctx.setLineDash([0.09 * k, 0.07 * k]);
          ctx.lineDashOffset = -t * 0.6 * k;
          ctx.beginPath();
          if (hot === "head")
            ctx.ellipse(
              X(j.head.x),
              Y(j.head.y),
              0.33 * k,
              0.38 * k,
              -s.tilt.v - s.head.v,
              0,
              TAU,
            );
          else if (hot === "body") {
            const a = Math.atan2(j.body.tx - j.body.x, j.body.ty - j.body.y);
            ctx.ellipse(
              X((j.body.x + j.body.tx) / 2),
              Y((j.body.y + j.body.ty) / 2),
              0.42 * k,
              0.62 * k,
              a,
              0,
              TAU,
            );
          } else {
            const o = j[hot];
            const w = (hot[0] === "a" ? 0.19 : 0.21) * k;
            const a = Math.atan2(Y(o.y2) - Y(o.y0), X(o.x2) - X(o.x0));
            const nx = -Math.sin(a) * w;
            const ny = Math.cos(a) * w;
            ctx.moveTo(X(o.x0) + nx, Y(o.y0) + ny);
            ctx.quadraticCurveTo(
              X(o.x1) + nx * 1.1,
              Y(o.y1) + ny * 1.1,
              X(o.x2) + nx,
              Y(o.y2) + ny,
            );
            ctx.arc(
              X(o.x2),
              Y(o.y2),
              w,
              a + Math.PI / 2,
              a - Math.PI / 2,
              true,
            );
            ctx.quadraticCurveTo(
              X(o.x1) - nx * 1.1,
              Y(o.y1) - ny * 1.1,
              X(o.x0) - nx,
              Y(o.y0) - ny,
            );
            ctx.arc(
              X(o.x0),
              Y(o.y0),
              w,
              a - Math.PI / 2,
              a + Math.PI / 2,
              true,
            );
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // the crate in front of one leg
      ctx.save();
      ctx.translate(X(crate.x), Y(0) + 0.05 * k);
      ctx.scale(f * 1.04, f * 1.04);
      art.crate.draw(ctx);
      ctx.restore();
    },
  };
  return api;
};
