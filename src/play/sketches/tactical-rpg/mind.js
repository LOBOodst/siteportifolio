import {
  canHit,
  harmFrom,
  height,
  KINDS,
  STRIKE,
  spread,
  TILES,
  xOf,
  yOf,
} from "./battle";

/*
  How an enemy decides: a utility AI.

  It lists everything it could do this turn (every tile it can stop on, times
  every target it could hit from there, plus just standing there), gives each
  option a score that is a plain sum of opinions, and does the best one.
  Changing the character of a piece means changing its weights, not its code.
*/

const TASTE = {
  // harm: per point of damage. kill: bonus for removing a piece.
  // high: per book of height. fear: per hero that can answer on that tile.
  // near: per step of distance to the closest hero. room: wants space around it.
  pawn: { harm: 3, kill: 6, high: 0.5, fear: 0.6, near: 0.9, room: 0 },
  bishop: { harm: 3, kill: 6, high: 1.2, fear: 1.4, near: 0.5, room: 0.8 },
};

const steps = (a, b) => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));

/** Every option with its score and what the score is made of, best first. */
export const weigh = (battle, unit) => {
  const w = TASTE[unit.kind];
  const reach = spread(battle, unit);
  const heroes = battle.alive("hero");
  const options = [];
  for (const tile of reach.stop) {
    let near = Infinity;
    let threats = 0;
    for (const h of heroes) {
      const d = steps(tile, h.tile);
      near = Math.min(near, d);
      // Could this hero walk up and answer? A rough guess is enough.
      if (d <= KINDS[h.kind].range + KINDS[h.kind].ap - STRIKE) threats += 1;
    }
    const base = {
      high: w.high * height[tile],
      fear: -w.fear * threats,
      near: -w.near * near + (w.room && near > 1 ? w.room * 2 : 0),
    };
    const sum = base.high + base.fear + base.near;
    options.push({
      tile,
      target: null,
      parts: { harm: 0, ...base },
      score: sum,
    });
    if (reach.cost[tile] + STRIKE > unit.ap) continue;
    for (const target of heroes) {
      if (!canHit(unit, tile, target.tile)) continue;
      const harm = Math.min(target.hp, harmFrom(unit, tile, target.tile));
      const gain = w.harm * harm + (harm >= target.hp ? w.kill : 0);
      options.push({
        tile,
        target,
        parts: { harm: gain, ...base },
        score: sum + gain,
      });
    }
  }
  options.sort((a, b) => b.score - a.score);
  const heat = new Array(TILES).fill(null);
  for (const o of options) if (heat[o.tile] === null) heat[o.tile] = o.score;
  return { options, heat, reach };
};

/** Plays the whole enemy side and returns the cues. */
export const enemyTurn = (battle) => {
  const cues = [];
  for (const unit of battle.alive("foe")) {
    if (battle.winner) break;
    const { options, heat, reach } = weigh(battle, unit);
    const best = options[0];
    cues.push({
      type: "think",
      unit,
      options: options.slice(0, 5),
      heat,
      count: options.length,
    });
    if (best.tile !== unit.tile) cues.push(battle.walk(unit, best.tile, reach));
    if (best.target) cues.push(battle.strike(unit, best.target));
  }
  return cues;
};
