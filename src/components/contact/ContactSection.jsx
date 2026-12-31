import { Check, Copy, FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { paintCellar } from "../../scene/night/post/cellar";
import { getAssetUrl } from "../../utils/media";
import { Patches } from "../achievements/Patches";
import { GithubIcon, LinkedinIcon } from "../common/Icons";
import { InkRoom } from "../common/Ink";
import { Logo } from "../common/Logo";
import { Cellar } from "./Cellar";

/** Puts `text` on the clipboard, also where the browser refuses the new way. */
const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const focused = document.activeElement;
    const field = document.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.style.cssText = "position:fixed;top:0;opacity:0";
    document.body.append(field);
    field.select();
    const done = document.execCommand("copy");
    field.remove();
    focused?.focus({ preventScroll: true });
    return done;
  }
};

/** Copies `text` and says so in place of its own label. */
const CopyButton = ({ text, label, name = label, onCopied }) => {
  const { t } = useTheme();
  const [done, setDone] = useState(null); // true or false once it was tried
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    const ok = await copyText(text);
    setDone(ok);
    if (ok) onCopied();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(null), 2500);
  };

  const said = done === null ? "" : done ? t.copySuccess : t.copyFailed;
  return (
    <div>
      <button
        type="button"
        onClick={copy}
        aria-label={name}
        className="contact-link"
      >
        {done ? (
          <Check aria-hidden="true" className="contact-tick" />
        ) : (
          <Copy aria-hidden="true" />
        )}
        <span className="contact-label" data-said={said || undefined}>
          <span>{label}</span>
          <span>{said}</span>
        </span>
      </button>
      <span role="status" className="sr-only">
        {said}
      </span>
    </div>
  );
};

export const ContactSection = ({ debugDraw, onToggleDebugDraw }) => {
  const { t, profileConfig } = useTheme();
  const dropLetter = useRef(null);
  const lastHover = useRef(0);
  const email = profileConfig.email.replace("mailto:", "");
  const send = () => dropLetter.current?.();

  return (
    <footer id="contact" className="contact on-dark text-stage-text">
      <InkRoom paint={paintCellar} cap={1.5} />
      <div className="storey-inner contact-inner">
        <div className="contact-words" data-ink="words">
          <h2 className="storey-title contact-title">{t.contactHero}</h2>
          <p className="contact-sub">{t.contactSub}</p>

          <p className="contact-mail">
            <a
              href={profileConfig.email}
              className="btn btn-main"
              onPointerEnter={(e) => {
                const now = performance.now();
                if (e.pointerType === "touch" || now - lastHover.current < 700)
                  return;
                lastHover.current = now;
                send();
              }}
              onFocus={(e) => e.target.matches(":focus-visible") && send()}
              onClick={send}
            >
              {email}
            </a>
          </p>

          <div className="contact-others" data-ink="links">
            <CopyButton text={email} label={t.copyEmail} onCopied={send} />
            <CopyButton
              text={profileConfig.discordTag}
              label={`Discord: ${profileConfig.discordTag}`}
              name={`Discord: ${profileConfig.discordTag}. ${t.copyDiscord}`}
              onCopied={send}
            />
            <a
              href={profileConfig.github}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-link"
            >
              <GithubIcon />
              GitHub
            </a>
            <a
              href={profileConfig.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-link"
            >
              <LinkedinIcon />
              LinkedIn
            </a>
            <a
              href={getAssetUrl(profileConfig.cvPath)}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-link"
            >
              <FileText aria-hidden="true" />
              {t.downloadCV}
            </a>
          </div>
        </div>

        <Cellar dropRef={dropLetter} />
      </div>

      <div className="storey-inner">
        <Patches />
        <div className="contact-foot">
          <Logo className="contact-mark" />
          <p className="contact-made">{t.madeWith}</p>
          <p lang="en">
            © {Math.max(2027, new Date().getFullYear())} Hosch Alef. All rights
            reserved.
          </p>
          <button
            type="button"
            aria-pressed={debugDraw}
            onClick={onToggleDebugDraw}
          >
            {t.cheatHint}
          </button>
        </div>
      </div>
    </footer>
  );
};
