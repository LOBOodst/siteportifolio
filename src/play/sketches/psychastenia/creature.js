import { angleDelta, clamp, damp, rng, TAU } from "../../../scene/math";
import { createMachine } from "./hfsm";
import { rayCircle } from "./level";

/*
  The creature. Three separate things, each simple on its own:

    senses   what it hears (a noise with a radius) and sees (six sphere casts)
    mind     a hierarchical state machine that only reads the senses
    body     walks where the mind points, on six legs that place themselves

  The mind never reads the player's position. It only knows `last`: the place
  where it last saw or heard something.
*/

export const CASTS = 6;
export const CAST_R = 15;
/** How far each eye sees. Eye 0 looks ahead, the others follow every 60°. */
const RANGE = [290, 215, 130, 96, 130, 215];
export const PLAYER_R = 11;
const GRAB_R = 34;

// Hunting, it is a little faster than you can run. Legs won't save you.
const SPEED = { calm: 56, alert: 112, hunt: 152 };

const states = {
  calm: {
    first: "patrol",
    next: (c) => {
      if (c.alarm >= 1) return c.because("saw", "hunt");
      if (c.heard) return c.because("heard", "alert");
    },
  },
  patrol: {
    parent: "calm",
    enter: (c) => c.nextPost(),
    update: (c, dt) => {
      // Something moved at the edge of an eye: slow down and turn to it.
      const pace = c.alarm > 0.12 ? 0.25 : 1;
      c.walk(c.goal.x, c.goal.y, SPEED.calm * pace, dt);
      if (c.alarm > 0.12) c.lookAt(c.last.x, c.last.y);
      else c.lookAhead(Math.sin(c.clock * 1.7) * 0.5);
    },
    next: (c) => c.near(c.goal, 14) && "listen",
  },
  listen: {
    parent: "calm",
    enter: (c) => {
      c.from = c.head;
    },
    update: (c, _dt, t) => {
      if (c.alarm > 0.12) c.lookAt(c.last.x, c.last.y);
      else c.look = c.from + Math.sin(t * 2.6) * 1.15;
    },
    next: (_c, t) => t > 2.1 && "patrol",
  },

  alert: {
    first: "investigate",
    next: (c) => {
      if (c.alarm >= 1) return c.because("saw", "hunt");
      // A new noise starts the search again from there. If it is already on its
      // way to a noise, the newer place in `last` is enough.
      if (c.heard && !c.mind.in("investigate"))
        return c.because("heard", "investigate");
    },
  },
  investigate: {
    parent: "alert",
    enter: (c) => {
      c.jolt = 1;
    },
    update: (c, dt, t) => {
      c.lookAt(c.last.x, c.last.y);
      // It freezes first. That half second is the player's warning.
      if (t > 0.5) c.walk(c.last.x, c.last.y, SPEED.alert, dt);
    },
    next: (c, t) => t > 0.5 && c.near(c.last, 20) && "search",
  },
  search: {
    parent: "alert",
    enter: (c) => {
      c.tries = 0;
      c.wait = 0.9;
      c.from = c.head;
      c.goal.x = c.last.x;
      c.goal.y = c.last.y;
    },
    update: (c, dt) => {
      if (c.wait > 0) {
        c.wait -= dt;
        c.look = c.from + Math.sin(c.wait * 5) * 1.3;
        if (c.wait <= 0) {
          c.tries += 1;
          c.pickSearch();
        }
        return;
      }
      c.walk(c.goal.x, c.goal.y, SPEED.alert * 0.8, dt);
      if (c.alarm > 0.12) c.lookAt(c.last.x, c.last.y);
      else c.lookAhead(Math.sin(c.clock * 4) * 0.7);
      if (c.near(c.goal, 16)) {
        c.wait = 0.8;
        c.from = c.head;
      }
    },
    next: (c) => c.tries > 3 && c.because("gaveUp", "calm"),
  },

  hunt: {
    first: "chase",
    enter: (c) => {
      c.jolt = 1.6;
      c.unseen = 0;
    },
    next: (c) => {
      if (!c.shut && c.unseen < 1.5) return null;
      c.alarm = 0;
      return c.shut ? c.because("shut", "search") : c.because("lost", "alert");
    },
  },
  chase: {
    parent: "hunt",
    update: (c, dt, t) => {
      c.lookAt(c.last.x, c.last.y);
      if (t > 0.32) c.walk(c.last.x, c.last.y, SPEED.hunt, dt);
    },
    next: (c, t) =>
      t > 0.32 && c.unseen < 0.1 && c.near(c.last, GRAB_R + 12) && "grab",
  },
  grab: {
    parent: "hunt",
    // A readable lunge. Closing your eyes now still saves you.
    update: (c, dt, t) => {
      c.lookAt(c.last.x, c.last.y);
      if (t > 0.26) c.walk(c.last.x, c.last.y, SPEED.hunt * 1.9, dt);
    },
    next: (c, t) => {
      if (t < 0.26) return null;
      if (c.near(c.last, GRAB_R) && c.unseen < 0.1) {
        c.caught = true;
        return "patrol";
      }
      return t > 0.6 && "chase";
    },
  },
};

/** The tree as data, for the inside view. */
export const TREE = [
  ["calm", ["patrol", "listen"]],
  ["alert", ["investigate", "search"]],
  ["hunt", ["chase", "grab"]],
];

const LEGS = 6;
export const createCreature = (level, onStep) => {
  const r = rng(31);
  const posts = level.plan.round;
  const range = RANGE.map((d) => d * level.plan.reach);
  const c = {
    x: posts[0].x,
    y: posts[0].y,
    vx: 0,
    vy: 0,
    head: Math.PI, // where the front eye points
    look: Math.PI, // where the head wants to point
    body: Math.PI,
    clock: 0,
    jolt: 0, // springs the body when it notices something
    // senses
    range,
    alarm: 0, // 0..1, full = "I saw you"
    heard: false,
    shut: false, // the player's eyes are closed
    unseen: 9,
    last: { x: posts[0].x, y: posts[0].y },
    casts: Array.from({ length: CASTS }, () => ({ a: 0, t: 0, hit: false })),
    why: "",
    // mind
    goal: { x: posts[0].x, y: posts[0].y },
    post: 0,
    tries: 0,
    wait: 0,
    from: 0,
    caught: false,
    legs: Array.from({ length: LEGS }, (_, i) => {
      const a = [0.55, 1.5, 2.45, -2.45, -1.5, -0.55][i];
      return { a, x: 0, y: 0, x0: 0, y0: 0, x1: 0, y1: 0, t: 1 };
    }),

    because(why, to) {
      c.why = why;
      return to;
    },
    near: (p, d) => Math.hypot(p.x - c.x, p.y - c.y) < d,
    lookAt(x, y) {
      if (Math.hypot(x - c.x, y - c.y) > 6)
        c.look = Math.atan2(y - c.y, x - c.x);
    },
    lookAhead(sway) {
      if (Math.hypot(c.vx, c.vy) > 5) c.look = Math.atan2(c.vy, c.vx) + sway;
    },
    walk(x, y, pace, dt) {
      const speed = pace * level.plan.pace;
      const p = level.route(c.x, c.y, x, y);
      const dx = p[0] - c.x;
      const dy = p[1] - c.y;
      const d = Math.hypot(dx, dy);
      if (d < 2) return;
      c.vx = damp(c.vx, (dx / d) * speed, 7, dt);
      c.vy = damp(c.vy, (dy / d) * speed, 7, dt);
      c.moving = true;
    },
    nextPost() {
      // Carry on from the nearest post when coming back from a search.
      if (c.why === "gaveUp") {
        let best = 1e9;
        for (let i = 0; i < posts.length; i++) {
          const d = Math.hypot(posts[i].x - c.x, posts[i].y - c.y);
          if (d < best) {
            best = d;
            c.post = i;
          }
        }
        c.why = "";
      } else c.post = (c.post + 1) % posts.length;
      c.goal.x = posts[c.post].x;
      c.goal.y = posts[c.post].y;
    },
    pickSearch() {
      // Look around the last known place, further out each time.
      for (let i = 0; i < 14; i++) {
        const a = r() * TAU;
        const d = 70 + c.tries * 34 + r() * 40;
        const x = c.last.x + Math.cos(a) * d;
        const y = c.last.y + Math.sin(a) * d;
        if (
          x < 0 ||
          y < 0 ||
          x > level.w ||
          y > level.h ||
          !level.reachable(x, y)
        )
          continue;
        c.goal.x = x;
        c.goal.y = y;
        return;
      }
    },

    /** A noise reaches the creature if it stands inside the noise's radius. */
    hear(x, y, radius) {
      if (Math.hypot(x - c.x, y - c.y) > radius) return false;
      c.heard = true;
      c.last.x = x;
      c.last.y = y;
      // Running in front of it keeps the hunt alive, but a sound is not a sight.
      c.unseen = Math.min(c.unseen, 0.3);
      return true;
    },

    /** Six sphere casts, sixty degrees apart. Bookcases stop them. */
    see(player, lit, dt) {
      let nearest = Infinity;
      for (let i = 0; i < CASTS; i++) {
        const s = c.casts[i];
        s.a = c.head + (i / CASTS) * TAU;
        const dx = Math.cos(s.a);
        const dy = Math.sin(s.a);
        s.t = level.cast(c.x, c.y, dx, dy, CAST_R, range[i]);
        const p = player.hidden
          ? Infinity
          : rayCircle(c.x, c.y, dx, dy, player.x, player.y, CAST_R + PLAYER_R);
        s.hit = p < s.t;
        if (s.hit) {
          s.t = p;
          nearest = Math.min(nearest, p);
        }
      }
      c.shut = player.hidden;
      if (nearest < Infinity) {
        // Close or lit means quicker to be sure.
        const sure =
          (1 + 2.4 * (1 - clamp(nearest / range[0]))) * (lit ? 1.5 : 1);
        c.alarm = Math.min(1, c.alarm + sure * dt);
        c.unseen = 0;
        c.last.x = player.x;
        c.last.y = player.y;
      } else {
        c.alarm = Math.max(0, c.alarm - (player.hidden ? 1.6 : 0.5) * dt);
        c.unseen += dt;
      }
    },

    update(dt, player, lit) {
      c.clock += dt;
      c.moving = false;
      c.see(player, lit, dt);
      c.mind.step(dt);
      c.heard = false;

      if (!c.moving) {
        c.vx = damp(c.vx, 0, 9, dt);
        c.vy = damp(c.vy, 0, 9, dt);
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      // It can't find what it can't see: it brushes past, it doesn't bump.
      if (player.hidden) {
        const dx = c.x - player.x;
        const dy = c.y - player.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 36) {
          c.x += (dx / d) * (36 - d) * 0.2 - (dy / d) * 0.5;
          c.y += (dy / d) * (36 - d) * 0.2 + (dx / d) * 0.5;
        }
      }
      level.push(c, 15);
      const turn = c.mind.in("hunt") ? 13 : c.mind.in("alert") ? 8 : 4.5;
      c.head += angleDelta(c.head, c.look) * (1 - Math.exp(-turn * dt));
      if (Math.hypot(c.vx, c.vy) > 8)
        c.body +=
          angleDelta(c.body, Math.atan2(c.vy, c.vx)) * (1 - Math.exp(-6 * dt));
      c.jolt = damp(c.jolt, 0, 5, dt);
      c.stepLegs(dt);
    },

    /*
      Each foot stays planted until it is too far from where it should be, then
      swings there. A foot only lifts while its neighbours are on the ground,
      which is all it takes to get an insect's walk.
    */
    stepLegs(dt, snap = false) {
      const speed = Math.hypot(c.vx, c.vy);
      for (let i = 0; i < LEGS; i++) {
        const leg = c.legs[i];
        const a = c.body + leg.a;
        const wantX = c.x + Math.cos(a) * 50 + c.vx * 0.16;
        const wantY = c.y + Math.sin(a) * 50 + c.vy * 0.16;
        if (snap) {
          leg.x = wantX;
          leg.y = wantY;
          leg.t = 1;
          continue;
        }
        if (leg.t < 1) {
          leg.t = Math.min(1, leg.t + dt * (7 + speed * 0.05));
          const k = leg.t * leg.t * (3 - 2 * leg.t);
          leg.x = leg.x0 + (wantX - leg.x0) * k;
          leg.y = leg.y0 + (wantY - leg.y0) * k;
          if (leg.t === 1 && i % 3 === 0) onStep(leg.x, leg.y);
          continue;
        }
        const off = Math.hypot(leg.x - wantX, leg.y - wantY);
        const beside =
          c.legs[(i + 1) % LEGS].t < 1 || c.legs[(i + 5) % LEGS].t < 1;
        if ((off > 22 && !beside) || off > 58) {
          leg.t = 0;
          leg.x0 = leg.x;
          leg.y0 = leg.y;
        }
      }
    },

    /** Back to its round, at a given post or the one furthest from the player. */
    reset(px, py, post = -1) {
      let best = -1;
      for (let i = 0; i < posts.length; i++) {
        const d = Math.hypot(posts[i].x - px, posts[i].y - py);
        if (d > best) {
          best = d;
          c.post = i;
        }
      }
      if (post >= 0) c.post = post;
      c.x = posts[c.post].x;
      c.y = posts[c.post].y;
      c.vx = 0;
      c.vy = 0;
      c.alarm = 0;
      c.heard = false;
      c.unseen = 9;
      c.why = "";
      c.mind.go("calm");
      c.stepLegs(0, true);
    },
  };
  c.mind = createMachine(states, "calm", c);
  c.stepLegs(0, true);
  return c;
};
