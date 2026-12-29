import { useRef } from "react";
import { useTheme } from "../../context/ThemeContext";
import { createPen } from "../../scene/night/ink";
import { PATCH, paintPatch } from "../../scene/night/patches";
import { nail } from "../../scene/night/timber";
import { ACHIEVEMENTS, useAchievements } from "../../state/achievements";
import { boxIn, Ink } from "../common/Ink";
import { swing } from "../common/physical";

/** One scrap of cloth, or the chalk line where it will be sewn. */
export const Patch = ({ id, sewn = true, className = "" }) => (
  <span className={`patch ${className}`} aria-hidden="true">
    <Ink
      deps={[id, sewn]}
      paint={(ctx, w) => {
        ctx.scale(w / PATCH, w / PATCH);
        paintPatch(ctx, id, sewn);
      }}
    />
  </span>
);

/**
 * The red thread they hang from. It runs behind the patches, lowest where one
 * is tied to it, and the nails stand in the gaps between them.
 */
const paintLine = (ctx, w, patches) => {
  const at = patches.map((el) => boxIn(el, el.closest("ul")));
  const step = at[1].x - at[0].x;
  if (!step) return; // a plain list, nothing hangs
  const pen = createPen(ctx, 71);
  const nails = at.map((b) => [b.x + (b.w + step) / 2, -17]);
  nails.unshift([-5, -8]);
  nails[nails.length - 1] = [w - 6, -14];
  for (let i = 1; i < nails.length; i++) {
    const [a, b] = [nails[i - 1], nails[i]];
    const sag = 0.1 * (b[0] - a[0]);
    const l = [];
    for (let t = 0; t <= 1.001; t += 0.125)
      l.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t + 4 * sag * t * (1 - t),
      ]);
    pen.line(l, { w: 4.4, taper: 0, wob: 0.6 });
    pen.line(l, { w: 2.4, taper: 0, wob: 0.6, color: "#c2352f" });
  }
  for (const [x, y] of nails) nail(pen, x, y, 3.8);
};

/** What has been found so far, with a hint for the rest. */
export const Patches = () => {
  const { t } = useTheme();
  const { unlocked } = useAchievements();
  const list = useRef(null);
  const { title, intro, count, items, sewn, missing } = t.patches;

  return (
    <section className="patches" aria-labelledby="patches-title">
      <div className="patches-head">
        <h3 id="patches-title" className="patches-title">
          {title}
        </h3>
        <p className="patches-intro">
          {intro}{" "}
          <span className="patches-count">
            {count(unlocked.length, ACHIEVEMENTS.length)}.
          </span>
        </p>
      </div>
      <ul ref={list} className="patches-list">
        {ACHIEVEMENTS.map((id) => {
          const has = unlocked.includes(id);
          const item = items[id];
          return (
            <li
              key={id}
              className="patch-item"
              data-sewn={has || undefined}
              onPointerEnter={(e) =>
                swing(e.currentTarget.querySelector(".patch"), has ? 7 : 3)
              }
            >
              <Patch id={id} sewn={has} />
              <div>
                <p className="patch-name">
                  {item.name}
                  <span className="sr-only">. {has ? sewn : missing}.</span>
                </p>
                <p className="patch-text">{has ? item.done : item.hint}</p>
              </div>
            </li>
          );
        })}
        <li className="patches-thread" aria-hidden="true">
          <Ink
            m={44}
            paint={(ctx, w) =>
              paintLine(ctx, w, [...list.current.querySelectorAll(".patch")])
            }
          />
        </li>
      </ul>
    </section>
  );
};
