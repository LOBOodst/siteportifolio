// Two-bone IK for anything drawn with arms or legs.

/** Middle joint of a limb from a to b. `bend` picks the side it folds to. */
export const joint = (ax, ay, bx, by, l1, l2, bend) => {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.999) || 1;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * bend;
  const ux = dx / (Math.hypot(dx, dy) || 1);
  const uy = dy / (Math.hypot(dx, dy) || 1);
  return [ax + ux * a - uy * h, ay + uy * a + ux * h];
};
