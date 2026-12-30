import { TAU } from "../math";
import { ellipse, INK } from "./ink";
import { NIGHT as C } from "./room";

/*
  One small ink drawing per game, about its mechanic. Each is drawn around
  (0, 0) in a field of 100 x 100 and scaled to the box it is sewn on.
*/

const dashes = (pen, pts, { n = 9, w = 2.2, color = C.bone } = {}) => {
  // pts: a quadratic curve [from, control, to]
  const [a, b, c] = pts;
  const at = (t) => [
    (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0],
    (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1],
  ];
  for (let i = 0; i < n; i++)
    pen.line([at(i / n), at((i + 0.55) / n)], {
      w,
      color,
      taper: 0.1,
      wob: 0.3,
    });
};

/** Gravebloom: a grave in the middle of a round garden, in flower. */
const gravebloom = (pen) => {
  for (const [r, a] of [
    [48, 0.95],
    [34, 0.8],
  ])
    pen.line(ellipse(0, 31, r, r * 0.33, 14), {
      w: 2,
      closed: true,
      color: C.bone,
      alpha: a,
      wob: 0.7,
    });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.2;
    pen.line(
      [
        [Math.cos(a) * 34, 31 + Math.sin(a) * 11.2],
        [Math.cos(a) * 48, 31 + Math.sin(a) * 15.8],
      ],
      { w: 1.7, color: C.bone, alpha: 0.8, taper: 0 },
    );
  }
  const stone = pen.shape(
    [
      [-19, 33, 1],
      [-18, 2],
      [-13, -10],
      [0, -15],
      [13, -10],
      [18, 3],
      [20, 34, 1],
      [0, 36],
    ],
    { fill: "#a39a8b", w: 2.8 },
  );
  pen.hatch(stone, {
    gap: 5,
    len: 12,
    alpha: 0.5,
    d: (x) => (x > 5 ? 0.9 : 0.05),
  });
  pen.line(
    [
      [-7, -13],
      [-10, -2, 1],
      [-4, 5, 1],
      [-9, 17],
    ],
    { w: 2 },
  );
  // Roots found the crack
  pen.line(
    [
      [3, -14],
      [7, -24],
      [2, -33],
    ],
    { w: 3.2, color: "#23372c", taper: 0 },
  );
  for (const d of [-1, 1])
    pen.shape(
      [
        [5, -19, 1],
        [5 + d * 12, -26],
        [5 + d * 20, -20, 1],
        [5 + d * 11, -16],
      ],
      { fill: "#5f8a5c", w: 1.8, again: 0 },
    );
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU - 0.3;
    pen.shape(
      ellipse(2 + Math.cos(a) * 10, -36 + Math.sin(a) * 10, 7.4, 4.6, 7, a),
      { fill: i % 2 ? "#e2d3f0" : "#c3a8e2", w: 1.9, again: 0, blotch: 0 },
    );
  }
  pen.dot(2, -36, 5.6);
  pen.dot(2, -36, 4.3, C.mustard);
};

/** Tactical RPG: tiles of different height, and the cheapest way across. */
const tactical = (pen) => {
  const T = 11.5;
  const height = [
    [0, 0, 0, 2],
    [0, 1, 0, 1],
    [0, 0, 0, 0],
    [2, 1, 0, 0],
  ];
  const top = (i, j) => [
    (i - j) * T,
    (i + j) * T * 0.56 - 22 - height[i][j] * 9,
  ];
  const onPath = new Set(["3,2", "2,2", "1,2", "0,2", "3,3"]);
  for (let s = 0; s < 7; s++)
    for (let i = 0; i < 4; i++) {
      const j = s - i;
      if (j < 0 || j > 3) continue;
      const [x, y] = top(i, j);
      const d = 8 + height[i][j] * 9;
      const e = T * 0.56;
      pen.shape(
        [
          [x - T, y, 1],
          [x, y + e, 1],
          [x, y + e + d, 1],
          [x - T, y + d, 1],
        ],
        { fill: "#8b8069", w: 1.5, again: 0, blotch: 0, off: 0 },
      );
      pen.shape(
        [
          [x + T, y, 1],
          [x, y + e, 1],
          [x, y + e + d, 1],
          [x + T, y + d, 1],
        ],
        { fill: "#5e5648", w: 1.5, again: 0, blotch: 0, off: 0 },
      );
      pen.shape(
        [
          [x, y - e, 1],
          [x + T, y, 1],
          [x, y + e, 1],
          [x - T, y, 1],
        ],
        {
          fill: onPath.has(`${i},${j}`)
            ? C.mustard
            : height[i][j]
              ? "#6fa3a8"
              : C.bone,
          w: 1.6,
          again: 0,
          blotch: 0,
          off: 0,
        },
      );
    }
  // Pawn at one end
  const [px, py] = top(3, 3);
  pen.shape(
    [
      [px - 7, py + 2, 1],
      [px - 4, py - 5],
      [px - 2.5, py - 14],
      [px + 2.5, py - 14],
      [px + 4, py - 5],
      [px + 7, py + 2, 1],
    ],
    { fill: C.bloodLight, w: 2, again: 0 },
  );
  pen.shape(ellipse(px, py - 18, 5.2, 5.2, 8), {
    fill: C.bloodLight,
    w: 2,
    again: 0,
  });
  // Flag at the other
  const [fx, fy] = top(0, 2);
  pen.line(
    [
      [fx, fy + 1],
      [fx + 1, fy - 25],
    ],
    { w: 2.4, taper: 0 },
  );
  pen.shape(
    [
      [fx + 1, fy - 26, 1],
      [fx - 17, fy - 21, 1],
      [fx + 1, fy - 14, 1],
    ],
    { fill: C.bloodLight, w: 1.9, again: 0 },
  );
};

/** Garage War: a wheel going on in a hurry, and the bolts that didn't. */
const garage = (pen) => {
  // Spanner behind
  pen.ctx.save();
  pen.ctx.rotate(-0.72);
  pen.shape(
    [
      [-46, -7],
      [-41, -14],
      [-30, -12, 1],
      [-26, -5, 1],
      [26, -5, 1],
      [31, -13, 1],
      [42, -13, 1],
      [37, -4, 1],
      [37, 4, 1],
      [43, 12, 1],
      [31, 13, 1],
      [26, 5, 1],
      [-26, 5, 1],
      [-31, 12, 1],
      [-42, 13],
      [-47, 6],
    ],
    { fill: "#9da098", w: 2.6 },
  );
  pen.shape(ellipse(-37, 0, 5.5, 5, 6), { fill: C.bloodDark, w: 2, again: 0 });
  pen.ctx.restore();
  pen.shape(ellipse(3, 5, 31, 32, 14), { fill: "#2a2426", w: 3.2 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    pen.line(
      [
        [3 + Math.cos(a) * 26, 5 + Math.sin(a) * 27],
        [3 + Math.cos(a + 0.07) * 31, 5 + Math.sin(a + 0.07) * 32],
      ],
      { w: 1.6, color: "#7b6d68", taper: 0 },
    );
  }
  pen.shape(ellipse(3, 5, 20, 20.5, 12), { fill: C.boneDim, w: 2.4 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.25;
    const b = a + 0.42;
    pen.shape(
      [
        [3 + Math.cos(a) * 8, 5 + Math.sin(a) * 8, 1],
        [3 + Math.cos(a - 0.12) * 16.5, 5 + Math.sin(a - 0.12) * 17, 1],
        [3 + Math.cos(b + 0.12) * 16.5, 5 + Math.sin(b + 0.12) * 17, 1],
        [3 + Math.cos(b) * 8, 5 + Math.sin(b) * 8, 1],
      ],
      { fill: "#2a2426", w: 1.6, again: 0, blotch: 0 },
    );
  }
  pen.shape(ellipse(3, 5, 5.4, 5.4, 6), { fill: C.mustard, w: 2, again: 0 });
  // Nuts in the air
  for (const [x, y, r] of [
    [-33, -31, 7],
    [38, 27, 6],
  ]) {
    pen.shape(
      ellipse(x, y, r, r, 6, 0.4).map((p) => [...p, 1]),
      { fill: C.mustard, w: 2, again: 0 },
    );
    pen.dot(x, y, r * 0.38);
  }
  for (const [x0, y0, x1, y1] of [
    [-40, -18, -44, -8],
    [-31, -20, -34, -11],
    [43, 38, 47, 45],
  ])
    pen.line(
      [
        [x0, y0],
        [x1, y1],
      ],
      { w: 1.8, color: C.bone, alpha: 0.8 },
    );
};

/** Pop Some Eyes: a watchful bunch of eyes, and one that was just hit. */
const popeyes = (pen) => {
  const stalk = (pts) => {
    pen.line(pts, { w: 7, taper: 0 });
    pen.line(pts, { w: 3.6, color: "#a4545a", taper: 0 });
  };
  const eye = (x, y, r, look) => {
    pen.shape(ellipse(x, y, r, r * 0.94, 9), {
      fill: "#eadfc4",
      w: 2.2,
      again: 0,
      edge: 0.2,
      blotch: 0.05,
    });
    const ix = x + look[0] * r;
    const iy = y + look[1] * r;
    pen.dot(ix, iy, r * 0.58);
    pen.dot(ix, iy, r * 0.44, C.mustard);
    pen.dot(ix, iy, r * 0.24);
  };
  stalk([
    [-12, 14],
    [-28, 4],
    [-35, -14],
  ]);
  stalk([
    [-6, 4],
    [-15, -14],
    [-12, -34],
  ]);
  stalk([
    [14, 14],
    [30, 14],
    [38, 0],
  ]);
  stalk([
    [6, 4],
    [18, -8],
    [19, -21],
  ]);
  eye(-37, -18, 10, [0.3, 0.22]);
  eye(-11, -38, 9, [0.42, 0.1]);
  eye(40, -5, 9.5, [-0.34, -0.26]);
  // The one that was hit: a burst, and what was in it
  const burst = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    const r = i % 2 ? 6 : 13 + (i % 3) * 2;
    burst.push([21 + Math.cos(a) * r, -31 + Math.sin(a) * r, 1]);
  }
  pen.shape(burst, { fill: "#d8463c", w: 2, again: 0, blotch: 0.05 });
  pen.dot(21, -31, 3.4, C.bone);
  for (const [x, y, r] of [
    [39, -40, 2.4],
    [31, -49, 1.8],
    [7, -47, 1.9],
    [42, -27, 1.6],
  ])
    pen.dot(x, y, r, "#d8463c");
  // The big one has seen it
  const big = pen.shape(ellipse(0, 21, 28, 26, 14), {
    fill: "#eadfc4",
    w: 3,
    edge: 0.24,
    blotch: 0.06,
  });
  pen.inside(big, () => {
    for (const pts of [
      [
        [-29, 24],
        [-20, 26],
        [-15, 22],
      ],
      [
        [-22, 40],
        [-15, 34],
        [-13, 36],
      ],
      [
        [29, 30],
        [21, 29],
        [17, 33],
      ],
      [
        [14, 46],
        [11, 39],
        [5, 38],
      ],
    ])
      pen.line(pts, { w: 1.6, color: "#b8393a", taper: 0.5 });
  });
  pen.dot(4, 17, 13.6);
  pen.dot(4, 17, 11.8, C.mustard);
  pen.dot(4.6, 16, 6.4);
  pen.dot(0.6, 12, 2.4, C.bone);
  // A tired lid
  pen.shape(
    [
      [-29, 20, 1],
      [-26, 4],
      [-12, -7],
      [6, -8],
      [22, 1],
      [29, 16, 1],
      [14, 7],
      [-6, 6],
    ],
    { fill: "#7c3d52", w: 2.8 },
  );
};

/** Space shooter: one ship below, a wall of them above, bullets between. */
const shooter = (pen) => {
  for (const [x, y] of [
    [-41, 34],
    [40, 12],
    [-38, -6],
    [34, 41],
    [-22, 22],
    [44, -14],
  ]) {
    pen.line(
      [
        [x - 3, y],
        [x + 3, y],
      ],
      { w: 1.4, color: C.bone, alpha: 0.7, taper: 0.4 },
    );
    pen.line(
      [
        [x, y - 3],
        [x, y + 3],
      ],
      { w: 1.4, color: C.bone, alpha: 0.7, taper: 0.4 },
    );
  }
  for (const [x, y] of [
    [-30, -40],
    [0, -43],
    [30, -39],
    [-15, -26],
    [16, -25],
  ])
    pen.shape(
      [
        [x - 11, y - 6, 1],
        [x - 4, y - 3],
        [x, y - 7, 1],
        [x + 4, y - 3],
        [x + 11, y - 6, 1],
        [x + 6, y + 3],
        [x, y + 8, 1],
        [x - 6, y + 3],
      ],
      { fill: "#8f6bb8", w: 1.9, again: 0, blotch: 0.05 },
    );
  for (const [x, y] of [
    [0, 5],
    [0, -6],
    [0, -17],
    [-17, 14],
    [-17, 2],
    [17, 15],
    [17, 3],
  ])
    pen.line(
      [
        [x, y],
        [x, y - 6],
      ],
      { w: 3, color: C.mustard, taper: 0.2, wob: 0.2 },
    );
  for (const d of [-1, 1])
    pen.shape(
      [
        [d * 5, 22, 1],
        [d * 25, 36],
        [d * 26, 44, 1],
        [d * 6, 41, 1],
      ],
      { fill: C.bloodLight, w: 2.2, again: 0 },
    );
  pen.shape(
    [
      [0, 9, 1],
      [6, 21],
      [8, 40],
      [5, 47, 1],
      [-5, 47, 1],
      [-8, 40],
      [-6, 21],
    ],
    { fill: C.bone, w: 2.5 },
  );
  pen.shape(ellipse(0, 28, 3.4, 5, 7), {
    fill: "#33566a",
    w: 1.7,
    again: 0,
    blotch: 0,
  });
};

/** Mechanics playground: a jointed dummy, taken over and shot at. */
const playground = (pen) => {
  const wood = { fill: "#d9bd86", w: 2.1, again: 0, blotch: 0.08 };
  // Cross-bar and strings: somebody else is in control
  pen.shape(
    [
      [-30, -47, 1],
      [30, -44, 1],
      [30, -39, 1],
      [-30, -42, 1],
    ],
    { fill: C.wood, w: 2, again: 0 },
  );
  for (const [x0, y0, x1, y1] of [
    [-27, -42, -31, -6],
    [0, -41, 0, -30],
    [27, -39, 31, -10],
  ])
    pen.line(
      [
        [x0, y0],
        [x1, y1],
      ],
      { w: 1.3, color: C.bloodDark, taper: 0, wob: 0.3 },
    );
  const limb = (pts, w = 8) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const l = Math.hypot(bx - ax, by - ay);
      pen.shape(
        ellipse(
          (ax + bx) / 2,
          (ay + by) / 2,
          l / 2 - 1,
          w / 2,
          9,
          Math.atan2(by - ay, bx - ax),
        ),
        wood,
      );
    }
    for (const [x, y] of pts.slice(1)) pen.dot(x, y, 2.5);
  };
  limb([
    [-9, -13],
    [-20, -10],
    [-31, -5],
  ]);
  limb([
    [9, -13],
    [20, -12],
    [31, -9],
  ]);
  limb(
    [
      [-5, 13],
      [-10, 28],
      [-9, 44],
    ],
    9,
  );
  limb(
    [
      [5, 13],
      [9, 28],
      [14, 43],
    ],
    9,
  );
  pen.shape(
    [
      [-10, -17, 1],
      [10, -17, 1],
      [6, 1],
      [0, 4],
      [-6, 1],
    ],
    wood,
  );
  pen.shape(ellipse(0, 9, 8, 5.4, 8), wood);
  pen.shape(ellipse(0, -25, 6, 7.4, 9), wood);
  // Bullet drop: aim above where it lands
  dashes(
    pen,
    [
      [-48, 32],
      [-22, -14],
      [-3, -7],
    ],
    { n: 8, w: 4, color: C.blood },
  );
  pen.line(ellipse(0, -8, 11.5, 11.5, 12), {
    w: 3.4,
    closed: true,
    color: C.blood,
    wob: 0.6,
  });
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    pen.line(
      [
        [dx * 8, -8 + dy * 8],
        [dx * 16, -8 + dy * 16],
      ],
      { w: 3.2, color: C.blood, taper: 0, wob: 0.2 },
    );
};

/** Elevator Talks: the doors open, and the talking has already started. */
const elevator = (pen) => {
  pen.shape(
    [
      [-27, 47, 1],
      [-26, -19, 1],
      [26, -21, 1],
      [28, 47, 1],
    ],
    { fill: "#5f4a35", w: 2.8 },
  );
  const inside = pen.shape(
    [
      [-19, 47, 1],
      [-19, -13, 1],
      [19, -14, 1],
      [20, 47, 1],
    ],
    { fill: "#e0ad4d", w: 2.2, again: 0 },
  );
  pen.hatch(inside, {
    gap: 5,
    len: 14,
    alpha: 0.35,
    angle: 1.5,
    d: (_, y) => (y < 6 ? 0.9 : 0.15),
  });
  // Doors, stopped halfway
  for (const [x0, x1] of [
    [-19, -7],
    [10, 20],
  ]) {
    pen.shape(
      [
        [x0, 47, 1],
        [x0, -13, 1],
        [x1, -14, 1],
        [x1 + 0.6, 47, 1],
      ],
      { fill: "#8f8774", w: 2.1, again: 0 },
    );
    pen.line(
      [
        [(x0 + x1) / 2, -8],
        [(x0 + x1) / 2, 42],
      ],
      { w: 1.4, alpha: 0.7 },
    );
  }
  // Floor dial
  const dial = [];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    dial.push([Math.cos(a) * 19, -24 + Math.sin(a) * 19]);
  }
  pen.shape([...dial, [19, -24, 1], [-19, -24, 1]], {
    fill: C.bone,
    w: 2.3,
    again: 0,
  });
  for (let i = 1; i < 6; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    pen.line(
      [
        [Math.cos(a) * 13, -24 + Math.sin(a) * 13],
        [Math.cos(a) * 16.5, -24 + Math.sin(a) * 16.5],
      ],
      { w: 1.8, taper: 0 },
    );
  }
  pen.line(
    [
      [0, -25],
      [9, -36],
    ],
    { w: 2.8, color: C.blood, taper: 0.05 },
  );
  pen.dot(0, -25, 3);
  // Speech, one over the other
  const say = (pts, fill, dots, ink) => {
    pen.shape(pts, { fill, w: 2.2, again: 0, blotch: 0.04 });
    for (const [x, y] of dots) pen.dot(x, y, 1.9, ink);
  };
  say(
    [
      [-49, 6],
      [-46, -5],
      [-30, -7],
      [-17, -4],
      [-14, 6],
      [-19, 14, 1],
      [-11, 23, 1],
      [-28, 17, 1],
      [-45, 16],
    ],
    C.bone,
    [
      [-40, 5],
      [-31, 5],
      [-22, 5],
    ],
    INK,
  );
  say(
    [
      [15, 24],
      [19, 14],
      [34, 12],
      [47, 15],
      [50, 25],
      [45, 34],
      [27, 35, 1],
      [14, 42, 1],
      [19, 32, 1],
    ],
    C.bloodLight,
    [
      [25, 24],
      [33, 24],
      [41, 24],
    ],
    C.bone,
  );
};

export const EMBLEMS = {
  gravebloom,
  "tactical-rpg": tactical,
  "garage-war": garage,
  "pop-some-eyes": popeyes,
  "space-shooter-pro": shooter,
  "unreal-playground": playground,
  "elevator-talks": elevator,
};
