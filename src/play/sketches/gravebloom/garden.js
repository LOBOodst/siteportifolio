import { angleDelta, clamp, TAU } from "../../../scene/math";
import { Ring } from "./ring";

/*
  The rules of the round garden, with no drawing in them.

  Everything lives in polar coordinates around the tree: `a` in radians, `r`
  from 0 (the tree) to 1 (the edge). A lane is a slice of the circle. Zombies
  keep their lane; plants belong to a ring, so turning the ring takes them to
  another lane.
*/

export const LANES = 8;
export const LANE = TAU / LANES;
export const TREE_R = 0.17;
export const RINGS = [
  [0.17, 0.385],
  [0.385, 0.6],
  [0.6, 0.815],
];
export const GRAVE_R = 0.91;
export const DAWN = 70;

export const laneAngle = (lane) => (lane + 0.5) * LANE;
export const ringMid = (k) => (RINGS[k][0] + RINGS[k][1]) / 2;

// A bit wider than a lane: a plant caught between two lanes covers both.
export const SECTOR = LANE * 1.12;
const FIRE_EVERY = 0.78;
const SEED_EVERY = 11;
export const SEED_MAX = 3;
const PLANT_HP = 5;
const RISE = 1.5;
const BITE_EVERY = 0.62;
const WAVE_TIME = 0.55;

export const KINDS = {
  walker: { hp: 4, speed: 0.052 },
  runner: { hp: 3, speed: 0.092 },
  brute: { hp: 15, speed: 0.034 },
};

// Who rises when, and in which lanes. The groups move around the circle, so
// the plants have to follow them.
const NIGHT_PLAN = [
  [1.4, "walker", 0],
  [9, "walker", 1],
  [15, "walker", 4, 5],
  [20.5, "runner", 2],
  [22.5, "walker", 7],
  [26, "walker", 3, 4],
  [28, "walker", 3],
  [32, "brute", 6],
  [33, "runner", 7],
  [36.5, "runner", 1, 0],
  [40, "walker", 5, 6],
  [42, "walker", 5, 4],
  [45.5, "runner", 2, 3],
  [47, "walker", 2],
  [49, "brute", 0],
  [51, "walker", 7, 1],
  [53.5, "walker", 4, 3],
  [55.5, "walker", 4],
  [58, "runner", 5, 6],
  [60, "runner", 1, 2],
  [61.5, "runner", 1],
];

/** The closest zombie inside the plant's own slice, or null. */
export const pickTarget = (plant, zombies) => {
  let best = null;
  let bestD = Infinity;
  for (const z of zombies) {
    if (!z.live || z.rise > 0) continue;
    const da = angleDelta(plant.a, z.a);
    if (Math.abs(da) > SECTOR / 2) continue;
    // Law of cosines: distance between two polar points.
    const d = Math.sqrt(
      plant.r ** 2 + z.r ** 2 - 2 * plant.r * z.r * Math.cos(da),
    );
    if (d < bestD) {
      best = z;
      bestD = d;
    }
  }
  plant.reach = best ? bestD : 0;
  return best;
};

/**
 * `tell(what, who, value)` reports what happened, for the drawing side:
 * notch, plant, fire, hit, die, bite, eaten, rise, wave, wither, seed, dawn.
 */
export const createGarden = (tell = () => {}) => {
  const rings = [new Ring(LANES), new Ring(LANES), new Ring(LANES)];
  const plants = RINGS.flatMap(([,], ring) =>
    Array.from({ length: LANES }, (_, slot) => ({
      ring,
      slot,
      live: false,
      hp: 0,
      a: 0,
      r: ringMid(ring),
      wait: 0,
      target: null,
      reach: 0,
      age: 0,
    })),
  );
  const zombies = Array.from({ length: 20 }, (_, id) => ({
    id,
    live: false,
    kind: "walker",
    lane: 0,
    a: 0,
    r: GRAVE_R,
    hp: 0,
    full: 1,
    rise: 0,
    bite: 0,
    eating: null,
    age: 0,
    hurt: 0,
  }));
  const shots = Array.from({ length: 40 }, () => ({
    live: false,
    x: 0,
    y: 0,
    z: 0,
    target: null,
    life: 0,
  }));
  // `defence` is the tree's last answer: one energy wave per lane, once.
  const lanes = Array.from({ length: LANES }, (_, i) => ({
    a: laneAngle(i),
    defence: true,
    wave: -1,
  }));

  const g = {
    t: 0,
    seeds: 2,
    seedClock: 0,
    rings,
    plants,
    zombies,
    shots,
    lanes,
    state: "night", // night -> dawn | withered
    kills: 0,
    next: 0,
  };

  const plantAt = (ring, slot) =>
    plants[ring * LANES + (((slot % LANES) + LANES) % LANES)];
  g.plantAt = plantAt;

  /** Which slot of a ring is under this angle right now? */
  g.slotUnder = (ring, a) =>
    ((Math.floor((a - rings[ring].angle) / LANE) % LANES) + LANES) % LANES;

  g.plant = (ring, slot) => {
    const p = plantAt(ring, slot);
    if (p.live || g.seeds < 1 || g.state !== "night") return false;
    g.seeds -= 1;
    p.live = true;
    p.hp = PLANT_HP;
    p.wait = 0.45;
    p.age = 0;
    p.target = null;
    p.a = rings[ring].angle + laneAngle(slot);
    tell("plant", p);
    return true;
  };

  const rise = (kind, lane) => {
    const z = zombies.find((it) => !it.live);
    if (!z) return;
    z.live = true;
    z.kind = kind;
    z.lane = lane;
    z.a = laneAngle(lane);
    z.r = GRAVE_R - 0.045;
    z.hp = KINDS[kind].hp;
    z.full = z.hp;
    z.rise = RISE;
    z.bite = 0;
    z.eating = null;
    z.age = 0;
    z.hurt = 0;
    tell("rise", z);
  };

  const kill = (z, how) => {
    z.live = false;
    z.eating = null;
    g.kills += 1;
    tell("die", z, how);
  };

  const fire = (p) => {
    const s = shots.find((it) => !it.live);
    if (!s) return;
    s.live = true;
    s.x = Math.cos(p.a) * p.r;
    s.y = Math.sin(p.a) * p.r;
    s.z = 1;
    s.target = p.target;
    s.life = 0;
    tell("fire", p, s);
  };

  const updatePlants = (dt) => {
    for (const p of plants) {
      if (!p.live) continue;
      p.age += dt;
      p.a = rings[p.ring].angle + laneAngle(p.slot);
      p.wait -= dt;
      p.target = pickTarget(p, zombies);
      if (p.target && p.wait <= 0) {
        p.wait = FIRE_EVERY;
        fire(p);
      }
    }
  };

  const updateShots = (dt) => {
    for (const s of shots) {
      if (!s.live) continue;
      s.life += dt;
      const z = s.target;
      if (!z?.live || s.life > 1.2) {
        s.live = false;
        continue;
      }
      const dx = Math.cos(z.a) * z.r - s.x;
      const dy = Math.sin(z.a) * z.r - s.y;
      const d = Math.hypot(dx, dy);
      const go = 1.25 * dt;
      if (d <= go + 0.02) {
        s.live = false;
        z.hp -= 1;
        z.hurt = 0.16;
        if (z.hp <= 0) kill(z, "shot");
        else tell("hit", z, s);
      } else {
        s.x += (dx / d) * go;
        s.y += (dy / d) * go;
      }
    }
  };

  /** Is there a plant in this zombie's mouth? */
  const inTheWay = (z) => {
    for (const p of plants) {
      if (!p.live || Math.abs(angleDelta(p.a, z.a)) > LANE * 0.34) continue;
      const gap = z.r - p.r;
      if (gap > -0.01 && gap < 0.055) return p;
    }
    return null;
  };

  const updateZombies = (dt) => {
    for (const z of zombies) {
      if (!z.live) continue;
      z.age += dt;
      z.hurt = Math.max(0, z.hurt - dt);
      if (z.rise > 0) {
        z.rise -= dt;
        continue;
      }
      // Turning the ring takes the meal away.
      z.eating = inTheWay(z);
      if (z.eating) {
        z.bite += dt;
        if (z.bite < BITE_EVERY) continue;
        z.bite = 0;
        const p = z.eating;
        p.hp -= z.kind === "brute" ? 2 : 1;
        if (p.hp > 0) tell("bite", p, z);
        else {
          p.live = false;
          z.eating = null;
          tell("eaten", p, z);
        }
        continue;
      }
      z.bite = BITE_EVERY * 0.5;
      z.r -= KINDS[z.kind].speed * dt * (z.hurt > 0 ? 0.55 : 1);
      if (z.r > TREE_R + 0.012) continue;
      const lane = lanes[z.lane];
      if (lane.defence) {
        lane.defence = false;
        lane.wave = 0;
        tell("wave", lane, z.lane);
      } else if (lane.wave < 0) {
        z.r = TREE_R + 0.012;
        g.state = "withered";
        tell("wither", z);
        return;
      }
    }
  };

  const updateWaves = (dt) => {
    for (let i = 0; i < LANES; i++) {
      const lane = lanes[i];
      if (lane.wave < 0) continue;
      lane.wave += dt / WAVE_TIME;
      const front = TREE_R + clamp(lane.wave) * (1 - TREE_R);
      for (const z of zombies)
        if (z.live && z.lane === i && z.r <= front) kill(z, "wave");
      if (lane.wave >= 1) lane.wave = -1;
    }
  };

  g.update = (dt) => {
    for (let k = 0; k < rings.length; k++) {
      const passed = rings[k].update(dt);
      if (passed) tell("notch", k, passed);
    }
    if (g.state === "withered") return;
    g.t += dt;
    if (g.state === "night") {
      if (g.seeds < SEED_MAX) {
        g.seedClock += dt;
        if (g.seedClock >= SEED_EVERY) {
          g.seedClock = 0;
          g.seeds += 1;
          tell("seed");
        }
      }
      while (g.next < NIGHT_PLAN.length && g.t >= NIGHT_PLAN[g.next][0]) {
        const [, kind, ...where] = NIGHT_PLAN[g.next++];
        for (const lane of where) rise(kind, lane);
      }
    }
    updatePlants(dt);
    updateShots(dt);
    updateZombies(dt);
    updateWaves(dt);
    if (g.state === "night" && g.t >= DAWN) {
      g.state = "dawn";
      for (const z of zombies) if (z.live) kill(z, "sun");
      tell("dawn");
    }
  };

  /** 0..1 until the next seed. */
  g.seedProgress = () => (g.seeds >= SEED_MAX ? 1 : g.seedClock / SEED_EVERY);
  g.defences = () => lanes.reduce((n, l) => n + (l.defence ? 1 : 0), 0);
  /** Seconds until something rises in this lane, or -1. */
  g.risingIn = (lane) => {
    for (let i = g.next; i < NIGHT_PLAN.length; i++)
      if (NIGHT_PLAN[i].indexOf(lane, 2) > 0) return NIGHT_PLAN[i][0] - g.t;
    return -1;
  };
  return g;
};
