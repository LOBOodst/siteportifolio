import { clamp, lerp, smoothstep } from "../../scene/math";
import { NIGHT as C } from "../../scene/night/room";
import { makeSprite } from "../../scene/sprite";
import { paintCurtainHalf } from "./theatrePaint";

/*
  Two halves of a curtain on a canvas that covers the stage opening.

  Each half is a column of nodes from the rail to the hem. The rope pulls the
  top node; every node below follows the one above it on its own spring, so the
  cloth trails, overshoots and settles. The loop sleeps when nothing moves.
  A node holds how open the cloth is at that height: 0 shut, 1 drawn aside.
*/

const NODES = 8;
const STRIPS = 44;
const BUNCH = 0.4; // how narrow the cloth gets when it is drawn aside

/** Width left on stage by the drawn curtain, by height: tied at two thirds. */
const drape = (v) =>
  v < 0.62
    ? lerp(1.12, 0.42, smoothstep(v / 0.62))
    : lerp(0.42, 0.94, smoothstep((v - 0.62) / 0.3));

export const createCurtain = (canvas, { still = false } = {}) => {
  const ctx = canvas.getContext("2d");
  const half = () => ({
    q: new Float32Array(NODES),
    v: new Float32Array(NODES),
  });
  const sides = [half(), half()];
  let w = 0;
  let h = 0;
  let rest = 0;
  let dpr = 1;
  let cloth = null;
  let target = 0;
  let raf = 0;
  let last = 0;
  let timers = [];

  const edgeAt = (side, v) => {
    const f = clamp(v) * (NODES - 1);
    const i = Math.min(NODES - 2, Math.floor(f));
    const q = lerp(side.q[i], side.q[i + 1], f - i);
    return lerp(w / 2 + 7, rest * drape(v), q);
  };

  const draw = () => {
    if (!cloth) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const sh = cloth[0].canvas.height / STRIPS;
    const dh = h / STRIPS;
    sides.forEach((side, n) => {
      const { canvas: img } = cloth[n];
      ctx.save();
      if (n) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      // Strips, each sheared so its edges meet its neighbours'.
      for (let i = 0; i < STRIPS; i++) {
        const y = i * dh;
        const edge = edgeAt(side, i / STRIPS);
        const shear = (edgeAt(side, (i + 1) / STRIPS) - edge) / dh;
        const width = lerp(cloth[n].w * BUNCH, cloth[n].w, edge / (w / 2));
        ctx.save();
        ctx.transform(1, 0, shear, 1, edge - width - shear * y, 0);
        ctx.drawImage(img, 0, i * sh, img.width, sh + 1, 0, y, width, dh + 0.7);
        ctx.restore();
      }
      // The cord that holds it back only bites once the cloth is there.
      const tie = clamp((side.q[5] - 0.82) / 0.14);
      if (tie > 0) {
        const y = h * 0.62;
        const e = edgeAt(side, 0.62) + 2;
        ctx.globalAlpha = tie;
        ctx.lineCap = "round";
        for (const [lw, color] of [
          [7, "#0d0a0c"],
          [4, C.mustard],
        ]) {
          ctx.lineWidth = lw * clamp(rest / 30, 0.6, 1);
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(-4, y - rest * 0.24);
          ctx.quadraticCurveTo(e * 0.6, y + rest * 0.1, e, y - rest * 0.02);
          ctx.stroke();
        }
      }
      ctx.restore();
    });
  };

  const step = (dt) => {
    let busy = false;
    for (const side of sides) {
      for (let i = 0; i < NODES; i++) {
        const to = i ? side.q[i - 1] : target;
        const k = i ? 210 : 62;
        const c = i ? 17 : 10.5;
        side.v[i] += ((to - side.q[i]) * k - side.v[i] * c) * dt;
        side.q[i] += side.v[i] * dt;
        // The two halves meet; they never pass through each other.
        if (side.q[i] < -0.04) {
          side.q[i] = -0.04;
          side.v[i] *= -0.3;
        }
        if (
          Math.abs(side.v[i]) > 0.002 ||
          Math.abs(target - side.q[i]) > 0.0008
        )
          busy = true;
      }
    }
    return busy;
  };

  const frame = (now) => {
    const dt = Math.min(0.034, (now - last) / 1000);
    last = now;
    let busy = step(dt / 2);
    busy = step(dt / 2) || busy;
    draw();
    raf = busy && !document.hidden ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => {
    if (raf || !cloth) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const settle = (q) => {
    target = q;
    for (const side of sides) {
      side.q.fill(q);
      side.v.fill(0);
    }
    draw();
  };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const seen = () => !document.hidden && wake();
  document.addEventListener("visibilitychange", seen);

  return {
    /** Paints the cloth for a new size. `gather` is its width when open. */
    resize(width, height, gather, scale) {
      if (width === w && height === h) return;
      w = width;
      h = height;
      rest = gather;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      const cw = w / 2 + 8;
      cloth = [31, 44].map((seed) =>
        makeSprite(cw, h, 0, 0, dpr, (c) =>
          paintCurtainHalf(c, cw, h, scale, seed),
        ),
      );
      draw();
    },
    /** Shut, a short breath, then the rope is pulled. */
    raise() {
      timers.forEach(clearTimeout);
      timers = [];
      if (still) {
        settle(1);
        return;
      }
      settle(0);
      later(() => {
        // It is let in a touch before it goes.
        for (const side of sides) side.v[0] = -1.1;
        target = 1;
        wake();
      }, 240);
    },
    /** A push from a passing pointer: `v` is the height, `power` its speed. */
    nudge(n, v, power) {
      if (still || target < 1) return;
      const at = v * (NODES - 1);
      for (let i = 1; i < NODES; i++)
        sides[n].v[i] += power * Math.max(0, 1 - Math.abs(i - at) / 2.4);
      wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", seen);
    },
  };
};
