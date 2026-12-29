import { useTheme } from "../../context/ThemeContext";
import { unlock } from "../../state/achievements";

/* Pieces shared by the hung pictures and the boxes on the shelf. */

/** A link to a project that opens it here, or in a new tab if asked to. */
export const ProjectLink = ({ project, onClick, children, ...rest }) => {
  const { openProject } = useTheme();
  const open = (e) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    // Let ctrl/cmd-click open the deep link in a new tab
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    unlock("opened");
    openProject(project);
  };
  return (
    <a {...rest} href={`#${project.id}`} onClick={open}>
      {children}
    </a>
  );
};

/** What he did and with how many people: the first thing a studio looks for. */
export const ProjectFacts = ({ project }) => {
  const { lang, t } = useTheme();
  const { team, duration, context } = project.facts ?? {};
  const rows = [
    [t.mainRole, project.role?.[lang], "role"],
    [t.factTeam, team?.[lang], "team"],
    [t.factDuration, duration?.[lang], "more"],
    [t.factContext, context?.[lang], "more"],
  ].filter(([, value]) => value);
  return (
    <dl className="project-facts">
      {rows.map(([label, value, kind]) => (
        <div key={label} data-kind={kind}>
          <dt className="sr-only">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

export const TechList = ({ tech }) => {
  const { t } = useTheme();
  return (
    <ul className="project-tech" aria-label={t.stackLabel}>
      {tech.map((tag) => (
        <li key={tag} className="tag">
          {tag}
        </li>
      ))}
    </ul>
  );
};

/** A title that never breaks inside a hyphenated word. */
export const Title = ({ children }) =>
  children.split(" ").map((word, i) => (
    <span key={i} className={word.includes("-") ? "whitespace-nowrap" : ""}>
      {word}{" "}
    </span>
  ));
