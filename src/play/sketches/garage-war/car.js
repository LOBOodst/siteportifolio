import {
  createPen,
  ellipse,
  INK,
  sample,
  trace,
} from "../../../scene/night/ink";
import { NIGHT } from "../../../scene/night/room";
import { makeSprite } from "../../../scene/sprite";

/*
  The half-built vehicle, facing right, centred on its chassis.

  SOCKETS are data: where the magnet sits, which type it takes and which exact
  part the recipe asks for. `at` is in car units; the wanted angle is always 0
  in the car's own frame, so it leans with the car while it hangs.
  `behind` parts are drawn before the front panels.
*/

const C = NIGHT;
const RED = "#8f2d2c";
const IRON = "#2a2328";

export const SOCKETS = [
  { id: "key", type: "key", at: [-254, 2], want: "key" },
  { id: "rear", type: "wheel", at: [-128, 64], want: "bigWheel" },
  { id: "pipe", type: "pipe", at: [-88, -60], want: "pipe" },
  { id: "door", type: "door", at: [-6, -27], want: "redDoor" },
  {
    id: "engine",
    type: "engine",
    at: [124, -28],
    want: "engine",
    behind: true,
  },
  { id: "front", type: "wheel", at: [132, 66], want: "smallWheel" },
  { id: "lamp", type: "lamp", at: [234, -10], want: "lamp" },
];

// Where the chains hold it, and the hinge of the bonnet.
export const HOOKS = [
  [-176, -34],
  [184, -34],
];
export const HINGE = [62, -46];
export const LID = { open: -1.15, rest: -0.56, shut: 0.02 };

const CAB = [
  [-62, 40, 1],
  [-74, -48],
  [-64, -116, 1],
  [-22, -134],
  [36, -127, 1],
  [64, -46, 1],
  [60, 40, 1],
];
const HOLE = [
  [-49, -31, 1],
  [-40, -81, 1],
  [-12, -86],
  [18, -84, 1],
  [38, -34, 1],
  [40, 0],
  [33, 27, 1],
  [-45, 25, 1],
  [-52, -6],
];
const NOSE = [
  [54, -10, 1],
  [96, -1],
  [160, -4],
  [200, -20, 1],
  [208, 6],
  [202, 42, 1],
  [54, 42, 1],
];

const paintBack = (ctx) => {
  const pen = createPen(ctx, 71);
  // Inside of the cab
  pen.shape(CAB, { fill: "#1b1317", w: 2 });
  pen.shape(
    [
      [-44, -62, 1],
      [-26, -66],
      [-20, -14],
      [22, -16, 1],
      [26, 6, 1],
      [-42, 10, 1],
    ],
    { fill: C.wood, w: 2.6 },
  );
  pen.stitches(
    [
      [-34, -58],
      [-29, -14],
    ],
    { gap: 9, len: 8, w: 1.6, color: C.bone },
  );
  pen.line(
    [
      [44, -6],
      [26, -34],
    ],
    { w: 4, taper: 0.05 },
  );
  pen.line(ellipse(25, -36, 5, 17, 10, -0.5), {
    w: 3.4,
    closed: true,
    color: C.mustard,
    wob: 0.4,
  });
  // Engine bay
  pen.shape(
    [
      [56, -48, 1],
      [198, -36, 1],
      [204, 10, 1],
      [56, 20, 1],
    ],
    { fill: "#140e11", w: 2.4 },
  );
  pen.line(
    [
      [72, -36],
      [92, -16],
      [84, 0],
    ],
    { w: 3, color: C.woodLight },
  );
  pen.line(
    [
      [186, -28],
      [172, -14],
      [180, 2],
    ],
    { w: 3, color: C.bloodLight },
  );
};

const arch = (pen, x, y, r) =>
  pen.shape(
    [
      [x - r, y, 1],
      [x - r * 0.86, y - r * 0.56],
      [x - r * 0.2, y - r * 1.02],
      [x + r * 0.62, y - r * 0.8],
      [x + r, y, 1],
    ],
    { fill: "#120d0f", w: 3 },
  );

const paintFront = (ctx) => {
  const pen = createPen(ctx, 77);
  // Bed: whatever planks were left over
  const tones = ["#5d3d46", "#6c4658", "#50323f", "#64463f"];
  for (let i = 0; i < 4; i++) {
    const y0 = -34 + i * 19;
    pen.shape(
      [
        [-217 + i * 2, y0, 1],
        [-140, y0 + 4 - i],
        [-64, y0 + 1, 1],
        [-63, y0 + 19, 1],
        [-140, y0 + 22 - i],
        [-214 + i * 2, y0 + 19, 1],
      ],
      { fill: tones[i], w: 2.6 },
    );
    pen.dot(-206 + i * 2, y0 + 10, 2.2);
    pen.dot(-76, y0 + 11, 2.2);
  }
  for (const x of [-190, -98])
    pen.shape(
      [
        [x, -40, 1],
        [x + 11, -41, 1],
        [x + 10, 42, 1],
        [x - 1, 42, 1],
      ],
      { fill: C.woodDark, w: 2.4 },
    );
  pen.patch(
    [
      [-172, -20, 1],
      [-140, -24, 1],
      [-136, 6, 1],
      [-168, 10, 1],
    ],
    { fill: "#8a6b2c", print: "plaid", ink2: C.bone, angle: 0.2 },
  );
  pen.stitches(
    [
      [-172, -20],
      [-140, -24],
      [-136, 6],
      [-168, 10],
    ],
    { gap: 9, len: 9, w: 1.6, closed: true },
  );
  // Tail plate where the key goes in
  pen.shape(ellipse(-213, 2, 8, 13, 9), { fill: "#8a6424", w: 2.6 });
  pen.dot(-215, 2, 3.4);

  // Cab with its doorway cut out
  const cab = pen.shape(CAB, { fill: RED, w: 3.6 });
  pen.hatch(cab, {
    angle: 1.35,
    gap: 7,
    len: 22,
    alpha: 0.42,
    d: (x, y) => (x < -48 || y > 26 ? 0.85 : 0.04),
  });
  pen.line(
    [
      [-58, -108],
      [-18, -124],
      [30, -118],
    ],
    { w: 3, color: "#d07563", alpha: 0.7, taper: 0.3 },
  );
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  trace(ctx, sample(HOLE, true, 6));
  ctx.fill();
  ctx.restore();
  pen.line(HOLE, { w: 3.2, closed: true });
  // Roof rack: two rails and a rolled blanket nobody asked for
  pen.shape(
    [
      [-58, -138, 1],
      [30, -141, 1],
      [31, -134, 1],
      [-58, -130, 1],
    ],
    { fill: C.woodDark, w: 2.4 },
  );
  pen.shape(
    [
      [-44, -152],
      [-10, -157],
      [16, -153],
      [18, -141, 1],
      [-46, -138, 1],
    ],
    { fill: "#2f5a52", w: 2.8 },
  );
  for (const x of [-30, 2])
    pen.line(
      [
        [x, -156],
        [x + 3, -148],
        [x, -139],
      ],
      { w: 3, color: C.bloodLight, taper: 0 },
    );

  // Nose
  const nose = pen.shape(NOSE, { fill: RED, w: 3.6 });
  pen.hatch(nose, {
    angle: 0.2,
    gap: 6,
    len: 26,
    alpha: 0.42,
    d: (x, y) => (y > 22 || x > 192 ? 0.8 : 0.03),
  });
  pen.line(
    [
      [62, 4],
      [110, 11],
      [168, 8],
      [198, -4],
    ],
    { w: 2.6, color: C.bone, alpha: 0.75, taper: 0.1 },
  );
  pen.stitches(
    [
      [70, 12],
      [76, 38],
    ],
    { gap: 8, len: 13, w: 1.9, color: C.bone },
  );
  // Grille, edge on
  pen.shape(
    [
      [198, -24, 1],
      [209, -26, 1],
      [215, 34, 1],
      [201, 36, 1],
    ],
    { fill: "#8f8879", w: 2.8 },
  );
  for (let y = -16; y < 32; y += 7)
    pen.line(
      [
        [199, y],
        [214, y - 1],
      ],
      { w: 1.8, taper: 0 },
    );

  arch(pen, -128, 58, 54);
  arch(pen, 132, 58, 46);
  // Chassis rail and running board
  pen.shape(
    [
      [-206, 40, 1],
      [-184, 38, 1],
      [-182, 52, 1],
      [-206, 53, 1],
    ],
    { fill: IRON, w: 2.6 },
  );
  pen.shape(
    [
      [-72, 38, 1],
      [82, 37, 1],
      [80, 53, 1],
      [-70, 54, 1],
    ],
    { fill: IRON, w: 2.8 },
  );
  pen.shape(
    [
      [180, 38, 1],
      [220, 34, 1],
      [221, 47, 1],
      [181, 52, 1],
    ],
    { fill: "#8f8879", w: 2.8 },
  );
  // Bare axles
  for (const [x, y] of [
    [-128, 64],
    [132, 66],
  ]) {
    pen.shape(ellipse(x, y, 11, 11, 9), { fill: "#57504f", w: 2.6 });
    pen.dot(x, y, 3.6);
  }
  // Rings the chains hook on to
  for (const [x, y] of HOOKS)
    pen.line(ellipse(x, y - 2, 6, 8, 9), {
      w: 3.4,
      closed: true,
      color: "#9b9184",
      wob: 0.3,
    });
  for (const [x, y] of HOOKS)
    pen.line(ellipse(x, y - 2, 8, 10, 9), { w: 1.6, closed: true, wob: 0.3 });
};

const paintLid = (ctx) => {
  const pen = createPen(ctx, 83);
  const lid = pen.shape(
    [
      [-4, 2, 1],
      [4, -10],
      [70, -14],
      [126, -4],
      [142, 14, 1],
      [128, 12],
      [68, 2],
    ],
    { fill: "#a43a35", w: 3.2 },
  );
  pen.hatch(lid, { angle: 0.1, gap: 5, len: 24, alpha: 0.35, d: () => 0.4 });
  pen.dot(0, 0, 5, C.mustard);
  pen.dot(0, 0, 2);
};

export const makeCarSprites = (k, res) => {
  const layer = (paint, w, h, ox, oy) =>
    makeSprite(w * k, h * k, ox * k, oy * k, res, (ctx) => {
      ctx.scale(k, k);
      paint(ctx);
    });
  return {
    back: layer(paintBack, 460, 260, 230, 170),
    front: layer(paintFront, 460, 260, 230, 170),
    lid: layer(paintLid, 170, 50, 12, 25),
  };
};

/** Puts the car together in one still picture; used by the recipe card. */
export const drawStillCar = (ctx, car, parts, k, has) => {
  const fit = (s) => {
    if (!has(s)) return;
    ctx.save();
    ctx.translate(s.at[0] * k, s.at[1] * k);
    parts[s.want].body.draw(ctx);
    ctx.restore();
  };
  car.back.draw(ctx);
  for (const s of SOCKETS) if (s.behind) fit(s);
  car.front.draw(ctx);
  ctx.save();
  ctx.translate(HINGE[0] * k, HINGE[1] * k);
  ctx.rotate(LID.rest);
  car.lid.draw(ctx);
  ctx.restore();
  for (const s of SOCKETS) if (!s.behind) fit(s);
};

/** One chain link, seen flat or edge on. */
export const paintLink = (ctx, flat) => {
  const pen = createPen(ctx, flat ? 5 : 6);
  const l = ellipse(0, 0, flat ? 4.4 : 1.8, 6.6, 9);
  pen.line(l, { w: 4, closed: true, wob: 0.3, color: INK });
  pen.line(l, { w: 1.9, closed: true, wob: 0.3, color: "#8d8478" });
};
