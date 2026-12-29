import { clamp, TAU } from "../../../scene/math";
import { arrow, DASH, DOTS, num, ring, segment, TONE } from "../../inside";
import { label } from "../../lettering";
import { HOOKS } from "./car";
import { onCard } from "./room";
import { checkRecipe, RADIUS, TOLERANCE } from "./rules";

/*
  "See inside" the garage: the arc before it happens, the impulse and what the
  mass makes of it, every magnet with its radius and its cone of accepted
  angles, the joint springs, and the recipe being compared with the car.
  Everything is read from the running game; nothing here is computed twice.
*/

const UP = -Math.PI / 2;
const degrees = (a) => Math.round((a * 180) / Math.PI);

const drawSocket = (ctx, g, s) => {
  const { L, pose, place, host, hold, flying } = g;
  const w = host.words;
  const p = place(s.at[0], s.at[1]);
  const x = p.x;
  const y = p.y;
  const R = RADIUS * L.k;
  if (s.part) {
    // The joint: a spring from the magnet to where the part is right now
    const b = s.part;
    const q = place(s.at[0] + b.jx.v * 3, s.at[1] + b.jy.v * 3);
    ctx.fillStyle = TONE.green;
    ctx.fillRect(x - 3, y - 3, 6, 6);
    segment(ctx, x, y, q.x, q.y, TONE.green, 2.2);
    const a = UP + pose.a + b.jr.v * (b.def.round ? 0 : 1);
    if (!b.def.round)
      segment(
        ctx,
        x,
        y,
        x + Math.cos(a) * R * 0.8,
        y + Math.sin(a) * R * 0.8,
        TONE.green,
        1.4,
      );
    return;
  }
  const part = hold?.b ?? flying;
  const match = part && part.def.type === s.type;
  const color = match ? TONE.gold : TONE.blue;
  ctx.globalAlpha = part && !match ? 0.45 : 1;
  ring(ctx, x, y, R, color, match ? 2.4 : 1.5, DASH);
  if (s.type !== "wheel") {
    // Angles this magnet takes, measured in the car's own frame
    const up = UP + pose.a;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, R, up - TOLERANCE, up + TOLERANCE);
    ctx.closePath();
    ctx.globalAlpha *= 0.24;
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = part && !match ? 0.45 : 1;
    segment(ctx, x, y, x + Math.cos(up) * R, y + Math.sin(up) * R, color, 1.6);
    if (match) {
      const a = UP + part.a;
      const ok =
        Math.abs(Math.sin((part.aT - pose.a) / 2)) < Math.sin(TOLERANCE / 2);
      segment(
        ctx,
        x,
        y,
        x + Math.cos(a) * R * 1.2,
        y + Math.sin(a) * R * 1.2,
        ok ? TONE.green : TONE.red,
        3,
      );
    }
  }
  ctx.globalAlpha = 1;
  // Only the magnets for the part you are holding say what they take.
  if (match) {
    const below = s.type === "wheel" || s.id === "key";
    label(
      ctx,
      s.type === "wheel" ? w[s.type] : `${w[s.type]} ±${degrees(TOLERANCE)}°`,
      clamp(x, 48, L.W - 52),
      below ? y + R + 13 : y - R - 12,
      { color, align: "center", size: 14 },
    );
  }
};

const drawHeld = (ctx, g) => {
  const { hold, path, launch, host, L } = g;
  const { b } = hold;
  const len = Math.hypot(hold.px, hold.py);
  if (len < 11) return;
  // The whole arc, a tick every tenth of a second
  ctx.beginPath();
  let n = 0;
  while (n < path.n && path.xy[n * 2] < L.wall) {
    if (n) ctx.lineTo(path.xy[n * 2], path.xy[n * 2 + 1]);
    else ctx.moveTo(path.xy[0], path.xy[1]);
    n += 1;
  }
  ctx.strokeStyle = TONE.halo;
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.strokeStyle = TONE.gold;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  for (let i = 6; i < n; i += 6) {
    ctx.fillStyle = TONE.gold;
    ctx.beginPath();
    ctx.arc(path.xy[i * 2], path.xy[i * 2 + 1], i % 30 ? 2.4 : 4.4, 0, TAU);
    ctx.fill();
  }
  const ax = path.xy[path.apex * 2];
  const ay = path.xy[path.apex * 2 + 1];
  if (path.apex > 8 && ay > 24) {
    segment(ctx, ax - 16, ay, ax + 16, ay, TONE.gold, 1.4);
    if (!host.narrow)
      label(ctx, "vy = 0", ax, ay + 15, {
        color: TONE.gold,
        align: "center",
        size: 14,
      });
  }
  const hit = hold.meets;
  if (hit) {
    const x = path.xy[hit.step * 2];
    const y = path.xy[hit.step * 2 + 1];
    ring(ctx, x, y, 8, hit.match ? TONE.green : TONE.red, 3);
  }
  // Impulse, and the speed this mass gets out of it
  const f = 0.085;
  arrow(ctx, b.x, b.y, launch.vx * f, launch.vy * f, TONE.red, 3);
  segment(ctx, b.x, b.y, b.x + launch.vx * f, b.y, TONE.red, 1.2, DOTS);
  segment(
    ctx,
    b.x + launch.vx * f,
    b.y,
    b.x + launch.vx * f,
    b.y + launch.vy * f,
    TONE.red,
    1.2,
    DOTS,
  );
  const v = Math.round(launch.j / b.def.mass);
  const m = num(b.def.mass, 2, host.lang);
  const text = `v = J / m = ${Math.round(launch.j)} / ${m} = ${v}`;
  if (host.narrow) label(ctx, text, 10, L.back - 14, { color: TONE.red });
  else label(ctx, text, L.bench.x, L.sill - 16, { color: TONE.red, size: 17 });
};

const drawFlying = (ctx, g) => {
  const { flying: b, host, place, path } = g;
  // The rest of the predicted arc, to compare with the real one
  for (let i = 0; i < path.n; i += 3) {
    if (path.xy[i * 2] > g.L.wall) break;
    ctx.fillStyle = TONE.gold;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(path.xy[i * 2], path.xy[i * 2 + 1], 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  arrow(ctx, b.x, b.y, b.vx * 0.09, b.vy * 0.09, TONE.gold, 2.6);
  arrow(ctx, b.x, b.y, 0, 34, TONE.blue, 2);
  const s = b.target?.socket;
  if (!s || s.part) return;
  const p = place(s.at[0], s.at[1]);
  const color = b.target.match ? TONE.green : TONE.red;
  segment(ctx, b.x, b.y, p.x, p.y, color, 1.5, DASH);
  const d = Math.hypot(p.x - b.x, p.y - b.y) / g.L.k;
  label(
    ctx,
    `${host.words.distance} ${Math.round(d)}`,
    (b.x + p.x) / 2,
    (b.y + p.y) / 2 - 12,
    { color, align: "center", size: 14 },
  );
};

const drawVerdict = (ctx, g) => {
  const v = g.lastVerdict;
  if (!v || v.t > 1.8) return;
  const { host, place, L } = g;
  const w = host.words;
  const p = place(v.socket.at[0], v.socket.at[1]);
  const text = !v.typeOk
    ? w.typeBad
    : v.ok
      ? (v.socket.type === "wheel" ? w.fit : w.fits).replace(
          "{a}",
          degrees(v.error),
        )
      : w.angleBad
          .replace("{a}", degrees(v.error))
          .replace("{b}", degrees(TOLERANCE));
  label(ctx, text, clamp(p.x, 78, L.W - 88), p.y + 26 * L.k + 14, {
    color: v.ok ? TONE.green : TONE.red,
    align: "center",
  });
};

const drawHang = (ctx, g) => {
  if (g.car.chain > 0) return;
  const { place, sockets, art, L, host, pose } = g;
  // Centre of mass of what has been fitted, and the lean it causes
  let m = 6;
  let mx = 0;
  let my = 0;
  for (const s of sockets) {
    if (!s.part) continue;
    m += s.part.def.mass;
    mx += s.part.def.mass * s.at[0];
    my += s.part.def.mass * s.at[1];
  }
  const c = place(mx / m, my / m);
  const cx = c.x;
  const cy = c.y;
  for (const [i, h] of HOOKS.entries()) {
    const p = place(h[0], h[1]);
    segment(ctx, art.anchors[i], L.beam, p.x, p.y, TONE.blue, 1.2, DOTS);
  }
  ring(ctx, cx, cy, 6, TONE.bone, 2);
  segment(ctx, cx - 11, cy, cx + 11, cy, TONE.bone, 1.4);
  segment(ctx, cx, cy - 11, cx, cy + 11, TONE.bone, 1.4);
  if (host.narrow) return;
  // A plumb line from it, down to the open wall under the car
  const foot = L.car.y + 168 * L.k;
  segment(ctx, cx, cy + 11, cx, foot - 12, TONE.bone, 1.2, DOTS);
  const lean = num(Math.abs((pose.a * 180) / Math.PI), 1, host.lang);
  label(ctx, host.words.mass.replace("{a}", lean), cx, foot, {
    align: "center",
    size: 14,
  });
};

const SHORT = [4, 3];
const STATE = { empty: TONE.blue, same: TONE.green, other: TONE.gold };

/** Every place on the recipe, compared with the same place on the car. */
const drawRecipe = (ctx, g) => {
  const { host, L, sockets } = g;
  const { card } = L;
  const count = { empty: 0, same: 0, other: 0 };
  const line = host.narrow ? 1.5 : 2.2;
  ctx.save();
  ctx.translate(card.x, card.y);
  ctx.rotate(card.lean);
  for (const { socket, fitted, exact } of checkRecipe(sockets)) {
    const state = exact ? "same" : fitted ? "other" : "empty";
    count[state] += 1;
    const [x, y] = onCard(card, socket.at);
    const r = card.w * 0.065;
    ring(ctx, x, y, r, TONE.halo, 2 + line);
    ring(ctx, x, y, r, STATE[state], line, fitted ? undefined : SHORT);
  }
  ctx.restore();
  let x = card.x + 2;
  for (const state of ["empty", "same", "other"]) {
    if (!count[state]) continue;
    const text = host.words[state].replace("{n}", count[state]);
    label(ctx, text, x, card.y + card.h + 14, { color: STATE[state] });
    x += ctx.measureText(text).width + 12;
  }
};

export const drawInside = (ctx, g) => {
  ctx.save();
  if (!g.outcome) {
    drawHang(ctx, g);
    for (const s of g.sockets) drawSocket(ctx, g, s);
    if (g.hold) drawHeld(ctx, g);
    if (g.flying) drawFlying(ctx, g);
    drawVerdict(ctx, g);
  } else {
    for (const s of g.sockets) if (s.part) drawSocket(ctx, g, s);
  }
  // Out of time, the car falls and sheds its parts: nothing left to compare.
  if (g.outcome !== "late") drawRecipe(ctx, g);
  ctx.restore();
};
