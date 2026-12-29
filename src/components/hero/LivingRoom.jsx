import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { createRoom } from "../../scene/engine";
import { boxOf, dialBox, reach } from "../../scene/layout";
import { night } from "../../scene/night/live";
import { unlock } from "../../state/achievements";
import "../../styles/room.css";
import { getHeroUrl } from "../../utils/media";
import { firstScreenDone } from "../../utils/quiet";
import { calm } from "../common/physical";

// Tab order, and stacking order where two of them overlap.
const SPOTS = [
  "window",
  "tv",
  "dial",
  "letter",
  "shelf",
  "lantern",
  "box",
  "clock",
  "horn",
  "tank",
  "ball",
];
// Two places in the room lead somewhere else on the page.
const LINKS = { shelf: "#tour-profile", letter: "#contact" };
// These two can be dragged as well as pressed.
const DRAGGED = ["window", "ball"];
// Playing with all of these (the ones this screen has) is an achievement.
const COLLECT = ["lantern", "clock", "horn", "tank", "box", "ball"];

// Labels stay on screen: too near a side, they start from that side instead.
// The dial's label sits to its right, the others are centred.
const TAG_ROOM = 110;
const tagSide = (id, box, width) => {
  const middle = box.x + box.w / 2;
  if (middle + (id === "dial" ? 2 : 1) * TAG_ROOM > width)
    return { side: "right", inset: box.x + box.w - width + 8 };
  if (middle < TAG_ROOM) return { side: "left", inset: 8 - box.x };
  return null;
};

/**
 * The living room behind the hero text, plus one real link or button on top of
 * every object that does something. `textRef` and `captionRef` tell the room
 * where the wall must stay bare and where the floor is cut.
 */
export const LivingRoom = ({ rootRef, textRef, captionRef }) => {
  const { t, projects, openProject } = useTheme();
  const stageRef = useRef(null);
  const ballRef = useRef(null);
  const ballAt = useRef("");
  const engine = useRef(null);
  const used = useRef(new Set());
  const [spots, setSpots] = useState([]);
  const [now, setNow] = useState({ lamp: true, curtains: false, box: false });
  const [channel, setChannel] = useState(0);

  useEffect(() => {
    const root = rootRef.current;
    const room = createRoom({
      root,
      stage: stageRef.current,
      style: night,
      reduced: calm(),
      // The buttons follow the painting: none before it, none where it isn't.
      onReady: (L) => {
        firstScreenDone();
        const boxes = Object.fromEntries(
          Object.values(L.items).map((it) => [it.id, boxOf(it)]),
        );
        boxes.dial = dialBox(L.items.tv);
        const size = Math.max(48, night.ballRadius * L.walk.k * 2.2);
        boxes.ball = { x: 0, y: 0, w: size, h: size };
        setSpots(
          SPOTS.filter((id) => boxes[id]).map((id) => {
            if (id === "ball") return { id, box: boxes[id] };
            const box = reach(boxes[id]);
            return { id, box, tag: tagSide(id, box, root.clientWidth) };
          }),
        );
      },
      onChange: setNow,
      onChannel: setChannel,
      // Every frame while it rolls, so it goes around React.
      onBall: (x, y) => {
        ballAt.current = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        if (ballRef.current) ballRef.current.style.transform = ballAt.current;
      },
    });
    engine.current = room;

    let timer = 0;
    let key = "";
    const measure = () => {
      const r = root.getBoundingClientRect();
      const b = textRef.current.getBoundingClientRect();
      const text = {
        x: b.left - r.left,
        y: b.top - r.top,
        w: b.width,
        h: b.height,
      };
      const capH = captionRef.current?.getBoundingClientRect().height ?? 0;
      const next = [r.width, r.height, text.x, text.y, b.width, b.height, capH]
        .map(Math.round)
        .join();
      if (next === key) return;
      key = next;
      room.layout({ text, capH });
    };
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 140);
    };
    const ro = new ResizeObserver(later);
    // The text decides the size of the bare wall, so wait for its typeface.
    const fonts = document.fonts.load('400 60px "Amarante"').catch(() => {});
    let live = true;
    Promise.race([fonts, new Promise((r) => setTimeout(r, 900))]).then(() => {
      if (!live) return;
      measure();
      ro.observe(root);
      ro.observe(textRef.current);
    });
    return () => {
      live = false;
      clearTimeout(timer);
      ro.disconnect();
      room.destroy();
      engine.current = null;
    };
  }, [rootRef, textRef, captionRef]);

  // A ball at rest reports nothing, so a new button starts where it lies.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the buttons are laid out again
  useLayoutEffect(() => {
    if (ballRef.current) ballRef.current.style.transform = ballAt.current;
  }, [spots]);

  // Real frames from the games play on the TV.
  const shows = useMemo(
    () =>
      projects
        .map((project) => ({ project, src: getHeroUrl(project) }))
        .filter((s) => s.src),
    [projects],
  );
  useEffect(() => {
    const imgs = shows.map(() => {
      const img = new Image();
      img.decoding = "async";
      return img;
    });
    // The first picture now, the others once it is up.
    imgs[0].src = shows[0].src;
    const rest = () => {
      for (let i = 1; i < imgs.length; i++) imgs[i].src = shows[i].src;
    };
    imgs[0].addEventListener("load", rest, { once: true });
    imgs[0].addEventListener("error", rest, { once: true });
    engine.current?.setPictures(imgs);
  }, [shows]);

  const show = shows[channel]?.project;
  const names = t.roomObjects;
  const label = {
    ...names,
    tv: names.tv.replace("{game}", show?.title ?? ""),
    lantern: now.lamp ? names.lantern : names.lanternBack,
    window: now.curtains ? names.windowBack : names.window,
    box: now.box ? names.boxBack : names.box,
  };

  const use = (id) => {
    const room = engine.current;
    if (!room || room.wasDrag()) return;
    if (id === "tv") {
      if (show) openProject(show);
      return;
    }
    room.use(id);
    note(id);
  };
  const note = (id) => {
    if (!COLLECT.includes(id)) return;
    used.current.add(id);
    const here = spots.map((s) => s.id).filter((s) => COLLECT.includes(s));
    if (here.every((s) => used.current.has(s))) unlock("toys");
  };
  const grab = (id, e) => {
    if (e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    engine.current?.grab(id, e);
  };

  return (
    <>
      <div ref={stageRef} className="room-stage" aria-hidden="true" />

      {spots.map(({ id, box, tag }) => {
        const hover = (on) => () => engine.current?.hover(id, on);
        const common = {
          className: `toy toy-${id}`,
          "data-side": tag?.side,
          style: {
            left: box.x,
            top: box.y,
            width: box.w,
            height: box.h,
            "--tag-inset": tag && `${Math.max(0, Math.round(tag.inset))}px`,
          },
          onPointerEnter: hover(true),
          onPointerLeave: hover(false),
          onFocus: hover(true),
          onBlur: hover(false),
        };

        if (LINKS[id])
          return (
            <a key={id} href={LINKS[id]} {...common}>
              <span className={id === "letter" ? "toy-note" : "toy-tag"}>
                {label[id]}
              </span>
            </a>
          );
        return (
          <button
            key={id}
            type="button"
            ref={id === "ball" ? ballRef : undefined}
            aria-label={label[id]}
            onClick={() => use(id)}
            onPointerDown={
              DRAGGED.includes(id) ? (e) => grab(id, e) : undefined
            }
            // Let go, not scrolled away: a throw counts as playing.
            onPointerUp={DRAGGED.includes(id) ? () => note(id) : undefined}
            {...common}
          >
            {id === "tv" ? (
              show && <span className="toy-title">{show.title}</span>
            ) : (
              <span className="toy-tag">{label[id]}</span>
            )}
          </button>
        );
      })}
    </>
  );
};
