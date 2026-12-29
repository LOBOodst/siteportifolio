import { whenNear } from "../utils/near";
import { inSlices } from "../utils/quiet";
import { createBall, stepBall } from "./ball";
import { createCards } from "./cards";
import { boxOf, computeLayout } from "./layout";
import { clamp, damp, dist, lerp, rng, Spring } from "./math";
import { flameOf } from "./night/room";
import { createState, createThings } from "./things";

/*
  Runs the living room. Canvases, bottom to top:

    out    what the window looks onto (small, behind a hole in the wall)
    room   the room itself, painted once per size, lamp out
    warm   the part the lamp reaches, lamp lit; its opacity is the lamp
    moon   the lit patch of floor, redrawn only while a curtain moves
    shade  shadows and the beam, a third of the size: soft things can be small
    live   everything that moves
    front  things close to the viewer, drifts with the pointer

  Painting takes a few hundred milliseconds, so it runs in short slices on a
  fresh set of canvases. Until the first one is finished the house is unlit;
  then the room comes up out of the dark and the lantern lights itself.
  While the visitor is storeys away, the two big layers that are quick to draw
  (live, front) are emptied.
  The machines live in things.js, `style` (night/live.js) knows how to draw.
*/

const FRONT_MARGIN = 30;
const OUT_W = 330;
const OUT_H = 520;
const SOFT = 1 / 3; // pixels per room pixel in the shade layer
const FADE = 420; // ms the first room takes to come out of the dark
const DUSK = 0.3; // seconds the finished room stays dark before the wick takes
const SLOW = 38; // ms a frame; above this the moving layer gets fewer pixels

export const createRoom = ({
  root,
  stage,
  style,
  reduced,
  onReady,
  onChange,
  onChannel,
  onBall,
}) => {
  const rnd = rng(21);
  const st = createState();
  const ball = createBall();
  st.ball = ball;
  const deck = createCards(rnd, style.faces);
  st.cards = deck.pool;

  let L = null;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let visible = true;
  let near = true;
  let alive = true;
  let set = null; // the canvases on screen and their sprites
  let unlit = null; // the dark house shown until the first painting is done
  let cancel = () => {};
  let world = { x0: 0, x1: 0, y0: 0, solids: [], zones: [] };
  let drag = null;
  let dragEnded = -1e4;
  let fine = 1; // sharpness of the moving layer, less on a slow machine
  let pace = 16;

  const ptr = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    at: 0,
    active: false,
    fine: true, // a mouse or pen, something that can hover
  };

  /* ------------------------------------------------------------ canvases */

  const layer = (el, x, y, w, h, res = dpr) => {
    const c = document.createElement("canvas");
    c.width = Math.round(w * res);
    c.height = Math.round(h * res);
    c.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    el.append(c);
    const ctx = c.getContext("2d");
    ctx.setTransform(res, 0, 0, res, -x * res, -y * res);
    return ctx;
  };

  const sharp = () => Math.max(1, dpr * fine);
  /** Sheds pixels, once or twice, when frames keep coming late. */
  const keepPace = (ms) => {
    if (ms > 160) return; // a pause, not a slow frame
    pace = lerp(pace, ms, 0.03);
    if (pace < SLOW || sharp() <= 1) return;
    fine *= 0.7;
    pace = 16;
    fillLive();
  };

  const fillLive = () => {
    const { canvas } = set.live;
    canvas.width = Math.round(L.W * sharp());
    canvas.height = Math.round(L.H * sharp());
  };
  const fillFront = () => {
    if (!L.wide) return;
    const ctx = set.front;
    ctx.canvas.width = Math.round((L.W + FRONT_MARGIN * 2) * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, FRONT_MARGIN * dpr, 0);
    style.paintFront(ctx, L);
  };
  /** False while a new layout is being painted and the old set is on show. */
  const fits = () => set?.L === L;
  const onNear = (is) => {
    near = is;
    if (!set) return;
    if (near) {
      if (!fits()) return; // the new set comes with all its layers
      fillLive();
      fillFront();
      render();
    } else {
      set.live.canvas.width = 0;
      set.front.canvas.width = 0;
    }
  };

  const showUnlit = () => {
    const first = !unlit;
    unlit?.remove();
    unlit = document.createElement("div");
    style.paintUnlit(layer(unlit, 0, 0, L.W, L.H), L);
    stage.append(unlit);
    if (first && !reduced) unlit.animate({ opacity: [0, 1] }, 180);
  };

  /** Paints a whole new set of canvases for the current layout. */
  function* build() {
    const el = document.createElement("div");
    el.className = "room-set";
    // Already in the page, only invisible: that way the browser turns each
    // slice into pixels as it comes, instead of all of them at the end.
    el.style.opacity = "0";
    stage.append(el);
    const win = L.items.window;
    const out = layer(
      el,
      win.x - (OUT_W / 2) * win.k,
      win.y - (OUT_H - 40) * win.k,
      OUT_W * win.k,
      OUT_H * win.k,
    );
    const room = layer(el, 0, 0, L.W, L.H);
    const f = flameOf(L);
    const x0 = Math.round(Math.max(L.left + 3, f.x - f.r));
    const x1 = Math.round(Math.min(L.right - 3, f.x + f.r));
    const y1 = Math.round(Math.min(L.front, f.y + f.r));
    const box = { x: x0, y: 0, w: x1 - x0, h: y1 };
    const warm = layer(el, box.x, box.y, box.w, box.h);
    yield* style.paintRoom(room, L, warm, box);
    const mb = style.moonBox(L);
    const moon = layer(el, mb.x, mb.y, mb.w, mb.h);
    const shade = layer(el, 0, 0, L.W, L.H, SOFT);
    const live = layer(el, 0, 0, L.W, L.H, sharp());
    // Nothing hangs that close on a phone.
    const front = layer(
      el,
      -FRONT_MARGIN,
      0,
      L.wide ? L.W + FRONT_MARGIN * 2 : 1,
      L.wide ? L.H : 1,
    );
    front.canvas.style.willChange = "transform";
    style.paintFront(front, L);
    yield;
    const sprites = yield* style.createSprites(L, dpr, room.canvas);
    return {
      L,
      el,
      out,
      warm: warm.canvas,
      moon,
      shade,
      live,
      front,
      sprites,
    };
  }

  const swap = (next) => {
    const first = !set;
    const old = set?.el || unlit;
    set = next;
    st.books = set.sprites.books.map((b, i) =>
      Object.assign(st.books[i] || {}, {
        at: b.at,
        tilt: st.books[i]?.tilt || new Spring(0, 190, 9),
        out: st.books[i]?.out || new Spring(0, 160, 13),
      }),
    );
    if (reduced) things.settle();
    else if (first) things.kindle(DUSK);
    render();
    set.el.style.opacity = "";
    performance.mark?.("room-ready");
    unlit = null;
    if (first && !reduced) set.el.animate({ opacity: [0, 1] }, FADE);
    if (!near) onNear(false);
    // The old one stays underneath until the new one is surely on screen.
    setTimeout(() => old.remove(), FADE);
    onReady?.(L);
    onBall?.(ball.x, ball.y);
    wake();
  };

  /* -------------------------------------------------------------- layout */

  const layout = (next) => {
    const b = root.getBoundingClientRect();
    const W = Math.round(b.width);
    const H = Math.round(b.height);
    if (!W || !H) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    L = computeLayout({ W, H, ...next });
    // Until the new painting is ready the old one stays, frozen.
    pause();
    cancel();
    for (const el of [...stage.children])
      if (el !== set?.el && el !== unlit) el.remove();
    if (!set) showUnlit();
    performance.mark?.("room-start");
    cancel = inSlices(build(), swap, true);

    st.L = L;
    st.motifs = L.motifs.map(() => {
      const m = new Spring(0, 150, 11);
      m.wait = 0;
      return m;
    });
    st.moths.x = null;
    st.moths.y = null;
    placeBall();
    for (const c of deck.pool) c.on = false;
    const c = st.candle;
    if (!ptr.at) {
      c.tx = L.rug.x - L.rug.rx * 0.3;
      c.ty = L.front - 40 * L.s;
      c.x = c.tx;
      c.y = c.ty;
    }
  };

  const placeBall = () => {
    const { walk, items, s } = L;
    const f = ball.placed
      ? clamp((ball.x - walk.min) / (walk.max - walk.min))
      : (walk.home ?? 0.82);
    ball.k = walk.k;
    ball.r = style.ballRadius * ball.k;
    ball.floor = walk.y + 16 * s;
    ball.x = lerp(walk.min, walk.max, f);
    ball.y = ball.floor - ball.r;
    ball.vx = 0;
    ball.vy = 0;
    ball.placed = true;

    const { tank, horn, window: win, tv, letter, shelf, clock, box } = items;
    const solid = (id, it, x0, y0, x1, y1) => ({
      id,
      x0: it.x + x0 * it.k,
      y0: it.y + y0 * it.k,
      x1: it.x + x1 * it.k,
      y1: it.y + y1 * it.k,
      bounce: 0.5,
    });
    const round = (id, it, x, y, r) => ({
      id,
      x: it.x + x * it.k,
      y: it.y + y * it.k,
      r: r * it.k,
      bounce: 0.72,
    });
    const zone = (id, b, give) => ({ id, ...b, give });
    world = {
      x0: L.left + 2,
      x1: L.right - 2,
      y0: L.top + 14 * s,
      solids: [
        solid("tank", tank, -66, -58, 66, 8),
        round("tank", tank, 0, -122, 64),
        solid("horn", horn, -60, -58, 60, 6),
        round("horn", horn, -46, -152, 40),
      ],
      zones: [
        zone("tv", { ...boxOf(tv), h: 200 * tv.k }, -0.35),
        zone("box", boxOf(box), 0.6),
        zone("letter", boxOf(letter), 0.7),
        // Cloth swallows a throw.
        zone(
          "curtain",
          {
            x: win.x - 150 * win.k,
            y: win.y - 450 * win.k,
            w: 300 * win.k,
            h: 400 * win.k,
          },
          0.55,
        ),
        shelf && zone("shelf", boxOf(shelf), -0.4),
        clock && zone("clock", { ...boxOf(clock), h: 190 * clock.k }, -0.4),
      ].filter(Boolean),
    };
  };

  /* --------------------------------------------------------------- sound */

  const ring = (x, y, loud) => {
    if (!L) return;
    const R = (150 + 330 * loud) * L.s * (L.wide ? 1 : 1.15);
    st.rings.push({
      x,
      y,
      r: reduced ? R * 0.35 : 6,
      R,
      loud: 0.45 + loud * 0.5,
      seed: Math.floor(rnd() * 1000),
      hit: new Set(),
    });
    if (st.rings.length > 7) st.rings.shift();
    if (reduced)
      setTimeout(() => {
        st.rings.length = 0;
        once();
      }, 700);
  };

  // Where each thing stands, for sound to reach it.
  const EARS = [
    ["lantern", "lantern", 0, 140],
    ["curtain", "window", 0, -260],
    ["letter", "letter", 0, 0],
    ["clock", "clock", 0, -300],
    ["tv", "tv", -20, -260],
    ["tank", "tank", 0, -110],
    ["horn", "horn", -20, -130],
    ["box", "box", 0, -30],
    ["shelf", "shelf", 0, -270],
  ];

  /** Sound pushes on whatever it passes, once. */
  const shove = (n) => {
    const reach = (id, x, y, fn) => {
      if (n.hit.has(id)) return;
      if (dist(n.x, n.y, x, y) > n.r) return;
      n.hit.add(id);
      const power = clamp(1 - n.r / n.R) * n.loud;
      if (n.r > 12) fn((Math.sign(x - n.x) || 1) * power, power);
    };
    for (const [id, item, dx, dy] of EARS) {
      const p = things.spot(item, dx, dy);
      if (p) reach(id, p.x, p.y, things.struck[id]);
    }
    if (!ball.held)
      reach("ball", ball.x, ball.y, (d, p) => {
        ball.vx += d * 420 * L.s;
        ball.vy -= 420 * p * L.s;
      });
    // Paper rides the edge of the ring.
    if (n.r > 40) deck.gust(n.x, n.y, n.r, 60 * n.loud * (1 - n.r / n.R));
  };

  /** The ball reached something. */
  const onHit = (id, speed, vx) => {
    const power = clamp(speed / (1300 * L.s), 0.15, 1);
    const d = Math.sign(vx) * power;
    if (id === "floor" || id === "side") {
      if (speed > 420 * L.s)
        deck.gust(ball.x, ball.floor, 90 * L.s, 220 * power);
      return;
    }
    if (id === "clock") things.strike(0.6 + power * 0.4);
    if (id === "tv" && power > 0.3) st.tv.burst = Math.max(st.tv.burst, 0.9);
    if (id === "box" && !st.box.open && power > 0.3) things.use("box");
    things.struck[id]?.(d * 1.3, power);
  };

  /* ---------------------------------------------------------- simulation */

  const simulate = (dt) => {
    st.t += dt;
    st.dt = dt;
    const tx = ptr.active ? clamp((ptr.x / L.W) * 2 - 1, -1, 1) : 0;
    const ty = ptr.active ? clamp((ptr.y / L.H) * 2 - 1, -1, 1) : 0;
    st.px = damp(st.px, tx, 3, dt);
    st.py = damp(st.py, ty, 3, dt);
    ptr.vx = damp(ptr.vx, 0, 9, dt);
    ptr.vy = damp(ptr.vy, 0, 9, dt);

    for (let i = st.rings.length - 1; i >= 0; i--) {
      const n = st.rings[i];
      n.r += (120 + 620 * (1 - n.r / n.R)) * L.s * dt * 1.1;
      shove(n);
      if (n.r >= n.R) st.rings.splice(i, 1);
    }
    things.step(dt);

    // The lantern can be bumped by a thrown or a carried ball.
    const f = things.spot("lantern", 0, 134);
    f.x -= Math.sin(st.lamp.a) * 134 * L.items.lantern.k;
    const gap = ball.r + 30 * L.items.lantern.k;
    if (dist(ball.x, ball.y, f.x, f.y) < gap && !ball.bumped) {
      ball.bumped = true;
      st.lamp.v -= clamp(ball.vx / (330 * L.s), -4, 4);
      if (!ball.held) ball.vx *= 0.55;
    } else if (dist(ball.x, ball.y, f.x, f.y) > gap * 1.3) ball.bumped = false;

    const { x, y } = ball;
    // Two half steps: a fast throw must not pass through a jar.
    for (let i = 0; i < 2; i++) stepBall(ball, dt / 2, world, L.s, ptr, onHit);
    if (Math.abs(ball.x - x) + Math.abs(ball.y - y) > 0.02) {
      const v = Math.hypot(ball.vx, ball.vy);
      if (v > 260 * L.s) deck.gust(ball.x, ball.y, 60 * L.s, v * 0.3);
      onBall?.(ball.x, ball.y);
    }
    deck.step(dt, L.s, L.left + 16 * L.s, L.right - 16 * L.s);
  };

  /* ------------------------------------------------------------- drawing */

  const render = () => {
    if (!L || !fits()) return;
    const { out, warm, moon, shade, live, front, sprites } = set;
    const { L: cl, R: cr } = st.curtain;
    // Clouds are slow: every other frame is plenty.
    set.odd = !set.odd;
    if (set.odd || reduced) {
      const { k } = L.items.window;
      out.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      style.drawOutside(out, st, sprites);
    }
    const cut = (cl.v + cl.hem.v * 3 + cr.v * 9).toFixed(3);
    if (cut !== set.cut) {
      set.cut = cut;
      const b = style.moonBox(L);
      moon.clearRect(b.x, b.y, b.w, b.h);
      style.drawMoon(moon, st, sprites);
    }
    shade.clearRect(0, 0, L.W, L.H);
    style.drawShade(shade, st, sprites);
    live.setTransform(1, 0, 0, 1, 0, 0);
    live.clearRect(0, 0, live.canvas.width, live.canvas.height);
    live.setTransform(sharp(), 0, 0, sharp(), 0, 0);
    style.drawScene(live, st, sprites);
    const { level } = st.lamp;
    warm.style.opacity = clamp(level).toFixed(3);
    front.canvas.style.filter =
      level > 0.99
        ? ""
        : `brightness(${lerp(0.42, 1, clamp(level)).toFixed(2)})`;
    front.canvas.style.transform = `translate3d(${(-st.px * 13).toFixed(2)}px, ${(-st.py * 4).toFixed(2)}px, 0)`;
  };

  const frame = (now) => {
    raf = 0;
    if (!alive) return;
    // Right after waking, a frame can be stamped before `last`.
    keepPace(now - last);
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    simulate(dt);
    render();
    play();
  };
  const running = () =>
    alive && visible && !document.hidden && !reduced && L && fits();
  const play = () => {
    if (!raf && running()) raf = requestAnimationFrame(frame);
  };
  const pause = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const wake = () => {
    if (running()) {
      last = performance.now();
      play();
    } else pause();
  };
  /** Reduced motion has no loop: one drawing whenever something changed. */
  const once = () => {
    if (!reduced || !set || !near || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (!alive) return;
      things.settle();
      render();
    });
  };

  /* ------------------------------------------------------------- things */

  const status = () => ({
    lamp: st.lamp.on,
    curtains: st.curtain.L.t + st.curtain.R.t > 0.9,
    box: st.box.open || st.box.fuse > 0,
  });
  const things = createThings(st, {
    rnd,
    ptr,
    ring,
    channel: (i) => onChannel?.(i),
    changed() {
      root.dataset.lamp = st.lamp.on && !st.lamp.wait ? "on" : "off";
      onChange?.(status());
    },
    deal(x, y, angle, speed) {
      const s = L.s;
      const land = lerp(L.back + 34 * s, L.front - 12 * s, rnd());
      const near = lerp(0.82, 1.08, (land - L.back) / L.depth);
      deck.deal(x, y, angle, speed * s, near * (L.wide ? 1 : 1.12), land);
    },
  });

  const hop = () => {
    ball.vy = -(640 + rnd() * 160) * L.s;
    ball.vx +=
      (ball.x > (L.walk.min + L.walk.max) / 2 ? -1 : 1) *
      (60 + rnd() * 160) *
      L.s;
    ball.squash.kick(-3);
  };

  /** Without animation a toy still has to change when it is used. */
  const swapStill = (id) => {
    if (id === "ball") {
      const { min, max } = L.walk;
      ball.x =
        ball.x > (min + max) / 2 ? lerp(min, max, 0.3) : lerp(min, max, 0.82);
      ball.rot += 1.3;
      onBall?.(ball.x, ball.y);
    } else if (id === "clock") {
      st.clock.m.v = 2.2;
      st.clock.h.v = -1.1;
      st.clock.ding = 0.8;
      setTimeout(() => {
        st.clock.m.v = 0;
        st.clock.h.v = 0;
        st.clock.ding = 0;
        once();
      }, 900);
    } else if (id === "horn") {
      const p = things.spot("horn", -42, -150);
      st.horn.turn += 1.4;
      st.horn.crank += 1.6;
      ring(p.x, p.y, 0.72);
    } else if (id === "tank") {
      st.fish.dir = st.fish.x > 0 ? -1 : 1;
      st.fish.x = st.fish.x > 0 ? -18 : 18;
      st.bubbles = [
        { x: -8, y: -148, r: 4 },
        { x: 4, y: -160, r: 2.6 },
      ];
    } else {
      const open = st.box.open;
      things.use(id);
      if (id === "box" && !open) tossStill(5, L.items.box.x, 200 * L.s);
    }
    once();
  };
  const tossStill = (n, x, spread) => {
    for (let i = 0; i < n; i++)
      deck.lay(
        clamp(x + (rnd() - 0.5) * 2 * spread, L.left + 30, L.right - 30),
        lerp(L.back + 40 * L.s, L.front - 14 * L.s, rnd()),
        L.wide ? 1 : 1.1,
      );
  };

  /* --------------------------------------------------------------- input */

  const toLocal = (e) => {
    const b = root.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  /** Moves the pointer, and the candle it carries. */
  const point = (e) => {
    const [x, y] = toLocal(e);
    const now = performance.now();
    const dt = clamp(now - ptr.at, 8, 60) / 1000;
    if (ptr.active) {
      ptr.vx = lerp(ptr.vx, (x - ptr.x) / dt, 0.5);
      ptr.vy = lerp(ptr.vy, (y - ptr.y) / dt, 0.5);
    }
    ptr.x = x;
    ptr.y = y;
    ptr.at = now;
    ptr.active = true;
    ptr.fine = e.pointerType !== "touch";
    if (!L) return;
    // On glass the flame stands above the finger, not under it.
    st.candle.tx = clamp(x, L.left, L.right);
    st.candle.ty = clamp(y - (ptr.fine ? 6 : 58), L.top, L.front - 6);
    if (reduced && !st.lamp.on) once();
  };

  /** A hand moving past cloth and paper makes a little wind. */
  const brush = () => {
    const { x, y, vx, vy } = ptr;
    const s = L.s;
    if (Math.abs(vx) + Math.abs(vy) < 90) return;
    const push = clamp(vx / (2600 * s), -0.6, 0.6);
    const near = (id, dx, dy, r) => {
      const p = things.spot(id, dx, dy);
      return p && dist(x, y, p.x, p.y) < r * s;
    };
    if (near("lantern", 0, 130, 60)) st.lamp.v -= push * 0.34;
    if (near("letter", 0, 0, 70)) st.letter.kick(push * 0.5);
    if (near("window", -90, -250, 110) || near("window", 100, -330, 90))
      st.curtain.sway.kick(push * 0.7);
    deck.gust(x, y, 46 * s, clamp(Math.hypot(vx, vy) * 0.16, 0, 240));
  };

  const onMove = (e) => {
    point(e);
    if (!L || reduced) return;
    if (drag?.id === e.pointerId) moveDrag();
    else if (ptr.fine) brush();
  };
  const knock = (e) => {
    // Pressing bare wall or floor: a knock. Words and links stay quiet.
    if (
      !L ||
      reduced ||
      e.target.closest?.("a, button, .hero-text, .hero-caption")
    )
      return;
    const [x, y] = toLocal(e);
    ring(x, y, 0.5);
  };
  const onDown = (e) => {
    point(e);
    if (e.pointerType !== "touch") knock(e);
  };
  const onClick = (e) => {
    // On touch a press may be the start of a scroll, so wait for the tap.
    if (!ptr.fine) knock(e);
  };
  const onLeave = (e) => {
    if (e.pointerType !== "touch") ptr.active = false;
  };
  const onUp = (e) => {
    if (drag?.id === e.pointerId) endDrag();
    // A finger that lifts is still remembered for a moment.
    if (e.pointerType === "touch") {
      const stamp = ptr.at;
      setTimeout(() => {
        if (ptr.at === stamp) ptr.active = false;
      }, 1600);
    }
  };

  /* Dragging: the ball on a spring, or one curtain along its rail. */

  const moveDrag = () => {
    if (Math.hypot(ptr.x - drag.x, ptr.y - drag.y) > 7) drag.moved = true;
    if (!drag.side || !drag.moved) return;
    const win = L.items.window;
    const c = st.curtain[drag.side];
    const way = drag.side === "L" ? 1 : -1;
    const was = c.t;
    c.t = clamp(drag.from + ((ptr.x - drag.x) * way) / (112 * win.k));
    st.curtain.sway.kick((c.t - was) * way * 1.6);
  };
  const endDrag = () => {
    const d = drag;
    drag = null;
    if (d.moved) dragEnded = performance.now();
    if (d.what === "ball") {
      ball.held = false;
      return;
    }
    if (!d.moved) return;
    // Close enough to an end counts as that end.
    for (const side of ["L", "R"]) {
      const c = st.curtain[side];
      if (c.t < 0.14) c.t = 0;
      if (c.t > 0.86) c.t = 1;
    }
    onChange?.(status());
  };

  /** Cards out of his hat, asked for by whoever drew the hat. */
  const onHat = (e) => {
    const { x, y } = e.detail || {};
    if (!L || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const b = root.getBoundingClientRect();
    if (b.bottom < 40) return;
    const px = clamp(x - b.left, L.left, L.right);
    const py = clamp(y - b.top, 0, L.front);
    if (reduced) {
      tossStill(9, px + 160 * L.s, 220 * L.s);
      once();
      return;
    }
    const s = L.s;
    for (let i = 0; i < 13; i++) {
      const a =
        -Math.PI / 2 + 0.55 + (i / 12 - 0.5) * 1.9 + (rnd() - 0.5) * 0.3;
      const land = lerp(L.back + 34 * s, L.front - 12 * s, rnd());
      deck.deal(
        px + (rnd() - 0.5) * 20 * s,
        py,
        a,
        (420 + rnd() * 620) * s,
        lerp(0.85, 1.12, (land - L.back) / L.depth) * (L.wide ? 1 : 1.12),
        land,
      );
    }
  };

  const passive = { passive: true };
  root.addEventListener("pointermove", onMove, passive);
  root.addEventListener("pointerdown", onDown, passive);
  root.addEventListener("pointerleave", onLeave, passive);
  root.addEventListener("pointerup", onUp, passive);
  root.addEventListener("pointercancel", onUp, passive);
  root.addEventListener("click", onClick, passive);
  window.addEventListener("hat:tip", onHat);
  document.addEventListener("visibilitychange", wake);
  // The strip under the navigation doesn't count, nor the sawn edge of the floor
  // that still shows below it when a link brings you to the next section.
  const io = new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting;
      wake();
    },
    { rootMargin: "-96px 0px 60px" },
  );
  io.observe(root);
  const leaveNear = whenNear(root, "900px 0px", onNear);
  // Without a loop the clock would stop at the time of the last drawing.
  const minute = reduced ? setInterval(once, 20000) : 0;

  return {
    layout,
    setPictures(imgs) {
      st.tv.imgs = imgs;
      st.tv.i = 0;
      const ready = () => {
        if (!alive) return;
        things.show(st.tv.i);
        once();
      };
      if (imgs[0].complete) ready();
      else imgs[0].addEventListener("load", ready, { once: true });
    },
    /** Hover or focus: a small answer. `on` is false when it ends. */
    hover(id, on) {
      if (id === "tv" || id === "dial") st.tv.watched = on;
      if (on && L && !reduced) things.nudge(id);
    },
    use(id) {
      if (!L) return;
      if (reduced) swapStill(id);
      else if (id === "ball") hop();
      else things.use(id);
    },
    /** Starts a drag; the caller has captured the pointer. */
    grab(what, e) {
      if (!L || reduced) return;
      point(e);
      drag = { id: e.pointerId, what, x: ptr.x, y: ptr.y, moved: false };
      if (what === "ball") {
        ball.held = true;
      } else {
        drag.side = ptr.x < L.items.window.x ? "L" : "R";
        drag.from = st.curtain[drag.side].t;
      }
    },
    /** The press that just ended was a drag, so its click means nothing. */
    wasDrag: () => performance.now() - dragEnded < 120,
    state: st,
    destroy() {
      alive = false;
      cancel();
      pause();
      clearInterval(minute);
      io.disconnect();
      leaveNear();
      window.removeEventListener("hat:tip", onHat);
      document.removeEventListener("visibilitychange", wake);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("click", onClick);
      delete root.dataset.lamp;
      stage.replaceChildren();
    },
  };
};
