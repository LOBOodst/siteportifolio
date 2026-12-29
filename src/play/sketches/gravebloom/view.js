import { clamp, lerp, noise, TAU } from "../../../scene/math";
import { FOLK, K } from "./art";
import { LANE, RINGS, TREE_R } from "./garden";

/* Puts the garden on screen: flattened circle, stepped rings, standing figures. */

const EDGES = [RINGS[2][1], RINGS[1][1], RINGS[0][1], TREE_R];

/** How high the ground is at radius r, in steps. Soft at the edges. */
export const stepAt = (r) => {
  let e = 0;
  for (const edge of EDGES) e += clamp((edge + 0.012 - r) / 0.024);
  return e;
};

export const createView = (L) => {
  const rx = (r) => r * L.R;
  const ry = (r) => r * L.R * L.tilt;
  const out = { x: 0, y: 0 };
  const v = {
    /** Polar to screen. Returns a shared object: read it at once. */
    at(a, r, up = 0) {
      out.x = L.cx + Math.cos(a) * rx(r);
      out.y = L.cy + Math.sin(a) * ry(r) - stepAt(r) * L.lift - up;
      return out;
    },
    /** Screen to polar, on the plane of `steps`. */
    polar(px, py, steps) {
      const x = (px - L.cx) / L.R;
      const y = (py - L.cy + steps * L.lift) / (L.R * L.tilt);
      return { a: Math.atan2(y, x), r: Math.hypot(x, y) };
    },
    /** Path of a slice of the circle, lying on the ground at `steps`. */
    slice(ctx, a0, a1, r0, r1, steps, up = 0) {
      const y = L.cy - steps * L.lift - up;
      ctx.beginPath();
      ctx.ellipse(L.cx, y, rx(r1), ry(r1), 0, a0, a1);
      ctx.ellipse(L.cx, y, rx(r0), ry(r0), 0, a1, a0, true);
      ctx.closePath();
    },
    /** A slice that climbs the steps of the garden with the ground. */
    lane(ctx, a, half, r0, r1) {
      ctx.beginPath();
      for (let s = 0; s < 4; s++) {
        const lo = Math.max(r0, s ? RINGS[3 - s][0] : RINGS[2][1]);
        const hi = Math.min(r1, s ? RINGS[3 - s][1] : 1);
        if (hi <= lo) continue;
        const y = L.cy - s * L.lift;
        ctx.moveTo(
          L.cx + Math.cos(a - half) * rx(hi),
          y + Math.sin(a - half) * ry(hi),
        );
        ctx.ellipse(L.cx, y, rx(hi), ry(hi), 0, a - half, a + half);
        ctx.ellipse(L.cx, y, rx(lo), ry(lo), 0, a + half, a - half, true);
        ctx.closePath();
      }
    },
    /** Which ring is under the pointer? -1 for none. Inner rings are higher. */
    ringAt(px, py) {
      for (let k = 0; k < 3; k++) {
        const { r } = v.polar(px, py, 3 - k);
        if (r < RINGS[0][0] * 0.7) return -1;
        if (r <= RINGS[k][1]) return k;
      }
      const { r } = v.polar(px, py, 1);
      return r < 1.05 ? 2 : -1;
    },
    rx,
    ry,
  };
  return v;
};

const PEGS = [22, 34, 46];

export const drawRing = (ctx, L, art, k, angle, dip) => {
  const r = RINGS[k][1] * L.R;
  const ry = r * L.tilt;
  const top = L.cy - (3 - k) * L.lift + dip;
  const low = L.cy - (2 - k) * L.lift;
  // Its shadow on the ring below
  ctx.fillStyle = "rgba(9,5,12,.42)";
  ctx.beginPath();
  ctx.ellipse(L.cx, low + 5 * L.u, r * 1.015, ry * 1.03, 0, 0, TAU);
  ctx.fill();
  // The side of the wheel, with pegs that travel as it turns
  ctx.beginPath();
  ctx.ellipse(L.cx, low, r, ry, 0, 0, Math.PI);
  ctx.ellipse(L.cx, top, r, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = "#4a2d3d";
  ctx.fill();
  ctx.lineWidth = 2.4 * Math.max(0.7, L.u);
  ctx.strokeStyle = "#0d0a0c";
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < PEGS[k]; i++) {
    const a = angle + (i / PEGS[k]) * TAU;
    const s = Math.sin(a);
    if (s < 0.02) continue;
    const x = L.cx + Math.cos(a) * r;
    ctx.moveTo(x, top + s * ry);
    ctx.lineTo(x, low + s * ry);
  }
  ctx.lineWidth = 2 * Math.max(0.6, L.u);
  ctx.stroke();
  // The top
  ctx.save();
  ctx.translate(L.cx, top);
  ctx.scale(L.s, L.s * L.tilt);
  ctx.rotate(angle);
  art.rings[k].draw(ctx);
  ctx.restore();
};

const shadow = (ctx, w, h) => {
  ctx.fillStyle = "rgba(9,5,12,.45)";
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, TAU);
  ctx.fill();
};

export const drawPlant = (ctx, L, art, p, w, x, y, time) => {
  const grow = w.grow.v;
  if (grow <= 0.02) return;
  const k = L.u * 1.08;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  shadow(ctx, 20 * grow, 11 * grow);
  ctx.save();
  ctx.scale(lerp(0.5, 1, grow), grow);
  art.leaves.draw(ctx);
  ctx.restore();
  // A stem that bends with the turning ring, and droops when it is bitten
  const tired = 1 - p.hp / 5;
  const breathe = Math.sin(time * 2.1 + p.slot * 1.7 + p.ring) * 1.4;
  const lean = w.sway.v * 30 + breathe - Math.cos(w.aim) * w.kick * 9;
  const h = (41 - tired * 15) * grow - w.kick * 3;
  const hx = lean;
  const hy = -h + Math.abs(lean) * 0.16;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.quadraticCurveTo(-lean * 0.25, -h * 0.6, hx, hy);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#0d0a0c";
  ctx.stroke();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = tired > 0.5 ? "#7c7a52" : "#6d9468";
  ctx.stroke();
  // The bell looks where it shoots
  ctx.translate(hx, hy);
  const flip = Math.cos(w.aim) < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  const tilt = flip > 0 ? w.aim : Math.PI - w.aim;
  ctx.rotate(Math.atan2(Math.sin(tilt), Math.cos(tilt)) + tired * 0.5);
  const puff = w.puff;
  ctx.scale(
    grow * (1 - w.kick * 0.24 + puff * 0.16),
    grow * (1 + w.kick * 0.22 - puff * 0.1),
  );
  art.bells[p.ring].draw(ctx);
  ctx.restore();
};

/** `rise` 1 underground .. 0 standing. `spin` is used when it falls apart. */
export const drawZombie = (ctx, L, art, z, w, x, y, time) => {
  const f = FOLK[z.kind];
  const a = art[z.kind];
  const dir = Math.cos(z.a) > 0 ? -1 : 1;
  const k = L.u * f.size;
  const rise = clamp(z.rise / 1.5);
  ctx.save();
  ctx.translate(x, y);
  if (rise > 0) {
    ctx.beginPath();
    ctx.rect(-90 * k, -150 * k, 180 * k, 150 * k + 3);
    ctx.clip();
    ctx.translate(0, rise ** 0.7 * 88 * k);
    ctx.rotate(Math.sin(time * 26) * 0.05 * rise);
  } else shadow(ctx, 19 * k, 8 * k);
  ctx.scale(k * dir, k);
  // A limp: a quick step, then a slow drag
  const walking = rise <= 0 && !z.eating;
  const ph = w.gait;
  const swing = Math.sin(ph + 0.55 * Math.sin(ph));
  const bob = walking ? Math.abs(Math.cos(ph)) * 3 : 0;
  const lunge = z.eating ? w.lunge : 0;
  const bend = w.lean.v * dir;
  const hips = -f.legs;
  const leg = (s) => {
    ctx.save();
    ctx.translate(s * 5, hips);
    ctx.rotate(walking ? s * swing * 0.5 : s * 0.08);
    a.leg.draw(ctx);
    ctx.restore();
  };
  leg(-1);
  leg(1);
  ctx.save();
  ctx.translate(0, hips - bob);
  ctx.rotate(f.lean + bend + lunge * 0.22 + (walking ? swing * 0.05 : 0));
  const sq = w.squash.v;
  ctx.scale(1 + sq, 1 - sq);
  if (a.load) {
    ctx.save();
    ctx.translate(-17, -26);
    ctx.rotate(-0.16 + swing * 0.03);
    (z.hp > z.full / 2 ? a.load : a.stub).draw(ctx);
    ctx.restore();
  }
  const reach = z.eating
    ? 0.1 - lunge * 0.3
    : 0.34 + 0.12 * Math.sin(ph * 0.5 + z.id);
  const arm = (dx, dy, rot) => {
    ctx.save();
    ctx.translate(dx, -f.body + 6 + dy);
    ctx.rotate(rot);
    a.arm.draw(ctx);
    ctx.restore();
  };
  arm(6, 0, reach - 0.24 - f.lean);
  a.body.draw(ctx);
  ctx.save();
  ctx.translate(2 + lunge * 9, -f.body + 1 + lunge * 3);
  ctx.rotate(
    0.1 * Math.sin(ph * 0.5) +
      noise(time * 1.4 + z.id * 3) * 0.12 +
      lunge * 0.3 -
      f.lean * 0.6,
  );
  a.head.draw(ctx);
  ctx.restore();
  arm(-3, 1, reach - f.lean * 0.7);
  if (z.hurt > 0) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = z.hurt * 4;
    a.body.draw(ctx);
    ctx.translate(2, -f.body + 1);
    a.head.draw(ctx);
  }
  ctx.restore();
  ctx.restore();
};

/** What is left of a zombie: the head hops off, the coat sinks. */
export const drawFallen = (ctx, L, art, d) => {
  const f = FOLK[d.kind];
  const a = art[d.kind];
  const k = L.u * f.size;
  const t = d.t;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(k * d.dir, k);
  ctx.globalAlpha = clamp((0.75 - t) / 0.25);
  const sink = clamp(t / 0.4);
  ctx.save();
  ctx.translate(-sink * 6, lerp(-f.legs, 6, sink));
  ctx.rotate(-sink * 0.9);
  ctx.scale(1 + sink * 0.3, 1 - sink * 0.62);
  a.body.draw(ctx);
  ctx.restore();
  const hy = -f.legs - f.body - 150 * t + 420 * t * t;
  ctx.translate(-70 * t * d.push, Math.min(hy, -9));
  ctx.rotate(-t * 9 * d.push);
  a.head.draw(ctx);
  ctx.restore();
};

/** The tree's last defence rolling down its lane: a flash, then a wall of light. */
export const drawWave = (ctx, L, v, lane, calm) => {
  const w = clamp(lane.wave);
  const front = TREE_R + w * (1 - TREE_R);
  const fade = clamp((1 - w) * 2.2);
  const half = LANE * 0.5;
  v.lane(ctx, lane.a, half, TREE_R, 1);
  ctx.fillStyle = `rgba(${K.glow},${(calm ? 0.2 : 0.5) * (1 - w) ** 2})`;
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const tail = Math.max(TREE_R, front - 0.4 + i * 0.1);
    v.lane(ctx, lane.a, half, tail, front);
    ctx.fillStyle = `rgba(247,240,255,${0.17 * fade})`;
    ctx.fill();
  }
  const y = L.cy - stepAt(front) * L.lift;
  const up = 84 * L.u * (1 - w * 0.35);
  const a0 = lane.a - half;
  const a1 = lane.a + half;
  // The wall has a torn top edge, drawn as spikes of light
  const spikes = 23;
  const at = (i, lift, r) => {
    const a = lerp(a0, a1, i / spikes);
    return [L.cx + Math.cos(a) * v.rx(r), y + Math.sin(a) * v.ry(r) - lift];
  };
  for (const [tall, alpha] of [
    [1, 0.34],
    [0.6, 0.45],
    [0.28, 0.75],
  ]) {
    ctx.beginPath();
    for (let i = 0; i <= spikes; i++) ctx.lineTo(...at(i, 0, front));
    for (let i = spikes; i >= 0; i--) {
      const jag = i % 2 ? 1 : 0.55 + 0.25 * noise(i * 3 + w * 14);
      ctx.lineTo(...at(i, up * tall * jag, front + 0.02));
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(250,245,255,${alpha * fade})`;
    ctx.fill();
  }
};
