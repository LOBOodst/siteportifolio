import { clamp, damp, dist, lerp, noise, Spring, TAU } from "./math";

/*
  The objects of the living room as small machines: their state, one step of
  each, what hovering does (`nudge`) and what pressing does (`use`).
  They know nothing about drawing (night/live.js) or about input (engine.js).
*/

export const createState = () => ({
  t: 0,
  dt: 0,
  L: null,
  px: 0,
  py: 0,
  rings: [],
  bubbles: [],
  motifs: [],
  books: [],
  moths: { x: null, y: null },
  letter: new Spring(0, 60, 3.4),
  tank: new Spring(0, 190, 7),
  lamp: { a: 0.05, v: 0, on: true, level: 1, flame: 1, age: 99, wait: 0 },
  candle: { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, k: 0 },
  curtain: { L: cloth(), R: cloth(), sway: new Spring(0, 22, 2.6) },
  tv: {
    imgs: [],
    i: 0,
    img: null,
    tint: "150,170,190",
    burst: 0,
    next: -1,
    hold: 7,
    pan: 0,
    watched: false,
    wag: new Spring(0, 240, 5),
    dial: new Spring(0, 160, 12),
  },
  box: {
    open: false,
    fuse: 0,
    lid: new Spring(0, 210, 10),
    ext: new Spring(0, 130, 5),
    bend: new Spring(0, 19, 1.7),
    crank: 0.6,
    turn: 0,
  },
  clock: {
    swing: 0,
    phase: 0,
    amp: 0.13,
    hour: 0,
    minute: 0,
    wild: 0,
    ding: 0,
    h: new Spring(0, 26, 5.4),
    m: new Spring(0, 30, 5),
  },
  horn: {
    puff: new Spring(0, 260, 15),
    turn: 0,
    crank: 0.4,
    speed: 1.4,
    play: 0,
    beat: 0,
  },
  fish: {
    x: 0,
    y: -110,
    vx: 14,
    vy: 0,
    dir: 1,
    pitch: 0,
    speed: 14,
    beat: 0,
    tx: 20,
    ty: -120,
    wait: 0,
    scared: 0,
  },
});

const LID_OPEN = 2.62;
const FLOP = -2.25; // where the spring hangs once it has fallen over the side

/** Cloth on a rail: the top goes where it is pulled, the hem comes after. */
const cloth = () => {
  const c = new Spring(0, 64, 11);
  c.hem = new Spring(0, 30, 4.6);
  return c;
};

/**
 * `room` is what the machines may ask of the engine:
 * ring(x, y, loud), deal(x, y, angle, speed), changed(), channel(i), ptr, rnd.
 */
export const createThings = (st, room) => {
  const { rnd, ptr } = room;

  /** A point given in an object's own units. */
  const spot = (id, dx, dy) => {
    const it = st.L.items[id];
    return it && { x: it.x + dx * it.k, y: it.y + dy * it.k };
  };

  const bubble = (n) => {
    for (let i = 0; i < n && st.bubbles.length < 30; i++)
      st.bubbles.push({
        x: st.fish.x + st.fish.dir * 22 + rnd() * 10 - 5,
        y: st.fish.y,
        r: 2 + rnd() * 3.4,
        v: 26 + rnd() * 24,
        w: rnd() * 6,
      });
  };

  /* ------------------------------------------------------------------ tv */

  const tune = (i) => {
    const { tv } = st;
    if (tv.burst > 0 || tv.imgs.length < 2) return;
    const n = tv.imgs.length;
    // Skip what has not arrived yet rather than showing a black screen.
    let to = (i + n) % n;
    for (let k = 0; k < n && !tv.imgs[to].complete; k++) to = (to + 1) % n;
    if (to === tv.i) return;
    tv.next = to;
    tv.burst = 1;
    tv.hold = 7;
  };
  const show = (i) => {
    const { tv } = st;
    tv.i = i;
    tv.img = tv.imgs[i];
    tv.tint = averageOf(tv.img) || tv.tint;
    room.channel(i);
  };
  const stepTv = (dt) => {
    const { tv } = st;
    tv.wag.step(dt);
    tv.dial.step(dt);
    tv.pan += dt * 0.32;
    if (tv.burst > 0) {
      tv.burst -= dt * 2.6;
      if (tv.next >= 0 && tv.burst < 0.5) {
        show(tv.next);
        tv.next = -1;
      }
      if (tv.burst < 0) tv.burst = 0;
    } else if (!tv.watched) {
      // Someone looking at a game keeps it on screen.
      tv.hold -= dt;
      if (tv.hold <= 0) tune(tv.i + 1);
    }
  };

  /* ---------------------------------------------------------------- lamp */

  /** The wick takes: a small flame first, and a jolt through the chain. */
  const light = () => {
    const { lamp } = st;
    lamp.on = true;
    lamp.wait = 0;
    lamp.flame = 0.35;
    lamp.v += 0.7;
    room.changed();
  };
  const stepLamp = (dt) => {
    const { lamp, candle: c } = st;
    if (lamp.wait > 0) {
      lamp.wait -= dt;
      if (lamp.wait <= 0) light();
    }
    lamp.v +=
      (-Math.sin(lamp.a) * 11 - lamp.v * 0.5 + 0.12 * noise(st.t * 0.5)) * dt;
    lamp.a = clamp(lamp.a + lamp.v * dt, -0.95, 0.95);
    if (lamp.on && !lamp.wait) {
      lamp.age = 99;
      lamp.flame = damp(lamp.flame, 1, 5, dt);
      // The light climbs behind the flame, in two breaths.
      const catching = 0.12 * Math.sin(st.t * 21) * (1 - lamp.level);
      lamp.level = damp(lamp.level, 1 + catching, 3.4, dt);
      if (lamp.level > 0.995) lamp.level = 1;
    } else {
      lamp.age += dt;
      lamp.flame = damp(lamp.flame, 0, 13, dt);
      lamp.level = damp(lamp.level, 0, 7, dt);
      if (lamp.level < 0.004) lamp.level = 0;
    }
    c.k = damp(c.k, lamp.on ? 0 : 1, lamp.on ? 7 : 3.2, dt);
    if (c.k < 0.004) c.k = 0;
    c.vx += ((c.tx - c.x) * 190 - c.vx * 21) * dt;
    c.vy += ((c.ty - c.y) * 190 - c.vy * 21) * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  };

  /* --------------------------------------------------------------- clock */

  const strike = (life = 1) => {
    st.clock.ding = life;
    const p = spot("clock", 0, -388);
    if (p) room.ring(p.x, p.y, 0.42);
  };
  const readClock = () => {
    const c = st.clock;
    const d = new Date();
    const min = d.getMinutes() + d.getSeconds() / 60;
    c.minute = (min / 60) * TAU + c.m.v;
    c.hour = (((d.getHours() % 12) + min / 60) / 12) * TAU + c.h.v;
  };
  const stepClock = (dt) => {
    const c = st.clock;
    c.ding = Math.max(0, c.ding - dt * 1.7);
    if (c.wild > 0) {
      // Out of its mind: minutes race ahead, hours run back.
      c.wild -= dt;
      const rush =
        30 * Math.min(1, (1.7 - c.wild) * 3) * clamp(c.wild * 2, 0.3, 1);
      c.m.vel = rush;
      c.h.vel = -rush * 0.36;
      c.m.v += c.m.vel * dt;
      c.h.v += c.h.vel * dt;
      c.amp = damp(c.amp, 0.5, 4, dt);
      if (c.wild <= 0) {
        // Back to now: on to the next whole turn, past it, and settle.
        c.m.t = Math.ceil(c.m.v / TAU + 0.35) * TAU;
        c.h.t = Math.floor(c.h.v / TAU - 0.1) * TAU;
        strike();
      }
    } else {
      c.m.step(dt);
      c.h.step(dt);
      c.amp = damp(c.amp, 0.13, 0.8, dt);
    }
    // The bob keeps its place in the swing while the swing widens.
    c.phase += dt * Math.PI * (1 + clamp(c.amp - 0.2, 0, 0.3) * 3);
    c.swing = Math.sin(c.phase) * c.amp;
    readClock();
  };

  /* ---------------------------------------------------------- gramophone */

  const stepHorn = (dt) => {
    const h = st.horn;
    h.puff.step(dt);
    if (h.play > 0) {
      h.play -= dt;
      h.beat -= dt;
      if (h.beat <= 0) {
        h.beat = 0.52;
        h.puff.kick(13);
        const p = spot("horn", -42, -150);
        room.ring(p.x, p.y, 0.72);
      }
    }
    h.speed = damp(h.speed, h.play > 0 ? 10 : 1.4, h.play > 0 ? 4 : 1.1, dt);
    h.turn += h.speed * dt;
    h.crank += Math.max(0, h.speed - 1.6) * 0.9 * dt;
  };

  /* ----------------------------------------------------- jack in the box */

  const pop = () => {
    const { box } = st;
    box.open = true;
    box.lid.t = LID_OPEN;
    box.lid.kick(26);
    box.ext.c = 5;
    box.ext.t = 1;
    box.ext.kick(17);
    // Straight up first; then the hand of cards is too heavy and it flops.
    box.bend.t = FLOP;
    box.bend.kick(3.4);
    const p = spot("box", 0, -56);
    room.ring(p.x, p.y - 30 * st.L.s, 0.4);
    for (let i = 0; i < 9; i++)
      room.deal(
        p.x + (rnd() - 0.5) * 30 * st.L.s,
        p.y - 14 * st.L.s,
        -Math.PI / 2 + (i / 8 - 0.5) * 2.1 + (rnd() - 0.5) * 0.3,
        620 + rnd() * 420,
      );
  };
  const stepBox = (dt) => {
    const { box } = st;
    if (box.fuse > 0) {
      // Winding: slow, faster, then the catch lets go.
      box.fuse -= dt;
      box.crank += lerp(22, 7, box.fuse / 0.6) * dt;
      box.lid.kick(noise(st.t * 30) * 14 * dt);
      if (box.fuse <= 0) pop();
    }
    box.crank += box.turn * dt;
    box.turn = damp(box.turn, 0, 5, dt);
    box.ext.step(dt);
    box.bend.step(dt);
    // The lid waits for the spring to be back inside.
    if (!box.open && box.ext.v < 0.16 && box.lid.t !== 0) {
      box.lid.t = 0;
      box.lid.kick(-9);
    }
    box.lid.step(dt);
    if (box.lid.v < 0) {
      box.lid.v = 0;
      box.lid.vel *= -0.35;
    }
    if (box.ext.v < 0) {
      box.ext.v = 0;
      box.ext.vel = 0;
    }
  };

  /* ---------------------------------------------------------------- fish */

  const dart = (away) => {
    const f = st.fish;
    f.vx = away * 330;
    f.vy = (rnd() - 0.5) * 160;
    f.scared = 1.5;
    f.wait = 0;
    bubble(9);
  };
  const stepFish = (dt) => {
    const f = st.fish;
    const it = st.L.items.tank;
    const hx = (ptr.x - it.x) / it.k;
    const hy = (ptr.y - it.y) / it.k;
    const near = ptr.active && Math.hypot(hx, hy + 110) < 300;
    f.scared = Math.max(0, f.scared - dt);
    f.wait -= dt;
    if (near && f.scared < 0.2) {
      // Comes to the glass and turns to whatever is out there.
      f.tx = clamp(hx * 0.3, -26, 26);
      f.ty = clamp(-118 + (hy + 118) * 0.24, -156, -80);
    } else if (f.wait <= 0) {
      f.wait = f.scared > 0 ? 0.28 : 1.2 + rnd() * 2.4;
      f.tx = -34 + rnd() * 68;
      f.ty = -160 + rnd() * 84;
      if (rnd() < 0.4) bubble(2);
    }
    const hurry = 1 + f.scared * 3.4;
    const top = 60 * hurry;
    f.vx +=
      (clamp((f.tx - f.x) * 1.7 * hurry, -top, top) - f.vx) * dt * 2.2 * hurry;
    f.vy +=
      (clamp((f.ty - f.y) * 1.4 * hurry, -top / 2, top / 2) - f.vy) *
      dt *
      2 *
      hurry;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (Math.abs(f.x) > 36) {
      f.x = clamp(f.x, -36, 36);
      f.vx *= -0.7;
    }
    f.y = clamp(f.y, -162, -78);
    f.speed = Math.hypot(f.vx, f.vy);
    f.beat += (5 + f.speed * 0.11) * dt;
    const face =
      near && f.scared <= 0 && Math.abs(hx - f.x) > 6
        ? Math.sign(hx - f.x)
        : Math.abs(f.vx) > 5
          ? Math.sign(f.vx)
          : Math.sign(f.dir) || 1;
    f.dir = damp(f.dir, face, 10, dt);
    const look = near
      ? clamp((hy - f.y) / 200, -0.5, 0.5)
      : clamp(f.vy / 60, -0.5, 0.5);
    f.pitch = damp(f.pitch, look * 0.8, 6, dt);
    st.tank.step(dt);
    for (let i = st.bubbles.length - 1; i >= 0; i--) {
      const b = st.bubbles[i];
      b.y -= b.v * dt;
      b.x += Math.sin(st.t * 5 + b.w) * 9 * dt;
      if (b.y < -176) st.bubbles.splice(i, 1);
    }
  };

  /* ------------------------------------------------- books and wallpaper */

  const stepBooks = (dt) => {
    const it = st.L.items.shelf;
    if (!it) return;
    const over =
      ptr.active &&
      ptr.fine &&
      Math.abs(ptr.x - it.x) < 110 * it.k &&
      ptr.y < it.y &&
      ptr.y > it.y - 520 * it.k;
    for (const b of st.books) {
      let tilt = 0;
      let out = 0;
      if (over && Math.abs(ptr.y - b.at.y) < 46 * it.k) {
        const d = (ptr.x - b.at.x) / it.k;
        const n = clamp(1 - Math.abs(d) / 34);
        // The one under the finger tips out, its neighbours lean aside.
        out = clamp(1.25 - Math.abs(d) / 11);
        tilt = -Math.sign(d || 1) * n * (1 - out * 0.7) * 0.2;
      }
      b.tilt.t = tilt;
      b.out.t = out;
      const quiet =
        !tilt &&
        !out &&
        Math.abs(b.tilt.v) + Math.abs(b.out.v) < 0.001 &&
        Math.abs(b.tilt.vel) + Math.abs(b.out.vel) < 0.01;
      if (quiet) continue;
      b.tilt.step(dt);
      b.out.step(dt);
    }
  };
  /** Knocks the shelf: every book jumps, the wave runs from `x`. */
  const rattle = (x, power) => {
    const it = st.L.items.shelf;
    for (const b of st.books) {
      const d = (b.at.x - x) / (120 * it.k);
      b.tilt.kick(
        (Math.sign(d) || 1) *
          power *
          (1.1 - clamp(Math.abs(d))) *
          (0.6 + rnd() * 0.6),
      );
      b.out.kick(power * rnd() * 1.2);
    }
  };
  const stepMotifs = (dt) => {
    st.motifs.forEach((m, i) => {
      const at = st.L.motifs[i];
      const d = ptr.active ? dist(ptr.x, ptr.y, at.x, at.y) : 1e4;
      const n = clamp(1.3 - d / (130 * st.L.s));
      // Opens with the hand, waits a moment, then folds.
      m.wait = n > 0.35 ? 0.5 : m.wait - dt;
      m.t = n > 0.35 ? clamp(n * 1.1) : m.wait > 0 ? m.t : 0;
      if (m.t === 0 && Math.abs(m.v) < 0.004 && Math.abs(m.vel) < 0.02) return;
      m.step(dt);
    });
  };

  /* ------------------------------------------------------------ curtains */

  const draw = (to) => {
    for (const side of ["L", "R"]) st.curtain[side].t = to;
    st.curtain.sway.kick(to ? 0.5 : -0.5);
    room.changed();
  };
  const stepCurtains = (dt) => {
    const { curtain } = st;
    curtain.sway.t = 0.16 * noise(st.t * 0.3) + 0.08;
    curtain.sway.step(dt);
    for (const side of ["L", "R"]) {
      const c = curtain[side];
      c.step(dt);
      c.hem.t = c.v;
      c.hem.step(dt);
    }
  };

  /* ------------------------------------------------------- the interface */

  const uses = {
    lantern() {
      const { lamp } = st;
      if (lamp.wait || !lamp.on) {
        light();
        return;
      }
      lamp.on = false;
      lamp.v += 1.5;
      lamp.age = 0;
      room.changed();
    },
    window() {
      draw(st.curtain.L.t + st.curtain.R.t > 0.9 ? 0 : 1);
    },
    clock() {
      const c = st.clock;
      c.m.v %= TAU;
      c.h.v %= TAU;
      c.wild = 1.7;
      strike();
    },
    horn() {
      st.horn.play = 2.2;
      st.horn.beat = 0.12;
    },
    tank() {
      const p = st.L.items.tank;
      const away = ptr.active && ptr.x > p.x + st.fish.x * p.k ? -1 : 1;
      dart(away);
      st.tank.kick(away * 0.35);
    },
    box() {
      const { box } = st;
      if (box.open) {
        box.open = false;
        box.ext.t = 0;
        box.ext.c = 17;
        box.bend.t = 0;
        box.turn = -16;
      } else if (box.fuse <= 0) box.fuse = 0.6;
      room.changed();
    },
    dial() {
      const { tv } = st;
      tv.dial.t += TAU / 8;
      tv.wag.kick(1.2);
      tune(tv.i + 1);
    },
  };

  const nudges = {
    letter: () => st.letter.kick(2.6),
    tv: () => st.tv.wag.kick(1.5),
    dial: () => st.tv.dial.kick(5),
    clock() {
      st.clock.amp = Math.min(0.18, st.clock.amp + 0.05);
      st.clock.m.kick(1.6);
    },
    horn() {
      st.horn.puff.kick(5);
      st.horn.speed += 3;
    },
    tank: () => bubble(3),
    window: () => st.curtain.sway.kick(0.8),
    box() {
      st.box.turn += 7;
      if (st.box.open) st.box.bend.kick(1.6);
      else st.box.lid.kick(3.6);
    },
    lantern() {
      st.lamp.v += 1.1;
    },
    shelf() {
      const it = st.L.items.shelf;
      if (!ptr.active) rattle(it.x - 90 * it.k, 1.2);
    },
  };

  /** What each thing does when sound or the ball reaches it. */
  const struck = {
    lantern: (d) => {
      st.lamp.v += d * 2.4;
    },
    curtain: (d) => st.curtain.sway.kick(d * 5),
    letter: (d) => st.letter.kick(d * 3.6),
    clock(_d, p) {
      st.clock.amp = Math.min(0.4, st.clock.amp + p * 0.22);
      st.clock.m.kick(p * 3);
    },
    tv(d, p) {
      st.tv.wag.kick(d * 4);
      if (p > 0.45 && st.tv.burst <= 0) {
        // Loses the picture for a moment, not the channel.
        st.tv.burst = 0.7;
      }
    },
    tank(d, p) {
      st.tank.kick(d * 0.5);
      if (p > 0.25) dart(Math.sign(d) || 1);
    },
    horn(_d, p) {
      st.horn.puff.kick(p * 11);
      st.horn.speed += p * 8;
    },
    box(d) {
      if (st.box.open) st.box.bend.kick(d * 7);
      else st.box.lid.kick(Math.abs(d) * 6);
    },
    shelf: (_d, p) =>
      st.L.items.shelf && rattle(st.L.items.shelf.x - 90, p * 1.8),
  };

  return {
    spot,
    struck,
    strike,
    nudge: (id) => nudges[id]?.(),
    use: (id) => uses[id]?.(),
    tune,
    show,
    /** Starts with the candle out; it lights itself after `wait` seconds. */
    kindle(wait) {
      Object.assign(st.lamp, { level: 0, flame: 0, wait });
      room.changed();
    },
    step(dt) {
      stepLamp(dt);
      stepCurtains(dt);
      st.letter.step(dt);
      stepClock(dt);
      stepHorn(dt);
      stepBox(dt);
      stepTv(dt);
      stepFish(dt);
      stepBooks(dt);
      stepMotifs(dt);
    },
    /** No animation wanted: everything jumps to where it was going. */
    settle() {
      const { lamp, box, curtain, tv, candle } = st;
      lamp.level = lamp.on ? 1 : 0;
      lamp.flame = lamp.level;
      lamp.age = 99;
      lamp.v = 0;
      candle.k = lamp.on ? 0 : 1;
      candle.x = candle.tx;
      candle.y = candle.ty;
      if (box.fuse > 0) {
        box.fuse = 0;
        box.open = true;
      }
      box.ext.set(box.open ? 1 : 0);
      box.lid.set(box.open ? LID_OPEN : 0);
      box.bend.set(box.open ? FLOP : 0);
      for (const side of ["L", "R"]) {
        curtain[side].set(curtain[side].t);
        curtain[side].hem.set(curtain[side].t);
      }
      curtain.sway.set(0.08);
      tv.dial.set(tv.dial.t);
      tv.wag.set(0);
      tv.burst = 0;
      if (tv.next >= 0) show(tv.next);
      tv.next = -1;
      st.clock.amp = 0.13;
      st.clock.swing = 0.1;
      readClock();
    },
  };
};

/** Average colour of a picture, for the light it throws into the room. */
const averageOf = (img) => {
  if (!img?.complete || !img.naturalWidth) return null;
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 4;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 4, 4);
  let d;
  try {
    d = ctx.getImageData(0, 0, 4, 4).data;
  } catch {
    // Pictures from another site can be shown but not read: keep the last light.
    return null;
  }
  const sum = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4)
    for (let j = 0; j < 3; j++) sum[j] += d[i + j] / 16;
  // Dim pictures still light the room: keep the hue, lift the level.
  const k = 190 / Math.max(60, ...sum);
  return sum.map((v) => Math.round(Math.min(255, v * k))).join();
};
