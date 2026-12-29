import { ExternalLink } from "lucide-react";
import { FACT_FIELDS } from "../../data/projects";
import { prepare, usePainted } from "../common/Decor";
import { GithubIcon } from "../common/Icons";
import { paintSheet } from "./theatrePaint";

/** Old paper hanging from a tack. It swings when the pointer brushes it. */
export const FactSheet = ({ project: p, lang, t, demo, repo }) => {
  const ref = usePainted((canvas) => {
    const m = 26;
    // The sheet hangs crooked: use its own size, not the rotated box.
    const w = canvas.parentElement.offsetWidth;
    const h = canvas.parentElement.offsetHeight;
    const ctx = prepare(canvas, w + m * 2, h + m * 2);
    canvas.style.left = `${-m}px`;
    canvas.style.top = `${-m}px`;
    ctx.translate(m, m);
    paintSheet(ctx, w, h);
  }, []);
  const facts = FACT_FIELDS.filter(({ key }) => p.facts?.[key]?.[lang]);

  return (
    <aside className="sheet" aria-labelledby="sheet-title">
      <canvas ref={ref} className="sheet-paper" aria-hidden="true" />
      <h3 id="sheet-title" className="sheet-title">
        {t.techSheet}
      </h3>
      <dl>
        <div>
          <dt>{t.mainRole}</dt>
          <dd>{p.role[lang]}</dd>
        </div>
        {facts.map(({ key, label }) => (
          <div key={key}>
            <dt>{t[label]}</dt>
            <dd>{p.facts[key][lang]}</dd>
          </div>
        ))}
        <div>
          <dt>{t.stackLabel}</dt>
          <dd>
            <ul className="sheet-tags">
              {p.tech.map((tech) => (
                <li key={tech}>{tech}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
      {(demo || repo) && (
        <p className="sheet-links">
          {demo && (
            <a href={demo} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden="true" className="w-4 h-4" />
              {t.openGamePage}
            </a>
          )}
          {repo && (
            <a href={repo} target="_blank" rel="noopener noreferrer">
              <GithubIcon className="w-4 h-4" />
              {t.githubRepo}
            </a>
          )}
        </p>
      )}
    </aside>
  );
};
