import { clamp, lerp, Spring, smoothstep, TAU } from "../../scene/math";
import { INK } from "../../scene/night/ink";
import { NIGHT } from "../../scene/night/room";
import { makeSprite } from "../../scene/sprite";
import { createDust, DUST, SHARD, SMOKE, SPARK } from "../dust";
import { DISPLAY, label } from "../lettering";
import {
  drawStillCar,
  HINGE,
  HOOKS,
  LID,
  makeCarSprites,
  paintLink,
} from "./garage-war/car";
import { drawInside } from "./garage-war/inside";
import { makePartSprites, PARTS, paintMagnet } from "./garage-war/parts";
import {
  CARD_SCALE,
  layout,
  onCard,
  paintBenchSprite,
  paintCard,
  paintClockFace,
  paintGarage,
  paintShade,
} from "./garage-war/room";
import {
  angleError,
  checkRecipe,
  createPath,
  createSockets,
  createSupply,
  findSocket,
  fly,
  GRAVITY,
  IMPULSE,
  judge,
  LIMIT,
  predict,
  RADIUS,
  speedTo,
} from "./garage-war/rules";

/*
  Garage War, one mechanic of it: pull a scrap part back on its elastic, let go,
  and land it on the right magnet of a half-built car, the right way round.

  A part goes through these states:
    drop   falls onto its place on the bench
    bench  waits; a tap turns it a quarter
    held   pulled back, elastic stretched
    fly    in the air; can still be turned
    fixed  on the car, held by springs that wobble and settle
    loose  slapped away: tumbles, bounces off the floor
    reel   its thread pulls it back to the bench
    gone   scrap that broke

  The rules are in garage-war/rules.js, the drawings in the files next to it.
*/

const C = NIGHT;
const QUARTER = Math.PI / 2;
const TAP = 11; // px: a shorter pull than this is a tap
const FREEZE = { fit: 4, slap: 3 }; // steps the world stops for on impact

export default (host) => {
  const res = Math.min(2, window.devicePixelRatio || 1);
  const random = host.random;
  const sockets = createSockets();
  const supply = createSupply(random);
  const dust = createDust(random);
  const path = createPath();
  let L;
  let art;

  /* ------------------------------------------------------------ the car */

  // It hangs from two chains: a damped pendulum with a bounce in it.
  const car = {
    phase: "hang", // hang -> fall -> cough -> go, or hang -> fall -> scrap
    t: 0,
    x: new Spring(0, 34, 2.1),
    y: new Spring(0, 170, 7),
    rot: new Spring(0, 30, 2.3),
    lid: new Spring(LID.open, 130, 6),
    drive: 0,
    speed: 0,
    fall: 0,
    fallV: 0,
    chain: 0, // 0 hooked, 1 pulled up out of sight
    wind: 0,
    spin: 0,
    shake: 0,
  };
  const pose = { x: 0, y: 0, a: 0, ca: 1, sa: 0 };
  const readPose = () => {
    const buzz = car.shake * Math.sin(host.time * 71) * 1.6;
    pose.x = L.car.x + (car.x.v + car.drive) * L.k;
    pose.y = L.car.y + (car.y.v + car.fall + buzz) * L.k;
    pose.a = car.rot.v + car.shake * Math.sin(host.time * 53) * 0.006;
    pose.ca = Math.cos(pose.a);
    pose.sa = Math.sin(pose.a);
  };
  const spot = { x: 0, y: 0 };
  /** Car units to canvas pixels. Returns a shared object: read it at once. */
  const place = (ux, uy) => {
    spot.x = pose.x + (ux * pose.ca - uy * pose.sa) * L.k;
    spot.y = pose.y + (ux * pose.sa + uy * pose.ca) * L.k;
    return spot;
  };
  const placeSocket = (s) => place(s.at[0], s.at[1]);

  const jolt = (ux, strength) => {
    car.x.kick(strength * 60);
    car.y.kick(Math.abs(strength) * 70);
    car.rot.kick((ux / 250) * strength * 0.55);
    for (const s of sockets) {
      if (!s.part) continue;
      s.part.jx.kick((random() - 0.5) * strength * 130);
      s.part.jy.kick((random() - 0.5) * strength * 130);
      s.part.jr.kick((random() - 0.5) * strength * 5);
      s.part.awake = 1;
    }
  };

  /* ---------------------------------------------------------- the parts */

  const bodies = [];
  const slots = [0, 1, 2].map((i) => ({
    i,
    body: null,
    wait: 0.15 + i * 0.22,
    twang: new Spring(0, 900, 9),
  }));
  let flying = null;
  let hold = null;
  let throws = 0;
  let turns = 0;

  const restY = (b) =>
    L.bench.y -
    (Math.abs(Math.cos(b.a)) * b.def.hh + Math.abs(Math.sin(b.a)) * b.def.hw) *
      L.k;

  const spawn = (slot) => {
    const active = bodies.filter((b) => b.state !== "fixed");
    const next = supply.next(sockets, active);
    if (!next) {
      slot.wait = 0.6;
      return;
    }
    const b = {
      id: next.id,
      def: PARTS[next.id],
      state: "drop",
      slot,
      x: L.slots[slot.i],
      y: -70 * L.k,
      vx: 0,
      vy: 0,
      a: next.quarter * QUARTER,
      aT: next.quarter * QUARTER,
      av: 0,
      t: 0,
      hits: 0,
      squash: new Spring(0, 420, 15),
      jx: new Spring(0, 210, 8),
      jy: new Spring(0, 210, 8),
      jr: new Spring(0, 160, 7),
      awake: 0,
      target: null,
      lastD: 1e9,
      fromX: 0,
      fromY: 0,
    };
    slot.body = b;
    bodies.push(b);
  };

  const removeBody = (b) => {
    if (b.slot?.body === b) {
      b.slot.body = null;
      b.slot.wait = 0.3;
    }
    const i = bodies.indexOf(b);
    if (i >= 0) bodies.splice(i, 1);
  };

  const canFit = (b) => sockets.some((s) => !s.part && s.type === b.def.type);

  const turn = (b, way = 1) => {
    b.aT += QUARTER * way;
    b.squash.kick(2.4);
    turns += 1;
  };

  /** Pull vector (px, pointing away from the throw) to launch velocity. */
  const launch = { vx: 0, vy: 0, j: 0 };
  const readLaunch = (b, px, py) => {
    const len = Math.hypot(px, py) || 1;
    launch.j = clamp(len / L.pull) * IMPULSE;
    const v = (launch.j / b.def.mass) * L.k;
    launch.vx = (-px / len) * v;
    launch.vy = (-py / len) * v;
    return launch;
  };
  const gravity = () => GRAVITY * L.k;

  const throwPart = (b, px, py) => {
    readLaunch(b, px, py);
    b.vx = launch.vx;
    b.vy = launch.vy;
    b.state = "fly";
    b.t = 0;
    b.hits = 0;
    b.lastD = 1e9;
    b.av += clamp(-launch.vx * 0.006, -5, 5);
    b.squash.kick(-3);
    b.slot.twang.kick(-Math.hypot(px, py) * 22);
    predict(path, b.x, b.y, b.vx, b.vy, gravity(), L.floor, 1 / 60);
    b.target = findSocket(path, b.def, sockets, placeSocket, RADIUS * L.k);
    flying = b;
    throws += 1;
    if (!clock.on) clock.on = true;
  };

  /* ------------------------------------------------------- what happens */

  const clock = { on: false, left: LIMIT, ring: 0 };
  const marks = sockets.map(() => ({
    shake: new Spring(0, 520, 11),
    show: 0,
    why: null, // "type" | "angle"
    error: 0,
    tick: new Spring(0, 260, 13),
    halo: 1,
  }));
  const lampSwing = new Spring(0, 22, 0.9);
  let freeze = 0;
  let outcome = null; // "built" | "late"
  let missing = 0;
  let lastVerdict = null;

  const fit = (b, s, verdict) => {
    const i = sockets.indexOf(s);
    const p = placeSocket(s);
    // Where it arrived, in the car's frame: the joint springs pull it home.
    const dx = (b.x - p.x) / L.k;
    const dy = (b.y - p.y) / L.k;
    b.jx.v = dx * pose.ca + dy * pose.sa;
    b.jy.v = -dx * pose.sa + dy * pose.ca;
    b.jx.vel = clamp(b.vx / L.k, -500, 500) * 0.5;
    b.jy.vel = clamp(b.vy / L.k, -500, 500) * 0.5;
    b.jx.t = 0;
    b.jy.t = 0;
    // Nothing on this car ends up quite straight.
    let off = b.a - pose.a;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    if (b.def.round) off = b.a % TAU;
    b.jr.v = off;
    b.jr.t = b.def.round
      ? off
      : (random() < 0.5 ? -1 : 1) * (0.05 + random() * 0.06);
    b.state = "fixed";
    b.awake = 1;
    s.part = b;
    if (b.slot.body === b) {
      b.slot.body = null;
      b.slot.wait = 0.25;
    }
    flying = flying === b ? null : flying;
    jolt(s.at[0], b.def.mass * 1.2);
    b.jx.vel *= 0.6;
    if (s.id === "engine") {
      car.lid.t = LID.rest;
      car.lid.kick(6);
    }
    marks[i].tick.v = 0;
    marks[i].tick.t = 1;
    marks[i].tick.kick(10);
    marks[i].halo = 0;
    lastVerdict = { ...verdict, socket: s, t: 0, ok: true };
    freeze = FREEZE.fit;
    host.shake(3.5);
    lampSwing.kick(0.5);
    dust.burst(SPARK, 14, p.x, p.y, 330 * L.k, 2.4, 0.45, "#ffd98a");
    dust.burst(DUST, 6, p.x, p.y, 90 * L.k, 9 * L.k, 0.6, C.boneDim);
    if (sockets.every((q) => q.part)) release("built");
  };

  const slap = (b, s, verdict) => {
    const i = sockets.indexOf(s);
    const p = placeSocket(s);
    const m = marks[i];
    m.shake.kick(26);
    m.show = 1.3;
    m.why = verdict.typeOk ? "angle" : "type";
    m.error = verdict.error;
    lastVerdict = { ...verdict, socket: s, t: 0, ok: false };
    // Away from the magnet, and always a little up: it reads better.
    let nx = b.x - p.x - 14 * L.k;
    let ny = b.y - p.y - 26 * L.k;
    const n = Math.hypot(nx, ny) || 1;
    nx /= n;
    ny /= n;
    b.vx = (nx * 330 - 120) * L.k;
    b.vy = (Math.min(ny, -0.45) * 460 - 60) * L.k;
    b.av = (random() < 0.5 ? -1 : 1) * (9 + random() * 7);
    b.state = "loose";
    b.t = 0;
    b.squash.kick(9);
    flying = flying === b ? null : flying;
    jolt(s.at[0], 0.5);
    freeze = FREEZE.slap;
    host.shake(2);
    dust.burst(SPARK, 7, b.x, b.y, 260 * L.k, 2, 0.35, "#f0b0a0");
  };

  const crumble = (b) => {
    dust.burst(SHARD, 7, b.x, b.y, 230 * L.k, 8 * L.k, 0.9, b.def.dust);
    dust.burst(DUST, 9, b.x, b.y, 110 * L.k, 14 * L.k, 0.7, C.boneDim);
    b.state = "gone";
  };

  const release = (why) => {
    outcome = why;
    missing = sockets.filter((s) => !s.part).length;
    car.phase = "wait";
    car.t = 0;
    hold = null;
  };

  const finish = () => {
    const w = host.words;
    if (outcome === "built") {
      const same = checkRecipe(sockets).filter((r) => r.exact).length;
      const s = Math.ceil(clock.left);
      const line = same === sockets.length ? w.wonExact : w.wonAlmost;
      host.finish({
        won: true,
        line: line
          .replace("{s}", s)
          .replace("{n}", same)
          .replace("{m}", sockets.length),
      });
    } else {
      host.finish({
        won: false,
        line: missing === 1 ? w.lostOne : w.lost.replace("{n}", missing),
      });
    }
  };

  /* --------------------------------------------------------------- steps */

  const stepCarHanging = () => {
    // Every part has weight: the car tips towards the heavier side.
    let torque = 0;
    for (const s of sockets) if (s.part) torque += s.part.def.mass * s.at[0];
    car.rot.t = clamp(torque / 5200, -0.07, 0.07);
  };

  const wheelR = (id) => {
    const s = sockets.find((q) => q.id === id);
    return s.part ? s.part.def.hh : 11;
  };
  /** How far down the car goes until its wheels, whatever they are, touch. */
  const landing = { y: 0, rot: 0 };
  const readLanding = () => {
    const r = 64 + wheelR("rear");
    const f = 66 + wheelR("front");
    landing.rot = Math.atan((r - f) / 260);
    landing.y = (L.ground - L.car.y) / L.k - (r - 128 * Math.sin(landing.rot));
    return landing;
  };

  const land = () => {
    host.shake(9);
    car.y.kick(260);
    car.rot.t = landing.rot;
    car.rot.k = 120;
    car.rot.c = 9;
    car.x.t = 0;
    car.x.k = 120;
    car.x.c = 12;
    lampSwing.kick(1.6);
    for (const u of [-128, 0, 132]) {
      const p = place(u, 100);
      dust.burst(DUST, 7, p.x, L.ground, 190 * L.k, 15 * L.k, 0.8, C.boneDim);
    }
    for (const s of sockets) {
      if (!s.part) continue;
      s.part.jx.kick((random() - 0.5) * 260);
      s.part.jy.kick(180 + random() * 160);
      s.part.jr.kick((random() - 0.5) * 9);
    }
  };

  const puff = (n, size = 11) => {
    const pipe = sockets.find((s) => s.id === "pipe").part;
    const p = pipe ? place(-88, -122) : place(120, -60);
    for (let i = 0; i < n; i++)
      dust.add(
        SMOKE,
        p.x,
        p.y,
        (random() - 0.6) * 50 * L.k,
        -(50 + random() * 60) * L.k,
        size * L.k,
        1.1 + random() * 0.7,
        "#b9b2a4",
      );
  };

  const stepEnding = (dt) => {
    car.t += dt;
    if (car.phase === "wait") {
      // One beat to look at it before the chains let go
      if (car.t > 0.55) {
        car.phase = "fall";
        readLanding();
      }
      return;
    }
    car.chain = Math.min(1, car.chain + dt * 1.6);
    if (car.phase === "fall") {
      car.fallV += GRAVITY * 1.5 * dt;
      car.fall += car.fallV * dt;
      if (car.fall >= landing.y) {
        car.fall = landing.y;
        car.phase = outcome === "built" ? "cough" : "scrap";
        car.t = 0;
        land();
      }
      return;
    }
    if (car.phase === "cough") {
      // The key winds itself up, the engine clears its throat twice
      car.wind += dt * 9 * smoothstep(car.t / 0.5);
      car.shake = 0.35 + 0.65 * smoothstep((car.t - 0.35) / 0.8);
      if (car.t > 0.4 && car.t - dt <= 0.4) puff(3);
      if (car.t > 0.8 && car.t - dt <= 0.8) puff(5, 15);
      if (car.t > 1.25) {
        car.phase = "go";
        car.t = 0;
        car.rot.kick(-1.1); // squats on its back wheel
        for (const s of sockets) s.part?.jx.kick(-240);
        dust.burst(
          DUST,
          12,
          place(-140, 100).x,
          L.ground,
          230 * L.k,
          17 * L.k,
          0.9,
          C.boneDim,
        );
      }
      return;
    }
    if (car.phase === "go") {
      car.wind -= dt * 16;
      car.speed += (560 - car.speed) * (1 - Math.exp(-1.35 * dt));
      car.drive += car.speed * dt;
      car.spin += (car.speed * dt) / 44;
      // Wheels that are not round lift the car once a turn.
      car.y.t = Math.sin(car.spin) * 3.4;
      car.rot.t = landing.rot + Math.sin(car.spin * 1.3 + 1) * 0.022;
      if (random() < dt * 14) puff(1, 13);
      if (car.t > 0.62 && car.t - dt <= 0.62) {
        const p = place(20, 50);
        dust.add(
          SHARD,
          p.x,
          p.y,
          -60 * L.k,
          -160 * L.k,
          4 * L.k,
          1.6,
          "#a49b87",
        );
      }
      if (car.t > 2.1) finish();
      return;
    }
    // Out of time: it falls apart where it stands.
    for (const [i, s] of sockets.entries()) {
      if (s.part && car.t > 0.25 + i * 0.13) {
        const b = s.part;
        s.part = null;
        b.state = "loose";
        b.t = -9;
        b.vx = (random() - 0.35) * 420 * L.k;
        b.vy = -(260 + random() * 220) * L.k;
        b.av = (random() - 0.5) * 18;
        car.y.kick(-120);
      }
    }
    if (car.t > 2) finish();
  };

  const stepBody = (b, dt) => {
    b.t += dt;
    b.squash.step(dt);
    const settle = b.state !== "loose" && b.state !== "fixed";
    if (settle) {
      // A turn is a spring towards the next quarter, with a little overshoot.
      const k = b.state === "fly" ? 210 : 300;
      const c = b.state === "fly" ? 15 : 20;
      b.av += ((b.aT - b.a) * k - b.av * c) * dt;
      b.a += b.av * dt;
    }
    if (b.state === "drop") {
      b.vy += GRAVITY * 1.7 * L.k * dt;
      b.y += b.vy * dt;
      const rest = restY(b);
      if (b.y >= rest) {
        b.y = rest;
        if (b.vy > 210 * L.k) {
          b.squash.kick(clamp(b.vy / (90 * L.k), 0, 9));
          b.vy *= -0.28;
        } else {
          b.vy = 0;
          b.state = "bench";
        }
      }
      return;
    }
    if (b.state === "bench") {
      b.x += (L.slots[b.slot.i] - b.x) * (1 - Math.exp(-16 * dt));
      b.y += (restY(b) - b.y) * (1 - Math.exp(-22 * dt));
      return;
    }
    if (b.state === "held") {
      // Heavy parts follow the hand more slowly and sag under it.
      const h = hold;
      const rate = 26 / b.def.mass;
      const tx = L.slots[b.slot.i] + h.px;
      const ty = restY(b) + h.py;
      b.x += (tx - b.x) * (1 - Math.exp(-rate * dt));
      b.y += (ty - b.y) * (1 - Math.exp(-rate * dt));
      return;
    }
    if (b.state === "fly") {
      const s = b.target?.socket;
      if (s && !s.part) {
        const p = placeSocket(s);
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const d = Math.hypot(dx, dy);
        const R = RADIUS * L.k;
        if (b.target.match) {
          // The turn in progress counts: being slightly late is forgiven.
          const ok = angleError(b.def, b.aT, pose.a) < QUARTER * 0.5;
          if (ok && d < R * 1.7) {
            const pull = (1 - d / (R * 1.7)) * 5200 * L.k * dt;
            b.vx += (dx / (d || 1)) * pull;
            b.vy += (dy / (d || 1)) * pull;
          }
          if (d < R && (d > b.lastD || d < R * 0.45)) {
            const verdict = judge(s, b.def, b.aT, pose.a);
            if (verdict.angleOk) fit(b, s, verdict);
            else slap(b, s, verdict);
            return;
          }
        } else if (d < R * 0.62 && (d > b.lastD || d < R * 0.4)) {
          slap(b, s, judge(s, b.def, b.aT, pose.a));
          return;
        }
        b.lastD = d;
      }
      fly(b, gravity(), dt);
      if (bounce(b)) {
        b.state = "loose";
        b.t = 0;
        flying = flying === b ? null : flying;
      }
      return;
    }
    if (b.state === "loose") {
      fly(b, gravity(), dt);
      b.a += b.av * dt;
      bounce(b);
      if (outcome) return;
      if ((b.t > 0.7 && b.hits > 0) || b.t > 1.8) {
        if (canFit(b)) {
          b.state = "reel";
          b.t = 0;
          b.fromX = b.x;
          b.fromY = b.y;
          // Unwind the tumble to the nearest quarter it was left at
          b.a = Math.atan2(Math.sin(b.a - b.aT), Math.cos(b.a - b.aT)) + b.aT;
          b.av = 0;
        } else {
          crumble(b);
        }
      }
      return;
    }
    if (b.state === "reel") {
      const t = smoothstep(b.t / 0.5);
      const tx = L.slots[b.slot.i];
      const ty = restY(b);
      b.x = lerp(b.fromX, tx, t);
      b.y = lerp(b.fromY, ty, t) - Math.sin(t * Math.PI) * 60 * L.k;
      if (b.t >= 0.5) {
        b.state = "bench";
        b.squash.kick(6);
        b.slot.twang.kick(300);
      }
      return;
    }
    if (b.state === "fixed" && b.awake > 0) {
      b.jx.step(dt);
      b.jy.step(dt);
      b.jr.step(dt);
    }
  };

  /** Floor and walls. True when it touched something. */
  const bounce = (b) => {
    const r = Math.min(b.def.hw, b.def.hh) * L.k;
    let hit = false;
    if (b.y + r > L.floor && b.vy > 0) {
      b.y = L.floor - r;
      if (b.vy > 60 * L.k) {
        dust.burst(DUST, 4, b.x, L.floor, 90 * L.k, 9 * L.k, 0.5, C.boneDim);
        b.squash.kick(clamp(b.vy / (110 * L.k), 0, 8));
      }
      b.vy *= -0.46;
      b.vx *= 0.72;
      b.av = b.av * 0.4 + (b.vx / r) * 0.6; // it starts to roll
      b.hits += 1;
      hit = true;
    }
    if (b.x + r > L.wall && b.vx > 0) {
      b.x = L.wall - r;
      b.vx *= -0.5;
      b.av *= -0.7;
      hit = true;
    }
    if (b.x - r < 0 && b.vx < 0) {
      b.x = r;
      b.vx *= -0.5;
      hit = true;
    }
    return hit;
  };

  /* --------------------------------------------------------------- input */

  // Keyboard aim: which slot, how high, how hard.
  const keys = { on: false, slot: 0, angle: 0.75, power: 0, charging: false };

  const ready = (slot) =>
    slot.body && (slot.body.state === "bench" || slot.body.state === "drop");

  const readPointer = () => {
    const { pointer: p } = host.input;
    if (p.pressed) {
      keys.on = false;
      keys.charging = false;
      let best = null;
      let bd = 1e9;
      for (const s of slots) {
        if (!ready(s)) continue;
        const d = Math.hypot(p.x - s.body.x, (p.y - s.body.y) * 0.8);
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      if (best && bd < L.grab * 1.5) {
        const b = best.body;
        b.state = "held";
        b.squash.kick(-3);
        hold = { b, sx: p.x, sy: p.y, px: 0, py: 0, turned: false };
      } else if (flying) {
        turn(flying);
      }
    }
    if (!hold || keys.charging) return;
    let dx = p.x - hold.sx;
    let dy = p.y - hold.sy;
    const len = Math.hypot(dx, dy);
    if (len > L.pull) {
      dx *= L.pull / len;
      dy *= L.pull / len;
    }
    hold.px = dx;
    hold.py = dy;
    if (p.released || !p.down) {
      const b = hold.b;
      hold = null;
      if (len < TAP) {
        b.state = "bench";
        turn(b);
      } else {
        throwPart(b, dx, dy);
      }
    }
  };

  const readKeys = (dt) => {
    const { input } = host;
    if (input.pressed("KeyR", "KeyE", "ShiftLeft")) {
      const b = hold?.b ?? flying ?? slots[keys.slot].body;
      if (b) turn(b);
    }
    if (hold && !keys.charging) return;
    const side =
      (input.pressed("ArrowRight", "KeyD") ? 1 : 0) -
      (input.pressed("ArrowLeft", "KeyA") ? 1 : 0);
    const { y } = input.axis();
    if (side || y || input.pressed("Space", "Enter")) keys.on = true;
    if (!keys.on) return;
    if (side && !keys.charging) keys.slot = (keys.slot + side + 3) % 3;
    keys.angle = clamp(keys.angle - y * dt * 0.9, -0.35, 1.9);
    const slot = slots[keys.slot];
    if (input.pressed("Space", "Enter") && ready(slot)) {
      slot.body.state = "held";
      keys.charging = true;
      keys.power = 0.3;
      keys.way = 1;
      hold = { b: slot.body, sx: 0, sy: 0, px: 0, py: 0 };
    }
    if (!keys.charging) return;
    keys.power += keys.way * dt * 0.55;
    if (keys.power > 1) keys.way = -1;
    if (keys.power < 0.3) keys.way = 1;
    keys.power = clamp(keys.power, 0.3, 1);
    hold.px = -Math.cos(keys.angle) * keys.power * L.pull;
    hold.py = Math.sin(keys.angle) * keys.power * L.pull;
    if (!input.held("Space", "Enter")) {
      const { b, px, py } = hold;
      hold = null;
      keys.charging = false;
      throwPart(b, px, py);
    }
  };

  /* --------------------------------------------------------------- update */

  const update = (dt) => {
    if (freeze > 0) {
      freeze -= 1;
      return;
    }
    readPose();
    if (!outcome) {
      readPointer();
      readKeys(dt);
      stepCarHanging();
      if (clock.on) {
        clock.left -= dt;
        if (clock.left < 10) clock.ring = Math.min(1, clock.ring + dt * 2);
        if (clock.left <= 0) {
          clock.left = 0;
          if (hold) hold.b.state = "bench";
          release("late");
        }
      }
    } else {
      stepEnding(dt);
    }
    car.x.step(dt);
    car.y.step(dt);
    car.rot.step(dt);
    car.lid.step(dt);
    if (car.lid.v > LID.rest && car.lid.t === LID.rest) {
      // It drops on the engine and will never close again.
      car.lid.v = LID.rest;
      car.lid.vel *= -0.45;
    }
    readPose();
    for (const s of slots) {
      s.twang.step(dt);
      if (!s.body && !outcome) {
        s.wait -= dt;
        if (s.wait <= 0) spawn(s);
      }
    }
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      stepBody(b, dt);
      if (b.state === "gone") removeBody(b);
    }
    for (const m of marks) {
      m.shake.step(dt);
      m.tick.step(dt);
      m.show = Math.max(0, m.show - dt);
      if (m.halo < 1) m.halo = Math.min(1, m.halo + dt * 2.2);
    }
    if (lastVerdict) lastVerdict.t += dt;
    lampSwing.step(dt);
    dust.step(dt, gravity(), L.floor);
    // An engine that is in and has a pipe breathes now and then.
    if (
      !outcome &&
      sockets.find((s) => s.id === "engine").part &&
      random() < dt * 1.4
    )
      puff(1, 8);
    if (hold) {
      readLaunch(hold.b, hold.px, hold.py);
      predict(
        path,
        hold.b.x,
        hold.b.y,
        launch.vx,
        launch.vy,
        gravity(),
        L.floor,
        dt,
      );
      hold.meets = findSocket(
        path,
        hold.b.def,
        sockets,
        placeSocket,
        RADIUS * L.k,
      );
    }
  };

  /* ------------------------------------------------------------- drawing */

  const build = () => {
    const old = L;
    L = layout(host.w, host.h, host.narrow);
    L.floor = L.ground + (L.sill - L.ground) * (host.narrow ? 0.55 : 0.45);
    L.wall = L.right - (host.narrow ? 13 : 24);
    const { w, h } = host;
    const anchors = HOOKS.map(([x]) => L.car.x + x * L.k);
    const parts = makePartSprites(L.k, res);
    const ck = L.card.w * CARD_SCALE;
    const cs = host.narrow ? 0.45 : 1;
    art = {
      anchors,
      parts,
      car: makeCarSprites(L.k, res),
      room: makeSprite(w, h, 0, 0, res, (c) => paintGarage(c, L, anchors)),
      bench: makeSprite(w, h, 0, 0, res, (c) => paintBenchSprite(c, L)),
      card: makeSprite(L.card.w + 24, L.card.h + 24, 10, 8, res, (c) => {
        const p = makePartSprites(ck, 2);
        const v = makeCarSprites(ck, 2);
        paintCard(c, L.card.w, L.card.h, () => {
          c.save();
          c.translate(...onCard(L.card, [0, 0]));
          drawStillCar(c, v, p, ck, () => true);
          c.restore();
        });
      }),
      clock: makeSprite(
        L.clock.r * 3,
        L.clock.r * 3,
        L.clock.r * 1.5,
        L.clock.r * 1.5,
        res,
        (c) => paintClockFace(c, L.clock.r),
      ),
      shade: makeSprite(90 * cs, 110 * cs, 45 * cs, 4 * cs, res, (c) => {
        c.scale(cs, cs);
        paintShade(c);
      }),
      magnet: makeSprite(34, 34, 17, 17, 2, paintMagnet),
      links: [true, false].map((flat) =>
        makeSprite(16, 22, 8, 11, 2, (c) => paintLink(c, flat)),
      ),
    };
    L.shade = { x: host.narrow ? w * 0.6 : w * 0.6, y: L.beam - 2 };
    if (old) {
      const fx = L.W / old.W;
      const fy = L.H / old.H;
      for (const b of bodies) {
        b.x *= fx;
        b.y *= fy;
        b.fromX *= fx;
        b.fromY *= fy;
      }
    }
    readPose();
  };

  const drawBody = (ctx, b) => {
    const q = b.squash.v * 0.028;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(1 + q, 1 - q);
    ctx.rotate(b.a);
    art.parts[b.id].body.draw(ctx);
    ctx.restore();
  };

  const drawFixed = (ctx, s) => {
    const b = s.part;
    ctx.save();
    ctx.translate((s.at[0] + b.jx.v) * L.k, (s.at[1] + b.jy.v) * L.k);
    ctx.rotate(b.jr.v + (s.type === "wheel" ? car.spin * (44 / b.def.hh) : 0));
    if (s.id === "key") ctx.scale(1, Math.cos(car.wind) * 0.86 + 0.14);
    art.parts[b.id].body.draw(ctx);
    ctx.restore();
  };

  const drawGhost = (ctx, s, i) => {
    const m = marks[i];
    const want = hold?.b ?? flying;
    const lit = want && want.def.type === s.type;
    const breathe = host.reduced ? 0 : Math.sin(host.time * 2.4 + i) * 0.1;
    ctx.save();
    ctx.translate(s.at[0] * L.k, s.at[1] * L.k);
    ctx.globalAlpha = want ? (lit ? 1 : 0.25) : 0.78 + breathe;
    if (lit) {
      const g = 1.04 + (host.reduced ? 0 : Math.sin(host.time * 7) * 0.02);
      ctx.scale(g, g);
    }
    art.parts[s.want].ghost.draw(ctx);
    ctx.globalAlpha = want && !lit ? 0.4 : 1;
    ctx.rotate(m.shake.v * 0.9);
    const z = host.narrow ? 0.62 : 0.92;
    ctx.scale(z, z);
    art.magnet.draw(ctx);
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  const drawChains = (ctx) => {
    const gap = 9.4 * (host.narrow ? 0.62 : 1);
    const z = host.narrow ? 0.6 : 1;
    for (const [i, h] of HOOKS.entries()) {
      const p = place(h[0], h[1] - 8);
      const x0 = art.anchors[i];
      const y0 = L.beam + (host.narrow ? 12 : 22);
      let x1 = p.x;
      let y1 = p.y;
      if (car.chain > 0) {
        // Unhooked: the end whips up through the pulley.
        const t = car.chain;
        x1 = x0 + Math.sin(t * 9) * 26 * L.k * (1 - t);
        y1 = lerp(L.car.y + (h[1] - 8) * L.k, y0 - 12, t * t);
      }
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.floor(len / gap);
      const a = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
      for (let j = 0; j <= n; j++) {
        const t = 1 - (j * gap) / (len || 1);
        ctx.save();
        ctx.translate(lerp(x0, x1, t), lerp(y0, y1, t));
        ctx.rotate(a);
        ctx.scale(z, z);
        art.links[j % 2].draw(ctx);
        ctx.restore();
      }
    }
  };

  const drawCar = (ctx) => {
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.a);
    art.car.back.draw(ctx);
    for (const s of sockets) if (s.behind && s.part) drawFixed(ctx, s);
    art.car.front.draw(ctx);
    ctx.save();
    ctx.translate(HINGE[0] * L.k, HINGE[1] * L.k);
    ctx.rotate(car.lid.v);
    art.car.lid.draw(ctx);
    ctx.restore();
    for (const s of sockets) if (!s.behind && s.part) drawFixed(ctx, s);
    if (!outcome || car.phase === "wait")
      for (const [i, s] of sockets.entries()) if (!s.part) drawGhost(ctx, s, i);
    ctx.restore();
  };

  const drawCarShadow = (ctx) => {
    const high = clamp((L.ground - pose.y) / (L.ground - L.car.y));
    ctx.save();
    ctx.translate(pose.x, L.ground + 4 * L.k);
    ctx.scale(1, 0.09);
    ctx.fillStyle = `rgba(5,2,4,${0.5 - high * 0.22})`;
    ctx.beginPath();
    ctx.arc(0, 0, (270 - high * 30) * L.k, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  const drawBeam = (ctx) => {
    // The headlight, once the engine is awake
    const l = sockets.find((s) => s.id === "lamp").part;
    if (!l || (car.phase !== "cough" && car.phase !== "go")) return;
    const p = place(256, -10);
    const far = 420 * L.k;
    const g = ctx.createLinearGradient(p.x, 0, p.x + far, 0);
    g.addColorStop(0, "rgba(255,236,160,.5)");
    g.addColorStop(1, "rgba(255,236,160,0)");
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 20 * L.k);
    ctx.lineTo(p.x + far, p.y - 70 * L.k);
    ctx.lineTo(p.x + far, p.y + 130 * L.k);
    ctx.lineTo(p.x, p.y + 22 * L.k);
    ctx.fill();
    ctx.restore();
  };

  const drawElastic = (ctx, slot) => {
    const x = L.slots[slot.i];
    const y = L.bench.y - 3;
    const half = 34 * L.k;
    const b = hold && hold.b.slot === slot ? hold.b : null;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const band = (w, color) => {
      ctx.beginPath();
      ctx.moveTo(x - half, y);
      if (b) {
        // Round the back of the part, opposite to where it will go
        const len = Math.hypot(hold.px, hold.py) || 1;
        const r = Math.min(b.def.hw, b.def.hh) * L.k * 0.86;
        const ux = hold.px / len;
        const uy = hold.py / len;
        const bx = b.x + ux * r;
        const by = b.y + uy * r;
        ctx.lineTo(bx + uy * r * 0.5, by - ux * r * 0.5);
        ctx.quadraticCurveTo(
          bx + ux * 5,
          by + uy * 5,
          bx - uy * r * 0.5,
          by + ux * r * 0.5,
        );
      } else {
        ctx.quadraticCurveTo(x, y + 7 * L.k + slot.twang.v * 0.12, x + half, y);
      }
      if (b) ctx.lineTo(x + half, y);
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    const pull = b ? clamp(Math.hypot(hold.px, hold.py) / L.pull) : 0;
    const w = (host.narrow ? 2.6 : 4.2) * (1 - pull * 0.35);
    band(w + 2.4, INK);
    band(w, "#c2352f");
    for (const sx of [-1, 1]) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x + sx * half, y, host.narrow ? 3.4 : 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#a49b87";
      ctx.beginPath();
      ctx.arc(x + sx * half - 0.6, y - 0.8, host.narrow ? 1.8 : 3, 0, TAU);
      ctx.fill();
    }
  };

  const drawThread = (ctx, b) => {
    // Every useful part is on a thread: that is how it comes home.
    if (b.state !== "reel" && b.state !== "drop") return;
    const x = L.slots[b.slot.i];
    ctx.strokeStyle = "#c2352f";
    ctx.lineWidth = host.narrow ? 1.2 : 1.8;
    ctx.beginPath();
    if (b.state === "drop") {
      ctx.moveTo(x, 0);
      ctx.lineTo(b.x, b.y - 20 * L.k);
    } else {
      ctx.moveTo(x, L.bench.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  };

  /** Dots along the first part of the arc. The inside view shows all of it. */
  const drawArc = (ctx, from, count) => {
    const every = 4;
    for (let i = from; i < Math.min(path.n, count); i += every) {
      const t = i / count;
      const r = lerp(host.narrow ? 3 : 4.4, 1.4, t);
      const x = path.xy[i * 2];
      const y = path.xy[i * 2 + 1];
      ctx.globalAlpha = 1 - t ** 3;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x, y, r + 1.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.bone;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const turnArrow = (ctx, x, y, r, color) => {
    for (const [w, col] of [
      [6, INK],
      [2.8, color],
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.arc(x, y, r, -2.5, 0.5);
      const ex = x + Math.cos(0.5) * r;
      const ey = y + Math.sin(0.5) * r;
      ctx.moveTo(ex - 8, ey - 5);
      ctx.lineTo(ex - 1, ey + 2);
      ctx.lineTo(ex + 6, ey - 6);
      ctx.stroke();
    }
  };

  const drawMarks = (ctx) => {
    for (const [i, s] of sockets.entries()) {
      const m = marks[i];
      const p = placeSocket(s);
      if (m.halo < 1 && s.part) {
        // The magnet closes
        const t = m.halo;
        ctx.globalAlpha = 1 - t;
        ctx.strokeStyle = "#ffe6a8";
        ctx.lineWidth = 5 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, (18 + 62 * t) * L.k, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (m.show <= 0 || s.part) continue;
      const pop = 1 - Math.max(0, m.show - 1.1) * 4;
      ctx.globalAlpha = clamp(m.show * 3);
      const y = p.y - 58 * L.k;
      const r = (host.narrow ? 10 : 14) * pop;
      if (m.why === "angle") turnArrow(ctx, p.x, y, r, C.bone);
      else {
        for (const [w, col] of [
          [8, INK],
          [4, "#e0564d"],
        ]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(p.x - r * 0.7, y - r * 0.7);
          ctx.lineTo(p.x + r * 0.7, y + r * 0.7);
          ctx.moveTo(p.x + r * 0.7, y - r * 0.7);
          ctx.lineTo(p.x - r * 0.7, y + r * 0.7);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
  };

  const drawCard = (ctx) => {
    const c = L.card;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.lean);
    art.card.draw(ctx);
    // A red stitch crosses out each part that is on the car
    for (const [i, s] of sockets.entries()) {
      const v = marks[i].tick.v;
      if (v < 0.02) continue;
      const exact = s.part?.id === s.want;
      const [x, y] = onCard(c, s.at);
      const r = (host.narrow ? 5.5 : 9) * v;
      for (const [w, col] of [
        [host.narrow ? 4 : 6.4, "#f3ead0"],
        [host.narrow ? 2 : 3.2, "#8c1f22"],
      ]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        if (exact) {
          ctx.moveTo(x - r, y);
          ctx.lineTo(x - r * 0.25, y + r * 0.8);
          ctx.lineTo(x + r * 1.1, y - r);
        } else {
          // Not what was asked, but it will do
          for (const o of [-0.35, 0.45]) {
            ctx.moveTo(x - r, y + o * r);
            ctx.quadraticCurveTo(x - r * 0.4, y + (o - 0.7) * r, x, y + o * r);
            ctx.quadraticCurveTo(
              x + r * 0.4,
              y + (o + 0.7) * r,
              x + r,
              y + o * r,
            );
          }
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  const drawClock = (ctx) => {
    const { x, y, r } = L.clock;
    const f = clock.left / LIMIT;
    const rattle =
      clock.ring && !outcome && !host.reduced
        ? Math.sin(host.time * 46) * 0.05 * clock.ring
        : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rattle);
    art.clock.draw(ctx);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r * 0.66, -Math.PI / 2, -Math.PI / 2 + TAU * f);
    ctx.closePath();
    ctx.fillStyle =
      clock.left < 10 ? "rgba(178,44,40,.92)" : "rgba(156,38,42,.5)";
    ctx.fill();
    const a = -Math.PI / 2 + TAU * f;
    ctx.strokeStyle = INK;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2.4, r * 0.09);
    ctx.beginPath();
    ctx.moveTo(-Math.cos(a) * r * 0.16, -Math.sin(a) * r * 0.16);
    ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, TAU);
    ctx.fill();
    ctx.restore();
    label(
      ctx,
      host.words.seconds.replace("{s}", Math.ceil(clock.left)),
      x,
      y + r * 1.12 + (host.narrow ? 11 : 20),
      {
        color: clock.left < 10 ? "#ffb0a6" : C.bone,
        align: "center",
        size: host.narrow ? 15 : 22,
        face: DISPLAY,
      },
    );
  };

  const drawShutter = (ctx) => {
    // The roll-up door, seen edge on. It opens when the car is done.
    const d = L.doorway;
    const open =
      outcome === "built"
        ? smoothstep(
            (car.phase === "wait"
              ? 0
              : car.phase === "fall"
                ? 0.2
                : 0.2 + car.t) / 1.1,
          )
        : 0;
    const o = car.phase === "go" ? 1 : open;
    const y1 = lerp(d.bottom, d.top + 8, o);
    if (o > 0) {
      // Moonlight comes in along the floor, and a little up the boards
      const far = lerp(20, L.narrow ? 150 : 400, o);
      const floor = L.back + 5;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const g = ctx.createLinearGradient(d.x, 0, d.x - far, 0);
      g.addColorStop(0, `rgba(190,204,160,${0.55 * o})`);
      g.addColorStop(1, "rgba(190,204,160,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(d.x, floor);
      ctx.lineTo(d.x, L.sill);
      ctx.lineTo(d.x - far, L.sill);
      ctx.lineTo(d.x - far * 0.55, floor);
      ctx.closePath();
      ctx.fill();
      const r = (d.bottom - y1) * 0.75;
      const h = ctx.createRadialGradient(d.x, floor, 4, d.x, floor, r + 5);
      h.addColorStop(0, `rgba(170,186,150,${0.4 * o})`);
      h.addColorStop(1, "rgba(170,186,150,0)");
      ctx.fillStyle = h;
      ctx.fillRect(d.x - r, floor - r, r, r);
      ctx.restore();
    }
    const w = d.w * 0.34;
    ctx.fillStyle = INK;
    ctx.fillRect(d.x - w / 2 - 2, d.top, w + 4, y1 - d.top);
    ctx.fillStyle = "#77736c";
    const slat = host.narrow ? 8 : 13;
    for (let y = y1 - slat; y > d.top - slat; y -= slat) {
      const top = Math.max(d.top, y);
      ctx.fillRect(d.x - w / 2, top + 1, w, y + slat - top - 2.4);
    }
  };

  const drawHint = (ctx) => {
    if (outcome) return;
    const w = host.words;
    const first = slots[0].body;
    const size = host.narrow ? 16 : 19;
    if (!throws && !hold && first?.state === "bench" && !keys.on) {
      // Show the gesture once, over and over, until somebody does it.
      const t = host.reduced ? 0.55 : (host.time % 2.6) / 2.6;
      const pull = smoothstep(t / 0.4) * (t < 0.78 ? 1 : 0);
      // An arc that really lands on the back wheel's magnet
      const rear = placeSocket(sockets[1]);
      const dx = rear.x - first.x;
      const angle = host.narrow ? 1.15 : 0.82;
      const v = speedTo(dx, rear.y - first.y, angle, gravity());
      const reach =
        ((v * first.def.mass) / (IMPULSE * L.k)) * L.pull * pull * 1.04;
      const px = -Math.cos(angle) * reach;
      const py = Math.sin(angle) * reach;
      if (pull > 0.05) {
        readLaunch(first, px, py);
        predict(
          path,
          first.x,
          first.y,
          launch.vx,
          launch.vy,
          gravity(),
          L.floor,
          1 / 60,
        );
        drawArc(ctx, 6, 66);
        ctx.strokeStyle = INK;
        ctx.lineCap = "round";
        for (const [lw, col] of [
          [7, INK],
          [3.4, "#e8574f"],
        ]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = lw;
          const ex = first.x + px;
          const ey = first.y + py;
          const n = Math.hypot(px, py) || 1;
          const ux = px / n;
          const uy = py / n;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y);
          ctx.lineTo(ex, ey);
          ctx.moveTo(ex - ux * 11 - uy * 8, ey - uy * 11 + ux * 8);
          ctx.lineTo(ex, ey);
          ctx.lineTo(ex - ux * 11 + uy * 8, ey - uy * 11 - ux * 8);
          ctx.stroke();
        }
      }
      label(
        ctx,
        w.pull,
        host.narrow ? L.W * 0.36 : L.slots[0] - 34 * L.k,
        host.narrow ? L.back - 15 : first.y - 70 * L.k,
        { color: C.bone, size },
      );
      return;
    }
    if (throws && !turns && !hold && !flying) {
      const b = slots.find(
        (s) =>
          s.body?.state === "bench" && angleError(s.body.def, s.body.aT, 0),
      )?.body;
      if (!b) return;
      const y = b.y - (host.narrow ? 36 : 66 * L.k);
      turnArrow(ctx, b.x, y, host.narrow ? 11 : 15, "#ff8d84");
      label(
        ctx,
        host.input.pointer.touch ? w.turnTouch : w.turn,
        clamp(b.x, 78, L.W - 90),
        y - (host.narrow ? 22 : 30),
        { color: C.bone, align: "center", size },
      );
    }
  };

  const drawKeySlot = (ctx) => {
    if (!keys.on || outcome) return;
    const b = slots[keys.slot].body;
    const x = L.slots[keys.slot];
    ctx.strokeStyle = C.bone;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - 30 * L.k, L.bench.y + 9);
    ctx.lineTo(x + 30 * L.k, L.bench.y + 9);
    ctx.stroke();
    if (!b || keys.charging || !ready(slots[keys.slot])) return;
    readLaunch(
      b,
      -Math.cos(keys.angle) * 0.6 * L.pull,
      Math.sin(keys.angle) * 0.6 * L.pull,
    );
    predict(path, b.x, b.y, launch.vx, launch.vy, gravity(), L.floor, 1 / 60);
    drawArc(ctx, 6, 26);
  };

  const draw = (ctx) => {
    ctx.drawImage(art.room.canvas, 0, 0, host.w, host.h);
    drawShutter(ctx);
    drawCard(ctx);
    ctx.save();
    ctx.translate(L.shade.x, L.shade.y);
    ctx.rotate(lampSwing.v * 0.3);
    art.shade.draw(ctx);
    ctx.restore();
    drawClock(ctx);
    drawCarShadow(ctx);
    drawCar(ctx);
    drawChains(ctx);
    drawBeam(ctx);
    ctx.drawImage(art.bench.canvas, 0, 0, host.w, host.h);
    for (const s of slots) drawElastic(ctx, s);
    for (const b of bodies) if (b.state !== "fixed") drawThread(ctx, b);
    drawKeySlot(ctx);
    if (hold && Math.hypot(hold.px, hold.py) >= TAP)
      drawArc(ctx, 5, host.xray ? 0 : 68);
    for (const b of bodies)
      if (b.state !== "fixed" && b.state !== "held" && b !== flying)
        drawBody(ctx, b);
    if (hold) drawBody(ctx, hold.b);
    if (flying) drawBody(ctx, flying);
    dust.draw(ctx);
    drawMarks(ctx);
    drawHint(ctx);
    if (host.xray)
      drawInside(ctx, {
        host,
        L,
        car,
        pose,
        place,
        sockets,
        marks,
        hold,
        flying,
        path,
        launch,
        lastVerdict,
        outcome,
        clockLeft: clock.left,
        art,
      });
  };

  build();
  return {
    update,
    draw,
    resize: build,
    // For the test scripts and the curious.
    debug: {
      sockets,
      bodies,
      slots,
      clock,
      car,
      get L() {
        return L;
      },
      get outcome() {
        return outcome;
      },
    },
  };
};
