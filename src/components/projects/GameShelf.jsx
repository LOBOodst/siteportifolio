import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useTheme } from "../../context/ThemeContext";
import { BOX_PAD, boxOf, paintBox, paintShelf } from "../../scene/night/shelf";
import { whenNear } from "../../utils/near";
import { ENGINE_FAMILIES, getEngineFamily } from "../common/EngineMark";
import { AROUND } from "../common/Ink";
import { Painted } from "../common/Painted";
import { calm } from "../common/physical";
import { ShelfCandle } from "./Candles";
import { OpenBox } from "./OpenBox";
import { ProjectLink } from "./ProjectParts";
import { Cobweb, HangingKey, NextPlace } from "./ShelfFinds";
import { createShelf, WIDE } from "./shelfPhysics";

const subscribeWide = (fn) => {
  const q = window.matchMedia(WIDE);
  q.addEventListener("change", fn);
  return () => q.removeEventListener("change", fn);
};
const useWide = () =>
  useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches);

const middle = (el) => el.offsetLeft + el.offsetWidth / 2;

/** One closed box. It is a link: choosing is a hover, opening is a click. */
const GameBox = ({ project, chosen, out, onFocus, onClick, bind }) => {
  const { lang, t } = useTheme();
  const B = boxOf(project.id);
  const told = [
    ENGINE_FAMILIES[getEngineFamily(project)].label,
    project.type[lang],
    project.role?.[lang],
    project.facts?.team?.[lang],
  ].filter(Boolean);
  return (
    <li
      ref={(el) => bind(project.id, el)}
      className="shelf-slot"
      inert={out}
      style={{ "--w": B.w, "--h": B.h }}
    >
      <ProjectLink
        project={project}
        className="game-box"
        data-label={B.label ? "paper" : "cloth"}
        data-at={B.at}
        aria-current={chosen || undefined}
        aria-describedby={`box-${project.id}`}
        draggable={false}
        onFocus={onFocus}
        onClick={onClick}
        onDragStart={(e) => e.preventDefault()}
      >
        <Painted
          pad={BOX_PAD}
          deps={[project.id]}
          paint={(ctx, w, h) => paintBox(ctx, w, h, project.id)}
        />
        <span className="game-box-title" style={{ "--t": B.title }}>
          {project.title}
        </span>
      </ProjectLink>
      <span id={`box-${project.id}`} hidden>
        {`${told.join(". ")}. ${project.concept[lang]} ${t.shelfOpens}`}
      </span>
    </li>
  );
};

/**
 * A crooked shelf of game boxes. One box is always pulled out and lies open:
 * above the shelf where there is room, below it on a phone. Hovering, focus,
 * arrow keys, dragging along the row, swiping and prev/next all choose; a click
 * (or a second tap) opens the project page.
 */
export const GameShelf = ({ projects, visible }) => {
  const { t } = useTheme();
  const wide = useWide();
  // Start in the middle of the row, so there is something on both sides
  const [picked, setPicked] = useState(
    projects[Math.floor((projects.length - 1) / 2)]?.id,
  );
  const at = Math.max(
    0,
    visible.findIndex((p) => p.id === picked),
  );
  const chosen = visible[at]?.id;
  const ids = visible.map((p) => p.id).join(" ");

  const rowRef = useRef(null);
  const scrollRef = useRef(null);
  const dustRef = useRef(null);
  const placeRef = useRef(null);
  const placeWas = useRef(null);
  const slots = useRef(new Map());
  const shelf = useRef(null);
  const live = useRef({});
  live.current = { chosen, visible };
  const peek = useRef(null);
  const dwell = useRef(0);
  const auto = useRef(0); // until when the row is scrolling by itself

  const bind = useCallback((id, el) => {
    if (el) slots.current.set(id, el);
    else slots.current.delete(id);
  }, []);

  /* The physics lives outside React and only writes transforms. */
  useLayoutEffect(() => {
    const s = createShelf({ row: rowRef.current, dust: dustRef.current });
    shelf.current = s;
    projects.forEach((p, order) => {
      const li = slots.current.get(p.id);
      const B = boxOf(p.id);
      s.add(p.id, li, li.querySelector(".game-box"), {
        order,
        lean: B.lean,
        mass: (B.w * B.h) / 31000,
      });
    });
    s.keep(new Set(live.current.visible.map((p) => p.id)), true);
    s.pose(live.current.chosen);
    let near = false;
    const size = () => {
      const d = dustRef.current;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      d.width = near ? Math.round(d.clientWidth * dpr) : 0;
      d.height = Math.round(d.clientHeight * dpr);
      s.refresh();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(rowRef.current);
    ro.observe(scrollRef.current);
    const leaveNear = whenNear(rowRef.current, AROUND, (is) => {
      near = is;
      size();
    });
    return () => {
      ro.disconnect();
      leaveNear();
      s.destroy();
    };
  }, [projects]);

  const shown = useRef(ids);
  useLayoutEffect(() => {
    const place = placeRef.current;
    if (shown.current !== ids) {
      shown.current = ids;
      shelf.current.keep(new Set(ids.split(" ")));
      // The free place moves along with the row
      const d = placeWas.current - middle(place);
      if (d && !calm())
        place.animate(
          [{ transform: `translateX(${d}px)` }, { transform: "none" }],
          { duration: 620, easing: "cubic-bezier(0.3, 1.25, 0.5, 1)" },
        );
    }
    placeWas.current = middle(place);
    shelf.current.pose(chosen, peek.current);
  }, [chosen, ids]);

  /** On a phone, bring a box to the middle of the row (never moves the page). */
  const centre = useCallback((id, behavior = "smooth") => {
    const li = slots.current.get(id);
    const el = scrollRef.current;
    if (!li || el.scrollWidth <= el.clientWidth + 2) return;
    auto.current = performance.now() + (behavior === "smooth" ? 700 : 60);
    el.scrollTo({
      left: li.offsetLeft + li.offsetWidth / 2 - el.clientWidth / 2,
      behavior: calm() ? "auto" : behavior,
    });
  }, []);

  const choose = useCallback(
    (id, { scroll = true } = {}) => {
      if (!id) return;
      clearTimeout(dwell.current);
      setPicked(id);
      if (scroll) centre(id);
    },
    [centre],
  );

  const step = (dir) => {
    const next = visible[(at + dir + visible.length) % visible.length];
    choose(next?.id);
  };

  // The filter may take the chosen box away: start again from the first. The
  // same when a turned tablet makes the row scroll: the chosen one in the middle.
  useEffect(() => {
    const now = live.current.chosen;
    if (!ids.split(" ").includes(now)) return;
    setPicked(now);
    if (!wide) centre(now, "auto");
  }, [ids, centre, wide]);

  /* Swiping: whatever stops in the middle is chosen. */
  useEffect(() => {
    const el = scrollRef.current;
    let raf = 0;
    const read = () => {
      raf = 0;
      if (performance.now() < auto.current) return;
      if (el.scrollWidth <= el.clientWidth + 2) return;
      const mid = el.scrollLeft + el.clientWidth / 2;
      let best = null;
      let gap = Number.POSITIVE_INFINITY;
      for (const p of live.current.visible) {
        const li = slots.current.get(p.id);
        const d = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid);
        if (d < gap) {
          gap = d;
          best = p.id;
        }
      }
      if (best && best !== live.current.chosen) setPicked(best);
    };
    const onScroll = () => {
      raf ||= requestAnimationFrame(read);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", onScroll);
    };
  }, []);

  /* Pointer over the row. Measured against the places, not the moving boxes. */
  const riffle = useRef(null);
  const hoverTo = (e) => {
    const s = shelf.current;
    if (!s.isWide()) return;
    const id = s.under(e.clientX);
    const touch = e.pointerType !== "mouse";
    const held = riffle.current?.id === e.pointerId && e.buttons & 1;
    if (touch && !held) return;
    if (held && Math.abs(e.clientX - riffle.current.x) > 12)
      riffle.current.moved = true;
    if (touch || (held && riffle.current.moved)) {
      // Running a finger along the boxes, like records in a crate
      if (riffle.current.moved && id && id !== chosen) choose(id);
      return;
    }
    if (id === peek.current) return;
    peek.current = id;
    clearTimeout(dwell.current);
    s.pose(chosen, id);
    // Passing over on the way to somewhere else doesn't change the page
    if (id && id !== chosen) dwell.current = setTimeout(() => choose(id), 110);
  };
  const leave = () => {
    clearTimeout(dwell.current);
    peek.current = null;
    shelf.current.pose(chosen, null);
  };
  useEffect(() => () => clearTimeout(dwell.current), []);

  const clickBox = (e, id) => {
    // Detail is 0 when the click comes from a key: that one always counts
    if (e.detail && riffle.current?.moved) {
      riffle.current = null;
      e.preventDefault();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    // A finger can't hover: the first tap pulls the box out, the second opens.
    const { type, was } = (e.detail && riffle.current) || {};
    if (type && type !== "mouse" && was !== id) {
      e.preventDefault();
      choose(id);
    }
  };

  const onKeyDown = (e) => {
    const next = {
      ArrowRight: visible[(at + 1) % visible.length],
      ArrowLeft: visible[(at - 1 + visible.length) % visible.length],
      Home: visible[0],
      End: visible[visible.length - 1],
    }[e.key];
    if (!next || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    slots.current
      .get(next.id)
      ?.querySelector("a")
      .focus({ preventScroll: wide });
  };

  const row = (
    <div key="row" className="shelf-body">
      <Painted
        className="shelf-art"
        deps={[wide]}
        cap={1.75}
        pad={[0, 0, 0]}
        paint={(ctx, w, h) => {
          const box = scrollRef.current;
          paintShelf(ctx, w, {
            upper: 6,
            floor: box.offsetTop + box.offsetHeight - 40,
            ground: h - 3,
            wide,
          });
        }}
      />
      <Cobweb />
      <div ref={scrollRef} className="shelf-scroll">
        <div
          ref={rowRef}
          className="shelf-row"
          onPointerMove={hoverTo}
          onPointerLeave={leave}
          onPointerDown={(e) => {
            riffle.current = {
              id: e.pointerId,
              type: e.pointerType,
              x: e.clientX,
              moved: false,
              was: chosen,
            };
          }}
        >
          <ul aria-labelledby="shelf-heading" onKeyDown={onKeyDown}>
            {projects.map((p) => (
              <GameBox
                key={p.id}
                project={p}
                chosen={p.id === chosen}
                out={!visible.includes(p)}
                bind={bind}
                onFocus={(e) => {
                  // A press also focuses; that is left to the click
                  if (e.currentTarget.matches(":focus-visible")) choose(p.id);
                }}
                onClick={(e) => clickBox(e, p.id)}
              />
            ))}
          </ul>
          <NextPlace ref={placeRef}>{t.shelfGap}</NextPlace>
        </div>
      </div>
      <canvas ref={dustRef} className="shelf-dust" aria-hidden="true" />
      <HangingKey />
    </div>
  );
  const open = (
    <div key="open" className="shelf-open">
      <ShelfCandle />
      {projects.map((p) => (
        <OpenBox
          key={p.id}
          project={p}
          on={p.id === chosen}
          stacked={!wide}
          onStep={step}
        />
      ))}
    </div>
  );

  return (
    <div className="shelf" data-wide={wide || undefined}>
      <h3 id="shelf-heading" className="sr-only">
        {t.shelfLabel}
      </h3>
      {/* The keyboard goes from top to bottom, like the eye. */}
      {wide ? [open, row] : [row, open]}
    </div>
  );
};
