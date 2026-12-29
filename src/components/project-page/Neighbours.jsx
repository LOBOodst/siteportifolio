import { getCoverUrl } from "../../utils/media";
import { PictureFrame } from "../common/Decor";

const Neighbour = ({ project, label, side, seed, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="neighbour"
    data-side={side}
    data-swing=""
  >
    <PictureFrame seed={seed}>
      <img
        src={getCoverUrl(project)}
        alt=""
        width="1280"
        height="720"
        loading="lazy"
        className="picture-image"
      />
    </PictureFrame>
    <span className="neighbour-text">
      <span className="neighbour-label">{label}</span>
      <span className="neighbour-title">{project.title}</span>
    </span>
  </button>
);

/** The two games that hang on either side of this one. */
export const Neighbours = ({ projects, prev, next, onPrev, onNext, t }) => (
  <nav aria-label={t.allProjects} className="neighbours">
    <Neighbour
      project={prev}
      label={t.prevProject}
      side="prev"
      seed={projects.indexOf(prev)}
      onClick={onPrev}
    />
    <Neighbour
      project={next}
      label={t.nextProject}
      side="next"
      seed={projects.indexOf(next)}
      onClick={onNext}
    />
  </nav>
);
