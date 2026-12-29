import { clamp, easeInOut, noise } from "../../scene/math";
import { createPen, INK } from "../../scene/night/ink";
import { makeSprite } from "../../scene/sprite";
import { paintCloth } from "./boxPaint";

/*
  The closed puppet box: painted cloth with three toys on strings. Each toy is
  a pendulum that the draught, the pointer and the play button can push.
  `lift()` pulls the toys and the cloth up and calls back when they are gone.
  The cloth has its own canvas, painted once; only the toys are redrawn.
*/

const GRAVITY = 1500;

export const createToyBox = (
  canvas,
  backdrop,
  spec,
  { still = false } = {},
) => {
  const ctx = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  let k = 1;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let time = 0;
  let visible = false;
  let rising = -1;
  let done = null;
  const pointer = { x: 0, y: 0, at: 0 };
  const toys = spec.toys.map(([paint, u, v, size, tie], i) => ({
    paint,
    u,
    v,
    size,
    tie,
    i,
    a: still ? 0 : (i - 1) * 0.05,
    va: 0,
    pull: 0,
    vp: 0,
  }));

  const size = () => {
    const box = canvas.parentElement;
    if (!box.clientWidth || (box.clientWidth === w && box.clientHeight === h))
      return;
    w = box.clientWidth;
    h = box.clientHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    k = Math.min(w / 480, h / 440, 1.36);
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    const back = backdrop.getContext("2d");
    back.scale(dpr, dpr);
    paintCloth(back, w, h, spec);
    for (const toy of toys) {
      const s = k * toy.size;
      toy.s = s;
      toy.px = toy.u * w;
      toy.len = toy.v * h + 26;
      toy.art = makeSprite(190 * s, 210 * s, 95 * s, 105 * s, dpr, (c) => {
        c.scale(s, s);
        toy.paint(c, createPen(c, 7 + toy.i * 5));
      });
      // Its shadow on the cloth
      toy.shade = makeSprite(190 * s, 210 * s, 95 * s, 105 * s, 0.5, (c) => {
        c.drawImage(toy.art.canvas, -95 * s, -105 * s, 190 * s, 210 * s);
        c.globalCompositeOperation = "source-in";
        c.fillStyle = "#050306";
        c.fillRect(-200 * s, -200 * s, 400 * s, 400 * s);
      });
    }
    draw();
  };

  const ends = (toy, up) => {
    const len = toy.len * (1 - toy.pull * 0.12) - up;
    return {
      x: toy.px + Math.sin(toy.a) * len,
      y: -26 + Math.cos(toy.a) * len,
    };
  };

  const draw = () => {
    if (!w) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // The toys go first, then the cloth follows them up.
    const gone = clamp(rising / 0.34);
    const up = gone * gone * h * 1.3;
    const roll = easeInOut((rising - 0.12) / 0.42) * (h + 40);
    if (rising >= 0) backdrop.style.transform = `translateY(${-roll}px)`;

    if (up < h * 1.25) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h - roll);
      ctx.clip();
      ctx.globalAlpha = 0.34;
      for (const toy of toys) {
        const e = ends(toy, up);
        ctx.save();
        ctx.translate(e.x + 15 * k, e.y + 20 * k);
        ctx.rotate(-toy.a * 1.5);
        toy.shade.draw(ctx);
        ctx.restore();
      }
      ctx.restore();
    }

    const at = toys.map((toy) => ends(toy, up));
    if (spec.wire) {
      const [a, , b] = at;
      const sag = 74 * k + (toys[0].va - toys[2].va) * 12;
      for (const [lw, color] of [
        [5, INK],
        [2.2, "#cdbf9b"],
      ]) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y + 20 * k);
        ctx.quadraticCurveTo(
          (a.x + b.x) / 2,
          Math.max(a.y, b.y) + sag * 1.6,
          b.x,
          b.y + 20 * k,
        );
        ctx.stroke();
      }
    }
    toys.forEach((toy, i) => {
      const { x, y } = at[i];
      const r = -toy.a * 1.5;
      // Tied to the toy, which turns a bit more than its string does.
      const [kx, ky] = toy.tie;
      const tx = x + (kx * Math.cos(r) - ky * Math.sin(r)) * toy.s;
      const ty = y + (kx * Math.sin(r) + ky * Math.cos(r)) * toy.s;
      for (const [lw, color] of [
        [4, INK],
        [1.7, "#cdbf9b"],
      ]) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(toy.px, -30);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r);
      toy.art.draw(ctx);
      ctx.restore();
    });
  };

  const step = (dt) => {
    time += dt;
    for (const toy of toys) {
      const wind = 0.16 * noise(time * 0.42 + toy.i * 7.7);
      toy.va +=
        (-(GRAVITY / toy.len) * Math.sin(toy.a) - toy.va * 0.95 + wind) * dt;
      toy.a = clamp(toy.a + toy.va * dt, -0.75, 0.75);
      toy.vp += (-toy.pull * 150 - toy.vp * 11) * dt;
      toy.pull += toy.vp * dt;
    }
    if (rising >= 0) rising += dt;
  };

  const frame = (now) => {
    const dt = Math.min(0.034, (now - last) / 1000);
    last = now;
    step(dt / 2);
    step(dt / 2);
    draw();
    if (rising > 0.58) {
      raf = 0;
      ctx.clearRect(0, 0, w, h);
      done?.();
      return;
    }
    raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => {
    if (raf || still || !visible || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) size();
    wake();
  });
  const ro = new ResizeObserver(size);
  io.observe(canvas);
  ro.observe(canvas.parentElement);
  document.addEventListener("visibilitychange", wake);

  return {
    /** The pointer brushes past: whatever it touches takes its speed. */
    brush(x, y) {
      const now = performance.now();
      const dt = clamp((now - pointer.at) / 1000, 0.008, 0.1);
      const vx = now - pointer.at < 160 ? (x - pointer.x) / dt : 0;
      const vy = now - pointer.at < 160 ? (y - pointer.y) / dt : 0;
      Object.assign(pointer, { x, y, at: now });
      for (const toy of toys) {
        const e = ends(toy, 0);
        const near = 1 - Math.hypot(x - e.x, (y - e.y) * 0.8) / (88 * toy.s);
        if (near <= 0) continue;
        toy.va = clamp(toy.va + (vx * near * 0.35) / toy.len, -2.6, 2.6);
        toy.vp -= clamp(vy * near * 0.0016, -1.4, 1.4);
      }
    },
    /** A tap pushes whatever is under it away. */
    poke(x, y) {
      for (const toy of toys) {
        const e = ends(toy, 0);
        const near = 1 - Math.hypot(x - e.x, (y - e.y) * 0.8) / (100 * toy.s);
        if (near <= 0) continue;
        toy.va += (x > e.x ? -1 : 1) * (0.7 + near);
        toy.vp += 1.4 * near;
      }
    },
    /** All of them jump: something is about to happen. */
    jolt(power = 1) {
      for (const toy of toys) {
        toy.vp += 3.2 * power;
        toy.va += (toy.i - 1 || 0.4) * 0.5 * power;
      }
    },
    lift(fn) {
      if (rising >= 0) return;
      if (still || !visible || document.hidden) {
        fn();
        return;
      }
      done = fn;
      rising = 0;
      wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", wake);
    },
  };
};
