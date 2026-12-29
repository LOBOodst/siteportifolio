import { TAU } from "../../scene/math";
import { ellipse, INK, sample } from "../../scene/night/ink";
import { NIGHT as C } from "../../scene/night/room";
import { suitPath } from "../../scene/shapes";

/*
  Cut-out toys that hang in the closed puppet box, three per game, hinting at
  its mechanic. Each is drawn with the ink pen around (0, 0), about 150 tall.
*/

const box = (x, y, w, h, j = 2) => [
  [x - w / 2 + j, y - h / 2, 1],
  [x + w / 2, y - h / 2 + j, 1],
  [x + w / 2 - j, y + h / 2, 1],
  [x - w / 2, y + h / 2 - j, 1],
];
const l = (...p) => p;
const suitAt = (ctx, i, x, y, r, fill, w = 1.8) => {
  ctx.beginPath();
  suitPath(ctx, i, x, y, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = w;
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.stroke();
};

/* --- Psychastenia: every step is heard, and only the dark is safe ------ */

const boot = (_ctx, pen) => {
  const p = pen.shape(
    [
      [-26, -66, 1],
      [14, -70, 1],
      [15, -20],
      [22, 4],
      [54, 18],
      [62, 40],
      [60, 52, 1],
      [-28, 54, 1],
      [-32, 20],
      [-22, -20],
    ],
    { fill: "#5b3a2c", w: 3.4 },
  );
  pen.hatch(p, {
    angle: 1.2,
    gap: 7,
    alpha: 0.5,
    d: (x) => (x < -8 ? 0.8 : 0.15),
  });
  pen.shape(
    [
      [-34, 52, 1],
      [64, 50, 1],
      [65, 64, 1],
      [10, 64, 1],
      [6, 58, 1],
      [-10, 58, 1],
      [-12, 68, 1],
      [-36, 68, 1],
    ],
    { fill: "#241719", w: 3 },
  );
  pen.shape(
    [
      [-30, -72, 1],
      [18, -76, 1],
      [18, -58, 1],
      [-29, -54, 1],
    ],
    { fill: "#8a6242", w: 2.8 },
  );
  for (let i = 0; i < 4; i++)
    pen.line(l([-2 + i * 5, -40 + i * 14], [22 + i * 6, -46 + i * 15]), {
      w: 3,
      color: C.bone,
      taper: 0.05,
    });
  pen.stitches(l([-24, 34], [10, 32], [50, 34]), { gap: 11, len: 9, w: 1.8 });
};

const ear = (ctx, pen) => {
  const p = pen.shape(
    [
      [-14, 66],
      [-24, 36],
      [-44, 4],
      [-42, -44],
      [-6, -70],
      [36, -58],
      [44, -18],
      [26, 14],
      [20, 48],
      [4, 70],
    ],
    { fill: "#cbb48c", w: 3.6, edge: 0.4 },
  );
  pen.hatch(p, {
    angle: 0.7,
    gap: 8,
    alpha: 0.35,
    d: (x, y) => (x + y > 20 ? 0.7 : 0.1),
  });
  pen.line(
    l([-26, -10], [-26, -42], [0, -56], [26, -42], [28, -14], [8, 8], [6, 34]),
    {
      w: 4,
      color: "#7d5a3c",
    },
  );
  pen.line(
    l([-26, -10], [-26, -42], [0, -56], [26, -42], [28, -14], [8, 8], [6, 34]),
    { w: 2.4 },
  );
  pen.shape(l([-12, -10], [2, -34], [14, -20], [2, -2], [-4, 24], [-14, 8]), {
    fill: "#4a2522",
    w: 2.4,
  });
  // Sewn back on
  pen.stitches(l([-46, 6], [-26, 34], [-16, 66]), {
    gap: 12,
    len: 17,
    w: 2.3,
    color: "#c2352f",
  });
  ctx.beginPath();
};

/** Threads from one knot to two points of a toy. */
const sling = (pen, knot, ...ends) => {
  for (const [w, color] of [
    [4.4, INK],
    [1.9, "#cdbf9b"],
  ])
    for (const e of ends) pen.line([knot, e], { w, color, taper: 0, wob: 0.4 });
  pen.dot(knot[0], knot[1], 3.4, INK);
};

const candle = (ctx, pen) => {
  sling(pen, [0, -96], [-40, 50], [41, 50]);
  pen.shape(l([-44, 48], [0, 40], [46, 48], [38, 62], [0, 68], [-38, 62]), {
    fill: "#8c6a2f",
    w: 3,
  });
  pen.line(l([42, 50], [60, 40], [62, 58], [44, 60]), { w: 5 });
  pen.line(l([42, 50], [60, 40], [62, 58], [44, 60]), {
    w: 2,
    color: C.mustard,
  });
  pen.shape(
    l(
      [-20, 50, 1],
      [-19, -8, 1],
      [-10, -14],
      [4, -10],
      [18, -14],
      [20, 0],
      [27, 24],
      [20, 34],
      [20, 50, 1],
    ),
    { fill: C.bone, w: 3 },
  );
  pen.line(l([-10, -6], [-12, 20], [-8, 34]), { w: 2.4, color: "#a59877" });
  pen.line(l([0, -12], [2, -24]), { w: 2.8, taper: 0 });
  const g = ctx.createRadialGradient(2, -42, 2, 2, -42, 54);
  g.addColorStop(0, "rgba(255,205,110,.6)");
  g.addColorStop(1, "rgba(255,170,70,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-56, -100, 116, 116);
  pen.shape(l([2, -72, 1], [15, -44], [8, -22], [-4, -22], [-11, -40]), {
    fill: "#f2b73f",
    w: 2.6,
    edge: 0.1,
  });
  pen.shape(l([2, -54, 1], [8, -38], [2, -27], [-4, -36]), {
    fill: "#fff3c4",
    w: 0,
    edge: 0,
  });
};

/* --- LAN shooter: two ends of a wire and one server that decides -------- */

const can = (ctx, pen, flip = 1) => {
  ctx.save();
  ctx.scale(flip, 1);
  ctx.rotate(0.12);
  pen.shape(l([-38, -44, 1], [36, -48, 1], [32, 54, 1], [-34, 56, 1]), {
    fill: "#8d9490",
    w: 3.4,
  });
  const label = pen.shape(
    l([-37, -22, 1], [36, -26, 1], [34, 32, 1], [-35, 36, 1]),
    { fill: C.blood, w: 2.4 },
  );
  pen.inside(label, () => {
    for (const y of [-14, 26])
      pen.line(l([-40, y + 1], [40, y - 3]), { w: 3, color: C.bone, taper: 0 });
  });
  suitAt(ctx, 2, 0, 6, 15, C.bone);
  pen.shape(ellipse(-1, -46, 38, 11, 10, -0.05), { fill: "#c3c8bd", w: 3 });
  pen.shape(ellipse(-1, -45, 28, 7, 10, -0.05), { fill: "#1a1315", w: 2 });
  for (const y of [42, 49])
    pen.line(l([-34, y + 2], [32, y - 1]), { w: 1.7, taper: 0.05 });
  ctx.restore();
};

const target = (_ctx, pen) => {
  const rings = [
    [60, C.bone],
    [46, C.blood],
    [31, C.bone],
    [16, C.blood],
  ];
  for (const [r, c] of rings)
    pen.shape(ellipse(0, 0, r, r * 0.97, 11, 0.2), { fill: c, w: 2.8 });
  for (const [x, y] of [
    [-22, -26],
    [30, 12],
    [4, 3],
    [-10, 34],
  ]) {
    pen.shape(ellipse(x, y, 5.4, 5, 7), { fill: "#100b0c", w: 2, again: 0 });
    for (const a of [0.4, 2.3, 4.6])
      pen.line(
        l(
          [x + Math.cos(a) * 6, y + Math.sin(a) * 6],
          [x + Math.cos(a) * 14, y + Math.sin(a) * 13],
        ),
        { w: 1.7, taper: 0.6 },
      );
  }
  pen.stitches(l([34, -46], [46, -20]), { gap: 9, len: 14, color: "#cdbf9b" });
};

/* --- Gravebloom: plants against graves, in a circle --------------------- */

const grave = (_ctx, pen) => {
  const p = pen.shape(
    l(
      [-42, 62, 1],
      [-46, -14],
      [-34, -54],
      [2, -70],
      [36, -52],
      [44, -10],
      [40, 64, 1],
    ),
    { fill: "#7f7c92", w: 3.6, edge: 0.4 },
  );
  pen.hatch(p, {
    angle: 1.1,
    gap: 7,
    alpha: 0.5,
    d: (x) => (x > 14 ? 0.8 : 0.12),
  });
  pen.line(l([0, -44], [1, 6]), { w: 8, taper: 0 });
  pen.line(l([-17, -24], [19, -27]), { w: 8, taper: 0 });
  pen.line(l([0, -43], [1, 5]), { w: 3.6, taper: 0, color: "#b9b5c6" });
  pen.line(l([-16, -24], [18, -27]), { w: 3.6, taper: 0, color: "#b9b5c6" });
  pen.line(l([42, 8], [22, 18, 1], [28, 30, 1], [6, 44]), {
    w: 2.6,
    taper: 0.5,
  });
  pen.shape(
    l(
      [-60, 68, 1],
      [-44, 52],
      [-20, 58],
      [4, 50],
      [30, 58],
      [50, 50],
      [62, 68, 1],
    ),
    { fill: "#3f5a3a", w: 3 },
  );
};

const flower = (ctx, pen) => {
  pen.line(l([4, -8], [-6, 20], [2, 44]), { w: 8 });
  pen.line(l([4, -8], [-6, 20], [2, 44]), { w: 4, color: "#6f9f62" });
  pen.shape(l([-3, 22, 1], [-26, 4], [-46, 12], [-30, 28]), {
    fill: "#4f7a48",
    w: 2.6,
  });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.2;
    ctx.save();
    ctx.translate(4 + Math.cos(a) * 24, -36 + Math.sin(a) * 23);
    ctx.rotate(a);
    pen.shape(ellipse(0, 0, 17, 11, 8), { fill: "#a88fd8", w: 2.6 });
    ctx.restore();
  }
  pen.shape(ellipse(4, -36, 14, 13, 9), { fill: C.mustard, w: 2.8 });
  pen.shape(l([-32, 36, 1], [36, 34, 1], [26, 72, 1], [-22, 73, 1]), {
    fill: "#9a4a33",
    w: 3.2,
  });
  pen.shape(l([-36, 28, 1], [40, 26, 1], [40, 42, 1], [-36, 44, 1]), {
    fill: "#b35f42",
    w: 2.8,
  });
  pen.stitches(l([10, 46], [6, 70]), { gap: 8, len: 13, color: C.bone });
};

const wateringCan = (_ctx, pen) => {
  pen.line(l([-26, -18], [-20, -62], [26, -60], [30, -16]), { w: 10 });
  pen.line(l([-26, -18], [-20, -62], [26, -60], [30, -16]), {
    w: 5,
    color: "#5f8f8a",
  });
  pen.shape(l([30, 24, 1], [62, -26, 1], [72, -20, 1], [38, 44, 1]), {
    fill: "#47706c",
    w: 3,
  });
  pen.shape(l([54, -30, 1], [80, -14, 1], [76, -6, 1], [50, -22, 1]), {
    fill: C.mustard,
    w: 2.6,
  });
  const p = pen.shape(
    l([-38, -20, 1], [34, -22, 1], [42, 58, 1], [-44, 60, 1]),
    {
      fill: "#5f8f8a",
      w: 3.4,
    },
  );
  pen.hatch(p, {
    angle: 1.2,
    gap: 7,
    alpha: 0.45,
    d: (x) => (x < -14 ? 0.8 : 0.1),
  });
  pen.patch(l([-18, 6, 1], [12, 2, 1], [16, 32, 1], [-14, 36, 1]), {
    fill: C.blood,
    ink2: C.bone,
    print: "dots",
  });
  pen.stitches(l([-18, 6, 1], [12, 2, 1], [16, 32, 1], [-14, 36, 1]), {
    gap: 9,
    len: 8,
    w: 1.5,
    closed: true,
  });
};

/* --- Tactical RPG: dice, pieces, points to spend ------------------------ */

const die = (ctx, pen) => {
  pen.shape(l([-46, -28, 1], [4, -56, 1], [52, -26, 1], [0, 4, 1]), {
    fill: "#f3e9cd",
    w: 3.2,
  });
  pen.shape(l([-46, -28, 1], [0, 4, 1], [0, 62, 1], [-44, 30, 1]), {
    fill: C.bone,
    w: 3.2,
  });
  pen.shape(l([52, -26, 1], [0, 4, 1], [0, 62, 1], [50, 32, 1]), {
    fill: "#b7a67c",
    w: 3.2,
  });
  const pip = (x, y, rx, ry, rot) => {
    ctx.fillStyle = C.blood;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  };
  pip(2, -26, 9, 5.4, 0);
  pip(-33, -4, 4.6, 6.6, -0.4);
  pip(-12, 38, 4.6, 6.6, -0.4);
  pip(-22, 17, 4.6, 6.6, -0.4);
  pip(14, 16, 4.4, 6.6, 0.4);
  pip(38, 4, 4.4, 6.6, 0.4);
  pip(14, 44, 4.4, 6.6, 0.4);
  pip(38, 30, 4.4, 6.6, 0.4);
};

const pawn = (_ctx, pen) => {
  const p = pen.shape(
    l(
      [-12, -32],
      [12, -32],
      [10, 0],
      [18, 28],
      [30, 46],
      [-30, 46],
      [-18, 28],
      [-9, 0],
    ),
    { fill: "#3d5a50", w: 3.4 },
  );
  pen.hatch(p, {
    angle: 1.2,
    gap: 6,
    alpha: 0.6,
    d: (x) => (x > 2 ? 0.8 : 0.1),
  });
  pen.shape(l([-38, 46, 1], [37, 44, 1], [42, 66, 1], [-42, 67, 1]), {
    fill: "#4e7163",
    w: 3.2,
  });
  pen.shape(ellipse(0, -28, 24, 8, 9), { fill: "#4e7163", w: 3 });
  pen.shape(ellipse(0, -52, 21, 20, 10), { fill: "#4e7163", w: 3.4 });
  pen.line(l([-10, -58], [-7, -65], [1, -67]), {
    w: 3,
    color: "#a9c4b4",
    wob: 0.4,
  });
  pen.line(l([-28, 55], [28, 54]), { w: 2, color: C.mustard });
};

const shield = (ctx, pen) => {
  const p = pen.shape(
    l(
      [-48, -54, 1],
      [0, -64],
      [48, -56, 1],
      [46, 4],
      [26, 42],
      [0, 68, 1],
      [-28, 42],
      [-47, 4],
    ),
    { fill: "#8d2a2b", w: 3.8 },
  );
  pen.inside(p, () => {
    ctx.fillStyle = "#d3c39a";
    ctx.fillRect(0, -80, 80, 82);
    ctx.fillRect(-80, 2, 80, 90);
    pen.line(l([0, -70], [1, 80]), { w: 3.4, taper: 0 });
    pen.line(l([-60, 2], [60, 1]), { w: 3.4, taper: 0 });
  });
  pen.line(
    sample(
      l(
        [-41, -48, 1],
        [0, -56],
        [41, -50, 1],
        [39, 3],
        [21, 37],
        [0, 58, 1],
        [-23, 37],
        [-40, 3],
      ),
      true,
    ),
    { w: 2, closed: true, raw: true, color: C.mustard },
  );
  suitAt(ctx, 1, 22, -26, 13, "#241719", 1);
  suitAt(ctx, 0, -22, 26, 12, "#8d2a2b");
  pen.line(l([30, 60], [14, 40, 1], [22, 26, 1], [12, 14]), {
    w: 2.6,
    taper: 0.4,
  });
};

/* --- Garage War: parts that snap onto a small car ----------------------- */

const wheel = (_ctx, pen) => {
  pen.shape(ellipse(0, 0, 60, 58, 12), { fill: "#2a2426", w: 3.8 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    pen.line(
      l(
        [Math.cos(a) * 50, Math.sin(a) * 48],
        [Math.cos(a + 0.12) * 60, Math.sin(a + 0.12) * 58],
      ),
      { w: 3.4, taper: 0, color: "#54484c" },
    );
  }
  pen.shape(ellipse(0, 0, 38, 37, 12), { fill: "#9aa09a", w: 3 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    pen.line(
      l(
        [Math.cos(a) * 8, Math.sin(a) * 8],
        [Math.cos(a) * 35, Math.sin(a) * 34],
      ),
      { w: 9, taper: 0 },
    );
    pen.line(
      l(
        [Math.cos(a) * 8, Math.sin(a) * 8],
        [Math.cos(a) * 33, Math.sin(a) * 32],
      ),
      { w: 4.6, taper: 0, color: "#c9cdc2" },
    );
  }
  pen.shape(ellipse(0, 0, 11, 11, 8), { fill: C.bloodLight, w: 2.8 });
};

const wrench = (ctx, pen) => {
  ctx.save();
  ctx.rotate(0.35);
  const p = pen.shape(
    l(
      [-9, -30],
      [-26, -42],
      [-24, -68, 1],
      [-10, -56, 1],
      [6, -58, 1],
      [18, -72, 1],
      [26, -46],
      [10, -30],
      [9, 36],
      [20, 50],
      [14, 70],
      [-10, 72],
      [-20, 54],
      [-9, 38],
    ),
    { fill: "#a7ada6", w: 3.4 },
  );
  pen.hatch(p, {
    angle: 1.3,
    gap: 6,
    alpha: 0.5,
    d: (x) => (x > 1 ? 0.7 : 0.05),
  });
  pen.shape(ellipse(1, 56, 8, 8, 6), { fill: "#1a1315", w: 2.4 });
  pen.line(l([-3, -22], [-4, 30]), { w: 2, color: "#e8ece2", taper: 0.2 });
  ctx.restore();
};

const toyCar = (_ctx, pen) => {
  pen.shape(l([-26, 2, 1], [-16, -30, 1], [20, -32, 1], [34, 0, 1]), {
    fill: "#7fa3a8",
    w: 3,
  });
  pen.line(l([3, -30], [5, 2]), { w: 4, taper: 0 });
  const p = pen.shape(
    l([-62, 6, 1], [-28, -2], [34, -4], [60, 8, 1], [64, 32, 1], [-64, 34, 1]),
    { fill: C.blood, w: 3.6 },
  );
  pen.hatch(p, {
    angle: 0.05,
    gap: 6,
    alpha: 0.4,
    d: (_x, y) => (y > 18 ? 0.8 : 0.1),
  });
  // Bolted on: a spring with a hammer head
  pen.line(l([-6, -32], [4, -40, 1], [-8, -46, 1], [6, -54, 1], [-4, -60, 1]), {
    w: 3.2,
    taper: 0,
  });
  pen.shape(l([-22, -62, 1], [18, -64, 1], [16, -76, 1], [-20, -74, 1]), {
    fill: C.mustard,
    w: 2.8,
  });
  for (const x of [-36, 36]) {
    pen.shape(ellipse(x, 36, 17, 17, 9), { fill: "#2a2426", w: 3.2 });
    pen.shape(ellipse(x, 36, 7, 7, 7), { fill: C.bone, w: 2.2 });
  }
  pen.shape(ellipse(58, 14, 6, 5, 7), { fill: C.moon, w: 2 });
};

/* --- Space Shooter: a paper sky ----------------------------------------- */

const rocket = (_ctx, pen) => {
  pen.shape(l([-12, 44, 1], [0, 78, 1], [6, 56, 1], [12, 74, 1], [14, 42, 1]), {
    fill: C.mustard,
    w: 2.6,
  });
  for (const d of [-1, 1])
    pen.shape(
      l([d * 18, 6, 1], [d * 44, 40], [d * 42, 58, 1], [d * 14, 42, 1]),
      {
        fill: C.blood,
        w: 3,
      },
    );
  const p = pen.shape(
    l(
      [0, -74, 1],
      [22, -40],
      [26, 4],
      [16, 48, 1],
      [-16, 48, 1],
      [-26, 4],
      [-21, -40],
    ),
    { fill: C.bone, w: 3.6 },
  );
  pen.hatch(p, {
    angle: 1.4,
    gap: 6,
    alpha: 0.5,
    d: (x) => (x > 8 ? 0.8 : 0.05),
  });
  pen.shape(l([0, -74, 1], [20, -44], [0, -40], [-20, -44]), {
    fill: C.blood,
    w: 3,
  });
  pen.shape(ellipse(0, -12, 11, 11, 9), { fill: "#4c7a86", w: 3 });
  pen.stitches(l([-20, 24], [0, 28], [21, 24]), {
    gap: 9,
    len: 10,
    color: "#b02c2a",
  });
};

const ringed = (_ctx, pen) => {
  pen.line(l([-64, 20], [-40, -4], [0, -18], [44, -26], [66, -22]), { w: 7 });
  pen.shape(ellipse(0, 0, 40, 39, 11), {
    fill: "#7a4fa0",
    w: 3.6,
    blotch: 0.22,
  });
  for (const [x, y, r] of [
    [-14, -14, 7],
    [12, 18, 9],
    [18, -16, 4],
  ])
    pen.shape(ellipse(x, y, r, r * 0.8, 7), {
      fill: "#5a3680",
      w: 1.8,
      again: 0,
    });
  pen.line(l([-66, 20], [-50, 26], [0, 16], [48, -4], [68, -20]), { w: 11 });
  pen.line(l([-64, 20], [-48, 25], [0, 15], [48, -5], [66, -20]), {
    w: 6,
    color: C.mustard,
  });
};

const star = (_ctx, pen) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2 + 0.08;
    const r = i % 2 ? 25 : 58 + (i % 3) * 5;
    pts.push([Math.cos(a) * r, Math.sin(a) * r, 1]);
  }
  const p = pen.shape(pts, { fill: C.moon, w: 3.6 });
  pen.hatch(p, {
    angle: 0.9,
    gap: 7,
    alpha: 0.35,
    d: (x, y) => (x + y > 16 ? 0.7 : 0),
  });
  pen.stitches(l([-10, 18], [16, 8]), { gap: 8, len: 12, color: "#c2352f" });
};

/* --- Unreal playground: ballistics, borrowed bodies, slowed time -------- */

const bullet = (ctx, pen) => {
  ctx.save();
  ctx.rotate(0.25);
  const p = pen.shape(
    l(
      [-22, 62, 1],
      [-21, -16, 1],
      [-16, -46],
      [0, -76, 1],
      [17, -46],
      [22, -16, 1],
      [21, 62, 1],
    ),
    { fill: "#b98a3a", w: 3.6 },
  );
  pen.inside(p, () => {
    ctx.fillStyle = "#a5623f";
    ctx.fillRect(-40, -90, 80, 74);
    pen.line(l([-30, -16], [30, -17]), { w: 3, taper: 0 });
    pen.line(l([-30, 50], [30, 49]), { w: 2.6, taper: 0 });
  });
  pen.line(l([0, -76], [-16, -46], [-21, -16], [-22, 62]), { w: 3, wob: 0.5 });
  pen.hatch(p, {
    angle: 1.45,
    gap: 6,
    alpha: 0.5,
    d: (x) => (x > 6 ? 0.8 : 0.03),
  });
  pen.line(l([-12, -8], [-12, 40]), { w: 3, color: "#f3dfa2", taper: 0.2 });
  ctx.restore();
};

const hourglass = (_ctx, pen) => {
  pen.shape(
    l(
      [-30, -52, 1],
      [30, -53, 1],
      [26, -22],
      [6, 0],
      [27, 24],
      [31, 52, 1],
      [-31, 53, 1],
      [-27, 24],
      [-5, 0],
      [-26, -22],
    ),
    { fill: "#b9cbc0", w: 3 },
  );
  pen.shape(l([-22, -26], [20, -24], [4, -3], [-3, -3]), {
    fill: C.mustard,
    w: 1.8,
    again: 0,
  });
  pen.shape(l([-26, 48, 1], [-10, 30], [2, 22], [14, 32], [26, 48, 1]), {
    fill: C.mustard,
    w: 1.8,
    again: 0,
  });
  pen.line(l([0, -2], [1, 24]), { w: 2.4, color: "#8a5f1f", taper: 0 });
  for (const y of [-62, 62])
    pen.shape(
      l([-42, y - 8, 1], [42, y - 9, 1], [41, y + 8, 1], [-41, y + 9, 1]),
      {
        fill: C.woodLight,
        w: 3,
      },
    );
  for (const x of [-38, 38])
    pen.line(l([x, -54], [x * 0.96, 0], [x, 54]), { w: 4.4, taper: 0 });
};

const wireCube = (_ctx, pen) => {
  sling(pen, [6, -96], [-16, -50], [48, -58]);
  const f = l([-40, -26], [24, -34], [30, 36], [-36, 42]);
  const b = f.map(([x, y]) => [x + 24, y - 24]);
  const edge = (a, c, color) => {
    pen.line([a, c], { w: 8, taper: 0 });
    pen.line([a, c], { w: 4, taper: 0, color });
  };
  for (let i = 0; i < 4; i++) edge(b[i], b[(i + 1) % 4], "#6b8f94");
  for (let i = 0; i < 4; i++) edge(f[i], b[i], "#6b8f94");
  for (let i = 0; i < 4; i++) edge(f[i], f[(i + 1) % 4], "#a9cbc6");
  for (const [x, y] of [...f, ...b])
    pen.shape(ellipse(x, y, 6, 6, 7), { fill: C.mustard, w: 2.4, again: 0 });
};

/* --- Elevator Talks: buttons, floors and small talk --------------------- */

const dial = (_ctx, pen) => {
  const p = pen.shape(
    l(
      [-62, 40, 1],
      [-60, -4],
      [-32, -44],
      [2, -54],
      [36, -42],
      [62, -2],
      [62, 40, 1],
    ),
    { fill: "#8c6a2f", w: 3.6 },
  );
  pen.shape(
    l(
      [-50, 32, 1],
      [-48, -2],
      [-26, -34],
      [2, -42],
      [30, -32],
      [50, 0],
      [50, 32, 1],
    ),
    { fill: C.bone, w: 2.6 },
  );
  pen.hatch(p, { angle: 0.8, gap: 9, alpha: 0.2 });
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    pen.line(
      l(
        [Math.cos(a) * 33, 26 + Math.sin(a) * 48],
        [Math.cos(a) * 41, 26 + Math.sin(a) * 58],
      ),
      { w: 3, taper: 0 },
    );
  }
  pen.line(l([0, 26], [22, -18]), { w: 7, taper: 0.1 });
  pen.line(l([0, 26], [20, -14]), { w: 3, taper: 0.1, color: C.bloodLight });
  pen.shape(ellipse(0, 26, 8, 8, 8), { fill: C.blood, w: 2.6 });
};

const buttons = (_ctx, pen) => {
  pen.shape(box(0, 0, 72, 134, 5), { fill: "#77716a", w: 3.6 });
  pen.shape(box(0, 0, 56, 116, 4), { fill: "#55504c", w: 2.2 });
  for (const [y, up] of [
    [-30, -1],
    [28, 1],
  ]) {
    pen.shape(ellipse(0, y, 22, 21, 10), {
      fill: up < 0 ? C.moon : "#332c2b",
      w: 3.2,
    });
    pen.shape(
      l([0, y + up * 12, 1], [11, y - up * 7, 1], [-11, y - up * 6, 1]),
      {
        fill: up < 0 ? C.blood : "#8f8578",
        w: 2.2,
      },
    );
  }
  for (const [x, y] of [
    [-28, -58],
    [27, -59],
    [28, 58],
    [-27, 59],
  ])
    pen.dot(x, y, 3.2);
};

const speech = (_ctx, pen) => {
  const p = pen.shape(
    l(
      [-58, -40],
      [-10, -56],
      [48, -48],
      [64, -12],
      [44, 24],
      [2, 30],
      [-20, 62, 1],
      [-22, 27, 1],
      [-54, 18],
      [-66, -10],
    ),
    { fill: "#f0e6cc", w: 3.8 },
  );
  pen.hatch(p, {
    angle: 0.7,
    gap: 9,
    alpha: 0.25,
    d: (x, y) => (x + y > 30 ? 0.8 : 0),
  });
  for (const [y, w] of [
    [-28, 34],
    [-11, 42],
    [7, 24],
  ])
    pen.line(l([-w, y], [-w * 0.3, y - 5], [w * 0.2, y + 3], [w, y - 2]), {
      w: 3.4,
      wob: 2.6,
      color: "#3a2a2c",
    });
  pen.stitches(l([44, -44], [58, -24]), { gap: 9, len: 14, color: "#c2352f" });
};

/**
 * What hangs in each box: the colours of its painted cloth and three toys, as
 * [draw, x 0..1, how far down 0..1, size, where the string is tied].
 */
export const BOXES = {
  psychastenia: {
    sky: ["#1d2a33", "#101518"],
    hills: ["#182126", "#0f1417"],
    toys: [
      [boot, 0.17, 0.4, 1, [-6, -70]],
      [ear, 0.5, 0.31, 1.08, [0, -62]],
      [candle, 0.83, 0.44, 0.96, [0, -94]],
    ],
  },
  "fps-lan": {
    sky: ["#3a4a5c", "#1c2430"],
    hills: ["#2b3542", "#1a2029"],
    wire: true,
    toys: [
      [(c, p) => can(c, p, 1), 0.16, 0.4, 0.95, [0, -50]],
      [target, 0.5, 0.31, 1.02, [0, -50]],
      [(c, p) => can(c, p, -1), 0.84, 0.43, 0.95, [0, -50]],
    ],
  },
  gravebloom: {
    sky: ["#4a4668", "#26233a"],
    hills: ["#363250", "#211e33"],
    toys: [
      [grave, 0.17, 0.42, 1, [0, -62]],
      [flower, 0.5, 0.32, 1.04, [4, -60]],
      [wateringCan, 0.82, 0.41, 0.94, [3, -61]],
    ],
  },
  "tactical-rpg": {
    sky: ["#2f4a63", "#182635"],
    hills: ["#243a4e", "#152231"],
    toys: [
      [die, 0.17, 0.42, 1, [4, -50]],
      [shield, 0.5, 0.31, 1.02, [0, -56]],
      [pawn, 0.83, 0.43, 1, [0, -62]],
    ],
  },
  "garage-war": {
    sky: ["#4a3a34", "#241b1a"],
    hills: ["#382a27", "#1f1716"],
    toys: [
      [wrench, 0.17, 0.41, 1, [17, -48]],
      [toyCar, 0.5, 0.32, 1.08, [-2, -72]],
      [wheel, 0.83, 0.43, 0.96, [0, -50]],
    ],
  },
  "space-shooter-pro": {
    sky: ["#2b2142", "#140f22"],
    hills: ["#4a3b36", "#2b2121"],
    toys: [
      [ringed, 0.17, 0.38, 1, [0, -30]],
      [rocket, 0.5, 0.31, 1.02, [0, -66]],
      [star, 0.83, 0.42, 0.92, [4, -44]],
    ],
  },
  "unreal-playground": {
    sky: ["#4a4d50", "#25272a"],
    hills: ["#383a3d", "#222426"],
    toys: [
      [bullet, 0.17, 0.41, 0.98, [17, -66]],
      [wireCube, 0.5, 0.32, 1.02, [6, -94]],
      [hourglass, 0.83, 0.43, 0.98, [0, -64]],
    ],
  },
  "elevator-talks": {
    sky: ["#3f3a2c", "#1f1c15"],
    hills: ["#302c22", "#1b1812"],
    toys: [
      [buttons, 0.17, 0.42, 1, [0, -62]],
      [dial, 0.5, 0.31, 1.06, [0, -48]],
      [speech, 0.83, 0.4, 0.98, [0, -48]],
    ],
  },
};
