import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef } from "react";
import { useTheme } from "../../context/ThemeContext";
import { PlayFrame } from "../../play/PlayFrame";
import { SKETCHES } from "../../play/registry";
import { unlock } from "../../state/achievements";
import { FloorSlab } from "../common/FloorSlab";
import { Logo } from "../common/Logo";
import { calm } from "../common/physical";
import { FactSheet } from "../project-page/FactSheet";
import { Hall, paperHall } from "../project-page/Hall";
import { Neighbours } from "../project-page/Neighbours";
import { Story } from "../project-page/Story";

// Keys pressed inside these elements belong to them (seek a video, type in a
// field, play a sketch, walk along the tickets).
const OWNS_ARROW_KEYS =
  "video, input, textarea, select, iframe, [data-own-keys]";

const FOCUSABLE =
  "a[href], button:not([disabled]), video[controls], iframe, [tabindex='0']";

/** Tab goes round inside the dialog. The page behind it is inert as well. */
const keepFocusIn = (e) => {
  if (e.key !== "Tab") return;
  const all = [...e.currentTarget.querySelectorAll(FOCUSABLE)].filter(
    (el) => el.getClientRects().length,
  );
  const at = document.activeElement;
  const first = all[0];
  const last = all[all.length - 1];
  if (e.shiftKey ? at === first : at === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
};

const realLink = (url) => (url && url !== "#" ? url : null);

/** One project, full screen: a room with a picture house and a puppet box. */
export const ProjectModal = () => {
  const {
    activeProject: p,
    closeProject,
    nextProject,
    prevProject,
    lang,
    t,
    projects,
  } = useTheme();
  const headingRef = useRef(null);
  const scrollerRef = useRef(null);
  const playRef = useRef(null);
  const returnFocusRef = useRef(null);
  const lastIdRef = useRef(null);
  const isOpen = Boolean(p);
  if (p) lastIdRef.current = p.id;

  // The hall's wallpaper is ready before anybody opens a project.
  useEffect(() => {
    const id = setTimeout(paperHall, 2500);
    return () => clearTimeout(id);
  }, []);

  // Lock page scroll and remember where focus was, once per open/close.
  useEffect(() => {
    if (!isOpen) return;
    unlock("opened");
    const from = document.activeElement;
    returnFocusRef.current = from === document.body ? null : from;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      // Opened by a link from outside: there is no trigger to go back to, so
      // land on the card of the project that was open.
      const back = returnFocusRef.current?.isConnected
        ? returnFocusRef.current
        : document.querySelector(
            `:is(.hung-text a, .game-box)[href="#${lastIdRef.current}"]`,
          );
      back?.focus?.({ preventScroll: Boolean(returnFocusRef.current) });
    };
  }, [isOpen]);

  // On every project shown: start at the top and move focus to its title.
  useEffect(() => {
    if (!p) return;
    scrollerRef.current?.scrollTo({ top: 0, behavior: "instant" });
    headingRef.current?.focus({ preventScroll: true });
  }, [p]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.defaultPrevented || e.repeat) return;
      if (e.key === "Escape") {
        closeProject();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest(OWNS_ARROW_KEYS))
        return;
      if (e.key === "ArrowRight") nextProject();
      if (e.key === "ArrowLeft") prevProject();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeProject, nextProject, prevProject]);

  const goToPlay = useCallback(() => {
    playRef.current?.scrollIntoView({
      block: "start",
      behavior: calm() ? "instant" : "smooth",
    });
    playRef.current
      ?.querySelector(".play-cover button")
      ?.focus({ preventScroll: true });
  }, []);

  const index = p ? projects.findIndex((proj) => proj.id === p.id) : 0;
  const prev = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];
  const demo = realLink(p?.links?.demo);
  const repo = realLink(p?.links?.github);
  const hasSketch = Boolean(p && SKETCHES[p.id]);

  return (
    <AnimatePresence>
      {p && (
        <motion.div
          key="project-dialog"
          ref={scrollerRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-project-title"
          onKeyDown={keepFocusIn}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="project-page"
        >
          <div className="page-bar">
            <div className="page-bar-in">
              <button
                type="button"
                onClick={closeProject}
                className="page-back"
              >
                <ArrowLeft aria-hidden="true" className="w-5 h-5" />
                {t.backBtn}
              </button>
              <span className="page-owner">
                <Logo className="page-hat" />
                Hosch Alef
              </span>
              <div className="page-steps">
                <button
                  type="button"
                  onClick={prevProject}
                  aria-label={`${t.prevProject}: ${prev.title}`}
                  className="btn-icon"
                >
                  <ArrowLeft aria-hidden="true" className="w-5 h-5" />
                </button>
                <span className="tabular-nums" aria-hidden="true">
                  {index + 1} / {projects.length}
                </span>
                <button
                  type="button"
                  onClick={nextProject}
                  aria-label={`${t.nextProject}: ${next.title}`}
                  className="btn-icon"
                >
                  <ArrowRight aria-hidden="true" className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={closeProject}
                  aria-label={t.closeModal}
                  className="btn-icon page-close"
                >
                  <X aria-hidden="true" className="w-6 h-6" />
                </button>
              </div>
            </div>
          </div>

          {/* The room stays put between projects; only what is in it changes. */}
          <Hall
            project={p}
            lang={lang}
            t={t}
            headingRef={headingRef}
            demo={demo}
            onTry={hasSketch ? goToPlay : undefined}
          />

          {/* A new key per project: switching always tears a running sketch down. */}
          <div key={p.id} className="page-rest">
            {hasSketch && (
              <div ref={playRef} className="page-play">
                <PlayFrame projectId={p.id} />
              </div>
            )}
            <div className="page-story">
              <Story project={p} lang={lang} t={t} />
              <FactSheet
                project={p}
                lang={lang}
                t={t}
                demo={demo}
                repo={repo}
              />
            </div>
            <FloorSlab under="workshop" />
            <Neighbours
              projects={projects}
              prev={prev}
              next={next}
              onPrev={prevProject}
              onNext={nextProject}
              t={t}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
