/*
  Six channels. Each entry lists who comes in: [kind, slotX, slotY, delay,
  fromX, fromY]. Enemies fly in on a damped spring towards their slot, hold the
  formation while it sways, and leave at the bottom when their time is up.

    calm   seconds between shots of one enemy (random within +-35%)
    stay   seconds before what is left of the wave moves on
*/

const row = (kind, y, xs, delay, step, fromX, fromY = -50) =>
  xs.map((x, i) => [kind, x, y, delay + i * step, fromX ?? x, fromY]);

export const WAVES = [
  {
    calm: 3,
    stay: 12,
    who: [
      ...row("kite", 110, [240], 0, 0),
      ...row("kite", 84, [160, 320], 0.25, 0),
      ...row("kite", 58, [84, 396], 0.5, 0),
    ],
  },
  {
    calm: 2.5,
    stay: 14,
    who: [
      ...row("kite", 74, [70, 150, 230, 310], 0, 0.16, -60, 40),
      ...row("kite", 142, [410, 330, 250, 170], 0.5, 0.16, 540, 60),
      ...row("kite", 196, [120, 240, 360], 4, 0.12),
    ],
  },
  {
    // Packed tight on purpose: this is where the curse pays off
    calm: 2.7,
    stay: 15,
    gift: "heart",
    who: [
      ...row("kite", 52, [105, 195, 285, 375], 0, 0.08),
      ...row("kite", 116, [60, 150, 240, 330, 420], 0.3, 0.08),
      ...row("kite", 180, [105, 195, 285, 375], 0.6, 0.08),
    ],
  },
  {
    calm: 2.1,
    stay: 15,
    who: [
      ...row("heavy", 92, [240], 0, 0),
      ...row("kite", 60, [100, 380], 0.4, 0),
      ...row("kite", 150, [70, 410], 0.7, 0),
      ...row("kite", 196, [160, 320], 1, 0),
      ...row("kite", 130, [150, 330], 4.4, 0.2, 240),
      ...row("kite", 60, [240, 170, 310], 5.2, 0.2),
    ],
  },
  {
    calm: 2.1,
    stay: 16,
    gift: "heart",
    who: [
      ...row("heavy", 76, [130, 350], 0, 0.2),
      ...row("kite", 60, [240], 0.2, 0),
      ...row("kite", 150, [60, 150, 240, 330, 420], 0.5, 0.1),
      ...row("kite", 206, [195, 285], 1, 0),
      ...row("kite", 110, [80, 200, 280, 400], 5.2, 0.14),
    ],
  },
  { calm: 2, stay: 999, boss: true, who: [] },
];

export const HULL = { kite: 4, heavy: 18, boss: 215 };
export const REACH = { kite: 17, heavy: 30, boss: 46 };
