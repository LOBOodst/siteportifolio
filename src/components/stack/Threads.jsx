import { useEffect, useRef } from "react";
import { Rope } from "../../scene/night/rope";
import { boxIn } from "../common/Ink";
import { calm, rattle, swing } from "../common/physical";

const SVG = "http://www.w3.org/2000/svg";
const node = (name, attrs, parent) => {
  const el = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent?.append(el);
  return el;
};

const middle = (b) => [b.x + b.w / 2, b.y + b.h / 2];

/**
 * The way a thread takes from a skill to a photograph, kept clear of the text:
 * straight down the gutters of the furniture, round a nail, then across.
 */
const routeFor = (root, skillId, projectId) => {
  const find = (sel, within = root) => within.querySelector(sel);
  const skill = find(`[data-skill="${skillId}"]`);
  if (!skill) return null;
  const area = skill.closest("[data-area]");
  // The same project can hang in two areas; take the nearest copy on show
  const shots = [...root.querySelectorAll(`[data-shot="${projectId}"]`)].filter(
    (el) => el.offsetWidth,
  );
  const shot = shots.find((el) => area.contains(el)) ?? shots[0];
  if (!shot) return null;

  const start = middle(boxIn(find("[data-pin]", skill), root));
  const box = boxIn(shot, root);
  const wide =
    getComputedStyle(root).getPropertyValue("--workshop").trim() === "wide";
  if (!wide) {
    const hole = [box.x + 3, box.y + 14];
    const board = boxIn(find("[data-floor]", area), root);
    // Another note hangs between this one and the photographs: go underneath
    const note = boxIn(skill, root);
    if (note.x + note.w > board.x + board.w * 0.6 || start[1] < board.y)
      return { skill, shot, route: [start, hole] };
    const under = note.y + note.h + 11;
    const gutter = board.x + board.w - 11;
    return {
      skill,
      shot,
      route: [start, [start[0], under], [gutter, under], hole],
    };
  }
  // From the jars the thread goes up, and ties on underneath
  if (start[1] > box.y + box.h) {
    const under = [box.x + box.w / 2, box.y + box.h - 5];
    return { skill, shot, route: [start, under] };
  }
  const furniture = boxIn(find("[data-floor]", area), root);
  const guide = [start[0], furniture.y + furniture.h + 30];
  return {
    skill,
    shot,
    route: [start, guide, [box.x + box.w / 2, box.y - 6]],
  };
};

/** Red threads between skills and projects, drawn over the workshop. */
export const Threads = ({ rootRef, links, from }) => {
  const ref = useRef(null);
  const live = useRef(null);

  useEffect(() => {
    const svg = ref.current;
    const ropes = new Map();
    let raf = 0;
    let last = 0;
    let debt = 0;
    let seen = true;
    let shown = [[], "skill"]; // what the threads are tied to right now

    const draw = (r) => {
      const d = r.rope.path();
      for (const p of r.paths) p.setAttribute("d", d);
      const [x, y] = r.rope.tip;
      const a = (r.rope.angle * 180) / Math.PI;
      r.needle.setAttribute("transform", `translate(${x} ${y}) rotate(${a})`);
      r.needle.setAttribute("opacity", r.rope.leaving ? 0 : 1);
    };
    const tick = (now) => {
      raf = 0;
      if (!seen || document.hidden) return;
      debt = Math.min(0.05, debt + (now - (last || now)) / 1000);
      last = now;
      let moving = false;
      const steps = Math.floor(debt * 60);
      debt -= steps / 60;
      for (const [key, r] of ropes) {
        if (r.rope.still) continue;
        for (let i = 0; i < steps; i++) {
          const was = r.rope.arrived;
          r.rope.step();
          if (!was && r.rope.arrived) r.land();
        }
        if (r.rope.gone) {
          r.g.remove();
          ropes.delete(key);
          continue;
        }
        draw(r);
        moving = true;
      }
      if (moving) raf = requestAnimationFrame(tick);
      else last = 0;
    };
    const wake = () => {
      if (!raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };

    const show = (wanted, start) => {
      shown = [wanted, start];
      const root = rootRef.current;
      const keys = new Set(
        wanted.map((l) => `${start}|${l.skill}|${l.project}`),
      );
      for (const [key, r] of ropes) {
        if (keys.has(key)) continue;
        if (calm()) {
          r.g.remove();
          ropes.delete(key);
        } else r.rope.leave();
      }
      wanted.forEach((link, i) => {
        const key = `${start}|${link.skill}|${link.project}`;
        const had = ropes.get(key);
        if (had && !had.rope.leaving) return;
        had?.g.remove();
        const way = routeFor(root, link.skill, link.project);
        if (!way) return;
        const route = start === "skill" ? way.route : way.route.reverse();
        const rope = new Rope(route, { delay: i * 0.07 });
        const g = node("g", {}, svg);
        const paths = [
          ["thread-shade", "translate(2 5)"],
          ["thread-edge", ""],
          ["thread", ""],
          ["thread-twist", ""],
        ].map(([name, transform]) =>
          node("path", { class: name, transform }, g),
        );
        const needle = node("g", {}, g);
        node("path", { class: "needle-edge", d: "M-26 0L9 0" }, needle);
        node("path", { class: "needle", d: "M-25 0L7 0" }, needle);
        const end = start === "skill" ? way.shot : way.skill;
        const land = () => {
          if (start === "skill") swing(end, i % 2 ? -5 : 5, { ms: 2200 });
          else rattle(end, 1.6);
        };
        const r = { rope, g, paths, needle, land };
        ropes.set(key, r);
        if (calm()) rope.settle();
        draw(r);
      });
      if (!calm()) wake();
    };
    live.current = show;

    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) wake();
    });
    io.observe(svg);
    const back = () => !document.hidden && wake();
    document.addEventListener("visibilitychange", back);
    // The furniture moved: let go of everything and tie it again
    let size = "";
    let timer = 0;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      const now = `${Math.round(width)}x${Math.round(height)}`;
      if (size && now !== size) {
        for (const [, r] of ropes) r.g.remove();
        ropes.clear();
        clearTimeout(timer);
        timer = setTimeout(() => show(...shown), 200);
      }
      size = now;
    });
    ro.observe(svg);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", back);
      for (const [, r] of ropes) r.g.remove();
      live.current = null;
    };
  }, [rootRef]);

  useEffect(() => {
    live.current?.(links, from);
  }, [links, from]);

  return <svg ref={ref} className="threads" aria-hidden="true" />;
};
