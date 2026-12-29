import { joint } from "../../scene/limbs";
import {
  angleDelta,
  clamp,
  damp,
  easeOut,
  lerp,
  noise,
  Spring,
  smoothstep,
  TAU,
} from "../../scene/math";
import { label } from "../lettering";
import {
  createHint,
  createMarker,
  createSteer,
  taper,
  thread,
  wobblyRing,
} from "../topdown";
import { createSprites, DOOR_H } from "./psychastenia/art";
import { CAST_R, createCreature, PLAYER_R } from "./psychastenia/creature";
import { drawInside, drawTree } from "./psychastenia/inside";
import { createLevel } from "./psychastenia/level";
import {
  createLight,
  drawFlame,
  drawLids,
  drawThroughLids,
} from "./psychastenia/light";

/*
  Psychastenia: a library in the dark and something that listens.

  Everything the creature learns goes through its senses (psychastenia/creature.js):
  noises with a radius and six sphere casts. Rings on the floor are sound, for
  both sides: yours show how far you were heard, its own tell you where it is,
  even with your eyes closed.
*/

const WALK = 64;
const RUN = 124;
const HEARD = { walk: 20, run: 215, books: 290, key: 300, its: 24 };
const EYES_MAX = 5; // seconds you can keep them closed
const EYES_REST = 1.1;
const FRIGHT = 1.7;
const ALARM_COLOR = {
  calm: "238,222,170",
  alert: "240,170,66",
  hunt: "236,70,58",
};

/**
 * Stitches along a path of x, y pairs, corners rounded, a little unsteady.
 * Goes round the stacks of books, on the side with more room, and leaves both
 * ends free for the player and the key.
 */
const sew = (path, { w, plan: { piles } }) => {
  const at = (d) => {
    let i = 2;
    let left = d;
    for (; i < path.length - 2; i += 2) {
      const l = Math.hypot(path[i] - path[i - 2], path[i + 1] - path[i - 1]);
      if (left <= l) break;
      left -= l;
    }
    const dx = path[i] - path[i - 2];
    const dy = path[i + 1] - path[i - 1];
    const u = clamp(left / Math.hypot(dx, dy));
    return [path[i - 2] + dx * u, path[i - 1] + dy * u];
  };
  const soft = (d) => {
    const [ax, ay] = at(d - 30);
    const [bx, by] = at(d);
    const [cx, cy] = at(d + 30);
    const wander = Math.sin(d * 0.045) * 4;
    let x = (ax + bx + cx) / 3 + wander;
    const y = (ay + by + cy) / 3 + wander;
    for (const p of piles) {
      const off = x - p.x;
      const side = Math.sign(Math.abs(off) > 8 ? off : w / 2 - p.x);
      const near = smoothstep(1.6 - Math.abs(y - p.y) / 45);
      if (Math.abs(off) < 46) x = lerp(x, p.x + side * 46, near);
    }
    return [x, y];
  };
  let total = 0;
  for (let i = 2; i < path.length; i += 2)
    total += Math.hypot(path[i] - path[i - 2], path[i + 1] - path[i - 1]);
  const stitches = [];
  for (let d = 34; d < total - 34; d += 23) {
    const [x, y] = soft(d);
    const [x1, y1] = soft(d + 13);
    stitches.push({ x, y, x1, y1, out: false });
  }
  return stitches;
};

export default (host) => {
  let level;
  let creature;
  let art;
  let light;
  let k = 1; // canvas pixels per unit
  let band = 56; // height of the wall above the plan
  let ox = 0;
  let isNarrow = host.narrow;

  const steer = createSteer(host, { reach: 200 });
  const player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    a: -Math.PI / 2,
    stride: 0,
    foot: 1,
    hidden: false,
    lit: false,
  };
  const eyes = { shut: 0, time: 0, rest: 0, self: false };
  const checkpoint = { x: 0, y: 0 };
  const noises = Array.from({ length: 26 }, () => ({
    x: 0,
    y: 0,
    radius: 0,
    life: 0,
    kind: "walk",
    reached: false,
    last: false,
    seed: 0,
  }));
  const dust = Array.from({ length: 40 }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    color: "#cdbf9b",
  }));
  let keys = [];
  let piles = [];
  const door = { open: new Spring(0, 60, 9), locks: [0, 0, 0] };
  const hint = createHint(host);
  const { say } = hint;
  const marker = createMarker(host);
  // Red stitches on the floor lead to the first key. Walking undoes them.
  let clue = [];
  let walked = 0;
  let freeze = 0;
  let caught = -1; // seconds since it got you, or -1
  let times = 0;
  let noticed = false;
  let gotAway = false;
  let fright = -1; // seconds of slow time left, or -1 before the first hunt
  let gloom = 0;
  let leaving = -1;
  let nextNoise = 0;
  let nextDust = 0;

  const game = {
    get creature() {
      return creature;
    },
    get level() {
      return level;
    },
    player,
    noises,
  };

  /** A sound: a ring to look at and a radius for the creature to hear. */
  const emit = (x, y, kind) => {
    const n = noises[nextNoise];
    nextNoise = (nextNoise + 1) % noises.length;
    for (const o of noises) if (o.kind === kind) o.last = false;
    n.x = x;
    n.y = y;
    n.radius = HEARD[kind] * (kind === "its" ? 1 : level.plan.reach);
    n.kind = kind;
    n.life = 1;
    n.last = true;
    n.seed = x + y;
    n.reached = kind !== "its" && creature.hear(x, y, n.radius);
    return n.reached;
  };

  const puff = (x, y, count, color, speed) => {
    for (let i = 0; i < count; i++) {
      const p = dust[nextDust];
      nextDust = (nextDust + 1) % dust.length;
      const a = host.random() * TAU;
      const v = speed * (0.3 + host.random() * 0.7);
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.life = 1;
      p.color = color;
    }
  };

  const layout = () => {
    band = host.narrow ? 54 : 56;
    k = Math.min(host.w / level.w, (host.h - band) / level.h);
    ox = (host.w - level.w * k) / 2;
    const res = Math.min(2, window.devicePixelRatio || 1);
    art = createSprites(level, host, k, band, res);
    light = createLight(level, k);
  };

  const begin = () => {
    level = createLevel(host.narrow);
    creature = createCreature(level, (x, y) => emit(x, y, "its"));
    const { plan } = level;
    player.x = plan.start.x;
    player.y = plan.start.y;
    checkpoint.x = player.x;
    checkpoint.y = player.y;
    keys = plan.keys.map((q, i) => ({ ...q, i, taken: false, fly: 0 }));
    piles = plan.piles.map((q) => ({
      ...q,
      down: false,
      lean: new Spring(0, 90, 7),
      a: 0,
    }));
    creature.reset(player.x, player.y, plan.first);
    const { x, y } = keys[0];
    clue = sew(
      [player.x, player.y, ...level.route(player.x, player.y, x, y)],
      level,
    );
    level.path.length = 0;
    layout();
  };
  begin();
  say("start", 6, 0);
  marker.call("you", 1.6);

  const hook = (i) => {
    const gap = host.narrow ? 36 : 52;
    return {
      x: host.w - (host.narrow ? 24 : 40) - (2 - i) * gap,
      y: band * 0.24,
    };
  };

  /* ------------------------------------------------------------- step */

  const updateEyes = (dt) => {
    const { input } = host;
    const sx = ox + player.x * k;
    const sy = band + player.y * k;
    // With a mouse, pressing on yourself covers your eyes; anywhere else is a
    // direction. Fingers have their own button for it.
    if (input.pointer.pressed)
      eyes.self =
        !input.pointer.touch &&
        Math.hypot(input.pointer.x - sx, input.pointer.y - sy) < 20;
    if (!input.pointer.down) eyes.self = false;
    eyes.rest = Math.max(0, eyes.rest - dt);
    const want = (input.held("Space") || eyes.self) && eyes.rest === 0;
    eyes.shut = clamp(eyes.shut + (want ? dt / 0.14 : -dt / 0.22));
    if (want) {
      eyes.time += dt;
      if (eyes.time > EYES_MAX) eyes.rest = EYES_REST;
    } else eyes.time = Math.max(0, eyes.time - dt * 2.5);
    player.hidden = eyes.shut > 0.7;
    return steer.read(sx, sy, !eyes.self);
  };

  const movePlayer = (dt, go) => {
    let speed = 0;
    let running = false;
    if (go.by === "keys") {
      running = host.input.held("ShiftLeft", "ShiftRight");
      speed = running ? RUN : WALK;
    } else if (go.force > 0) {
      running = go.force > 0.62;
      speed = running ? lerp(104, RUN, (go.force - 0.62) / 0.38) : WALK;
    }
    speed *= leaving < 0 ? level.plan.pace : 0;
    const accel = speed ? 14 : 18;
    player.vx = damp(player.vx, go.x * speed, accel, dt);
    player.vy = damp(player.vy, go.y * speed, accel, dt);
    const bx = player.x;
    const by = player.y;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    level.push(player, PLAYER_R);

    for (const p of piles) {
      p.lean.step(dt);
      if (p.down) continue;
      const dx = player.x - p.x;
      const dy = player.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > PLAYER_R + 14) continue;
      if (Math.hypot(player.vx, player.vy) > 80) {
        // Stacks of books don't forgive haste.
        p.down = true;
        p.a = Math.atan2(-dy, -dx);
        emit(p.x, p.y, "books");
        puff(p.x, p.y, 12, "#cdbf9b", 90);
        host.shake(4);
        freeze = 3;
        say("books", 4);
      } else {
        player.x = p.x + (dx / d) * (PLAYER_R + 14);
        player.y = p.y + (dy / d) * (PLAYER_R + 14);
        p.a = Math.atan2(-dy, -dx);
        if (Math.abs(p.lean.vel) < 3) p.lean.kick(14);
      }
    }

    const moved = Math.hypot(player.x - bx, player.y - by);
    if (moved > 0.1) {
      player.a +=
        angleDelta(player.a, Math.atan2(player.vy, player.vx)) *
        (1 - Math.exp(-14 * dt));
      player.stride += moved;
      walked += moved;
      if (walked > 60 && fright < 0) marker.letGo();
      for (const s of clue)
        if (Math.hypot(player.x - s.x, player.y - s.y) < 30) s.out = true;
      if (player.stride > (running ? 40 : 27)) {
        player.stride = 0;
        player.foot *= -1;
        const nx = -Math.sin(player.a) * 5 * player.foot;
        const ny = Math.cos(player.a) * 5 * player.foot;
        emit(player.x + nx, player.y + ny, running ? "run" : "walk");
        if (running) puff(player.x, player.y, 2, "#8a7a62", 30);
      }
    }
  };

  const updateKeys = (dt) => {
    let landed = 0;
    for (const key of keys) {
      if (!key.taken) {
        if (Math.hypot(key.x - player.x, key.y - player.y) < 25) {
          key.taken = true;
          clue.length = 0;
          checkpoint.x = player.x;
          checkpoint.y = player.y;
          freeze = 5;
          puff(key.x, key.y, 12, "#f0d08a", 110);
          // Old keys rattle. Now it knows where you were, so don't stay.
          say(emit(key.x, key.y, "key") ? "keyHeard" : "key", 4);
        }
        continue;
      }
      const before = key.fly;
      key.fly = Math.min(1, key.fly + dt / 0.75);
      if (key.fly === 1) {
        landed += 1;
        if (before < 1) door.locks[key.i] = 0.001;
        if (before < 1 && keys.every((q) => q.taken)) say("last", 4);
      }
      if (door.locks[key.i] > 0)
        door.locks[key.i] = Math.min(1, door.locks[key.i] + dt / 1.1);
    }
    // The locks drop one after another, then the door swings open.
    if (landed === 3 && door.locks.every((l) => l === 1)) {
      door.open.t = 1;
      say("door", 6);
    }
    door.open.step(dt);
    const d = level.plan.door;
    if (
      door.open.v > 0.7 &&
      leaving < 0 &&
      Math.abs(player.y - d.y) < 36 &&
      Math.abs(player.x - d.x) < 42
    )
      leaving = 0;
  };

  const finish = () => {
    const { words } = host;
    const s = Math.round(host.time);
    const line = !times
      ? noticed
        ? words.outClean
        : words.outGhost
      : times === 1
        ? words.outOnce
        : words.outMany;
    host.finish({
      won: true,
      line: line.replace("{s}", s).replace("{n}", times),
    });
  };

  /**
   * The first time it hunts you, the candles sink and time almost stops, long
   * enough to read what saves you. Closing your eyes brings time back.
   */
  const slowDown = (dt) => {
    if (fright < 0 && creature.mind.in("hunt")) {
      fright = FRIGHT;
      marker.call("shut");
    }
    if (fright > 0) {
      fright = player.hidden ? 0 : Math.max(0, fright - dt);
      if (fright === 0) marker.letGo();
    }
    gloom = damp(gloom, fright > 0 ? 1 : 0, 9, dt);
    return fright > 0 ? dt * 0.2 : dt;
  };

  const update = (real) => {
    if (freeze > 0) {
      freeze -= 1;
      return;
    }
    hint.step(real);
    marker.step(real);
    const dt = slowDown(real);
    for (const n of noises)
      if (n.life > 0)
        n.life -= dt / (n.kind === "books" || n.kind === "key" ? 1.3 : 0.85);
    for (const p of dust) {
      if (p.life <= 0) continue;
      p.life -= dt * 1.7;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.93;
      p.vy *= 0.93;
    }

    if (caught >= 0) {
      caught += dt;
      if (caught > 0.62 && caught - dt <= 0.62) {
        player.x = checkpoint.x;
        player.y = checkpoint.y;
        player.vx = 0;
        player.vy = 0;
        eyes.time = 0;
        eyes.shut = 0;
        creature.reset(player.x, player.y);
        hint.clear();
        say("caught", 3, 1, false);
      }
      if (caught > 1.25) caught = -1;
      else return;
    }

    if (leaving >= 0) {
      leaving += dt;
      player.x += 46 * dt;
      player.y = damp(player.y, level.plan.door.y, 6, dt);
      player.a += angleDelta(player.a, 0) * 0.2;
      door.open.step(dt);
      if (leaving > 0.75) finish();
      return;
    }

    const go = updateEyes(real);
    movePlayer(dt, go);
    player.lit = light.isLit(player.x, player.y);
    creature.update(dt, player, player.lit);
    if (!creature.mind.in("calm")) noticed = true;
    if (creature.caught) {
      creature.caught = false;
      caught = 0;
      times += 1;
      freeze = 4;
      host.shake(9);
      return;
    }
    updateKeys(dt);

    // One thing at a time, when it matters. The eyes come back every time it
    // sees you, until you have got away with it once.
    const { mind, why } = creature;
    if (why === "shut") gotAway = true;
    if ((mind.in("hunt") || creature.alarm > 0.3) && !player.hidden)
      say("eyes", 3, 3, gotAway);
    else if (why === "heard" && mind.in("alert")) say("heard", 4);
    if (eyes.rest > 0 && eyes.rest > EYES_REST - 0.05) say("sting", 3);
  };

  /* ------------------------------------------------------------- draw */

  const drawPile = (ctx, p, i) => {
    if (p.down) {
      for (let q = 0; q < 5; q++) {
        const d = 10 + q * 12;
        const a = p.a + Math.sin(q * 2.4 + i) * 0.7;
        ctx.save();
        ctx.translate(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
        ctx.rotate(a + q * 1.9);
        art.books[(q + i) % 5].draw(ctx);
        ctx.restore();
      }
      return;
    }
    const lx = Math.cos(p.a) * p.lean.v;
    const ly = Math.sin(p.a) * p.lean.v;
    ctx.fillStyle = "rgba(9,5,9,.45)";
    ctx.beginPath();
    ctx.ellipse(p.x + 5, p.y + 7, 18, 15, 0, 0, TAU);
    ctx.fill();
    for (let q = 0; q < 5; q++) {
      ctx.save();
      ctx.translate(
        p.x + lx * q * 1.6 + Math.sin(q * 3 + i) * 2,
        p.y - q * 2.2 + ly * q * 1.6,
      );
      ctx.rotate(Math.sin(q * 5.1 + i * 2) * 0.55);
      art.books[(q * 2 + i) % 5].draw(ctx);
      ctx.restore();
    }
  };

  const limb = (ctx, x0, y0, x1, y1, w, color) => {
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0d0a0c";
    ctx.lineWidth = w + 2.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  };

  const drawPlayer = (ctx) => {
    const speed = Math.hypot(player.vx, player.vy);
    const run = clamp((speed - 70) / 45);
    const phase =
      Math.sin((player.stride / (run > 0.3 ? 40 : 27)) * Math.PI) *
      player.foot *
      clamp(speed / 30);
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.fillStyle = "rgba(9,5,9,.4)";
    ctx.beginPath();
    ctx.ellipse(3, 5, 14, 14, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(player.a);
    ctx.scale(1.18, 1.18);
    const reach = 7 + run * 4;
    limb(ctx, 0, -5.5, phase * reach, -5.5, 5, "#caa07c");
    limb(ctx, 0, 5.5, -phase * reach, 5.5, 5, "#caa07c");
    // Eyes closed: hands on the face, or feeling the way when walking
    const e = eyes.shut;
    const grope = e * clamp(speed / 40);
    for (const s of [-1, 1]) {
      const swing = -s * phase * (4 + run * 7);
      const hx = lerp(3 + swing, lerp(11, 21 + s * phase * 2, grope), e);
      const hy = lerp(s * 14.5, lerp(s * 3.5, s * 9, grope), e);
      limb(ctx, 0, s * 11, hx, hy, 4.6, "#d9cfb4");
      ctx.fillStyle = "#e0b894";
      ctx.beginPath();
      ctx.arc(hx, hy, 2.9, 0, TAU);
      ctx.fill();
    }
    ctx.scale(1 + run * 0.07, 1 - run * 0.05);
    art.sleeper.draw(ctx);
    if (e > 0.5) {
      // Hands end up in front of the hair, not behind it
      ctx.fillStyle = "#e0b894";
      ctx.strokeStyle = "#0d0a0c";
      ctx.lineWidth = 1.3;
      for (const s of [-1, 1]) {
        const hx = lerp(10.5, 21 + s * phase * 2, grope);
        ctx.beginPath();
        ctx.arc(hx, s * lerp(3.6, 9, grope), 3.2, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  const drawCreature = (ctx) => {
    const c = creature;
    const jolt = 1 + c.jolt * 0.14;
    ctx.save();
    ctx.fillStyle = "rgba(5,2,5,.5)";
    ctx.beginPath();
    ctx.ellipse(c.x + 5, c.y + 8, 27, 25, 0, 0, TAU);
    ctx.fill();
    for (const leg of c.legs) {
      const a = c.body + leg.a;
      const hx = c.x + Math.cos(a) * 11;
      const hy = c.y + Math.sin(a) * 11;
      const up = leg.t < 1 ? Math.sin(leg.t * Math.PI) : 0;
      const [jx, jy] = joint(
        hx,
        hy,
        leg.x,
        leg.y,
        29 + up * 6,
        37,
        leg.a > 0 ? -1 : 1,
      );
      ctx.fillStyle = "#070406";
      taper(ctx, hx, hy, jx, jy, 9.5, 6);
      taper(ctx, jx, jy, leg.x, leg.y, 6.4, 2.4);
      ctx.beginPath();
      ctx.arc(jx, jy, 3.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#7d5f6e";
      taper(ctx, hx, hy, jx, jy, 5, 2.8);
      taper(ctx, jx, jy, leg.x, leg.y, 3, 0.8);
      if (leg.t === 1) {
        ctx.fillStyle = "#070406";
        ctx.beginPath();
        ctx.ellipse(leg.x, leg.y, 3.4, 2.6, a, 0, TAU);
        ctx.fill();
      }
    }
    ctx.translate(c.x, c.y);
    ctx.save();
    ctx.rotate(c.body);
    ctx.scale(jolt * 1.18, (2 - jolt) * 1.18);
    art.rags.draw(ctx);
    ctx.restore();
    ctx.rotate(c.head);
    ctx.translate(3, 0);
    ctx.scale(jolt * 1.18, jolt * 1.18);
    art.head.draw(ctx);
    ctx.restore();
  };

  /** What its eyes throw into the dark: the six casts, as light. */
  const drawEyes = (ctx) => {
    const c = creature;
    const got = caught >= 0 && caught < 0.62;
    const mood = got ? "hunt" : c.mind.path[0];
    const rgb = ALARM_COLOR[mood];
    const alert = mood === "calm" ? c.alarm * 0.5 : 1;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < c.casts.length && caught < 0; i++) {
      const s = c.casts[i];
      const dx = Math.cos(s.a);
      const dy = Math.sin(s.a);
      const x = c.x + dx * 12;
      const y = c.y + dy * 12;
      const len = s.t + CAST_R * 0.8;
      const ex = c.x + dx * len;
      const ey = c.y + dy * len;
      const range = c.range[i] + CAST_R;
      const g = ctx.createRadialGradient(c.x, c.y, 6, c.x, c.y, range);
      const a = (s.hit ? 0.5 : 0.24 + alert * 0.12) * (i ? 0.85 : 1);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      g.addColorStop(0.6, `rgba(${rgb},${a * 0.45})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - dy * 3, y + dx * 3);
      ctx.lineTo(ex - dy * CAST_R, ey + dx * CAST_R);
      ctx.quadraticCurveTo(
        ex + dx * 9,
        ey + dy * 9,
        ex + dy * CAST_R,
        ey - dx * CAST_R,
      );
      ctx.lineTo(x + dy * 3, y - dx * 3);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    const hx = c.x + Math.cos(c.head) * 3;
    const hy = c.y + Math.sin(c.head) * 3;
    for (let i = 0; i < c.casts.length; i++) {
      const s = c.casts[i];
      ctx.fillStyle = `rgb(${rgb})`;
      ctx.beginPath();
      ctx.arc(
        hx + Math.cos(s.a) * 11,
        hy + Math.sin(s.a) * 11,
        (i ? 1.9 : 2.6) + (s.hit ? 1.6 : 0),
        0,
        TAU,
      );
      ctx.fill();
    }
    ctx.restore();
  };

  const drawNoises = (ctx, onlyIts) => {
    for (const n of noises) {
      if (n.life <= 0) continue;
      const its = n.kind === "its";
      if (onlyIts && !its) continue;
      const t = 1 - n.life;
      const quiet = n.kind === "walk";
      const spread = easeOut(t * 1.7);
      const max = onlyIts ? 46 : n.radius;
      const color = its
        ? onlyIts
          ? "#c2352f"
          : "#b34740"
        : n.reached
          ? "#ee6a5f"
          : "#e8dcbd";
      ctx.strokeStyle = color;
      const lines = quiet || its ? 1 : n.kind === "run" ? 2 : 3;
      for (let q = 0; q < lines; q++) {
        const r = max * spread * (1 - q * 0.13);
        if (r < 2) continue;
        ctx.globalAlpha =
          clamp(n.life * 1.5) *
          (its ? (onlyIts ? 0.95 : 0.5) : quiet ? 0.4 : 0.8 - q * 0.27);
        ctx.lineWidth =
          (quiet || its ? 1.6 : 2.8 - q * 0.8) + (onlyIts ? 1 : 0);
        wobblyRing(ctx, n.x, n.y, r, n.seed + q, 0.014);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  };

  const drawClue = (ctx) => {
    const sewn = host.reduced ? 1 : clamp((host.time - 0.6) / 1.2);
    ctx.beginPath();
    for (let i = 0; i < clue.length * sewn; i++) {
      const s = clue[i];
      if (s.out) continue;
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x1, s.y1);
    }
    ctx.lineCap = "round";
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = "rgba(13,8,11,.8)";
    ctx.stroke();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = "#c93d36";
    ctx.stroke();
  };

  const drawKeys = (ctx, glow) => {
    for (const key of keys) {
      if (key.taken) continue;
      const t = host.time * 1.6 + key.i * 2;
      const bob = host.reduced ? 0 : Math.sin(t) * 2;
      if (!glow) {
        ctx.save();
        ctx.fillStyle = "rgba(9,5,9,.5)";
        ctx.beginPath();
        ctx.ellipse(key.x + 4, key.y + 10, 20, 7, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.translate(key.x - 12, key.y - 4 + bob);
      ctx.rotate(-0.35 + (host.reduced ? 0 : Math.sin(t * 0.7) * 0.08));
      art.keys[key.i].draw(ctx);
      ctx.restore();
      // A glint that comes and goes
      const g = clamp(Math.sin(t * 1.3) * 3 - 1.9);
      if (g > 0) {
        ctx.fillStyle = "#fff6d8";
        const gx = key.x - 18;
        const gy = key.y - 14 + bob;
        const r = 9 * g;
        ctx.beginPath();
        ctx.moveTo(gx, gy - r);
        ctx.quadraticCurveTo(gx, gy, gx + r, gy);
        ctx.quadraticCurveTo(gx, gy, gx, gy + r);
        ctx.quadraticCurveTo(gx, gy, gx - r, gy);
        ctx.quadraticCurveTo(gx, gy, gx, gy - r);
        ctx.fill();
      }
    }
  };

  const drawDoor = (ctx) => {
    const { x, y } = level.plan.door;
    const o = door.open.v;
    ctx.save();
    ctx.translate(x - 8, y - DOOR_H / 2);
    ctx.rotate(o * 1.75);
    art.leaf.draw(ctx);
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      const f = door.locks[i];
      if (f >= 1) continue;
      const drop = f * f;
      ctx.save();
      ctx.globalAlpha = 1 - smoothstep(f * 2 - 1);
      ctx.translate(
        x - 13 - Math.sin(f * 3) * 16,
        y - DOOR_H / 2 + 15 + i * 23 + drop * 26,
      );
      ctx.rotate(-f * 1.6);
      ctx.scale(1.15, 1.15);
      art.locks[i].draw(ctx);
      ctx.restore();
    }
  };

  /** What is on the other side of the door. */
  const drawWayOut = (ctx) => {
    const { x, y } = level.plan.door;
    const o = clamp(door.open.v);
    const far = level.w + 60 - x;
    ctx.save();
    // A line of light at the threshold while it is shut
    ctx.fillStyle = `rgba(246,216,150,${0.3 + 0.7 * o})`;
    ctx.fillRect(x - 5, y - DOOR_H / 2 + 1, lerp(3, far, o), DOOR_H - 2);
    if (o > 0.02) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = o * 0.75;
      const g = ctx.createRadialGradient(x, y, 10, x, y, 120);
      g.addColorStop(0, "rgba(255,214,140,.7)");
      g.addColorStop(0.4, "rgba(220,150,80,.22)");
      g.addColorStop(1, "rgba(220,150,80,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 120, y - 120, 240, 240);
    }
    ctx.restore();
  };

  const drawWall = (ctx) => {
    const { words } = host;
    art.wall.draw(ctx);
    if (host.xray) {
      drawTree(
        ctx,
        game,
        host.w,
        host.narrow ? host.w : hook(0).x - 22,
        band,
        words,
      );
      if (!host.narrow) {
        const why = words[`why_${creature.why}`];
        if (why) label(ctx, why, 20, band / 2, { size: 15, color: "#f0c9a0" });
      }
    }
    if (!host.xray || !host.narrow) {
      for (const key of keys) {
        const h = hook(key.i);
        ctx.fillStyle = "#0d0a0c";
        ctx.beginPath();
        ctx.arc(h.x, h.y, 4, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#a59877";
        ctx.beginPath();
        ctx.arc(h.x - 0.6, h.y - 0.8, 2, 0, TAU);
        ctx.fill();
        if (key.taken && key.fly === 1) continue;
        ctx.save();
        ctx.translate(h.x, h.y + 9);
        ctx.rotate(Math.PI / 2);
        const z = host.narrow ? 0.62 : 0.74;
        ctx.scale(z, z);
        art.slots[key.i].draw(ctx);
        ctx.restore();
      }
    }
    if (!host.xray) {
      const left = host.narrow ? 12 : 22;
      hint.draw(ctx, left, band * 0.47, hook(0).x - left - 14);
    }
    // Keys on their way to the hooks, over everything
    for (const key of keys) {
      if (!key.taken) continue;
      const h = hook(key.i);
      const t = smoothstep(key.fly);
      const sx = ox + key.x * k;
      const sy = band + key.y * k;
      const x = lerp(sx, h.x, t);
      const y = lerp(sy, h.y + 9, t) - Math.sin(t * Math.PI) * 40;
      if (key.fly === 1 && host.xray && host.narrow) continue;
      const settle =
        key.fly === 1 && !host.reduced
          ? noise(host.time * 0.7 + key.i) * 0.06
          : 0;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(
        lerp(-0.35, Math.PI / 2, t) + Math.sin(t * 9) * (1 - t) + settle,
      );
      const z = lerp(k * 1.25, host.narrow ? 0.62 : 0.74, t);
      ctx.scale(z, z);
      art.keys[key.i].draw(ctx);
      ctx.restore();
    }
  };

  const drawSteer = (ctx) => {
    const o = steer.out;
    const loud = o.force > 0.62;
    const color = loud ? "#e0443c" : "#e8dcbd";
    if (o.by === "mouse") {
      const sx = ox + player.x * k;
      const sy = band + player.y * k;
      ctx.globalAlpha = 0.75;
      thread(
        ctx,
        sx,
        sy,
        o.px,
        o.py,
        (1 - o.force) * 18,
        loud ? 2.4 : 1.6,
        color,
      );
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(o.px, o.py, 4, 0, TAU);
      ctx.fill();
    } else if (o.by === "touch") {
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#e8dcbd";
      wobblyRing(ctx, o.ox, o.oy, 7 + (steer.stick - 7) * 0.62, 1);
      ctx.stroke();
      ctx.strokeStyle = "#e0443c";
      wobblyRing(ctx, o.ox, o.oy, steer.stick, 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(o.px, o.py, 13, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  /** It got you: the picture closes like a torn hole in black paper. */
  const drawCaught = (ctx) => {
    if (caught < 0) return;
    const t =
      caught < 0.6 ? 1 - easeOut(caught / 0.42) : easeOut((caught - 0.7) / 0.5);
    if (host.reduced) {
      ctx.globalAlpha = clamp(1 - t);
      ctx.fillStyle = "#0a0608";
      ctx.fillRect(0, 0, host.w, host.h);
      ctx.globalAlpha = 1;
      return;
    }
    const x = ox + player.x * k;
    const y = band + player.y * k;
    const R = Math.hypot(host.w, host.h) * clamp(t);
    ctx.fillStyle = "#0a0608";
    ctx.beginPath();
    ctx.rect(-20, -20, host.w + 40, host.h + 40);
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const a = (-i / n) * TAU;
      const r = R * (i % 2 ? 1 : 0.74 + 0.1 * Math.sin(i * 3.7));
      if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.fill("evenodd");
  };

  const draw = (ctx) => {
    const { time, reduced } = host;
    ctx.fillStyle = "#120c0f";
    ctx.fillRect(-20, -20, host.w + 40, host.h + 40);
    ctx.save();
    ctx.translate(ox, band);
    ctx.scale(k, k);
    art.base.draw(ctx);
    drawDoor(ctx);
    piles.forEach((p, i) => {
      drawPile(ctx, p, i);
    });
    drawKeys(ctx, false);
    drawPlayer(ctx);
    for (const p of dust) {
      if (p.life <= 0) continue;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.6 * p.life + 0.6, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    light.render(player, time, reduced, clamp(door.open.v), gloom);
    ctx.globalCompositeOperation = "multiply";
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(light.canvas, 0, 0, level.w, level.h);
    ctx.globalCompositeOperation = "source-over";

    level.plan.lamps.forEach((l, i) => {
      drawFlame(ctx, l.x, l.y, time, i * 2.1, reduced);
    });
    drawWayOut(ctx);
    if (leaving >= 0) drawPlayer(ctx);
    drawClue(ctx);
    drawKeys(ctx, true);
    drawCreature(ctx);
    drawEyes(ctx);
    drawNoises(ctx, false);
    ctx.restore();

    const sting = clamp((eyes.time - 3.4) / 1.6) * (reduced ? 0 : 1);
    drawLids(
      ctx,
      host.w,
      host.h,
      band,
      smoothstep(eyes.shut) *
        (1 - 0.06 * sting * (0.5 + 0.5 * Math.sin(time * 31))),
      art.lid,
      0,
    );
    ctx.save();
    ctx.translate(ox, band);
    ctx.scale(k, k);
    if (eyes.shut > 0.6) {
      drawThroughLids(ctx, level.plan.lamps, (eyes.shut - 0.6) / 0.4);
      drawNoises(ctx, true);
    }
    if (host.xray) drawInside(ctx, game, k, host.words);
    ctx.restore();

    marker.draw(ctx, ox + player.x * k, band + player.y * k, 27 * k);
    drawWall(ctx);
    drawSteer(ctx);
    drawCaught(ctx);
  };

  return {
    update,
    draw,
    resize() {
      if (host.narrow !== isNarrow) {
        // The phone has its own floor plan, so the round starts over.
        isNarrow = host.narrow;
        begin();
      } else layout();
    },
  };
};
