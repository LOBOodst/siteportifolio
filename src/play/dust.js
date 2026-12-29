import { TAU } from "../scene/math";
import { createPen, sample, trace } from "../scene/night/ink";
import { makeSprite } from "../scene/sprite";

/*
  Sparks, dust, smoke and shards. One fixed pool, reused in a ring: when it is
  full the oldest goes. Nothing is allocated while the game runs.
*/

const CAP = 150;
export const SPARK = 0;
export const DUST = 1;
export const SMOKE = 2;
export const SHARD = 3;

/** Three inked puffs, 20 units across, so smoke belongs to the drawing. */
const makePuffs = () =>
  [3, 4, 5].map((seed) =>
    makeSprite(30, 30, 15, 15, 3, (ctx) => {
      const pen = createPen(ctx, seed * 17);
      const lobes = 5 + (seed % 3);
      const cuts = Array.from({ length: lobes }, () => pen.r() * 0.5);
      const pts = [];
      for (let i = 0; i < lobes; i++) {
        // A crease, then a round bulge up to the next one
        const a = ((i + cuts[i]) / lobes) * TAU;
        const next = ((i + 1 + (cuts[i + 1] ?? cuts[0])) / lobes) * TAU;
        const r = 8.8 + pen.r() * 1.6;
        pts.push([Math.cos(a) * 7.8, Math.sin(a) * 7.8, 1]);
        for (const u of [0.2, 0.5, 0.8]) {
          const b = a + (next - a) * u;
          const out = u === 0.5 ? r * 1.05 : r;
          pts.push([Math.cos(b) * out, Math.sin(b) * out]);
        }
      }
      const line = sample(pts, true, 1.5);
      trace(ctx, line);
      ctx.fillStyle = "#b7ae9a";
      ctx.fill();
      pen.hatch(line, {
        angle: 0.8,
        gap: 2.6,
        len: 6,
        w: 0.7,
        alpha: 0.5,
        d: (x, y) => (x + y > 3 ? 0.9 : 0),
      });
      pen.line(line, { w: 1.3, closed: true, raw: true, wob: 0.3 });
      pen.line(
        [
          [-5, 0],
          [-4, -3.4],
          [-0.6, -4.6],
          [2, -2.6],
        ],
        { w: 0.9, alpha: 0.6, wob: 0.2 },
      );
    }),
  );

export const createDust = (random) => {
  const puffs = makePuffs();
  const x = new Float32Array(CAP);
  const y = new Float32Array(CAP);
  const vx = new Float32Array(CAP);
  const vy = new Float32Array(CAP);
  const age = new Float32Array(CAP).fill(9);
  const life = new Float32Array(CAP).fill(1);
  const size = new Float32Array(CAP);
  const kind = new Uint8Array(CAP);
  const color = new Array(CAP).fill("");
  let at = 0;

  const add = (k, px, py, pvx, pvy, s, l, c) => {
    const i = at;
    at = (at + 1) % CAP;
    kind[i] = k;
    x[i] = px;
    y[i] = py;
    vx[i] = pvx;
    vy[i] = pvy;
    size[i] = s;
    life[i] = l;
    age[i] = 0;
    color[i] = c;
  };

  return {
    add,
    burst(k, n, px, py, speed, s, l, c) {
      for (let i = 0; i < n; i++) {
        const a = random() * TAU;
        const v = speed * (0.35 + random() * 0.65);
        add(
          k,
          px,
          py,
          Math.cos(a) * v,
          Math.sin(a) * v - speed * 0.25,
          s * (0.6 + random() * 0.7),
          l * (0.6 + random() * 0.6),
          c,
        );
      }
    },
    step(dt, g, floor) {
      for (let i = 0; i < CAP; i++) {
        if (age[i] >= life[i]) continue;
        age[i] += dt;
        const drag = kind[i] === SMOKE || kind[i] === DUST ? 0.95 : 0.99;
        vx[i] *= drag;
        vy[i] *= drag;
        if (kind[i] === SMOKE) vy[i] -= 26 * dt;
        else if (kind[i] !== DUST) vy[i] += g * dt;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        if (kind[i] === SHARD && y[i] > floor) {
          y[i] = floor;
          vy[i] *= -0.35;
          vx[i] *= 0.6;
        }
      }
    },
    draw(ctx) {
      for (let i = 0; i < CAP; i++) {
        if (age[i] >= life[i]) continue;
        const t = age[i] / life[i];
        const s = size[i];
        ctx.fillStyle = color[i];
        ctx.strokeStyle = color[i];
        if (kind[i] === SPARK) {
          ctx.globalAlpha = 1 - t * t;
          ctx.lineWidth = s;
          ctx.beginPath();
          ctx.moveTo(x[i], y[i]);
          ctx.lineTo(x[i] - vx[i] * 0.035, y[i] - vy[i] * 0.035);
          ctx.stroke();
        } else if (kind[i] === SHARD) {
          ctx.globalAlpha = 1 - t ** 4;
          ctx.save();
          ctx.translate(x[i], y[i]);
          ctx.rotate(i + age[i] * (vx[i] * 0.06));
          ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
          ctx.strokeStyle = "#0d0a0c";
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-s, -s * 0.6, s * 2, s * 1.2);
          ctx.restore();
        } else {
          // Puffs swell as they thin out, and turn a little on the way
          const swell = (0.45 + 0.75 * Math.min(1, t * 2.2)) * (s / 10);
          const z = kind[i] === SMOKE ? swell * (1 + t) : swell;
          ctx.globalAlpha = (kind[i] === SMOKE ? 0.8 : 0.7) * (1 - t * t);
          ctx.save();
          ctx.translate(x[i], y[i]);
          ctx.rotate(i + t * (i % 2 ? 0.7 : -0.7));
          ctx.scale(z, z);
          puffs[i % 3].draw(ctx);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    },
  };
};
