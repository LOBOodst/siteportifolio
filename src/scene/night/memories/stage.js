import { inSlices } from "../../../utils/quiet";
import { clamp, easeInOut, noise, rng, TAU } from "../../math";
import { INK } from "../ink";
import { crt } from "./crt";
import { grey } from "./grey";
import { plate, spread, stain } from "./kit";
import { tea } from "./tea";

/*
  The wall of the study, with a hole in it that shows one memory at a time.
  Changing memory is a flood of ink: it starts where you pointed and runs out
  to the edges of the hole. Nothing is drawn while the wall is out of sight.

  The memories are painted in slices while the visitor is on the way. Whoever is
  faster than the brush finds the bare wall, and the ink comes when it is ready.
*/

const SCENES = [crt, tea, grey];
const FLOOD = 1.1; // seconds

export const createMemories = (canvas, { calm }) => {
  const g = canvas.getContext("2d");
  let L = null;
  let made = []; // the scenes that are whole
  let painting = null;
  let stop = () => {};
  let now = null; // { i, scene, age }
  let next = null; // { i, scene, age, t, ox, oy, salt }
  let wanted = -1;
  let from = [0, 0]; // where the ink of the wanted one starts
  let raf = 0;
  let last = 0;
  let clock = 0;
  let seen = false;

  const nextUp = () => {
    const away = (i) => Math.abs(i - wanted);
    return SCENES.map((_, i) => i)
      .filter((i) => !made[i] && away(i) < 2)
      .sort((a, b) => away(a) - away(b))[0];
  };
  /** At any moment the one that is waited for, then those next to it. */
  function* paintAll() {
    const jobs = [];
    for (let i = nextUp(); i !== undefined; i = nextUp()) {
      jobs[i] ??= SCENES[i].paint(L.W, L.H, L.wide, L.res);
      const r = jobs[i].next();
      if (r.done) {
        made[i] = r.value;
        jobs[i] = null; // it may be let go of, and wanted again
        if (i === wanted) arrive();
      }
      yield;
    }
    painting = null;
  }
  const paint = (urgent) => {
    painting ??= paintAll();
    stop = inSlices(painting, undefined, urgent);
  };
  const forget = () => {
    stop();
    painting = null;
    made = [];
    now = null;
    next = null;
  };

  const outline = (pts) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts) g.lineTo(p[0], p[1]);
    g.closePath();
  };

  /** Everything at once, for people who asked for less movement. */
  const asPicture = (scene) => {
    const p = plate(L.W, L.H, L.res);
    p.ctx.drawImage(scene.base, 0, 0, L.W, L.H);
    scene.live(p.ctx, 0, 0, true, 99);
    return p.canvas;
  };

  const drawScene = (s, dt) => {
    g.drawImage(s.scene.base, 0, 0, L.W, L.H);
    s.scene.live(g, clock, dt, calm, s.age);
  };

  /** The wet edge: a line that swells into beads where ink collects. */
  const rim = (pts, w, wet = 0) => {
    outline(pts);
    g.lineJoin = "round";
    g.strokeStyle = INK;
    g.lineWidth = w;
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = pts[i];
      const b = noise(i * 0.21) + 0.6 * noise(i * 0.77);
      const r = w * 0.5 + Math.max(0, b) * (2.4 + wet * 22);
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
    g.fill();
  };

  const drops = () => {
    g.fillStyle = INK;
    // Where it gathered too thick, it ran down the paper
    for (const [x, y, w, h] of L.runs) {
      g.beginPath();
      g.moveTo(x - w * 2.4, y);
      g.quadraticCurveTo(x - w * 0.7, y + 2, x - w * 0.55, y + h * 0.4);
      g.lineTo(x - w * 0.62, y + h);
      g.arc(x, y + h, w * 0.62, Math.PI, 0, true);
      g.lineTo(x + w * 0.5, y + h * 0.4);
      g.quadraticCurveTo(x + w * 0.7, y + 2, x + w * 2.4, y);
      g.fill();
    }
    for (const [x, y, r] of L.drops) {
      g.beginPath();
      g.ellipse(x, y, r, r * 1.15, 0, 0, TAU);
      g.fill();
    }
  };

  /** `took` is the real time since the last frame: a slow machine floods in as
   *  few frames as it needs, but never takes longer. */
  const frame = (dt, took = dt) => {
    g.setTransform(L.res, 0, 0, L.res, 0, 0);
    g.clearRect(0, 0, L.W, L.H);
    for (const s of [now, next]) if (s) s.age += dt;
    if (now) {
      g.save();
      outline(L.edge);
      g.clip();
      drawScene(now, dt);
      g.restore();
      rim(L.edge, 8);
      drops();
    }
    if (!next) return;
    next.t = Math.min(1, next.t + took / (calm ? 0.3 : FLOOD));
    if (calm) {
      g.save();
      g.globalAlpha = next.t;
      outline(L.edge);
      g.clip();
      g.drawImage(next.still, 0, 0, L.W, L.H);
      g.restore();
    } else {
      const pts = spread(
        L.edge,
        next.ox,
        next.oy,
        easeInOut(next.t),
        next.salt,
      );
      g.save();
      outline(pts);
      g.clip();
      drawScene(next, dt);
      g.restore();
      // Wet ink is thickest at the front of the flood
      const wet = Math.sin(Math.PI * clamp(next.t * 1.05));
      rim(pts, 8 + 9 * wet, wet);
    }
    if (next.t >= 1) {
      now = next;
      next = null;
      if (calm) frame(0);
    }
  };

  /** The wanted memory is whole: let it onto the wall. */
  const arrive = (late = seen) => {
    const i = wanted;
    const scene = made[i];
    if (!scene || (next?.i ?? now?.i) === i) return;
    scene.start?.(calm);
    if (next) now = next;
    if (!now && !late) {
      // Nobody saw the bare wall, so there is no ink on its way
      now = { i, scene, age: 0 };
      frame(0);
    } else
      next = {
        i,
        scene,
        still: calm ? asPicture(scene) : null,
        age: calm ? 99 : 0,
        t: 0,
        ox: clamp(from[0], 60, L.W - 60),
        oy: clamp(from[1], 110, L.H - 70),
        salt: Math.random() * 50,
      };
    wake();
  };

  const tick = (time) => {
    raf = 0;
    if (!seen || !L || document.hidden) {
      last = 0;
      return;
    }
    const took = (time - (last || time)) / 1000;
    const dt = Math.min(0.05, took);
    last = time;
    clock += dt;
    frame(dt, took);
    // Calm rooms hold still once the ink is dry
    if (next || (now && !calm)) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => {
    if (!raf && seen && L) raf = requestAnimationFrame(tick);
  };
  const onVisible = () => !document.hidden && wake();
  document.addEventListener("visibilitychange", onVisible);

  return {
    layout(W, H) {
      const wide = W >= 900 || W > H * 1.5;
      const res = Math.min(1.5, window.devicePixelRatio || 1);
      if (L && L.W === W && Math.abs(L.H - H) < 2) return;
      canvas.width = Math.round(W * res);
      canvas.height = Math.round(H * res);
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      const edge = stain(W, H, {
        x: wide ? 34 : 9,
        top: wide ? 88 : 74,
        bottom: wide ? 40 : 22,
        seed: 3,
      });
      const r = rng(88);
      const drops = [];
      for (let i = 0; i < (wide ? 34 : 14); i++) {
        const [x, y] = edge[Math.floor(r() * edge.length)];
        const out = 9 + r() * 20;
        const a = Math.atan2(y - H / 2, x - W / 2) + noise(i) * 0.9;
        drops.push([
          x + Math.cos(a) * out,
          y + Math.sin(a) * out,
          1.3 + r() ** 3 * 6,
        ]);
      }
      const runs = [];
      const low = edge.filter(
        (p) => p[1] > H * 0.8 && p[0] > 60 && p[0] < W - 60,
      );
      for (let i = 0; i < (wide ? 9 : 4); i++) {
        const [x, y] =
          low[
            Math.floor(((i + r() * 0.8) / 9) * low.length * (wide ? 1 : 2.2)) %
              low.length
          ];
        runs.push([
          x,
          y,
          3 + r() * 5,
          (wide ? 10 : 6) + r() ** 2 * (wide ? 26 : 12),
        ]);
      }
      L = { W, H, wide, res, edge, drops, runs };
      forget();
      paint();
    },
    /** Gives the pictures back until the next layout. */
    letGo() {
      forget();
      L = null;
      canvas.width = 0;
    },
    show(i, ox, oy) {
      wanted = i;
      from = [ox, oy];
      if (!L) return;
      // Two at most wait beside it: they are big
      made = made.map((s, j) => (Math.abs(j - i) < 2 ? s : null));
      if (made[i]) arrive(false);
      paint(true);
    },
    /** A knock on the drawing, in the middle of things if nobody says where. */
    poke(x = L.W * (L.wide ? 0.7 : 0.5), y = L.H * 0.5) {
      (next ?? now)?.scene.poke?.(x, y);
      if (calm && now) frame(0);
      wake();
    },
    move(x, y, dx, dy) {
      if (!calm) (next ?? now)?.scene.move?.(x, y, dx, dy);
    },
    setSeen(v) {
      seen = v;
      wake();
    },
    destroy() {
      stop();
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisible);
    },
  };
};
