import { Play } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { clamp } from "../../scene/math";
import { getCoverUrl, getProjectMedia } from "../../utils/media";
import { prepare } from "../common/Decor";
import { calm } from "../common/physical";
import { useAway } from "../common/useAway";
import { createCurtain } from "./curtain";
import { FOOTLIGHTS, paintTheatre } from "./theatrePaint";

/** What is on stage. A video loads nothing from YouTube until it is played. */
const Film = ({ item, project, label, t, stageRef }) => {
  const [playing, setPlaying] = useState(false);
  const [ratio, setRatio] = useState(16 / 9);

  // The button is gone: keep focus on the stage, one Tab before the player.
  // Inside the iframe Escape and the arrows would never reach this page.
  useEffect(() => {
    if (playing) stageRef.current?.focus({ preventScroll: true });
  }, [playing, stageRef]);

  if (item.kind === "video")
    return (
      <video
        src={item.src}
        poster={item.thumb || undefined}
        aria-label={`${project.title}: ${label}`}
        controls
        preload="none"
        playsInline
        className="film-fill"
      />
    );

  if (item.kind === "youtube")
    return playing ? (
      <iframe
        src={`${item.src}?autoplay=1&rel=0`}
        title={`${project.title}: ${label}`}
        sandbox="allow-scripts allow-same-origin allow-presentation"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="film-fill"
      />
    ) : (
      <button
        type="button"
        onClick={() => setPlaying(true)}
        className="film-poster"
      >
        <img src={getCoverUrl(project)} alt="" className="film-fill" />
        <span className="btn btn-main film-play">
          <Play aria-hidden="true" className="w-5 h-5 fill-current" />
          {t.watchVideo}
        </span>
      </button>
    );

  // Stills keep their own shape and hang on two threads, like scenery.
  return (
    <span className="film-flat" style={{ "--ratio": ratio }}>
      <img
        src={item.src}
        alt={`${project.title}: ${label}`}
        onLoad={({ currentTarget: i }) =>
          setRatio(i.naturalWidth / i.naturalHeight)
        }
      />
    </span>
  );
};

/** The media viewer: a small crooked picture house with tickets for a menu. */
export const Theatre = ({ project, t }) => {
  const media = useMemo(() => getProjectMedia(project), [project]);
  const [shown, setShown] = useState({ id: project.id, index: 0 });
  // Another project always starts from its first film.
  const index = shown.id === project.id ? shown.index : 0;
  const current = media[index];
  const many = media.length > 1;

  const houseRef = useRef(null);
  const holeRef = useRef(null);
  const filmRef = useRef(null);
  const apronRef = useRef(null);
  useAway(apronRef, [project.id]);
  const frontRef = useRef(null);
  const clothRef = useRef(null);
  const curtain = useRef(null);
  const rackRef = useRef(null);

  useLayoutEffect(() => {
    curtain.current = createCurtain(clothRef.current, { still: calm() });
    return () => curtain.current.destroy();
  }, []);

  // Paint the house for its size; the numbers come from the laid out boxes.
  useLayoutEffect(() => {
    const house = houseRef.current;
    let key = "";
    const paint = () => {
      const W = house.offsetWidth;
      const H = house.offsetHeight;
      const hole = holeRef.current;
      const o = {
        x: hole.offsetLeft,
        y: hole.offsetTop,
        w: hole.offsetWidth,
        h: hole.offsetHeight,
      };
      const now = [W, H, o.w, o.h, many].join();
      if (!W || now === key) return;
      key = now;
      const side = Math.ceil(o.x * 0.6 + 40);
      const canvas = frontRef.current;
      const ctx = prepare(canvas, W + side * 2, H + 80);
      canvas.style.left = `${-side}px`;
      canvas.style.top = "-30px";
      ctx.translate(side, 30);
      const rack = rackRef.current;
      paintTheatre(ctx, {
        W,
        H,
        o,
        gable: o.y * 0.8,
        apron: apronRef.current.offsetHeight,
        rail: rack ? rack.offsetTop + rack.offsetHeight - 10 : null,
      });
      curtain.current.resize(
        o.w,
        o.h,
        hole.firstElementChild.offsetLeft,
        clamp(W / 900, 0.44, 1.25),
      );
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(house);
    return () => ro.disconnect();
  }, [many]);

  // The curtain goes up once for every project.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the project is the cue
  useLayoutEffect(() => {
    curtain.current.raise();
  }, [project.id]);

  const show = useCallback(
    (i) => {
      setShown({ id: project.id, index: i });
      // A draught from the scenery change
      curtain.current.nudge(0, 0.7, -1.6);
      curtain.current.nudge(1, 0.7, -1.6);
    },
    [project.id],
  );

  const onRackKeys = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    // From the ticket with the focus, which may not be the one on stage.
    const tickets = [...rackRef.current.querySelectorAll("button")];
    const to =
      (tickets.indexOf(e.target) + d + tickets.length) % tickets.length;
    show(to);
    tickets[to].focus();
  };

  const onPointerMove = (e) => {
    if (e.pointerType === "touch" || Math.abs(e.movementX) < 3) return;
    const r = holeRef.current.getBoundingClientRect();
    const u = (e.clientX - r.left) / r.width;
    if (u > 0.12 && u < 0.88) return;
    const n = u < 0.5 ? 0 : 1;
    const push = clamp(e.movementX * (n ? -1 : 1), -30, 30) * -0.05;
    curtain.current.nudge(n, clamp((e.clientY - r.top) / r.height), push);
  };

  const label = (item, i) =>
    `${item.kind === "image" ? t.mediaItem : t.videoThumb} ${i + 1}`;

  return (
    <div className="house-fit">
      <div
        ref={houseRef}
        className="house"
        data-rack={many || undefined}
        onPointerMove={onPointerMove}
      >
        <div ref={holeRef} className="house-hole">
          <div ref={filmRef} tabIndex={-1} className="house-film">
            {current && (
              <div key={current.src} className="film">
                <Film
                  item={current}
                  project={project}
                  label={label(current, index)}
                  t={t}
                  stageRef={filmRef}
                />
              </div>
            )}
          </div>
          <canvas ref={clothRef} className="house-cloth" aria-hidden="true" />
        </div>

        <div
          ref={apronRef}
          className="house-apron"
          aria-hidden="true"
          key={project.id}
        >
          {FOOTLIGHTS.map((u) => (
            <i key={u} style={{ left: `${u * 100}%` }} />
          ))}
        </div>

        {many && (
          <ul
            ref={rackRef}
            data-own-keys
            className="rack reel"
            aria-label={t.mediaList}
            onKeyDown={onRackKeys}
          >
            {media.map((item, i) => (
              <li key={item.src} className="rack-slot">
                <button
                  type="button"
                  onClick={() => show(i)}
                  aria-label={label(item, i)}
                  aria-current={i === index ? "true" : undefined}
                  data-kind={item.kind === "image" ? "still" : "film"}
                  className="ticket"
                >
                  <img
                    src={
                      item.kind === "youtube"
                        ? getCoverUrl(project)
                        : item.thumb
                    }
                    alt=""
                    draggable="false"
                  />
                  {item.kind !== "image" && (
                    <span className="ticket-stub">
                      <Play
                        aria-hidden="true"
                        className="w-3.5 h-3.5 fill-current"
                      />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}

        <canvas ref={frontRef} className="house-front" aria-hidden="true" />
        <div className="house-base" />
      </div>
    </div>
  );
};
