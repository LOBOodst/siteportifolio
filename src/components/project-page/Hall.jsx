import { ExternalLink } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { prepare, usePainted } from "../common/Decor";
import { EngineMark } from "../common/EngineMark";
import { Theatre } from "./Theatre";
import {
  CORNICE_H,
  FLOOR_H,
  HALL_TILE,
  paintCornice,
  paintFloor,
  paintHallTile,
  paintSeat,
  paintTorn,
  SEAT,
} from "./theatrePaint";

let wallUrl = "";

/** The green wallpaper is painted once per visit and reused as a CSS tile. */
export const paperHall = (done) => {
  if (wallUrl) {
    done?.(wallUrl);
    return;
  }
  const c = document.createElement("canvas");
  paintHallTile(prepare(c, HALL_TILE.w, HALL_TILE.h));
  c.toBlob((blob) => {
    if (!blob) return;
    wallUrl ||= URL.createObjectURL(blob);
    done?.(wallUrl);
  });
};

const useHallWall = () => {
  const [url, setUrl] = useState(wallUrl);
  useEffect(() => paperHall(setUrl), []);
  return url;
};

const Cornice = () => {
  const ref = usePainted((canvas, box) => {
    const w = Math.ceil(box.width);
    paintCornice(prepare(canvas, w, CORNICE_H), w);
  }, []);
  return (
    <div className="hall-cornice" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
};

const Floor = () => {
  const ref = usePainted((canvas, box) => {
    const w = Math.ceil(box.width);
    paintFloor(prepare(canvas, w, FLOOR_H), w, FLOOR_H);
  }, []);
  return (
    <div className="hall-floor" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
};

const TornWall = () => {
  const ref = usePainted((canvas, box) => {
    const m = 26;
    const ctx = prepare(canvas, box.width + m * 2, box.height + m * 2);
    canvas.style.left = `${-m}px`;
    canvas.style.top = `${-m}px`;
    ctx.translate(m, m);
    paintTorn(ctx, box.width, box.height);
  }, []);
  return (
    <div className="bill-wall" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
};

/** An empty seat in the stalls. It tips open when the pointer sits on it. */
const Seat = () => {
  const back = useRef(null);
  const seat = useRef(null);
  useEffect(() => {
    const paint = (canvas, part, x, y) => {
      const ctx = prepare(canvas, SEAT.w, SEAT.h);
      ctx.translate(x, y);
      paintSeat(ctx, part);
    };
    paint(back.current, "frame", SEAT.w / 2, SEAT.h - 6);
    paint(seat.current, "seat", SEAT.w / 2, 40);
  }, []);
  return (
    <div className="stalls" aria-hidden="true">
      <div className="seat">
        <canvas ref={back} />
        <canvas ref={seat} className="seat-cushion" />
      </div>
    </div>
  );
};

/** Keeps "Turn-Based" on one line without touching the title itself. */
const unbroken = (title) =>
  title.split(" ").map((word, i) => (
    <Fragment key={word}>
      {i > 0 && " "}
      {word.includes("-") ? (
        <span className="whitespace-nowrap">{word}</span>
      ) : (
        word
      )}
    </Fragment>
  ));

/** First room of a project page: who, what and with what, beside the media. */
export const Hall = ({ project: p, lang, t, headingRef, demo, onTry }) => {
  const wall = useHallWall();
  const team = p.facts?.team?.[lang];
  return (
    <div
      className="hall"
      style={wall ? { "--hall-wall": `url("${wall}")` } : undefined}
    >
      <Cornice />
      <div className="hall-in">
        <Seat />
        <TornWall />
        <div className="bill-head">
          <h2
            id="modal-project-title"
            ref={headingRef}
            tabIndex={-1}
            className="bill-title"
          >
            {unbroken(p.title)}
          </h2>
          <p className="bill-kind">
            <EngineMark project={p} className="font-semibold text-ink" />
            <span>{p.type[lang]}</span>
          </p>
        </div>

        <div className="hall-stage">
          <Theatre project={p} t={t} />
        </div>

        <div className="bill-body">
          <p className="bill-concept">{p.concept[lang]}</p>
          <dl className="bill-facts">
            <div>
              <dt>{t.mainRole}</dt>
              <dd>{p.role[lang]}</dd>
            </div>
            {team && (
              <div>
                <dt>{t.factTeam}</dt>
                <dd>{team}</dd>
              </div>
            )}
          </dl>
          <div className="bill-actions">
            {onTry && (
              <button type="button" onClick={onTry} className="btn btn-main">
                {t.playTry}
              </button>
            )}
            {demo && (
              <a
                href={demo}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-second"
              >
                {t.openGamePage}
                <ExternalLink aria-hidden="true" className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>
      </div>
      <Floor />
    </div>
  );
};
