import { clamp, lerp, noise, TAU } from "../../../scene/math";
import {
  createPen,
  ellipse,
  grain,
  INK,
  sample,
} from "../../../scene/night/ink";
import { suit } from "../../../scene/shapes";
import { makeSprite } from "../../../scene/sprite";

/*
  The building cut open: a shaft, a crooked lift hanging in it, and an office
  at night on each side. Units are drawing pixels; (0, 0) is the middle of the
  lift's floor and y grows downwards.
*/

export const PITCH = 430; // from one floor to the next
export const CAB = { w: 214, h: 326 }; // half width, height
export const HALF = 730;
const SHAFT = 292;

const box = (x0, y0, x1, y1) => [
  [x0, y0, 1],
  [x1, y0, 1],
  [x1, y1, 1],
  [x0, y1, 1],
];
/** A box that somebody measured by eye. */
const crooked = (x0, y0, x1, y1, r, k = 3) =>
  box(x0, y0, x1, y1).map(([x, y]) => [
    x + (r() - 0.5) * k * 2,
    y + (r() - 0.5) * k * 2,
    1,
  ]);

/* ------------------------------------------------------------- furniture */

const crt = (pen, x, y, k, on, flip = 1) => {
  const { ctx } = pen;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k * flip, k);
  const beige = "#9c906d";
  // the desktop case under it
  pen.shape(crooked(-40, -20, 42, 0, pen.r, 1.5), {
    fill: "#8b8060",
    w: 2.2,
    edge: 0.36,
  });
  pen.line(
    [
      [6, -12],
      [34, -12],
    ],
    { w: 2, alpha: 0.7 },
  );
  // the tube, deep at the back
  pen.shape(
    [
      [-34, -82, 1],
      [20, -84, 1],
      [48, -72, 1],
      [48, -36, 1],
      [20, -22, 1],
      [-32, -24, 1],
    ],
    { fill: beige, w: 2.6, edge: 0.36 },
  );
  pen.shape(
    [
      [-27, -76],
      [-6, -78],
      [14, -76],
      [16, -53],
      [14, -31],
      [-6, -29],
      [-26, -31],
      [-29, -53],
    ],
    { fill: on ? "#7fae8d" : "#2c2f2b", w: 2.2, edge: on ? 0.24 : 0.4 },
  );
  if (on)
    for (let i = 0; i < 4; i++)
      pen.line(
        [
          [-20, -68 + i * 9],
          [-20 + 12 + pen.r() * 16, -68 + i * 9],
        ],
        { w: 2.2, color: "#21392d", alpha: 0.8, taper: 0 },
      );
  // keyboard
  pen.shape(
    [
      [-60, -4, 1],
      [-46, -9, 1],
      [-42, -1, 1],
      [-60, 2, 1],
    ],
    { fill: "#8b8060", w: 1.6, again: 0 },
  );
  ctx.restore();
};

const desk = (pen, x0, x1, h) => {
  const wood = "#4c2f30";
  pen.shape(crooked(x0 + 8, -h + 8, x0 + 20, 0, pen.r, 1.6), {
    fill: wood,
    w: 2.2,
  });
  pen.shape(crooked(x1 - 62, -h + 8, x1 - 8, -4, pen.r, 2), {
    fill: "#40272a",
    w: 2.4,
  });
  for (let i = 0; i < 2; i++) {
    const y = -h + 20 + i * 26;
    pen.line(
      [
        [x1 - 58, y + 14],
        [x1 - 12, y + 14],
      ],
      { w: 1.8 },
    );
    pen.dot(x1 - 35, y + 3, 2.6, "#c1923a");
  }
  pen.shape(crooked(x0, -h, x1, -h + 11, pen.r, 1.6), {
    fill: "#6a4240",
    w: 2.6,
  });
};

const chair = (pen, x, flip) => {
  const { ctx } = pen;
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(flip, 1);
  pen.line(
    [
      [0, -44],
      [0, -14],
    ],
    { w: 4, taper: 0 },
  );
  for (const e of [-20, 0, 20])
    pen.line(
      [
        [0, -14],
        [e, -3],
      ],
      { w: 3.4, taper: 0 },
    );
  pen.shape(
    [
      [-24, -54],
      [0, -56],
      [24, -52],
      [22, -42],
      [-22, -43],
    ],
    { fill: "#3a4a45", w: 2.4 },
  );
  pen.shape(
    [
      [20, -104],
      [30, -104],
      [33, -76],
      [28, -58],
      [19, -60],
      [22, -80],
    ],
    { fill: "#3a4a45", w: 2.4 },
  );
  ctx.restore();
};

const hangingLamp = (pen, x, top, y, lit) => {
  const { ctx } = pen;
  pen.line(
    [
      [x, top],
      [x + 1, y],
    ],
    { w: 1.8, taper: 0 },
  );
  if (lit) {
    const g = ctx.createRadialGradient(x, y + 24, 4, x, y + 30, 170);
    g.addColorStop(0, "rgba(226,176,92,0.5)");
    g.addColorStop(1, "rgba(226,176,92,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 170, y - 145, 340, 350);
  }
  pen.shape(
    [
      [x - 7, y, 1],
      [x + 7, y, 1],
      [x + 30, y + 22, 1],
      [x - 30, y + 24, 1],
    ],
    { fill: "#3f3440", w: 2.4 },
  );
  pen.shape(ellipse(x, y + 26, 9, 7, 8), {
    fill: lit ? "#f2cc7a" : "#6d6550",
    w: 1.8,
  });
};

const picture = (pen, x, y, w, h, i) => {
  const { ctx } = pen;
  pen.line(
    [
      [x - w * 0.3, y - h / 2],
      [x + 2, y - h / 2 - 13],
      [x + w * 0.3, y - h / 2],
    ],
    { w: 1.3 },
  );
  pen.shape(crooked(x - w / 2, y - h / 2, x + w / 2, y + h / 2, pen.r, 2.5), {
    fill: "#7a5a34",
    w: 2.4,
  });
  pen.shape(
    crooked(
      x - w / 2 + 7,
      y - h / 2 + 7,
      x + w / 2 - 7,
      y + h / 2 - 7,
      pen.r,
      1.5,
    ),
    { fill: "#8f8463", w: 1.6 },
  );
  suit(ctx, i, x, y, Math.min(w, h) * 0.2, "rgba(40,24,30,0.75)");
};

const cabinet = (pen, x, h) => {
  pen.shape(crooked(x, -h, x + 62, 0, pen.r, 3), { fill: "#4d5750", w: 2.6 });
  const n = Math.round(h / 44);
  for (let i = 0; i < n; i++) {
    const y = -h + (h / n) * i;
    if (i)
      pen.line(
        [
          [x + 2, y],
          [x + 60, y + 1],
        ],
        { w: 1.8 },
      );
    pen.line(
      [
        [x + 22, y + 16],
        [x + 40, y + 16],
      ],
      { w: 3, color: "#c1923a", taper: 0 },
    );
  }
};

const plant = (pen, x) => {
  const r = pen.r;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.27;
    const l = 58 + r() * 34;
    pen.line(
      [
        [x, -30],
        [x + Math.cos(a) * l * 0.5, -30 + Math.sin(a) * l * 0.7],
        [x + Math.cos(a) * l * 1.05, -30 + Math.sin(a) * l * 0.62],
      ],
      { w: 8, color: i % 2 ? "#33493d" : "#435c49", taper: 0.4 },
    );
  }
  pen.shape(
    [
      [x - 20, -34, 1],
      [x + 20, -35, 1],
      [x + 14, 0, 1],
      [x - 14, 0, 1],
    ],
    { fill: "#7c3d33", w: 2.4 },
  );
};

const door = (pen, x, w, h, ajar) => {
  const { ctx } = pen;
  pen.shape(crooked(x - w / 2 - 9, -h - 10, x + w / 2 + 9, 0, pen.r, 2), {
    fill: "#33202c",
    w: 2.6,
  });
  if (ajar) {
    ctx.fillStyle = "#e6b04e";
    ctx.fillRect(x - w / 2, -h, w, h);
    const g = ctx.createLinearGradient(0, -h, 0, 0);
    g.addColorStop(0, "rgba(120,50,30,0.55)");
    g.addColorStop(1, "rgba(120,50,30,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - w / 2, -h, w, h);
  }
  const k = ajar ? 0.3 : 1;
  pen.shape(
    [
      [x - w / 2, -h, 1],
      [x - w / 2 + w * k, -h + (ajar ? 10 : 1), 1],
      [x - w / 2 + w * k, ajar ? 8 : 0, 1],
      [x - w / 2, 0, 1],
    ],
    { fill: "#5b3a49", w: 2.4 },
  );
  if (!ajar) {
    pen.shape(
      crooked(x - w * 0.3, -h * 0.9, x + w * 0.3, -h * 0.56, pen.r, 2),
      {
        fill: "#39483f",
        w: 1.8,
      },
    );
    pen.dot(x + w * 0.36, -h * 0.45, 3.6, "#c1923a");
  }
};

/* ------------------------------------------------------- the four storeys */

const wallpaper = (pen, x0, x1, dark) => {
  const { ctx } = pen;
  const y0 = -PITCH + 22;
  ctx.fillStyle = dark ? "#262a26" : "#33382f";
  ctx.fillRect(x0, y0, x1 - x0, -y0);
  for (let x = x0; x < x1; x += 52) {
    ctx.fillStyle = dark ? "rgba(90,92,70,0.14)" : "rgba(130,128,92,0.17)";
    ctx.fillRect(x + 7, y0, 27, -y0);
    pen.line(
      [
        [x + 7, y0],
        [x + 8, -200],
        [x + 6, 0],
      ],
      { w: 1.3, alpha: 0.5, taper: 0 },
    );
  }
  // wainscot
  pen.shape(box(x0 - 4, -96, x1 + 4, 2), {
    fill: "#392430",
    w: 2.4,
    edge: 0.2,
  });
  for (let x = x0 + 30; x < x1; x += 46)
    pen.line(
      [
        [x, -92],
        [x + 2, -2],
      ],
      { w: 1.6, alpha: 0.8 },
    );
  pen.shape(box(x0 - 4, -104, x1 + 4, -92), { fill: "#52333f", w: 2 });
};

const slab = (pen, x0, x1) => {
  const p = pen.shape(box(x0, 0, x1, 24), { fill: "#4a2d3d", w: 3, edge: 0.2 });
  pen.inside(p, () => {
    for (let i = 0; i < 3; i++)
      pen.line(
        [
          [x0, 6 + i * 6],
          [(x0 + x1) / 2, 8 + i * 6],
          [x1, 5 + i * 6],
        ],
        { w: 1.2, alpha: 0.6, wob: 2 },
      );
  });
};

const bricks = (pen, x0, x1) => {
  const { ctx } = pen;
  ctx.fillStyle = "#241a1e";
  ctx.fillRect(x0, -PITCH, x1 - x0, PITCH + 24);
  let row = 0;
  for (let y = -PITCH; y < 24; y += 17.46) {
    const off = row % 2 ? 0 : 13;
    for (let x = x0 - off; x < x1; x += 26) {
      const a = Math.max(x0, x + 1.4);
      const b = Math.min(x1, x + 24.6);
      if (b - a < 4) continue;
      ctx.fillStyle = ["#5a3a3c", "#4b3035", "#664342", "#523439"][
        Math.floor(pen.r() * 4)
      ];
      ctx.fillRect(a, y + 1.4, b - a, 14.6);
    }
    row += 1;
  }
  for (const x of [x0, x1])
    pen.line(
      [
        [x, -PITCH],
        [x + 1, -PITCH / 2],
        [x, 24],
      ],
      { w: 3.4, taper: 0 },
    );
};

const SEEDS = { office: 3, hall: 8, ninth: 13, party: 21, lobby: 34 };

/** One storey, both wings and the shaft between them. */
const paintStorey = (ctx, kind) => {
  const pen = createPen(ctx, SEEDS[kind]);
  const { r } = pen;
  // the shaft
  ctx.fillStyle = "#120c10";
  ctx.fillRect(-SHAFT, -PITCH, SHAFT * 2, PITCH + 24);
  for (let i = 0; i < 26; i++) {
    const x = -SHAFT + 20 + r() * (SHAFT * 2 - 60);
    const y = -PITCH + r() * PITCH;
    pen.shape(box(x, y, x + 26 + r() * 10, y + 13), {
      fill: "#1e1519",
      w: 1.2,
      again: 0,
      blotch: 0,
    });
  }
  for (const s of [-1, 1]) {
    pen.shape(box(s * 252 - 5, -PITCH - 4, s * 252 + 5, 28), {
      fill: "#3b3a40",
      w: 2,
      edge: 0.2,
    });
    for (let y = -PITCH + 40; y < 0; y += 108)
      pen.shape(box(s * 252 - 12, y, s * 252 + 12, y + 9), {
        fill: "#4a474d",
        w: 1.8,
        again: 0,
      });
  }

  for (const s of [-1, 1]) {
    const a = s < 0 ? -HALF : SHAFT + 26;
    const b = s < 0 ? -SHAFT - 26 : HALF;
    wallpaper(pen, a, b, kind !== "office" && kind !== "lobby");
  }

  if (kind === "office") {
    desk(pen, -640, -430, 74);
    crt(pen, -545, -74, 1.05, true, 1);
    chair(pen, -385, -1);
    picture(pen, -470, -232, 74, 58, 1);
    hangingLamp(pen, -590, -PITCH + 22, -330, false);
    cabinet(pen, 344, 134);
    desk(pen, 440, 650, 74);
    crt(pen, 560, -74, 1.05, true, -1);
    crt(pen, 372, -134, 0.7, false, 1);
    picture(pen, 520, -240, 60, 76, 2);
    hangingLamp(pen, 600, -PITCH + 22, -336, false);
  } else if (kind === "hall") {
    door(pen, -540, 92, 208, false);
    picture(pen, -420, -196, 58, 70, 0);
    hangingLamp(pen, -430, -PITCH + 22, -348, true);
    plant(pen, -368);
    door(pen, 560, 92, 208, false);
    hangingLamp(pen, 430, -PITCH + 22, -340, true);
    picture(pen, 426, -190, 84, 56, 3);
    cabinet(pen, 640, 120);
  } else if (kind === "ninth") {
    // Only one office still has its light on.
    door(pen, -580, 100, 214, true);
    picture(pen, -478, -204, 66, 82, 1);
    picture(pen, -390, -196, 48, 60, 3);
    door(pen, 470, 92, 208, false);
    plant(pen, 580);
    picture(pen, 640, -200, 70, 56, 0);
  } else if (kind === "party") {
    // Bunting, a long table, and too many guests.
    for (const s of [-1, 1]) {
      const a = s * 330;
      const b = s * 716;
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        pts.push([lerp(a, b, t), -352 + 44 * 4 * t * (1 - t) - 8 * s]);
      }
      pen.line(pts, { w: 2.4, color: "#c2352f", taper: 0 });
      for (let i = 1; i < 12; i++) {
        const [x, y] = pts[i];
        pen.shape(
          [
            [x - 13, y - 1, 1],
            [x + 13, y + 1, 1],
            [x + 1, y + 32, 1],
          ],
          {
            fill: ["#8d2a2b", "#c9a65a", "#e8dcbd"][i % 3],
            w: 2,
            again: 0,
          },
        );
      }
    }
  } else {
    // The way out: the big arched window with the moon in it, door open.
    const arch = [
      [-690, 0, 1],
      [-690, -210],
      [-650, -300],
      [-560, -340],
      [-470, -300],
      [-430, -210],
      [-430, 0, 1],
    ];
    const g = ctx.createLinearGradient(0, -340, 0, 0);
    g.addColorStop(0, "#4b5a55");
    g.addColorStop(0.6, "#97946a");
    g.addColorStop(1, "#b9ab74");
    const p = pen.shape(arch, { fill: "#8a8a66", w: 0, edge: 0 });
    pen.inside(p, () => {
      ctx.fillStyle = g;
      ctx.fillRect(-700, -350, 300, 360);
      pen.shape(ellipse(-575, -236, 70, 69, 13), {
        fill: "#f0e6b4",
        w: 2.6,
        edge: 0.14,
      });
      for (const [dx, dy, q] of [
        [-28, -20, 13],
        [24, 8, 17],
        [-12, 34, 9],
      ])
        pen.shape(ellipse(-575 + dx, -236 + dy, q, q * 0.9, 8), {
          fill: "#d3c48a",
          w: 1.4,
          again: 0,
        });
      pen.shape(
        [
          [-710, 10, 1],
          [-710, -70],
          [-640, -98],
          [-560, -64],
          [-480, -92],
          [-410, -60],
          [-410, 10, 1],
        ],
        { fill: "#3d3f38", w: 2.4 },
      );
      pen.line(
        [
          [-470, 0],
          [-462, -80],
          [-480, -150],
          [-452, -196],
        ],
        { w: 7 },
      );
      pen.line(
        [
          [-464, -92],
          [-500, -150],
          [-496, -190],
        ],
        { w: 4 },
      );
    });
    pen.line(arch, { w: 10, color: "#6c4658", taper: 0 });
    pen.line(arch, { w: 3, taper: 0 });
    pen.line(
      [
        [-560, -340],
        [-560, 0],
      ],
      { w: 6, color: "#4a2d3d", taper: 0 },
    );
    picture(pen, -370, -210, 56, 70, 0);
    // the porter's desk on the other side
    desk(pen, 400, 600, 92);
    hangingLamp(pen, 500, -PITCH + 22, -320, true);
    for (let i = 0; i < 12; i++) {
      const x = 412 + (i % 6) * 30;
      const y = -250 + Math.floor(i / 6) * 34;
      pen.shape(crooked(x, y, x + 26, y + 28, r, 1), {
        fill: "#33232b",
        w: 1.8,
        again: 0,
      });
      if (r() > 0.4) pen.dot(x + 13, y + 12, 3, "#c1923a");
    }
    plant(pen, 660);
  }

  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -SHAFT - 27 : SHAFT - 1;
    bricks(pen, x0, x0 + 28);
    // the way into the lift
    slab(pen, s < 0 ? -HALF : SHAFT - 6, s < 0 ? -SHAFT + 6 : HALF);
  }
  // Night in the corners
  for (const s of [-1, 1]) {
    const g = ctx.createLinearGradient(s * HALF, 0, s * 300, 0);
    g.addColorStop(0, "rgba(12,6,12,0.8)");
    g.addColorStop(1, "rgba(12,6,12,0.18)");
    ctx.fillStyle = g;
    ctx.fillRect(s < 0 ? -HALF : 300, -PITCH, HALF - 300, PITCH + 24);
  }
  if (kind === "office")
    for (const [x, y] of [
      [-552, -128],
      [566, -128],
    ]) {
      const g = ctx.createRadialGradient(x, y, 6, x, y, 130);
      g.addColorStop(0, "rgba(140,200,160,0.38)");
      g.addColorStop(1, "rgba(140,200,160,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 130, y - 130, 260, 260);
    }
  if (kind === "ninth") {
    const g = ctx.createRadialGradient(-566, -90, 20, -540, -70, 230);
    g.addColorStop(0, "rgba(240,180,84,0.46)");
    g.addColorStop(1, "rgba(240,180,84,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-HALF, -PITCH, 480, PITCH);
  }
  if (kind === "lobby") {
    const g = ctx.createRadialGradient(-560, -180, 30, -520, -150, 330);
    g.addColorStop(0, "rgba(246,230,170,0.34)");
    g.addColorStop(1, "rgba(246,230,170,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-HALF, -PITCH, 480, PITCH);
  }
  grain(ctx, -HALF, -PITCH, HALF * 2, PITCH + 24, 0.4);
};

/* --------------------------------------------------------------- the lift */

const paintCabBack = (ctx) => {
  const pen = createPen(ctx, 14);
  const { w, h } = CAB;
  const wall = [
    [-w + 3, -h + 4, 1],
    [w + 5, -h - 3, 1],
    [w - 2, 2, 1],
    [-w, 0, 1],
  ];
  const poly = sample(wall, true, 30);
  pen.inside(poly, () => {
    ctx.fillStyle = "#3f564c";
    ctx.fillRect(-w - 10, -h - 10, w * 2 + 20, h + 20);
    for (let i = 0; i < 9; i++) {
      const x = -w + i * 48;
      const sway = (y) => 4 * noise(y * 0.012 + i);
      const l = [];
      const q = [];
      for (let y = -h - 6; y <= -108; y += 24) {
        l.push([x + 9 + sway(y), y]);
        q.unshift([x + 34 + sway(y + 30), y]);
      }
      const band = [...l, ...q];
      pen.shape(band, { fill: "#4f6b5e", w: 0, edge: 0, blotch: 0 });
      pen.line(l, { w: 1.4, alpha: 0.7, taper: 0 });
      pen.line(q, { w: 1.4, alpha: 0.7, taper: 0 });
      // printed suits, half worn away
      for (let k = 0; k < 4; k++) {
        ctx.globalAlpha = 0.16 + pen.r() * 0.22;
        suit(ctx, (i + k) % 4, x + 21, -h + 34 + k * 54, 8, "#a5b59a");
        ctx.globalAlpha = 1;
      }
    }
    // damp stains and a tear
    for (const [x, y, q] of [
      [-190, -300, 60],
      [160, -140, 44],
    ]) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, q);
      g.addColorStop(0, "rgba(20,14,14,0.45)");
      g.addColorStop(1, "rgba(20,14,14,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - q, y - q, q * 2, q * 2);
    }
    pen.shape(
      [
        [136, -h - 4, 1],
        [150, -286],
        [142, -262],
        [166, -244],
        [178, -272],
        [196, -h - 4, 1],
      ],
      { fill: "#1b1417", w: 2, edge: 0 },
    );
    pen.line(
      [
        [138, -h],
        [151, -287],
        [143, -261],
        [167, -242],
        [180, -272],
        [197, -h],
      ],
      { w: 4, color: "#cdbf9b", alpha: 0.8 },
    );
    // wood panels
    pen.shape(box(-w - 6, -112, w + 8, 4), { fill: "#54343f", w: 2.6 });
    for (let i = 0; i < 6; i++) {
      const x = -w + 12 + i * 70;
      const p = pen.shape(crooked(x, -98, x + 58, -16, pen.r, 2), {
        fill: "#613e4a",
        w: 2,
      });
      pen.hatch(p, { angle: 1.52, gap: 8, w: 1.1, alpha: 0.4, len: 30 });
    }
    pen.shape(
      [
        [-w - 6, -124, 1],
        [w + 8, -128, 1],
        [w + 8, -114, 1],
        [-w - 6, -110, 1],
      ],
      { fill: "#6c4658", w: 2.4 },
    );
    pen.stitches(
      [
        [-150, -112],
        [-146, -70],
        [-152, -20],
      ],
      { gap: 12, len: 11, w: 1.8 },
    );
  });
  // brass handrail
  for (const x of [-170, 0, 172])
    pen.shape(box(x - 4, -146, x + 4, -124), { fill: "#8f6a2c", w: 1.8 });
  pen.shape(box(-196, -152, 198, -143), { fill: "#c1923a", w: 2.4, edge: 0.4 });
  // half-moon dial for the floors
  const d = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI;
    d.push([Math.cos(a) * 58, -262 + Math.sin(a) * 52, i % 12 ? 0 : 1]);
  }
  pen.shape(
    [
      [-66, -256, 1],
      ...d.map(([x, y, c]) => [x * 1.13, y - 3, c]),
      [66, -256, 1],
    ],
    { fill: "#8f6a2c", w: 2.8 },
  );
  pen.shape(d, { fill: "#d6c99f", w: 2, edge: 0.3 });
  ctx.fillStyle = "#2a1a1e";
  ctx.font = "400 15px Amarante, Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 9; i++) {
    const a = dialAngle(i);
    const c = Math.cos(a);
    const s = Math.sin(a);
    pen.line(
      [
        [c * 53, -262 + s * 47],
        [c * 47, -262 + s * 42],
      ],
      { w: 1.8, taper: 0 },
    );
    if (i % 3 === 0) ctx.fillText(`${i}`, c * 37, -262 + s * 32);
  }
  // buttons
  pen.shape(crooked(164, -232, 196, -160, pen.r, 1.6), {
    fill: "#9c7a3c",
    w: 2.4,
  });
  for (let i = 0; i < 8; i++)
    pen.dot(173 + (i % 2) * 14, -223 + Math.floor(i / 2) * 14, 4.4, "#2a1c20");
  pen.dot(180, -168, 5.4, "#c2352f");
  grain(ctx, -w - 10, -h - 10, w * 2 + 20, h + 20, 0.45);
};

/** Roof, floor and posts: everything of the lift that is in front of people. */
const paintCabFrame = (ctx) => {
  const pen = createPen(ctx, 27);
  const { w, h } = CAB;
  const iron = "#4a2d3d";
  // posts
  for (const s of [-1, 1]) {
    pen.shape(
      [
        [s * (w - 2), -h - 6, 1],
        [s * (w + 20), -h - 8, 1],
        [s * (w + 17), 14, 1],
        [s * (w - 4), 12, 1],
      ],
      { fill: iron, w: 3, edge: 0.3 },
    );
    pen.line(
      [
        [s * (w + 8), -h],
        [s * (w + 7), 8],
      ],
      { w: 1.5, alpha: 0.6, color: "#8b6076" },
    );
  }
  // floor
  const f = pen.shape(
    [
      [-w - 26, 2, 1],
      [w + 25, -2, 1],
      [w + 20, 26, 1],
      [-w - 21, 27, 1],
    ],
    { fill: "#56343f", w: 3.4 },
  );
  pen.inside(f, () => {
    for (let i = 0; i < 15; i++) {
      const x = -w - 20 + i * 32;
      ctx.fillStyle = i % 2 ? "rgba(232,220,189,0.24)" : "rgba(10,6,10,0.4)";
      ctx.fillRect(x, 0, 32, 10);
    }
  });
  pen.line(
    [
      [-w - 24, 10],
      [w + 22, 8],
    ],
    { w: 2, taper: 0 },
  );
  // roof with a crooked little crown, like a clock case
  pen.shape(
    [
      [-w - 30, -h + 6, 1],
      [-w - 26, -h - 18, 1],
      [-120, -h - 24],
      [-60, -h - 42],
      [0, -h - 58, 1],
      [62, -h - 40],
      [124, -h - 25],
      [w + 28, -h - 20, 1],
      [w + 31, -h + 4, 1],
    ],
    { fill: iron, w: 3.6, edge: 0.3 },
  );
  pen.line(
    [
      [-w - 24, -h - 6],
      [0, -h - 12],
      [w + 24, -h - 8],
    ],
    { w: 2.2, color: "#8b6076", alpha: 0.7 },
  );
  suit(ctx, 1, 0, -h - 29, 12, INK);
  suit(ctx, 1, 0, -h - 29, 9, "#c1923a");
  for (const s of [-1, 1]) pen.dot(s * (w + 4), -h - 7, 4, "#c1923a");
  // the shackle the cable is tied to
  pen.shape(box(-9, -h - 78, 9, -h - 54), { fill: "#55505a", w: 2.6 });
  pen.patch(
    [
      [120, -h - 25, 1],
      [150, -h - 23, 1],
      [152, -h + 2, 1],
      [122, -h, 1],
    ],
    { fill: "#3f5a50", ink2: "#cdbf9b", print: "dots", w: 1.8 },
  );
  pen.stitches(
    [
      [120, -h - 25, 1],
      [150, -h - 23, 1],
      [152, -h + 2, 1],
      [122, -h, 1],
    ],
    { closed: true, gap: 8, len: 7, w: 1.3, holes: false },
  );
};

/** Angle of a floor on the dial. Below the ground floor there is no number. */
export const dialAngle = (floor) =>
  Math.PI + clamp((floor + 0.75) / 10.5, 0, 1) * Math.PI;

/** The gate of the lift, folded or stretched: `open` 0 shut, 1 open. */
export const drawGate = (ctx, side, open) => {
  const x = side * (CAB.w + 8);
  const top = -CAB.h + 6;
  const h = CAB.h - 6;
  const n = 7;
  const drop = h * (1 - open * 0.86);
  ctx.save();
  ctx.lineCap = "round";
  for (let p = 0; p < 2; p++) {
    ctx.strokeStyle = p ? "#a87a2e" : INK;
    ctx.lineWidth = p ? 2.6 : 6;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const y0 = top + (drop * i) / n;
      const y1 = top + (drop * (i + 1)) / n;
      ctx.moveTo(x - 8, y0);
      ctx.lineTo(x + 8, y1);
      ctx.moveTo(x + 8, y0);
      ctx.lineTo(x - 8, y1);
    }
    ctx.stroke();
  }
  ctx.restore();
};

/* --------------------------------------------------------------- the cake */

/** The insert shot: the cake from above, in its box. Text is added live. */
const paintCake = (ctx) => {
  const pen = createPen(ctx, 45);
  const { r } = pen;
  const g = ctx.createRadialGradient(0, 0, 60, 0, 0, 420);
  g.addColorStop(0, "#5e3d45");
  g.addColorStop(1, "#1d1318");
  ctx.fillStyle = g;
  ctx.fillRect(-420, -260, 840, 520);
  const p = pen.shape(
    [
      [-262, -186, 1],
      [258, -192, 1],
      [268, 188, 1],
      [-266, 192, 1],
    ],
    { fill: "#cfc4a6", w: 4, edge: 0.14 },
  );
  pen.hatch(p, { angle: 0.7, gap: 13, w: 1.4, alpha: 0.24, len: 60 });
  // open flaps
  pen.shape(
    [
      [-262, -186, 1],
      [258, -192, 1],
      [286, -250, 1],
      [-288, -248, 1],
    ],
    { fill: "#b5a987", w: 3.4 },
  );
  // paper lace
  const lace = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    const q = i % 2 ? 1 : 1.07;
    lace.push([Math.cos(a) * 224 * q, Math.sin(a) * 158 * q]);
  }
  pen.shape(lace, { fill: "#efe8d6", w: 2, edge: 0.05 });
  pen.shape(ellipse(0, 6, 196, 134, 16), { fill: "#8a4f2a", w: 3.4 });
  pen.shape(ellipse(0, -3, 190, 128, 16), {
    fill: "#f6ecd2",
    w: 3,
    edge: 0.05,
  });
  // piped border and little carrots
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * TAU;
    pen.shape(
      ellipse(Math.cos(a) * 176, -3 + Math.sin(a) * 115, 12, 9.5, 7, a),
      { fill: "#f4ecd8", w: 1.7, again: 0, edge: 0.24 },
    );
  }
  for (let i = 0; i < 5; i++) {
    const a = 0.45 + i * 0.52;
    const x = Math.cos(a) * 138;
    const y = Math.sin(a) * 84;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + 0.6 + r() * 0.5);
    pen.shape(
      [
        [-13, -5, 1],
        [15, 0, 1],
        [-13, 5, 1],
      ],
      { fill: "#cf6b2c", w: 1.8, again: 0 },
    );
    for (const q of [-0.5, 0, 0.5])
      pen.line(
        [
          [-13, 0],
          [-23, q * 14],
        ],
        { w: 2.8, color: "#4a6b45" },
      );
    ctx.restore();
  }
  // his hands, holding the box out for you to see
  for (const q of [-1, 1]) {
    ctx.save();
    ctx.translate(q * 268, 84);
    ctx.scale(q, 1);
    ctx.rotate(-0.12);
    pen.shape(
      [
        [170, -62, 1],
        [66, -44],
        [58, 50],
        [170, 74, 1],
      ],
      { fill: "#57504c", w: 3.6, edge: 0.3 },
    );
    pen.shape(
      [
        [82, -36, 1],
        [44, -34],
        [14, -26],
        [-20, -34],
        [-40, -30],
        [-38, -20],
        [-14, -12],
        [8, 4],
        [10, 34],
        [40, 44],
        [82, 40, 1],
      ],
      { fill: "#c9c0a4", w: 3.2, edge: 0.24 },
    );
    pen.shape(
      [
        [-39, -30],
        [-26, -32],
        [-22, -25],
        [-36, -21],
      ],
      { fill: "#e6dec6", w: 1.8, again: 0 },
    );
    for (let i = 0; i < 3; i++)
      pen.line(
        [
          [14, 6 + i * 11],
          [30, 4 + i * 12],
          [44, 6 + i * 11],
        ],
        { w: 1.8 },
      );
    pen.shape(
      [
        [74, -46, 1],
        [94, -50, 1],
        [94, 56, 1],
        [74, 50, 1],
      ],
      { fill: "#d8ceb2", w: 2.8 },
    );
    ctx.restore();
  }
  grain(ctx, -420, -260, 840, 520, 0.4);
};

/* ------------------------------------------------------------ everything */

export const createSet = (scale) => {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const res = Math.min(dpr * scale * 1.15, 2.1);
  const near = Math.min(3, dpr * scale * 1.9);
  const painted = {};
  const storey = (kind) => {
    painted[kind] ??= makeSprite(
      HALF * 2,
      PITCH + 28,
      HALF,
      PITCH,
      res,
      (ctx) => paintStorey(ctx, kind),
    );
    return painted[kind];
  };
  const cake = () => {
    painted.cake ??= makeSprite(
      840,
      520,
      420,
      260,
      dpr * Math.min(1.3, scale * 1.3),
      paintCake,
    );
    return painted.cake;
  };
  // What the talk may show later, soonest first
  const later = [
    cake,
    () => storey("lobby"),
    () => storey("party"),
    () => storey("ninth"),
  ];
  return {
    storey,
    cake,
    back: makeSprite(470, 360, 235, 346, near, paintCabBack),
    frame: makeSprite(530, 450, 265, 412, near, paintCabFrame),
    /** Paints one picture ahead of time, so that no ride or cut has to wait. */
    prepare() {
      later.shift()?.();
    },
  };
};
