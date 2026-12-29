import { rng } from "../scene/math";

/*
  Runs one playable sketch on a canvas: fixed-step loop, input, resizing, pause.

  A sketch module exports default `create(host)` and returns
    {
      update(dt),        // fixed step, 1/60 s
      draw(ctx),         // canvas units are CSS pixels; host.w x host.h
      resize?(),         // host.w / host.h changed
      snap?(),           // the inside view was opened or closed while the game
                         // stands still: be there at once, nothing will ease
      destroy?(),
    }

  host:
    w, h        size of the stage in CSS pixels (portrait-ish on phones)
    narrow      true on an upright phone; otherwise w is at least 560
    lang, words the sketch's own words in the current language
    reduced     prefers-reduced-motion: no shake, no flashes, calmer motion
    xray        the "see inside" toggle: draw the maths behind the mechanic
    time        seconds played
    random()    seeded, the same run every time
    input       see below
    shake(px)   small camera shake (ignored when reduced)
    finish({ won, line })   ends the run; `line` is one short sentence to show
*/

export const STEP = 1 / 60;
const MAX_CATCH_UP = 5;
const WIDE = 560;

const createInput = (canvas, width) => {
  const held = new Set();
  const pressed = new Set();
  const released = new Set();
  const pointer = {
    x: 0,
    y: 0,
    over: false,
    down: false,
    pressed: false,
    released: false,
    // Until something points at the stage, the device is the best guess.
    touch: window.matchMedia("(hover: none)").matches,
  };
  const undo = [];
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    undo.push(() => target.removeEventListener(type, fn, opts));
  };
  const place = (e) => {
    const r = canvas.getBoundingClientRect();
    const scale = width() / r.width;
    pointer.x = (e.clientX - r.left) * scale;
    pointer.y = (e.clientY - r.top) * scale;
    pointer.touch = e.pointerType !== "mouse";
  };
  const press = (code) => {
    if (!held.has(code)) pressed.add(code);
    held.add(code);
  };
  const release = (code) => {
    if (held.delete(code)) released.add(code);
  };

  // One finger plays; a second one on the stage doesn't steal the pointer.
  let finger = null;
  on(canvas, "pointerdown", (e) => {
    if (e.button > 0 || pointer.down) return;
    finger = e.pointerId;
    place(e);
    pointer.down = true;
    pointer.pressed = true;
    pointer.over = true;
    canvas.setPointerCapture?.(e.pointerId);
  });
  on(canvas, "pointermove", (e) => {
    if (pointer.down && e.pointerId !== finger) return;
    place(e);
    pointer.over = true;
  });
  const up = (e) => {
    if (!pointer.down || e.pointerId !== finger) return;
    place(e);
    pointer.down = false;
    pointer.released = true;
    if (pointer.touch) pointer.over = false;
  };
  on(canvas, "pointerup", up);
  on(canvas, "pointercancel", up);
  on(canvas, "pointerleave", () => {
    if (!pointer.down) pointer.over = false;
  });

  return {
    pointer,
    /** Is this key held? Codes as in KeyboardEvent.code. */
    held: (...codes) => codes.some((c) => held.has(c)),
    pressed: (...codes) => codes.some((c) => pressed.has(c)),
    released: (...codes) => codes.some((c) => released.has(c)),
    /** -1..1 on each axis from arrows and WASD */
    axis: () => ({
      x:
        (held.has("ArrowRight") || held.has("KeyD") ? 1 : 0) -
        (held.has("ArrowLeft") || held.has("KeyA") ? 1 : 0),
      y:
        (held.has("ArrowDown") || held.has("KeyS") ? 1 : 0) -
        (held.has("ArrowUp") || held.has("KeyW") ? 1 : 0),
    }),
    press,
    release,
    /** Forget one-frame events; the runner calls it after each step. */
    endStep() {
      pressed.clear();
      released.clear();
      pointer.pressed = false;
      pointer.released = false;
    },
    letGo() {
      held.clear();
      pressed.clear();
      released.clear();
      pointer.down = false;
      pointer.pressed = false;
      pointer.released = false;
    },
    destroy() {
      for (const fn of undo) fn();
    },
  };
};

/**
 * Size a sketch is drawn at. Upright on a phone; anything else is a wide
 * picture, shown smaller when there is less room than it needs.
 */
const stageSize = (width, narrow) => {
  const w = Math.round(narrow ? width : Math.max(width, WIDE));
  return {
    w,
    h: Math.round(narrow ? Math.min(w * 1.18, 520) : (w * 9) / 16),
    narrow,
  };
};

export const runSketch = ({
  canvas,
  create,
  lang,
  words,
  xray = false,
  reduced = false,
  onFinish,
}) => {
  const ctx = canvas.getContext("2d");
  const input = createInput(canvas, () => host.w);
  const host = {
    w: 0,
    h: 0,
    narrow: false,
    lang,
    words,
    xray,
    reduced,
    time: 0,
    random: rng(7),
    input,
    shake(px) {
      if (!host.reduced) kick = Math.min(14, kick + px);
    },
    finish(result) {
      if (over) return;
      over = true;
      onFinish?.(result);
    },
  };
  let kick = 0;
  let over = false;
  let sketch = null;
  let raf = 0;
  let last = 0;
  let owed = 0;
  let running = false;
  let dpr = 0;

  const fit = () => {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    if (!width) return;
    const size = stageSize(width, height > width * 0.75);
    const shown = width / size.w;
    const density = Math.min(2, window.devicePixelRatio || 1) * shown;
    if (size.w === host.w && size.h === host.h && density === dpr) return;
    Object.assign(host, size);
    dpr = density;
    canvas.width = Math.round(host.w * dpr);
    canvas.height = Math.round(host.h * dpr);
    canvas.style.width = `${host.w * shown}px`;
    canvas.style.height = `${host.h * shown}px`;
    sketch?.resize?.();
    if (sketch && !running) paint();
  };

  const paint = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, host.w, host.h);
    ctx.save();
    if (kick > 0.2) {
      ctx.translate(
        Math.sin(host.time * 91) * kick,
        Math.cos(host.time * 77) * kick,
      );
    }
    sketch.draw(ctx);
    ctx.restore();
  };

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    owed += Math.min(0.25, (now - last) / 1000);
    last = now;
    let steps = 0;
    // `running` turns false inside update() when the sketch finishes.
    while (running && owed >= STEP && steps < MAX_CATCH_UP) {
      host.time += STEP;
      kick *= 0.88;
      sketch.update(STEP);
      input.endStep();
      owed -= STEP;
      steps += 1;
    }
    if (steps === MAX_CATCH_UP) owed = 0;
    paint();
  };

  fit();
  sketch = create(host);
  paint();
  const ro = new ResizeObserver(fit);
  ro.observe(canvas.parentElement);

  return {
    host,
    input,
    play() {
      if (running || over) return;
      running = true;
      last = performance.now();
      owed = 0;
      raf = requestAnimationFrame(frame);
    },
    pause() {
      if (!running) return;
      running = false;
      cancelAnimationFrame(raf);
      input.letGo();
    },
    /** Change lang, words or xray while it runs. */
    set(patch) {
      Object.assign(host, patch);
      if (running) return;
      sketch.snap?.();
      paint();
    },
    destroy() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      input.destroy();
      sketch.destroy?.();
    },
  };
};
