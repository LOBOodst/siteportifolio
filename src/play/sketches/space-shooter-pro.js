import {
  angleDelta,
  clamp,
  damp,
  lerp,
  Spring,
  smoothstep,
  TAU,
} from "../../scene/math";
import { INK } from "../../scene/night/ink";
import { NIGHT } from "../../scene/night/room";
import { makeSprite } from "../../scene/sprite";
import { createDust, SHARD, SMOKE, SPARK } from "../dust";
import { DISPLAY, FONT, label } from "../lettering";
import { makeArt, makeAtlas, paintHeart } from "./space-shooter-pro/art";
import { drawGuts, drawOverPicture } from "./space-shooter-pro/inside";
import { readMap, TILE, visibleRows } from "./space-shooter-pro/map";
import {
  AGE,
  ANGLE,
  createPool,
  KIND,
  RADIUS,
  VX,
  VY,
  WORDS,
  X,
  Y,
} from "./space-shooter-pro/pool";
import {
  channelAngle,
  gaugeAngle,
  glassPath,
  layout,
  paintBadge,
  paintCloth,
  paintGlass,
  paintKnob,
  paintSet,
  unwarp,
  WORLD,
  warp,
} from "./space-shooter-pro/tube";
import { HULL, REACH, WAVES } from "./space-shooter-pro/waves";

/*
  Space Shooter Pro, rebuilt small. The world is always 480 x 480 units, drawn
  flat into its own canvas and then laid on the glass of an old television.

  Three ideas of the original are here for real:
    - bullets come from a fixed pool with the free list inside the bullets
      (space-shooter-pro/pool.js);
    - the ground is a tile map read from CSV, and only the rows the camera
      sees are drawn (space-shooter-pro/map.js);
    - the special shot curses an enemy, which turns around and fires at its
      nearest neighbour until the curse eats it.
*/

const C = NIGHT;
const POOL = 256;
// Bullet kinds; 0 means the slot is free. They also index the shot sprites.
const BOLT = 1; // yours
const ORB = 2; // theirs
const CURSE = 3; // the special shot
const HEX = 4; // fired by a cursed enemy, hurts its own side

const SHIP_R = 6; // much smaller than the drawing, always in your favour
const LIVES = 5;
const SAFE = 1.7; // seconds without damage after a hit
const EDGE = { left: 20, right: WORLD - 20, top: 130, bottom: 446 }; // how far the ship flies
const LASER = { charge: 8, time: 0.9, half: 10, every: 4 };
const CURSE_TIME = 6;
const SCROLL = 58;
const HIT_FLASH = 0.1;
const RING = 32;

export default (host) => {
  const res = Math.min(2, window.devicePixelRatio || 1);
  const { random } = host;
  const pool = createPool(POOL);
  const { f, i: w32 } = pool;
  const map = readMap();
  const dust = createDust(random);
  const rows = { first: 0, count: 0, offset: 0 };
  let L;
  let art;
  let picture;
  let pic;

  const ship = {
    x: WORLD / 2,
    y: 540,
    vx: 0,
    vy: 0,
    lean: 0,
    lives: LIVES,
    safe: 2,
    cool: 0,
    side: 1,
    curses: 2,
    laser: 0.5,
    beam: 0,
    beamHits: 0,
    kick: new Spring(0, 400, 20),
    gone: false,
  };
  const enemies = [];
  const gifts = [];
  const bursts = Array.from({ length: 26 }, () => ({
    t: 9,
    x: 0,
    y: 0,
    s: 1,
    a: 0,
  }));
  let burstAt = 0;
  let camera = map.rows * TILE - WORLD;
  let wave = -1;
  let phase = "tune"; // tune -> fight -> tune ... -> won | lost
  let phaseT = 0;
  let freeze = 0;
  let roll = 0; // the picture losing its hold when the channel changes
  let fired = 0;
  let cursed = 0;
  let lasers = 0;
  let boss = null;
  let endT = 0;
  let clock = 0;
  const knob = new Spring(channelAngle(0) - 0.5, 90, 9);
  const needle = new Spring(0.5, 120, 9);
  const open = new Spring(host.xray ? 1 : 0, 90, 15);

  /* -------------------------------------------------------------- effects */

  const burst = (x, y, s) => {
    const b = bursts[burstAt];
    burstAt = (burstAt + 1) % bursts.length;
    b.t = 0;
    b.x = x;
    b.y = y;
    b.s = s;
    b.a = random() * TAU;
  };
  const explode = (e) => {
    const big = e.kind !== "kite";
    burst(e.x, e.y, big ? 1.7 : 1);
    dust.burst(
      SHARD,
      big ? 10 : 5,
      e.x,
      e.y,
      170,
      4,
      0.7,
      e.curse > 0 ? "#c23f7a" : "#74408a",
    );
    dust.burst(SMOKE, big ? 6 : 3, e.x, e.y, 60, 9, 0.8, C.bone);
    host.shake(big ? 5 : 1.6);
    freeze = Math.max(freeze, big ? 4 : 1);
  };

  /* -------------------------------------------------------------- enemies */

  const spawn = (kind, sx, sy, delay, x, y) => {
    const e = {
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      sx,
      sy,
      a: Math.PI,
      av: 0,
      hp: HULL[kind],
      r: REACH[kind],
      wait: delay,
      cool: 1.4 + random() * 2.4,
      warm: 0,
      hit: 0,
      curse: 0,
      target: null,
      leaving: false,
      dead: false,
      phase: random() * TAU,
    };
    enemies.push(e);
    return e;
  };

  /** Nearest other enemy: what a cursed one turns against. */
  const nearest = (e) => {
    let best = null;
    let bd = 1e9;
    for (const o of enemies) {
      if (o === e || o.dead || o.wait > 0 || o.curse > 0) continue;
      const d = (o.x - e.x) ** 2 + (o.y - e.y) ** 2;
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  };

  const hurt = (e, damage) => {
    if (e.dead) return;
    e.hp -= damage;
    e.hit = HIT_FLASH;
    if (e.hp > 0) return;
    e.dead = true;
    explode(e);
    if (e.kind === "boss") beatBoss(e);
  };

  const shoot = (kind, x, y, a, speed, r) =>
    pool.fire(kind, x, y, Math.cos(a) * speed, Math.sin(a) * speed, r);

  const stepEnemy = (e, dt) => {
    if (e.wait > 0) {
      e.wait -= dt;
      return;
    }
    e.hit = Math.max(0, e.hit - dt);
    if (e.kind === "boss") {
      stepBoss(e, dt);
      return;
    }
    // The slot sways with the formation; the ship hangs from it on a spring.
    const t = host.time;
    const tx = e.sx + Math.sin(t * 0.9) * 20;
    const ty = e.sy + Math.sin(t * 1.3 + e.sx * 0.02) * 7;
    if (e.leaving) {
      e.vy += 260 * dt;
      e.vx *= 0.98;
      if (e.y > WORLD + 50) e.dead = true;
    } else {
      e.vx += ((tx - e.x) * 15 - e.vx * 6.4) * dt;
      e.vy += ((ty - e.y) * 15 - e.vy * 6.4) * dt;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;

    // Which way to face: at you, or, under the curse, at the nearest neighbour
    let look;
    if (e.curse > 0) {
      e.curse -= dt;
      if (!e.target || e.target.dead || e.target.curse > 0)
        e.target = nearest(e);
      const o = e.target;
      look = o ? Math.atan2(o.y - e.y, o.x - e.x) : -Math.PI / 2;
      e.cool -= dt;
      const off = Math.abs(angleDelta(e.a - Math.PI / 2, look));
      if (o && e.cool <= 0 && off < 0.3) {
        e.cool = 0.24;
        shoot(
          HEX,
          e.x + Math.cos(look) * 22,
          e.y + Math.sin(look) * 22,
          look,
          400,
          4,
        );
        e.vx -= Math.cos(look) * 30;
        e.vy -= Math.sin(look) * 30;
      }
      if (e.curse <= 0) {
        e.dead = true; // the curse eats it
        explode(e);
        return;
      }
    } else {
      look = Math.atan2(ship.y - e.y, ship.x - e.x);
      look = clamp(look, Math.PI / 2 - 0.75, Math.PI / 2 + 0.75);
      if (e.leaving) look = Math.PI / 2;
      const settled = Math.abs(e.y - ty) < 40;
      if (settled && !e.leaving && !ship.gone && phase === "fight") {
        e.cool -= dt;
        // It glows for a third of a second before it shoots
        e.warm = clamp(1 - e.cool / 0.35);
        if (e.cool <= 0) {
          const { calm } = WAVES[wave];
          e.cool = calm * (0.65 + random() * 0.7);
          e.warm = 0;
          const n = e.kind === "heavy" ? 3 : 1;
          for (let j = 0; j < n; j++) {
            const a = look + (j - (n - 1) / 2) * 0.3;
            shoot(
              ORB,
              e.x + Math.cos(a) * e.r,
              e.y + Math.sin(a) * e.r,
              a,
              162,
              5,
            );
          }
          e.vy -= 46;
        }
      }
    }
    e.av += (angleDelta(e.a, look + Math.PI / 2) * 110 - e.av * 13) * dt;
    e.a += e.av * dt;
  };

  /* ----------------------------------------------------------------- boss */

  // What it does, by second. The list loops; each move announces itself.
  const PLAN = [
    [0.3, "ring"],
    [1.6, "ring"],
    [3.2, "laser"],
    [6.2, "call"],
    [7.0, "ring"],
  ];
  const PLAN_TIME = 8.4;
  const RING_WARN = 0.6;
  const AIM = { follow: 0.85, lock: 0.5, fire: 0.8, half: 11 };

  const startBoss = () => {
    boss = spawn("boss", WORLD / 2, 110, 0, WORLD / 2, -90);
    boss.t = -2.2;
    boss.next = 0;
    boss.ring = -1; // seconds left of the warning, or -1
    boss.turn = 0;
    boss.aim = -1; // seconds since the aim began, or -1
    boss.look = Math.PI / 2;
    boss.swing = 0;
  };
  const muzzle = { x: 0, y: 0 };
  const readMuzzle = () => {
    muzzle.x = boss.x;
    muzzle.y = boss.y + 50;
    return muzzle;
  };
  const bossFires = (b) =>
    b.aim >= AIM.follow + AIM.lock && b.aim < AIM.follow + AIM.lock + AIM.fire;

  const stepBoss = (b, dt) => {
    b.t += dt;
    const angry = b.hp < HULL.boss * 0.5;
    if (angry && !b.gave) {
      b.gave = true;
      gifts.push({ x: b.x, y: b.y + 40, t: 0 });
      dust.burst(SMOKE, 8, b.x, b.y, 110, 12, 1, C.bone);
      host.shake(5);
    }
    b.swing += dt * (b.aim >= 0 ? 0.12 : angry ? 0.75 : 0.55);
    const tx = WORLD / 2 + Math.sin(b.swing) * 96;
    b.vx += ((tx - b.x) * 10 - b.vx * 6) * dt;
    b.vy += ((b.sy + Math.sin(host.time * 1.7) * 7 - b.y) * 9 - b.vy * 5) * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a = Math.PI + clamp(b.vx * 0.0011, -0.12, 0.12);
    if (b.t < 0 || ship.gone) {
      b.aim = -1;
      b.ring = -1;
      return;
    }
    if (b.next < PLAN.length && b.t >= PLAN[b.next][0]) {
      const move = PLAN[b.next][1];
      b.next += 1;
      if (move === "ring") b.ring = RING_WARN;
      if (move === "laser") {
        b.aim = 0;
        b.look = Math.atan2(ship.y - b.y - 50, ship.x - b.x);
      }
      if (move === "call" && enemies.filter((e) => !e.dead).length < 4) {
        spawn("kite", 74, 176, 0, -40, 90);
        spawn("kite", 406, 176, 0.2, 520, 90);
      }
    }
    if (b.t > PLAN_TIME) {
      b.t = 0;
      b.next = 0;
    }
    if (b.ring >= 0) {
      b.ring -= dt;
      if (b.ring < 0) {
        // Half a step further round each time, so the gaps move
        b.turn += TAU / RING / 2;
        for (let j = 0; j < RING; j++) {
          const a = b.turn + (j / RING) * TAU;
          shoot(
            ORB,
            b.x + Math.cos(a) * 40,
            b.y + Math.sin(a) * 34,
            a,
            angry ? 142 : 122,
            5,
          );
        }
        host.shake(2.5);
      }
    }
    if (b.aim >= 0) {
      b.aim += dt;
      const m = readMuzzle();
      if (b.aim < AIM.follow) {
        const want = Math.atan2(ship.y - m.y, ship.x - m.x);
        b.look += angleDelta(b.look, want) * (1 - Math.exp(-7 * dt));
      } else if (bossFires(b)) {
        if (b.aim - dt < AIM.follow + AIM.lock) host.shake(6);
        // Distance from the ship to the line of the beam
        const dx = ship.x - m.x;
        const dy = ship.y - m.y;
        const along = dx * Math.cos(b.look) + dy * Math.sin(b.look);
        const across = Math.abs(dx * Math.sin(b.look) - dy * Math.cos(b.look));
        if (along > 0 && across < AIM.half + SHIP_R) hitShip();
      } else if (b.aim > AIM.follow + AIM.lock + AIM.fire) {
        b.aim = -1;
      }
    }
  };

  const beatBoss = (b) => {
    if (ship.gone) return; // too late, it took you with it
    phase = "won";
    endT = 0;
    freeze = 12;
    host.shake(12);
    for (const e of enemies) if (e !== b && !e.dead) hurt(e, 99);
    // Every shot in the air goes back to the pool as a spark
    for (let n = 0; n < POOL; n++) {
      const at = n * WORDS;
      if (w32[at + KIND] !== ORB) continue;
      dust.add(
        SPARK,
        f[at + X],
        f[at + Y],
        f[at + VX],
        f[at + VY],
        2,
        0.4,
        "#ffd98a",
      );
      pool.free(n);
    }
    dust.burst(SMOKE, 16, b.x, b.y, 150, 16, 1.4, C.bone);
    dust.burst(SHARD, 24, b.x, b.y, 260, 6, 1.3, "#74408a");
  };

  /* ----------------------------------------------------------------- ship */

  const hitShip = () => {
    if (ship.safe > 0 || ship.gone || phase === "won") return;
    ship.lives -= 1;
    ship.safe = SAFE;
    freeze = 6;
    host.shake(8);
    burst(ship.x, ship.y, 0.8);
    dust.burst(SPARK, 14, ship.x, ship.y, 240, 2.4, 0.5, "#ffd98a");
    // Room to breathe: shots close by are gone
    for (let n = 0; n < POOL; n++) {
      const at = n * WORDS;
      if (w32[at + KIND] !== ORB) continue;
      const dx = f[at + X] - ship.x;
      const dy = f[at + Y] - ship.y;
      if (dx * dx + dy * dy < 96 * 96) pool.free(n);
    }
    if (ship.lives > 0) return;
    ship.gone = true;
    phase = "lost";
    endT = 0;
    burst(ship.x, ship.y, 1.8);
    dust.burst(SHARD, 14, ship.x, ship.y, 220, 5, 1, "#8b8a92");
    dust.burst(SMOKE, 8, ship.x, ship.y, 90, 12, 1.2, C.bone);
  };

  const steer = { by: "none", sx: 0, sy: 0, ox: 0, oy: 0 };
  // The hint keeps clear of the ship: over it, or under it once it flies high.
  const hint = { y: 0.56, t: 0 };
  const placeHint = (dt) => {
    hint.t += dt;
    const y = ship.y > 350 ? 0.56 : ship.y < 320 ? 0.76 : hint.y;
    if (y === hint.y) return;
    hint.y = y;
    hint.t = 0;
  };
  const world = { x: 0, y: 0 };

  const stepShip = (dt) => {
    const { input } = host;
    const { pointer: p } = input;
    const axis = input.axis();
    if (axis.x || axis.y) steer.by = "keys";
    else if (p.pressed || (steer.by !== "keys" && p.over && !p.touch))
      steer.by = p.touch ? "touch" : "mouse";
    let ax = 0;
    let ay = 0;
    if (steer.by === "keys") {
      const n = Math.hypot(axis.x, axis.y) || 1;
      ax = (axis.x / n) * 285;
      ay = (axis.y / n) * 285;
      // Coming back from the keyboard, the mouse has to move first
      if (p.down && !p.touch) steer.by = "mouse";
    } else if (steer.by === "mouse") {
      unwarp(world, p.x, p.y, L.screen);
      ax = (world.x - ship.x) * 13;
      ay = (world.y - ship.y) * 13;
    } else if (steer.by === "touch") {
      // The finger pushes the ship from wherever it lands, never covering it
      if (p.pressed) {
        steer.sx = p.x;
        steer.sy = p.y;
        steer.ox = ship.x;
        steer.oy = ship.y;
      }
      if (p.down) {
        const gain = 1.25 / L.k;
        const dx = (p.x - steer.sx) * gain;
        const dy = (p.y - steer.sy) * gain;
        // Past the edge the anchor slides along, so coming back answers at once
        steer.ox = clamp(steer.ox + dx, EDGE.left, EDGE.right) - dx;
        steer.oy = clamp(steer.oy + dy, EDGE.top, EDGE.bottom) - dy;
        ax = (steer.ox + dx - ship.x) * 14;
        ay = (steer.oy + dy - ship.y) * 14;
      }
    }
    const v = Math.hypot(ax, ay);
    const max = ship.beam > 0 ? 230 : 560;
    if (v > max) {
      ax *= max / v;
      ay *= max / v;
    }
    ship.vx = damp(ship.vx, ax, 17, dt);
    ship.vy = damp(ship.vy, ay, 17, dt);
    if (phase === "tune" && wave <= 0 && phaseT < 1.1)
      ship.vy = (400 - ship.y) * 4.5;
    ship.x = clamp(ship.x + ship.vx * dt, EDGE.left, EDGE.right);
    ship.y = clamp(
      ship.y + ship.vy * dt,
      EDGE.top,
      wave < 0 || phaseT < 1.2 ? 600 : EDGE.bottom,
    );
    ship.lean = damp(ship.lean, clamp(ship.vx / 420, -1, 1), 11, dt);
    ship.safe = Math.max(0, ship.safe - dt);
    ship.kick.step(dt);

    ship.cool -= dt;
    const trigger = p.down || input.held("Space", "KeyJ");
    if (trigger && ship.cool <= 0 && phase !== "won") {
      ship.cool = 0.115;
      fired += 1;
      ship.kick.kick(36);
      // One barrel, then the other
      for (const s of [-1, 1])
        pool.fire(BOLT, ship.x + s * 7, ship.y - 20, s * 6, -640, 5);
    }
    if (input.pressed("KeyE", "KeyX") && ship.curses > 0 && phase === "fight") {
      ship.curses -= 1;
      cursed += 1;
      ship.kick.kick(90);
      pool.fire(CURSE, ship.x, ship.y - 26, 0, -330, 9);
    }
    if (ship.beam > 0) {
      ship.beam -= dt;
      stepBeam();
    } else {
      ship.laser = Math.min(1, ship.laser + dt / LASER.charge);
      if (input.pressed("KeyQ", "KeyC") && ship.laser >= 1) {
        ship.laser = 0;
        ship.beam = LASER.time;
        lasers += 1;
        host.shake(4);
      }
    }
  };

  let beamStep = 0;
  /** The laser stops for nothing: everything in the column takes damage. */
  const stepBeam = () => {
    beamStep = (beamStep + 1) % LASER.every;
    if (beamStep) return;
    ship.beamHits = 0;
    for (const e of enemies) {
      if (e.dead || e.wait > 0 || e.y > ship.y) continue;
      if (Math.abs(e.x - ship.x) < e.r + LASER.half) {
        ship.beamHits += 1;
        hurt(e, 1);
        dust.add(
          SPARK,
          e.x,
          e.y + e.r * 0.6,
          (random() - 0.5) * 300,
          90 + random() * 120,
          2,
          0.3,
          "#c9fbff",
        );
      }
    }
    for (let n = 0; n < POOL; n++) {
      const at = n * WORDS;
      if (
        w32[at + KIND] === ORB &&
        Math.abs(f[at + X] - ship.x) < LASER.half + 7 &&
        f[at + Y] < ship.y
      )
        pool.free(n);
    }
  };

  /* -------------------------------------------------------------- bullets */

  const stepBullets = (dt) => {
    // Like the original, this walks the whole pool, free slots included.
    for (let n = 0; n < POOL; n++) {
      if (pool.heat[n] > 0) pool.heat[n] -= dt * 2.4;
      const at = n * WORDS;
      const kind = w32[at + KIND];
      if (kind === 0) continue;
      f[at + AGE] += dt;
      if (kind === CURSE) seek(at, dt);
      f[at + X] += f[at + VX] * dt;
      f[at + Y] += f[at + VY] * dt;
      const x = f[at + X];
      const y = f[at + Y];
      if (x < -14 || x > WORLD + 14 || y < -14 || y > WORLD + 14) {
        pool.free(n);
        continue;
      }
      if (kind === ORB) {
        const dx = x - ship.x;
        const dy = y - ship.y;
        const r = f[at + RADIUS] + SHIP_R;
        if (dx * dx + dy * dy < r * r && ship.safe <= 0 && !ship.gone) {
          pool.free(n);
          hitShip();
        }
        continue;
      }
      for (const e of enemies) {
        if (e.dead || e.wait > 0) continue;
        if (kind !== BOLT && e.curse > 0) continue;
        const dx = x - e.x;
        const dy = y - e.y;
        const wide = e.kind === "boss" ? 1.75 : 1;
        const r = f[at + RADIUS] + e.r;
        if ((dx * dx) / (wide * wide) + dy * dy > r * r) continue;
        pool.free(n);
        dust.add(
          SPARK,
          x,
          y,
          (random() - 0.5) * 160,
          60 + random() * 90,
          2,
          0.22,
          kind === BOLT ? "#d8f7a8" : "#f7b0dc",
        );
        if (kind === CURSE) curse(e);
        else hurt(e, 1);
        break;
      }
    }
  };

  /** The special shot bends towards the nearest enemy that can be cursed. */
  const seek = (at, dt) => {
    let best = null;
    let bd = 1e9;
    for (const e of enemies) {
      if (e.dead || e.wait > 0 || e.curse > 0 || e.kind === "boss") continue;
      const d = Math.hypot(e.x - f[at + X], e.y - f[at + Y]);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (!best) best = boss && !boss.dead ? boss : null;
    if (!best) return;
    const a = Math.atan2(f[at + VY], f[at + VX]);
    const want = Math.atan2(best.y - f[at + Y], best.x - f[at + X]);
    const turned = a + clamp(angleDelta(a, want), -5 * dt, 5 * dt);
    f[at + VX] = Math.cos(turned) * 340;
    f[at + VY] = Math.sin(turned) * 340;
    f[at + ANGLE] = turned;
  };

  const curse = (e) => {
    if (e.kind === "boss") {
      hurt(e, 12);
      return;
    }
    e.curse = CURSE_TIME;
    e.hp = Math.max(e.hp, 4);
    e.cool = 0.35;
    e.target = nearest(e);
    e.av += 14;
    dust.burst(SPARK, 12, e.x, e.y, 200, 2.4, 0.5, "#f27cc6");
    freeze = Math.max(freeze, 3);
  };

  /* ------------------------------------------------------------ the flow */

  const nextWave = () => {
    wave += 1;
    phase = "tune";
    phaseT = 0;
    roll = host.reduced || wave === 0 ? 0 : 1;
    knob.t = channelAngle(wave);
    if (wave > 0) ship.curses = Math.min(3, ship.curses + 1);
  };

  const stepFlow = (dt) => {
    phaseT += dt;
    if (phase === "tune") {
      if (phaseT > (wave === 0 ? 1.3 : 1)) {
        phase = "fight";
        phaseT = 0;
        const plan = WAVES[wave];
        for (const args of plan.who) spawn(...args);
        if (plan.boss) startBoss();
      }
      return;
    }
    if (phase === "fight") {
      clock += dt;
      if (boss) return;
      const plan = WAVES[wave];
      if (phaseT > plan.stay)
        for (const e of enemies) if (!e.curse) e.leaving = true;
      if (!enemies.length) {
        if (plan.gift)
          gifts.push({
            x: clamp(ship.x + (ship.x < 240 ? 90 : -90), 60, 420),
            y: -20,
            t: 0,
          });
        nextWave();
      }
      return;
    }
    endT += dt;
    if (phase === "won" && boss) {
      // It comes apart in stages
      if (endT < 1.5 && random() < dt * 13) {
        burst(
          boss.x + (random() - 0.5) * 170,
          boss.y + (random() - 0.5) * 70,
          0.7 + random() * 0.8,
        );
        host.shake(3);
      }
      if (endT > 2.3)
        host.finish({
          won: true,
          line: (ship.lives === 1 ? host.words.wonOne : host.words.won)
            .replace("{s}", Math.round(clock))
            .replace("{n}", ship.lives),
        });
    }
    if (phase === "lost" && endT > 1.6)
      host.finish({
        won: false,
        line: host.words.lost
          .replace("{n}", wave + 1)
          .replace("{m}", WAVES.length),
      });
  };

  const stepGifts = (dt) => {
    for (let j = gifts.length - 1; j >= 0; j--) {
      const g = gifts[j];
      g.t += dt;
      g.y += 74 * dt;
      g.x += Math.sin(g.t * 2.4) * 30 * dt;
      const dx = ship.x - g.x;
      const dy = ship.y - g.y;
      const d = Math.hypot(dx, dy);
      if (d < 90 && !ship.gone) {
        // It wants to be caught
        g.x += (dx / (d || 1)) * 170 * dt;
        g.y += (dy / (d || 1)) * 170 * dt;
      }
      if (d < 24 && !ship.gone) {
        ship.lives = Math.min(LIVES, ship.lives + 1);
        dust.burst(SPARK, 10, g.x, g.y, 170, 2.4, 0.5, "#ff9c90");
        gifts.splice(j, 1);
      } else if (g.y > WORLD + 30) gifts.splice(j, 1);
    }
  };

  const update = (dt) => {
    open.t = host.xray ? 1 : 0;
    open.step(dt);
    knob.step(dt);
    needle.t = ship.beam > 0 ? 0 : ship.laser;
    needle.step(dt);
    if (freeze > 0) {
      freeze -= 1;
      return;
    }
    if (wave < 0) nextWave();
    roll = Math.max(0, roll - dt * 2.1);
    camera -= SCROLL * (phase === "tune" && wave > 0 ? 2.2 : 1) * dt;
    stepFlow(dt);
    if (!ship.gone) {
      stepShip(dt);
      placeHint(dt);
    }
    for (const e of enemies) stepEnemy(e, dt);
    stepBullets(dt);
    for (let j = enemies.length - 1; j >= 0; j--)
      if (enemies[j].dead) enemies.splice(j, 1);
    stepGifts(dt);
    for (const b of bursts) if (b.t < 1) b.t += dt * 2.6;
    dust.step(dt, 0, 1e9);
  };

  /* -------------------------------------------------------------- drawing */

  const build = () => {
    L = layout(host.w, host.h, host.narrow);
    // The tube softens the picture anyway, so it never needs more than this
    const fine = Math.min(res, Math.max(1, 860 / L.screen.s));
    const side = Math.round(L.screen.s * fine);
    picture = document.createElement("canvas");
    picture.width = side;
    picture.height = side;
    pic = picture.getContext("2d", { alpha: false });
    const k = L.k * fine;
    const { w, h } = host;
    const c = L.cloth;
    const gs = L.screen.s + 16;
    art = {
      ...makeArt(k),
      atlas: makeAtlas(map.cells, k),
      set: makeSprite(w, h, 0, 0, res, (x) => paintSet(x, L)),
      // Only as large as the glass: a full-stage overlay costs twice as much
      glass: makeSprite(gs, gs, 8 - L.screen.x, 8 - L.screen.y, res, (x) =>
        paintGlass(x, L, host.reduced),
      ),
      cloth: makeSprite(c.w + 8, c.h + 8, 4, 4, res, (x) => paintCloth(x, L)),
      knob: makeSprite(
        L.knob.r * 2.4,
        L.knob.r * 2.4,
        L.knob.r * 1.2,
        L.knob.r * 1.2,
        res,
        (x) => paintKnob(x, L.knob.r),
      ),
      badge: makeSprite(80, 80, 40, 40, res, (x) => paintBadge(x, L.badge.w)),
      icon: makeSprite(28, 28, 14, 14, res, (x) => {
        paintHeart(x);
      }),
    };
  };

  /** Row by row, and only the rows on screen. */
  const drawGround = () => {
    const { canvas, slot, px } = art.atlas;
    visibleRows(rows, camera, WORLD);
    const k = picture.width / WORLD;
    // Whole pixels, or thin lines of nothing show up between the rows
    const size = Math.ceil(TILE * k) + 1;
    for (let j = 0; j < rows.count; j++) {
      const r = (((rows.first + j) % map.rows) + map.rows) % map.rows;
      const y = Math.floor((rows.offset + j * TILE) * k);
      for (let q = 0; q < map.cols; q++) {
        const id = map.cells[r * map.cols + q];
        pic.drawImage(
          canvas,
          slot[id] * px,
          0,
          px,
          px,
          Math.floor(q * TILE * k),
          y,
          size,
          size,
        );
      }
    }
  };

  const put = (sprite, x, y, a, sx = 1, sy = 1) => {
    pic.save();
    pic.translate(x, y);
    pic.rotate(a);
    pic.scale(sx, sy);
    sprite.draw(pic);
    pic.restore();
  };

  const enemyArt = (e) =>
    e.curse > 0 && e.kind === "kite" ? art.cursed : art[e.kind];
  // The boss is drawn nose down, everything else nose up.
  const drawAngle = (e) => (e.kind === "boss" ? e.a - Math.PI : e.a);

  const drawEnemies = () => {
    for (const e of enemies)
      if (e.wait <= 0) put(enemyArt(e).shadow, e.x + 8, e.y + 13, drawAngle(e));
    for (const e of enemies) {
      if (e.wait > 0) continue;
      const a = enemyArt(e);
      if (e.curse > 0) {
        pic.globalAlpha = 0.85;
        pic.strokeStyle = "#f27cc6";
        pic.lineWidth = 2.4;
        pic.beginPath();
        pic.arc(
          e.x,
          e.y,
          e.r + 14,
          -Math.PI / 2,
          -Math.PI / 2 + (TAU * e.curse) / CURSE_TIME,
        );
        pic.stroke();
        pic.globalAlpha = 1;
      }
      put(a.body, e.x, e.y, drawAngle(e));
      if (e.hit > 0) {
        // A pale wash that fades. Softer on the boss, which is hit all the time.
        const most = host.reduced ? 0.2 : e.kind === "boss" ? 0.22 : 0.85;
        pic.globalAlpha = (e.hit / HIT_FLASH) * most;
        put(a.hit, e.x, e.y, drawAngle(e));
        pic.globalAlpha = 1;
      }
      if (e.warm > 0) {
        // Its muzzle lights up: about to shoot
        const d = e.a - Math.PI / 2;
        pic.globalAlpha = e.warm;
        put(
          art.shots[ORB],
          e.x + Math.cos(d) * e.r * 1.3,
          e.y + Math.sin(d) * e.r * 1.3,
          0,
          e.warm,
        );
        pic.globalAlpha = 1;
      }
    }
  };

  const beam = (x, y, a, len, half, glow, mid, t) => {
    pic.save();
    pic.translate(x, y);
    pic.rotate(a);
    const wob = host.reduced ? 0 : Math.sin(host.time * 60) * 0.8;
    const h = half * Math.min(1, t * 9) + wob;
    for (const [k, c] of [
      [2.1, glow],
      [1.25, INK],
      [1, mid],
      [0.45, "#fffdf2"],
    ]) {
      pic.fillStyle = c;
      pic.beginPath();
      pic.moveTo(0, -h * k * 0.5);
      for (let u = 0; u <= len; u += 24)
        pic.lineTo(
          u + 8,
          -h * k + Math.sin(u * 0.09 + host.time * 30) * (host.reduced ? 0 : 1),
        );
      for (let u = len; u >= 0; u -= 24)
        pic.lineTo(
          u + 8,
          h * k + Math.sin(u * 0.08 + host.time * 27) * (host.reduced ? 0 : 1),
        );
      pic.lineTo(0, h * k * 0.5);
      pic.closePath();
      pic.fill();
    }
    pic.restore();
  };

  const drawBossTells = () => {
    if (!boss || boss.dead) return;
    if (boss.ring >= 0) {
      const t = 1 - boss.ring / RING_WARN;
      pic.strokeStyle = "#ffb08a";
      pic.lineWidth = 2 + t * 3;
      pic.globalAlpha = t;
      pic.beginPath();
      pic.arc(boss.x, boss.y, lerp(120, 44, smoothstep(t)), 0, TAU);
      pic.stroke();
      pic.globalAlpha = 1;
    }
    if (boss.aim < 0) return;
    const m = readMuzzle();
    if (bossFires(boss)) {
      const t = boss.aim - AIM.follow - AIM.lock;
      beam(
        m.x,
        m.y,
        boss.look,
        620,
        AIM.half,
        "rgba(255,90,70,.3)",
        "#e8503f",
        Math.min(t, AIM.fire - t),
      );
      return;
    }
    // The warning: a thin line that follows you, then stops and thickens
    const locked = boss.aim >= AIM.follow;
    const t = locked
      ? (boss.aim - AIM.follow) / AIM.lock
      : boss.aim / AIM.follow;
    const ex = m.x + Math.cos(boss.look) * 640;
    const ey = m.y + Math.sin(boss.look) * 640;
    pic.lineCap = "round";
    for (const [lw, c] of [
      [locked ? 5 + t * 5 : 4, "rgba(13,8,11,.6)"],
      [locked ? 2 + t * 4 : 1.8, "#ff6d5c"],
    ]) {
      pic.strokeStyle = c;
      pic.lineWidth = lw;
      pic.setLineDash(locked ? [] : [10, 9]);
      pic.beginPath();
      pic.moveTo(m.x, m.y);
      pic.lineTo(ex, ey);
      pic.stroke();
    }
    pic.setLineDash([]);
  };

  const drawShip = () => {
    if (ship.gone) return;
    const squeeze = 1 - Math.abs(ship.lean) * 0.26;
    const y = ship.y + ship.kick.v * 0.6;
    const a = ship.lean * 0.16;
    put(art.player.shadow, ship.x + 9, y + 15, a, squeeze);
    // Two flames, longer when it climbs
    const flick = host.reduced ? 0 : Math.sin(host.time * 47) * 2;
    const len = 13 + clamp(-ship.vy / 40, -5, 9) + flick;
    for (const [w, l, c] of [
      [5.4, len + 3, INK],
      [3.8, len, "#eca03a"],
      [1.8, len * 0.55, "#fff0c0"],
    ]) {
      pic.fillStyle = c;
      pic.beginPath();
      pic.moveTo(ship.x - w, y + 20);
      pic.quadraticCurveTo(
        ship.x - w * 0.7,
        y + 20 + l * 0.6,
        ship.x,
        y + 21 + l,
      );
      pic.quadraticCurveTo(
        ship.x + w * 0.7,
        y + 20 + l * 0.6,
        ship.x + w,
        y + 20,
      );
      pic.fill();
    }
    put(art.player.body, ship.x, y, a, squeeze);
    if (ship.safe > 0 && ship.lives < LIVES) {
      // Just been hit: a chalk circle that runs out, no blinking
      pic.strokeStyle = C.bone;
      pic.lineWidth = 2;
      pic.globalAlpha = 0.8;
      pic.beginPath();
      pic.arc(
        ship.x,
        y,
        34,
        -Math.PI / 2,
        -Math.PI / 2 + (TAU * ship.safe) / SAFE,
      );
      pic.stroke();
      pic.globalAlpha = 1;
    }
  };

  const drawBullets = () => {
    for (let n = 0; n < POOL; n++) {
      const at = n * WORDS;
      const kind = w32[at + KIND];
      if (kind === 0) continue;
      const x = f[at + X];
      const y = f[at + Y];
      if (kind === ORB) put(art.shots[ORB], x, y, 0);
      else
        put(
          art.shots[kind],
          x,
          y,
          Math.atan2(f[at + VY], f[at + VX]) + Math.PI / 2,
        );
    }
  };

  const drawPicture = () => {
    const k = picture.width / WORLD;
    pic.setTransform(1, 0, 0, 1, 0, 0);
    drawGround();
    pic.setTransform(k, 0, 0, k, 0, 0);
    drawEnemies();
    for (const g of gifts)
      put(art.heart, g.x, g.y, Math.sin(g.t * 3) * 0.2, 1.2, 1.2);
    drawBossTells();
    if (ship.beam > 0)
      beam(
        ship.x,
        ship.y - 24,
        -Math.PI / 2,
        520,
        LASER.half,
        "rgba(120,235,245,.3)",
        "#5fd3de",
        Math.min(ship.beam, LASER.time - ship.beam + 0.03),
      );
    drawShip();
    drawBullets();
    for (const b of bursts) {
      if (b.t >= 1) continue;
      const s = b.s * (0.45 + 0.85 * Math.min(1, b.t * 3.2));
      pic.globalAlpha = 1 - b.t ** 3;
      put(art.burst, b.x, b.y, b.a + b.t * 0.4, s, s);
      pic.globalAlpha = 1;
    }
    dust.draw(pic);
  };

  const drawHud = (ctx) => {
    const { x, y, s } = L.screen;
    const w = host.words;
    const n = s < 400;
    const pad = n ? 20 : 34;
    const step = n ? 20 : 27;
    const by = y + s - pad;
    // The two corners thin out while the ship is behind them
    const low = smoothstep(clamp((ship.y - 372) / 36));
    const left = 1 - 0.45 * low * smoothstep(clamp((214 - ship.x) / 40));
    const right = 1 - 0.45 * low * smoothstep(clamp((ship.x - 310) / 40));
    for (let j = 0; j < LIVES; j++) {
      ctx.save();
      ctx.translate(x + pad + j * step, by);
      const z = n ? 0.74 : 1;
      ctx.scale(z, z);
      ctx.globalAlpha = (j < ship.lives ? 1 : 0.28) * left;
      art.icon.draw(ctx);
      ctx.restore();
    }
    ctx.globalAlpha = left;
    for (let j = 0; j < 3; j++) {
      const cx = x + pad + j * step;
      const cy = by - (n ? 23 : 31);
      const r = n ? 5 : 7;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fillStyle = j < ship.curses ? "#ec60be" : "#4b3340";
      ctx.fill();
    }
    // On a touch screen there are buttons under the stage instead of keys.
    const keys = !byTouch();
    const cx = x + pad + 3 * step + (keys ? 6 : -8);
    const cy = by - (n ? 23 : 31);
    if (keys) keycap(ctx, "E", cx, cy);
    label(ctx, w.curse, cx + (keys ? 15 : 0), cy, { color: "#ffc4e8" });
    // Laser: fills up, then says so
    const lw = n ? 74 : 112;
    const lx = x + s - pad - lw + 6;
    const ready = ship.laser >= 1 && ship.beam <= 0;
    ctx.globalAlpha = right;
    ctx.fillStyle = INK;
    ctx.fillRect(lx - 3, by - 6, lw + 6, 13);
    ctx.fillStyle = "#3b4a4d";
    ctx.fillRect(lx, by - 3, lw, 7);
    ctx.fillStyle = ready ? "#9df3f8" : "#4fa9b5";
    const fill = ship.beam > 0 ? ship.beam / LASER.time : ship.laser;
    ctx.fillRect(lx, by - 3, lw * fill, 7);
    label(ctx, w.laser, lx + lw, by - 20, {
      color: ready ? "#c9fbff" : "#a9c4c6",
      align: "right",
    });
    if (keys)
      keycap(
        ctx,
        w.laserKey,
        lx + lw - ctx.measureText(w.laser).width - 15,
        by - 20,
      );
    ctx.globalAlpha = 1;

    if (boss && !boss.dead) {
      const bw = s * 0.52;
      const bx = x + (s - bw) / 2;
      const ty = y + (n ? 17 : 24);
      ctx.fillStyle = INK;
      ctx.fillRect(bx - 3, ty - 6, bw + 6, 14);
      ctx.fillStyle = "#4b2a33";
      ctx.fillRect(bx, ty - 3, bw, 8);
      ctx.fillStyle = "#d8473c";
      ctx.fillRect(bx, ty - 3, bw * clamp(boss.hp / HULL.boss), 8);
    }
    if (phase === "tune" && !ship.gone) {
      const t = clamp(phaseT * 4) * clamp((1.25 - phaseT) * 5);
      ctx.globalAlpha = t;
      const text = (wave === WAVES.length - 1 ? w.last : w.channel)
        .replace("{n}", wave + 1)
        .replace("{m}", WAVES.length);
      label(ctx, text, x + s / 2, y + s * 0.36, {
        color: "#c8f2a4",
        align: "center",
        size: n ? 28 : 42,
        face: DISPLAY,
      });
      ctx.globalAlpha = 1;
    }
    const text = pickHint();
    if (text) {
      const size = n ? 16 : 19;
      ctx.font = `600 ${size}px ${FONT}`;
      const fit = Math.min(1, (s - 20) / ctx.measureText(text).width);
      ctx.globalAlpha = clamp(hint.t * 5);
      label(ctx, text, x + s / 2, y + s * hint.y, {
        color: C.bone,
        align: "center",
        size: size * fit,
      });
      ctx.globalAlpha = 1;
    }
  };

  const byTouch = () => host.input.pointer.touch && steer.by !== "keys";

  /** A key of the keyboard, drawn as one, so it is not read as a word. */
  const keycap = (ctx, letter, x, y) => {
    ctx.fillStyle = INK;
    ctx.fillRect(x - 11, y - 11, 22, 23);
    ctx.fillStyle = "#a99b7d";
    ctx.fillRect(x - 9, y - 9, 18, 19);
    ctx.fillStyle = C.bone;
    ctx.fillRect(x - 9, y - 9, 18, 16);
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.fillText(letter, x, y);
  };

  const pickHint = () => {
    const w = host.words;
    const touch = byTouch();
    if (ship.gone || phase === "won") return null;
    if (fired < 3) return touch ? w.fireTouch : w.fire;
    if (phase !== "fight") return null;
    if (wave >= 2 && !cursed && phaseT > 1)
      return touch ? w.curseTouch : w.curseHint;
    if (wave >= 1 && !lasers && ship.laser >= 1 && (cursed || wave < 2))
      return touch ? w.laserTouch : w.laserHint;
    return null;
  };

  const drawPanel = (ctx) => {
    const k = L.knob;
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(knob.v);
    art.knob.draw(ctx);
    ctx.restore();
    if (!host.narrow) {
      for (let j = 0; j < 6; j++) {
        const a = channelAngle(j);
        const r = k.r * 1.38;
        label(
          ctx,
          String(j + 1),
          k.x + Math.cos(a) * r,
          k.y + Math.sin(a) * r,
          {
            color: j === wave ? "#ffe39a" : "#bfae96",
            align: "center",
            size: Math.max(14, k.r * 0.36),
            face: DISPLAY,
          },
        );
      }
      const g = L.gauge;
      const a = gaugeAngle(clamp(needle.v, -0.05, 1.06));
      const y = g.y + g.r * 0.3;
      ctx.strokeStyle = INK;
      ctx.lineCap = "round";
      const q = g.r / 62;
      ctx.lineWidth = 3.4 * q;
      ctx.beginPath();
      ctx.moveTo(g.x, y);
      ctx.lineTo(g.x + Math.cos(a) * g.r * 0.8, y + Math.sin(a) * g.r * 0.92);
      ctx.stroke();
      ctx.fillStyle = C.blood;
      ctx.beginPath();
      ctx.arc(g.x, y, 7 * q, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `600 ${q < 0.8 ? 14 : 15}px "Kreon Variable", "Kreon", Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#3a2a22";
      ctx.fillText(host.words.laser, g.x, g.y - g.r * 0.12);
    }
    // The speaker cloth rolls up and shows what the set is made of
    const c = L.cloth;
    const o = clamp(open.v);
    if (o > 0.02)
      drawGuts(ctx, {
        host,
        L,
        pool,
        map,
        rows,
        kinds: { BOLT, ORB, CURSE, HEX },
        open: o,
      });
    if (o < 0.99) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(c.x - 5, c.y - 5, c.w + 10, (c.h + 10) * (1 - o));
      ctx.clip();
      ctx.translate(c.x, c.y);
      art.cloth.draw(ctx);
      ctx.restore();
    }
    if (o > 0.02 && !host.narrow) {
      // The roll itself
      const ry = c.y + (c.h + 4) * (1 - o);
      const rh = 7 + o * 9;
      ctx.fillStyle = INK;
      ctx.fillRect(c.x - 7, ry - rh / 2 - 2, c.w + 14, rh + 4);
      ctx.fillStyle = "#8f7d59";
      ctx.fillRect(c.x - 5, ry - rh / 2, c.w + 10, rh);
      ctx.fillStyle = "rgba(20,12,10,.45)";
      ctx.fillRect(c.x - 5, ry + rh * 0.1, c.w + 10, rh * 0.4);
    }
    if (host.narrow && o < 0.5) {
      ctx.save();
      ctx.translate(L.badge.x, L.badge.y);
      art.badge.draw(ctx);
      ctx.restore();
    }
  };

  const draw = (ctx) => {
    drawPicture();
    if (host.xray) {
      drawOverPicture(pic, {
        host,
        L,
        ship,
        enemies,
        boss,
        rows,
        map,
        pool,
        muzzle,
        AIM,
        RING,
        RING_WARN,
        LASER,
        SHIP_R,
        ORB,
        CURSE,
      });
    }
    ctx.drawImage(art.set.canvas, 0, 0, host.w, host.h);
    ctx.save();
    glassPath(ctx, L.screen);
    ctx.clip();
    warp(ctx, picture, L.screen, smoothstep(roll));
    ctx.restore();
    ctx.drawImage(art.glass.canvas, 0, 0, host.w, host.h);
    glassPath(ctx, L.screen, 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = host.narrow ? 2.5 : 4;
    ctx.stroke();
    drawHud(ctx);
    drawPanel(ctx);
  };

  build();
  return {
    update,
    draw,
    resize: build,
    snap: () => open.set(host.xray ? 1 : 0),
    // For the test scripts and the curious.
    debug: {
      ship,
      enemies,
      pool,
      gifts,
      get wave() {
        return wave;
      },
      get phase() {
        return phase;
      },
      get boss() {
        return boss;
      },
      get clock() {
        return clock;
      },
      get L() {
        return L;
      },
    },
  };
};
