import { useEffect, useImperativeHandle, useRef } from "react";
import { createPen, ellipse } from "../../scene/night/ink";
import { crateBox } from "../../scene/night/post/cellar";
import { createPostroom, EDGE } from "../../scene/night/post/postroom";
import { whenNear } from "../../utils/near";
import { inSlices, whenQuiet } from "../../utils/quiet";
import { AROUND, boxIn, inkContext } from "../common/Ink";
import { calm } from "../common/physical";

const paintFlame = (ctx) => {
  const pen = createPen(ctx, 12);
  pen.shape(
    [
      [20, 50],
      [9, 38],
      [14, 22],
      [21, 4, 1],
      [28, 24],
      [31, 38],
    ],
    { fill: "#f0a636", w: 2.2, blotch: 0, edge: 0.12 },
  );
  pen.shape(ellipse(20.5, 38, 6, 10, 9), {
    fill: "#fff3c6",
    w: 0,
    blotch: 0,
    edge: 0,
  });
};

/**
 * The bottom of the house, where the post comes down. `dropRef.current()` sends
 * one more letter down the pipe. The heap lives in the slot of the page that
 * the words leave free, and reaches as far as the window does.
 */
export const Cellar = ({ dropRef }) => {
  const slot = useRef(null);
  const canvas = useRef(null);
  const flame = useRef(null);
  const room = useRef(null);

  useEffect(() => {
    const post = createPostroom(canvas.current, { calm: calm() });
    room.current = post;
    const host = slot.current;
    const footer = host.closest(".contact");
    paintFlame(inkContext(flame.current, 40, 56));
    let near = false;
    let key = "";
    let job = null;
    let stop = () => {};
    const size = () => {
      if (!near) return;
      const s = boxIn(host, footer);
      const now = `${footer.offsetWidth} ${s.x} ${s.y} ${s.w} ${s.h}`;
      if (!s.w || now === key) return;
      key = now;
      const wide = s.x > 300;
      const k = wide ? 1 : 0.7;
      const over = 26; // room below the floor for letters that dip
      const x0 = wide ? s.x - 8 - EDGE : 0;
      const w = footer.offsetWidth - x0;
      const y0 = wide ? 0 : s.y;
      const floor = s.y + s.h - y0;
      const c = crateBox(wide);
      const sx = s.x - x0;
      const route = wide
        ? [
            [sx + s.w * 0.83, -14],
            [sx + s.w * 0.83, floor * 0.12],
            [sx + s.w * 0.825, floor * 0.24],
            [sx + s.w * 0.79, floor * 0.335],
            [sx + s.w * 0.7, floor * 0.405],
            [sx + s.w * 0.645, floor * 0.45],
          ]
        : [
            [w + 16, 44],
            [w - 40, 42],
            [w * 0.76, 44],
            [w * 0.68, 62],
            [w * 0.645, 92],
          ];
      stop();
      job = post.layout({
        x: x0 - s.x,
        y: y0 - s.y,
        w,
        h: floor + over,
        floor,
        k,
        wide,
        pipe: wide ? 31 : 20,
        crate: { x: sx + c.x, w: c.w, h: c.h },
        route,
      });
      stop = inSlices(job);
    };
    const cancel = whenQuiet(() => {
      near = true;
      size();
    });
    const leaveNear = whenNear(host, "700px", (is) => {
      if (!is) return;
      near = true;
      size();
      if (job) stop = inSlices(job, undefined, true);
    });
    const leaveAround = whenNear(host, AROUND, post.setNear);
    let greeted = false;
    const seen = new IntersectionObserver(
      ([e]) => {
        post.setSeen(e.isIntersecting);
        host.toggleAttribute("data-away", !e.isIntersecting);
        // Somebody came all the way down: one letter arrives by itself
        if (greeted || calm() || e.intersectionRatio < 0.5) return;
        greeted = true;
        post.send();
      },
      { threshold: [0, 0.5] },
    );
    seen.observe(host);
    let timer = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(size, 140);
    });
    ro.observe(host);
    ro.observe(footer);
    return () => {
      cancel();
      stop();
      clearTimeout(timer);
      leaveNear();
      leaveAround();
      seen.disconnect();
      ro.disconnect();
      post.destroy();
      room.current = null;
    };
  }, []);

  useImperativeHandle(dropRef, () => () => room.current?.send(), []);

  return (
    <div
      ref={slot}
      data-ink="slot"
      data-pipe=""
      className="cellar-slot"
      aria-hidden="true"
    >
      <div className="candle">
        <canvas ref={flame} />
      </div>
      <canvas ref={canvas} className="cellar-live" />
    </div>
  );
};
