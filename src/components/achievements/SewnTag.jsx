import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTheme } from "../../context/ThemeContext";
import { createPen } from "../../scene/night/ink";
import {
  paintNeedle,
  paintStitch,
  paintTagCloth,
  seam,
} from "../../scene/night/patches";
import { useAchievements } from "../../state/achievements";
import { usePlaying } from "../../state/playing";
import { Ink, inkContext } from "../common/Ink";
import { calm } from "../common/physical";
import { freeSpot } from "./freeSpot";
import { Patch } from "./Patches";

const QUIET = 2000; // nothing pops up while the page is still arriving
const STAY = 5200;
const SEW = 1100;
const LEAVE = 360;
const PATIENCE = 25000; // how long a tag waits for a free place
const M = 26;

/** The red thread going round the tag, needle first. */
const Seam = () => {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const host = canvas.parentElement;
    const w = host.offsetWidth;
    const h = host.offsetHeight;
    const ctx = inkContext(canvas, w + M * 2, h + M * 2);
    ctx.translate(M, M);
    const path = seam(6, 6, w - 12, h - 12, 12);
    const kept = document.createElement("canvas");
    kept.width = canvas.width;
    kept.height = canvas.height;
    const k = kept.getContext("2d");
    k.setTransform(ctx.getTransform());
    const pen = createPen(k, 41);
    let done = 0;
    let raf = 0;
    const sew = (n) => {
      while (done < Math.min(n, path.length)) paintStitch(pen, path[done++], 9);
    };
    const show = () => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(kept, 0, 0);
      ctx.restore();
    };
    if (calm()) {
      sew(path.length);
      show();
      return undefined;
    }
    const t0 = performance.now() + 260;
    const tick = (now) => {
      const t = Math.max(0, (now - t0) / SEW);
      const n = t * path.length;
      sew(n);
      show();
      const at = path[Math.min(path.length - 1, Math.floor(n))];
      if (t < 1.25) {
        // In and out of the cloth, then off with the rest of the thread
        const off = Math.max(0, t - 1) * 4;
        const dip = Math.sin(n * Math.PI) * 4;
        ctx.save();
        ctx.globalAlpha = 1 - off;
        paintNeedle(
          ctx,
          at.x + Math.cos(at.a - 2) * (12 + off * 40),
          at.y + Math.sin(at.a - 2) * (12 + off * 40) + dip,
          at.a - 2,
        );
        ctx.restore();
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <canvas ref={ref} className="sewn-seam" style={{ left: -M, top: -M }} />
  );
};

/**
 * Announces new patches, one at a time: a cloth tag that gets sewn onto a free
 * bit of the page and falls off again by itself. `note` is a plain message
 * ({ text, at }) that wants the same treatment. They all wait while a sketch
 * is being played.
 */
export const SewnTag = ({ note }) => {
  const { t, activeProject } = useTheme();
  const { unlocked, latest } = useAchievements();
  const playing = usePlaying();
  // This code can arrive after the first patch of the visit
  const known = useRef(new Set(unlocked.filter((id) => id !== latest?.id)));
  const born = useRef(performance.now());
  const queue = useRef([]);
  const tag = useRef(null);
  const [now, setNow] = useState(null); // { kind, id?, text? }
  const nowRef = useRef(now);
  nowRef.current = now;
  const [spot, setSpot] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    for (const id of unlocked) {
      if (known.current.has(id)) continue;
      known.current.add(id);
      queue.current.push({ kind: "patch", id });
    }
    setTurn((n) => n + 1);
  }, [unlocked]);

  useEffect(() => {
    if (!note) return;
    // Only the last word counts
    queue.current = queue.current.filter((q) => q.kind !== "note");
    queue.current.push({ kind: "note", id: note.at, text: note.text });
    setNow((n) => (n?.kind === "note" ? null : n));
    setTurn((n) => n + 1);
  }, [note]);

  // The page under it changes, or a game starts: back in line
  // biome-ignore lint/correctness/useExhaustiveDependencies: they are the reason to run
  useEffect(() => {
    if (!nowRef.current) return;
    queue.current.unshift(nowRef.current);
    setNow(null);
  }, [activeProject, playing]);

  // Next in line, but never in the first moments
  useEffect(() => {
    if (now || playing || !queue.current.length) return undefined;
    const wait = Math.max(
      turn ? 350 : 0,
      born.current + QUIET - performance.now(),
    );
    const timer = setTimeout(() => {
      setSpot(null);
      setLeaving(false);
      setNow(queue.current.shift() ?? null);
    }, wait);
    return () => clearTimeout(timer);
  }, [now, turn, playing]);

  // Look for a place until there is one
  useEffect(() => {
    if (!now || spot) return undefined;
    let since = performance.now();
    let timer = 0;
    const look = () => {
      const el = tag.current;
      if (!el) return; // just taken back
      const box = [el.offsetWidth + 14, el.offsetHeight + 14];
      const dialog = document.querySelector('[role="dialog"]');
      const at = freeSpot(...box, dialog ?? document.getElementById("root"));
      if (at) {
        setSpot({
          left: at.x + 7,
          top: at.y + 7 + (dialog ? dialog.scrollTop : scrollY),
          dialog,
        });
        return;
      }
      // An open project can take as long as it likes
      if (dialog) since = performance.now();
      if (performance.now() - since > PATIENCE) setNow(null);
      else timer = setTimeout(look, 450);
    };
    timer = setTimeout(look, 30);
    return () => clearTimeout(timer);
  }, [now, spot]);

  useEffect(() => {
    if (!spot) return undefined;
    const a = setTimeout(() => setLeaving(true), STAY);
    const b = setTimeout(() => setNow(null), STAY + LEAVE);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [spot]);

  const item = now?.kind === "patch" ? t.patches.items[now.id] : null;
  const said = item ? `${t.patches.got(item.name)}. ${item.done}` : now?.text;

  const lane = (
    <div
      className="sewn-lane"
      aria-hidden="true"
      style={spot && { position: "absolute", top: spot.top }}
    >
      {now && (
        <div
          ref={tag}
          key={`${now.kind}${now.id}`}
          className="sewn-tag"
          data-on={Boolean(spot) || undefined}
          data-leaving={leaving || undefined}
          style={spot ? { left: spot.left } : undefined}
        >
          <Ink m={16} paint={paintTagCloth} />
          {spot && <Seam />}
          {item && <Patch id={now.id} className="sewn-patch" />}
          <div className="sewn-words">
            {item ? (
              <>
                <p className="sewn-title">{t.patches.got(item.name)}</p>
                <p>{item.done}</p>
              </>
            ) : (
              <p className="sewn-title">{now.text}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
  return (
    <>
      <p role="status" className="sr-only">
        {said}
      </p>
      {/* Sewn onto the project page itself, so it scrolls with the words */}
      {spot?.dialog ? createPortal(lane, spot.dialog) : lane}
    </>
  );
};
