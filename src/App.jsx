import { ArrowLeft } from "lucide-react";
import { MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWallpaper } from "./components/common/Decor";
import { HeroSection } from "./components/hero/HeroSection";
import { Navbar } from "./components/navigation/Navbar";
import { useTheme } from "./context/ThemeContext";
import { useCheatCode } from "./hooks/useCheatCode";
import { unlock, useAchievements } from "./state/achievements";
import { whenQuiet } from "./utils/quiet";

// Asked for at once, so it is here right after the first screen.
const storeys = import("./components/Storeys").then((m) => m.Storeys);
const loadStoreys = () => storeys;
const loadSewnTag = () =>
  import("./components/achievements/SewnTag").then((m) => m.SewnTag);
const loadProjectPage = () =>
  import("./components/projects/ProjectModal").then((m) => m.ProjectModal);

/** A component whose code comes after the first screen. Null until it is here. */
const useLater = (load, wanted = true) => {
  const [Part, setPart] = useState(null);
  useEffect(() => {
    if (!wanted) return;
    // A failed download is dealt with in main.jsx.
    load()
      .then((part) => setPart(() => part))
      .catch(() => {});
  }, [load, wanted]);
  return Part;
};

export const App = () => {
  const { activeProject, closeProject, t } = useTheme();
  const modalOpen = Boolean(activeProject);

  // Easter egg: the Konami code (or the hint in the footer) toggles "debug draw"
  const [debugDraw, setDebugDraw] = useState(false);
  const [note, setNote] = useState(null);
  const { unlocked } = useAchievements();
  const now = useRef(null);
  now.current = { t, first: !unlocked.includes("debug") };

  const toggleDebugDraw = useCallback(() => {
    const on = !("debug" in document.documentElement.dataset);
    setDebugDraw(on);
    // The first time, the new patch says it all
    const { t, first } = now.current;
    unlock("debug");
    if (!first)
      setNote({ text: t[on ? "debugOn" : "debugOff"], at: Date.now() });
  }, []);

  useCheatCode(toggleDebugDraw);
  useWallpaper();

  useEffect(() => {
    if (debugDraw) document.documentElement.dataset.debug = "";
    else delete document.documentElement.dataset.debug;
  }, [debugDraw]);

  const Storeys = useLater(loadStoreys);
  const SewnTag = useLater(loadSewnTag);
  // The project page comes in a quiet moment, before anybody asks for it.
  const [quiet, setQuiet] = useState(false);
  useEffect(() => whenQuiet(() => setQuiet(true)), []);
  const ProjectModal = useLater(loadProjectPage, quiet || modalOpen);

  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-md focus:bg-ink focus:text-paper"
      >
        {t.skipToContent}
      </a>

      {/* While a project is open, the page behind it is inert (no focus, no clicks). */}
      <div inert={modalOpen}>
        <Navbar whole={Boolean(Storeys)} />
        <HeroSection />
        {Storeys ? (
          <Storeys debugDraw={debugDraw} onToggleDebugDraw={toggleDebugDraw} />
        ) : (
          <main className="storeys-coming" />
        )}
      </div>

      {ProjectModal ? (
        <ProjectModal />
      ) : (
        modalOpen && (
          <div className="project-page">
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
              </div>
            </div>
          </div>
        )
      )}

      {SewnTag && <SewnTag note={note} />}
    </MotionConfig>
  );
};
