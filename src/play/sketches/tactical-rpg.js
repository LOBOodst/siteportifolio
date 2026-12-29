import { clamp, damp, easeInOut, lerp, Spring, TAU } from "../../scene/math";
import { INK } from "../../scene/night/ink";
import { suit } from "../../scene/shapes";
import { FONT, label } from "../lettering";
import {
  createBits,
  createLayer,
  dprOf,
  fill,
  paragraph,
  slip,
} from "../stagecraft";
import { createArt, layoutFor } from "./tactical-rpg/art";
import {
  createBattle,
  height,
  KINDS,
  pathTo,
  planStrike,
  STRIKE,
  spread,
  tileAt,
  xOf,
  yOf,
} from "./tactical-rpg/battle";
import {
  drawCosts,
  drawHeat,
  drawScores,
  drawSearch,
  drawThoughts,
} from "./tactical-rpg/inside";
import { enemyTurn } from "./tactical-rpg/mind";
import {
  createView,
  drawMark,
  drawPiece,
  drawPips,
  drawStop,
  drawThread,
  FAR_TO_NEAR,
  placePips,
} from "./tactical-rpg/view";

/*
  Tactical Turn-Based RPG Engine: a small board with hills.

  tactical-rpg/battle.js   the rules: tiles, action points, Dijkstra, damage
  tactical-rpg/mind.js     the enemy: scores every option, does the best one
  tactical-rpg/art.js      the drawings, painted once
  tactical-rpg/view.js     isometric board: positions, picking, pieces
  tactical-rpg/inside.js   the "see inside" view

  The rules answer a command at once and hand back cues. This file plays the
  cues, hurries when more are waiting, and never makes the player wait for one.
*/

const TALL = { vanguard: 72, arcanist: 88, pawn: 68, bishop: 88 };

export default (host) => {
  const { input } = host;
  const battle = createBattle();
  const bits = createBits(120);
  const floor = createLayer();
  let version = 0; // grows whenever the painted board is out of date
  let L = null;
  let art = null;
  let view = null;
  const cards = {};

  // What the eye sees of each unit. It trails behind the rules.
  const pieces = battle.units.map((unit) => ({
    unit,
    kind: unit.kind,
    hero: unit.side === "hero",
    tall: TALL[unit.kind],
    hp: unit.hp,
    x: xOf(unit.tile),
    y: yOf(unit.tile),
    z: height[unit.tile],
    row: unit.tile, // which tile it is painted with
    sx: 0,
    sy: 0,
    top: 0, // of the pips over it
    up: 0,
    lift: 0,
    push: 0,
    face: unit.side === "hero" ? 1 : -1,
    lean: new Spring(0, 260, 15),
    squash: new Spring(0, 420, 17),
    arm: new Spring(0, 300, 16),
    tip: new Spring(0, 90, 7),
    flare: 0,
    flash: 0,
    gone: 0,
    down: false,
  }));
  const pieceOf = (unit) => pieces[unit.id];

  const floats = Array.from({ length: 8 }, () => ({
    t: 9,
    x: 0,
    y: 0,
    text: "",
    big: false,
  }));
  const bolt = { on: false, x: 0, y: 0, hot: true };

  const cues = [];
  let cue = null;
  let clock = 0;
  let step = 0;
  let freeze = 0;
  let hurry = false;
  let banner = { t: 9, text: "" };
  let after = 0;

  let chosen = battle.units[0];
  let reach = null;
  let wave = 0;
  // Where the player points: a tile, and what a click there would do
  const aim = { tile: -1, keys: false, armed: -1, quiet: false, x: 0, y: 0 };
  let plan = null;
  let passed = false;
  let nudge = 0;

  const pick = (unit) => {
    chosen = unit;
    aim.armed = -1;
    // Say nothing about the tile under the pointer until it moves again
    aim.quiet = !aim.keys;
    aim.x = input.pointer.x;
    aim.y = input.pointer.y;
    reach = spread(battle, unit);
    version += 1;
    wave = 0;
  };
  pick(chosen);

  const build = () => {
    L = layoutFor(host.w, host.h, host.narrow);
    view = createView(L);
    art = createArt(L, dprOf());
    // Small screens get small cards
    const cw = L.small ? Math.min(163, (L.w - 24) / 2) : 216;
    const ch = L.small ? 48 : 66;
    for (const kind of ["vanguard", "arcanist"])
      cards[kind] = { art: art.makeCard(cw, ch, kind), w: cw, h: ch };
    version += 1;
    settle();
  };
  const settle = () => {
    for (const p of pieces) {
      const { x, y } = view.at(p.x, p.y, p.z);
      p.sx = x;
      p.sy = y;
    }
  };

  const burst = (x, y, n, speed, colors, shape, up = 0.5, g = 480) => {
    const u = Math.max(0.55, L.u);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = (0.3 + Math.random() * 0.7) * speed * u;
      bits.add(
        x,
        y,
        Math.cos(a) * s,
        Math.sin(a) * s * 0.6 - speed * up * u,
        g * u,
        (2.2 + Math.random() * 3) * u,
        0.35 + Math.random() * 0.4,
        colors[i % colors.length],
        shape,
        a,
        (Math.random() - 0.5) * 16,
      );
    }
  };
  const pop = (x, y, text, big) => {
    const f = floats.find((it) => it.t > 1) ?? floats[0];
    f.t = 0;
    f.x = x;
    f.y = y;
    f.text = text;
    f.big = big;
  };
  const say = (text) => {
    banner = { t: 0, text };
  };

  /* ------------------------------------------------------------- orders */

  /** What a click on this tile would do for the chosen hero. */
  const read = (tile) => {
    if (tile < 0 || battle.side !== "hero" || !reach) return null;
    const who = battle.unitAt(tile);
    if (who?.side === "hero")
      return who === chosen ? null : { type: "pick", unit: who, tile };
    if (who) {
      const s = planStrike(chosen, who, reach);
      if (!s) return { type: "far", unit: who, tile };
      return {
        type: "strike",
        unit: who,
        tile,
        stand: s.tile,
        cost: s.total,
        harm: s.harm,
        high: s.harm > KINDS[chosen.kind].harm,
        path: [chosen.tile, ...pathTo(reach, s.tile)],
      };
    }
    if (!reach.stop.includes(tile)) return null;
    return {
      type: "walk",
      tile,
      cost: reach.cost[tile],
      path: [chosen.tile, ...pathTo(reach, tile)],
    };
  };

  const obey = (order) => {
    if (!order) return;
    if (order.type === "pick") {
      pick(order.unit);
      return;
    }
    if (order.type === "far") {
      nudge = 1;
      return;
    }
    const unit = chosen;
    if (order.type === "walk") cues.push(battle.walk(unit, order.tile, reach));
    if (order.type === "strike") {
      if (order.stand !== unit.tile)
        cues.push(battle.walk(unit, order.stand, reach));
      cues.push(battle.strike(unit, order.unit));
    }
    if (battle.winner) return;
    pick(unit);
    if (unit.ap === 0) {
      const mate = battle.alive("hero").find((u) => u.ap > 0);
      if (mate) pick(mate);
      else endTurn();
    }
  };

  const endTurn = () => {
    if (battle.side !== "hero" || battle.winner) return;
    battle.pass();
    passed = true;
    cues.push({ type: "side", text: "foes" });
    cues.push(...enemyTurn(battle));
    if (battle.winner) return;
    battle.pass();
    cues.push({ type: "side", text: "yours" });
  };

  /** True while the enemy's cues are playing: orders wait, a click hurries. */
  const watching = () => passed;

  const button = () => {
    const w = host.narrow ? 134 : 178;
    const h = host.narrow ? 40 : 46;
    return {
      x: L.w - w - (host.narrow ? 8 : 24),
      y: L.h - h - (host.narrow ? 7 : 22),
      w,
      h,
    };
  };
  const inside = (r, p) =>
    p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
  const cardBox = (i) => {
    const { w, h } = cards.vanguard;
    return host.narrow
      ? { x: 8 + i * (w + 8), y: 7, w, h }
      : { x: L.small ? 12 : 20, y: (L.small ? 10 : 18) + i * (h + 8), w, h };
  };

  /**
   * Which tile is meant? Pointing at a piece means its tile. The head of your
   * own piece covers the tile behind it, so there the tile wins if you can go.
   */
  const pointed = (p) => {
    let best = -1;
    let depth = -1;
    let head = false;
    for (const it of pieces) {
      if (it.unit.hp <= 0) continue;
      const dx = Math.abs(p.x - it.sx);
      const dy = (it.sy - p.y) / L.k;
      if (dx > 21 * L.k || dy < -6 || dy > it.tall) continue;
      const d = xOf(it.unit.tile) + yOf(it.unit.tile);
      if (d <= depth) continue;
      depth = d;
      best = it.unit.tile;
      head = it.hero && dy > 42;
    }
    if (best >= 0 && !head) return best;
    const tile = view.pick(p.x, p.y);
    return best >= 0 && !reach.stop.includes(tile) ? best : tile;
  };

  const handle = () => {
    const p = input.pointer;
    if (watching()) {
      if (p.pressed || input.pressed("Space", "Enter")) hurry = true;
      plan = null;
      return;
    }
    if (battle.winner) {
      plan = null;
      return;
    }
    const overUi =
      p.over &&
      (inside(button(), p) || inside(cardBox(0), p) || inside(cardBox(1), p));
    if (p.pressed) {
      aim.keys = false;
      if (inside(button(), p)) {
        endTurn();
        return;
      }
      for (let i = 0; i < 2; i++)
        if (inside(cardBox(i), p) && battle.units[i].hp > 0) {
          pick(battle.units[i]);
          return;
        }
    }
    if (!aim.keys) {
      if (p.touch) {
        // Touch has no hover: the first tap shows the plan, the second does it.
        if (p.pressed) {
          const t = pointed(p);
          const order = read(t);
          if (order && (order.type === "pick" || t === aim.armed)) {
            obey(order);
            aim.armed = -1;
            aim.tile = -1;
          } else {
            aim.armed = order && order.type !== "far" ? t : -1;
            aim.tile = t;
          }
        }
      } else {
        aim.tile = p.over && !overUi ? pointed(p) : -1;
        if (p.pressed) obey(read(aim.tile));
      }
    }

    // Keyboard: a cursor on the board
    let dx = 0;
    let dy = 0;
    if (input.pressed("ArrowRight", "KeyD")) dx = 1;
    else if (input.pressed("ArrowLeft", "KeyA")) dx = -1;
    else if (input.pressed("ArrowDown", "KeyS")) dy = 1;
    else if (input.pressed("ArrowUp", "KeyW")) dy = -1;
    if (dx || dy) {
      const at = aim.keys && aim.tile >= 0 ? aim.tile : chosen.tile;
      const n = tileAt(xOf(at) + dx, yOf(at) + dy);
      aim.tile = n < 0 ? at : n;
      aim.keys = true;
    }
    if (input.pressed("Space", "Enter")) {
      if (aim.keys) obey(read(aim.tile));
      else {
        aim.keys = true;
        aim.tile = chosen.tile;
      }
    }
    if (input.pressed("KeyQ")) {
      const mate = battle.alive("hero").find((u) => u !== chosen);
      if (mate) pick(mate);
    }
    if (input.pressed("KeyE")) endTurn();
    if (aim.quiet && Math.hypot(p.x - aim.x, p.y - aim.y) > 5)
      aim.quiet = false;
    plan =
      battle.side === "hero" && !passed && !aim.quiet ? read(aim.tile) : null;
  };

  /* --------------------------------------------------------------- cues */

  const lookAt = (p, tx, ty) => {
    const d = tx - ty - (p.x - p.y);
    if (Math.abs(d) > 0.01) p.face = d > 0 ? 1 : -1;
  };

  const hurt = (c) => {
    const p = pieceOf(c.target);
    p.hp = c.left;
    p.flash = 0.7;
    p.squash.kick(6);
    const from = pieceOf(c.unit);
    const side = Math.sign(p.sx - from.sx) || 1;
    p.lean.kick(side * p.face * 5);
    const y = p.sy - p.tall * 0.55 * L.k;
    pop(p.sx, p.sy - (p.tall + 26) * L.k, `-${c.harm}`, c.high);
    burst(
      p.sx,
      y,
      c.high ? 16 : 10,
      210,
      p.hero ? ["#e2574f", "#e8dcbd"] : ["#cbb2e0", "#80619a", "#fff4cf"],
      0,
      0.4,
    );
    burst(p.sx, y, 6, 240, ["#fff4cf"], 2, 0.1, 60);
    freeze = c.dead ? 7 : c.high ? 6 : 4;
    host.shake(c.dead ? 7 : c.high ? 5 : 3);
    if (c.dead) {
      p.down = true;
      p.tip.t = Math.PI / 2;
      p.tip.kick(2.5);
    }
  };

  /** Advances one cue. Returns true when it is over. */
  const PLAY = {
    side(c, t) {
      if (t === 0) {
        say(host.words[c.text]);
        if (c.text === "yours") {
          passed = false;
          hurry = false;
          const hero = chosen.hp > 0 ? chosen : battle.alive("hero")[0];
          pick(hero);
        }
      }
      return t > (c.text === "yours" ? 0 : 0.45);
    },
    walk(c, t, dt) {
      const p = pieceOf(c.unit);
      const a = step ? c.path[step - 1] : c.start;
      const b = c.path[step];
      if (b === undefined) return true;
      const climb = height[b] - height[a];
      if (t === 0) {
        c.s = 0;
        lookAt(p, xOf(b), yOf(b));
        p.squash.kick(climb > 0 ? 3.4 : 1.6);
      }
      c.s += dt / (climb > 0 ? 0.24 : 0.165);
      const k = clamp(c.s);
      const m = climb > 0 ? clamp((k - 0.16) / 0.84) : k;
      p.x = lerp(xOf(a), xOf(b), m);
      p.y = lerp(yOf(a), yOf(b), m);
      p.z = height[a];
      p.row = xOf(b) + yOf(b) > xOf(a) + yOf(a) ? b : a;
      if (m > 0.5) p.row = xOf(b) + yOf(b) >= xOf(a) + yOf(a) ? b : a;
      // The hop is measured from the lower tile, so it clears the edge
      const rise = climb * (L.hz / L.k);
      p.lift =
        Math.sin(m * Math.PI) * (13 + Math.max(0, climb) * 9) +
        rise * easeInOut(m);
      p.lean.t = 0.1;
      if (k < 1) return false;
      p.row = b;
      p.z = height[b];
      p.lift = 0;
      p.lean.t = 0;
      p.squash.kick(climb < 0 ? 6 : 4);
      const { x, y } = view.tile(b);
      burst(
        x,
        y + 4 * L.u,
        climb < 0 ? 7 : 3,
        80,
        ["#cbbd97", "#8a7f6a"],
        0,
        0.3,
        300,
      );
      step += 1;
      if (step >= c.path.length) return true;
      clock = -dt; // the next step starts from zero
      return false;
    },
    strike(c, t, dt) {
      const p = pieceOf(c.unit);
      const o = pieceOf(c.target);
      const far = KINDS[c.unit.kind].range > 1;
      if (t === 0) {
        lookAt(p, xOf(c.to), yOf(c.to));
        c.hit = false;
      }
      const dx = o.sx - p.sx;
      const WIND = far ? 0.2 : 0.13;
      if (!far) {
        // Wind up, lunge, hold for the hit, come back
        const back = clamp(t / WIND);
        const go = clamp((t - WIND) / 0.075);
        const home = clamp((t - WIND - 0.16) / 0.2);
        const reachOut = (Math.abs(dx) * 0.42) / L.k;
        const push =
          lerp(lerp(0, -9, back), reachOut, go) * (1 - easeInOut(home));
        p.push = push * (Math.sign(dx) || 1);
        p.lean.t = go < 1 ? -0.2 * back : home > 0 ? 0 : 0.34;
        p.arm.t = go < 1 ? -0.9 * back : home > 0 ? 0 : 1.7;
        if (go >= 1 && !c.hit) {
          c.hit = true;
          hurt(c);
        }
        if (t < WIND + 0.4) return false;
        p.push = 0;
        p.lean.t = 0;
        p.arm.t = 0;
        return !c.dead || t > 0.85;
      }
      const FLY = 0.2;
      p.flare = t < WIND ? clamp(t / WIND) : Math.max(0, p.flare - dt * 6);
      p.arm.t = t < WIND ? -0.6 : t < WIND + 0.2 ? 0.7 : 0;
      p.lean.t = t < WIND ? -0.12 : t < WIND + 0.12 ? 0.16 : 0;
      const k = clamp((t - WIND) / FLY);
      bolt.on = k > 0 && k < 1;
      if (bolt.on) {
        const x0 = p.sx + p.face * 18 * L.k;
        const y0 = p.sy - 74 * L.k;
        const y1 = o.sy - o.tall * 0.55 * L.k;
        bolt.x = lerp(x0, o.sx, k);
        bolt.y = lerp(y0, y1, k) - Math.sin(k * Math.PI) * 26 * L.k;
        bolt.hot = c.unit.kind === "arcanist";
        if (Math.random() < 0.8)
          bits.add(
            bolt.x,
            bolt.y,
            (Math.random() - 0.5) * 30,
            -10,
            60,
            3 * Math.max(0.6, L.u),
            0.3,
            bolt.hot ? "#ffb757" : "#cbb2e0",
            1,
            0,
            6,
          );
      }
      if (k >= 1 && !c.hit) {
        c.hit = true;
        bolt.on = false;
        hurt(c);
      }
      if (t < WIND + FLY + 0.24) return false;
      p.arm.t = 0;
      p.lean.t = 0;
      return !c.dead || t > 0.95;
    },
    think(c, t) {
      const p = pieceOf(c.unit);
      if (t === 0) p.squash.kick(3);
      p.lean.t = 0.09 * Math.sin(t * 9);
      c.k = clamp(t / (host.xray ? 2.1 : 0.42));
      if (t < (host.xray ? 2.5 : 0.46)) return false;
      p.lean.t = 0;
      return true;
    },
  };

  const playCues = (dt) => {
    if (freeze > 0) {
      freeze -= 1;
      return;
    }
    if (!cue) {
      if (!cues.length) return;
      cue = cues.shift();
      clock = 0;
      step = 0;
    }
    const rate = hurry ? 3.5 : cues.length && !passed ? 1.8 : 1;
    const d = dt * rate;
    if (PLAY[cue.type](cue, clock, d)) {
      cue = null;
      // Keep going in the same step when a cue takes no time.
      if (cues.length && cues[0].type !== "side") playCues(0);
      return;
    }
    clock += d;
  };

  const update = (dt) => {
    handle();
    playCues(dt);
    // Slower in the inside view, where the spreading is the point
    wave += dt * (host.xray ? 5.5 : 13);
    nudge = Math.max(0, nudge - dt * 3);
    banner.t += dt;
    for (const f of floats) f.t += dt;
    for (const p of pieces) {
      p.lean.step(dt);
      p.squash.step(dt);
      p.arm.step(dt);
      p.tip.step(dt);
      // The table stops the fall
      if (p.tip.v > Math.PI / 2) {
        p.tip.v = Math.PI / 2;
        if (p.tip.vel > 1) {
          const { x, y } = view.at(p.x, p.y, p.z);
          burst(x, y, 6, 90, ["#cbbd97", "#8a7f6a"], 0, 0.4, 300);
        }
        p.tip.vel *= -0.38;
      }
      if (p.down) p.gone += dt * 0.9;
      p.flash = Math.max(0, p.flash - dt * 4);
      const { x, y } = view.at(p.x, p.y, p.z);
      p.sx = damp(p.sx, x, 60, dt);
      p.sy = damp(p.sy, y, 60, dt);
    }
    placePips(L, pieces, dt);
    bits.step(dt);
    if (battle.winner && !cue && !cues.length) {
      after += dt;
      if (after > 1)
        host.finish(
          battle.winner === "hero"
            ? {
                won: true,
                line: fill(
                  battle.turn === 1 ? host.words.wonOne : host.words.won,
                  { n: battle.turn },
                ),
              }
            : { won: false, line: fill(host.words.lost, { n: battle.turn }) },
        );
    }
  };

  /* --------------------------------------------------------------- draw */

  const drawTile = (ctx, t, mine, heat) => {
    const { x, y } = view.tile(t);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(L.u, L.u);
    art.tiles[t].draw(ctx);
    ctx.restore();
    if (mine && reach.stop.includes(t))
      drawStop(ctx, view, t, reach.cost[t], wave, t === aim.tile);
    if (heat) drawHeat(ctx, view, heat, t);
  };

  const drawBoard = (ctx) => {
    const mine = !passed && !battle.winner && chosen.hp > 0;
    const heat = host.xray && cue?.type === "think" ? cue : null;
    // Far to near, each tile with its own light, so tall books hide both
    const key = `${version} ${mine ? Math.min(wave, 7) : "-"} ${aim.tile} ${host.xray} ${heat ? heat.k : "-"} ${passed}`;
    floor.draw(ctx, L.w, L.h, dprOf(), key, (c) => {
      art.table.draw(c);
      for (const t of FAR_TO_NEAR) drawTile(c, t, mine, heat);
      if (host.xray && mine) drawSearch(c, view, reach, wave);
    });
    drawCandle(ctx);
    if (mine) {
      drawMark(ctx, L, view, chosen.tile, "#ffd873", host.time);
      if (plan?.path) drawThread(ctx, view, plan.path, host.time);
      if (plan?.type === "strike")
        drawMark(ctx, L, view, plan.tile, "#f0645b", host.time, 1.1);
      if (aim.keys && aim.tile >= 0) {
        view.diamond(ctx, aim.tile, 0.97);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#f7f3ee";
        ctx.stroke();
      }
    }
    if (cue?.type === "think" && cue.k > 0.7 && cue.options[0].target)
      drawMark(
        ctx,
        L,
        view,
        pieceOf(cue.options[0].target).row,
        "#f0645b",
        host.time,
        1.1,
      );
    if (cue?.type === "think")
      drawMark(ctx, L, view, pieceOf(cue.unit).row, "#cbb2e0", host.time);
  };

  /** Pieces, and again the tall tiles that stand in front of them. */
  const drawPieces = (ctx) => {
    for (const t of FAR_TO_NEAR) {
      for (const p of pieces)
        if (p.row === t && p.gone < 1) drawPiece(ctx, L, art, p, host.time);
      if (!height[t]) continue;
      // Only a tile taller than its surroundings can hide someone
      const hidden = pieces.some(
        (p) =>
          p.gone < 1 &&
          p.row !== t &&
          xOf(p.row) <= xOf(t) &&
          yOf(p.row) <= yOf(t) &&
          xOf(t) - xOf(p.row) <= 1 &&
          yOf(t) - yOf(p.row) <= 1 &&
          height[p.row] < height[t],
      );
      if (!hidden) continue;
      drawTile(
        ctx,
        t,
        !passed && !battle.winner && chosen.hp > 0,
        host.xray && cue?.type === "think" ? cue : null,
      );
    }
    for (const p of pieces) {
      const aimed = plan?.type === "strike" && plan.unit === p.unit;
      drawPips(ctx, L, p, aimed ? plan.harm : 0);
    }
  };

  const drawCards = (ctx) => {
    for (let i = 0; i < 2; i++) {
      const unit = battle.units[i];
      const p = pieces[i];
      const r = cardBox(i);
      const on = unit === chosen && !passed;
      const n = L.small;
      ctx.save();
      ctx.translate(
        r.x + (on && !host.narrow ? 8 : 0),
        r.y + (on && host.narrow ? 3 : 0),
      );
      ctx.globalAlpha = p.hp <= 0 ? 0.4 : 1;
      cards[unit.kind].art.draw(ctx);
      if (!on) {
        ctx.fillStyle = "rgba(20,12,16,.34)";
        ctx.fillRect(1, 2, r.w - 4, r.h - 4);
      }
      // Portrait: the piece itself, cropped
      ctx.save();
      ctx.beginPath();
      ctx.rect(9, 9, r.h - 18, r.h - 18);
      ctx.clip();
      ctx.translate(
        r.h / 2 - 2,
        r.h * (unit.kind === "arcanist" ? 1.32 : 1.24),
      );
      const s = (r.h / 66) * 0.95;
      ctx.scale(s, s);
      art.body[unit.kind].draw(ctx);
      ctx.restore();
      const x = r.h + 3;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#1a1215";
      ctx.font = `700 ${n ? 14 : 17}px ${FONT}`;
      ctx.fillText(host.words[unit.kind], x, n ? 13 : 17);
      const step = n ? 13 : 16;
      const full = KINDS[unit.kind];
      for (let j = 0; j < full.hp; j++)
        suit(
          ctx,
          0,
          x + 6 + j * step,
          n ? 26 : 34,
          n ? 5 : 6.4,
          j < p.hp ? "#9c262a" : "#b5a888",
        );
      const spend = on && plan?.cost ? plan.cost : 0;
      const left = passed ? 0 : unit.ap;
      for (let j = 0; j < full.ap; j++) {
        const paid = j >= left - spend && j < left;
        const beat = paid ? 0.5 + 0.5 * Math.sin(host.time * 9) : 1;
        const cx = x + 6 + j * step;
        const cy = n ? 38 : 51;
        const q = n ? 5.4 : 7;
        ctx.beginPath();
        ctx.moveTo(cx, cy - q);
        ctx.lineTo(cx + q * 0.85, cy);
        ctx.lineTo(cx, cy + q);
        ctx.lineTo(cx - q * 0.85, cy);
        ctx.closePath();
        ctx.fillStyle = j < left ? "#c98a1e" : "#b5a888";
        if (paid) ctx.globalAlpha *= 0.35 + beat * 0.65;
        ctx.fill();
        ctx.globalAlpha = p.hp <= 0 ? 0.4 : 1;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = j < left ? "#1a1215" : "rgba(26,18,21,.4)";
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  const drawButton = (ctx) => {
    const r = button();
    const over =
      input.pointer.over && !input.pointer.touch && inside(r, input.pointer);
    const spent = !passed && !battle.alive("hero").some((u) => u.ap >= STRIKE);
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.globalAlpha = passed ? 0.55 : 1;
    // A brush stroke
    ctx.beginPath();
    ctx.moveTo(3, 5);
    ctx.lineTo(r.w * 0.4, 1);
    ctx.lineTo(r.w - 4, 4);
    ctx.lineTo(r.w - 12, r.h * 0.3);
    ctx.lineTo(r.w, r.h * 0.42);
    ctx.lineTo(r.w - 8, r.h * 0.6);
    ctx.lineTo(r.w - 2, r.h - 5);
    ctx.lineTo(r.w * 0.5, r.h);
    ctx.lineTo(5, r.h - 3);
    ctx.lineTo(0, r.h * 0.5);
    ctx.closePath();
    ctx.fillStyle = passed ? "#4a3640" : over || spent ? "#b53338" : "#9c262a";
    ctx.fill();
    if (spent) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = `rgba(255,216,115,${0.55 + 0.45 * Math.sin(host.time * 6)})`;
      ctx.stroke();
    }
    ctx.restore();
    label(
      ctx,
      passed ? host.words.skip : host.words.end,
      r.x + r.w / 2 - 2,
      r.y + r.h / 2 + 1,
      {
        size: host.narrow ? 15 : 18,
        halo: 0,
        color: "#f7f7f7",
        align: "center",
      },
    );
  };

  const drawWords = (ctx) => {
    const n = host.narrow;
    if (
      plan &&
      (plan.type === "walk" || plan.type === "strike" || plan.type === "far")
    ) {
      const p = view.tile(plan.tile);
      const who = plan.unit ? pieceOf(plan.unit) : null;
      const x = clamp(p.x, 92, L.w - 92);
      const y = who ? who.top - 25 : p.y - (n ? 26 : 34);
      if (plan.type === "far")
        slip(
          ctx,
          chosen.ap < STRIKE ? host.words.broke : host.words.far,
          x + Math.sin(nudge * 20) * nudge * 6,
          y,
          {
            size: n ? 14 : 16,
            fill: "#a59877",
          },
        );
      else {
        const cost = fill(host.words.cost, { c: plan.cost, n: chosen.ap });
        const text =
          plan.type === "strike"
            ? `${fill(host.words.harm, { n: plan.harm })}, ${cost}`
            : cost;
        slip(ctx, text, x, Math.max(n ? 66 : 20, y), { size: n ? 14 : 16 });
      }
    }
    // One line that says what is going on
    const hint = passed
      ? host.words.foes
      : aim.armed >= 0
        ? host.words.again
        : plan?.type === "strike" && plan.high
          ? host.words.high
          : battle.turn === 1 && chosen.ap === KINDS[chosen.kind].ap
            ? host.words.start
            : fill(host.words.turn, { n: battle.turn });
    if (!(n && host.xray && cue?.type === "think"))
      paragraph(ctx, hint, n ? 10 : 26, L.h - (n ? 27 : 45), {
        size: n ? 14 : 18,
        align: "left",
        room: button().x - (n ? 18 : 40),
      });
    for (const f of floats) {
      if (f.t > 1) continue;
      const k = f.t;
      ctx.globalAlpha = clamp((1 - k) * 3);
      const grow = 1 + 0.7 * Math.max(0, 1 - k * 7);
      label(ctx, f.text, f.x, f.y - 26 * (1 - (1 - k) ** 3) * L.k, {
        size: (n ? 22 : f.big ? 40 : 32) * grow,
        color: f.big ? "#ffd873" : "#f7f3ee",
        halo: 6,
        weight: 700,
        align: "center",
        edge: INK,
      });
      ctx.globalAlpha = 1;
    }
    if (banner.t < 1.1) {
      const k = clamp(banner.t / 0.16);
      ctx.globalAlpha = clamp((1.1 - banner.t) * 5) * k;
      slip(ctx, banner.text, L.w / 2 + (1 - k) * -30, n ? 84 : 52, {
        size: n ? 19 : 28,
        pad: 20,
        lean: -0.03,
      });
      ctx.globalAlpha = 1;
    }
  };

  const drawCandle = (ctx) => {
    if (L.narrow) return;
    const { x, y } = L.candle;
    const f = host.reduced
      ? 1
      : 1 + 0.06 * Math.sin(host.time * 9) + 0.04 * Math.sin(host.time * 23);
    ctx.save();
    ctx.translate(x + 0.5, y - 55 * L.u);
    ctx.save();
    ctx.scale(3 * f, 2.6 * f);
    art.glow.draw(ctx);
    ctx.restore();
    ctx.rotate(host.reduced ? 0 : 0.06 * Math.sin(host.time * 3.1));
    ctx.scale(L.k * 1.15, L.k * 1.15 * f);
    art.flame.draw(ctx);
    ctx.restore();
  };

  const draw = (ctx) => {
    drawBoard(ctx);
    drawPieces(ctx);
    if (bolt.on) {
      ctx.save();
      ctx.translate(bolt.x, bolt.y);
      ctx.scale(L.k, L.k);
      if (bolt.hot) {
        art.glow.draw(ctx);
        ctx.translate(0, 12);
        art.flame.draw(ctx);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, TAU);
        ctx.fillStyle = "#cbb2e0";
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = "#0d0a0c";
        ctx.stroke();
      }
      ctx.restore();
    }
    bits.draw(ctx);
    if (host.xray) {
      if (cue?.type === "think") drawScores(ctx, L, view, cue, host.lang);
      else if (!passed && !battle.winner) drawCosts(ctx, L, view, reach, wave);
    }
    drawCards(ctx);
    // On a phone the enemy's list takes the place of the button
    if (!(host.xray && host.narrow && cue?.type === "think")) drawButton(ctx);
    drawWords(ctx);
    if (host.xray && cue?.type === "think")
      drawThoughts(ctx, L, cue, cue.k ?? 0, host);
  };

  build();
  return { update, draw, resize: build };
};
