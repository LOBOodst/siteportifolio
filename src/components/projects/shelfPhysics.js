import { clamp, damp, Spring } from "../../scene/math";
import { plankDrop } from "../../scene/night/shelf";

/*
  The weight of the boxes on the shelf.

  The page lays the boxes out in a row; this moves them around their places.
  Each box has three springs: how far it is pulled out towards you, how much it
  leans, and how far it is from its place (after the filter closes a hole).
  Boxes that lose their place are pulled out, pushed along the plank and fall
  off the end. The loop runs only while something moves and is on screen.
*/

const LEAN = 5.2; // degrees a neighbour leans into the hole
const MOTES = 46;

/** From this width on, the whole row fits and nothing scrolls. */
export const WIDE = "(min-width: 1024px)";

export const createShelf = ({ row, dust }) => {
  const bodies = new Map();
  const motes = Array.from({ length: MOTES }, () => ({ life: 0 }));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let next = 0;
  let raf = 0;
  let last = 0;
  let seen = false;
  const roomy = window.matchMedia(WIDE);
  let wide = roomy.matches;
  let width = 1;

  /* --------------------------------------------------------------- dust */

  const puff = (x, y, n, force) => {
    if (still.matches) return;
    for (let i = 0; i < n; i++) {
      const m = motes[next++ % MOTES];
      const side = Math.random() * 2 - 1;
      m.x = x + side * 62;
      m.y = y - Math.random() * 5;
      m.vx = side * 46 * force + (Math.random() - 0.5) * 20;
      m.vy = -(12 + Math.random() * 46) * force;
      m.r = 0.8 + Math.random() * 2.1;
      m.max = 0.9 + Math.random() * 1.5;
      m.life = m.max;
    }
  };

  const ctx = dust.getContext("2d");
  let dusty = false;
  const drawDust = (dt) => {
    if (!dusty && !motes.some((m) => m.life > 0)) return false;
    const dpr = dust.width / (dust.clientWidth || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, dust.clientWidth, dust.clientHeight);
    const { offsetTop, offsetLeft, scrollLeft } = row.parentElement;
    const floor = offsetTop + row.offsetTop + row.offsetHeight;
    const shift = scrollLeft - offsetLeft;
    ctx.fillStyle = "#d9ccae";
    dusty = false;
    for (const m of motes) {
      if (m.life <= 0) continue;
      dusty = true;
      m.life -= dt;
      m.vx = damp(m.vx, 5, 1.9, dt);
      m.vy = damp(m.vy, 7, 1.7, dt);
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const t = clamp(m.life / m.max);
      ctx.globalAlpha = 0.62 * Math.min(1, t * 2.2) * Math.min(1, (1 - t) * 9);
      ctx.beginPath();
      ctx.ellipse(m.x - shift, m.y + floor, m.r * 1.3, m.r, m.x, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return dusty;
  };

  /* -------------------------------------------------------------- boxes */

  const place = (b) => {
    const p = b.pull.v;
    const a = b.rot.v;
    const base = plankDrop(clamp((b.left + b.w / 2) / width), wide);
    // Turned around its foot, a box still has to stand on the plank
    const sink = (b.w / 2) * Math.abs(Math.sin((a * Math.PI) / 180));
    const y = base - sink + p * 13 + b.fall;
    b.el.style.transform = `translate(${(b.x.v + b.shift.v).toFixed(2)}px, ${y.toFixed(2)}px) rotate(${a.toFixed(2)}deg) scale(${(1 + p * 0.1).toFixed(4)})`;
    b.el.style.setProperty("--pull", clamp(p, 0, 1.2).toFixed(3));
  };

  const settle = (b) => {
    for (const s of [b.x, b.shift, b.rot, b.pull]) s.set(s.t);
  };

  const moving = (s) => Math.abs(s.v - s.t) > 0.004 || Math.abs(s.vel) > 0.012;

  const finish = (b) => {
    b.mode = "gone";
    b.li.style.display = "none";
  };

  const stepOut = (b, dt) => {
    if (b.wait > 0) {
      b.wait -= dt;
      return;
    }
    b.pull.t = 0.55;
    b.pull.step(dt);
    if (b.mode === "slide") {
      b.vx = Math.min(1700, b.vx + 3000 * dt);
      b.x.v += b.vx * dt;
      b.rot.t = -7;
      if (b.left + b.w / 2 + b.x.v > width) {
        b.mode = "fall";
        b.vy = -30;
        b.rot.vel = 90 + b.vx * 0.09;
        puff(width - 20, 0, 6, 0.7);
      }
    } else {
      b.vy += 2900 * dt;
      b.vx = damp(b.vx, 160, 2.5, dt);
      b.x.v += b.vx * dt;
      b.fall += b.vy * dt;
      b.rot.v += b.rot.vel * dt;
      b.el.style.opacity = clamp(1 - (b.fall - 170) / 120);
      if (b.fall > 300) finish(b);
      place(b);
      return;
    }
    b.rot.step(dt);
    place(b);
  };

  const step = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    let busy = false;
    for (const b of bodies.values()) {
      if (b.mode === "gone") continue;
      if (b.mode !== "stand") {
        stepOut(b, dt);
        busy = true;
        continue;
      }
      if (b.wait > 0) {
        b.wait -= dt;
        busy = true;
        if (b.wait > 0) continue;
        b.rot.t = b.want.rot;
        b.shift.t = b.want.shift;
        if (b.pull.t !== b.want.pull) {
          // A breath in before it comes out
          if (b.want.pull > b.pull.t) b.pull.kick(-2.4 / b.mass);
          b.pull.t = b.want.pull;
        }
      }
      const vx = b.x.vel;
      b.x.step(dt);
      b.shift.step(dt);
      // Sliding boxes lag behind their feet
      b.rot.vel += clamp((b.x.vel - vx) * -0.06, -6, 6);
      b.rot.step(dt);
      const was = b.pull.v;
      b.pull.step(dt);
      // Pushed home, it knocks on the board behind it
      if (b.pull.t === 0 && was > 0 && b.pull.v <= 0) {
        const hit = -b.pull.vel;
        b.pull.v = 0;
        b.pull.vel = hit > 0.5 ? hit * 0.26 : 0;
        if (hit > 1.4) puff(b.left + b.w / 2, 0, 7, 0.75);
      }
      if ([b.x, b.shift, b.rot, b.pull].some(moving)) busy = true;
      else settle(b);
      place(b);
    }
    if (drawDust(dt)) busy = true;
    raf = busy && seen && !document.hidden ? requestAnimationFrame(step) : 0;
  };

  const wake = () => {
    if (raf || !seen) return;
    last = performance.now();
    raf = requestAnimationFrame(step);
  };

  /** Where everything should be, given who is out and who the pointer is on. */
  const pose = (chosen, peek) => {
    const line = [...bodies.values()]
      .filter((b) => b.mode === "stand")
      .sort((a, b) => a.order - b.order);
    const at = line.findIndex((b) => b.id === chosen);
    line.forEach((b, i) => {
      const d = at < 0 ? 99 : i - at;
      const near = Math.abs(d);
      const to = -Math.sign(d);
      const want = {
        pull: d === 0 ? 1 : b.id === peek ? 0.32 : 0,
        rot:
          d === 0
            ? b.lean * 0.25
            : near === 1
              ? to * LEAN + b.lean * 0.3
              : near === 2
                ? to * 1.7 + b.lean * 0.5
                : b.lean,
        shift: near === 1 ? to * 5 : near === 2 ? to * 3 : 0,
      };
      b.el.parentElement.style.zIndex = d === 0 ? 5 : b.id === peek ? 4 : "";
      if (d === 0 && b.pull.t < 1 && !still.matches && b.ready)
        puff(b.left + b.w / 2, 0, 9, 1);
      b.ready = true;
      b.want = want;
      if (still.matches) {
        b.rot.set(want.rot);
        b.pull.set(want.pull);
        b.shift.set(want.shift);
        b.x.set(0);
        place(b);
      } else b.wait = Math.max(0.001, near < 9 ? near * 0.034 : 0);
    });
    if (!still.matches) wake();
  };

  /** Remember a box. `li` is its place in the row, `el` the part that moves. */
  const add = (id, li, el, { order, lean, mass }) => {
    if (bodies.has(id)) return;
    bodies.set(id, {
      id,
      li,
      el,
      order,
      lean,
      mass,
      mode: "stand",
      ready: false,
      left: 0,
      w: 1,
      x: new Spring(0, 74, 13),
      shift: new Spring(0, 120, 13),
      rot: new Spring(lean, 105 / mass, 6.4 / Math.sqrt(mass)),
      pull: new Spring(0, 175 / mass, 14.5 / Math.sqrt(mass)),
      want: { pull: 0, rot: lean, shift: 0 },
      wait: 0,
      fall: 0,
      vx: 0,
      vy: 0,
    });
  };

  const measure = () => {
    width = row.parentElement.clientWidth;
    wide = roomy.matches;
    for (const b of bodies.values()) {
      if (b.mode !== "stand") continue;
      b.left = b.li.offsetLeft;
      b.w = b.li.offsetWidth;
    }
  };

  /** New set of boxes on the shelf: the rest leave, the row closes up. */
  const keep = (ids, instant) => {
    const calm = instant || still.matches;
    const all = [...bodies.values()].sort((a, b) => b.order - a.order);
    let gone = 0;
    let back = 0;
    const before = new Map(all.map((b) => [b, b.left]));
    const fresh = new Set();
    for (const b of all) {
      const stay = ids.has(b.id);
      if (stay && b.mode !== "stand") {
        b.mode = "stand";
        for (const k of ["display", "position", "left", "bottom", "zIndex"])
          b.li.style[k] = "";
        b.el.style.opacity = "";
        b.fall = 0;
        b.vx = 0;
        b.rot.set(b.lean);
        b.pull.set(0);
        fresh.add(b);
      } else if (!stay && b.mode === "stand") {
        if (calm || !wide) {
          finish(b);
          continue;
        }
        b.li.style.position = "absolute";
        b.li.style.left = `${b.left}px`;
        b.li.style.bottom = "0";
        b.li.style.zIndex = 6;
        b.mode = "slide";
        b.vx = 0;
        b.wait = gone++ * 0.07;
      }
    }
    measure();
    if (!calm)
      for (const b of all) {
        if (b.mode !== "stand") continue;
        if (fresh.has(b)) b.x.v = width - b.left + 60 + back++ * 60;
        else b.x.v += before.get(b) - b.left;
      }
    for (const b of bodies.values()) if (b.mode === "stand") place(b);
    wake();
  };

  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) wake();
  });
  io.observe(row);
  const onShow = () => !document.hidden && wake();
  document.addEventListener("visibilitychange", onShow);

  return {
    add,
    keep,
    pose,
    refresh() {
      measure();
      for (const b of bodies.values()) if (b.mode === "stand") place(b);
    },
    isWide: () => wide,
    /** Which place in the row a point is over, boxes in motion or not. */
    under(clientX) {
      const x =
        clientX -
        row.parentElement.getBoundingClientRect().left +
        row.parentElement.scrollLeft;
      for (const b of bodies.values())
        if (b.mode === "stand" && x >= b.left - 6 && x <= b.left + b.w + 6)
          return b.id;
      return null;
    },
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onShow);
    },
  };
};
