import { angleDelta, clamp, TAU } from "../../../scene/math";
import { INK } from "../../../scene/night/ink";
import { num } from "../../inside";
import { label } from "../../lettering";
import { fill } from "../../stagecraft";
import {
  GRAVE_R,
  LANE,
  LANES,
  laneAngle,
  RINGS,
  SECTOR,
  TREE_R,
} from "./garden";

/*
  "See inside": the garden as the program sees it. Polar grid, the slice each
  plant can see, the target it picked and the ones it did not, how far each ring
  has turned, and the row of valleys that makes a ring stop on a lane.
*/

const RED = "#ff8a7d";
const GREEN = "#a5d695";
const BLUE = "#a3cdee";
const YELLOW = "#ffe08a";
const PALE = "#f7f3ee";
const DEG = 180 / Math.PI;

const turns = (a) => ((a % TAU) + TAU) % TAU;

const drawGrid = (ctx, L, g, view, lang) => {
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = "rgba(163,205,238,.75)";
  ctx.beginPath();
  for (let i = 0; i < LANES; i++) {
    const a = i * LANE;
    const p = view.at(a, TREE_R + 0.02);
    ctx.moveTo(p.x, p.y);
    for (const [r0, r1] of RINGS)
      for (const r of [r0 + 0.015, r1 - 0.015]) {
        const q = view.at(a, r);
        ctx.lineTo(q.x, q.y);
      }
    const q = view.at(a, 1);
    ctx.lineTo(q.x, q.y);
  }
  ctx.stroke();
  // One line per lane: its number, and whether the tree can still answer
  for (let i = 0; i < LANES; i++) {
    const lane = g.lanes[i];
    const a = laneAngle(i);
    const near = Math.sin(a) > 0;
    const p = view.at(a, near ? 0.9 : 0.99, near ? -4 : 66 * L.u);
    const soon = g.risingIn(i);
    const coming = soon >= 0 && soon < 9;
    const x = clamp(p.x, 26, L.w - (coming ? 58 : 18));
    const y = p.y;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 7);
    ctx.lineTo(x - 7, y);
    ctx.lineTo(x - 14, y + 7);
    ctx.lineTo(x - 21, y);
    ctx.closePath();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#0d0a0c";
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = lane.defence ? GREEN : RED;
    ctx.stroke();
    if (lane.defence) {
      ctx.fillStyle = GREEN;
      ctx.fill();
    }
    label(
      ctx,
      coming ? `${i + 1}  ${num(soon, 1, lang)} s` : `${i + 1}`,
      x - 2,
      y + 1,
      { size: 14, align: "left", color: lane.defence ? PALE : RED, edge: INK },
    );
  }
};

const drawPlants = (ctx, L, g, view) => {
  for (const p of g.plants) {
    if (!p.live) continue;
    view.lane(ctx, p.a, SECTOR / 2, TREE_R, GRAVE_R);
    ctx.fillStyle = p.target
      ? "rgba(255,224,138,.11)"
      : "rgba(163,205,238,.07)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = p.target
      ? "rgba(255,224,138,.6)"
      : "rgba(163,205,238,.35)";
    ctx.stroke();
  }
  for (const p of g.plants) {
    if (!p.live || !p.target) continue;
    const m = view.at(p.a, p.r, 24 * L.u);
    const mx = m.x;
    const my = m.y;
    // Seen, but further away
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(247,243,238,.55)";
    for (const z of g.zombies) {
      if (!z.live || z.rise > 0 || z === p.target) continue;
      if (Math.abs(angleDelta(p.a, z.a)) > SECTOR / 2) continue;
      const q = view.at(z.a, z.r, 24 * L.u);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(q.x, q.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const q = view.at(p.target.a, p.target.r, 24 * L.u);
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(q.x, q.y);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(13,10,12,.7)";
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = YELLOW;
    ctx.stroke();
  }
};

const drawZombies = (ctx, L, g, view, lang) => {
  for (const z of g.zombies) {
    if (!z.live) continue;
    const p = view.at(z.a, z.r, 24 * L.u);
    const r = (z.kind === "brute" ? 30 : 21) * L.u + 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(255,138,125,.45)";
    ctx.stroke();
    // Strength left, as an arc
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + (z.hp / z.full) * TAU);
    ctx.lineWidth = 3;
    ctx.strokeStyle = RED;
    ctx.stroke();
    if (z.rise > 0) continue;
    // On the tree's side of the figure: the lane has its label outside
    const side = Math.sin(z.a) > 0 ? -1 : 1;
    label(ctx, num(z.r, 2, lang), p.x, p.y + side * (r + 9), {
      size: 14,
      color: RED,
      align: "center",
      edge: INK,
    });
  }
};

/** Ring angles, drawn where they are measured, and the valleys of one ring. */
const drawRings = (ctx, L, g, view, words, shown) => {
  for (let k = 0; k < 3; k++) {
    const ring = g.rings[k];
    const r = RINGS[k][1] - 0.03;
    const y = L.cy - (3 - k) * L.lift;
    const a = angleDelta(0, ring.angle);
    ctx.beginPath();
    ctx.ellipse(L.cx, y, view.rx(r), view.ry(r), 0, 0, a, a < 0);
    ctx.lineWidth = 3;
    ctx.strokeStyle = k === shown ? YELLOW : "rgba(255,224,138,.6)";
    ctx.stroke();
    const p = view.at(ring.angle, r);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, TAU);
    ctx.fillStyle = YELLOW;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0d0a0c";
    ctx.stroke();
  }
  // On a phone the three angles share the line under the seeds
  if (L.narrow)
    label(ctx, words.rings, 12, 56, {
      size: 14,
      align: "left",
      color: PALE,
      edge: INK,
    });
  for (let k = 0; k < 3; k++) {
    const angle = `${Math.round(turns(g.rings[k].angle) * DEG) % 360}°`;
    label(
      ctx,
      L.narrow ? angle : `${fill(words.ring, { n: k + 1 })}  ${angle}`,
      L.narrow ? 106 + k * 40 : 26,
      L.narrow ? 56 : L.h - 76 + k * 18,
      {
        size: 14,
        align: L.narrow ? "right" : "left",
        color: k === shown ? YELLOW : PALE,
        edge: INK,
      },
    );
  }
  // The valleys: potential energy of the notches against the ring's angle.
  const ring = g.rings[shown < 0 ? 1 : shown];
  const n = L.narrow;
  const w = n ? 72 : 150;
  const gx = L.w - w - (n ? 20 : 26);
  const gy = n ? 62 : L.h - 62;
  const deep = n ? 9 : 17;
  const span = LANE * 1.5;
  const px = (d) => gx + w / 2 + (d / span) * (w / 2);
  const height = (d) => gy + deep * Math.cos((ring.angle + d) * LANES);
  ctx.fillStyle = "rgba(13,10,12,.72)";
  if (n) ctx.fillRect(gx - 8, gy - 21, w + 16, 36);
  else ctx.fillRect(gx - 10, gy - 34, w + 20, 88);
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const d = (i / 60 - 0.5) * 2 * span;
    if (i) ctx.lineTo(px(d), height(d));
    else ctx.moveTo(px(d), height(d));
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = BLUE;
  ctx.stroke();
  const ball = n ? 4.5 : 6;
  const by = height(0) - ball - 1;
  ctx.beginPath();
  ctx.arc(px(0), by, ball, 0, TAU);
  ctx.fillStyle = YELLOW;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px(0), by);
  ctx.lineTo(px(0) + clamp((ring.vel * 14) / 70, -1, 1) * (w / 2 - 5), by);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = YELLOW;
  ctx.stroke();
  if (!n)
    label(ctx, words.valley, gx + w / 2, gy + 39, {
      size: 14,
      color: PALE,
      align: "center",
      edge: INK,
    });
};

export const drawInside = (ctx, { host, L, g, view, hand, keys }) => {
  const shown = keys.used ? keys.ring : hand.hot;
  drawPlants(ctx, L, g, view);
  drawGrid(ctx, L, g, view, host.lang);
  drawRings(ctx, L, g, view, host.words, shown);
  drawZombies(ctx, L, g, view, host.lang);
};
