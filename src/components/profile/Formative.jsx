import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { createMemories } from "../../scene/night/memories/stage";
import {
  PAPER_TILE,
  paintDarkness,
  paintPaperTile,
} from "../../scene/night/study";
import { whenNear } from "../../utils/near";
import { whenQuiet } from "../../utils/quiet";
import { Ink, inkContext } from "../common/Ink";
import { calm } from "../common/physical";

/**
 * The games that made me want to make games. My words scroll past in front of
 * the study wall, and each one floods it with a different memory: the one in
 * the middle of the screen, or the one a hand points at.
 */
export const Formative = () => {
  const { t } = useTheme();
  const root = useRef(null);
  const canvas = useRef(null);
  const engine = useRef(null);
  const [active, setActive] = useState(-1);

  // The wallpaper around the hole
  useEffect(() => {
    let url = "";
    let gone = false;
    const stop = whenQuiet(() => {
      if (gone) return;
      const c = document.createElement("canvas");
      paintPaperTile(inkContext(c, PAPER_TILE.w, PAPER_TILE.h));
      c.toBlob((blob) => {
        if (!blob || gone) return;
        url = URL.createObjectURL(blob);
        root.current.style.setProperty("--study-wall", `url("${url}")`);
      });
    }, true);
    return () => {
      gone = true;
      stop();
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  useEffect(() => {
    const stage = canvas.current.parentElement;
    const memories = createMemories(canvas.current, { calm: calm() });
    engine.current = memories;
    let near = false;
    const size = () => {
      if (near) memories.layout(stage.offsetWidth, stage.offsetHeight);
    };
    let timer = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(size, 160);
    });
    ro.observe(stage);
    // Big paintings: they start before anybody arrives, and are only kept while
    // somebody is around
    const leaveNear = whenNear(root.current, "100% 0px", (is) => {
      near = is;
      if (near) size();
      else memories.letGo();
    });
    const leaveSeen = whenNear(stage, "0px", memories.setSeen);
    return () => {
      clearTimeout(timer);
      ro.disconnect();
      leaveNear();
      leaveSeen();
      memories.destroy();
      engine.current = null;
    };
  }, []);

  /** Where something is on the drawing. */
  const local = (clientX, clientY) => {
    const s = canvas.current.getBoundingClientRect();
    return [clientX - s.left, clientY - s.top];
  };

  /** The ink always starts at the title it belongs to. */
  const show = (i) => {
    const title = root.current.querySelectorAll(".memory-title")[i];
    const b = title.getBoundingClientRect();
    engine.current?.show(
      i,
      ...local(b.left + b.width / 2, b.top + b.height / 2),
    );
    setActive(i);
  };

  // While the page moves, the words nearest to the middle of the screen decide
  const onScroll = useEffectEvent(() => {
    const middle = window.innerHeight / 2;
    const words = [...root.current.querySelectorAll(".memory-words")];
    const away = words.map((el) => {
      const b = el.getBoundingClientRect();
      return Math.abs((b.top + b.bottom) / 2 - middle);
    });
    const i = away.indexOf(Math.min(...away));
    if (i !== active) show(i);
  });
  useEffect(() => {
    let raf = 0;
    const look = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => onScroll());
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", look);
    };
    const io = new IntersectionObserver(([e]) => {
      stop();
      if (!e.isIntersecting) return;
      window.addEventListener("scroll", look, { passive: true });
      look();
    });
    io.observe(root.current);
    return () => {
      stop();
      io.disconnect();
    };
  }, []);

  const bringToMiddle = (e) =>
    e.currentTarget
      .closest(".memory-words")
      .scrollIntoView({ block: "center" });

  // The drawing answers to a hand anywhere on this wall. It is an extra for
  // pointers only: everything it shows is also reachable through the titles.
  const onDrawing = useEffectEvent((e) => local(e.clientX, e.clientY));
  useEffect(() => {
    const el = root.current;
    const move = (e) => {
      if (e.pointerType === "touch") return;
      engine.current?.move(...onDrawing(e), e.movementX, e.movementY);
    };
    const press = (e) => {
      if (e.target.closest("button, a")) return;
      engine.current?.poke(...onDrawing(e));
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("click", press);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("click", press);
    };
  }, []);

  return (
    <div ref={root} className="formative">
      <div className="formative-stage" aria-hidden="true">
        <canvas ref={canvas} />
      </div>
      <div className="storey-inner formative-inner">
        <div className="formative-head">
          <div className="formative-words">
            <Ink
              m={60}
              cap={1}
              paint={(c, w, h) => paintDarkness(c, w, h, 7)}
            />
            <h3 className="formative-title">{t.gamesHeading}</h3>
            <p className="storey-hint">
              <span className="for-mouse">{t.gamesHint}</span>
              <span className="for-touch">{t.gamesHintTouch}</span>
            </p>
          </div>
        </div>
        <ul className="memories">
          {t.games.map((game, i) => (
            <li
              key={game.title}
              className="memory"
              data-active={active === i || undefined}
            >
              <div
                className="memory-words"
                onPointerMove={(e) => {
                  // Only a hand that moves: the page also slides words under it
                  const moved = e.movementX || e.movementY;
                  if (moved && e.pointerType !== "touch" && active !== i)
                    show(i);
                }}
              >
                <Ink
                  m={60}
                  cap={1}
                  paint={(c, w, h) => paintDarkness(c, w, h, i)}
                />
                <h4 className="memory-title">
                  <button
                    type="button"
                    onFocus={(e) =>
                      e.target.matches(":focus-visible") && bringToMiddle(e)
                    }
                    onClick={(e) => {
                      if (active !== i) bringToMiddle(e);
                      else if (e.detail)
                        engine.current?.poke(...local(e.clientX, e.clientY));
                      else engine.current?.poke();
                    }}
                  >
                    {game.title}
                  </button>
                </h4>
                <p className="memory-text">{game.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
