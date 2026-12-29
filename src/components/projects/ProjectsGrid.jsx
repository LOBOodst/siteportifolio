import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { paintSkirt, SKIRT } from "../../scene/night/shelf";
import { EngineSwatch } from "../common/EngineMark";
import { Painted } from "../common/Painted";
import { Sconce } from "./Candles";
import { GameShelf } from "./GameShelf";
import { ProjectCard } from "./ProjectCard";

const usesCpp = (p) =>
  p.tech.some((t) => t.includes("C++") || t.includes("Unreal"));
const usesCsharp = (p) =>
  p.tech.some((t) => t.includes("C#") || t.includes("Unity"));

const FRAMES = ["briar", "planks"];
const settle = { type: "spring", stiffness: 130, damping: 19, mass: 1.1 };

/** The board along the bottom of the wall, as long as the wall is. */
const Skirting = () => (
  <div className="skirting" aria-hidden="true">
    <Painted
      cap={1.5}
      paint={(ctx, w) => {
        for (let x = 0; x < w; x += SKIRT.w) {
          ctx.save();
          ctx.translate(x, 0);
          paintSkirt(ctx);
          ctx.restore();
        }
      }}
    />
  </div>
);

/**
 * The gallery storey: two games hung large on the wall, the others in boxes on
 * a shelf that stands on the floor. The filter works on both.
 */
export const ProjectsGrid = () => {
  const { t, projects } = useTheme();
  const [filter, setFilter] = useState("all");

  const filters = [
    { id: "all", label: t.filterAll, match: () => true },
    { id: "cpp", label: t.filterCpp, match: usesCpp, family: "unreal" },
    { id: "csharp", label: t.filterCsharp, match: usesCsharp, family: "unity" },
  ];
  const { match } = filters.find((f) => f.id === filter) || filters[0];
  const [hung, boxed] = useSplit(projects);

  return (
    <section
      id="tour-projects"
      aria-labelledby="projects-heading"
      className="storey storey-gallery"
    >
      <Sconce />
      <Skirting />
      <div className="gallery">
        <div className="gallery-head">
          <div className="max-w-2xl">
            <h2 id="projects-heading" className="storey-title">
              {t.projectsHeading}
            </h2>
            <p className="mt-4 text-ink-2 text-lg leading-relaxed">
              {t.projectsIntro}
            </p>
          </div>

          <fieldset className="tabs">
            <legend className="sr-only">{t.filterLabel}</legend>
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className="tab"
              >
                {f.family && <EngineSwatch family={f.family} />}
                {f.label}
              </button>
            ))}
          </fieldset>
        </div>

        <ul className="hung-list" aria-label={t.galleryLabel}>
          <AnimatePresence mode="popLayout" initial={false}>
            {hung.filter(match).map((project) => {
              const i = hung.indexOf(project);
              return (
                <motion.li
                  key={project.id}
                  layout="position"
                  initial={{ opacity: 0, y: -26 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  exit={{
                    opacity: 0,
                    y: 90,
                    rotate: i % 2 ? 3 : -3,
                    transition: { duration: 0.28, ease: [0.5, 0, 0.9, 0.5] },
                  }}
                  transition={settle}
                >
                  <ProjectCard
                    project={project}
                    frame={FRAMES[i % FRAMES.length]}
                    flip={i % 2 === 1}
                  />
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        <motion.div layout="position" transition={settle}>
          <GameShelf projects={boxed} visible={boxed.filter(match)} />
        </motion.div>
      </div>
    </section>
  );
};

/** The featured games hang on the wall, the others stand on the shelf. */
const useSplit = (projects) =>
  useState(() => [
    projects.filter((p) => p.featured),
    projects.filter((p) => !p.featured),
  ])[0];
