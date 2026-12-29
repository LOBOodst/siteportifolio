import { useEffect, useRef } from "react";
import {
  HUNG,
  hungPivot,
  paintFrame,
  paintHung,
  paintTile,
  TILE,
} from "../../scene/night/decor";
import { whenNear } from "../../utils/near";
import { afterFirstScreen, whenQuiet } from "../../utils/quiet";
import { AROUND, isBig } from "./Ink";
import { useSwing } from "./useSwing";

/*
  Drawn pieces of the house around the room: picture frames, wallpaper. Each
  paints itself once when it comes near the viewport, and again only if its
  size changes or if it was let go of while the visitor was far away.
*/

/** Calls `paint(canvas, box)` when visible soon, resized, or `deps` change. */
export const usePainted = (paint, deps) => {
  const ref = useRef(null);
  const fn = useRef(paint);
  fn.current = paint;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let near = false;
    let key = "";
    const run = () => {
      if (!near) return;
      // The size it was laid out at, however it is turned or scaled right now.
      const { left, top, width, height } =
        canvas.parentElement.getBoundingClientRect();
      const box = {
        left,
        top,
        width: canvas.parentElement.offsetWidth || width,
        height: canvas.parentElement.offsetHeight || height,
      };
      const now = `${Math.round(box.width)}x${Math.round(box.height)}`;
      if (now === key || !box.width) return;
      key = now;
      fn.current(canvas, box);
    };
    // On screen: paint now. Anything else waits for its turn.
    const at = canvas.parentElement.getBoundingClientRect();
    if (at.top < innerHeight && at.bottom > 0) {
      near = true;
      run();
    } else canvas.width = 0;
    const host = canvas.parentElement;
    let callOff = () => {};
    let cancel = () => {};
    const ro = new ResizeObserver(run);
    ro.observe(host);
    // Painted in quiet moments, ahead of the scroll.
    const leaveAround = whenNear(host, AROUND, (around) => {
      if (!around && isBig(host)) {
        near = false;
        key = "";
        cancel();
        callOff();
        canvas.width = 0;
      } else if (!near)
        cancel = whenQuiet(() => {
          near = true;
          run();
        });
    });
    const leaveNear = whenNear(host, "700px", (soon) => {
      if (!soon || near) return;
      near = true;
      callOff = afterFirstScreen(run);
    });
    return () => {
      cancel();
      callOff();
      leaveAround();
      leaveNear();
      ro.disconnect();
    };
  }, [...deps]);
  return ref;
};

export const prepare = (canvas, w, h, cap = 2) => {
  const dpr = Math.min(cap, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  return ctx;
};

/**
 * Inked frame around a picture, hanging from a nail and swinging when touched.
 * `seed` picks one of the plain wooden ones; `kind` a large one with its own
 * character ("briar" or "planks").
 */
export const PictureFrame = ({ seed = 0, kind, children }) => {
  const swing = useSwing({
    rest: kind ? HANG[kind] : [-0.7, 0.8, -0.3][seed % 3],
    weight: kind ? 1.9 : 1,
    reach: kind ? 2.6 : 4,
  });
  const ref = usePainted(
    (canvas, { width: w, height: h }) => {
      const m = kind ? HUNG[kind].m : 34;
      const up = kind ? HUNG[kind].up : m + 40;
      const ctx = prepare(canvas, w + m * 2, h + m + up);
      canvas.style.left = `${-m}px`;
      canvas.style.top = `${-up}px`;
      ctx.translate(m, up);
      if (kind) {
        const [x, y] = hungPivot(w, kind);
        canvas.parentElement.style.transformOrigin = `${x}px ${-y}px`;
        paintHung(ctx, w, h, kind);
      } else paintFrame(ctx, w, h, seed, { m, top: up - m });
    },
    [seed, kind],
  );
  return (
    <span className="picture" ref={swing}>
      <canvas ref={ref} className="picture-frame" aria-hidden="true" />
      {children}
    </span>
  );
};

/** Nobody owned a spirit level: how far off each large frame hangs. */
const HANG = { briar: -1.1, planks: 0.9 };

/** Paints the wallpaper once and hands it to CSS as --wall. */
export const useWallpaper = () => {
  useEffect(() => {
    let url = "";
    let alive = true;
    const c = document.createElement("canvas");
    paintTile(prepare(c, TILE.w, TILE.h));
    c.toBlob((blob) => {
      if (!blob || !alive) return;
      url = URL.createObjectURL(blob);
      document.documentElement.style.setProperty("--wall", `url("${url}")`);
    });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
};
