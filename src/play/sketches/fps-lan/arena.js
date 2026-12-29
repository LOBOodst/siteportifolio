import { clamp, lerp, TAU } from "../../../scene/math";

/*
  The arena, for a wide stage and for a phone. Client and server run the very
  same code from here: prediction only works if both sides agree on the rules.
*/

export const PLAYER_R = 13;
export const BALL_R = 16;
export const TARGET_R = 18;
export const SPEED = 205; // units per second: the most the server allows

const block = (x, y, w, h, tone) => ({ x, y, hx: w / 2, hy: h / 2, tone });

const WIDE = {
  w: 1088,
  h: 492,
  rim: 18,
  start: { x: 110, y: 420 },
  blocks: [
    block(544, 246, 46, 156, 0),
    block(262, 138, 186, 38, 1),
    block(188, 196, 38, 78, 1),
    block(826, 354, 186, 38, 1),
    block(900, 296, 38, 78, 1),
    block(300, 356, 112, 38, 2),
    block(788, 136, 112, 38, 2),
  ],
  // Balls roll on rails you can see, so the danger is never a surprise.
  rails: [
    {
      loop: true,
      pts: [
        [446, 92],
        [642, 92],
        [642, 400],
        [446, 400],
      ],
      time: 6.4,
      balls: [0, 0.5],
    },
    {
      pts: [
        [60, 270],
        [396, 270],
      ],
      time: 4.6,
      balls: [0.2],
    },
    {
      pts: [
        [692, 226],
        [1028, 226],
      ],
      time: 4.6,
      balls: [0.7],
    },
  ],
  // Where targets glide to and fro, in the order they appear
  paths: [
    [200, 440, 370, 440],
    [92, 90, 92, 220],
    [470, 46, 620, 46],
    [700, 62, 900, 62],
    [980, 300, 980, 430],
    [700, 440, 860, 440],
    [470, 446, 620, 446],
    [380, 200, 380, 330],
    [250, 210, 400, 210],
    [1000, 60, 1000, 170],
    [700, 290, 840, 290],
    [180, 60, 380, 60],
  ],
};

const NARROW = {
  w: 500,
  h: 440,
  rim: 16,
  start: { x: 58, y: 382 },
  blocks: [
    block(250, 214, 40, 118, 0),
    block(112, 130, 112, 34, 1),
    block(388, 304, 112, 34, 1),
    block(96, 290, 34, 66, 2),
    block(404, 140, 34, 66, 2),
  ],
  rails: [
    {
      loop: true,
      pts: [
        [186, 96],
        [316, 96],
        [316, 336],
        [186, 336],
      ],
      time: 5.2,
      balls: [0, 0.5],
    },
    {
      pts: [
        [454, 60],
        [454, 380],
      ],
      time: 5,
      balls: [0.3],
    },
  ],
  paths: [
    [150, 396, 280, 396],
    [50, 190, 140, 190],
    [60, 56, 160, 56],
    [360, 50, 420, 50],
    [350, 230, 410, 230],
    [340, 392, 410, 392],
    [220, 48, 300, 48],
    [150, 230, 150, 330],
    [330, 180, 350, 270],
  ],
};

export const createArena = (narrow) => {
  const plan = narrow ? NARROW : WIDE;
  const { w, h, rim, blocks } = plan;

  /** Pushes a circle out of the blocks and back inside the rim. */
  const push = (p, r) => {
    for (const b of blocks) {
      const qx = clamp(p.x, b.x - b.hx, b.x + b.hx);
      const qy = clamp(p.y, b.y - b.hy, b.y + b.hy);
      const dx = p.x - qx;
      const dy = p.y - qy;
      const d = Math.hypot(dx, dy);
      if (d >= r) continue;
      if (d > 1e-6) {
        p.x = qx + (dx / d) * r;
        p.y = qy + (dy / d) * r;
      } else {
        const ex = b.hx + r - Math.abs(p.x - b.x);
        const ey = b.hy + r - Math.abs(p.y - b.y);
        if (ex < ey) p.x += (Math.sign(p.x - b.x) || 1) * ex;
        else p.y += (Math.sign(p.y - b.y) || 1) * ey;
      }
    }
    p.x = clamp(p.x, rim + r, w - rim - r);
    p.y = clamp(p.y, rim + r, h - rim - r);
  };

  /*
    One step of a player. State goes in, state comes out, nothing else is read:
    run it twice with the same inputs and you get the same place, to the bit.
  */
  const step = (s, ix, iy, speed) => {
    if (s.stun > 0) {
      s.stun -= 1;
      s.x += s.kx / 60;
      s.y += s.ky / 60;
      s.kx *= 0.88;
      s.ky *= 0.88;
    } else {
      s.x += (ix * speed) / 60;
      s.y += (iy * speed) / 60;
    }
    push(s, PLAYER_R);
  };

  // Balls and targets are functions of time, so anyone can ask where they
  // were at any moment: now on the server, or half a ping ago on the client.
  const balls = [];
  for (const rail of plan.rails) {
    const pts = rail.loop ? [...rail.pts, rail.pts[0]] : rail.pts;
    const at = [0];
    for (let i = 1; i < pts.length; i++)
      at.push(
        at[i - 1] +
          Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]),
      );
    const total = at[at.length - 1];
    for (const phase of rail.balls) balls.push({ rail, pts, at, total, phase });
  }
  const ballAt = (i, t, out) => {
    const b = balls[i];
    let u = t / b.rail.time + b.phase;
    if (b.rail.loop) u -= Math.floor(u);
    else u = 0.5 - 0.5 * Math.cos(u * TAU);
    const d = u * b.total;
    let k = 1;
    while (k < b.at.length - 1 && b.at[k] < d) k += 1;
    const f = (d - b.at[k - 1]) / (b.at[k] - b.at[k - 1]);
    out.x = lerp(b.pts[k - 1][0], b.pts[k][0], f);
    out.y = lerp(b.pts[k - 1][1], b.pts[k][1], f);
    return out;
  };
  const targetAt = (target, t, out) => {
    const p = plan.paths[target.path];
    const len = Math.hypot(p[2] - p[0], p[3] - p[1]);
    // The longer the path the longer the trip: about 60 units a second.
    const u = 0.5 - 0.5 * Math.cos(((t - target.born) / (len / 21)) * Math.PI);
    out.x = lerp(p[0], p[2], u);
    out.y = lerp(p[1], p[3], u);
    return out;
  };

  return { plan, w, h, push, step, balls, ballAt, targetAt };
};
