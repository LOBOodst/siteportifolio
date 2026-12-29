import { Play } from "lucide-react";
import { useRef } from "react";
import { useTheme } from "../../context/ThemeContext";
import { getCoverUrl } from "../../utils/media";
import { PictureFrame } from "../common/Decor";
import { EngineMark } from "../common/EngineMark";
import { ProjectFacts, ProjectLink, TechList, Title } from "./ProjectParts";

/** Native size of each large picture, so it is shown whole. */
const SIZE = { psychastenia: [1125, 649], "fps-lan": [1024, 521] };

/**
 * One of the big pictures on the wall. The image is a real frame of the game,
 * uncropped and unfiltered; the frame around it is drawn.
 */
export const ProjectCard = ({ project, frame, flip = false }) => {
  const { lang, t } = useTheme();
  const [w, h] = SIZE[project.id] || [1280, 720];
  const ref = useRef(null);
  // Reaching the button by keyboard nudges the picture it belongs to
  const nudge = () =>
    ref.current?.querySelector(".picture")?.dispatchEvent(new Event("swing"));

  return (
    <article
      ref={ref}
      className="hung"
      data-flip={flip || undefined}
      aria-labelledby={`hung-${project.id}`}
    >
      <ProjectLink
        project={project}
        tabIndex={-1}
        aria-hidden="true"
        className="hung-media"
        draggable={false}
      >
        <PictureFrame kind={frame}>
          <img
            src={getCoverUrl(project)}
            alt=""
            width={w}
            height={h}
            loading="lazy"
            draggable={false}
            className="picture-image picture-whole"
          />
          {project.videos?.length > 0 && (
            <span className="video-badge">
              <Play aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
              {t.videoBadge}
            </span>
          )}
        </PictureFrame>
      </ProjectLink>

      <div className="hung-text">
        <h3 id={`hung-${project.id}`} className="hung-title">
          <Title>{project.title}</Title>
        </h3>
        <p className="project-kind">
          <EngineMark project={project} className="font-semibold" />
          <span>{project.type[lang]}</span>
        </p>
        <ProjectFacts project={project} />
        <p className="hung-concept">{project.concept[lang]}</p>
        <TechList tech={project.tech} />
        <ProjectLink
          project={project}
          className="btn btn-main"
          aria-label={`${t.viewProject}: ${project.title}`}
          onFocus={nudge}
        >
          {t.viewProject}
        </ProjectLink>
      </div>
    </article>
  );
};
