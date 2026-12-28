import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { getHeroUrl } from "../../utils/media";
import { EngineMark } from "../common/EngineMark";

/**
 * The editor viewport next to the intro: one large frame from the selected
 * game, with every game as a thumbnail below it. A thumbnail swaps the frame;
 * the frame itself opens the project.
 */
export const GameViewport = () => {
  const { t, lang, projects, openProject } = useTheme();
  const games = projects.filter(getHeroUrl);
  const [selectedId, setSelectedId] = useState(games[0]?.id);
  const selected = games.find((p) => p.id === selectedId) || games[0];

  if (!selected) return null;

  return (
    <section aria-label={t.reelLabel}>
      <a
        href={`#${selected.id}`}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          openProject(selected);
        }}
        className="group block rounded-[3px] bg-stage outline-[3px] outline-offset-2 outline-transparent hover:outline-select focus-visible:outline-ink transition-[outline-color]"
      >
        <span className="relative block aspect-video overflow-hidden rounded-t-[3px]">
          <AnimatePresence initial={false}>
            <motion.img
              key={selected.id}
              src={getHeroUrl(selected)}
              alt=""
              width="1280"
              height="720"
              fetchPriority="high"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-0 w-full h-full object-cover"
            />
          </AnimatePresence>
        </span>
        <span className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-3">
          <span className="semiwide font-extrabold text-ink leading-snug decoration-2 underline-offset-4 group-hover:underline">
            {selected.title}
          </span>
          <span className="flex flex-wrap items-center gap-x-4 text-sm text-stage-muted">
            {selected.type[lang]}
            <EngineMark project={selected} className="text-stage-text" />
          </span>
        </span>
      </a>

      <ul className="reel mt-3 -mx-1 px-1 py-1 flex gap-2.5 overflow-x-auto sm:grid sm:grid-cols-8 sm:overflow-visible">
        {games.map((project) => {
          const isSelected = project.id === selected.id;
          return (
            <li key={project.id} className="shrink-0 w-20 sm:w-auto">
              <button
                type="button"
                onClick={() => setSelectedId(project.id)}
                aria-pressed={isSelected}
                aria-label={project.title}
                title={project.title}
                className={`block w-full aspect-video overflow-hidden rounded-[3px] bg-stage transition ${
                  isSelected
                    ? "outline-[3px] outline-offset-1 outline-select"
                    : "opacity-60 hover:opacity-100"
                }`}
              >
                <img
                  src={getHeroUrl(project)}
                  alt=""
                  width="160"
                  height="90"
                  className="w-full h-full object-cover"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
