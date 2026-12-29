import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { engineeringDomains } from "../../data/skills";
import {
  PEEK_BOX,
  paintDrawer,
  paintJar,
  paintJarStuff,
  paintPeek,
  paintShot,
  paintSign,
  paintTag,
  paintThing,
  paintWorkshop,
  THING,
} from "../../scene/night/workshop";
import { getCoverUrl } from "../../utils/media";
import { EngineSwatch } from "../common/EngineMark";
import { HangingTools } from "../common/HangingTools";
import { Ink, InkRoom, Prop } from "../common/Ink";
import { hop, rattle, swing } from "../common/physical";
import { skills, threadsFor } from "./proof";
import { Threads } from "./Threads";

// Each area keeps its skills in a different piece of furniture.
const FURNITURE = { engine: "tag", gameplay: "drawer", tooling: "jar" };

// A tap or a click also moves the focus; only the keyboard means "look here".
const byKeyboard = (e) => e.target.matches(":focus-visible");

const Skill = ({ skill, index, lang, lit, pressed, on }) => {
  const kind = FURNITURE[skill.area];
  const ref = useRef(null);
  const touch = (e) => {
    const el = ref.current;
    const dir = e?.movementX < 0 ? 1 : -1;
    const loose = el.querySelector("[data-loose]");
    if (kind === "tag") swing(loose, 9 * dir);
    if (kind === "drawer") hop(loose, 9);
    if (kind === "jar") rattle(loose, 2.4);
  };
  return (
    <li
      ref={ref}
      className={`skill skill-${kind}`}
      data-skill={skill.id}
      data-ink={kind === "drawer" ? "drawer" : undefined}
      data-lit={lit || undefined}
      onPointerEnter={(e) => {
        touch(e);
        if (e.pointerType !== "touch")
          on.preview({ kind: "skill", id: skill.id });
      }}
      onPointerLeave={(e) => e.pointerType !== "touch" && on.preview(null)}
    >
      {kind === "tag" && (
        <span className="thing" data-loose>
          <Prop
            w={THING.w}
            h={THING.h}
            paint={(c) => paintThing(c, skill.id)}
          />
        </span>
      )}
      {kind === "drawer" && (
        <span className="peek" data-loose>
          <Prop
            w={PEEK_BOX.w}
            h={PEEK_BOX.h}
            paint={(c) => paintPeek(c, skill.id)}
          />
        </span>
      )}
      <div className="skill-body">
        {kind === "tag" && (
          <Ink m={18} paint={(c, w, h) => paintTag(c, w, h, index)} />
        )}
        {kind === "drawer" && (
          <Ink m={14} paint={(c, w, h) => paintDrawer(c, w, h, index)} />
        )}
        {kind === "jar" && (
          <>
            <Ink m={14} paint={(c, w, h) => paintJar(c, w, h, index)} />
            <span className="jar-stuff" data-loose>
              <Ink m={4} paint={(c, w, h) => paintJarStuff(c, w, h, index)} />
            </span>
          </>
        )}
        <div className="skill-label">
          {kind === "jar" && (
            <Ink m={18} paint={(c, w, h) => paintTag(c, w, h, index + 5)} />
          )}
          <h4 className="skill-name">
            {skill.projects.length ? (
              <button
                type="button"
                aria-pressed={pressed}
                onClick={() => {
                  touch();
                  on.choose({ kind: "skill", id: skill.id });
                }}
                onFocus={(e) =>
                  byKeyboard(e) && on.preview({ kind: "skill", id: skill.id })
                }
                onBlur={() => on.preview(null)}
              >
                {skill.concept.label[lang]}
              </button>
            ) : (
              skill.concept.label[lang]
            )}
          </h4>
          <p className="skill-text">{skill.concept.desc[lang]}</p>
        </div>
        <span className="skill-pin" data-pin />
      </div>
    </li>
  );
};

const Shot = ({ project, seed, lit, chosen, side, open, on }) => {
  const pick = { kind: "project", id: project.id };
  return (
    <li
      className="shot"
      data-shot={project.id}
      data-ink="peg"
      data-lit={lit || undefined}
      onPointerEnter={(e) => {
        if (e.pointerType === "touch") return;
        swing(e.currentTarget, e.movementX < 0 ? 5 : -5);
        on.preview(pick);
      }}
      onPointerLeave={(e) => e.pointerType !== "touch" && on.preview(null)}
    >
      <Ink
        m={22}
        deps={[side]}
        paint={(c, w, h) => paintShot(c, w, h, seed, side)}
      />
      <a
        href={`#${project.id}`}
        className="shot-link"
        onFocus={(e) => byKeyboard(e) && on.preview(pick)}
        onBlur={() => on.preview(null)}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          // A finger on the picture asks for the threads first; the title,
          // or a second tap, opens the project.
          const finger = e.nativeEvent.pointerType === "touch";
          if (finger && !chosen && e.target.tagName === "IMG") {
            swing(e.currentTarget.parentElement, 5);
            on.choose(pick);
          } else open(project);
        }}
      >
        <img
          src={getCoverUrl(project)}
          alt=""
          width="160"
          height="90"
          loading="lazy"
          draggable="false"
        />
        <span className="shot-title">{project.title}</span>
      </a>
    </li>
  );
};

/** True while the workshop is laid out as one long wall. */
const useWide = () => {
  const [wide, setWide] = useState(
    () => window.matchMedia("(min-width: 1100px)").matches,
  );
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1100px)");
    const on = () => setWide(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return wide;
};

export const SkillTree = () => {
  const { t, lang, projects, openProject } = useTheme();
  const root = useRef(null);
  const wide = useWide();
  const [held, setHeld] = useState(null);
  const [peek, setPeek] = useState(null);
  const [asked, setAsked] = useState(false);
  const pick = peek ?? held;
  const links = useMemo(() => threadsFor(pick), [pick]);

  const on = useMemo(() => {
    let timer = 0;
    return {
      preview: (next) => {
        clearTimeout(timer);
        // Crossing a gap between two things shouldn't cut the thread
        if (next) setPeek(next);
        else timer = setTimeout(() => setPeek(null), 260);
      },
      choose: (next) => {
        clearTimeout(timer);
        setPeek(null);
        setAsked(true);
        setHeld((now) =>
          now?.kind === next.kind && now.id === next.id ? null : next,
        );
      },
    };
  }, []);

  // The first thread pulls itself, once, so it's clear what the thread is for.
  useEffect(() => {
    const board = root.current.querySelector("[data-shot]");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setHeld((now) => now ?? { kind: "skill", id: skills[0].id });
      },
      { threshold: 0.9 },
    );
    io.observe(board);
    return () => io.disconnect();
  }, []);

  const list = useMemo(
    () => new Intl.ListFormat(lang, { type: "conjunction" }),
    [lang],
  );
  const litSkills = new Set(links.map((l) => l.skill));
  const litShots = new Set(links.map((l) => l.project));
  const titleOf = (id) => projects.find((p) => p.id === id)?.title;
  const spoken = !pick
    ? ""
    : pick.kind === "skill"
      ? t.skillSeenIn(
          skills.find((s) => s.id === pick.id).concept.label[lang],
          list.format(links.map((l) => titleOf(l.project))),
        )
      : t.projectUses(
          titleOf(pick.id),
          list.format(
            links.map(
              (l) =>
                skills.find((s) => s.id === l.skill)?.concept.label[lang] ??
                engineeringDomains.find((d) => `sign-${d.id}` === l.skill)
                  .title[lang],
            ),
          ),
        );

  return (
    <section
      id="tour-stack"
      aria-labelledby="stack-heading"
      className="storey workshop"
      ref={root}
    >
      <InkRoom paint={paintWorkshop} deps={[wide, lang]} />
      <Threads rootRef={root} links={links} from={pick?.kind} key={lang} />
      <div className="storey-inner">
        <HangingTools />
        <div className="storey-head">
          <h2 id="stack-heading" className="storey-title">
            {t.stackHeading}
          </h2>
          <p className="storey-intro">{t.stackIntro}</p>
          <p className="storey-hint">
            <span className="for-mouse">{t.stackHint}</span>
            <span className="for-touch">{t.stackHintTouch}</span>
          </p>
        </div>

        <div className="shop">
          {engineeringDomains.map((domain, d) => (
            <article
              key={domain.id}
              className={`area area-${domain.id}`}
              data-area={domain.id}
            >
              <header
                className="area-sign"
                data-ink="sign"
                data-skill={`sign-${domain.id}`}
                data-lit={litSkills.has(`sign-${domain.id}`) || undefined}
              >
                <Ink m={16} paint={(c, w, h) => paintSign(c, w, h, d)} />
                <h3 className="area-title">{domain.title[lang]}</h3>
                <p className="area-tech">
                  <EngineSwatch family={domain.family} />
                  {domain.tech}
                </p>
                <span className="skill-pin" data-pin />
              </header>
              <ul
                className={`skills skills-${FURNITURE[domain.id]}`}
                data-ink={
                  { tag: "board", drawer: "chest", jar: "bench" }[
                    FURNITURE[domain.id]
                  ]
                }
                data-floor
              >
                {skills
                  .filter((s) => s.area === domain.id)
                  .map((skill, i) => (
                    <Skill
                      key={skill.id}
                      skill={skill}
                      index={i}
                      lang={lang}
                      lit={litSkills.has(skill.id)}
                      pressed={held?.kind === "skill" && held.id === skill.id}
                      on={on}
                    />
                  ))}
                {domain.id === "engine" && (
                  <li
                    className="ghost-tools"
                    data-ink="ghost"
                    aria-hidden="true"
                  />
                )}
              </ul>
              <div className="shots-wrap">
                <p className="shots-title">{t.appliedIn}</p>
                <ul className="shots">
                  {domain.projects
                    .map((id) => projects.find((p) => p.id === id))
                    .filter(Boolean)
                    .map((project, i) => (
                      <Shot
                        key={project.id}
                        project={project}
                        seed={d * 5 + i}
                        side={!wide}
                        lit={litShots.has(project.id)}
                        chosen={
                          held?.kind === "project" && held.id === project.id
                        }
                        open={openProject}
                        on={on}
                      />
                    ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {asked && held && !peek ? spoken : ""}
        </p>
      </div>
    </section>
  );
};
