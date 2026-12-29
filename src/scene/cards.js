import { clamp, damp } from "./math";

/*
  Loose playing cards. Each one is simulated edge-on, as a thin plate in 2D:
  air barely slows it along its length and stops it hard across its face. That
  one difference is what makes paper glide, stall, flip and flutter.

  A fixed pool: throwing more than it holds takes the oldest card back.
*/

const POOL = 26;
const G = 950;
const ALONG = 0.55; // drag along the plate, per second
const ACROSS = 6.4; // drag across it
const TWIST = 0.0011; // how much sliding sideways turns the plate
const REST = 13; // seconds on the floor
const FADE = 1.6;

export const createCards = (rnd, faces) => {
  const pool = Array.from({ length: POOL }, () => ({ on: false, down: false }));
  let next = 0;

  /** One card leaves (x, y) at `angle`, edge first like a thrown card. */
  const deal = (x, y, angle, speed, k, land) => {
    const c = pool[next];
    next = (next + 1) % POOL;
    Object.assign(c, {
      on: true,
      down: false,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      rot: angle + (rnd() - 0.5) * 0.5,
      spin: (rnd() - 0.5) * 9,
      flip: rnd() * 6,
      roll: 2.5 + rnd() * 5,
      face: Math.floor(rnd() * faces),
      k,
      land,
      age: 0,
      fade: 1,
    });
    return c;
  };

  const land = (c) => {
    c.down = true;
    c.y = c.land;
    c.age = 0;
    // Whatever side it was falling on is the side you see.
    c.flip = Math.cos(c.flip) > 0 ? 0 : Math.PI;
    c.vx *= 0.35;
    c.spin *= 0.25;
  };

  return {
    pool,
    deal,
    /** Reduced motion: the cards are simply there. */
    lay(x, y, k) {
      land(deal(x, y, rnd() * 3, 0, k, y));
    },
    /** Air pushing past (rings, the ball, a quick hand) lifts what lies there. */
    gust(x, y, r, power) {
      for (const c of pool) {
        if (!c.on) continue;
        const dx = c.x - x;
        const dy = c.y - y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > r) continue;
        const p = power * (1 - d / r);
        c.vx += (dx / d) * p;
        if (c.down && p > 90) {
          c.down = false;
          c.vy = -p * 0.9;
          c.spin = (rnd() - 0.5) * 8;
          c.roll = 3 + rnd() * 5;
        }
      }
    },
    step(dt, s, x0, x1) {
      for (const c of pool) {
        if (!c.on) continue;
        c.age += dt;
        if (c.down) {
          c.vx = damp(c.vx, 0, 5, dt);
          c.spin = damp(c.spin, 0, 5, dt);
          c.x = clamp(c.x + c.vx * dt, x0, x1);
          c.rot += c.spin * dt;
          c.fade = clamp((REST + FADE - c.age) / FADE);
          if (c.fade <= 0) c.on = false;
          continue;
        }
        const tx = Math.cos(c.rot);
        const ty = Math.sin(c.rot);
        let along = c.vx * tx + c.vy * ty;
        let across = -c.vx * ty + c.vy * tx;
        c.spin +=
          (-along * across * TWIST) / s - c.spin * 1.7 * dt * 60 * 0.016;
        c.spin = clamp(c.spin, -11, 11);
        along *= Math.exp(-ALONG * dt);
        across *= Math.exp(-ACROSS * dt);
        c.vx = along * tx - across * ty;
        c.vy = along * ty + across * tx + G * s * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.spin * dt;
        c.flip += c.roll * dt;
        c.roll = damp(c.roll, 2.2, 0.8, dt);
        if (c.x < x0 || c.x > x1) {
          c.x = clamp(c.x, x0, x1);
          c.vx *= -0.4;
        }
        if (c.y >= c.land && c.vy > 0) land(c);
      }
    },
  };
};
