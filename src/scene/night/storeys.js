import { TAU } from "../math";
import { createPen, ellipse } from "./ink";
import { NIGHT as C } from "./room";

/*
  Night drawings for the lower storeys: what hangs over the workshop. The
  cellar and its letters are in ./post, the space between floors in ./underfloor.
*/

/** Every hanging thing is drawn in a 120-wide box, from a nail at (60, 0). */
export const TOOL = { w: 120, cord: 60 };

const cord = (pen, len, color = C.boneDim) => {
  pen.line(
    [
      [60, -4],
      [61, len * 0.5],
      [60, len],
    ],
    { w: 2.2, color, taper: 0, wob: 0.8 },
  );
};

const teeth = (cx, cy, r, n, depth, rot = 0) => {
  const pts = [];
  for (let i = 0; i < n; i++)
    for (const [o, k] of [
      [0.04, 1],
      [0.16, 1 + depth],
      [0.44, 1 + depth],
      [0.58, 1],
    ]) {
      const a = rot + ((i + o) / n) * TAU;
      pts.push([cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k, 1]);
    }
  return pts;
};

const scissors = (pen, y) => {
  // Blades first, then the bows, then the screw
  for (const d of [1, -1]) {
    pen.shape(
      [
        [60 - d * 4, y + 48, 1],
        [60 + d * 9, y + 56],
        [60 + d * 21, y + 108],
        [60 + d * 23, y + 146, 1],
        [60 + d * 6, y + 104],
      ],
      { fill: d > 0 ? "#8f9691" : "#767d79", w: 2.6 },
    );
    pen.line(
      [
        [60 + d * 3, y + 64],
        [60 + d * 14, y + 104],
        [60 + d * 20, y + 134],
      ],
      { w: 1.3, color: "#d5d8cd", alpha: 0.8 },
    );
  }
  for (const d of [-1, 1]) {
    const o = pen.shape(ellipse(60 + d * 18, y + 20, 18, 23, 10, d * 0.4), {
      fill: C.blood,
      w: 2.8,
    });
    pen.shape(ellipse(60 + d * 18, y + 19, 9, 13, 9, d * 0.4), {
      fill: "#1c1519",
      w: 2.2,
      blotch: 0,
    });
    pen.hatch(o, {
      gap: 6,
      len: 12,
      alpha: 0.5,
      d: (_, v) => (v > y + 26 ? 1 : 0),
    });
  }
  pen.dot(60, y + 54, 6);
  pen.dot(59, y + 53, 3, C.mustard);
};

const spool = (pen, y) => {
  const { ctx } = pen;
  pen.shape(
    [
      [30, y, 1],
      [90, y + 3, 1],
      [86, y + 15, 1],
      [33, y + 13, 1],
    ],
    { fill: C.woodLight, w: 2.6 },
  );
  const body = pen.shape(
    [
      [39, y + 13, 1],
      [82, y + 15, 1],
      [87, y + 36],
      [81, y + 60, 1],
      [38, y + 58, 1],
      [33, y + 36],
    ],
    { fill: "#a52f2c", w: 2.4 },
  );
  pen.inside(body, () => {
    for (let i = 0; i < 15; i++)
      pen.line(
        [
          [30, y + 12 + i * 3.6],
          [60, y + 17 + i * 3.6],
          [92, y + 11 + i * 3.6],
        ],
        {
          w: 1.5,
          color: i % 3 ? C.bloodDark : "#dd6a58",
          alpha: 0.85,
          taper: 0,
        },
      );
  });
  pen.shape(
    [
      [31, y + 58, 1],
      [88, y + 60, 1],
      [91, y + 73, 1],
      [28, y + 71, 1],
    ],
    { fill: C.wood, w: 2.6 },
  );
  // Thread runs off to a needle
  pen.line(
    [
      [84, y + 44],
      [104, y + 66],
      [82, y + 92],
      [72, y + 118],
      [86, y + 132],
    ],
    { w: 2, color: "#c2352f", taper: 0.02 },
  );
  ctx.save();
  ctx.translate(86, y + 132);
  ctx.rotate(0.24);
  pen.line(
    [
      [0, -7],
      [0, 46],
    ],
    { w: 4.4, taper: 0.35, wob: 0.2 },
  );
  pen.line(
    [
      [0, -6],
      [0, 42],
    ],
    { w: 2.2, taper: 0.35, wob: 0.2, color: "#d9d7cc" },
  );
  ctx.restore();
};

const gear = (pen, y) => {
  const cy = y + 50;
  const g = pen.shape(teeth(60, cy, 38, 9, 0.24, 0.2), {
    fill: "#7a5a2a",
    w: 2.8,
    step: 4,
    wob: 0.9,
  });
  pen.hatch(g, {
    gap: 6,
    len: 16,
    alpha: 0.55,
    d: (px, py) => (px + py > 60 + cy + 8 ? 0.9 : 0.05),
  });
  pen.line(ellipse(60, cy, 29, 28, 12), { w: 1.8, closed: true });
  pen.shape(ellipse(60, cy, 12, 12, 9), { fill: "#1c1519", w: 2.4, blotch: 0 });
  for (let i = 0; i < 5; i++) {
    const a = 0.4 + (i / 5) * TAU;
    pen.dot(60 + Math.cos(a) * 21, cy + Math.sin(a) * 21, 3);
  }
  pen.line(
    [
      [31, cy - 14],
      [44, cy - 27],
      [58, cy - 31],
    ],
    { w: 1.6, color: "#e0bd6d", alpha: 0.8 },
  );
  // Cracked and sewn shut
  pen.line(
    [
      [71, cy + 6],
      [82, cy + 12],
      [80, cy + 22],
      [92, cy + 28],
    ],
    { w: 2.4 },
  );
  pen.stitches(
    [
      [73, cy + 7],
      [82, cy + 14],
      [90, cy + 26],
    ],
    { gap: 7, len: 11, color: "#c2352f", w: 1.8 },
  );
  // A smaller one caught in its teeth
  const s = pen.shape(teeth(88, cy + 58, 18, 7, 0.3), {
    fill: "#5f6b64",
    w: 2.4,
    step: 3,
    wob: 0.7,
  });
  pen.hatch(s, { gap: 5, len: 10, alpha: 0.4 });
  pen.shape(ellipse(88, cy + 58, 6, 6, 7), { fill: "#1c1519", w: 2 });
};

const gamepad = (pen, y) => {
  // Hung by its cable. The lost sticks were replaced with coat buttons.
  const p = pen.shape(
    [
      [30, y + 10],
      [60, y + 4],
      [90, y + 9],
      [106, y + 28],
      [115, y + 62],
      [104, y + 78],
      [90, y + 66],
      [76, y + 54],
      [44, y + 55],
      [31, y + 68],
      [16, y + 80],
      [5, y + 63],
      [14, y + 28],
    ],
    { fill: "#544058", w: 3 },
  );
  pen.hatch(p, {
    gap: 6,
    len: 15,
    alpha: 0.5,
    d: (px, py) => (py > y + 48 || px > 98 ? 0.9 : 0.04),
  });
  for (const [x, c, r] of [
    [36, C.mustard, 13],
    [84, C.bone, 11],
  ]) {
    pen.shape(ellipse(x, y + 30, r, r, 10), { fill: c, w: 2.4 });
    pen.line(ellipse(x, y + 30, r * 0.66, r * 0.66, 9), {
      w: 1.2,
      closed: true,
      alpha: 0.7,
    });
    for (const [a, b] of [
      [-3, -3],
      [3, 3],
      [3, -3],
      [-3, 3],
    ])
      pen.dot(x + a, y + 30 + b, 1.5);
    pen.line(
      [
        [x - 3, y + 27],
        [x + 3, y + 33],
      ],
      { w: 1.8, color: "#c2352f", taper: 0 },
    );
    pen.line(
      [
        [x + 3, y + 27],
        [x - 3, y + 33],
      ],
      { w: 1.8, color: "#c2352f", taper: 0 },
    );
  }
  // Split down the middle once, and sewn back together
  const seam = [
    [61, y + 5],
    [57, y + 20],
    [63, y + 36],
    [58, y + 54],
  ];
  pen.line(seam, { w: 2.4 });
  pen.stitches(seam, { gap: 8, len: 13, w: 1.7, color: "#c2352f" });
  pen.patch(
    [
      [90, y + 48, 1],
      [109, y + 45, 1],
      [112, y + 62, 1],
      [94, y + 65, 1],
    ],
    { fill: "#3d5a50", ink2: C.bone, print: "plaid", w: 1.8 },
  );
};

const key = (pen, y) => {
  const F = { fill: C.mustard, w: 2.6 };
  pen.shape(
    [
      [54, y + 40, 1],
      [66, y + 40, 1],
      [65, y + 124, 1],
      [60, y + 131],
      [55, y + 124, 1],
    ],
    F,
  );
  for (const [ky, l] of [
    [88, 22],
    [104, 16],
    [117, 20],
  ])
    pen.shape(
      [
        [65, y + ky, 1],
        [65 + l, y + ky - 1, 1],
        [65 + l + 1, y + ky + 8, 1],
        [65, y + ky + 8, 1],
      ],
      F,
    );
  // The bow is a crooked little window, like the one upstairs
  const b = pen.shape(
    [
      [38, y + 42, 1],
      [31, y + 20],
      [44, y + 4],
      [62, y - 3, 1],
      [80, y + 6],
      [89, y + 22],
      [81, y + 44, 1],
    ],
    F,
  );
  pen.hatch(b, { gap: 6, len: 10, alpha: 0.4, d: (px) => (px > 66 ? 0.8 : 0) });
  pen.shape(
    [
      [46, y + 34, 1],
      [42, y + 21],
      [50, y + 12],
      [62, y + 7, 1],
      [74, y + 13],
      [79, y + 23],
      [74, y + 35, 1],
    ],
    { fill: "#1c1519", w: 2.2, blotch: 0 },
  );
  pen.line(
    [
      [62, y + 8],
      [59, y + 34],
    ],
    { w: 2.6, color: C.mustard, taper: 0 },
  );
  pen.line(
    [
      [43, y + 23],
      [78, y + 22],
    ],
    { w: 2.6, color: C.mustard, taper: 0 },
  );
};

const TOOLS = [
  [scissors, 46, 150],
  [spool, 92, 178],
  [gear, 30, 130],
  [gamepad, 116, 84],
  [key, 58, 134],
];
export const TOOL_COUNT = TOOLS.length;
export const toolHeight = (i) => TOOLS[i][1] + TOOLS[i][2] + 14;

export const paintTool = (ctx, i) => {
  const pen = createPen(ctx, 700 + i * 31);
  const [draw, len] = TOOLS[i];
  cord(pen, len + (i === 0 ? 0 : 6), i === 3 ? "#0d090b" : C.boneDim);
  if (i === 3) cord(pen, len, "#5f4a58");
  draw(pen, len);
};
