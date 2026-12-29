import { clamp, TAU } from "../../../scene/math";
import { FONT, label } from "../../lettering";
import { taper, thread } from "../../topdown";
import { CAST_R, TREE } from "./creature";

/*
  "See inside": what the creature hears, sees, remembers and is doing.
  Drawn over the running game, in the same units, from the same numbers.
*/

const BLUE = "#8fc0d8";
const RED = "#ee5f55";
const GOLD = "#e3b24f";
const BONE = "#f0e6cc";

/** One sphere cast: the capsule it swept, and the sphere where it stopped. */
const drawCast = (ctx, c, s, i, k) => {
  const dx = Math.cos(s.a);
  const dy = Math.sin(s.a);
  const nx = -dy * CAST_R;
  const ny = dx * CAST_R;
  const ex = c.x + dx * s.t;
  const ey = c.y + dy * s.t;
  const blocked = s.t < c.range[i] - 0.5;
  const color = s.hit ? RED : blocked ? GOLD : BLUE;
  ctx.beginPath();
  ctx.moveTo(c.x + nx, c.y + ny);
  ctx.lineTo(ex + nx, ey + ny);
  ctx.arc(ex, ey, CAST_R, s.a + Math.PI / 2, s.a - Math.PI / 2, true);
  ctx.lineTo(c.x - nx, c.y - ny);
  ctx.globalAlpha = s.hit ? 0.3 : 0.12;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = color;
  ctx.lineWidth = (s.hit ? 2 : 1.3) / k;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ex, ey, CAST_R, 0, TAU);
  ctx.stroke();
  // The sweep: where the sphere has been
  ctx.globalAlpha = 0.4;
  for (let t = 34; t < s.t - 14; t += 30) {
    ctx.beginPath();
    ctx.arc(c.x + dx * t, c.y + dy * t, CAST_R, s.a - 1.1, s.a + 1.1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (s.hit || blocked) {
    // The contact point
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ex + dx * CAST_R, ey + dy * CAST_R, 3.2 / k, 0, TAU);
    ctx.fill();
  }
};

/** The name of the X, clear of the player, the creature and its numbers. */
const drawLastPlace = (ctx, c, level, k, text) => {
  const { x, y } = c.last;
  ctx.font = `600 ${14 / k}px ${FONT}`;
  const half = ctx.measureText(text).width / 2 + 8;
  const lx = clamp(x, half, level.w - half);
  const beside = Math.abs(lx - c.x) > half + 60;
  const isFree = (ly) =>
    ly > 10 && ly < level.h - 10 && (beside || Math.abs(ly - c.y) > 70);
  const below = y + 42;
  const ly = [below, y - 64, c.y + 78, c.y - 78].find(isFree) ?? below;
  label(ctx, text, lx, ly, {
    size: 14 / k,
    color: GOLD,
    align: "center",
    halo: 4 / k,
  });
};

/** World-space part. `k` is the scale of the view, so lines keep their width. */
export const drawInside = (ctx, game, k, words) => {
  const { creature: c, level, player, noises } = game;
  ctx.save();
  ctx.lineJoin = "round";

  // What blocks its sight, and yours
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = BONE;
  ctx.lineWidth = 1.2 / k;
  for (const b of level.tall) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.a);
    ctx.strokeRect(-b.hx, -b.hy, b.hx * 2, b.hy * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Where it wants to go
  const { path } = level;
  if (path.length && c.moving) {
    ctx.setLineDash([5 / k, 6 / k]);
    ctx.strokeStyle = BONE;
    ctx.lineWidth = 1.6 / k;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    for (let i = 0; i < path.length; i += 2) ctx.lineTo(path[i], path[i + 1]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = BONE;
    for (let i = 0; i < path.length; i += 2) {
      ctx.beginPath();
      ctx.arc(path[i], path[i + 1], 3 / k, 0, TAU);
      ctx.fill();
    }
  }

  // Every noise at its true radius, and whether it got there
  for (const n of noises) {
    if (n.life <= 0 || n.kind === "its") continue;
    const a = Math.min(1, n.life * 1.6);
    const color = n.reached ? RED : BLUE;
    ctx.globalAlpha = a;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6 / k;
    ctx.setLineDash([9 / k, 6 / k]);
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.radius, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    if (n.radius > 60) {
      const a2 = Math.atan2(c.y - n.y, c.x - n.x);
      const rx = n.x + Math.cos(a2) * n.radius;
      const ry = n.y + Math.sin(a2) * n.radius;
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.4 / k, 0, TAU);
      ctx.fill();
      if (n.last) {
        // On the line, but not under the creature
        const off = Math.hypot(c.x - n.x, c.y - n.y) / n.radius;
        const under = Math.abs(off - 0.72) * n.radius < 80;
        const at = under ? (off > 0.66 ? 0.36 : 0.94) : 0.72;
        label(
          ctx,
          `${words.radius} ${Math.round(n.radius)}`,
          n.x + (rx - n.x) * at,
          n.y + (ry - n.y) * at - 13 / k,
          { size: 14 / k, color, align: "center", halo: 4 / k },
        );
      }
    }
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < c.casts.length; i++) drawCast(ctx, c, c.casts[i], i, k);
  // Last known position: the only thing it has to go on
  const knows = !c.mind.in("calm") || c.alarm > 0.12;
  if (knows) {
    const { x, y } = c.last;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.4 / k;
    const r = 9;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.stroke();
    if (c.mind.in("search")) {
      // Its doubt grows with every place that turned out empty.
      ctx.setLineDash([3 / k, 6 / k]);
      ctx.beginPath();
      ctx.arc(x, y, 70 + c.tries * 34, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // How sure it is, as an arc round the body
  if (c.alarm > 0.01) {
    ctx.strokeStyle = "rgba(13,8,11,.8)";
    ctx.lineWidth = 7 / k;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 34, -Math.PI / 2, 1.5 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = c.alarm >= 1 ? RED : GOLD;
    ctx.lineWidth = 3.6 / k;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 34, -Math.PI / 2, -Math.PI / 2 + c.alarm * TAU);
    ctx.stroke();
  }

  for (let i = 0; i < c.casts.length; i++) {
    const s = c.casts[i];
    label(ctx, `${i + 1}`, c.x + Math.cos(s.a) * 52, c.y + Math.sin(s.a) * 52, {
      size: 14 / k,
      color: s.hit ? RED : BONE,
      align: "center",
      halo: 4 / k,
    });
  }
  if (knows) drawLastPlace(ctx, c, level, k, words.lastPlace);

  // Its size and yours, as the physics see them
  ctx.strokeStyle = BONE;
  ctx.lineWidth = 1.2 / k;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 11, 0, TAU);
  ctx.stroke();
  ctx.restore();
};

/**
 * The state tree, pinned to the far wall as paper tags with a red thread
 * running down the active path. Two rows: families above, leaves below. It
 * hangs in the middle and ends before `right`, where the keys are.
 */
export const drawTree = (ctx, game, W, right, band, words) => {
  const { creature: c } = game;
  const narrow = W < 800;
  const size = narrow ? 14 : 15;
  ctx.font = `600 ${size}px ${FONT}`;
  const pad = narrow ? 3 : 9;
  const gap = narrow ? 3 : 16;
  let total = 0;
  for (const [, leaves] of TREE)
    for (const l of leaves)
      total += ctx.measureText(words[l]).width + pad * 2 + gap;
  // On a small phone the letters give way before the tags collide.
  const room = right - (narrow ? 6 : 40);
  const fit = Math.min(1, room / total);
  let x =
    Math.min(W / 2, right - (total * fit) / 2) - ((total - gap) * fit) / 2;
  const top = band * 0.27;
  const bottom = band * 0.72;
  const tag = (text, cx, cy, w, on) => {
    const h = size + 5;
    ctx.fillStyle = on ? "#f0e6cc" : "#2b2027";
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeStyle = on ? "#c2352f" : "#6c4658";
    ctx.lineWidth = on ? 2 : 1;
    ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = on ? "#2a1218" : "#c9bba6";
    ctx.font = `600 ${size * Math.max(fit, 0.94)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, cx, cy + 1);
  };
  for (const [family, leaves] of TREE) {
    const on = c.mind.in(family);
    const widths = leaves.map(
      (l) => (ctx.measureText(words[l]).width + pad * 2) * fit,
    );
    const span = widths[0] + widths[1] + gap * fit;
    const mid = x + span / 2;
    let lx = x;
    for (let i = 0; i < 2; i++) {
      const cx = lx + widths[i] / 2;
      const active = c.mind.leaf === leaves[i];
      ctx.fillStyle = "#6c4658";
      if (active) thread(ctx, mid, top + 8, cx, bottom - 8, 3, 2.6, "#e0443c");
      else taper(ctx, mid, top + 8, cx, bottom - 8, 1.6, 1.2);
      lx += widths[i] + gap * fit;
    }
    ctx.font = `600 ${size}px ${FONT}`;
    tag(words[family], mid, top, ctx.measureText(words[family]).width + 14, on);
    lx = x;
    for (let i = 0; i < 2; i++) {
      tag(
        words[leaves[i]],
        lx + widths[i] / 2,
        bottom,
        widths[i],
        c.mind.leaf === leaves[i],
      );
      lx += widths[i] + gap * fit;
      ctx.font = `600 ${size}px ${FONT}`;
    }
    x += span + gap * fit;
  }
};
