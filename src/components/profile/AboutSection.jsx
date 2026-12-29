import { useEffect, useRef } from "react";
import { useTheme } from "../../context/ThemeContext";
import {
  paintBestiary,
  paintFactions,
  paintMap,
  paintPage,
  paintStudy,
} from "../../scene/night/study";
import { getAssetUrl } from "../../utils/media";
import { PictureFrame } from "../common/Decor";
import { Ink, InkRoom } from "../common/Ink";
import { swing } from "../common/physical";
import { Formative } from "./Formative";

/** A sheet on one nail. It flaps when something brushes past it. */
const Pinned = ({ name, paint }) => {
  const ref = useRef(null);
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && swing(ref.current, 2.4, { ms: 3000 }),
      { threshold: 0.7 },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return (
    <span
      ref={ref}
      className={`pinned pinned-${name}`}
      aria-hidden="true"
      onPointerEnter={(e) =>
        swing(e.currentTarget, e.movementX < 0 ? 7 : -7, { ms: 2400 })
      }
    >
      <Ink m={16} paint={paint} />
    </span>
  );
};

export const AboutSection = () => {
  const { t, profileConfig } = useTheme();
  // The quote is pulled out of the text, so it isn't read twice.
  const paragraphs = t.aboutText
    .replace(t.aboutQuote, "")
    .split("\n\n")
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <section
      id="tour-profile"
      aria-labelledby="about-heading"
      className="study-storey"
    >
      <div className="study">
        <InkRoom paint={paintStudy} />
        <div className="storey-inner study-grid">
          <div className="study-left">
            <h2 id="about-heading" className="storey-title">
              {t.aboutHeading}
            </h2>
            <div className="portrait" data-ink="photo">
              <PictureFrame seed={4}>
                <img
                  src={getAssetUrl(profileConfig.profileImg)}
                  alt="Hosch Alef"
                  width="730"
                  height="730"
                  loading="lazy"
                  className="picture-image square"
                />
              </PictureFrame>
            </div>
          </div>

          <div className="study-page" data-ink="page">
            <Ink m={20} paint={paintPage} />
            <blockquote className="study-quote">“{t.aboutQuote}”</blockquote>
            <div className="study-text">
              {paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 32)}>{paragraph}</p>
              ))}
            </div>
          </div>

          <div className="study-wall" aria-hidden="true">
            <Pinned name="map" paint={paintMap} />
            <Pinned name="bestiary" paint={paintBestiary} />
            <Pinned name="factions" paint={paintFactions} />
          </div>
          <div className="study-desk" data-ink="desk" aria-hidden="true" />
        </div>
      </div>
      <Formative />
    </section>
  );
};
