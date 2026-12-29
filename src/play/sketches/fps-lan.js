import { clamp, damp, easeOut, lerp, Spring, TAU } from "../../scene/math";
import {
  createHint,
  createMarker,
  createSteer,
  thread,
  wobblyRing,
} from "../topdown";
import { createArena, PLAYER_R, TARGET_R } from "./fps-lan/arena";
import { CLIENT, createSprites, RUNNER, SERVER, shadow } from "./fps-lan/art";
import { drawGhost, drawInside, drawNotes, drawWire } from "./fps-lan/inside";
import { createNet } from "./fps-lan/net";
import { createPanel } from "./fps-lan/panel";

/*
  LAN shooter: server authority and client-side prediction, made something you
  can feel. Touch the targets, dodge the balls, and only what the server
  confirms counts. The ping, the prediction and the honesty of your client are
  all in your hands.

  The networking is in fps-lan/net.js; this file is the game around it.
*/

const GOAL = 10;
const TIME = 90;

export default (host) => {
  let arena;
  let net;
  let panel;
  let art;
  let k = 1;
  let ox = 0;
  let top = 56;
  let isNarrow = host.narrow;
  const steer = createSteer(host, { reach: 70, stick: 44 });
  const hint = createHint(host);
  const marker = createMarker(host);
  marker.call("you", 1.6);
  const { say } = hint;

  // What is drawn: the client's position plus a correction that fades out
  const shown = { x: 0, y: 0 };
  const offX = new Spring(0, 260, 24);
  const offY = new Spring(0, 260, 24);
  const move = { x: 0, y: 0 };
  let stride = 0;
  let speed = 0;
  let squash = 0;
  let dizzy = 0;
  let freeze = 0;
  let clock = TIME;
  let wait = -1; // a breath before the end
  let act = 0;
  // The elastic when the server pulls you back
  const pull = { life: 0, x: 0, y: 0 };

  const marks = Array.from({ length: 14 }, () => ({
    life: 0,
    x: 0,
    y: 0,
    ok: false,
    big: 1,
  }));
  let nextMark = 0;
  const bits = Array.from({ length: 60 }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    a: 0,
    spin: 0,
    life: 0,
    size: 3,
    color: "#efe5cb",
  }));
  let nextBit = 0;
  const trail = Array.from({ length: 14 }, () => ({ x: 0, y: 0, life: 0 }));
  let nextTrail = 0;
  const slots = Array.from({ length: GOAL }, () => new Spring(0, 240, 13));
  const at = { x: 0, y: 0 };

  const mark = (x, y, ok, big = 1) => {
    const m = marks[nextMark];
    nextMark = (nextMark + 1) % marks.length;
    m.x = x;
    m.y = y;
    m.ok = ok;
    m.big = big;
    m.life = 1;
  };
  const burst = (x, y, count, force, colors) => {
    for (let i = 0; i < count; i++) {
      const b = bits[nextBit];
      nextBit = (nextBit + 1) % bits.length;
      const a = host.random() * TAU;
      const v = force * (0.3 + host.random() * 0.7);
      b.x = x;
      b.y = y;
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v;
      b.a = a;
      b.spin = (host.random() - 0.5) * 16;
      b.size = 3 + host.random() * 4;
      b.color = colors[i % colors.length];
      b.life = 1;
    }
  };

  /** What the network tells the picture. */
  const on = (what, a, b, bad) => {
    if (what === "moved") {
      offX.v += a;
      offY.v += b;
      if (bad && Math.hypot(a, b) > 14) {
        pull.life = 1;
        pull.x = net.client.x + a;
        pull.y = net.client.y + b;
        mark(pull.x, pull.y, false, 1.15);
        host.shake(5);
        say("refused", 4, 3, false);
      }
    } else if (what === "asked") squash = 1;
    else if (what === "confirmed") {
      arena.targetAt(a, net.seen(), at);
      burst(at.x, at.y, 14, 190, ["#efe5cb", "#b5342f", "#d3a03c"]);
      mark(at.x, at.y, true);
      freeze = 3;
      if (net.confirmed <= GOAL) slots[net.confirmed - 1].kick(9);
      nextAct();
    } else if (what === "denied") {
      arena.targetAt(a, net.seen(), at);
      mark(at.x, at.y, false);
      say("denied", 4, 2, false);
    } else if (what === "hit") {
      dizzy = 1;
      squash = 1.4;
      freeze = 4;
      host.shake(7);
      burst(shown.x, shown.y, 6, 120, ["#efe5cb"]);
    }
  };

  /*
    The lesson is in the order of things: play it like a LAN, then with a real
    ping, then without prediction, then try to cheat. Anything the visitor has
    set by hand stays as they set it.
  */
  const nextAct = () => {
    if (net.confirmed >= 3 && act < 1) {
      act = 1;
      if (!panel.usedPing) {
        net.ping = 200;
        say("lag", 5, 2);
      }
    } else if (net.confirmed >= 5 && act < 2) {
      act = 2;
      if (!panel.usedPredict) {
        net.predict = false;
        say("blind", 6, 2);
      }
    } else if (net.confirmed >= 7 && act < 3) {
      act = 3;
      say(panel.usedPredict ? "cheatOnly" : "cheat", 6, 2);
      if (!panel.usedPredict) net.predict = true;
      panel.nudge = 6;
    }
  };

  const layout = () => {
    top = host.narrow ? 50 : 56;
    const room = host.h - top - panel.height;
    k = Math.min(host.w / arena.w, room / arena.h);
    ox = (host.w - arena.w * k) / 2;
    const res = Math.min(2, window.devicePixelRatio || 1);
    art = createSprites(arena, host, k, top, panel.height, res);
    panel.layout(art, host.h - panel.height);
  };
  const begin = () => {
    arena = createArena(host.narrow);
    net = createNet(arena, on);
    panel = createPanel(host, net);
    shown.x = net.client.x;
    shown.y = net.client.y;
    clock = TIME;
    act = 0;
    layout();
  };
  begin();
  say("start", 6, 0);

  const game = {
    host,
    shown,
    get net() {
      return net;
    },
    get arena() {
      return arena;
    },
    get art() {
      return art;
    },
  };

  /* ------------------------------------------------------------- step */

  const finish = () => {
    const { words } = host;
    const won = net.confirmed >= GOAL;
    const line = !won ? words.lost : net.refused ? words.wonCheat : words.won;
    host.finish({
      won,
      line: line
        .replace("{n}", Math.min(GOAL, net.confirmed))
        .replace("{total}", GOAL)
        .replace("{s}", Math.round(TIME - clock)),
    });
  };

  const update = (dt) => {
    if (freeze > 0) {
      freeze -= 1;
      return;
    }
    const onPanel = panel.pointer();
    panel.keys(dt);
    panel.step(dt);
    hint.step(dt);
    const go = steer.read(ox + shown.x * k, top + shown.y * k, !onPanel);
    const force = go.force ? clamp(0.25 + go.force) : 0;
    move.x = damp(move.x, go.x * force, 20, dt);
    move.y = damp(move.y, go.y * force, 20, dt);
    if (Math.hypot(move.x, move.y) < 0.02) {
      move.x = 0;
      move.y = 0;
    }
    if (wait < 0) net.step(move.x, move.y);

    // Predicted: corrections ease out so you can see them. Not predicted: only
    // enough easing to join one server update to the next.
    offX.k = net.predict ? 260 : 2200;
    offX.c = net.predict ? 24 : 94;
    offY.k = offX.k;
    offY.c = offX.c;
    offX.step(dt);
    offY.step(dt);
    const nx = net.client.x + offX.v;
    const ny = net.client.y + offY.v;
    const moved = Math.hypot(nx - shown.x, ny - shown.y);
    speed = damp(speed, moved / dt, 14, dt);
    stride += moved;
    if (stride > 60) marker.letGo();
    marker.step(dt);
    shown.x = nx;
    shown.y = ny;
    if (net.cheat > 0) {
      const p = trail[nextTrail];
      nextTrail = (nextTrail + 1) % trail.length;
      p.x = nx;
      p.y = ny;
      p.life = 1;
    }
    for (const p of trail) p.life = Math.max(0, p.life - dt * 3.2);
    squash = damp(squash, 0, 9, dt);
    dizzy = Math.max(0, dizzy - dt / 0.75);
    pull.life = Math.max(0, pull.life - dt / 0.6);
    for (const m of marks) m.life = Math.max(0, m.life - dt / 1.1);
    for (const b of bits) {
      if (b.life <= 0) continue;
      b.life -= dt * 1.5;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vx *= 0.93;
      b.vy *= 0.93;
      b.a += b.spin * dt;
    }
    for (let i = 0; i < GOAL; i++) {
      slots[i].t = net.confirmed > i ? 1 : 0;
      slots[i].step(dt);
    }

    if (wait >= 0) {
      wait += dt;
      if (wait > 0.8) finish();
      return;
    }
    clock -= dt;
    if (net.confirmed >= GOAL || clock <= 0) wait = 0;
  };

  /* ------------------------------------------------------------- draw */

  const limb = (ctx, x0, y0, x1, y1, w, color) => {
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = "#0d0a0c";
    ctx.lineWidth = w + 2.8;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  };

  const drawRunner = (ctx) => {
    const fast = clamp(speed / 200);
    const swing = Math.sin(stride * 0.11) * fast;
    shadow(ctx, shown.x, shown.y, 16);
    ctx.save();
    ctx.translate(shown.x, shown.y);
    ctx.rotate(
      net.facing + (dizzy > 0 ? Math.sin(dizzy * 16) * dizzy * 1.6 : 0),
    );
    const stretch = clamp((speed - 260) / 900, 0, 0.5);
    ctx.scale(
      (1 + stretch - squash * 0.16) * RUNNER,
      (1 - stretch * 0.5 + squash * 0.16) * RUNNER,
    );
    limb(ctx, 0, -6, swing * 13, -6, 5.6, "#33404e");
    limb(ctx, 0, 6, -swing * 13, 6, 5.6, "#33404e");
    const reach = net.targets.some((t) => t.asked) ? 1 : 0;
    limb(ctx, 1, -12, lerp(5 - swing * 9, 15, reach), -12, 4.6, "#e0b894");
    limb(ctx, 1, 12, lerp(5 + swing * 9, 15, reach), 12, 4.6, "#e0b894");
    art.runner.draw(ctx);
    ctx.restore();
    if (dizzy > 0)
      for (let i = 0; i < 3; i++) {
        const a = host.time * 6 + (i / 3) * TAU;
        ctx.globalAlpha = clamp(dizzy * 2);
        ctx.fillStyle = "#d3a03c";
        ctx.strokeStyle = "#0d0a0c";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(
          shown.x + Math.cos(a) * 22,
          shown.y - 6 + Math.sin(a) * 9,
          3.6,
          0,
          TAU,
        );
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
  };

  const drawTargets = (ctx) => {
    const now = net.seen();
    for (const target of net.targets) {
      const age = now - target.born;
      if (age < 0) continue;
      arena.targetAt(target, now, at);
      const { x, y } = at;
      const grow = easeOut(age * 3);
      const wob = host.reduced ? 0 : Math.sin(host.time * 3 + target.id * 2);
      shadow(ctx, x, y, TARGET_R * grow);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(
        wob * 0.14 +
          (target.asked && !host.reduced ? Math.sin(host.time * 34) * 0.1 : 0),
      );
      const s = grow * (1 + 0.25 * Math.sin(clamp(age * 3) * Math.PI));
      ctx.scale(s, s);
      ctx.globalAlpha = target.asked ? 0.62 : 1;
      art.target.draw(ctx);
      ctx.restore();
      if (target.asked) {
        // Touched here, still waiting to hear about it
        ctx.strokeStyle = CLIENT;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 6]);
        ctx.lineDashOffset = -host.time * 40;
        ctx.beginPath();
        ctx.arc(x, y, TARGET_R + 8, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  };

  const drawBalls = (ctx) => {
    const now = net.seen();
    for (let i = 0; i < arena.balls.length; i++) {
      arena.ballAt(i, now - 0.03, at);
      const px = at.x;
      const py = at.y;
      arena.ballAt(i, now, at);
      shadow(ctx, at.x, at.y, 16);
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.rotate((at.x + at.y) / 16 + (at.x - px + at.y - py) * 0.01);
      art.ball.draw(ctx);
      ctx.restore();
      ctx.fillStyle = "rgba(240,230,215,.65)";
      ctx.beginPath();
      ctx.ellipse(at.x - 5, at.y - 7, 4, 2.4, -0.7, 0, TAU);
      ctx.fill();
    }
  };

  const drawTop = (ctx) => {
    art.wall.draw(ctx);
    const narrow = host.narrow;
    const gap = narrow ? 17 : 27;
    const r = narrow ? 6.5 : 10;
    const perRow = narrow ? GOAL / 2 : GOAL;
    const first = host.w - (narrow ? 14 : 34) - (perRow - 1) * gap;
    if (host.xray) drawWire(ctx, game, narrow ? host.w : first - 14, top);
    else
      hint.draw(ctx, narrow ? 12 : 24, top * 0.46, first - (narrow ? 26 : 60));
    if (!host.xray || !narrow)
      for (let i = 0; i < GOAL; i++) {
        const x = first + (i % perRow) * gap;
        const y = narrow ? 13 + Math.floor(i / perRow) * 18 : top * 0.45;
        const s = slots[i].v;
        ctx.fillStyle = "#150c11";
        ctx.strokeStyle = "#8a6577";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.stroke();
        if (s < 0.02) continue;
        ctx.save();
        ctx.translate(x, y);
        const z = (r / TARGET_R) * s * 1.05;
        ctx.scale(z, z);
        art.target.draw(ctx);
        ctx.restore();
      }
    // Time left: a fuse burning towards the left
    const u = clamp(clock / TIME);
    const y = top - 5;
    const end = lerp(16, host.w - 16, u);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0d0a0c";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(end, y);
    ctx.stroke();
    ctx.strokeStyle = u < 0.2 ? "#f0843c" : "#cdbf9b";
    ctx.lineWidth = 2.6;
    ctx.stroke();
    const flick = host.reduced ? 1 : 0.8 + 0.3 * Math.sin(host.time * 23);
    ctx.fillStyle = "#e58a35";
    ctx.beginPath();
    ctx.arc(end, y, 5 * flick, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#fff0bd";
    ctx.beginPath();
    ctx.arc(end, y, 2.4, 0, TAU);
    ctx.fill();
  };

  const drawSteer = (ctx) => {
    const o = steer.out;
    if (!o.by || o.by === "keys") return;
    if (o.by === "mouse") {
      ctx.globalAlpha = 0.8;
      thread(
        ctx,
        ox + shown.x * k,
        top + shown.y * k,
        o.px,
        o.py,
        (1 - o.force) * 14,
        1.8,
        "#5a1a20",
      );
      ctx.fillStyle = "#5a1a20";
      ctx.beginPath();
      ctx.arc(o.px, o.py, 4, 0, TAU);
      ctx.fill();
    } else {
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "#3a1a20";
      wobblyRing(ctx, o.ox, o.oy, steer.stick, 2);
      ctx.stroke();
      ctx.fillStyle = "#c2352f";
      ctx.beginPath();
      ctx.arc(o.px, o.py, 13, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const draw = (ctx) => {
    ctx.fillStyle = "#1f1419";
    ctx.fillRect(-20, -20, host.w + 40, host.h + 40);
    ctx.save();
    ctx.translate(ox, top);
    ctx.scale(k, k);
    art.base.draw(ctx);
    for (const p of trail) {
      if (p.life <= 0) continue;
      ctx.globalAlpha = p.life * 0.4;
      ctx.fillStyle = CLIENT;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R * (0.4 + p.life * 0.6), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawTargets(ctx);
    if (host.xray) drawInside(ctx, game, k);
    drawBalls(ctx);

    if (pull.life > 0) {
      // Reconciliation as a stretched elastic
      const s = easeOut(pull.life);
      if (!host.xray) {
        ctx.save();
        ctx.globalAlpha = s;
        ctx.translate(net.server.x, net.server.y);
        ctx.rotate(net.facing);
        ctx.scale(RUNNER, RUNNER);
        art.ghost.draw(ctx);
        ctx.restore();
      }
      const wave = Math.sin(pull.life * 30) * 12 * pull.life;
      thread(
        ctx,
        net.server.x,
        net.server.y,
        shown.x,
        shown.y,
        wave,
        6 * s,
        "#0d0a0c",
      );
      thread(
        ctx,
        net.server.x,
        net.server.y,
        shown.x,
        shown.y,
        wave,
        3.4 * s,
        SERVER,
      );
    }
    drawRunner(ctx);
    if (host.xray) {
      drawGhost(ctx, game, k);
      drawNotes(ctx, game, k);
    }

    for (const b of bits) {
      if (b.life <= 0) continue;
      ctx.save();
      ctx.globalAlpha = clamp(b.life * 2);
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.fillStyle = b.color;
      ctx.strokeStyle = "#0d0a0c";
      ctx.lineWidth = 1;
      ctx.fillRect(-b.size, -b.size / 2, b.size * 2, b.size);
      ctx.strokeRect(-b.size, -b.size / 2, b.size * 2, b.size);
      ctx.restore();
    }
    for (const m of marks) {
      if (m.life <= 0) continue;
      const t = 1 - m.life;
      const pop = t < 0.14 ? 1.7 - (t / 0.14) * 0.7 : 1;
      ctx.save();
      ctx.globalAlpha = clamp(m.life * 2.4);
      ctx.translate(m.x, m.y - (m.ok ? t * 16 : 0));
      ctx.scale(pop * m.big, pop * m.big);
      (m.ok ? art.tick : art.cross).draw(ctx);
      ctx.restore();
    }
    ctx.restore();

    if (!host.xray)
      marker.draw(ctx, ox + shown.x * k, top + shown.y * k, 27 * k);
    drawTop(ctx);
    panel.draw(ctx);
    drawSteer(ctx);
  };

  return {
    update,
    draw,
    resize() {
      if (host.narrow !== isNarrow) {
        isNarrow = host.narrow;
        begin();
      } else layout();
    },
  };
};
