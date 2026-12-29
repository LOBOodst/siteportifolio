import { clamp, rng, Spring, TAU } from "../../math";
import { MAIL_BODY, MAIL_BOX, MAIL_KINDS, mailSprites } from "./mail";
import { createPile } from "./pile";
import { drawPipe, pipeLip, pipeRoute, pipeSkin } from "./pipe";

/*
  The live half of the cellar: the pipe, whatever is travelling down it, and
  the heap underneath. It only draws while something moves and somebody can see
  it. `floor` and `crate` match what cellar.js painted on the wall behind.
*/

const HEAP = [19, 9];
const MOST = [30, 15];
/** Room beside the wall for the corners of a letter. */
export const EDGE = 16;

export const createPostroom = (canvas, { calm }) => {
  const g = canvas.getContext("2d");
  let L = null;
  let pile = null;
  let mail = [];
  let skin = null;
  let lip = null;
  let route = null;
  let lumps = []; // { s, kind }
  let dust = [];
  let owed = 0;
  let raf = 0;
  let last = 0;
  let clock = 0;
  let seen = false;
  let near = false;
  const gulp = new Spring(0, 420, 13);
  const shake = new Spring(0, 500, 12);

  const letter = (kind, x, y, a, to = pile, k = L.k) => {
    const [hw, hh] = MAIL_BODY;
    return to.add(x, y, hw * k, hh * k, { a, kind });
  };

  /** Yesterday's post, already at rest under the pipe. */
  function* heap({ w, floor, k, crate, wide, mouth }) {
    const all = createPile();
    const wall = (x0, y0, x1, y1) =>
      all.add((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, {
        fixed: true,
      });
    // Much thicker than they look, so the way out of one is never through it
    const T = 400;
    wall(-T, floor, w + T, floor + T);
    wall(-T, -T, w + T, 0);
    wall(-T, -T, wide ? EDGE : 6, floor + T);
    wall(w - 6, -T, w + T, floor + T);
    wall(-T, floor - crate.h, crate.x + crate.w / 2, floor + T);
    // Nothing stays on the candle: a slope behind it sends letters back
    const u = crate.w / 92;
    const flame = floor - crate.h - 80 * u;
    const right = crate.x + 17 * u;
    wall(-T, flame, right, floor + T);
    all.add(right - T, flame, T * Math.SQRT1_2, T * Math.SQRT1_2, {
      fixed: true,
      a: Math.PI / 4,
    });
    const r = rng(17);
    const n = HEAP[wide ? 0 : 1];
    for (let i = 0; i < n; i++) {
      const b = letter(
        i % 5 === 0 ? 0 : Math.floor(r() * MAIL_KINDS),
        mouth[0] + (r() * 2 - 1) * (wide ? 150 : 74),
        floor - 40 - i * 34 * k,
        (r() - 0.5) * 1.5,
        all,
        k,
      );
      b.va = (r() - 0.5) * 5;
    }
    yield* all.settle(9);
    return all;
  }

  const drawLetter = (b) => {
    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.a);
    g.scale(L.k * (b.grow ?? 1), L.k * (b.grow ?? 1));
    g.drawImage(
      mail[b.kind],
      -MAIL_BOX.w / 2,
      -MAIL_BOX.h / 2,
      MAIL_BOX.w,
      MAIL_BOX.h,
    );
    g.restore();
  };

  const page = document.documentElement;
  /** The debug view: what the solver sees. Green moves, blue rests. */
  const drawBodies = () => {
    g.lineWidth = 1.5;
    for (const b of pile.boxes) {
      g.strokeStyle = !b.im ? "#f0505c" : pile.asleep ? "#5b8ff9" : "#33b860";
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.a);
      g.strokeRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
      g.restore();
    }
  };

  const draw = () => {
    const { w, h, res, mouth, exit } = L;
    g.setTransform(res, 0, 0, res, 0, 0);
    g.clearRect(0, 0, w, h);
    const fresh = [];
    const held = pile.held;
    for (const b of pile.boxes) {
      if (!b.im || b === held) continue;
      if (b.fresh) fresh.push(b);
      else drawLetter(b);
    }
    for (const d of dust) {
      g.globalAlpha = 0.34 * d.life * d.life;
      g.fillStyle = "#b59c82";
      g.beginPath();
      g.arc(d.x, d.y, d.r * (1.7 - d.life), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    drawPipe(
      g,
      skin,
      route,
      lumps.map((l) => l.s),
      shake.v,
    );
    const open = 1 + gulp.v;
    g.save();
    g.translate(mouth[0], mouth[1]);
    g.rotate(exit - Math.PI / 2);
    g.scale(open, 1 + gulp.v * 1.4);
    g.drawImage(lip.canvas, -lip.W / 2, -lip.H / 2, lip.W, lip.H);
    if (fresh.length) {
      // Only what is past the lip can be seen
      g.beginPath();
      g.ellipse(0, 1, lip.rx * 0.8, lip.ry * 0.7, 0, 0, TAU);
      g.rect(-400, 0, 800, 800);
      g.clip();
      g.setTransform(res, 0, 0, res, 0, 0);
      for (const b of fresh) drawLetter(b);
    }
    g.restore();
    if (held) drawLetter(held);
    if ("debug" in page.dataset) drawBodies();
  };

  /** Far away the letters keep their places, but nobody pays for a picture. */
  const fill = () => {
    canvas.width = near ? Math.round(L.w * L.res) : 0;
    canvas.height = Math.round(L.h * L.res);
    if (near) draw();
  };

  const out = (kind) => {
    const { mouth, exit, k } = L;
    const b = letter(
      kind,
      mouth[0] + Math.cos(exit) * 8 * k,
      mouth[1] + Math.sin(exit) * 8 * k,
      exit + (Math.random() - 0.5) * 0.7,
    );
    const v = (calm ? 200 : 460 + Math.random() * 260) * Math.sqrt(k);
    b.vx = Math.cos(exit) * v + (Math.random() - 0.5) * 120;
    b.vy = Math.sin(exit) * v;
    b.va = (Math.random() - 0.5) * 9;
    b.fresh = true;
    b.grow = 0.55;
    const loose = pile.boxes.filter((o) => o.im);
    if (loose.length > MOST[L.wide ? 0 : 1])
      pile.remove(loose.find((o) => o !== pile.held));
    gulp.kick(7);
  };

  const step = (dt) => {
    clock += dt;
    const { mouth, floor } = L;
    for (const l of lumps) {
      l.v += (l.v < 900 ? 1500 : 0) * dt;
      l.s += l.v * dt;
      if (l.s >= route.len) out(l.kind);
    }
    if (lumps.length) shake.kick(Math.sin(clock * 60) * 14);
    lumps = lumps.filter((l) => l.s < route.len);
    if (owed && !lumps.some((l) => l.s < 130)) {
      owed--;
      lumps.push({
        s: -30,
        v: 340,
        kind: Math.floor(Math.random() * MAIL_KINDS),
      });
    }
    gulp.step(dt);
    shake.step(dt);
    pile.run(dt);
    for (const b of pile.boxes) {
      if (!b.im) continue;
      if (b.fresh) {
        b.grow = Math.min(1, b.grow + dt * 5);
        if (Math.hypot(b.x - mouth[0], b.y - mouth[1]) > 62 * L.k) {
          b.fresh = false;
          b.grow = 1;
        }
      }
      if (b.hit > 420 && dust.length < 40)
        for (let i = 0; i < 5; i++)
          dust.push({
            x: b.x + (Math.random() - 0.5) * 70 * L.k,
            y: Math.min(floor - 3, b.y + 16 * L.k),
            vx: (Math.random() - 0.5) * 130,
            vy: -Math.random() * 60,
            r: 2 + Math.random() * 6,
            life: 1,
          });
      b.hit = 0;
    }
    for (const d of dust) {
      d.life -= dt * 1.5;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 0.95;
    }
    dust = dust.filter((d) => d.life > 0);
  };

  const busy = () =>
    owed ||
    lumps.length ||
    dust.length ||
    !pile.asleep ||
    Math.abs(gulp.vel) + Math.abs(shake.vel) > 0.4;

  const tick = (time) => {
    raf = 0;
    if (!seen || !L || document.hidden) {
      last = 0;
      return;
    }
    const dt = clamp((time - (last || time - 16)) / 1000, 0.001, 0.04);
    last = time;
    step(dt);
    draw();
    if (busy()) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => {
    if (!raf && seen && L) raf = requestAnimationFrame(tick);
  };
  const onVisible = () => !document.hidden && wake();
  document.addEventListener("visibilitychange", onVisible);
  const debugged = new MutationObserver(() => L && draw());
  debugged.observe(page, { attributeFilter: ["data-debug"] });

  /* ---- hands */

  const point = (e) => {
    const b = canvas.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };
  const onPipe = (x, y) =>
    route.at.some((p) => Math.hypot(p.x - x, p.y - y) < L.pipe * 1.25) ||
    Math.hypot(x - L.mouth[0], y - L.mouth[1]) < L.pipe * 1.7;
  let grip = null; // { id, x, y, t }
  const down = (e) => {
    if (!L || (e.pointerType === "mouse" && e.button)) return;
    const [x, y] = point(e);
    const b = pile.at(x, y);
    grip = { id: e.pointerId, x, y, t: performance.now(), b };
    if (!b) return;
    canvas.setPointerCapture(e.pointerId);
    pile.grab(b, x, y);
    canvas.style.cursor = "grabbing";
    wake();
  };
  const move = (e) => {
    if (!L) return;
    const [x, y] = point(e);
    if (grip?.b && grip.id === e.pointerId) {
      pile.pull(clamp(x, EDGE, L.w - EDGE), clamp(y, EDGE, L.floor - EDGE));
      wake();
    } else if (e.pointerType === "mouse")
      canvas.style.cursor = pile.at(x, y)
        ? "grab"
        : onPipe(x, y)
          ? "pointer"
          : "";
  };
  const up = (e) => {
    if (!grip || grip.id !== e.pointerId) return;
    const [x, y] = point(e);
    const { b, t } = grip;
    const tap =
      e.type === "pointerup" &&
      performance.now() - t < 260 &&
      Math.hypot(x - grip.x, y - grip.y) < 9;
    grip = null;
    pile.drop();
    canvas.style.cursor = b ? "grab" : "";
    if (tap && b)
      pile.nudge(
        b,
        (b.x - x) * 9 + (Math.random() - 0.5) * 160,
        -620 * Math.sqrt(L.k),
        (Math.random() - 0.5) * 16,
      );
    else if (tap && onPipe(x, y)) send();
    wake();
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  const send = () => {
    if (calm) {
      if (!L) return;
      out(Math.floor(Math.random() * MAIL_KINDS));
      for (const b of pile.boxes) {
        b.fresh = false;
        b.grow = 1;
      }
      pile.settle(4);
      gulp.set(0);
      draw();
      return;
    }
    owed = Math.min(4, owed + 1);
    wake();
  };

  return {
    /**
     * Everything in canvas pixels; see Cellar.jsx for where it comes from. The
     * room on show stays as it is until the new one is whole.
     */
    *layout(next) {
      const res = Math.min(
        2,
        window.devicePixelRatio || 1,
        Math.sqrt(4.5e6 / (next.w * next.h)),
      );
      const pts = next.route;
      const a = pts[pts.length - 2];
      const b = pts[pts.length - 1];
      const l = {
        ...next,
        res,
        mouth: b,
        exit: Math.atan2(b[1] - a[1], b[0] - a[0]),
      };
      const letters = yield* heap(l);
      const way = pipeRoute(pts);
      const pipe = pipeSkin(way.len + 8, l.pipe, res, 5);
      yield;
      const post = mailSprites(res * l.k);
      yield;
      const first = !L;
      L = l;
      pile = letters;
      route = way;
      skin = pipe;
      lip = pipeLip(l.pipe, res);
      mail = post;
      lumps = [];
      dust = [];
      canvas.style.width = `${L.w}px`;
      canvas.style.height = `${L.h}px`;
      canvas.style.left = `${L.x}px`;
      canvas.style.top = `${L.y}px`;
      fill();
      if (first && !calm) canvas.animate({ opacity: [0, 1] }, 420);
      if (owed) wake();
    },
    send,
    setNear(v) {
      near = v;
      if (L) fill();
    },
    setSeen(v) {
      seen = v;
      if (L && (owed || !pile.asleep)) wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      debugged.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    },
  };
};
