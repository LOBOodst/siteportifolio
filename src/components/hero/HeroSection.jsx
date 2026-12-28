import { FileText, MapPin } from "lucide-react";
import { motion } from "motion/react";
import { useTheme } from "../../context/ThemeContext";
import { getAssetUrl } from "../../utils/media";
import { GithubIcon, LinkedinIcon } from "../common/Icons";
import { GameViewport } from "./GameViewport";
import { SelectedName } from "./SelectedName";

const ease = [0.22, 1, 0.36, 1];

export const HeroSection = () => {
  const { t, profileConfig } = useTheme();

  return (
    <header id="home" className="pt-24 sm:pt-28 pb-16 sm:pb-24">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
          className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.95rem] text-ink-2 mb-4"
        >
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="w-2.5 h-2.5 bg-select" />
            {t.statusAvailable}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="w-4 h-4 text-ink-3" />
            {t.location}
          </span>
        </motion.p>

        <SelectedName>Hosch Alef</SelectedName>

        <div className="mt-12 sm:mt-14 grid gap-10 lg:grid-cols-12 lg:gap-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12, ease }}
            className="lg:col-span-5"
          >
            <p className="semiwide text-xl sm:text-[1.65rem] font-bold leading-snug text-ink mb-4">
              Game Programmer
            </p>
            <p className="text-ink-2 text-lg leading-relaxed max-w-[60ch]">
              {t.heroSummary}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#tour-projects"
                className="inline-flex items-center px-5 py-3 rounded-md bg-select text-on-select font-bold hover:bg-select-deep transition-colors"
              >
                {t.exploreProjects}
              </a>
              <a
                href={getAssetUrl(profileConfig.cvPath)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-md border-2 border-ink text-ink font-bold hover:bg-ink hover:text-paper transition-colors"
              >
                <FileText aria-hidden="true" className="w-4 h-4" />
                {t.downloadCV}
              </a>
              <span className="flex items-center -ml-3">
                <a
                  href={profileConfig.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub"
                  className="p-3 rounded-md text-ink hover:bg-raised transition-colors"
                >
                  <GithubIcon className="w-5 h-5" />
                </a>
                <a
                  href={profileConfig.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                  className="p-3 rounded-md text-ink hover:bg-raised transition-colors"
                >
                  <LinkedinIcon className="w-5 h-5" />
                </a>
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease }}
            className="min-w-0 lg:col-span-7"
          >
            <GameViewport />
          </motion.div>
        </div>
      </div>
    </header>
  );
};
