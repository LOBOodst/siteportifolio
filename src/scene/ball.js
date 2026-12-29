import { clamp, damp, Spring } from "./math";

/*
  The ball: a circle against boxes and circles, plus things it only brushes.

  Held, it hangs from the hand on a spring instead of sticking to it, which is
  all the weight it needs: it lags, swings under the pointer, and leaves with
  the speed it really had.
*/

const G = 1750;
const HAND = 210; // spring to the hand
const GRIP = 17; // and its damping
const TOP = 2100; // fastest throw, px/s

export const createBall = () => ({
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 20,
  k: 1,
  rot: 0.4,
  floor: 0,
  placed: false,
  held: false,
  squash: new Spring(0, 320, 13),
  // Towards the viewer: a hit on the wall pops it out a little.
  near: new Spring(0, 90, 9),
  inside: new Set(),
});

/** Pushes the ball out of one solid. Returns how hard it hit. */
const resolve = (b, o) => {
  let px;
  let py;
  let reach;
  if (o.r) {
    px = o.x;
    py = o.y;
    reach = b.r + o.r;
  } else {
    px = clamp(b.x, o.x0, o.x1);
    py = clamp(b.y, o.y0, o.y1);
    reach = b.r;
  }
  let dx = b.x - px;
  let dy = b.y - py;
  let d = Math.hypot(dx, dy);
  if (d >= reach) return 0;
  if (d < 0.01) {
    // Centre inside a box: leave through the top.
    dx = 0;
    dy = -1;
    d = 1;
    py = o.y0 ?? py;
  }
  const nx = dx / d;
  const ny = dy / d;
  b.x = px + nx * reach;
  b.y = py + ny * reach;
  const into = b.vx * nx + b.vy * ny;
  if (into >= 0) return 0;
  const bounce = o.bounce ?? 0.6;
  b.vx -= (1 + bounce) * into * nx;
  b.vy -= (1 + bounce) * into * ny;
  return -into;
};

/**
 * One step. `world` holds the bounds, `solids` (bounce off) and `zones`
 * (brush past); `onHit(id, speed, vx)` tells the room about both.
 */
export const stepBall = (b, dt, world, s, hand, onHit) => {
  if (b.held) {
    b.vx += ((hand.x - b.x) * HAND - b.vx * GRIP) * dt;
    b.vy += ((hand.y - b.y) * HAND - b.vy * GRIP + G * s * 0.6) * dt;
  } else {
    b.vy += G * s * dt;
  }
  const v = Math.hypot(b.vx, b.vy);
  const most = TOP * s;
  if (v > most) {
    b.vx *= most / v;
    b.vy *= most / v;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  for (const o of world.solids) {
    const hit = resolve(b, o);
    if (hit > 60 * s) {
      b.squash.kick(clamp(hit / (150 * s), 0, 4.5));
      onHit(o.id, hit, b.vx);
    }
  }
  for (const z of world.zones) {
    const inside =
      b.x > z.x - b.r * 0.3 &&
      b.x < z.x + z.w + b.r * 0.3 &&
      b.y > z.y - b.r * 0.3 &&
      b.y < z.y + z.h + b.r * 0.3;
    if (!inside) {
      b.inside.delete(z.id);
      continue;
    }
    if (b.inside.has(z.id)) continue;
    b.inside.add(z.id);
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 170 * s) continue;
    onHit(z.id, speed, b.vx);
    if (b.held || !z.give) continue;
    // Something flat on the wall: most of the throw stays there.
    b.vx *= z.give;
    b.vy = b.vy * 0.45 - 60 * s;
    b.near.kick(clamp(speed / (260 * s), 0, 5));
  }

  const rest = b.floor - b.r;
  if (b.y > rest) {
    b.y = rest;
    if (b.vy > 70 * s) {
      const hit = b.vy;
      b.squash.kick(clamp(hit / (130 * s), 0, 5));
      b.vy *= -0.58;
      onHit("floor", hit, b.vx);
    } else b.vy = Math.min(0, b.vy);
    b.vx = damp(b.vx, 0, b.held ? 0 : 0.8, dt);
    if (!b.held && Math.abs(b.vx) < 3) b.vx = 0;
  }
  const lo = world.x0 + b.r;
  const hi = world.x1 - b.r;
  if (b.x < lo || b.x > hi) {
    b.x = clamp(b.x, lo, hi);
    if (Math.abs(b.vx) > 80 * s) {
      b.squash.kick(2);
      onHit("side", Math.abs(b.vx), b.vx);
    }
    b.vx *= -0.6;
  }
  if (b.y < world.y0 + b.r) {
    b.y = world.y0 + b.r;
    b.vy = Math.abs(b.vy) * 0.4;
  }

  const roll = b.held ? 0.35 : 1;
  b.rot += ((b.vx * dt) / b.r) * roll;
  b.squash.step(dt);
  b.near.step(dt);
};
