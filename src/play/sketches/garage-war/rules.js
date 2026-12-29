import { angleDelta } from "../../../scene/math";
import { SOCKETS } from "./car";
import { PARTS } from "./parts";

/*
  The rules, with no drawing in them.

  A throw is an impulse: J grows with how far the part was pulled back, and
  v = J / m, so a heavy part needs a longer pull for the same arc. From then on
  it is plain projectile motion, stepped with semi-implicit Euler. The preview
  and the throw run this very same function, which is why they agree.

  A socket is a magnet with three questions:
    1. is the part inside my radius?
    2. is it my type?
    3. is it turned the way I want, give or take TOLERANCE?
*/

export const GRAVITY = 1150; // car units per second squared
export const IMPULSE = 1620; // at full pull, for a part of mass 1
export const RADIUS = 48; // car units
export const TOLERANCE = (40 * Math.PI) / 180;
export const LIMIT = 90; // seconds on the clock

export const fly = (b, g, dt) => {
  b.vy += g * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
};

/** How far a part is from upright, seen from the socket. Round parts never are. */
export const angleError = (part, angle, carAngle) =>
  part.round ? 0 : Math.abs(angleDelta(carAngle, angle));

export const judge = (socket, part, angle, carAngle) => {
  const typeOk = part.type === socket.type;
  const error = angleError(part, angle, carAngle);
  return { typeOk, error, angleOk: error <= TOLERANCE };
};

/**
 * Speed that takes a throw at `angle` (up from the horizontal) through a point
 * dx, dy away; 0 if that angle can never get there. The opening demo uses it.
 */
export const speedTo = (dx, dy, angle, g) => {
  const c = Math.cos(angle);
  const drop = Math.abs(dx) * Math.tan(angle) + dy;
  return drop > 0 ? Math.sqrt((g * dx * dx) / (2 * c * c * drop)) : 0;
};

const PATH_STEPS = 150;
const ghost = { x: 0, y: 0, vx: 0, vy: 0 };
export const createPath = () => ({
  xy: new Float32Array(PATH_STEPS * 2),
  n: 0,
  apex: 0,
});

/** Fills `path` with the arc a throw will follow, one point per fixed step. */
export const predict = (path, x, y, vx, vy, g, floor, dt) => {
  ghost.x = x;
  ghost.y = y;
  ghost.vx = vx;
  ghost.vy = vy;
  path.n = 0;
  path.apex = 0;
  while (path.n < PATH_STEPS && (ghost.y < floor || ghost.vy < 0)) {
    path.xy[path.n * 2] = ghost.x;
    path.xy[path.n * 2 + 1] = ghost.y;
    if (ghost.vy < 0) path.apex = path.n;
    path.n += 1;
    fly(ghost, g, dt);
  }
  return path;
};

/**
 * Which socket will this arc meet?
 *
 * The car is a wall of magnets, and a front wheel has to fly past the door to
 * get where it is going. So a magnet of the wrong type only slaps a part away
 * when the arc leads to no matching socket at all.
 * Returns { socket, step, match } or null.
 */
export const findSocket = (path, part, sockets, place, radius) => {
  let wrong = null;
  for (let i = 0; i < path.n; i += 2) {
    const x = path.xy[i * 2];
    const y = path.xy[i * 2 + 1];
    for (const s of sockets) {
      if (s.part) continue;
      const p = place(s);
      const d = Math.hypot(p.x - x, p.y - y);
      if (s.type === part.type && d < radius)
        return { socket: s, step: i, match: true };
      if (!wrong && s.type !== part.type && d < radius * 0.62)
        wrong = { socket: s, step: i, match: false };
    }
  }
  return wrong;
};

/** The recipe reads the car as it was really built, not as it was meant. */
export const checkRecipe = (sockets) =>
  sockets.map((s) => ({
    socket: s,
    fitted: !!s.part,
    exact: s.part?.id === s.want,
  }));

/*
  What comes down to the bench. Two rules keep a run winnable: something
  useful is always within reach, and scrap never fills the bench.
*/
const EXTRAS = ["teapot", "clockWheel", "boot", "taxiDoor"];

export const createSupply = (random) => {
  const first = [
    ["bigWheel", 0],
    ["redDoor", 3],
    ["key", 2],
  ];
  const extras = [...EXTRAS];
  let sinceExtra = 0;

  /** Sockets that nothing on the bench or in the air can fill yet. */
  const missing = (sockets, active) => {
    const left = sockets.filter((s) => !s.part);
    const spare = [];
    for (const b of active) {
      const i = left.findIndex((s) => s.want === b.id);
      if (i >= 0) left.splice(i, 1);
      else spare.push(b);
    }
    for (const b of spare) {
      const i = left.findIndex((s) => s.type === PARTS[b.id].type);
      if (i >= 0) left.splice(i, 1);
    }
    return left;
  };

  return {
    next(sockets, active) {
      if (first.length) {
        const [id, quarter] = first.shift();
        return { id, quarter };
      }
      const need = missing(sockets, active);
      const open = sockets.filter((s) => !s.part).length;
      const useful = open - need.length;
      sinceExtra += 1;
      const spin = PARTS[need[0]?.want]?.round
        ? 0
        : 1 + Math.floor(random() * 3);
      if (extras.length && useful >= 2 && sinceExtra > 1) {
        sinceExtra = 0;
        return { id: extras.shift(), quarter: Math.floor(random() * 4) };
      }
      if (!need.length) return null;
      const pick = need[Math.floor(random() * need.length)];
      return { id: pick.want, quarter: spin };
    },
  };
};

export const createSockets = () => SOCKETS.map((s) => ({ ...s, part: null }));
