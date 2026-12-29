/*
  The rules of the board, with no drawing and no time in them.

  A tile is one number, y * SIZE + x. The rules answer at once; what happened is
  returned as a list of cues, and the drawing side plays them at its own pace.
  That is why a click is never lost while a piece is still hopping.
*/

export const SIZE = 7;
export const TILES = SIZE * SIZE;

// How tall each tile is, in books. The far corner is the high ground.
const GROUND = [
  [3, 3, 2, 1, 0, 0, 1],
  [3, 2, 1, 0, 0, 1, 2],
  [2, 1, 0, 0, 0, 0, 2],
  [1, 0, 0, 0, 1, 0, 1],
  [0, 0, 1, 0, 0, 0, 0],
  [0, 0, 1, 0, 0, 1, 0],
  [0, 0, 0, 0, 0, 0, 0],
];
export const height = GROUND.flat();
export const tileAt = (x, y) =>
  x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x;
export const xOf = (t) => t % SIZE;
export const yOf = (t) => Math.floor(t / SIZE);
const gap = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));

export const STRIKE = 2; // action points for one attack
const MAX_CLIMB = 1;
const MAX_DROP = 2;

/** What one step costs: walking is 1, every book you climb adds 1. */
export const stepCost = (from, to) => {
  const dz = height[to] - height[from];
  if (dz > MAX_CLIMB || -dz > MAX_DROP) return Infinity;
  return 1 + Math.max(0, dz);
};

export const KINDS = {
  vanguard: { side: "hero", hp: 7, ap: 5, harm: 2, range: 1 },
  arcanist: { side: "hero", hp: 5, ap: 5, harm: 2, range: 3 },
  pawn: { side: "foe", hp: 4, ap: 4, harm: 2, range: 1 },
  bishop: { side: "foe", hp: 4, ap: 4, harm: 1, range: 3 },
};

const NEXT = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

/**
 * Dijkstra from the unit's tile, as far as `budget` action points go.
 * Always opens the cheapest tile of the frontier, so the first time a tile is
 * opened its cost is final. On 49 tiles a plain scan beats a heap.
 */
export const spread = (battle, unit, budget = unit.ap) => {
  const cost = new Array(TILES).fill(Infinity);
  const from = new Array(TILES).fill(-1);
  const open = [unit.tile];
  const order = []; // tiles in the order they were settled
  const edge = []; // seen, but too expensive
  cost[unit.tile] = 0;
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++)
      if (cost[open[i]] < cost[open[best]]) best = i;
    const t = open.splice(best, 1)[0];
    order.push(t);
    for (const [dx, dy] of NEXT) {
      const n = tileAt(xOf(t) + dx, yOf(t) + dy);
      if (n < 0) continue;
      const who = battle.unitAt(n);
      if (who && who.side !== unit.side) continue;
      const c = cost[t] + stepCost(t, n);
      if (c >= cost[n]) continue;
      if (c > budget) {
        if (c < Infinity && !edge.includes(n)) edge.push(n);
        continue;
      }
      if (cost[n] === Infinity) open.push(n);
      cost[n] = c;
      from[n] = t;
    }
  }
  // You can walk past a friend, but not stand on one.
  const stop = order.filter((t) => t === unit.tile || !battle.unitAt(t));
  return {
    cost,
    from,
    order,
    stop,
    edge: edge.filter((t) => cost[t] === Infinity),
  };
};

/** The tiles walked through to reach `to`, first step first. */
export const pathTo = (reach, to) => {
  const path = [];
  for (let t = to; reach.from[t] >= 0; t = reach.from[t]) path.unshift(t);
  return path;
};

export const canHit = (unit, from, target) => {
  const d = gap(from, target);
  if (d < 1 || d > KINDS[unit.kind].range) return false;
  return (
    d > 1 ||
    Math.abs(height[from] - height[target]) <= 1 ||
    KINDS[unit.kind].range > 1
  );
};
/** From higher ground every hit counts one more. */
export const harmFrom = (unit, from, target) =>
  KINDS[unit.kind].harm + (height[from] > height[target] ? 1 : 0);

/** Cheapest way to hit `target` this turn, or null. */
export const planStrike = (unit, target, reach) => {
  let best = null;
  for (const t of reach.stop) {
    const total = reach.cost[t] + STRIKE;
    if (total > unit.ap || !canHit(unit, t, target.tile)) continue;
    const harm = harmFrom(unit, t, target.tile);
    if (
      !best ||
      total < best.total ||
      (total === best.total && harm > best.harm)
    )
      best = { tile: t, total, harm };
  }
  return best;
};

export const createBattle = () => {
  const make = (id, kind, x, y) => ({
    id,
    kind,
    side: KINDS[kind].side,
    tile: tileAt(x, y),
    hp: KINDS[kind].hp,
    ap: KINDS[kind].ap,
  });
  const battle = {
    units: [
      make(0, "vanguard", 2, 6),
      make(1, "arcanist", 4, 6),
      make(2, "pawn", 3, 2),
      make(3, "pawn", 5, 2),
      make(4, "bishop", 2, 0),
    ],
    turn: 1,
    side: "hero",
    winner: null,
  };
  battle.unitAt = (t) => battle.units.find((u) => u.hp > 0 && u.tile === t);
  battle.alive = (side) =>
    battle.units.filter((u) => u.hp > 0 && u.side === side);

  /** Walks the unit. Returns the cue to play. */
  battle.walk = (unit, to, reach) => {
    const path = pathTo(reach, to);
    const start = unit.tile;
    unit.ap -= reach.cost[to];
    unit.tile = to;
    return { type: "walk", unit, start, path };
  };

  battle.strike = (unit, target) => {
    const high = height[unit.tile] > height[target.tile];
    const harm = Math.min(target.hp, harmFrom(unit, unit.tile, target.tile));
    unit.ap -= STRIKE;
    target.hp -= harm;
    const dead = target.hp <= 0;
    if (!battle.alive(target.side).length) battle.winner = unit.side;
    return {
      type: "strike",
      unit,
      target,
      from: unit.tile,
      to: target.tile,
      harm,
      left: target.hp,
      high,
      dead,
    };
  };

  battle.pass = () => {
    battle.side = battle.side === "hero" ? "foe" : "hero";
    if (battle.side === "hero") battle.turn += 1;
    for (const u of battle.alive(battle.side)) u.ap = KINDS[u.kind].ap;
  };
  return battle;
};
