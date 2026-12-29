import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { prepare, usePainted } from "../common/Decor";
import { GithubIcon, LinkedinIcon } from "../common/Icons";
import { Logo } from "../common/Logo";
import { BEAM_DROP, BEAM_H, DRAPE, paintBeam, paintDrape } from "./drawings";

const LANGS = [
  { id: "pt", name: "Português" },
  { id: "en", name: "English" },
  { id: "fr", name: "Français" },
];

const Beam = () => {
  const ref = usePainted((canvas, box) => {
    const w = Math.ceil(box.width);
    paintBeam(prepare(canvas, w, BEAM_H + BEAM_DROP), w);
  }, []);
  return (
    <div className="nav-beam" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
};

const DrapeCloth = () => {
  const ref = usePainted((canvas) => {
    // offset sizes: the drape may be mid-fall, and transforms don't count.
    const w = canvas.parentElement.offsetWidth;
    const h = canvas.parentElement.offsetHeight;
    const { side, above, hem } = DRAPE;
    const ctx = prepare(canvas, w + side * 2, h + above + hem);
    canvas.style.left = `${-side}px`;
    canvas.style.top = `${-above}px`;
    ctx.translate(side, above);
    paintDrape(ctx, w, h);
  }, []);
  return (
    <div className="nav-drape-cloth" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
};

/** `whole` turns true once the storeys below the first room are on the page. */
export const Navbar = ({ whole }) => {
  const { lang, setLang, t, profileConfig } = useTheme();
  const reduced = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const [current, setCurrent] = useState(null);
  const [away, setAway] = useState(false);
  const navRef = useRef(null);
  const menuButton = useRef(null);

  const navLinks = [
    { href: "#tour-projects", label: t.navProjects },
    { href: "#tour-stack", label: t.navStack },
    { href: "#tour-profile", label: t.navAbout },
    { href: "#contact", label: t.contactBtn },
  ];

  // Scroll-spy: mark the section that crosses the upper third of the viewport.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the sections arrive with `whole`
  useEffect(() => {
    const ids = [
      "home",
      "tour-projects",
      "tour-stack",
      "tour-profile",
      "contact",
    ];
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setCurrent(`#${entry.target.id}`);
        }
      },
      { rootMargin: "-30% 0px -65% 0px" },
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [whole]);

  // His name is already huge on the first screen. The beam takes it over when
  // the big one has gone under it.
  useEffect(() => {
    const big = document.querySelector(".hero-name");
    if (!big) return;
    const observer = new IntersectionObserver(
      ([e]) => setAway(!e.isIntersecting && e.boundingClientRect.top < 100),
      { rootMargin: `-${BEAM_H + 8}px 0px 0px 0px` },
    );
    observer.observe(big);
    return () => observer.disconnect();
  }, []);

  // Escape or a press anywhere else closes the menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    const onPointerDown = (e) => {
      if (!navRef.current?.contains(e.target)) setMenuOpen(false);
    };
    // Turning the phone can bring the wide bar back, where there is no menu.
    const wide = window.matchMedia("(min-width: 768px)");
    const onWide = () => setMenuOpen(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    wide.addEventListener("change", onWide);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
      wide.removeEventListener("change", onWide);
    };
  }, [menuOpen]);

  const languages = (long) => (
    <fieldset className={`nav-langs ${long ? "nav-langs-long" : ""}`}>
      <legend className="sr-only">{t.languageLabel}</legend>
      {LANGS.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          lang={id === "pt" ? "pt-BR" : id}
          onClick={() => setLang(id)}
          aria-pressed={lang === id}
          aria-label={long ? undefined : `${name} (${id})`}
          className="nav-lang"
        >
          <span>{long ? name : id}</span>
        </button>
      ))}
    </fieldset>
  );

  const links = (onClick) =>
    navLinks.map((link) => (
      <li key={link.href}>
        <a
          href={link.href}
          onClick={onClick}
          aria-current={current === link.href ? "location" : undefined}
          className="nav-link"
        >
          {link.label}
        </a>
      </li>
    ));

  return (
    <nav ref={navRef} aria-label={t.navLabel} className="site-nav">
      <Beam />
      <div className="nav-row">
        <a href="#home" className="nav-brand" data-away={away || undefined}>
          <Logo className="nav-hat" />
          <span>Hosch Alef</span>
        </a>

        <ul className="nav-links">{links()}</ul>

        <div className="nav-end">
          {languages(false)}
          <button
            ref={menuButton}
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="nav-menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? t.closeMenu : t.openMenu}
          >
            <i />
            <i />
            <i />
          </button>
        </div>
      </div>

      {/* A curtain let go from behind the beam. */}
      <div className="nav-drape-box">
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              id="mobile-menu"
              className="nav-drape"
              initial={reduced ? { opacity: 0 } : { y: "-112%" }}
              animate={reduced ? { opacity: 1 } : { y: 0 }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : {
                      y: "-112%",
                      transition: { duration: 0.26, ease: [0.5, 0, 0.9, 0.5] },
                    }
              }
              transition={
                reduced
                  ? { duration: 0.1 }
                  : { type: "spring", stiffness: 230, damping: 19, mass: 0.9 }
              }
            >
              <DrapeCloth />
              <ul className="nav-drape-links">
                {links(() => setMenuOpen(false))}
              </ul>
              {languages(true)}
              <div className="nav-drape-out">
                <a
                  href={profileConfig.github}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <GithubIcon className="w-5 h-5" />
                  GitHub
                </a>
                <a
                  href={profileConfig.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <LinkedinIcon className="w-5 h-5" />
                  LinkedIn
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </nav>
  );
};
