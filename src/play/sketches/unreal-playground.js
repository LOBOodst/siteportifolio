import {
  clamp,
  damp,
  easeOut,
  lerp,
  noise,
  Spring,
  smoothstep,
} from "../../scene/math";
import { createArt, G } from "./unreal-playground/art";
import {
  ballRadius,
  createBits,
  createThread,
  DISPLAY,
  drawArc,
  drawBall,
  drawBlock,
  drawCart,
  drawLanding,
  drawLensGlass,
  drawLensRim,
  drawReticle,
  drawTally,
  drawThread,
  FONT,
  label,
  shadow,
  threadAdd,
  threadStep,
} from "./unreal-playground/draw";
import {
  createPage,
  drawChance,
  drawFlight,
  drawPage,
  framePage,
  pageRect,
} from "./unreal-playground/inside";
import {
  CONE,
  createPuppet,
  NEEDED,
  PARTS,
  PZ,
  SHOTS,
} from "./unreal-playground/puppet";
import {
  BALL,
  coverBox,
  createArc,
  createBall,
  EYE,
  GRAVITY,
  launch,
  layoutFor,
  MUZZLE_Z,
  makeTargets,
  predict,
  px,
  py,
  railX,
  stepBall,
  trace,
} from "./unreal-playground/range";

/*
  Bullet drop, and then a slow moment.

  unreal-playground/range.js    the room, the projectile, the prediction
  unreal-playground/puppet.js   the mannequin and its hit chances
  unreal-playground/art.js      drawings painted once
  unreal-playground/draw.js     blocks, thread, arc, lens, reticle
  unreal-playground/inside.js   the "see inside" view

  One button does everything: hold to look down the range and see the arc,
  let go to fire. The same code flies the bullet and draws the arc.
*/

const BULLETS = 10;
const RELOAD = 0.42;
const HAND = 0.0135; // how far an unsteady hand sways, in radians

export default (host) => {
  const { input } = host;
  let L = layoutFor(host.w, host.h, host.narrow);
  let art = createArt(L);

  const targets = makeTargets(L);
  let cover = { ...coverBox(L), up: 0, v: 0, on: false };
  let puppet = null;
  const arc = createArc();
  const bits = createBits(140);
  const threads = Array.from({ length: 5 }, createThread);
  const balls = Array.from({ length: 4 }, () => ({
    ...createBall(),
    on: false,
    bounces: 0,
    thread: null,
    follow: null,
    slow: 1,
  }));
  const contact = { kind: null, at: 0, x: 0, y: 0, z: 0 };

  // aim
  const aim = { x: L.cx, y: L.cy - 30, sx: 0, sy: 0 }; // sx, sy: with sway
  const ptr = { x: -1, y: -1 };
  let hold = 0; // 0 hip, 1 zoomed
  let holding = false;
  let heldFor = 0;
  let sway = 1;
  let reload = 0;
  let queued = false;
  let left = BULLETS;
  let fired = 0;
  let kick = 0;
  let learned = false;
  const recoil = new Spring(0, 260, 15);
  const gunX = new Spring(0, 90, 13);
  const gunY = new Spring(0, 90, 13);
  const wind = new Spring(0, 60, 9);
  const muzzle = { x: 0, y: 0 };

  // camera: `fx, fy` of the drawing sits on `sx, sy` of the stage, `k` times larger
  const cam = { fx: L.cx, fy: L.cy, sx: L.cx, sy: L.cy, k: 1 };
  const lens = {
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
    k: 0,
    zoom: 2.4,
    target: null,
    linger: 0,
  };

  let stage = "range"; // range -> drop -> pick -> shot -> end
  let wave = 0;
  let clock = 0; // time in the current stage
  let freeze = 0;
  let speed = 1; // time scale of the world
  let ending = 0;
  let result = null;
  const page = createPage();
  const note = { text: "", x: 0, y: 0, z: 1, t: 9 };
  const stamps = [9, 9, 9, 9, 9];
  let pick = 1;
  let choices = 3;
  let dim = 0;

  const say = (text, x, y, z) => {
    note.text = text;
    note.x = x;
    note.y = y;
    note.z = z;
    note.t = 0;
  };
  const fill = (s, n) => s.replace("{n}", n).replace("{max}", BULLETS);

  /* ----------------------------------------------------------- camera */
  const toBaseX = (x) => cam.fx + (x - cam.sx) / cam.k;
  const toBaseY = (y) => cam.fy + (y - cam.sy) / cam.k;
  const toX = (x) => cam.sx + (x - cam.fx) * cam.k;
  const toY = (y) => cam.sy + (y - cam.fy) * cam.k;

  const moveCamera = (dt) => {
    const close = stage === "pick" || stage === "shot" || stage === "end";
    const r = close ? 3.4 : 9;
    if (close) {
      const z = L.narrow ? 2.55 : 2.35;
      cam.k = damp(cam.k, z, r, dt);
      cam.fx = damp(cam.fx, px(L, puppet.x0, PZ), r, dt);
      cam.fy = damp(cam.fy, py(L, puppet.middle, PZ), r, dt);
      cam.sx = damp(cam.sx, L.cx, r, dt);
      cam.sy = damp(cam.sy, L.h * (L.narrow ? 0.5 : 0.49), r, dt);
    } else {
      cam.k = damp(cam.k, 1 + 0.1 * hold, r, dt);
      cam.fx = damp(cam.fx, L.cx, r, dt);
      cam.fy = damp(cam.fy, L.cy, r, dt);
      cam.sx = damp(cam.sx, L.cx, r, dt);
      cam.sy = damp(cam.sy, L.cy, r, dt);
    }
  };

  /* -------------------------------------------------------------- aiming */
  const readAim = (dt) => {
    const p = input.pointer;
    const moved = p.x !== ptr.x || p.y !== ptr.y;
    if ((moved || p.pressed) && (p.over || p.down)) {
      ptr.x = p.x;
      ptr.y = p.y;
      // A finger would cover the spot, so the aim floats above it.
      const lift = p.touch ? 58 : 0;
      const bx = toBaseX(p.x);
      const by = toBaseY(p.y - lift);
      const r = p.touch ? 18 : 40;
      aim.x = damp(aim.x, bx, r, dt);
      aim.y = damp(aim.y, by, r, dt);
    } else if (p.down || (p.over && !p.touch && ptr.x >= 0)) {
      aim.x = damp(aim.x, toBaseX(p.x), 18, dt);
      aim.y = damp(aim.y, toBaseY(p.y - (p.touch ? 58 : 0)), 18, dt);
    }
    const a = input.axis();
    if (a.x || a.y) {
      const v = (holding ? 95 : 230) * (L.h / 612) * (L.narrow ? 1.2 : 1);
      aim.x += a.x * v * dt;
      aim.y += a.y * v * dt;
      ptr.x = p.x;
      ptr.y = p.y;
      p.over = false;
    }
    aim.x = clamp(aim.x, 10, L.w - 10);
    aim.y = clamp(aim.y, 12, L.h - art.benchH - 24);

    // Breathing: it settles, holds, and then you run out of air.
    const want = !holding
      ? 0.55
      : heldFor < 1.05
        ? lerp(1, 0.1, smoothstep(heldFor / 1.05))
        : heldFor < 3.6
          ? 0.1
          : lerp(0.1, 1.3, smoothstep((heldFor - 3.6) / 1.6));
    sway = damp(sway, want, 12, dt);
    const reach = HAND * L.f * sway * (host.reduced ? 0.5 : 1);
    aim.sx = aim.x + Math.sin(host.time * 2.1) * reach;
    aim.sy = aim.y + Math.sin(host.time * 3.3 + 1) * reach * 0.75;
  };

  const poseGun = (dt) => {
    // The rifle leans towards the aim, late, like something with weight.
    gunX.t = (aim.sx - L.cx) * 0.2 - hold * 26 * art.u;
    gunY.t = (aim.sy - L.cy) * 0.14 - hold * 14 * art.u;
    gunX.step(dt);
    gunY.step(dt);
    recoil.step(dt);
    wind.t = holding ? Math.min(heldFor, 1.2) * 5 : 0;
    wind.step(dt);
    muzzle.x = L.w * (L.narrow ? 0.735 : 0.715) + gunX.v + recoil.v * 16;
    muzzle.y = L.h * (L.narrow ? 0.755 : 0.755) + gunY.v + recoil.v * 20;
  };

  const probe = createBall();
  const foresee = () => {
    launch(L, probe, muzzle.x, muzzle.y, aim.sx, aim.sy);
    predict(L, targets, cover, arc, probe);
  };

  /* -------------------------------------------------------------- firing */
  const release = () => {
    const b = balls.find((x) => !x.on);
    if (!b || left <= 0) return;
    const th = threads.find((x) => !x.on) ?? threads[0];
    th.on = true;
    th.n = 0;
    th.loose = false;
    th.slack = 0;
    launch(L, b, muzzle.x, muzzle.y, aim.sx, aim.sy);
    Object.assign(b, { on: true, bounces: 0, thread: th, part: null, slow: 1 });
    b.follow = lens.target;
    threadAdd(th, b.x, b.y, b.z);
    left -= 1;
    fired += 1;
    reload = RELOAD;
    recoil.kick(17);
    wind.kick(-30);
    kick = 1;
    host.shake(2.5);
    if (hold > 0.6 && lens.target?.z > 15) lens.linger = 1.9;
    const s = MUZZLE_Z / L.f;
    for (let i = 0; i < 7; i++) {
      const a = host.random() * 6.28;
      bits.add(
        b.x + b.vx * 0.03,
        b.y + b.vy * 0.03,
        b.z + 0.3,
        Math.cos(a) * 0.9 + b.vx * 0.05,
        Math.sin(a) * 0.7 + 0.5,
        b.vz * 0.12,
        11 * s * art.u,
        "#d9d2c4",
        0.5,
        true,
        0,
      );
    }
  };

  const chips = (x, y, z, n, colors, power, size = 1) => {
    for (let i = 0; i < n; i++) {
      const a = host.random() * 6.28;
      const v = (0.4 + host.random()) * power;
      bits.add(
        x,
        y,
        z - 0.6,
        Math.cos(a) * v,
        Math.abs(Math.sin(a)) * v + 1.6,
        -host.random() * 2.4,
        (0.09 + host.random() * 0.12) * size,
        colors[i % colors.length],
        1.1 + host.random() * 0.6,
        false,
        (host.random() - 0.5) * 16,
      );
    }
  };
  const puff = (x, y, z, n, size) => {
    for (let i = 0; i < n; i++)
      bits.add(
        x + (host.random() - 0.5) * size,
        y + 0.08,
        z - 0.05,
        (host.random() - 0.5) * 3,
        0.5 + host.random() * 1.3,
        -host.random(),
        0.16 + host.random() * 0.24,
        "#cbbfb0",
        0.7,
        true,
        0,
      );
  };

  /** The struck block takes the bullet's push; the ones on top lose support. */
  const knock = (t, hit, b) => {
    t.down = true;
    note.t = 9; // it fell after all: do not call that a miss
    for (const k of t.blocks) {
      if (t.rail) k.x = railX(t);
      k.loose = true;
      const own = k === hit;
      const above = k.y > hit.y + 0.5;
      const away = Math.sign(k.x - hit.x || 0.4);
      const p = own ? 1 : above ? 0.55 : 0.28;
      k.vx = b.vx * 0.22 * p + away * (own ? 0 : 1.5) + (k.x - contact.x) * p;
      k.vz = b.vz * 0.2 * p;
      k.vy = own ? 5.2 : above ? 3.4 : 1.6;
      // It can only roll over one of its own edges, or it would not land flat.
      const way = Math.atan2(k.vx, Math.max(0.5, k.vz));
      const quarter = Math.PI / 2;
      k.axis = k.yaw + Math.round((way - k.yaw) / quarter) * quarter;
      k.spin = own ? 7.5 : 4;
    }
  };

  const stepBlocks = (dt) => {
    for (const t of targets) {
      if (t.shown) {
        // pops up like a page of a folding book
        const force = (1 - t.up) * 210 - t.upV * 15;
        t.upV += force * dt;
        t.up += t.upV * dt;
      }
      if (t.rail) t.phase += dt;
      for (const k of t.blocks) {
        if (!k.loose) continue;
        if (k.y > 0 || k.vy > 0) {
          k.vy -= 15 * dt;
          k.y += k.vy * dt;
        }
        k.x += k.vx * dt;
        k.z = Math.min(L.back - k.s * 0.6, k.z + k.vz * dt);
        k.turn += k.spin * dt;
        if (k.y <= 0) {
          k.y = 0;
          if (k.vy < -1.2) {
            if (k.vy < -2.5) puff(k.x, 0, k.z, 4, k.s);
            k.vy *= -0.32;
            k.vx *= 0.62;
            k.vz *= 0.62;
            k.spin *= 0.7;
          } else k.vy = 0;
          // Close to the ground it rolls onto its nearest face.
          const flat = Math.round(k.turn / (Math.PI / 2)) * (Math.PI / 2);
          k.spin += ((flat - k.turn) * 90 - k.spin * 9) * dt;
          k.vx *= 1 - 3 * dt;
          k.vz *= 1 - 3 * dt;
        }
      }
    }
    if (cover.on) {
      cover.v += ((1 - cover.up) * 190 - cover.v * 15) * dt;
      cover.up += cover.v * dt;
    }
  };

  const onTarget = (b) => {
    const t = contact.target;
    knock(t, contact.block, b);
    const i = targets.indexOf(t);
    stamps[i] = 0;
    freeze = 5;
    host.shake(6);
    chips(
      contact.x,
      contact.y,
      contact.z,
      15,
      [G.blue, G.blueLight, "#e8dcbd", G.blueDark],
      2.8,
    );
    puff(contact.x, contact.y - 0.2, contact.z, 5, 0.6);
    b.vx *= -0.12;
    b.vz *= -0.1;
    b.vy = 3;
    b.bounces = 9;
  };

  const onMiss = (b) => {
    // Say how far off it was, against the target it was meant for.
    const t = b.follow;
    if (!t || t.down || b.bounces) return;
    const d = Math.round(contact.z - t.z);
    if (contact.kind === "floor" && Math.abs(d) >= 1)
      say(
        fill(d < 0 ? host.words.short : host.words.long, Math.abs(d)),
        contact.x,
        0.9,
        contact.z,
      );
    else if (contact.kind === "cover")
      say(host.words.wall, contact.x, contact.y + 0.8, contact.z);
  };

  const prev = createBall();
  const stepBalls = (dt) => {
    for (const b of balls) {
      if (!b.on) continue;
      prev.x = b.x;
      prev.y = b.y;
      prev.z = b.z;
      stepBall(b, dt * b.slow);
      if (b.part) {
        shotStep(b);
        continue;
      }
      if (trace(L, targets, cover, prev, b, 0, contact)) {
        b.x = contact.x;
        b.y = contact.y;
        b.z = contact.z;
        if (b.bounces < 2) threadAdd(b.thread, b.x, b.y, b.z);
        if (contact.kind === "gone") {
          b.on = false;
          b.thread.loose = true;
          continue;
        }
        if (contact.kind === "target" && b.bounces < 9) onTarget(b);
        else {
          onMiss(b);
          if (b.bounces < 2) puff(b.x, b.y, b.z, 5, 0.3);
          if (contact.kind === "floor") {
            b.y = BALL + 0.001;
            b.vy = Math.abs(b.vy) * 0.42;
            b.vx *= 0.55;
            b.vz *= 0.55;
          } else if (contact.kind === "side") b.vx *= -0.4;
          else {
            b.z -= 0.15;
            b.vz *= -0.24;
          }
          b.bounces += 1;
        }
        b.thread.loose = true;
        if (Math.hypot(b.vx, b.vy, b.vz) < 1.6) b.on = false;
      } else if (!b.thread.loose) threadAdd(b.thread, b.x, b.y, b.z);
    }
    for (const t of threads) if (t.on) threadStep(t, dt);
  };

  /* ---------------------------------------------------- the slow moment */
  /**
   * Picks one of the samples of the cone, then solves the throw backwards:
   * which starting velocity passes through that point after T seconds?
   *   v = (target - muzzle) / T,  plus g * T / 2 upwards to beat the drop
   */
  const shootPart = () => {
    const part = PARTS[pick];
    const b = balls[0];
    const th = threads.find((x) => !x.on) ?? threads[0];
    th.on = true;
    th.n = 0;
    th.loose = false;
    th.slack = 0;
    const a = puppet.aimAt(part);
    const [ox, oy] = CONE[Math.floor(host.random() * SHOTS)];
    const tx = a.x + ox * puppet.sigma;
    const ty = Math.max(0.1, a.y + oy * puppet.sigma);
    const T = 0.62;
    const mx = toBaseX(muzzle.x);
    const my = toBaseY(muzzle.y);
    b.z = 4.6;
    b.x = ((mx - L.cx) / L.f) * b.z;
    b.y = EYE - ((my - L.cy) / L.f) * b.z;
    b.vx = (tx - b.x) / T;
    b.vy = (ty - b.y) / T + (GRAVITY * T) / 2;
    b.vz = (PZ - b.z) / T;
    Object.assign(b, { on: true, part, tx, ty, thread: th, bounces: 0, t: 0 });
    b.slow = 0.62;
    threadAdd(th, b.x, b.y, b.z);
    stage = "shot";
    clock = 0;
    choices -= 1;
    left = Math.max(0, left - 1);
    fired += 1;
    recoil.kick(17);
    wind.kick(-30);
    host.shake(3);
  };

  const shotStep = (b) => {
    if (b.z < PZ - 0.1) {
      threadAdd(b.thread, b.x, b.y, b.z);
      return;
    }
    threadAdd(b.thread, b.tx, b.ty, PZ);
    b.thread.loose = true;
    b.on = false;
    const got = puppet.partAt(b.tx, b.ty);
    if (got && got !== "crate") {
      const c = puppet.aimAt(got);
      puppet.hit(got, b.tx - c.x, b.ty - c.y, Math.sign(b.vx) || 1);
      freeze = 7;
      host.shake(8);
      chips(b.tx, b.ty, PZ, 14, [G.yellow, G.yellowDark, "#e8dcbd"], 2.2, 0.5);
      say(host.words.parts[got], 0, 0, 0);
    } else {
      const c = puppet.aimAt(b.part);
      const cm = Math.round(Math.hypot(b.tx - c.x, b.ty - c.y) * 100);
      say(
        got === "crate" ? host.words.crate : fill(host.words.off, cm),
        0,
        0,
        0,
      );
      puff(b.tx, b.ty, PZ, got ? 6 : 3, 0.3);
      // The next shot is corrected by what you just saw.
      puppet.sigma *= 0.74;
    }
    clock = 0;
  };

  // Labels of the parts, three on each side.
  const tagX = (i) => {
    const right = i === 1 || i === 3 || i === 5;
    if (L.narrow) return right ? L.w - 88 : 6;
    return right
      ? Math.min(L.cx + 250, L.w - tagW() - 14)
      : Math.max(L.cx - 400, 14);
  };
  const tagW = () => (L.narrow ? 82 : 150);
  const tagH = () => (L.narrow ? 58 : 62);
  const tagY = (i) => {
    const row = i >> 1;
    if (L.narrow) return 66 + row * 86 + (row === 2 ? 10 : 0);
    return L.h < 520 ? L.h * (0.135 + row * 0.195) : L.h * (0.16 + row * 0.25);
  };
  // Column order: head, body / left arm, right arm / left leg, right leg

  const pickStep = () => {
    const p = input.pointer;
    const ready = clock > 0.55;
    if (p.x !== ptr.x || p.y !== ptr.y || p.pressed) {
      ptr.x = p.x;
      ptr.y = p.y;
      let best = 1e9;
      let at = -1;
      for (let i = 0; i < 6; i++) {
        const x = tagX(i);
        const y = tagY(i);
        const inTag =
          p.x > x - 6 &&
          p.x < x + tagW() + 6 &&
          p.y > y - 8 &&
          p.y < y + tagH() + 8;
        const a = puppet.aimAt(PARTS[i]);
        const d = inTag
          ? 0
          : Math.hypot(toX(px(L, a.x, PZ)) - p.x, toY(py(L, a.y, PZ)) - p.y);
        if (d < best) {
          best = d;
          at = i;
        }
      }
      if (best < (L.narrow ? 70 : 130)) pick = at;
    }
    if (input.pressed("ArrowLeft", "KeyA")) pick = pick & ~1;
    if (input.pressed("ArrowRight", "KeyD")) pick = pick | 1;
    if (input.pressed("ArrowUp", "KeyW")) pick = (pick + 4) % 6;
    if (input.pressed("ArrowDown", "KeyS")) pick = (pick + 2) % 6;
    for (let i = 0; i < 6; i++) if (input.pressed(`Digit${i + 1}`)) pick = i;
    if (ready && (p.pressed || input.pressed("Space", "Enter", "KeyF")))
      shootPart();
  };

  /* ---------------------------------------------------------- the stages */
  const finish = (won, line) => {
    if (result) return;
    result = { won, line };
    ending = 0;
  };

  const stepStage = (dt) => {
    clock += dt;
    if (stage === "range") {
      const now = targets.filter((t) => t.wave === wave);
      for (const [i, t] of now.entries())
        if (!t.shown && clock > 0.25 + i * 0.22) {
          t.shown = true;
          puff(t.blocks[0].x, 0, t.z, 6, 1.6);
        }
      if (wave === 1 && !cover.on) cover.on = true;
      if (now.every((t) => t.down) && clock > 1) {
        if (now.every((t) => stamps[targets.indexOf(t)] > 0.95)) {
          if (wave === 0) {
            wave = 1;
            clock = 0;
          } else {
            stage = "drop";
            clock = 0;
            choices = Math.max(3, left);
            left = choices;
            puppet = createPuppet(host, L);
            puppet.enter();
          }
        }
      } else if (
        left <= 0 &&
        !balls.some((b) => b.on && b.bounces < 2) &&
        reload <= 0
      ) {
        const n = targets.filter((t) => !t.down).length;
        finish(false, n === 1 ? host.words.lostOne : fill(host.words.lost, n));
      }
    } else if (stage === "drop" && clock > 1.15) {
      stage = "pick";
      clock = 0;
      ptr.x = input.pointer.x;
      ptr.y = input.pointer.y;
    } else if (stage === "pick") pickStep();
    else if (stage === "shot" && !balls[0].on && clock > 0.85) {
      clock = 0;
      if (puppet.points >= NEEDED) {
        stage = "end";
        puppet.collapse();
        stamps[4] = 0;
      } else if (choices <= 0) {
        stage = "end";
        finish(false, host.words.stood);
      } else stage = "pick";
    }
    if (stage === "end" && puppet?.fallen && clock > 1.1)
      finish(
        true,
        fired <= 6
          ? fill(host.words.sharp, fired)
          : fill(host.words.won, fired),
      );
    if (result) {
      ending += dt;
      if (ending > 1) host.finish(result);
    }
  };

  /* --------------------------------------------------------------- update */
  const chooseLens = () => {
    let best = null;
    let d0 = 1e9;
    if (arc.end.kind === "target") best = arc.end.target;
    else
      for (const t of targets) {
        if (!t.shown || t.down) continue;
        const b = t.blocks[t.blocks.length - 1];
        const bx = t.rail ? railX(t) : b.x;
        const d =
          Math.abs(px(L, bx, t.z) - aim.sx) + (t === lens.target ? 0 : 22);
        if (d < d0) {
          d0 = d;
          best = t;
        }
      }
    return best;
  };
  const lensStep = (dt) => {
    if (holding || !lens.target) {
      const t = chooseLens();
      if (t && t !== lens.target) {
        lens.target = t;
        lens.linger = 0;
      }
    }
    lens.linger = Math.max(0, lens.linger - dt);
    const open = (holding && hold > 0.35) || lens.linger > 0;
    lens.k = damp(
      lens.k,
      open && lens.target && lens.target.z > 15 && stage === "range" ? 1 : 0,
      open ? 13 : 8,
      dt,
    );
    if (!lens.target) return;
    const t = lens.target;
    const b = t.blocks[t.blocks.length - 1];
    // It looks at where the target is, or where it was when it got hit.
    if (!t.down) {
      lens.tx = px(L, t.rail ? railX(t) : b.x, t.z);
      lens.ty = py(
        L,
        t.id === "moon" ? b.y + b.s * 0.3 : (b.y + b.s) * 0.5,
        t.z,
      );
      // Close enough to see where it lands, far enough to see all of it.
      const tall = ((b.y + b.s) * L.f) / t.z;
      lens.zoom = damp(
        lens.zoom,
        clamp((L.lens * 1.5) / tall, 1.7, 2.7),
        lens.k < 0.05 ? 99 : 8,
        dt,
      );
    }
    const r = L.lens;
    const wantX = L.narrow
      ? r + 12
      : clamp(lens.tx - r - 78, r + 16, L.w - r - 16);
    const wantY = L.narrow ? L.h - art.benchH - r - 8 : L.cy + r * 0.62;
    if (lens.k < 0.05) {
      lens.x = wantX;
      lens.y = wantY;
    }
    lens.x = damp(lens.x, wantX, 7, dt);
    lens.y = damp(lens.y, wantY, 7, dt);
  };

  const update = (dt) => {
    for (let i = 0; i < stamps.length; i++)
      if (i < 4 ? targets[i].down : puppet?.fallen) stamps[i] += dt;
    note.t += dt;
    if (freeze > 0) {
      freeze -= 1;
      return;
    }
    const slow = stage === "pick" ? 0.22 : stage === "shot" ? 0.45 : 1;
    speed = damp(speed, slow, 7, dt);
    dim = damp(dim, stage === "pick" || stage === "shot" ? 1 : 0, 5, dt);
    const wdt = dt * speed;

    reload = Math.max(0, reload - dt);
    kick = damp(kick, 0, 9, dt);

    if (stage === "range" && !result) {
      const p = input.pointer;
      const go = p.pressed || input.pressed("Space");
      const down = p.down || input.held("Space");
      const off = p.released || input.released("Space");
      if (go && !holding && left > 0) queued = true;
      if (queued && reload <= 0) {
        queued = false;
        holding = true;
        heldFor = 0;
      }
      readAim(dt);
      if (host.xray)
        framePage(page, L, { arc, targets, aim, calm: host.reduced }, dt);
      hold = damp(hold, holding ? 1 : 0, holding ? 10 : 7, dt);
      poseGun(dt);
      foresee();
      if (holding) {
        heldFor += dt;
        if (heldFor > 0.6) learned = true;
        if (off || !down) {
          // Losing focus lets go of everything without a release: don't fire.
          if (off) release();
          holding = false;
        }
      }
    } else {
      holding = false;
      hold = damp(hold, 0, 7, dt);
      aim.sx = damp(aim.sx, L.cx + 40, 4, dt);
      aim.sy = damp(aim.sy, L.cy, 4, dt);
      if (stage === "pick") {
        const a = puppet.aimAt(PARTS[pick]);
        aim.sx = damp(aim.sx, toX(px(L, a.x, PZ)), 9, dt);
        aim.sy = damp(aim.sy, toY(py(L, a.y, PZ)), 9, dt);
      }
      poseGun(dt);
    }
    stepBlocks(wdt);
    stepBalls(wdt);
    bits.step(wdt);
    if (puppet) {
      if (puppet.step(wdt)) {
        puff(puppet.j.body.x, 0, PZ, 14, 2);
        host.shake(7);
      }
      if (stage === "pick") puppet.measure();
    }
    lensStep(dt);
    moveCamera(dt);
    stepStage(dt);
  };

  /* ----------------------------------------------------------------- draw */
  const drawCover = (ctx) => {
    if (cover.up < 0.02) return;
    ctx.save();
    ctx.translate(
      ((cover.x0 + cover.x1) / 2 / cover.z0) * L.f + L.cx,
      py(L, 0, cover.z0),
    );
    ctx.scale(1 + (1 - Math.min(1, cover.up)) * 0.3, cover.up);
    art.cover.draw(ctx);
    ctx.restore();
  };

  const order = [];
  /** Everything between the back wall and the bench, far things first. */
  const drawWorld = (ctx, closeUp, thin) => {
    if (closeUp) art.far.draw(ctx);
    else art.room.draw(ctx);
    if (cam.k > 1.3 && !closeUp) art.far.draw(ctx);
    for (const t of targets)
      for (const b of t.blocks)
        if (t.shown)
          shadow(
            ctx,
            L,
            t.rail && !b.loose ? railX(t) : b.x,
            b.z,
            b.s * 0.62 * Math.min(1, t.up),
            b.y,
          );
    for (const b of balls)
      if (b.on && !b.part) shadow(ctx, L, b.x, b.z, 0.22, b.y);

    order.length = 0;
    for (const t of targets) {
      if (!t.shown) continue;
      if (t.rail) order.push({ z: 24.2, f: drawCart, a: t });
      for (const b of t.blocks)
        order.push({ z: b.z - b.y * 0.02, f: drawBlock, a: t, b });
    }
    if (cover.on) order.push({ z: 26.3, f: null });
    order.sort((a, b) => b.z - a.z);
    const hot = arc.end.kind === "target" ? arc.end.target : null;
    const drawBalls = (from, to) => {
      for (const b of balls) {
        if (!b.on || b.part || b.z > from || b.z <= to) continue;
        const r = ballRadius(L, b.z, art.u) * thin ** 0.5;
        drawBall(ctx, px(L, b.x, b.z), py(L, b.y, b.z), r);
      }
    };
    let z = 1e3;
    for (const o of order) {
      drawBalls(z, o.z);
      z = o.z;
      if (o.f) o.f(ctx, L, o.a, o.b, o.a === hot && !o.a.down ? hold * 0.9 : 0);
      else drawCover(ctx);
    }
    for (const t of threads) drawThread(ctx, L, t, thin);
    if (puppet) puppet.draw(ctx, stage === "pick" ? PARTS[pick] : null, dim);
    drawBalls(z, -1);
    for (const b of balls)
      if (b.on && b.part)
        drawBall(ctx, px(L, b.x, b.z), py(L, b.y, b.z), 0.1 * (L.f / b.z));
    bits.draw(ctx, L);
    if (hold > 0.05 && stage === "range" && (holding || !closeUp)) {
      const sure = arc.end.kind === "target";
      drawArc(
        ctx,
        L,
        arc,
        easeOut(hold),
        host.reduced ? 0 : host.time * 34,
        sure,
        thin,
      );
      if (hold > 0.7) drawLanding(ctx, L, arc.end, sure, thin);
    }
  };

  const drawLens = (ctx) => {
    if (lens.k < 0.03 || !lens.target) return;
    const r = L.lens * lens.k ** 0.7;
    const zoom = lens.zoom;
    const sx = toX(lens.tx);
    const sy = toY(lens.ty);
    drawLensRim(ctx, lens.x, lens.y, r, sx, sy, (r / zoom) * cam.k, lens.k);
    ctx.save();
    ctx.beginPath();
    ctx.arc(lens.x, lens.y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(lens.x, lens.y);
    ctx.scale(zoom, zoom);
    ctx.translate(-lens.tx, -lens.ty);
    drawWorld(ctx, true, 1 / (zoom * 0.72));
    ctx.restore();
    drawLensGlass(ctx, lens.x, lens.y, r);
  };

  const drawGun = (ctx) => {
    ctx.save();
    ctx.translate(muzzle.x, muzzle.y + dim * L.h * 0.12);
    ctx.scale(art.gk, art.gk);
    ctx.rotate(0.72 + gunX.v * 0.0009 - gunY.v * 0.0014 - recoil.v * 0.12);
    ctx.translate(recoil.v * 14, 0);
    art.gun.draw(ctx);
    ctx.translate(304, 6);
    ctx.rotate(-0.5 + wind.v);
    art.key.draw(ctx);
    ctx.restore();
  };

  const drawBench = (ctx) => {
    ctx.save();
    ctx.translate(0, L.h - art.benchH + dim * 10);
    art.bench.draw(ctx);
    const r = L.narrow ? 7 : 10;
    const gap = r * 2.35;
    for (let i = 0; i < left; i++) {
      // The row rolls along after each shot.
      const roll = i * gap + clamp(reload / RELOAD) * gap;
      const x = (L.narrow ? 16 : 26) + roll;
      const y = art.benchH * 0.5 + noise(i * 2.1) * 1.2;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#0c070b";
      ctx.beginPath();
      ctx.ellipse(x - 1, y + r * 0.95, r * 1.1, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      drawBall(ctx, x, y, r);
    }
    ctx.restore();
  };

  const drawTallies = (ctx) => {
    const s = L.narrow ? 19 : 25;
    const gap = s * 1.62;
    for (let i = 0; i < 5; i++) {
      const done = i < 4 ? targets[i].down : !!puppet?.fallen;
      const x = L.w - (L.narrow ? 20 : 34) - (4 - i) * gap;
      drawTally(ctx, x, L.narrow ? 24 : 34, s, i, done, stamps[i]);
    }
  };

  const drawTags = (ctx) => {
    const a = clamp(dim * 1.6 - 0.6);
    if (a <= 0 || !puppet) return;
    const w = tagW();
    for (let i = 0; i < 6; i++) {
      const part = PARTS[i];
      const x = tagX(i);
      const y = tagY(i);
      const on = i === pick;
      const c = puppet.aimAt(part);
      const tx = toX(px(L, c.x, PZ));
      const ty = toY(py(L, c.y, PZ));
      const right = i & 1;
      const ex = right ? x : x + w;
      const share = puppet.chance[part] / SHOTS;
      // leader
      ctx.globalAlpha = a * (on ? 1 : 0.55);
      for (let p = 0; p < 2; p++) {
        ctx.strokeStyle = p
          ? on
            ? "#ff7e70"
            : "#e8dcbd"
          : "rgba(16,10,18,0.8)";
        ctx.lineWidth = p ? (on ? 2 : 1.3) : 4;
        ctx.beginPath();
        ctx.moveTo(ex, y + 34);
        ctx.lineTo(lerp(ex, tx, 0.32), y + 34);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(tx, ty, p ? 3 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = p ? (on ? "#ff7e70" : "#e8dcbd") : "rgba(16,10,18,0.8)";
        ctx.fill();
      }
      // card
      ctx.globalAlpha = a * (on ? 0.95 : 0.8);
      ctx.fillStyle = on ? "#9c262a" : "#1d1518";
      ctx.beginPath();
      const n = noise(i * 5.1) * 3;
      ctx.moveTo(x - 3, y + n);
      ctx.lineTo(x + w + 2, y - 2 - n);
      ctx.lineTo(x + w + 4, y + tagH() + 1);
      ctx.lineTo(x - 1, y + tagH() - n);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = a;
      const pad = L.narrow ? 8 : 12;
      label(ctx, host.words.parts[part], x + pad, y + (L.narrow ? 17 : 21), {
        size: L.narrow ? 15 : 18,
        halo: 0,
        alpha: a,
      });
      label(
        ctx,
        `${Math.round(share * 100)}%`,
        L.narrow ? x + pad : x + w - pad,
        y + (L.narrow ? 35 : 21),
        {
          size: L.narrow ? 16 : 20,
          halo: 0,
          align: L.narrow ? "left" : "right",
          alpha: a,
          weight: 700,
        },
      );
      // the bar: a red line, and how much of it is yours
      const by = y + tagH() - (L.narrow ? 9 : 15);
      ctx.globalAlpha = a;
      ctx.lineCap = "round";
      ctx.lineWidth = 5;
      ctx.strokeStyle = on ? "#5a1518" : "#4a3038";
      ctx.beginPath();
      ctx.moveTo(x + pad, by);
      ctx.lineTo(x + w - pad, by);
      ctx.stroke();
      ctx.strokeStyle = on ? "#f7f3ee" : G.yellow;
      ctx.beginPath();
      ctx.moveTo(x + pad, by);
      ctx.lineTo(x + pad + (w - pad * 2) * Math.max(0.02, share), by);
      ctx.stroke();
      ctx.lineCap = "butt";
    }
    ctx.globalAlpha = 1;
  };

  /** How far off a shot was, at the spot; in the slow moment, above the head. */
  const drawNote = (ctx) => {
    if (note.t > 1.5) return;
    const slow = note.z === 0;
    const side = L.narrow ? 90 : 120;
    const x = slow ? L.cx : clamp(toX(px(L, note.x, note.z)), side, L.w - side);
    const y = slow
      ? L.h * (L.narrow ? 0.17 : 0.115)
      : clamp(toY(py(L, note.y, note.z)), 46, L.h - 60);
    label(ctx, note.text, x, y - easeOut(note.t * 2) * 14, {
      size: (L.narrow ? 16 : 20) * (slow ? 1.25 : 1),
      align: "center",
      alpha: clamp((1.5 - note.t) * 3),
      face: slow ? DISPLAY : undefined,
    });
  };

  const hint = () => {
    const w = host.words;
    if (result) return "";
    if (stage === "pick") return L.narrow && note.t < 1.5 ? "" : w.pick;
    if (stage !== "range") return "";
    if (holding && arc.end.kind === "target" && fired < 4) return w.letGo;
    if (!learned) return w.hold;
    if (wave === 0 && fired < 3) return holding ? w.high : "";
    if (wave === 1 && lens.target && !lens.target.down && holding) {
      if (lens.target.rail) return w.lead;
      return w.moon;
    }
    return "";
  };

  /** Next to the aim, where the eyes are: above it, or below near the top. */
  const drawHint = (ctx) => {
    const text = hint();
    if (!text) return;
    const size = L.narrow ? 16 : 20;
    const top = L.narrow ? 54 : 62;
    let x = L.cx;
    let y = L.narrow ? 54 : 36;
    if (stage === "range") {
      ctx.font = `600 ${size}px ${FONT}`;
      const half = ctx.measureText(text).width / 2 + 12;
      const gap = L.narrow ? 42 : 54;
      x = clamp(toX(aim.x), half, L.w - half);
      y = toY(aim.y) - gap;
      if (y < top) y += gap * 2;
      if (host.xray) {
        const p = pageRect(page, L);
        const free = p.x + p.w + half;
        if (y < p.y + p.h + 12 && x < free && x > p.x - half)
          if (free - x < 80 && free < L.w - half) x = free;
          else y = toY(aim.y) + gap;
      }
    }
    label(ctx, text, x, y, { size, align: "center" });
  };

  return {
    update,
    resize() {
      L = layoutFor(host.w, host.h, host.narrow);
      art = createArt(L);
      cover = { ...coverBox(L), up: cover.up, v: cover.v, on: cover.on };
      // The range is laid out again for the new shape; what is down stays down.
      const next = makeTargets(L);
      for (const [i, t] of targets.entries()) {
        const n = next[i];
        t.rail = n.rail;
        for (const [j, b] of t.blocks.entries())
          if (!b.loose) b.x = n.blocks[j].x;
      }
      aim.x = clamp(aim.x, 10, L.w - 10);
      aim.y = clamp(aim.y, 10, L.h - 60);
      puppet?.resize(L);
      moveCamera(99);
    },
    draw(ctx) {
      ctx.save();
      ctx.translate(cam.sx, cam.sy);
      ctx.scale(cam.k, cam.k);
      ctx.translate(-cam.fx, -cam.fy);
      drawWorld(ctx, false, 1);
      if (host.xray && stage === "range")
        drawFlight(ctx, L, { arc, balls, targets, cover, hold, lens, host });
      if (host.xray && puppet && stage !== "range")
        drawChance(ctx, L, {
          puppet,
          part: PARTS[pick],
          dim,
          stage,
          host,
          cam,
        });
      ctx.restore();

      if (dim > 0.02) {
        const g = ctx.createRadialGradient(
          L.cx,
          L.h * 0.48,
          L.h * 0.3,
          L.cx,
          L.h * 0.48,
          L.w * 0.62,
        );
        g.addColorStop(0, "rgba(20,8,14,0)");
        g.addColorStop(1, `rgba(20,8,14,${0.72 * dim})`);
        ctx.fillStyle = g;
        ctx.fillRect(-20, -20, L.w + 40, L.h + 40);
      }
      drawLens(ctx);
      drawGun(ctx);
      drawBench(ctx);
      if (host.xray && stage === "range")
        drawPage(ctx, L, { page, arc, targets, cover, hold, host, balls });
      if (stage === "range" && !result)
        drawReticle(
          ctx,
          toX(aim.sx),
          toY(aim.sy),
          L.narrow ? 0.8 : 1,
          hold,
          sway,
          clamp(1 - (heldFor - 0.2) / 4.6),
          // Until the first hold it pulses, asking to be pressed.
          learned || holding
            ? kick
            : 0.3 + 0.3 * Math.sin(host.time * 4) * (host.reduced ? 0 : 1),
        );
      drawTags(ctx);
      drawTallies(ctx);
      drawNote(ctx);
      drawHint(ctx);
      if (host.xray && puppet && stage !== "range")
        drawChance.card(ctx, L, {
          puppet,
          part: PARTS[pick],
          dim,
          speed,
          host,
        });
    },
  };
};
