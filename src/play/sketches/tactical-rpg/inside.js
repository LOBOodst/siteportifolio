import { clamp } from "../../../scene/math";
import { INK } from "../../../scene/night/ink";
import { num } from "../../inside";
import { FONT, label } from "../../lettering";
import { fill } from "../../stagecraft";
import { height, xOf, yOf } from "./battle";

/*
  "See inside" for the board.
    Your turn: Dijkstra. The number is the cost of a tile, the lines are the tree
    of cheapest paths (red where it climbs), the bright tiles are the frontier.
    Their turn: every option of the enemy with its score, and what it is made of.
*/

const BLUE = "#a3cdee";
const RED = "#ff8a7d";
const YELLOW = "#ffe08a";
const GREEN = "#a5d695";
const PALE = "#f7f3ee";

const PARTS = [
  ["harm", YELLOW],
  ["high", GREEN],
  ["fear", RED],
  ["near", BLUE],
];

/** The search itself: frontier and tree of cheapest paths. */
export const drawSearch = (ctx, view, reach, wave) => {
  // The frontier: tiles being opened right now
  for (const t of reach.order) {
    const k = wave - reach.cost[t];
    if (k < 0 || k > 1.3) continue;
    view.diamond(ctx, t, 0.94);
    ctx.fillStyle = `rgba(163,205,238,${0.6 * (1 - k / 1.3)})`;
    ctx.fill();
  }
  ctx.lineCap = "round";
  for (const t of reach.order) {
    const p = reach.from[t];
    if (p < 0 || wave < reach.cost[t]) continue;
    const climb = height[t] > height[p];
    view.thread(ctx, [p, t]);
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = "rgba(13,10,12,.65)";
    ctx.stroke();
    ctx.lineWidth = climb ? 2.8 : 1.8;
    ctx.strokeStyle = climb ? RED : BLUE;
    ctx.stroke();
  }
};

/** What each tile costs, and a cross on the ones that cost too much. */
export const drawCosts = (ctx, L, view, reach, wave) => {
  const size = L.narrow ? 15 : 20;
  for (const t of reach.order) {
    const c = reach.cost[t];
    if (!c || wave < c) continue;
    const { x, y } = view.note(t);
    const pop = 1 + 0.5 * clamp(1 - (wave - c) * 0.8);
    label(ctx, `${c}`, x, y + 1, {
      size: size * pop,
      color: PALE,
      halo: 5,
      align: "center",
      edge: INK,
    });
  }
  if (wave < 4) return;
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,138,125,.8)";
  ctx.beginPath();
  for (const t of reach.edge) {
    const { x, y } = view.note(t);
    ctx.moveTo(x - 5, y - 3);
    ctx.lineTo(x + 5, y + 3);
    ctx.moveTo(x + 5, y - 3);
    ctx.lineTo(x - 5, y + 3);
  }
  ctx.stroke();
};

const range = (cue) => {
  if (cue.lo === undefined) {
    const seen = cue.heat.filter((s) => s !== null).sort((a, b) => b - a);
    cue.hi = seen[0];
    cue.lo = seen[seen.length - 1];
    cue.few = seen[Math.min(6, seen.length - 1)];
  }
  // Low scores show first, the best one last
  cue.top = cue.lo + (cue.hi - cue.lo) * clamp((cue.k ?? 0) * 1.6);
  return cue;
};

/** Best score the enemy could get on one tile, as heat. */
export const drawHeat = (ctx, view, cue, t) => {
  const s = cue.heat[t];
  const { lo, hi, top } = range(cue);
  if (s === null || s > top + 0.001) return;
  const f = (s - lo) / (hi - lo || 1);
  view.diamond(ctx, t, 0.92);
  ctx.fillStyle = `rgba(${Math.round(80 + 175 * f)},${Math.round(110 + 100 * f)},${Math.round(200 - 100 * f)},${0.32 + 0.36 * f})`;
  ctx.fill();
};

export const drawScores = (ctx, L, view, cue, lang) => {
  const { hi, top, few } = range(cue);
  for (let t = 0; t < cue.heat.length; t++) {
    const s = cue.heat[t];
    if (s === null || s > top + 0.001 || (L.narrow && s < few)) continue;
    const { x, y } = view.note(t);
    label(ctx, num(s, 1, lang), x, y + 1, {
      size: s === hi ? (L.narrow ? 16 : 20) : L.narrow ? 14 : 15,
      color: s === hi ? YELLOW : PALE,
      align: "center",
      edge: INK,
    });
  }
};

// Tiles have the names of a chessboard. They are written on its frame.
const name = (o, words) => {
  const where = "abcdefg"[xOf(o.tile)] + (yOf(o.tile) + 1);
  return o.target
    ? `${words.hits} ${words[o.target.kind]} (${where})`
    : `${words.goes} ${where}`;
};

/** The list the enemy is choosing from. */
export const drawThoughts = (ctx, L, cue, k, { words, lang }) => {
  const n = L.narrow;
  const rows = Math.min(L.small ? 2 : 5, cue.options.length);
  const w = n ? L.w - 16 : L.small ? 286 : 318;
  const x = n ? 8 : L.w - w - (L.small ? 8 : 18);
  const line = 21;
  const h = 34 + rows * line + 22;
  const y = n ? L.h - h - 5 : L.small ? 8 : 16;
  ctx.fillStyle = "rgba(13,10,12,.88)";
  ctx.beginPath();
  ctx.moveTo(x, y + 3);
  ctx.lineTo(x + w - 3, y);
  ctx.lineTo(x + w, y + h - 2);
  ctx.lineTo(x + 3, y + h);
  ctx.fill();
  const small = { size: 14, halo: 0, weight: 500 };
  label(
    ctx,
    fill(words.options, { who: words[cue.unit.kind], n: cue.count }),
    x + 12,
    y + 17,
    {
      ...small,
      weight: 700,
      color: YELLOW,
    },
  );
  // Bars share one scale, with zero in the same place on every row
  const bx = x + w - (L.small ? 74 : 92);
  const unit = L.small ? 2.3 : 3.1;
  for (let i = 0; i < rows; i++) {
    const at = clamp(k * 1.9 * rows - i);
    if (at <= 0) continue;
    const o = cue.options[i];
    const yy = y + 38 + i * line;
    const best = i === 0 && k > 0.62;
    if (best) {
      ctx.fillStyle = "rgba(156,38,42,.75)";
      ctx.fillRect(x + 5, yy - 10, w - 10, 20);
    }
    label(ctx, name(o, words), x + 12, yy, { ...small, color: PALE });
    let right = bx;
    let left = bx;
    for (const [part, color] of PARTS) {
      const s = o.parts[part] * unit * at;
      if (!s) continue;
      ctx.fillStyle = color;
      if (s > 0) {
        ctx.fillRect(right, yy - 5, s, 10);
        right += s;
      } else {
        left += s;
        ctx.fillRect(left, yy - 5, -s, 10);
      }
    }
    ctx.fillStyle = PALE;
    ctx.fillRect(bx - 0.75, yy - 8, 1.5, 16);
    label(ctx, num(o.score, 1, lang), x + w - 10, yy, {
      ...small,
      align: "right",
      weight: 700,
      color: best ? "#fff" : PALE,
    });
  }
  // What the colours mean
  ctx.font = `500 14px ${FONT}`;
  let lx = x + 12;
  const ly = y + h - 13;
  for (const [part, color] of PARTS) {
    ctx.fillStyle = color;
    ctx.fillRect(lx, ly - 5, 9, 9);
    label(ctx, words.parts[part], lx + 14, ly, { ...small, color: PALE });
    lx += 14 + ctx.measureText(words.parts[part]).width + (L.small ? 9 : 15);
  }
};
