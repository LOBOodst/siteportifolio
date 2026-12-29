import { useEffect, useRef } from "react";
import { whenNear } from "../../utils/near";
import { afterFirstScreen, inSlices, whenQuiet } from "../../utils/quiet";

/*
  Ink that lives on the page: canvases that paint themselves once, behind real
  text, and again only when that text changes size. Pieces about to be seen are
  painted at once; far away ones wait for quiet moments, a few at a time, ahead
  of the scroll. The big ones take a lot of memory, so they exist only within a
  few screens of the visitor.
*/

const MAX_PIXELS = 5.4e6;
export const AROUND = "150% 0px";
/** Whether an element's drawing is worth letting go of when it is far away. */
export const isBig = (el) => el.offsetWidth * el.offsetHeight > 5e4;

/** Sizes a canvas in CSS pixels and returns a context scaled for the screen. */
export const inkContext = (canvas, w, h, cap = 2) => {
  const dpr = Math.min(
    cap,
    window.devicePixelRatio || 1,
    Math.sqrt(MAX_PIXELS / Math.max(1, w * h)),
  );
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  return ctx;
};

/** Where an element sits inside `root`, ignoring any rotation on the way. */
export const boxIn = (el, root) => {
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== root; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
};

/**
 * Paints `canvas` whenever `key()` changes. `key` describes the layout the
 * drawing depends on; nothing is painted while it is empty. A `paint` that
 * takes long is a generator, and runs in slices. `host` carries `data-inked`
 * while its drawing is there.
 */
const keepPainted = (canvas, host, watch, key, paint) => {
  let near = false;
  let last = "";
  let timer = 0;
  let job = null;
  let stop = () => {};
  let cancel = () => {};
  let callOff = () => {};
  const done = () => {
    job = null;
    host.dataset.inked = "";
  };
  const run = (urgent) => {
    const now = near && key();
    if (now && now !== last) {
      last = now;
      stop();
      job = paint();
      if (!job) done();
    }
    if (job) stop = inSlices(job, done, urgent);
  };
  const letGo = () => {
    near = false;
    last = "";
    cancel();
    callOff();
    stop();
    job = null;
    canvas.width = 0;
    delete host.dataset.inked;
  };
  const leaveAround = whenNear(host, AROUND, (around) => {
    if (!around && isBig(host)) letGo();
    else if (!near)
      cancel = whenQuiet(() => {
        near = true;
        run();
      });
  });
  const leaveNear = whenNear(host, "500px", (soon) => {
    if (!soon) return;
    near = true;
    callOff = afterFirstScreen(() => run(true));
  });
  const ro = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(run, last ? 120 : 0, true);
  });
  for (const el of watch) ro.observe(el);
  return () => {
    cancel();
    callOff();
    stop();
    clearTimeout(timer);
    leaveAround();
    leaveNear();
    ro.disconnect();
  };
};

/**
 * A drawing the size of its parent plus a margin `m` on every side.
 * `paint(ctx, w, h)` gets a context whose origin is the parent's corner. Until
 * the parent carries `data-inked`, its text stays readable on a plain colour.
 */
export const Ink = ({ paint, m = 0, cap = 2, deps = [], className = "" }) => {
  const ref = useRef(null);
  const fn = useRef(paint);
  fn.current = paint;
  useEffect(() => {
    const canvas = ref.current;
    const host = canvas.parentElement;
    return keepPainted(
      canvas,
      host,
      [host],
      () => host.offsetWidth && `${host.offsetWidth}x${host.offsetHeight}`,
      () => {
        const w = host.offsetWidth;
        const h = host.offsetHeight;
        const ctx = inkContext(canvas, w + m * 2, h + m * 2, cap);
        ctx.translate(m, m);
        fn.current(ctx, w, h);
      },
    );
  }, [m, cap, ...deps]);
  return (
    <canvas
      ref={ref}
      className={`ink ${className}`}
      style={{ left: -m, top: -m }}
      aria-hidden="true"
    />
  );
};

/** A drawing with a size of its own (a tool, the thing in a drawer). */
export const Prop = ({ w, h, paint }) => {
  const ref = useRef(null);
  const fn = useRef(paint);
  fn.current = paint;
  useEffect(() => {
    const canvas = ref.current;
    return keepPainted(
      canvas,
      canvas,
      [],
      () => `${w}x${h}`,
      () => {
        fn.current(inkContext(canvas, w, h));
      },
    );
  }, [w, h]);
  return (
    <canvas ref={ref} style={{ width: w, height: h }} aria-hidden="true" />
  );
};

/**
 * A drawing behind a whole room of the page. Elements inside it that carry
 * `data-ink="name"` are measured and handed to the painter by name, so
 * furniture is drawn where the text needs it:
 * `paint(ctx, w, h, { name: [{ x, y, w, h, el }] })`, a generator. The room on
 * show stays until the new one is whole.
 */
export const InkRoom = ({ paint, cap = 1.5, deps = [], className = "" }) => {
  const ref = useRef(null);
  const fn = useRef(paint);
  fn.current = paint;
  useEffect(() => {
    const canvas = ref.current;
    const host = canvas.parentElement;
    const parts = [...host.querySelectorAll("[data-ink]")];
    let boxes = {};
    const measure = () => {
      boxes = {};
      for (const el of parts) {
        const box = boxIn(el, host);
        if (!box.w) continue;
        boxes[el.dataset.ink] ??= [];
        boxes[el.dataset.ink].push({ ...box, el });
      }
      const all = Object.entries(boxes).map(
        ([k, list]) => `${k}:${list.map((b) => [b.x, b.y, b.w, b.h])}`,
      );
      return (
        host.offsetWidth &&
        `${host.offsetWidth}x${host.offsetHeight} ${all.join(" ")}`
      );
    };
    return keepPainted(canvas, host, [host, ...parts], measure, function* () {
      const w = host.offsetWidth;
      const h = host.offsetHeight;
      // Until there is something to see the canvas is invisible (world.css)
      const shown = "inked" in host.dataset;
      const sheet = shown ? document.createElement("canvas") : canvas;
      yield* fn.current(inkContext(sheet, w, h, cap), w, h, boxes);
      if (!shown) return;
      inkContext(canvas, w, h, cap).drawImage(sheet, 0, 0, w, h);
      sheet.width = 0;
    });
  }, [cap, ...deps]);
  return (
    <canvas ref={ref} className={`ink-room ${className}`} aria-hidden="true" />
  );
};
