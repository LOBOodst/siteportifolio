import { joint } from "../../../scene/limbs";
import { clamp, damp, lerp, noise, Spring, TAU } from "../../../scene/math";
import { createPen, ellipse, INK } from "../../../scene/night/ink";
import { makeSprite } from "../../../scene/sprite";

/*
  The two passengers, built like paper puppets: a painted body, a painted head,
  and a face that is drawn live so that it can look, blink and talk.

  Everything they do goes through springs with a target. The story only says
  "polite" or "scared"; the springs turn that into posture.
*/

const SKIN = "#c9c0a4";
const SKIN_YOU = "#d7a986";
const COAT = "#57504c";
const YARN = "#46675f";

/* ------------------------------------------------------ the man, painted */

const paintCoat = (ctx) => {
  const pen = createPen(ctx, 12);
  // A coat that reaches the floor. Nobody has seen his shoes.
  const body = pen.shape(
    [
      [-30, -222],
      [-10, -238],
      [22, -240],
      [46, -224],
      [50, -190],
      [38, -140],
      [40, -90],
      [52, -30],
      [58, -3, 1],
      [30, 2],
      [2, -2],
      [-24, 3],
      [-48, -2, 1],
      [-40, -50],
      [-32, -110],
      [-34, -160],
      [-40, -200],
    ],
    { fill: COAT, w: 3.4, edge: 0.36, blotch: 0.2 },
  );
  pen.inside(body, () => {
    // pinstripes that follow the stoop
    for (let i = 0; i < 9; i++)
      pen.line(
        [
          [-36 + i * 11, -236],
          [-30 + i * 9, -150],
          [-44 + i * 13, 0],
        ],
        { w: 1.1, color: "#8b8378", alpha: 0.5, taper: 0 },
      );
    pen.hatch(body, {
      angle: 1.2,
      gap: 7,
      w: 1.3,
      alpha: 0.6,
      len: 34,
      d: (x, y) => clamp((-x + 6) / 50) * 0.9 + clamp((y + 40) / 60) * 0.5,
    });
  });
  // shirt, tie and lapels
  pen.shape(
    [
      [2, -238, 1],
      [30, -238, 1],
      [20, -178, 1],
    ],
    { fill: "#d8ceb2", w: 2 },
  );
  pen.shape(
    [
      [13, -234, 1],
      [23, -234, 1],
      [21, -222, 1],
      [26, -190],
      [20, -176, 1],
      [14, -190],
      [16, -222, 1],
    ],
    { fill: "#6e2328", w: 2 },
  );
  pen.shape(
    [
      [0, -240, 1],
      [-12, -222, 1],
      [-4, -208, 1],
      [-10, -200, 1],
      [18, -172, 1],
      [8, -210],
    ],
    { fill: "#645c56", w: 2.4 },
  );
  pen.shape(
    [
      [30, -240, 1],
      [44, -222, 1],
      [36, -208, 1],
      [42, -200, 1],
      [21, -172, 1],
      [28, -210],
    ],
    { fill: "#645c56", w: 2.4 },
  );
  for (const y of [-156, -120, -84]) {
    pen.dot(18, y, 4, INK);
    pen.dot(17.4, y - 0.8, 2.6, "#a87a2e");
  }
  // moth holes, mended
  pen.patch(
    [
      [-28, -72, 1],
      [-8, -76, 1],
      [-6, -52, 1],
      [-26, -50, 1],
    ],
    { fill: "#474f52", ink2: "#7d8a84", print: "plaid", w: 1.8 },
  );
  pen.stitches(
    [
      [-28, -72, 1],
      [-8, -76, 1],
      [-6, -52, 1],
      [-26, -50, 1],
    ],
    { closed: true, gap: 8, len: 7, w: 1.3, holes: false, color: "#c2352f" },
  );
};

const paintBadge = (ctx) => {
  const pen = createPen(ctx, 6);
  pen.shape(
    [
      [-11, 2, 1],
      [11, 2, 1],
      [12, 28, 1],
      [-11, 29, 1],
    ],
    { fill: "#d6cba9", w: 1.8 },
  );
  pen.shape(ellipse(0, 11, 5, 6, 7), { fill: "#8d8468", w: 1.2, again: 0 });
  ctx.fillStyle = "#2a1a1e";
  ctx.font = '700 8px "Kreon Variable", Kreon, serif';
  ctx.textAlign = "center";
  ctx.fillText("1974", 0, 26);
};

const paintHisHead = (ctx) => {
  const pen = createPen(ctx, 31);
  // Origin: where the neck goes in. The face looks a little to the right.
  pen.shape(
    [
      [-8, 12, 1],
      [-9, -14],
      [11, -16],
      [12, 14, 1],
    ],
    { fill: "#a89f84", w: 2.4, edge: 0.4 },
  );
  // far ear
  pen.shape(ellipse(-27, -46, 7, 12, 8, -0.2), { fill: "#b7ad90", w: 2.2 });
  pen.line(
    [
      [-29, -52],
      [-25, -46],
      [-28, -40],
    ],
    { w: 1.4 },
  );
  const head = pen.shape(
    [
      [0, -96],
      [18, -90],
      [27, -70],
      [28, -46],
      [23, -24],
      [12, -5],
      [2, -2],
      [-10, -8],
      [-21, -26],
      [-27, -50],
      [-24, -76],
      [-14, -91],
    ],
    { fill: SKIN, w: 3, edge: 0.3, blotch: 0.16 },
  );
  pen.inside(head, () => {
    // hollow cheeks and temples
    pen.hatch(head, {
      angle: 1.1,
      gap: 4.6,
      w: 1,
      alpha: 0.5,
      len: 14,
      d: (x, y) =>
        clamp(1 - Math.hypot((x + 20) / 11, (y + 24) / 18)) +
        clamp(1 - Math.hypot((x - 24) / 9, (y + 22) / 16)) +
        clamp(1 - Math.hypot((x + 24) / 8, (y + 68) / 14)),
    });
    // tired sockets
    for (const [x, y, q] of [
      [-9, -51, 12],
      [13, -51, 11.5],
    ]) {
      const g = ctx.createRadialGradient(x, y, 3, x, y, q * 1.5);
      g.addColorStop(0, "rgba(74,50,62,0.62)");
      g.addColorStop(1, "rgba(74,50,62,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 20, y - 20, 40, 40);
    }
    // forehead lines
    for (let i = 0; i < 3; i++)
      pen.line(
        [
          [-12 + i * 2, -78 + i * 4.4],
          [2, -80 + i * 4.4],
          [15 - i, -77 + i * 4.4],
        ],
        { w: 1.1, alpha: 0.55 },
      );
  });
  // four hairs, combed with great care
  for (let i = 0; i < 6; i++)
    pen.line(
      [
        [-25 + i * 0.8, -72 - i * 2.6],
        [-10, -97 - i * 0.7],
        [12, -95 + i * 1.6],
        [26, -78 + i * 3.4],
      ],
      { w: 2, color: i % 2 ? "#3a3032" : INK, wob: 1.4, taper: 0.2 },
    );
  pen.line(
    [
      [-12, -96],
      [-8, -110],
      [2, -112],
    ],
    { w: 1.8 },
  );
  pen.shape(
    [
      [-29, -70],
      [-23, -78],
      [-21, -60],
      [-25, -48],
      [-30, -56],
    ],
    { fill: "#4a3f40", w: 1.6, again: 0 },
  );
};

const sleeve = (ctx, seed, len, a, b, fill) => {
  const pen = createPen(ctx, seed);
  const p = pen.shape(
    [
      [0, -a],
      [len * 0.5, -(a + b) / 2],
      [len, -b],
      [len + b * 0.6, 0],
      [len, b],
      [len * 0.5, (a + b) / 2],
      [0, a],
      [-a * 0.8, 0],
    ],
    { fill, w: 2.8, edge: 0.36 },
  );
  pen.hatch(p, {
    angle: 0.3,
    gap: 6,
    w: 1.1,
    alpha: 0.5,
    len: 18,
    d: (_x, y) => clamp((y + 2) / a),
  });
};

/** Fingers much longer than they need to be. */
const paintHand = (ctx) => {
  const pen = createPen(ctx, 19);
  pen.shape(
    [
      [-6, -7],
      [6, -9],
      [13, -4],
      [13, 7],
      [4, 9],
      [-6, 7],
    ],
    { fill: SKIN, w: 2.2 },
  );
  for (let i = 0; i < 4; i++)
    pen.shape(
      [
        [9, -7 + i * 4, 1],
        [22, -9 + i * 4.6],
        [33 - Math.abs(i - 1.4) * 3, -6 + i * 4.4],
        [22, -4.4 + i * 4.4],
        [9, -3 + i * 4, 1],
      ],
      { fill: SKIN, w: 1.8, again: 0, edge: 0.3 },
    );
};

const paintBox = (ctx) => {
  const pen = createPen(ctx, 40);
  const p = pen.shape(
    [
      [-46, -34, 1],
      [46, -35, 1],
      [43, 1, 1],
      [-43, 2, 1],
    ],
    { fill: "#d9cfb2", w: 3, edge: 0.32 },
  );
  pen.hatch(p, {
    angle: 0.9,
    gap: 7,
    w: 1,
    alpha: 0.36,
    len: 20,
    d: (_x, y) => clamp((y + 24) / 24),
  });
  // red thread around it, with a bow
  pen.line(
    [
      [-2, -34],
      [0, -16],
      [-1, 1],
    ],
    { w: 3, color: "#c2352f", taper: 0 },
  );
};

const paintLid = (ctx) => {
  const pen = createPen(ctx, 41);
  // hinged at its back edge, on the origin
  pen.shape(
    [
      [-49, 0, 1],
      [-48, -13, 1],
      [48, -14, 1],
      [49, 0, 1],
    ],
    { fill: "#e6ddc3", w: 3, edge: 0.28 },
  );
  pen.line(
    [
      [-2, -13],
      [0, 0],
    ],
    { w: 3, color: "#c2352f", taper: 0 },
  );
  pen.line(
    [
      [-1, -14],
      [-14, -24],
      [-18, -15],
      [-1, -13],
      [14, -24],
      [18, -14],
      [0, -13],
    ],
    { w: 2.4, color: "#c2352f", taper: 0.05 },
  );
};

/* ----------------------------------------------------------- you, painted */

const paintYou = (ctx) => {
  const pen = createPen(ctx, 57);
  // legs and shoes
  for (const s of [-1, 1]) {
    pen.shape(
      [
        [s * 4, -74, 1],
        [s * 25, -74, 1],
        [s * 22, -40],
        [s * 20, -10, 1],
        [s * 7, -10, 1],
        [s * 6, -40],
      ],
      { fill: "#33384a", w: 2.8, edge: 0.34 },
    );
    const f = s < 0 ? -1 : -0.6;
    pen.shape(
      [
        [s * 13 - 9, -12, 1],
        [s * 13 + 9, -12, 1],
        [s * 13 + 11, -1],
        [s * 13 + 14 * f - 10, 0],
        [s * 13 + 14 * f - 11, -7],
      ],
      { fill: "#8d2a2b", w: 2.6 },
    );
    pen.line(
      [
        [s * 13 - 14, -1],
        [s * 13 + 10, -1],
      ],
      { w: 3, color: "#d9cfb2", taper: 0 },
    );
  }
};

const paintJumper = (ctx) => {
  const pen = createPen(ctx, 58);
  // Origin: between the feet. A jumper two sizes too big.
  const p = pen.shape(
    [
      [-16, -148],
      [14, -149],
      [36, -138],
      [46, -112],
      [47, -78],
      [38, -58, 1],
      [0, -54],
      [-38, -58, 1],
      [-46, -80],
      [-45, -114],
      [-36, -139],
    ],
    { fill: YARN, w: 3.2, edge: 0.34, blotch: 0.2 },
  );
  pen.inside(p, () => {
    for (let y = -146; y < -56; y += 9)
      pen.line(
        [
          [-50, y + 4],
          [0, y + 8],
          [50, y + 3],
        ],
        { w: 1.3, alpha: 0.45, wob: 1.6, taper: 0 },
      );
    pen.hatch(p, {
      angle: 1.3,
      gap: 6,
      w: 1.2,
      alpha: 0.5,
      len: 18,
      d: (x) => clamp((x - 8) / 40),
    });
    pen.line(
      [
        [-40, -66],
        [0, -62],
        [40, -66],
      ],
      { w: 2 },
    );
  });
  pen.patch(
    [
      [18, -84, 1],
      [36, -86, 1],
      [35, -68, 1],
      [19, -67, 1],
    ],
    { fill: "#a87a2e", ink2: "#5a3a1c", print: "dots", w: 1.6 },
  );
};

const paintBag = (ctx) => {
  const pen = createPen(ctx, 59);
  // a rucksack hugged against the chest; origin at its middle
  pen.shape(
    [
      [-28, -30],
      [0, -37],
      [28, -30],
      [33, 0],
      [31, 32, 1],
      [0, 36],
      [-31, 32, 1],
      [-33, 0],
    ],
    { fill: "#74503a", w: 3, edge: 0.36, blotch: 0.18 },
  );
  pen.shape(
    [
      [-29, -24],
      [0, -33],
      [29, -24],
      [28, 2],
      [0, 9],
      [-28, 2],
    ],
    { fill: "#865d40", w: 2.4 },
  );
  pen.shape(
    [
      [-5, 0, 1],
      [5, 0, 1],
      [5, 16, 1],
      [-5, 16, 1],
    ],
    { fill: "#c1923a", w: 1.8 },
  );
  pen.stitches(
    [
      [-24, 22],
      [0, 27],
      [24, 22],
    ],
    { gap: 8, len: 6, w: 1.3, holes: false },
  );
  // a paper card tucked in the flap
  pen.shape(
    [
      [12, -22, 1],
      [23, -25, 1],
      [26, -9, 1],
      [15, -6, 1],
    ],
    { fill: "#e8dcbd", w: 1.6 },
  );
};

const paintScarf = (ctx) => {
  const pen = createPen(ctx, 60);
  pen.shape(
    [
      [-27, -2],
      [-22, -14],
      [0, -9],
      [22, -14],
      [28, -3],
      [22, 9],
      [0, 13],
      [-22, 9],
    ],
    { fill: "#a52c2c", w: 2.8, edge: 0.34 },
  );
  for (let i = 0; i < 7; i++)
    pen.line(
      [
        [-20 + i * 6.6, -10],
        [-18 + i * 6.4, 8],
      ],
      { w: 1.3, alpha: 0.55 },
    );
};

const paintYourHead = (ctx) => {
  const pen = createPen(ctx, 62);
  // Origin: the chin-end of the neck. Looks to the left, at him.
  pen.shape(ellipse(29, -32, 6, 9, 8, 0.2), { fill: "#c09070", w: 2 });
  pen.line(
    [
      [31, -36],
      [28, -32],
      [30, -28],
    ],
    { w: 1.3 },
  );
  const head = pen.shape(
    [
      [0, -72],
      [20, -67],
      [31, -50],
      [31, -28],
      [20, -8],
      [2, -1],
      [-14, -6],
      [-27, -22],
      [-31, -42],
      [-24, -62],
    ],
    { fill: SKIN_YOU, w: 3, edge: 0.26, blotch: 0.14 },
  );
  pen.inside(head, () => {
    pen.hatch(head, {
      angle: 1.1,
      gap: 5,
      w: 1,
      alpha: 0.42,
      len: 13,
      color: "#5a2a26",
      d: (x, y) => clamp((x - 10) / 24) * clamp((y + 50) / 40),
    });
    // bags under the eyes: it has been a long week
    for (const x of [-13, 9]) {
      const g = ctx.createRadialGradient(x, -30, 2, x, -30, 13);
      g.addColorStop(0, "rgba(96,46,64,0.5)");
      g.addColorStop(1, "rgba(96,46,64,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 14, -44, 28, 28);
    }
    ctx.fillStyle = "rgba(192,80,60,0.28)";
    ctx.beginPath();
    ctx.ellipse(-19, -20, 7, 4.4, 0, 0, TAU);
    ctx.ellipse(16, -19, 7, 4.4, 0, 0, TAU);
    ctx.fill();
    for (const [x, y] of [
      [-22, -23],
      [-18, -20],
      [14, -22],
      [18, -19],
    ])
      pen.dot(x, y, 0.9, "#8a4a34");
  });
  // hair that gave up around lunchtime
  pen.shape(
    [
      [-31, -38, 1],
      [-34, -58],
      [-26, -76],
      [-34, -86, 1],
      [-14, -86],
      [-10, -97, 1],
      [2, -88],
      [18, -92],
      [20, -84],
      [36, -80, 1],
      [33, -66],
      [42, -52, 1],
      [33, -44],
      [31, -30, 1],
      [25, -46],
      [22, -57, 1],
      [12, -52],
      [6, -60, 1],
      [-4, -51],
      [-10, -59, 1],
      [-18, -49],
      [-23, -56, 1],
    ],
    { fill: "#4b2f2c", w: 3, edge: 0.3 },
  );
  for (let i = 0; i < 8; i++)
    pen.line(
      [
        [-24 + i * 7, -80 + Math.abs(i - 3)],
        [-26 + i * 7.4, -68],
        [-22 + i * 6.4, -58],
      ],
      { w: 1.3, color: "#8a5c4c", alpha: 0.55 },
    );
};

/* ------------------------------------------------------------- the faces */

/**
 * One eye. `open` 0 shut to 1.3 wide; the lids are skin that slides over the
 * white, so half-closed eyes keep their shape.
 */
const eye = (ctx, x, y, rx, ry, gx, gy, open, pupil, skin, bag) => {
  const k = clamp(open, 0, 1.3);
  const h = ry * Math.min(1.15, 0.12 + k * 0.94);
  ctx.save();
  ctx.translate(x, y);
  if (k < 0.12) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.quadraticCurveTo(0, ry * 0.5, rx, 0);
    ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, h, 0, 0, TAU);
  ctx.fillStyle = "#efe6cd";
  ctx.fill();
  ctx.save();
  ctx.clip();
  const px = gx * rx * 0.52;
  const py = gy * h * 0.46;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(px, py, pupil, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,250,235,0.92)";
  ctx.beginPath();
  ctx.arc(
    px - pupil * 0.34,
    py - pupil * 0.36,
    Math.max(0.8, pupil * 0.27),
    0,
    TAU,
  );
  ctx.fill();
  // shadow of the lid
  ctx.fillStyle = "rgba(40,20,34,0.28)";
  ctx.fillRect(-rx, -h, rx * 2, h * 0.5);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, h, 0, 0, TAU);
  ctx.stroke();
  // heavier upper lid
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + 0.4, h + 0.4, 0, Math.PI * 1.06, Math.PI * 1.94);
  ctx.stroke();
  if (bag) {
    ctx.strokeStyle = skin;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 1.5, rx + 2.4, h + 3, 0, 0.35, Math.PI - 0.35);
    ctx.stroke();
  }
  ctx.restore();
};

const brow = (ctx, x, y, len, angle, w) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-len, w * 0.2);
  ctx.quadraticCurveTo(0, -w * 1.5, len, 0);
  ctx.quadraticCurveTo(0, w * 0.2, -len, w * 0.2);
  ctx.fill();
  ctx.restore();
};

/** `smile` -1..1, `gap` 0 shut..1 wide open. */
const mouth = (ctx, x, y, w, smile, gap, skew) => {
  const s = smile * w * 0.34;
  const g = gap * w * 0.42;
  ctx.lineCap = "round";
  if (g > 0.8) {
    ctx.beginPath();
    ctx.moveTo(x - w, y - s + skew);
    ctx.quadraticCurveTo(x, y + s * 0.9 - g * 0.4, x + w, y - s);
    ctx.quadraticCurveTo(x, y + s * 1.2 + g * 1.7, x - w, y - s + skew);
    ctx.fillStyle = "#3a1218";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(x - w, y - s + skew);
    ctx.quadraticCurveTo(x, y + s * 1.25, x + w, y - s);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }
  ctx.lineCap = "butt";
};

/* ---------------------------------------------------------------- moods */

// brow: height, tilt (inner end up is worry) / lid / smile / lean / shoulder
const HE = {
  polite: { up: 0.2, tilt: 0.1, lid: 0.82, smile: 0.42, lean: 0, look: "you" },
  amused: {
    up: 0.7,
    tilt: 0.05,
    lid: 0.7,
    smile: 0.95,
    lean: 0.25,
    look: "you",
  },
  eager: {
    up: 0.9,
    tilt: 0.15,
    lid: 1.18,
    smile: 0.72,
    lean: 0.75,
    look: "you",
  },
  stern: {
    up: -0.7,
    tilt: -0.4,
    lid: 0.62,
    smile: -0.18,
    lean: 0.45,
    look: "you",
  },
  moved: {
    up: 0.7,
    tilt: 0.75,
    lid: 0.9,
    smile: 0.12,
    lean: -0.2,
    look: "box",
  },
  listening: {
    up: 0.8,
    tilt: 0.1,
    lid: 1.1,
    smile: 0.1,
    lean: -0.35,
    look: "up",
  },
  happy: { up: 0.7, tilt: 0.4, lid: 0.55, smile: 1, lean: 0.1, look: "you" },
};
const YOU = {
  tired: { up: -0.1, tilt: 0.15, lid: 0.6, smile: -0.1, lean: 0, look: "he" },
  wary: { up: 0.4, tilt: 0.45, lid: 0.95, smile: -0.35, lean: 0.3, look: "he" },
  scared: { up: 0.9, tilt: 0.8, lid: 1.22, smile: -0.6, lean: 0.8, look: "he" },
  smile: {
    up: 0.4,
    tilt: 0.25,
    lid: 0.72,
    smile: 0.7,
    lean: -0.15,
    look: "he",
  },
};
const LOOKS = {
  you: [0.95, 0.42],
  he: [-0.95, -0.42],
  box: [0.1, 1],
  boxYou: [-0.7, 0.75],
  up: [0.1, -1],
  dial: [-0.35, -0.95],
  left: [-1, 0],
  out: [0, 0.05],
};

const createFace = (moods, first, look) => {
  const s = {
    up: new Spring(0, 120, 14),
    tilt: new Spring(0, 120, 14),
    lid: new Spring(0.8, 170, 18),
    smile: new Spring(0, 110, 15),
    lean: new Spring(0, 34, 8),
    gx: 0,
    gy: 0,
    blink: 1.6,
    shut: 0,
    gap: 0,
    talk: 0,
    want: 0,
    dart: 0,
    dx: 0,
    dy: 0,
  };
  let mood = moods[first];
  let eyes = look;
  return {
    s,
    set(name, where) {
      mood = moods[name] ?? mood;
      eyes = where ?? mood.look;
    },
    look(where) {
      eyes = where;
    },
    step(dt, host, tense) {
      const k = tense;
      s.up.t = lerp(mood.up, 1, k * 0.5);
      s.tilt.t = mood.tilt;
      s.lid.t = lerp(mood.lid, 1.25, k * 0.8);
      s.smile.t = mood.smile;
      s.lean.t = mood.lean;
      for (const n of ["up", "tilt", "lid", "smile", "lean"]) s[n].step(dt);
      // Eyes jump, they don't slide; and they never rest on one point.
      s.dart -= dt;
      if (s.dart < 0) {
        s.dart = 0.5 + host.random() * 1.7;
        s.dx = (host.random() - 0.5) * 0.34;
        s.dy = (host.random() - 0.5) * 0.26;
      }
      const [lx, ly] = LOOKS[eyes];
      s.gx = damp(s.gx, clamp(lx + s.dx, -1, 1), 26, dt);
      s.gy = damp(s.gy, clamp(ly + s.dy, -1, 1), 26, dt);
      s.blink -= dt * (1 - k * 0.7);
      if (s.blink < 0) s.blink = 1.8 + host.random() * 3.4;
      s.shut = s.blink < 0.13 ? 1 : 0;
      s.talk = Math.max(0, s.talk - dt);
      s.gap = damp(s.gap, s.talk > 0 ? s.want : 0, 24, dt);
    },
    /** Called for every letter that appears: vowels open the mouth. */
    letter(ch) {
      if (!/\p{L}/u.test(ch)) {
        s.want = 0;
        return;
      }
      s.talk = 0.12;
      s.want = /[aeiouáàâãéèêíîóôõúûœ]/i.test(ch) ? 0.75 : 0.25;
    },
  };
};

/* --------------------------------------------------------------- puppets */

export const createPeople = (host, scale) => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const res = Math.min(4, dpr * scale * 2);
  const A = {
    coat: makeSprite(130, 262, 60, 250, res, paintCoat),
    badge: makeSprite(30, 36, 15, 3, res, paintBadge),
    head: makeSprite(76, 140, 42, 120, res, paintHisHead),
    arm1: makeSprite(84, 40, 18, 20, res, (c) =>
      sleeve(c, 3, 56, 12, 10, COAT),
    ),
    arm2: makeSprite(84, 36, 16, 18, res, (c) =>
      sleeve(c, 4, 54, 10.5, 8, "#5f5853"),
    ),
    hand: makeSprite(52, 34, 10, 15, res, paintHand),
    box: makeSprite(104, 48, 52, 42, res, paintBox),
    lid: makeSprite(108, 36, 54, 30, res, paintLid),
    legs: makeSprite(80, 84, 40, 80, res, paintYou),
    jumper: makeSprite(106, 108, 53, 156, res, paintJumper),
    bag: makeSprite(76, 82, 38, 42, res, paintBag),
    scarf: makeSprite(66, 36, 33, 19, res, paintScarf),
    you: makeSprite(90, 116, 42, 106, res, paintYourHead),
    yarm: makeSprite(70, 34, 16, 17, res, (c) =>
      sleeve(c, 8, 40, 11.5, 9, YARN),
    ),
  };

  const he = createFace(HE, "polite", "dial");
  const you = createFace(YOU, "tired", "dial");
  you.s.blink = 3.1;
  const body = {
    hx: new Spring(-92, 40, 11), // where he stands
    hr: new Spring(0, 60, 7), // sway of his coat
    head: new Spring(0, 90, 11),
    yr: new Spring(0, 80, 7),
    yhead: new Spring(0, 110, 10),
    hop: new Spring(0, 240, 12), // both jump when the lift stops
    box: new Spring(0, 90, 9), // how high he holds the box
    lid: new Spring(0, 70, 8),
    badge: new Spring(0, 40, 2.4),
    shoulders: new Spring(0, 60, 10),
  };
  let t = 0;

  const drawHe = (ctx, tense, shiver) => {
    const f = he.s;
    const breath = Math.sin(t * 1.5) * 1.5;
    const lean = f.lean.v * 0.055 + tense * 0.075 + body.hr.v;
    const x = body.hx.v + f.lean.v * 6 + tense * 20;
    ctx.save();
    ctx.translate(x, -Math.abs(body.hop.v) * 0.7);
    // shadow
    ctx.fillStyle = "rgba(10,5,9,0.4)";
    ctx.beginPath();
    ctx.ellipse(4, 2, 62, 7, 0, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.rotate(lean);
    ctx.scale(1, 1 + breath * 0.0016);
    A.coat.draw(ctx);
    // badge on its clip, swinging
    ctx.save();
    ctx.translate(-14, -196);
    ctx.rotate(body.badge.v - lean);
    A.badge.draw(ctx);
    ctx.restore();

    // The head hangs forward: the ceiling is too low for him.
    ctx.save();
    ctx.translate(18, -234 + breath);
    ctx.rotate(0.17 + body.head.v + tense * 0.08 - lean * 0.5);
    A.head.draw(ctx);
    const open = f.shut ? 0 : f.lid.v;
    const pup = lerp(4.6, 2.4, clamp(tense * 1.1 + (f.lid.v - 0.9) * 0.8));
    eye(
      ctx,
      -8,
      -51,
      8.6,
      9.4,
      f.gx,
      f.gy,
      open,
      pup,
      "rgba(60,36,50,0.5)",
      true,
    );
    eye(
      ctx,
      14,
      -51,
      8,
      9.2,
      f.gx,
      f.gy,
      open,
      pup,
      "rgba(60,36,50,0.5)",
      true,
    );
    const up = f.up.v * 3.4;
    brow(ctx, -9, -65 - up, 9, -0.12 - f.tilt.v * 0.42, 3.2);
    brow(ctx, 15, -65 - up, 8.4, 0.12 + f.tilt.v * 0.42, 3.2);
    // nose
    ctx.beginPath();
    ctx.moveTo(4, -48);
    ctx.quadraticCurveTo(9, -34, 13, -28);
    ctx.quadraticCurveTo(12, -22, 4, -24);
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    const w = 11 + f.smile.v * 3.4 + tense * 2.5;
    mouth(ctx, 4, -14, w, f.smile.v, f.gap, 0.6);
    if (f.smile.v > 0.3) {
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-10 - f.smile.v * 2, -26);
      ctx.quadraticCurveTo(
        -13 - f.smile.v * 2.4,
        -20,
        -10 - f.smile.v * 2,
        -14,
      );
      ctx.moveTo(19 + f.smile.v * 1.4, -25);
      ctx.quadraticCurveTo(21.6 + f.smile.v * 1.6, -20, 19, -14);
      ctx.stroke();
    }
    ctx.restore();

    // arms and the box
    const bx = 24 + tense * 7 + shiver;
    const by = -118 - body.box.v * 26 + breath * 0.7;
    const arm = (sx, sy, hx, hy, bend, flip) => {
      const [ex, ey] = joint(sx, sy, hx, hy, 56, 54, bend);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(ey - sy, ex - sx));
      A.arm1.draw(ctx);
      ctx.restore();
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(Math.atan2(hy - ey, hx - ex));
      A.arm2.draw(ctx);
      ctx.restore();
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(flip, 1);
      ctx.rotate(-0.12);
      A.hand.draw(ctx);
      ctx.restore();
    };
    const up2 = body.shoulders.v * -5;
    // the far hand goes behind the box, the near one in front of it
    arm(38, -214 + up2, bx + 46, by + 2, -1, -1);
    // lid, then the box
    ctx.save();
    ctx.translate(bx, by - 32);
    const l = clamp(body.lid.v, 0, 1.1);
    if (l > 0.02) {
      // the cake peeps out
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0, 0, 40, 5 + l * 9, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#efe6cd";
      ctx.beginPath();
      ctx.ellipse(0, 0, 37, 3 + l * 8, 0, 0, TAU);
      ctx.fill();
    }
    ctx.translate(-48 * l, -2 - l * 6);
    ctx.rotate(-l * 1.15);
    ctx.translate(48 * l * 0.2, 0);
    A.lid.draw(ctx);
    ctx.restore();
    ctx.save();
    ctx.translate(bx, by);
    A.box.draw(ctx);
    ctx.restore();
    arm(-22, -212 + up2, bx - 44, by + 1, 1, 1);
    ctx.restore();
    ctx.restore();
  };

  const drawYou = (ctx, tense, shiver) => {
    const f = you.s;
    const breath = Math.sin(t * (2.1 + tense * 2.4)) * (1.4 + tense);
    ctx.save();
    ctx.translate(96 + tense * 11 + f.lean.v * 4, -Math.abs(body.hop.v));
    ctx.fillStyle = "rgba(10,5,9,0.4)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 44, 6, 0, 0, TAU);
    ctx.fill();
    A.legs.draw(ctx);
    const lean = f.lean.v * 0.05 + tense * 0.07 + body.yr.v;
    ctx.save();
    ctx.translate(0, -58);
    ctx.rotate(lean);
    ctx.translate(0, 58);
    const lift = -tense * 5 - body.shoulders.v * 3;
    ctx.save();
    ctx.translate(0, -54);
    ctx.scale(1, 1 + breath * 0.004 - lift * 0.005);
    ctx.translate(0, 54);
    A.jumper.draw(ctx);
    ctx.restore();

    // head
    ctx.save();
    ctx.translate(-1 + shiver * 0.6, -146 + breath * 0.8 - lift * 0.2);
    ctx.save();
    ctx.rotate(body.yhead.v - lean * 0.6);
    A.you.draw(ctx);
    const open = f.shut ? 0 : f.lid.v;
    const pup = lerp(4.9, 3, clamp(tense + (f.lid.v - 1)));
    eye(
      ctx,
      -13,
      -36,
      7.2,
      8,
      f.gx,
      f.gy,
      open,
      pup,
      "rgba(120,60,70,0.55)",
      true,
    );
    eye(
      ctx,
      9,
      -36,
      7.8,
      8.2,
      f.gx,
      f.gy,
      open,
      pup,
      "rgba(120,60,70,0.55)",
      true,
    );
    const up = f.up.v * 3;
    brow(ctx, -14, -48 - up, 7.4, -0.1 - f.tilt.v * 0.5, 3.4);
    brow(ctx, 10, -48 - up, 8, 0.1 + f.tilt.v * 0.5, 3.4);
    ctx.beginPath();
    ctx.moveTo(-6, -27);
    ctx.quadraticCurveTo(-11, -23, -6, -21);
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = INK;
    ctx.stroke();
    mouth(ctx, -5, -12, 6.8 + f.smile.v, f.smile.v, f.gap, 0);
    if (tense > 0.45) {
      // one drop of sweat
      const d = (t * 0.55) % 1;
      ctx.globalAlpha = clamp((tense - 0.45) * 3) * clamp((1 - d) * 4);
      ctx.fillStyle = "#cfe4e2";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const sy = -58 + d * 30;
      ctx.moveTo(24, sy - 6);
      ctx.quadraticCurveTo(29, sy + 3, 24, sy + 4);
      ctx.quadraticCurveTo(19, sy + 3, 24, sy - 6);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.translate(0, 4);
    A.scarf.draw(ctx);
    ctx.restore();

    // rucksack held tight, tighter as time runs out
    const by = -96 - tense * 9 + breath * 0.5;
    ctx.save();
    ctx.translate(-4, by);
    ctx.rotate(-0.05 + shiver * 0.01);
    A.bag.draw(ctx);
    ctx.restore();
    const arm = (sx, sy, hx, hy, bend) => {
      const [ex, ey] = joint(sx, sy, hx, hy, 40, 38, bend);
      for (const [ax, ay, qx, qy] of [
        [sx, sy, ex, ey],
        [ex, ey, hx, hy],
      ]) {
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(Math.atan2(qy - ay, qx - ax));
        A.yarm.draw(ctx);
        ctx.restore();
      }
      ctx.fillStyle = SKIN_YOU;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 9, 7.4, 0.2, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = -1; i < 2; i++) {
        ctx.moveTo(hx + i * 4, hy - 1);
        ctx.lineTo(hx + i * 4.4, hy + 5);
      }
      ctx.stroke();
    };
    arm(37, -122 + lift, 8, by + 10, 1);
    arm(-37, -122 + lift, -18, by + 20, -1);
    ctx.restore();
    ctx.restore();
  };

  return {
    he,
    you,
    body,
    step(dt, tense) {
      t += dt;
      he.step(dt, host, tense * 0.9);
      you.step(dt, host, tense);
      body.hr.t = noise(t * 0.4) * 0.008;
      body.head.t = noise(t * 0.33 + 4) * 0.035 + he.s.lean.v * 0.02;
      body.yhead.t = noise(t * 0.37 + 9) * 0.04 - you.s.lean.v * 0.04;
      body.shoulders.t = tense;
      for (const k in body) body[k].step(dt);
    },
    jolt(v) {
      body.hop.kick(v * 40);
      body.hr.kick(v * 0.5);
      body.yr.kick(v * 1.1);
      body.head.kick(-v * 0.8);
      body.yhead.kick(v * 1.6);
      body.badge.kick(v * 9);
      body.box.kick(v * 3);
      body.lid.kick(v * 1.5);
    },
    draw(ctx, tense, which = 3) {
      const shiver =
        host.reduced || tense < 0.5
          ? 0
          : Math.sin(t * 38) * (tense - 0.5) * 1.6;
      if (which & 2) drawYou(ctx, tense, shiver);
      if (which & 1) drawHe(ctx, tense, shiver * 0.4);
    },
  };
};

/* ------------------------------------------------------------- the guests */

// Everybody at the party: x, height, width, hat colour
const GUESTS = [
  [-356, 168, 25, 0],
  [-398, 212, 27, 1],
  [-446, 182, 30, 2],
  [-494, 226, 26, 0],
  [-540, 172, 28, 1],
  [-586, 206, 27, 2],
  [-634, 190, 31, 0],
  [-684, 220, 27, 1],
];

export const drawGuests = (ctx, t, seen) => {
  const shut = (t * 0.31) % 1 > 0.965; // they all blink at the same time
  for (const [i, [x, h, w, hat]] of GUESTS.entries()) {
    const sway = Math.sin(t * 0.9 + i) * 1.2;
    ctx.save();
    ctx.translate(x + sway, 0);
    ctx.fillStyle = i % 2 ? "#1d1419" : "#24191f";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-w * 1.25, 2);
    ctx.quadraticCurveTo(-w * 1.4, -h * 0.62, -w * 0.5, -h * 0.72);
    ctx.lineTo(w * 0.5, -h * 0.72);
    ctx.quadraticCurveTo(w * 1.4, -h * 0.62, w * 1.25, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.86, w * 0.74, h * 0.155, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // paper hat
    ctx.fillStyle = ["#9c2f2f", "#c9a65a", "#5f8577"][hat];
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, -h * 0.97);
    ctx.lineTo(w * 0.12, -h * 0.97 - 46);
    ctx.lineTo(w * 0.6, -h * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = seen;
    ctx.fillStyle = "#efe6cd";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * w * 0.3 + 3, -h * 0.88, 5, shut ? 0.8 : 5.4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = INK;
    if (!shut)
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * w * 0.3 + 5.4, -h * 0.88, 2.1, 0, TAU);
        ctx.fill();
      }
    ctx.strokeStyle = "#efe6cd";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(3, -h * 0.86, w * 0.42, 0.45, Math.PI - 0.45);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
};
