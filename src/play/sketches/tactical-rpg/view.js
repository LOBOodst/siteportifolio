import { clamp, damp, TAU } from "../../../scene/math";
import { suit } from "../../../scene/shapes";
import { TW } from "./art";
import { height, KINDS, SIZE, TILES, xOf, yOf } from "./battle";

/* The board on screen: isometric tiles with height, and what lies on them. */

/** Tiles from the far corner to the near one: the order of painting. */
export const FAR_TO_NEAR = Array.from({ length: TILES }, (_, t) => t).sort(
  (a, b) => xOf(a) + yOf(a) - (xOf(b) + yOf(b)) || a - b,
);

const MID = (SIZE - 1) / 2;

export const createView = (L) => {
  const hw = (TW * L.u) / 2;
  const hh = (L.th * L.u) / 2;
  const out = { x: 0, y: 0 };
  const v = {
    hw,
    hh,
    /** Board position (may be between tiles) to screen. Shared object. */
    at(x, y, z = 0) {
      out.x = L.cx + (x - y) * hw;
      out.y = L.cy + (x + y - 2 * MID) * hh - z * L.hz;
      return out;
    },
    tile(t) {
      return v.at(xOf(t), yOf(t), height[t]);
    },
    /** Where to write on a tile, clear of taller tiles in front of it. */
    note(t) {
      const x = xOf(t);
      const y = yOf(t);
      let tall = 0;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [1, 1],
      ])
        if (x + dx < SIZE && y + dy < SIZE)
          tall = Math.max(tall, height[(y + dy) * SIZE + x + dx] - height[t]);
      const p = v.tile(t);
      p.y -= tall > 0 ? hh * 0.42 : 0;
      return p;
    },
    diamond(ctx, t, k = 1) {
      const { x, y } = v.tile(t);
      ctx.beginPath();
      ctx.moveTo(x - hw * k, y);
      ctx.lineTo(x, y - hh * k);
      ctx.lineTo(x + hw * k, y);
      ctx.lineTo(x, y + hh * k);
      ctx.closePath();
    },
    /** The tile under a point, counting the sides of tall ones. */
    pick(px, py) {
      for (let i = TILES - 1; i >= 0; i--) {
        const t = FAR_TO_NEAR[i];
        const { x, y } = v.tile(t);
        const dx = Math.abs(px - x) / hw;
        if (dx > 1) continue;
        const half = (1 - dx) * hh;
        if (py > y - half && py < y + half + height[t] * L.hz) return t;
      }
      return -1;
    },
    /** A thread laid over the tiles: it climbs the sides of the books. */
    thread(ctx, tiles) {
      ctx.beginPath();
      for (let i = 0; i < tiles.length; i++) {
        const a = tiles[i];
        const p = v.tile(a);
        if (i === 0) {
          ctx.moveTo(p.x, p.y);
        } else {
          const b = tiles[i - 1];
          const mx = (xOf(a) + xOf(b)) / 2;
          const my = (yOf(a) + yOf(b)) / 2;
          const q = v.at(mx, my, height[b]);
          ctx.lineTo(q.x, q.y);
          const r = v.at(mx, my, height[a]);
          ctx.lineTo(r.x, r.y);
          const s = v.tile(a);
          ctx.lineTo(s.x, s.y);
        }
      }
    },
  };
  return v;
};

/** A piece with its arm, flame and lean. `p` is what the eye sees of a unit. */
export const drawPiece = (ctx, L, art, p, time) => {
  if (p.gone >= 1) return;
  const { kind } = p;
  ctx.save();
  ctx.translate(p.sx, p.sy);
  ctx.scale(L.k, L.k);
  ctx.globalAlpha = 1 - clamp((p.gone - 0.6) / 0.4);
  // Shadow stays on the ground while the piece hops
  const air = clamp(p.lift / 40);
  ctx.fillStyle = "rgba(8,4,7,.5)";
  ctx.beginPath();
  ctx.ellipse(5, 5, 25 * (1 - air * 0.4), 11.5 * (1 - air * 0.4), 0, 0, TAU);
  ctx.fill();
  ctx.translate(p.push * 1, -p.lift);
  // Falling over: it tips on the edge of its stand
  if (p.tip.v) {
    ctx.translate(-p.face * 18, 0);
    ctx.rotate(-p.face * p.tip.v);
    ctx.translate(p.face * 18, 0);
  }
  ctx.scale(p.face, 1);
  ctx.rotate(p.lean.v);
  const s = p.squash.v;
  ctx.scale(1 + s, 1 - s);
  const arm = () => {
    const hero = kind === "vanguard" || kind === "arcanist";
    ctx.save();
    ctx.translate(
      kind === "vanguard" ? -17 : kind === "arcanist" ? 17 : 16,
      hero ? -30 : -26,
    );
    ctx.rotate(p.arm.v + (kind === "vanguard" ? -0.22 : 0.08));
    art.arm[kind].draw(ctx);
    if (kind === "arcanist") {
      ctx.translate(0, -46);
      const f = 1 + 0.12 * Math.sin(time * 11) + p.flare * 0.9;
      ctx.save();
      ctx.scale(0.5 + p.flare * 0.4, 0.5 + p.flare * 0.4);
      art.glow.draw(ctx);
      ctx.restore();
      ctx.rotate(-p.arm.v * 0.8 + 0.08 * Math.sin(time * 7));
      ctx.scale(0.55 * f, 0.62 * f);
      art.flame.draw(ctx);
    }
    ctx.restore();
  };
  if (kind === "vanguard") arm();
  art.body[kind].draw(ctx);
  if (kind !== "vanguard") arm();
  if (p.flash > 0) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = p.flash;
    art.body[kind].draw(ctx);
  }
  ctx.restore();
};

const pipSize = (L) => Math.max(4.6, 6.4 * L.u * (L.narrow ? 1.5 : 1));
const pipRow = (p) => KINDS[p.kind].hp * 2.15;
// On a phone the cards already show the hearts of the heroes
const hasPips = (L, p) => p.gone <= 0 && !(L.narrow && p.hero);

/** Where two pieces stand close, the pips of the one behind move up. */
export const placePips = (L, pieces, dt) => {
  const r = pipSize(L);
  for (const p of pieces) {
    p.top = p.sy - (p.tall + 8 + p.lift) * L.k - r;
    let up = 0;
    for (const q of pieces) {
      if (q === p || q.sy <= p.sy || !hasPips(L, q)) continue;
      const apart = Math.abs(p.sx - q.sx) - ((pipRow(p) + pipRow(q)) * r) / 2;
      const over = p.top + 3 * r - (q.sy - (q.tall + 8) * L.k - r);
      if (apart < 8 && over > 0 && over < 6 * r) up = Math.max(up, over);
    }
    p.up = damp(p.up, up, 14, dt);
    p.top -= p.up;
  }
};

/** Small suits over a piece: hearts for heroes, spades for the rest. */
export const drawPips = (ctx, L, p, risk) => {
  if (!hasPips(L, p)) return;
  const r = pipSize(L);
  const step = r * 2.15;
  const y = p.top;
  const w = pipRow(p) * r;
  ctx.fillStyle = "rgba(13,10,12,.6)";
  ctx.beginPath();
  ctx.moveTo(p.sx - w / 2 - 4, y - r * 1.35);
  ctx.lineTo(p.sx + w / 2 + 3, y - r * 1.5);
  ctx.lineTo(p.sx + w / 2 + 4, y + r * 1.4);
  ctx.lineTo(p.sx - w / 2 - 3, y + r * 1.5);
  ctx.fill();
  for (let i = 0; i < KINDS[p.kind].hp; i++) {
    const x = p.sx - w / 2 + (i + 0.5) * step;
    const on = i < p.hp;
    const lost = on && i >= p.hp - risk;
    suit(
      ctx,
      p.hero ? 0 : 1,
      x,
      y,
      r,
      lost ? "#ffd873" : on ? (p.hero ? "#e2574f" : "#cbb2e0") : "#4b3f46",
    );
  }
};

/** One tile you can walk to. It pops when the search reaches it. */
export const drawStop = (ctx, view, t, cost, wave, hover) => {
  const k = clamp(wave - cost);
  if (!cost || k <= 0) return;
  view.diamond(ctx, t, 0.6 + 0.24 * k + 0.1 * Math.sin(k * Math.PI));
  ctx.fillStyle = `rgba(255,222,140,${(hover ? 0.42 : 0.2) * k})`;
  ctx.fill();
  ctx.lineWidth = hover ? 3 : 1.8;
  ctx.strokeStyle = `rgba(255,232,170,${(hover ? 1 : 0.72) * k})`;
  ctx.stroke();
};

export const drawThread = (ctx, view, tiles, time) => {
  if (tiles.length < 2) return;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  view.thread(ctx, tiles);
  ctx.lineWidth = 7;
  ctx.strokeStyle = "rgba(13,10,12,.85)";
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#7d1f24";
  ctx.stroke();
  ctx.setLineDash([9, 7]);
  ctx.lineDashOffset = -time * 26;
  ctx.strokeStyle = "#f0645b";
  ctx.stroke();
  ctx.setLineDash([]);
};

/** A ring sewn on the tile, under the chosen piece or a target. */
export const drawMark = (ctx, L, view, t, color, time, wide = 1) => {
  const { x, y } = view.tile(t);
  const k = 0.62 * wide + 0.02 * Math.sin(time * 5);
  ctx.beginPath();
  ctx.ellipse(x, y, view.hw * k, view.hh * k, 0, 0, TAU);
  ctx.lineWidth = Math.max(3, 5 * L.u);
  ctx.strokeStyle = "rgba(13,10,12,.8)";
  ctx.stroke();
  ctx.lineWidth = Math.max(2, 3.2 * L.u);
  ctx.strokeStyle = color;
  ctx.setLineDash([10 * L.u + 3, 6 * L.u + 2]);
  ctx.lineDashOffset = -time * 12;
  ctx.stroke();
  ctx.setLineDash([]);
};
