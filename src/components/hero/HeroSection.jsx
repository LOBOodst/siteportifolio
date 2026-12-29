import { FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { getAssetUrl } from "../../utils/media";
import { GithubIcon, LinkedinIcon } from "../common/Icons";
import { calm } from "../common/physical";
import { HatButton } from "./HatButton";
import { LivingRoom } from "./LivingRoom";

const NAME = "Hosch Alef";
// Only for the arrival: how crooked each letter hangs before it drops, degrees.
const TILT = [-9, 13, -7, 10, -11, 8, -12, 14, -9];
const SEEN = "hosch_arrived";
const LONG_FRAME = 40; // ms
const MOST_SHIFT = 250; // ms the arrival may wait for the room to be drawn
const ARRIVAL_MS = 1400 + MOST_SHIFT;

/** The name, letter by letter, so each one can lean its own way. */
const Name = ({ lettersRef }) => {
  let n = -1;
  return (
    <h1 ref={lettersRef} className="hero-name" aria-label={NAME}>
      <span aria-hidden="true">
        {NAME.split(" ").map((word) => (
          <span key={word} className="hero-word">
            {[...word].map((c, i) => {
              n += 1;
              return (
                <span
                  key={`${word}${i}`}
                  className="hero-letter"
                  style={{ "--n": n, "--tilt": `${TILT[n]}deg` }}
                >
                  {c}
                </span>
              );
            })}
          </span>
        ))}
      </span>
    </h1>
  );
};

/**
 * The arrival plays once per visit, only for someone who lands on the first
 * screen and has not asked for less motion. It is all CSS and the resting state
 * is the normal page, so late or broken scripts can't leave anything hidden.
 */
const useArrival = (textRef) => {
  const [arriving, setArriving] = useState(() => {
    if (window.location.hash || window.scrollY > 40 || calm()) return false;
    try {
      return !sessionStorage.getItem(SEEN);
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!arriving) return;

    // The room is painted while the hat is, and that can freeze a slow machine
    // for a few frames. Same rule as a game loop: a long frame doesn't count,
    // so the timeline is pushed back instead of skipping half a brush stroke.
    let last = performance.now();
    let shifted = 0;
    let raf = requestAnimationFrame(function tick() {
      const now = performance.now();
      const lost = Math.min(now - last - LONG_FRAME, MOST_SHIFT - shifted);
      last = now;
      if (lost > 0) {
        shifted += lost;
        for (const a of textRef.current.getAnimations({ subtree: true }))
          if (a.animationName && a.startTime !== null) a.startTime += lost;
      }
      raf = requestAnimationFrame(tick);
    });

    const timer = setTimeout(() => {
      setArriving(false);
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {
        // Storage blocked: it plays again on the next load, nothing worse.
      }
    }, ARRIVAL_MS);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [arriving, textRef]);
  return arriving;
};

export const HeroSection = () => {
  const { t, profileConfig } = useTheme();
  const rootRef = useRef(null);
  const textRef = useRef(null);
  const captionRef = useRef(null);
  const lettersRef = useRef(null);
  const arriving = useArrival(textRef);

  // The hat comes back down on "osc": they give a little under the weight.
  const knockLetters = () => {
    const letters = lettersRef.current?.querySelectorAll(".hero-letter") ?? [];
    [...letters].slice(0, 5).forEach((el, i) => {
      const under = i > 0 && i < 4;
      el.animate(
        [
          { translate: "0 0", scale: "1 1", easing: "ease-out" },
          {
            translate: under ? "0 0.035em" : "0 0",
            scale: under ? "1.05 0.9" : "1 1",
            offset: 0.18,
            easing: "ease-out",
          },
          {
            translate: under ? "0 -0.05em" : "0 -0.025em",
            scale: under ? "0.98 1.03" : "1 1",
            offset: 0.5,
            easing: "ease-in-out",
          },
          { translate: "0 0", scale: "1 1" },
        ],
        { duration: 420, delay: Math.abs(i - 2) * 22 },
      );
    });
  };

  return (
    <header
      id="home"
      ref={rootRef}
      className={`hero ${arriving ? "hero-arriving" : ""}`}
    >
      <div className="hero-inner">
        <div ref={textRef} className="hero-text">
          {/* One drawing: the hat sits in the dip between the H and the h. */}
          <div className="hero-title">
            <HatButton
              label={t.tipHat}
              paint={arriving}
              onLand={knockLetters}
            />
            <Name lettersRef={lettersRef} />
          </div>
          <p className="hero-role">{t.heroRole}</p>
          <p className="hero-summary">{t.heroSummary}</p>

          <div className="hero-buttons">
            <a href="#tour-projects" className="btn btn-main">
              {t.exploreProjects}
            </a>
            <a
              href={getAssetUrl(profileConfig.cvPath)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-second"
            >
              <FileText aria-hidden="true" className="w-4 h-4" />
              {t.downloadCV}
            </a>
          </div>

          <ul className="hero-links">
            <li>
              <a
                href={profileConfig.github}
                target="_blank"
                rel="noopener noreferrer"
              >
                <GithubIcon className="w-5 h-5" />
                GitHub
              </a>
            </li>
            <li>
              <a
                href={profileConfig.linkedin}
                target="_blank"
                rel="noopener noreferrer"
              >
                <LinkedinIcon className="w-5 h-5" />
                LinkedIn
              </a>
            </li>
            <li>
              <a href="#contact">{t.contactBtn}</a>
            </li>
          </ul>

          <p className="hero-status">
            <span>{t.statusAvailable}</span> <span>{t.location}</span>
          </p>
        </div>
      </div>

      {/* After the text, so the keyboard reaches the main links first. */}
      <LivingRoom rootRef={rootRef} textRef={textRef} captionRef={captionRef} />

      <div ref={captionRef} className="hero-caption">
        <p className="hero-hint">
          <span className="for-mouse">{t.roomHint}</span>
          <span className="for-touch">{t.roomHintTouch}</span>
        </p>
      </div>
    </header>
  );
};
