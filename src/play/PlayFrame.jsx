import { Pause, Play } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { prepare, usePainted } from "../components/common/Decor";
import { calm } from "../components/common/physical";
import { useTheme } from "../context/ThemeContext";
import { unlock } from "../state/achievements";
import { setPlaying } from "../state/playing";
import { paintCrate } from "./box/boxPaint";
import { Hatch } from "./box/Hatch";
import { Sign } from "./box/Sign";
import { createToyBox } from "./box/toyBox";
import { BOXES } from "./box/toys";
import { runSketch } from "./kit";
import { SKETCHES } from "./registry";

// Keys the page would use to scroll or press a focused control.
const GAME_KEYS =
  /^(Arrow(Up|Down|Left|Right)|Space|Key[A-Z]|Digit[0-9]|Enter|ShiftLeft)$/;

// A sign that drops in mid-game must not swallow the shot being fired.
const SETTLE_MS = 550;

// A window that is being resized or turned can lose the stage for a moment.
const AWAY_MS = 350;

// A phone held sideways has no room for the bar, the stage and the thumb
// buttons on top of each other: the box covers the screen while it is played.
const sidewaysPhone = window.matchMedia(
  "(hover: none) and (orientation: landscape) and (max-height: 500px)",
);
const onTurn = (fn) => {
  sidewaysPhone.addEventListener("change", fn);
  return () => sidewaysPhone.removeEventListener("change", fn);
};

/** Brings the whole box on screen, but only if part of it is cut off. */
const reveal = (crate, behavior) => {
  const r = crate.getBoundingClientRect();
  if (r.top >= 58 && r.bottom <= window.innerHeight) return;
  crate.scrollIntoView({
    block: r.height > window.innerHeight - 70 ? "start" : "center",
    behavior,
  });
};

/**
 * The playable sketch of a project: a puppet box. Closed, it shows three toys
 * on strings and a play button; nothing is downloaded or run before that.
 * Under the stage: the instructions and a hatch to see the works.
 */
export const PlayFrame = ({ projectId }) => {
  const { t, lang } = useTheme();
  const entry = SKETCHES[projectId];
  const crateRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const clothRef = useRef(null);
  const toysRef = useRef(null);
  const toyBox = useRef(null);
  const mainRef = useRef(null);
  const run = useRef(null);
  const stoppedAt = useRef(0);
  // idle -> loading -> playing <-> paused -> over; or failed
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null);
  const [xray, setXray] = useState(false);
  // The toys leave for good once the first game starts.
  const [boxed, setBoxed] = useState(true);
  const xrayRef = useRef(xray);
  xrayRef.current = xray;
  const sideways = useSyncExternalStore(onTurn, () => sidewaysPhone.matches);
  const full = sideways && phase === "playing";
  const wasFull = useRef(false);

  const woodRef = usePainted((canvas) => {
    if (!canvas.offsetWidth) return; // the box covers the screen
    const crate = canvas.parentElement;
    const stage = stageRef.current;
    const m = 34;
    const ctx = prepare(
      canvas,
      crate.offsetWidth + m * 2,
      crate.offsetHeight + m * 2,
    );
    canvas.style.left = `${-m}px`;
    canvas.style.top = `${-m}px`;
    ctx.translate(m, m);
    paintCrate(ctx, crate.offsetWidth, crate.offsetHeight, {
      x: stage.offsetLeft,
      y: stage.offsetTop,
      w: stage.offsetWidth,
      h: stage.offsetHeight,
    });
  }, []);

  useEffect(() => {
    if (!boxed) return;
    toyBox.current = createToyBox(
      toysRef.current,
      clothRef.current,
      BOXES[projectId] || BOXES.psychastenia,
      { still: calm() },
    );
    return () => {
      toyBox.current?.destroy();
      toyBox.current = null;
    };
  }, [boxed, projectId]);

  useEffect(() => {
    setPlaying(phase === "playing");
    return () => setPlaying(false);
  }, [phase]);

  // Back from the full screen: the page may have moved behind it.
  useLayoutEffect(() => {
    if (wasFull.current && !full) reveal(crateRef.current, "instant");
    wasFull.current = full;
  }, [full]);

  const start = async (seeInside) => {
    if (phase === "loading") return;
    run.current?.destroy();
    run.current = null;
    setResult(null);
    setPhase("loading");
    toyBox.current?.jolt();
    if (seeInside) {
      xrayRef.current = true;
      setXray(true);
    }
    try {
      const { default: create } = await entry.load();
      if (!canvasRef.current) return;
      run.current = runSketch({
        canvas: canvasRef.current,
        create,
        lang,
        words: entry.text.words[lang],
        xray: xrayRef.current,
        reduced: calm(),
        onFinish: (r) => {
          run.current?.pause();
          stoppedAt.current = performance.now();
          setResult(r);
          setPhase("over");
          unlock("played");
        },
      });
      run.current.play();
      setPhase("playing");
      toyBox.current?.lift(() => setBoxed(false));
      canvasRef.current.focus({ preventScroll: true });
      if (!sideways) reveal(crateRef.current, calm() ? "instant" : "smooth");
    } catch (error) {
      console.error(error);
      setPhase("failed");
    }
  };

  const pause = useCallback(() => {
    if (!run.current) return;
    run.current.pause();
    stoppedAt.current = performance.now();
    setPhase((p) => (p === "playing" ? "paused" : p));
  }, []);
  const resume = () => {
    run.current?.play();
    setPhase("playing");
    canvasRef.current?.focus({ preventScroll: true });
  };

  // Clicks and key presses meant for the game arrive a moment after it stops.
  const whenSettled = (fn) => () => {
    if (performance.now() - stoppedAt.current > SETTLE_MS) fn();
  };

  useEffect(() => () => run.current?.destroy(), []);
  useEffect(() => {
    run.current?.set({ lang, xray, words: entry?.text.words[lang] });
  }, [lang, xray, entry]);

  // The keys were on the canvas: hand them to the sign once it is down.
  useLayoutEffect(() => {
    if (phase !== "paused" && phase !== "over") return;
    const id = setTimeout(() => {
      const at = document.activeElement;
      if (!at || at === document.body || at === canvasRef.current)
        mainRef.current?.focus({ preventScroll: true });
    }, SETTLE_MS);
    return () => clearTimeout(id);
  }, [phase]);

  // Escape meant for the game must not close the project a moment later.
  useEffect(() => {
    if (phase !== "paused" && phase !== "over") return;
    const onEscape = (e) => {
      if (e.key !== "Escape") return;
      if (performance.now() - stoppedAt.current < SETTLE_MS) e.preventDefault();
    };
    window.addEventListener("keydown", onEscape, true);
    return () => window.removeEventListener("keydown", onEscape, true);
  }, [phase]);

  // Pause when the stage leaves the screen, the tab is hidden, or on Escape,
  // which leaves the sketch and not the project page.
  useEffect(() => {
    if (phase !== "playing") return;
    let away = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(away);
        if (!e.isIntersecting) away = setTimeout(pause, AWAY_MS);
      },
      { threshold: 0.15 },
    );
    io.observe(stageRef.current);
    const onHidden = () => document.hidden && pause();
    const onEscape = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      pause();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("keydown", onEscape, true);
    return () => {
      clearTimeout(away);
      io.disconnect();
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("keydown", onEscape, true);
    };
  }, [phase, pause]);

  if (!entry) return null;
  const { text } = entry;

  const onKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (phase !== "playing") {
      // Still mashing when the sign drops: don't scroll the page with it.
      if (GAME_KEYS.test(e.code)) e.preventDefault();
      return;
    }
    if (!GAME_KEYS.test(e.code)) return;
    e.preventDefault();
    if (!e.repeat) run.current?.input.press(e.code);
  };
  const onKeyUp = (e) => run.current?.input.release(e.code);
  // Clicked somewhere else on the page, or in another window.
  const onBlur = (e) => {
    run.current?.input.letGo();
    if (!e.relatedTarget) pause();
  };
  // Pressing a button or the wood of the box leaves the keys with the game.
  const keepKeys = (e) => {
    if (phase === "playing" && e.target !== canvasRef.current)
      e.preventDefault();
  };

  // Moving over the closed box brushes the toys; a tap pokes them.
  const touchToys = (how) => (e) => {
    const r = stageRef.current.getBoundingClientRect();
    toyBox.current?.[how](e.clientX - r.left, e.clientY - r.top);
  };

  const live = phase === "playing" || phase === "paused" || phase === "over";
  const closed = phase === "idle" || phase === "loading";
  // With the hatch open, the label on the box explains the works, and the
  // instructions move below it.
  const howTo = (
    <>
      <span className="for-mouse">{text.controls[lang]}</span>
      <span className="for-touch">{text.touch[lang]}</span>
    </>
  );
  // A key held down since the game must not press the button it lands on.
  const noRepeat = (e) => e.repeat && e.preventDefault();

  return (
    <section
      className="play"
      data-full={full || undefined}
      aria-labelledby={`play-${projectId}`}
    >
      <h3 id={`play-${projectId}`} className="play-title">
        <span className="brush-line">{t.playHeading}</span>
      </h3>
      {text.goal[lang] && <p className="play-goal">{text.goal[lang]}</p>}

      <div className="play-bench">
        {/* biome-ignore lint/a11y/noStaticElementInteractions: it only stops the focus from moving */}
        <div
          ref={crateRef}
          className="play-crate"
          data-own-keys={live || undefined}
          onMouseDown={keepKeys}
        >
          <canvas ref={woodRef} className="play-wood" aria-hidden="true" />
          <div ref={stageRef} className="play-stage" data-phase={phase}>
            {/* biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: the canvas is the game and takes the keys */}
            <canvas
              ref={canvasRef}
              tabIndex={phase === "playing" ? 0 : -1}
              role="application"
              aria-label={`${t.playHeading}. ${text.goal[lang]}`}
              onKeyDown={onKeyDown}
              onKeyUp={onKeyUp}
              onBlur={onBlur}
              onContextMenu={(e) => e.preventDefault()}
              className="play-canvas"
            />
            {boxed && (
              <>
                <canvas
                  ref={clothRef}
                  className="play-toys play-cloth"
                  aria-hidden="true"
                />
                <canvas
                  ref={toysRef}
                  className="play-toys"
                  aria-hidden="true"
                />
              </>
            )}

            {closed && (
              <div
                className="play-cover"
                onPointerMove={touchToys("brush")}
                onPointerDown={touchToys("poke")}
              >
                <button
                  type="button"
                  onClick={() => start()}
                  onPointerEnter={() => toyBox.current?.jolt(0.35)}
                  aria-disabled={phase === "loading" || undefined}
                  className="btn btn-main play-start"
                >
                  <Play aria-hidden="true" className="w-6 h-6 fill-current" />
                  {phase === "loading" ? t.playLoading : t.playStart}
                </button>
              </div>
            )}

            {phase === "failed" && (
              <div className="play-cover">
                <Sign role="alert">
                  <p className="play-result">{t.playFailed}</p>
                  <button
                    type="button"
                    onClick={() => start()}
                    className="btn btn-main"
                  >
                    {t.playAgain}
                  </button>
                </Sign>
              </div>
            )}

            {phase === "paused" && (
              <div className="play-cover">
                <Sign>
                  <p className="play-sign-title" role="status">
                    {t.playPaused}
                  </p>
                  <div className="play-sign-actions">
                    <button
                      ref={mainRef}
                      type="button"
                      onClick={resume}
                      onKeyDown={noRepeat}
                      className="btn btn-main"
                    >
                      {t.playResume}
                    </button>
                    <button
                      type="button"
                      onClick={() => start()}
                      className="btn btn-second"
                    >
                      {t.playRestart}
                    </button>
                  </div>
                </Sign>
              </div>
            )}

            {phase === "over" && (
              <div className="play-cover">
                <Sign data-won={result?.won || undefined}>
                  <div role="status">
                    <p className="play-sign-title">
                      {result?.won ? t.playWon : t.playLost}
                    </p>
                    {result?.line && (
                      <p className="play-result">{result.line}</p>
                    )}
                  </div>
                  <div className="play-sign-actions">
                    <button
                      ref={mainRef}
                      type="button"
                      onClick={whenSettled(() => start())}
                      onKeyDown={noRepeat}
                      className="btn btn-main"
                    >
                      {t.playAgain}
                    </button>
                    {!xray && (
                      <button
                        type="button"
                        onClick={whenSettled(() => start(true))}
                        className="btn btn-second"
                      >
                        {t.playAgainInside}
                      </button>
                    )}
                  </div>
                </Sign>
              </div>
            )}
          </div>

          <div className="play-base">
            {text.pad.length > 0 && live && (
              <div className="play-pad" data-many={text.pad.length > 3}>
                {text.pad.map(({ code, label }) => (
                  <button
                    key={code}
                    type="button"
                    onPointerDown={(e) => {
                      if (phase !== "playing") return;
                      e.currentTarget.setPointerCapture?.(e.pointerId);
                      run.current?.input.press(code);
                    }}
                    onPointerUp={() => run.current?.input.release(code)}
                    onPointerCancel={() => run.current?.input.release(code)}
                    onContextMenu={(e) => e.preventDefault()}
                    className="play-pad-button"
                  >
                    {label[lang]}
                  </button>
                ))}
              </div>
            )}
            <p className="play-controls">{xray ? text.xray[lang] : howTo}</p>
            <div className="play-actions">
              {phase === "playing" && (
                <button
                  type="button"
                  onClick={pause}
                  aria-label={t.playPause}
                  className="btn btn-second play-pause"
                >
                  <Pause aria-hidden="true" className="w-5 h-5 fill-current" />
                  <span>{t.playPause}</span>
                </button>
              )}
              <Hatch
                open={xray}
                turning={xray && phase !== "paused" && phase !== "over"}
                label={t.playXray}
                onToggle={() => {
                  setXray((on) => !on);
                  // The game goes on: give it its keys back.
                  if (phase === "playing")
                    canvasRef.current?.focus({ preventScroll: true });
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {xray && <p className="play-aside">{howTo}</p>}
      <p className="play-note">{t.playNote}</p>
    </section>
  );
};
