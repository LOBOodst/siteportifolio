import { sample } from "../../scene/night/ink";

/*
  How the hat is painted. Each stroke of the mark has a path for the hand, from
  the first touch of the brush to the flick at the end. The brush is five
  bristles side by side: together they uncover the finished stroke underneath,
  and since no two run at quite the same speed the wet edge stays ragged.
  The mark itself (logoPaths.js) is never redrawn.
*/
const HAND = [
  // Crown: up the right side, across the top, down the left, flick into the band
  {
    reach: 38,
    path: [
      [238, 112],
      [243, 78],
      [262, 34, 1],
      [200, 24],
      [150, 18],
      [96, 34],
      [36, 66, 1],
      [66, 128],
      [84, 182],
      [97, 236, 1],
      [104, 208],
      [138, 190],
      [184, 172],
    ],
  },
  // Right side of the brim: over the top and round, pulled back under
  {
    reach: 28,
    path: [
      [118, 256],
      [160, 218],
      [214, 196],
      [262, 194],
      [300, 206, 1],
      [280, 250],
      [250, 284],
      [200, 314],
    ],
  },
  // Left side: a hook, then the long sweep out to the tip
  {
    reach: 30,
    path: [
      [160, 256],
      [192, 238],
      [226, 236, 1],
      [204, 272],
      [150, 298],
      [92, 284],
      [44, 264],
      [-6, 244],
    ],
  },
];

const BRISTLES = 5;
// Fractions of the stroke's time, so the pattern of the wet edge is always the same.
const LATE = [0.09, 0, 0.12, 0.03, 0.15];

const offset = (line, d) =>
  line.map(([x, y], i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x - ((b[1] - a[1]) / len) * d, y + ((b[0] - a[0]) / len) * d];
  });

/** One entry per stroke of the mark: its bristles as svg paths. */
export const LOGO_BRUSH = HAND.map(({ reach, path }) => {
  const line = sample(path, false, 9);
  const gap = (reach * 2) / BRISTLES;
  return LATE.map((late, i) => ({
    late,
    width: gap * 1.5,
    d: `M${offset(line, (i - (BRISTLES - 1) / 2) * gap)
      .map((p) => p.map((v) => v.toFixed(1)).join(" "))
      .join("L")}`,
  }));
});
