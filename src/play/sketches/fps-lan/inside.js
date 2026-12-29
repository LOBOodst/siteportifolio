import { clamp, TAU } from "../../../scene/math";
import { FONT, label } from "../../lettering";
import { BALL_R, PLAYER_R, TARGET_R } from "./arena";
import { CLIENT, RUNNER, SERVER, SERVER_ON_DARK } from "./art";

/*
  "See inside": the server's version of the arena in blue ink over the one you
  see, the inputs it has not answered yet, and every packet on the wire.
*/

const at = { x: 0, y: 0 };

export const drawInside = (ctx, game, k) => {
  const { net, arena } = game;
  ctx.save();
  ctx.lineCap = "round";

  // Balls and targets: where they are now, not half a ping ago
  const seen = net.seen();
  ctx.strokeStyle = SERVER;
  const pair = (dx, dy, r) => {
    ctx.lineWidth = 2 / k;
    ctx.setLineDash([5 / k, 4 / k]);
    ctx.beginPath();
    ctx.arc(at.x, at.y, r, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    if (Math.hypot(at.x - dx, at.y - dy) > 3) {
      ctx.lineWidth = 1.4 / k;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(at.x, at.y);
      ctx.stroke();
    }
  };
  for (let i = 0; i < arena.balls.length; i++) {
    arena.ballAt(i, seen, at);
    const { x, y } = at;
    arena.ballAt(i, net.t, at);
    pair(x, y, BALL_R);
  }
  for (const target of net.targets) {
    if (target.dead || net.t < target.born) continue;
    arena.targetAt(target, seen, at);
    const { x, y } = at;
    arena.targetAt(target, net.t, at);
    pair(x, y, TARGET_R);
  }

  ctx.restore();
};

/** You, as the server has you, over the you on this screen. */
export const drawGhost = (ctx, game, k) => {
  const { net, art, shown } = game;
  ctx.save();
  ctx.lineCap = "round";
  // Inputs still on their way: predicted, not confirmed
  const waiting = net.seq - net.acked;
  if (net.predict && waiting > 0) {
    ctx.fillStyle = CLIENT;
    for (let q = net.acked + 1; q <= net.seq; q += 2) {
      const i = q & net.MASK;
      ctx.beginPath();
      ctx.arc(net.px[i], net.py[i], 2.6 / k, 0, TAU);
      ctx.fill();
    }
  }

  // The server's you
  const s = net.server;
  ctx.strokeStyle = SERVER;
  ctx.lineWidth = 1.8 / k;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y);
  ctx.lineTo(shown.x, shown.y);
  ctx.stroke();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(net.facing);
  ctx.scale(RUNNER, RUNNER);
  ctx.globalAlpha = 0.8;
  art.ghost.draw(ctx);
  ctx.restore();
  ctx.lineWidth = 1.4 / k;
  ctx.beginPath();
  ctx.arc(s.x, s.y, PLAYER_R, 0, TAU);
  ctx.stroke();

  ctx.restore();
};

/** The numbers, on slips of paper above everything else. */
export const drawNotes = (ctx, game, k) => {
  const { net, arena, shown } = game;
  const { words, narrow } = game.host;
  const s = net.server;
  const size = 14 / k;
  const waiting = net.seq - net.acked;
  const gap = Math.hypot(s.x - shown.x, s.y - shown.y);
  const slip = (text, x, y, color) => {
    ctx.font = `700 ${size}px ${FONT}`;
    const w = ctx.measureText(text).width + 10 / k;
    const left = clamp(x - w / 2, 6, arena.w - w - 6);
    ctx.fillStyle = "rgba(243,234,210,.93)";
    ctx.fillRect(left, y - 10 / k, w, 20 / k);
    label(ctx, text, left + 5 / k, y + 0.5 / k, {
      size,
      weight: 700,
      halo: 0,
      color,
    });
  };
  // On the far side from you, so the two notes never share a place
  const above = s.y <= shown.y + 4 ? s.y > 50 : s.y > arena.h - 50;
  slip(words.server, s.x, s.y + (above ? -32 : 32) / Math.min(1, k), "#1d526e");
  if (gap > 70)
    slip(
      `${Math.round(gap)} px`,
      (s.x + shown.x) / 2 + (Math.abs(s.x - shown.x) < 60 ? 46 : 0),
      (s.y + shown.y) / 2 - 18 / k,
      "#1d526e",
    );
  if (net.predict && waiting > 4 && !narrow)
    slip(
      `${waiting} ${words.waiting}`,
      shown.x,
      shown.y + (s.y > shown.y + 4 && shown.y > 50 ? -34 : 36),
      "#8a1f22",
    );
};

/**
 * The wire, along the top: what you send goes right, what the server says
 * comes back left. The dots travel for exactly half a ping.
 */
export const drawWire = (ctx, game, W, band) => {
  const { net, art, host } = game;
  const { words, narrow } = host;
  const size = narrow ? 14 : 16;
  const mid = band / 2 - 1;
  const x0 = narrow ? 52 : 86;
  const x1 = W - (narrow ? 76 : 118);
  const up = mid - 9;
  const down = mid + 9;
  label(ctx, words.you, narrow ? 16 : 24, mid, {
    size,
    color: "#ff9a90",
    halo: 3,
  });
  label(ctx, words.server, W - (narrow ? 17 : 24), mid, {
    size,
    color: SERVER_ON_DARK,
    align: "right",
    halo: 3,
  });
  ctx.lineCap = "round";
  for (const [y, color] of [
    [up, "#c2352f"],
    [down, "#4f8ba6"],
  ]) {
    ctx.strokeStyle = "#0d0a0c";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const dot = (x, y, r, color) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.strokeStyle = "#0d0a0c";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fill();
  };
  const travel = (p) =>
    Math.min(1, (net.t - p.sent) / Math.max(0.001, p.at - p.sent));
  for (const p of net.up) {
    if (p.live) {
      const x = x0 + (x1 - x0) * travel(p);
      const wild = p.len > 9;
      dot(
        x,
        up,
        p.tag >= 0 ? 6.5 : wild ? 6 : 3.8,
        wild ? "#f0b14a" : "#ee6a5f",
      );
      if (p.tag >= 0) dot(x, up, 2.4, "#f7f3ee");
    } else if (p.bad && net.t - p.ended < 0.9) {
      // Refused at the door: it falls off the wire.
      const u = (net.t - p.ended) / 0.9;
      ctx.save();
      ctx.globalAlpha = 1 - u * u;
      ctx.translate(x1 + 4 - u * 16 + (p.to % 7), up + u * u * 26);
      ctx.rotate(u * 2);
      ctx.scale(0.5, 0.5);
      art.cross.draw(ctx);
      ctx.restore();
    }
  }
  for (const p of net.down) {
    if (!p.live) continue;
    const x = x1 + (x0 - x1) * travel(p);
    if (p.tag >= 0 || p.bad) {
      ctx.save();
      ctx.translate(x, down);
      ctx.scale(0.46, 0.46);
      (p.ok ? art.tick : art.cross).draw(ctx);
      ctx.restore();
    } else dot(x, down, 3.8, SERVER_ON_DARK);
  }
};
