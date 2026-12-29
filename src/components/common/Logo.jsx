import { useId } from "react";
import { LOGO_BRUSH } from "./logoBrush";
import { LOGO_BOX, LOGO_CARD, LOGO_STROKES } from "./logoPaths";

/**
 * His mark: the hat in three red strokes and the white card. Shapes and colours
 * are fixed; `paint` only animates how it arrives: each stroke follows the hand
 * that made it (logoBrush.js), then the card drops into the band.
 */
export const Logo = ({ paint = false, className = "", title }) => {
  const id = useId();
  return (
    <svg
      viewBox={LOGO_BOX}
      className={`logo ${paint ? "logo-paint" : ""} ${className}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {paint &&
        LOGO_BRUSH.map((bristles, i) => (
          <mask
            key={bristles[0].d.slice(0, 12)}
            id={`${id}${i}`}
            maskUnits="userSpaceOnUse"
            x="-20"
            y="-20"
            width="370"
            height="360"
          >
            <g className={`logo-brush logo-brush-${i + 1}`}>
              {bristles.map(({ d, width, late }) => (
                <path
                  key={late}
                  d={d}
                  pathLength="1"
                  strokeWidth={width}
                  style={{ "--late": late }}
                />
              ))}
            </g>
          </mask>
        ))}
      {LOGO_STROKES.map((d, i) => (
        <path
          key={d.slice(0, 12)}
          d={d}
          className="logo-stroke"
          mask={paint ? `url(#${id}${i})` : undefined}
        />
      ))}
      <path d={LOGO_CARD} className="logo-card" />
    </svg>
  );
};
