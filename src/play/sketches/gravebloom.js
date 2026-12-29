import {
  angleDelta,
  clamp,
  damp,
  dist,
  Spring,
  smoothstep,
  TAU,
} from "../../scene/math";
import { INK } from "../../scene/night/ink";
import { label } from "../lettering";
import { createBits, createLayer, dprOf, fill, slip } from "../stagecraft";
import { createArt, K, layoutFor } from "./gravebloom/art";
import {
  createGarden,
  DAWN,
  LANE,
  LANES,
  laneAngle,
  RINGS,
  ringMid,
  SEED_MAX,
  TREE_R,
} from "./gravebloom/garden";
import { drawInside } from "./gravebloom/inside";
import {
  createView,
  drawFallen,
  drawPlant,
  drawRing,
  drawWave,
  drawZombie,
} from "./gravebloom/view";

/*
  Gravebloom: a tower defence on a circle.

  gravebloom/garden.js   the rules: lanes, targets, bites, the last defence
  gravebloom/ring.js     the wheel you turn: inertia and notches
  gravebloom/art.js      the drawings, painted once
  gravebloom/view.js     puts figures on the round garden
  gravebloom/inside.js   the "see inside" view

  This file is the glue: input, springs, bits and the order of drawing.
*/

const byDepth = (a, b) => a.y - b.y;

export default (host) => {
  const { input } = host;
  let L = null;
  let art = null;
  let view = null;

  const bits = createBits(160);
  const ground = createLayer();
  const plantW = Array.from({ length: LANES * RINGS.length }, () => ({
    grow: new Spring(0, 210, 13),
    sway: new Spring(0, 95, 5.2),
    aim: 0,
    kick: 0,
    puff: 0,
  }));
  const zombieW = Array.from({ length: 20 }, () => ({
    gait: 0,
    lunge: 0,
    lean: new Spring(0, 80, 6),
    squash: new Spring(0, 320, 14),
  }));
  const fallen = Array.from({ length: 12 }, () => ({
    t: 9,
    kind: "walker",
    x: 0,
    y: 0,
    dir: 1,
    push: 1,
  }));
  // Where a zombie falls, a daisy grows, and it travels with its ring.
  const blooms = Array.from({ length: 36 }, () => ({
    ring: -1,
    a: 0,
    r: 0,
    size: 0,
    grow: new Spring(0, 150, 9),
  }));
  let nextBloom = 0;
  const stoneShake = new Float32Array(LANES);
  const stoneHeat = new Float32Array(LANES);
  const dip = [
    new Spring(0, 500, 16),
    new Spring(0, 500, 16),
    new Spring(0, 500, 16),
  ];
  const tree = new Spring(0, 60, 4);
  let freeze = 0;
  let sun = 0;
  let after = 0;
  let deadTree = 0;
  let noSeed = 0;
  let seedPop = 0;

  // What the hand is doing
  const hand = { ring: -1, slot: -1, from: null, moved: false, a: 0, hot: -1 };
  const keys = { used: false, ring: 1, lane: 0, own: 0 };
  let wish = null; // a tap that came just before the seed
  let planted = 0;
  let turned = 0;

  const burst = (
    x,
    y,
    n,
    speed,
    colors,
    shape,
    up = 0.6,
    g = 520,
    size = 1,
  ) => {
    const u = L.u;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = (0.35 + Math.random() * 0.65) * speed * u;
      bits.add(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s * 0.6 - speed * up * u,
        g * u,
        (2.4 + Math.random() * 3.4) * Math.max(0.6, u) * size,
        0.45 + Math.random() * 0.5,
        colors[i % colors.length],
        shape,
        a,
        (Math.random() - 0.5) * 14,
      );
    }
  };
  const DIRT = ["#5b4456", "#3a2a3c", "#7a6374"];
  const PETALS = [K.petal, "#cdbcec", "#fff8e0"];

  const bloomAt = (z) => {
    const b = blooms[nextBloom];
    nextBloom = (nextBloom + 1) % blooms.length;
    const ring = RINGS.findIndex(([r0, r1]) => z.r >= r0 && z.r < r1);
    b.ring = ring;
    b.a =
      z.a + (Math.random() - 0.5) * 0.3 - (ring < 0 ? 0 : g.rings[ring].angle);
    b.r = clamp(z.r + (Math.random() - 0.5) * 0.05, TREE_R + 0.03, 0.95);
    b.size = 0.42 + Math.random() * 0.3;
    b.grow.set(0);
    b.grow.t = 1;
  };

  /* What the rules report, turned into something you can feel. */
  const tell = (what, who, value) => {
    if (what === "notch") {
      const ring = g.rings[who];
      const force = clamp(Math.abs(ring.vel) / 5, 0.25, 1);
      dip[who].kick(52 * force * Math.max(0.5, L.u));
      for (const p of g.plants)
        if (p.live && p.ring === who)
          plantW[p.ring * LANES + p.slot].sway.kick(
            -Math.sign(value) * Math.sin(p.a) * -1.1 * force,
          );
      return;
    }
    if (what === "seed") {
      seedPop = 1;
      return;
    }
    if (what === "dawn") {
      after = 0;
      return;
    }
    if (what === "wave") {
      const { x, y } = view.at(who.a, TREE_R);
      burst(x, y - 8 * L.u, 26, 260, PETALS, 1, 0.7, 260);
      tree.kick(2.4);
      freeze = 5;
      host.shake(7);
      return;
    }
    if (what === "wither") {
      const { x, y } = view.at(who.a, 0.05);
      burst(x, y - 110 * L.u, 46, 170, PETALS, 1, 0.1, 130);
      tree.kick(5);
      freeze = 9;
      host.shake(10);
      after = 0;
      return;
    }
    const w =
      what === "die" || what === "hit" || what === "rise"
        ? zombieW[who.id]
        : null;
    const { x, y } = view.at(who.a, who.r);
    if (what === "plant") {
      const pw = plantW[who.ring * LANES + who.slot];
      pw.grow.set(0.05);
      pw.grow.t = 1;
      pw.sway.set(0);
      pw.aim = who.a;
      dip[who.ring].kick(70 * Math.max(0.5, L.u));
      burst(x, y, 12, 150, DIRT, 0, 0.9);
    } else if (what === "fire") {
      const pw = plantW[who.ring * LANES + who.slot];
      pw.kick = 1;
    } else if (what === "hit") {
      w.squash.kick(2.6);
      w.lean.kick(-Math.sign(Math.cos(who.a)) * -1.4);
      burst(x, y - 34 * L.u, 4, 105, ["#ffe9ae", K.petal], 2, 0.3, 200, 0.7);
    } else if (what === "die") {
      const d = fallen.find((it) => it.t > 0.75) ?? fallen[0];
      d.t = 0;
      d.kind = who.kind;
      d.x = x;
      d.y = y;
      d.dir = Math.cos(who.a) > 0 ? -1 : 1;
      d.push = value === "shot" ? 1 : 2;
      burst(
        x,
        y - 26 * L.u,
        value === "shot" ? 9 : 14,
        190,
        PETALS,
        1,
        0.6,
        300,
      );
      burst(x, y, 7, 120, DIRT, 0, 0.7);
      bloomAt(who);
      if (who.kind === "brute") {
        freeze = 4;
        host.shake(5);
      } else if (value === "shot") freeze = Math.max(freeze, 2);
    } else if (what === "bite") {
      plantW[who.ring * LANES + who.slot].sway.kick(
        2.4 * (value.r > who.r ? -1 : 1),
      );
      burst(x, y - 30 * L.u, 4, 110, ["#6d9468", "#4f7053"], 1, 0.4);
    } else if (what === "eaten") {
      burst(x, y - 26 * L.u, 12, 160, ["#6d9468", "#c47684", K.petal], 1, 0.6);
      plantW[who.ring * LANES + who.slot].grow.set(0);
    } else if (what === "rise") {
      w.gait = 0;
      w.lean.set(0);
      w.squash.set(0);
      stoneShake[who.lane] = 1;
      burst(x, y, 9, 110, DIRT, 0, 0.9);
    }
  };
  const g = createGarden(tell);

  const build = () => {
    L = layoutFor(host.w, host.h, host.narrow);
    view = createView(L);
    art = createArt(L, dprOf());
    ground.forget();
  };
  build();

  /* ------------------------------------------------------------- input */

  const sow = (ring, slot) => {
    if (g.plant(ring, slot)) {
      planted += 1;
      wish = null;
      return;
    }
    const p = g.plantAt(ring, slot);
    if (p.live) plantW[ring * LANES + slot].sway.kick(2);
    else if (g.seeds < 1) {
      // No seed yet: remember the hole for a moment.
      noSeed = 1;
      wish = { ring, slot, t: 1.2 };
    }
  };

  /** Pressing on a plant means its ring, even where its head covers another. */
  const ringUnder = (px, py) => {
    let best = -1;
    let bestD = (input.pointer.touch ? 24 : 20) * Math.max(0.8, L.u);
    for (const p of g.plants) {
      if (!p.live) continue;
      const { x, y } = view.at(p.a, p.r, 26 * L.u);
      const d = dist(px, py, x, y);
      if (d < bestD) {
        bestD = d;
        best = p.ring;
      }
    }
    return best < 0 ? view.ringAt(px, py) : best;
  };

  const handle = (dt) => {
    const p = input.pointer;
    hand.hot =
      hand.ring >= 0
        ? hand.ring
        : p.over && !p.touch
          ? ringUnder(p.x, p.y)
          : -1;
    if (p.pressed) {
      keys.used = false;
      const ring = ringUnder(p.x, p.y);
      if (ring >= 0) {
        const at = view.polar(p.x, p.y, 3 - ring);
        hand.ring = ring;
        hand.slot = g.slotUnder(ring, at.a);
        hand.from = { x: p.x, y: p.y };
        hand.moved = false;
        hand.a = at.a;
      }
    }
    if (hand.ring >= 0) {
      const ring = g.rings[hand.ring];
      const { a } = view.polar(p.x, p.y, 3 - hand.ring);
      if (
        !hand.moved &&
        p.down &&
        dist(p.x, p.y, hand.from.x, hand.from.y) > (p.touch ? 9 : 6)
      ) {
        hand.moved = true;
        hand.a = a;
        ring.grab();
      }
      if (hand.moved) {
        ring.drag(angleDelta(hand.a, a));
        hand.a = a;
      }
      if (p.released || !p.down) {
        if (hand.moved) {
          ring.letGo();
          turned += 1;
        } else if (p.released) sow(hand.ring, hand.slot);
        hand.ring = -1;
      }
    }

    // Keyboard: up and down pick a ring, left and right turn it.
    const step = (codes) => input.pressed(...codes);
    if (step(["ArrowUp", "KeyW"])) {
      keys.ring = keys.used ? Math.max(0, keys.ring - 1) : keys.ring;
      keys.used = true;
    }
    if (step(["ArrowDown", "KeyS"])) {
      keys.ring = keys.used ? Math.min(2, keys.ring + 1) : keys.ring;
      keys.used = true;
    }
    for (const [code, dir] of [
      ["ArrowLeft", -1],
      ["ArrowRight", 1],
    ])
      if (input.pressed(code)) {
        keys.used = true;
        g.rings[keys.ring].nudge(dir);
        turned += 1;
      }
    for (const [code, dir] of [
      ["KeyA", -1],
      ["KeyD", 1],
    ])
      if (input.pressed(code)) {
        keys.used = true;
        keys.lane = (keys.lane + dir + LANES) % LANES;
        keys.own = 4;
      }
    // The marker goes to the lane in most danger, unless A or D moved it.
    keys.own -= dt;
    if (keys.own <= 0) keys.lane = worstLane(keys.lane);
    if (step(["Space", "Enter"])) {
      keys.used = true;
      sow(keys.ring, g.slotUnder(keys.ring, laneAngle(keys.lane)));
    }
    if (wish) {
      wish.t -= dt;
      if (g.seeds > 0) sow(wish.ring, wish.slot);
      else if (wish.t <= 0) wish = null;
    }
  };

  const covered = (lane) => {
    for (const p of g.plants)
      if (p.live && Math.abs(angleDelta(p.a, laneAngle(lane))) < LANE * 0.5)
        return true;
    return false;
  };
  const worstLane = (fallback) => {
    let best = fallback;
    let r = 9;
    for (const z of g.zombies) {
      if (!z.live) continue;
      const d = z.r + (covered(z.lane) ? 1 : 0);
      if (d < r) {
        r = d;
        best = z.lane;
      }
    }
    return best;
  };

  /* ------------------------------------------------------------ update */

  const order = [];
  const items = {
    stones: Array.from({ length: LANES }, (_, i) => ({
      y: 0,
      x: 0,
      type: 0,
      i,
    })),
    plants: g.plants.map((p, i) => ({ y: 0, x: 0, type: 1, i, p })),
    zombies: g.zombies.map((z, i) => ({ y: 0, x: 0, type: 2, i, z })),
    fallen: fallen.map((d, i) => ({ y: 0, x: 0, type: 3, i, d })),
    tree: { y: 0, x: 0, type: 4, i: 0 },
    daisies: Array.from({ length: LANES }, (_, i) => ({
      y: 0,
      x: 0,
      type: 5,
      i,
    })),
  };

  const update = (dt) => {
    handle(dt);
    if (freeze > 0) freeze -= 1;
    else g.update(dt);

    const calm = host.reduced ? 0.3 : 1;
    for (const p of g.plants) {
      if (!p.live) continue;
      const w = plantW[p.ring * LANES + p.slot];
      const ring = g.rings[p.ring];
      w.grow.step(dt);
      // The base moves sideways on screen; the head arrives late.
      const pull = Math.sin(p.a) * p.r * ring.vel;
      w.sway.t = clamp(pull * 1.5, -1.25, 1.25) * calm;
      w.sway.step(dt);
      w.kick = Math.max(0, w.kick - dt * 6.5);
      w.puff = p.target ? clamp(1 - p.wait / 0.26) : 0;
      let want = p.a;
      if (p.target) {
        const { x, y } = view.at(p.target.a, p.target.r, 24 * L.u);
        const tx = x;
        const ty = y;
        const me = view.at(p.a, p.r, 40 * L.u);
        want = Math.atan2(ty - me.y, tx - me.x);
      } else want = Math.atan2(Math.sin(p.a) * 0.5 - 0.35, Math.cos(p.a));
      w.aim += angleDelta(w.aim, want) * (1 - Math.exp(-13 * dt));
    }
    for (const z of g.zombies) {
      if (!z.live) continue;
      const w = zombieW[z.id];
      const k = RINGS.findIndex(([r0, r1]) => z.r >= r0 && z.r < r1);
      const speed = z.kind === "runner" ? 11 : z.kind === "brute" ? 4.4 : 5.6;
      if (z.rise <= 0 && !z.eating && freeze <= 0) w.gait += speed * dt;
      // The floor turns under his feet
      w.lean.t =
        k < 0
          ? 0
          : clamp(Math.sin(z.a) * g.rings[k].vel * z.r * 0.5, -0.6, 0.6) * calm;
      w.lean.step(dt);
      w.squash.step(dt);
      w.lunge = z.eating
        ? Math.max(0, Math.sin(clamp(z.bite / 0.62) * Math.PI * 1.15 - 0.3))
        : 0;
    }
    for (const d of fallen) if (d.t <= 0.75) d.t += dt;
    for (const b of blooms) if (b.size) b.grow.step(dt);
    for (const d of dip) d.step(dt);
    for (let i = 0; i < LANES; i++) {
      const soon = g.state === "night" ? g.risingIn(i) : -1;
      const hot = soon >= 0 && soon < 1.7;
      stoneHeat[i] = damp(stoneHeat[i], hot ? 1 : 0, hot ? 5 : 1.6, dt);
      stoneShake[i] = Math.max(0, stoneShake[i] - dt * 1.8);
      if (hot && Math.random() < dt * 9) {
        const { x, y } = view.at(laneAngle(i), 0.87);
        burst(x, y, 1, 70, DIRT, 0, 1.2);
      }
    }
    tree.step(dt);
    bits.step(dt);
    noSeed = Math.max(0, noSeed - dt * 2.4);
    seedPop = Math.max(0, seedPop - dt * 2.6);
    const day =
      g.state === "dawn" ? 1 : smoothstep((g.t / DAWN - 0.5) / 0.5) * 0.62;
    sun = damp(sun, day, g.state === "dawn" ? 2.4 : 1, dt);

    if (g.state === "dawn") {
      after += dt;
      if (after > 2.4) {
        const n = g.defences();
        host.finish({
          won: true,
          line: n === LANES ? host.words.perfect : fill(host.words.won, { n }),
        });
      }
    } else if (g.state === "withered") {
      after += dt;
      deadTree = clamp(after / 0.7);
      if (after > 1.9)
        host.finish({
          won: false,
          line: fill(host.words.lost, { s: Math.round(g.t) }),
        });
    }
  };

  /* -------------------------------------------------------------- draw */

  const drawFloor = (ctx) => {
    for (let k = 2; k >= 0; k--)
      drawRing(
        ctx,
        L,
        art,
        k,
        g.rings[k].angle,
        Math.max(-2, Math.min(4, dip[k].v)),
      );
    ctx.save();
    ctx.translate(L.cx, L.cy - 4 * L.lift);
    ctx.scale(L.s, L.s);
    ctx.fillStyle = "rgba(9,5,12,.4)";
    ctx.beginPath();
    ctx.ellipse(
      0,
      L.lift / L.s,
      TREE_R * 436,
      TREE_R * 440 * L.tilt,
      0,
      0,
      TAU,
    );
    ctx.fill();
    art.mound.draw(ctx);
    ctx.restore();
    ctx.save();
    ctx.translate(L.cx, L.cy);
    ctx.scale(L.R, L.R * L.tilt);
    art.light.draw(ctx);
    ctx.restore();
  };

  const drawMarks = (ctx) => {
    // Lanes about to wake up
    for (let i = 0; i < LANES; i++) {
      if (stoneHeat[i] < 0.02) continue;
      const { x, y } = view.at(laneAngle(i), 0.89);
      const s = 1.1 * L.u;
      ctx.save();
      ctx.globalAlpha = stoneHeat[i] * (0.75 + 0.25 * Math.sin(host.time * 14));
      ctx.translate(x, y);
      ctx.scale(s, s * 0.6);
      art.glowWarm.draw(ctx);
      ctx.restore();
    }
    // The ring in hand, and the slices its plants watch
    const k = keys.used ? keys.ring : hand.hot;
    if (k >= 0 && g.state === "night") {
      const held = hand.ring === k && hand.moved;
      const [r0, r1] = RINGS[k];
      const y = L.cy - (3 - k) * L.lift;
      for (const p of g.plants) {
        if (!p.live || p.ring !== k) continue;
        view.lane(ctx, p.a, LANE * 0.5, TREE_R, 0.95);
        ctx.fillStyle = `rgba(255,232,170,${held ? 0.15 : 0.09})`;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(L.cx, y, view.rx(r1 - 0.012), view.ry(r1 - 0.012), 0, 0, TAU);
      ctx.moveTo(L.cx + view.rx(r0 + 0.014), y);
      ctx.ellipse(L.cx, y, view.rx(r0 + 0.014), view.ry(r0 + 0.014), 0, 0, TAU);
      ctx.lineWidth = held ? 3.4 : 2.2;
      ctx.strokeStyle = `rgba(247,243,238,${held ? 0.95 : 0.6})`;
      ctx.stroke();
      // The hole that a click would fill
      if (!held) {
        let slot = -1;
        if (keys.used) slot = g.slotUnder(k, laneAngle(keys.lane));
        else {
          const at = view.polar(input.pointer.x, input.pointer.y, 3 - k);
          slot = g.slotUnder(k, at.a);
        }
        const p = g.plantAt(k, slot);
        const a = g.rings[k].angle + laneAngle(slot);
        if (!p.live || keys.used) {
          view.slice(
            ctx,
            a - LANE * 0.44,
            a + LANE * 0.44,
            r0 + 0.024,
            r1 - 0.022,
            3 - k,
          );
          ctx.fillStyle =
            g.seeds > 0 ? "rgba(255,232,170,.2)" : "rgba(247,243,238,.07)";
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = g.seeds > 0 ? "#ffe7a6" : "rgba(247,243,238,.4)";
          ctx.stroke();
        }
      }
    }
    if (wish) {
      const a = g.rings[wish.ring].angle + laneAngle(wish.slot);
      view.slice(
        ctx,
        a - LANE * 0.44,
        a + LANE * 0.44,
        RINGS[wish.ring][0] + 0.024,
        RINGS[wish.ring][1] - 0.022,
        3 - wish.ring,
      );
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffe7a6";
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const b of blooms) {
      if (!b.size) continue;
      const a = b.a + (b.ring < 0 ? 0 : g.rings[b.ring].angle);
      const { x, y } = view.at(a, b.r);
      const s = L.u * b.size * b.grow.v * (1 + sun * 0.25);
      ctx.save();
      ctx.translate(x, y - 3 * L.u);
      ctx.scale(s, s * 0.9);
      ctx.rotate(b.a * 3);
      art.daisy.draw(ctx);
      ctx.restore();
    }
    for (const lane of g.lanes)
      if (lane.wave >= 0) drawWave(ctx, L, view, lane, host.reduced);
  };

  const put = (item, a, r) => {
    const { x, y } = view.at(a, r);
    item.x = x;
    item.y = y;
    order.push(item);
  };

  const drawStanding = (ctx) => {
    order.length = 0;
    for (let i = 0; i < LANES; i++) {
      const a = laneAngle(i);
      put(items.stones[i], a, Math.sin(a) > 0 ? 0.975 : 0.93);
      put(items.daisies[i], a, 0.142);
    }
    for (const it of items.plants) if (it.p.live) put(it, it.p.a, it.p.r);
    for (const it of items.zombies) if (it.z.live) put(it, it.z.a, it.z.r);
    for (const it of items.fallen)
      if (it.d.t <= 0.75) {
        it.y = it.d.y;
        order.push(it);
      }
    put(items.tree, Math.PI / 2, 0.02);
    order.sort(byDepth);
    for (const it of order) {
      if (it.type === 1) {
        // Walking down the steps of a turning ring never makes a plant hop:
        // its own radius is fixed.
        drawPlant(ctx, L, art, it.p, plantW[it.i], it.x, it.y, host.time);
      } else if (it.type === 2) {
        drawZombie(ctx, L, art, it.z, zombieW[it.i], it.x, it.y, host.time);
      } else if (it.type === 3) {
        drawFallen(ctx, L, art, it.d);
      } else if (it.type === 0) {
        const heat = stoneHeat[it.i];
        const jolt =
          (heat * 0.05 + stoneShake[it.i] * 0.1) *
          Math.sin(host.time * 47 + it.i);
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(0.06 * Math.sin(it.i * 2.4) + (host.reduced ? 0 : jolt));
        ctx.scale(L.u, L.u);
        art.stones[it.i].draw(ctx);
        ctx.restore();
      } else if (it.type === 4) drawTree(ctx, it.x, it.y);
      else {
        const lane = g.lanes[it.i];
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.scale(L.u, L.u);
        if (lane.defence) {
          const s = 1 + 0.03 * Math.sin(host.time * 1.7 + it.i);
          ctx.scale(s, s);
          art.daisy.draw(ctx);
        } else art.daisySpent.draw(ctx);
        ctx.restore();
      }
    }
  };

  const drawTree = (ctx, x, y) => {
    const calm = host.reduced ? 0.3 : 1;
    const sway = (tree.v * 9 + Math.sin(host.time * 0.9) * 2.2) * calm;
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.translate(0, -112 * L.u);
    ctx.scale(2.3 * L.u, 1.7 * L.u);
    ctx.globalAlpha = (1 - deadTree) * (0.75 + 0.1 * Math.sin(host.time * 1.3));
    art.glowCool.draw(ctx);
    ctx.restore();
    ctx.scale(L.u, L.u);
    const push = (v) => sway * (1 - v) ** 1.6;
    if (deadTree < 1) art.tree.drawCloth(ctx, push, 16);
    if (deadTree > 0) {
      ctx.globalAlpha = deadTree;
      art.treeDead.drawCloth(ctx, push, 16);
    }
    ctx.restore();
  };

  const drawShots = (ctx) => {
    for (const s of g.shots) {
      if (!s.live) continue;
      const r = Math.hypot(s.x, s.y);
      const a = Math.atan2(s.y, s.x);
      const { x, y } = view.at(a, r, (36 - Math.min(1, s.life * 3) * 8) * L.u);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(y - (s.py ?? y), x - (s.px ?? x)));
      ctx.scale(L.u * 1.25, L.u * 0.95);
      art.shot.draw(ctx);
      ctx.restore();
      s.px = x;
      s.py = y;
    }
  };

  const drawHud = (ctx) => {
    const n = host.narrow;
    const s = n ? 0.72 : 0.95;
    const x0 = n ? 22 : 40;
    const y0 = n ? 28 : 44;
    const jolt = Math.sin(noSeed * 22) * noSeed * 7;
    for (let i = 0; i < SEED_MAX; i++) {
      const full = i < g.seeds;
      const x = x0 + i * 31 * s + jolt;
      const pop = full && i === g.seeds - 1 ? seedPop : 0;
      ctx.save();
      ctx.translate(x, y0);
      ctx.scale(s * (1 + pop * 0.5), s * (1 + pop * 0.5));
      ctx.globalAlpha = 0.28;
      art.seed.draw(ctx);
      ctx.globalAlpha = 1;
      const part = full ? 1 : i === g.seeds ? g.seedProgress() : 0;
      if (part > 0) {
        ctx.beginPath();
        ctx.rect(-20, 14 - part * 38, 40, 42);
        ctx.clip();
        if (!full) ctx.globalAlpha = 0.7;
        art.seed.draw(ctx);
      }
      ctx.restore();
    }
    label(ctx, host.words.seeds, x0 + SEED_MAX * 31 * s - 6 * s, y0 + 2, {
      size: n ? 14 : 17,
      align: "left",
      edge: INK,
    });
    if (g.state !== "withered")
      label(
        ctx,
        g.state === "dawn"
          ? host.words.day
          : fill(host.words.left, { s: Math.max(0, Math.ceil(DAWN - g.t)) }),
        L.w - (n ? 14 : 34),
        y0 + 2,
        { size: n ? 15 : 19, align: "right", edge: INK },
      );
  };

  /* Two hints, only until the visitor has done each thing once. */
  const drawHints = (ctx) => {
    if (g.state !== "night" || host.time < 0.7) return;
    const beat = 0.5 + 0.5 * Math.sin(host.time * 5);
    const size = host.narrow ? 14 : 17;
    if (!planted) {
      const k = 1;
      const a = laneAngle(0);
      view.slice(
        ctx,
        a - LANE * 0.44,
        a + LANE * 0.44,
        RINGS[k][0] + 0.02,
        RINGS[k][1] - 0.02,
        3 - k,
      );
      ctx.fillStyle = `rgba(255,232,170,${0.12 + beat * 0.2})`;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ffe7a6";
      ctx.stroke();
      const { x, y } = view.at(a, ringMid(k), 34 * L.u + 12 + beat * 4);
      slip(ctx, host.words.plantHere, x, y, { size });
      return;
    }
    if (turned) return;
    const z = g.zombies.find(
      (it) => it.live && it.rise <= 0 && !covered(it.lane),
    );
    if (!z) return;
    let p = null;
    let turn = 9;
    for (const it of g.plants) {
      if (!it.live) continue;
      const d = angleDelta(it.a, z.a);
      if (Math.abs(d) < Math.abs(turn)) {
        turn = d;
        p = it;
      }
    }
    if (!p) return;
    // An arrow along the ring, from the plant to the lane that needs it
    const y = L.cy - (3 - p.ring) * L.lift;
    const dir = Math.sign(turn);
    const a0 = p.a + dir * 0.28;
    const a1 = p.a + turn;
    const r = p.r;
    ctx.beginPath();
    ctx.ellipse(L.cx, y, view.rx(r), view.ry(r), 0, a0, a1, dir < 0);
    ctx.lineCap = "round";
    ctx.lineWidth = 9;
    ctx.strokeStyle = "#0d0a0c";
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#ffe7a6";
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -host.time * 40;
    ctx.stroke();
    ctx.setLineDash([]);
    const tip = view.at(a1 + dir * 0.09, r);
    const tx = tip.x;
    const ty = tip.y;
    const back = view.at(a1 - dir * 0.05, r);
    const h = Math.atan2(ty - back.y, tx - back.x);
    const q = host.narrow ? 10 : 15;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - Math.cos(h - 0.6) * q, ty - Math.sin(h - 0.6) * q);
    ctx.lineTo(tx - Math.cos(h + 0.6) * q, ty - Math.sin(h + 0.6) * q);
    ctx.closePath();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#0d0a0c";
    ctx.stroke();
    ctx.fillStyle = "#ffe7a6";
    ctx.fill();
    const mid = view.at((a0 + a1) / 2, r, -26 * Math.max(0.8, L.u));
    slip(ctx, host.words.turnHere, clamp(mid.x, 70, L.w - 70), mid.y, { size });
  };

  const drawGround = (ctx) => {
    art.sky.draw(ctx);
    if (sun > 0.01) {
      ctx.globalAlpha = sun;
      art.dawn.draw(ctx);
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.translate(L.moonX, L.moonY + (g.t / DAWN) ** 1.5 * L.h * 0.34);
    ctx.scale(L.moonK, L.moonK);
    ctx.globalAlpha = 1 - sun * 0.7;
    art.moon.draw(ctx);
    ctx.restore();
    art.land.draw(ctx);
    drawFloor(ctx);
  };

  const draw = (ctx) => {
    // While nothing turns, sky and rings are one picture, painted ten times a
    // second for the moon. A turning ring is drawn directly, every frame.
    const still =
      g.rings.every((r) => Math.abs(r.vel) < 0.004) &&
      dip.every((d) => Math.abs(d.v) < 0.1 && Math.abs(d.vel) < 1);
    if (still)
      ground.draw(
        ctx,
        L.w,
        L.h,
        dprOf(),
        Math.floor(host.time * 10),
        drawGround,
      );
    else {
      ground.forget();
      drawGround(ctx);
    }
    drawMarks(ctx);
    drawStanding(ctx);
    drawShots(ctx);
    bits.draw(ctx);
    if (sun > 0.02) {
      // Daylight: warms the colours and leaves the ink black
      ctx.save();
      ctx.globalCompositeOperation = "soft-light";
      ctx.globalAlpha = sun;
      art.daylight.draw(ctx);
      ctx.restore();
    }
    if (host.xray) drawInside(ctx, { host, L, g, view, hand, keys });
    drawHints(ctx);
    drawHud(ctx);
  };

  return { update, draw, resize: build };
};
