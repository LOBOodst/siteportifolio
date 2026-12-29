import { createPen, ellipse } from "../ink";
import { NIGHT as C, paintLetter } from "../room";

/* What comes down the pipe. Each piece is drawn around (0, 0), about 92 x 58. */

const slab = (pen, fill, w = 46, h = 29, more = {}) => {
  const { ctx } = pen;
  const o = () => (pen.r() - 0.5) * 5;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.55)";
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 5;
  const poly = pen.shape(
    [
      [-w + o(), -h + o(), 1],
      [w + o(), -h + o(), 1],
      [w + o(), h + o(), 1],
      [-w + o(), h + o(), 1],
    ],
    { fill, w: 2.8, edge: 0.26, ...more },
  );
  ctx.restore();
  return poly;
};

const scribble = (pen, x, y, w) => {
  const l = [];
  for (let i = 0; i <= w / 5; i++)
    l.push([x + i * 5, y + (i % 2 ? -2.6 : 2.2) * (0.5 + pen.r())]);
  pen.line(l, { w: 1.7, color: "#3a2c2e", alpha: 0.85, taper: 0.1, wob: 0.5 });
};

/** The front: somebody's handwriting and a stamp. */
const addressed = (ctx) => {
  const pen = createPen(ctx, 61);
  slab(pen, "#ddcfab");
  scribble(pen, -30, 2, 38);
  scribble(pen, -24, 12, 44);
  scribble(pen, -14, 21, 24);
  const s = pen.shape(
    [
      [20, -23, 1],
      [38, -24, 1],
      [39, -3, 1],
      [21, -2, 1],
    ],
    { fill: "#36564e", w: 1.8, again: 0 },
  );
  pen.inside(s, () => {
    pen.dot(31, -15, 5, C.moon);
    pen.dot(33.5, -16, 4.4, "#36564e");
  });
  for (const r of [9, 6])
    pen.line(ellipse(16, -12, r, r, 9), {
      w: 1.2,
      closed: true,
      color: C.blood,
      alpha: 0.75,
    });
  for (const y of [-16, -12, -8])
    pen.line(
      [
        [-10, y],
        [-2, y - 2],
        [7, y],
      ],
      { w: 1.1, color: C.blood, alpha: 0.7 },
    );
};

/** A dark one with a gold seal, for serious news. */
const formal = (ctx) => {
  const pen = createPen(ctx, 62);
  slab(pen, "#5b3444");
  pen.line(
    [
      [-44, 28],
      [-8, -1],
      [45, 27],
    ],
    { w: 1.8, taper: 0.1 },
  );
  pen.shape(
    [
      [-46, -28, 1],
      [1, 12, 1],
      [46, -28, 1],
    ],
    { fill: "#6d4152", w: 2.6, edge: 0.3 },
  );
  pen.shape(ellipse(1, 8, 11, 10.5, 9), { fill: C.mustard, w: 2.2 });
  pen.line(ellipse(1, 8, 5.6, 5.4, 8), {
    w: 1.5,
    closed: true,
    color: "#7a5a2a",
  });
};

/** A postcard from somewhere with a sea. */
const postcard = (ctx) => {
  const pen = createPen(ctx, 63);
  slab(pen, "#efe5c8", 44, 30);
  const p = pen.shape(
    [
      [-38, -24, 1],
      [38, -25, 1],
      [38, 23, 1],
      [-38, 24, 1],
    ],
    { fill: "#25404a", w: 1.8, again: 0, blotch: 0.1 },
  );
  pen.inside(p, () => {
    pen.dot(17, -10, 8, C.moon);
    pen.shape(
      [
        [-44, 8],
        [-20, -9],
        [-4, 3],
        [16, -2],
        [44, 9],
        [44, 30, 1],
        [-44, 30, 1],
      ],
      { fill: "#17262c", w: 1.8, blotch: 0 },
    );
    for (let i = 0; i < 4; i++)
      pen.line(
        [
          [4 + i * 4, 9 + i * 4],
          [16 + i, 8 + i * 4],
          [30 - i * 2, 9 + i * 4],
        ],
        { w: 1.6, color: C.moon, alpha: 0.7 - i * 0.12 },
      );
  });
};

/** Folded in four and tied with the red thread. */
const tied = (ctx) => {
  const pen = createPen(ctx, 64);
  slab(pen, "#cdbb90", 38, 29);
  for (const l of [
    [
      [-37, -8],
      [0, -10],
      [38, -7],
    ],
    [
      [-37, 11],
      [2, 9],
      [38, 12],
    ],
  ])
    pen.line(l, { w: 1.5, alpha: 0.6 });
  const red = { w: 2.6, color: "#b9352f", taper: 0, wob: 0.8 };
  for (const l of [
    [
      [-38, 1],
      [0, 0],
      [39, 2],
    ],
    [
      [-3, -30],
      [-1, 0],
      [-3, 30],
    ],
  ]) {
    pen.line(l, { ...red, w: 4.4, color: "#1a0d10" });
    pen.line(l, red);
  }
  for (const d of [-1, 1]) {
    const loop = [
      [-1, 0],
      [d * 9, -12],
      [d * 17, -5],
      [d * 9, 2],
      [-1, 0],
    ];
    pen.line(loop, { ...red, w: 4, color: "#1a0d10" });
    pen.line(loop, { ...red, w: 2.2 });
  }
};

/** Striped all round, from far away. */
const airmail = (ctx) => {
  const pen = createPen(ctx, 65);
  const p = slab(pen, "#e6e0cf");
  pen.inside(p, () => {
    for (let i = -8; i < 9; i++)
      for (const y of [-29, 24]) {
        const c = i % 2 ? "#2f5a58" : C.blood;
        const x = i * 8;
        pen.shape(
          [
            [x, y, 1],
            [x + 5, y, 1],
            [x + 2, y + 6, 1],
            [x - 3, y + 6, 1],
          ],
          { fill: c, w: 0, blotch: 0, edge: 0 },
        );
      }
  });
  scribble(pen, -28, -4, 34);
  scribble(pen, -28, 8, 46);
  pen.shape(ellipse(28, -9, 8, 9, 8), { fill: C.mustard, w: 1.8, again: 0 });
};

const MAIL = [
  (ctx) => paintLetter(ctx, false),
  addressed,
  formal,
  postcard,
  tied,
  airmail,
];
export const MAIL_KINDS = MAIL.length;
export const MAIL_BOX = { w: 130, h: 100 };
/** Half sizes that things bump into: smaller than the drawing, so it overlaps. */
export const MAIL_BODY = [37, 20];

export const mailSprites = (res) =>
  MAIL.map((draw) => {
    const c = document.createElement("canvas");
    c.width = Math.ceil(MAIL_BOX.w * res);
    c.height = Math.ceil(MAIL_BOX.h * res);
    const ctx = c.getContext("2d");
    ctx.scale(res, res);
    ctx.translate(MAIL_BOX.w / 2, MAIL_BOX.h / 2);
    draw(ctx);
    return c;
  });
