import { Play } from "lucide-react";
import { useRef } from "react";
import { useTheme } from "../../context/ThemeContext";
import { boxOf, paintLid, paintTray } from "../../scene/night/shelf";
import { getCoverUrl } from "../../utils/media";
import { EngineMark } from "../common/EngineMark";
import { Painted } from "../common/Painted";
import { ProjectFacts, ProjectLink, TechList, Title } from "./ProjectParts";

const Arrow = ({ flip }) => (
  <svg
    viewBox="0 0 40 28"
    aria-hidden="true"
    className="ink-arrow"
    data-flip={flip || undefined}
  >
    <path d="M37 12.2C28 11.3 20 11.7 11.3 12.7 14 9.7 16.5 7.4 20 4.1L16.6.8C11.4 5.2 6.8 9 1.6 14.7 6.6 18.3 11.5 22.1 17.4 27.2L20.6 23.1C17 20.7 14.3 18.8 11.4 16.6 20 17 28.4 17.3 37.3 16.2Z" />
  </svg>
);

/**
 * The chosen box, lying open: the picture in the deep half, the words on the
 * paper inside the lid. The picture can be thrown sideways to change boxes.
 */
export const OpenBox = ({ project, on, stacked, onStep }) => {
  const { lang, t } = useTheme();
  const shotRef = useRef(null);
  const drag = useRef(null);
  const [sw, sh] = boxOf(project.id).shot;

  const down = (e) => {
    if (e.button) return;
    drag.current = { x: e.clientX, id: e.pointerId, dx: 0, on: false };
  };
  const move = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.dx = e.clientX - d.x;
    if (!d.on && Math.abs(d.dx) > 9) {
      d.on = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      shotRef.current.dataset.held = "";
    }
    // Held by its hinge: the further it goes, the harder it pulls back
    if (d.on)
      shotRef.current.style.translate = `${110 * Math.tanh(d.dx / 190)}px 0`;
  };
  const up = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = d.on ? { done: true } : null;
    delete shotRef.current.dataset.held;
    shotRef.current.style.translate = "";
    if (d.on && e.type === "pointerup" && Math.abs(d.dx) > 62)
      onStep(d.dx < 0 ? 1 : -1);
  };
  const guard = (e) => {
    // Letting go of a drag also clicks: that one doesn't count
    if (!drag.current?.done) return;
    drag.current = null;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <article
      className="open-box"
      data-on={on || undefined}
      inert={!on}
      data-hinge={stacked ? "top" : "side"}
      aria-labelledby={`open-${project.id}`}
    >
      <div className="open-tray">
        <Painted
          pad={9}
          deps={[project.id, stacked]}
          cap={1.75}
          paint={(ctx, w, h) => paintTray(ctx, w, h, project.id, stacked)}
        />
        <ProjectLink
          ref={shotRef}
          project={project}
          tabIndex={-1}
          aria-hidden="true"
          className="open-shot"
          style={{ "--ratio": sw / sh }}
          draggable={false}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onClickCapture={guard}
          onDragStart={(e) => e.preventDefault()}
        >
          <img
            src={getCoverUrl(project)}
            alt=""
            width={sw}
            height={sh}
            loading="lazy"
            draggable={false}
          />
          {project.videos?.length > 0 && (
            <span className="video-badge">
              <Play aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
              {t.videoBadge}
            </span>
          )}
        </ProjectLink>
      </div>

      <div className="open-lid">
        <Painted
          pad={9}
          deps={[project.id, stacked]}
          cap={1.75}
          paint={(ctx, w, h) => paintLid(ctx, w, h, project.id, stacked)}
        />
        <div className="open-words">
          <h4 id={`open-${project.id}`} className="open-title">
            <Title>{project.title}</Title>
          </h4>
          <p className="project-kind">
            <EngineMark project={project} className="font-semibold" />
            <span>{project.type[lang]}</span>
          </p>
          <ProjectFacts project={project} />
          <p className="open-concept">{project.concept[lang]}</p>
          <TechList tech={project.tech} />
          <div className="open-actions">
            <ProjectLink
              project={project}
              className="btn btn-main"
              aria-label={`${t.viewProject}: ${project.title}`}
            >
              {t.viewProject}
            </ProjectLink>
            <span className="open-steps">
              <button
                type="button"
                onClick={() => onStep(-1)}
                aria-label={t.shelfPrev}
              >
                <Arrow />
              </button>
              <button
                type="button"
                onClick={() => onStep(1)}
                aria-label={t.shelfNext}
              >
                <Arrow flip />
              </button>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};
