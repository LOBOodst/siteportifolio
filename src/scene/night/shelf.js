import { lerp, noise, TAU } from "../math";
import { suitPath } from "../shapes";
import { EMBLEMS } from "./emblems";
import { createPen, ellipse, grain, INK, sample, trace } from "./ink";
import { NIGHT as C } from "./room";

/*
  The games shelf: cloth-bound boxes, the plank they stand on, and the box that
  lies open on top of it. Everything is painted once per size; the page moves
  the finished pieces.
*/

/**
 * One entry per game on the shelf. `w` and `h` are the front of the box in
 * shelf units (1 unit = 1px at full width), `lean` its resting angle in
 * degrees, `label` the shape of the title's label and `at` where it sits;
 * `emblem` scales the drawing on the front.
 * `shot` is the size of the picture shown, so nothing jumps while it loads.
 */
export const BOXES = {
  gravebloom: {
    w: 142,
    h: 236,
    lean: -1.6,
    cloth: "#584872",
    dark: "#33284a",
    thread: C.bone,
    label: "torn",
    at: "bottom",
    title: 40,
    emblem: 1.12,
    shot: [1600, 900],
  },
  "tactical-rpg": {
    w: 158,
    h: 198,
    lean: 1.4,
    cloth: "#33566a",
    dark: "#1c3442",
    thread: C.mustard,
    label: "sewn",
    at: "top",
    title: 74,
    emblem: 1.12,
    shot: [1600, 1181],
  },
  "garage-war": {
    w: 146,
    h: 222,
    lean: -0.5,
    cloth: C.blood,
    dark: C.bloodDark,
    thread: C.bone,
    label: "torn",
    at: "bottom",
    title: 70,
    emblem: 1.06,
    shot: [1600, 900],
  },
  "pop-some-eyes": {
    w: 146,
    h: 206,
    lean: -1.9,
    cloth: "#6b6f31",
    dark: "#3c3f1a",
    thread: C.bone,
    label: "sewn",
    at: "top",
    title: 50,
    emblem: 1.08,
    shot: [1280, 720],
  },
  "space-shooter-pro": {
    w: 128,
    h: 250,
    lean: 2.1,
    cloth: "#27283f",
    dark: "#15162a",
    thread: C.mustard,
    label: null,
    at: "top",
    title: 56,
    emblem: 1.36,
    shot: [1026, 1024],
  },
  "unreal-playground": {
    w: 166,
    h: 186,
    lean: -1.1,
    cloth: "#94805a",
    dark: "#5c4c30",
    thread: C.bloodDark,
    label: "sewn",
    at: "bottom",
    title: 64,
    emblem: 1.08,
    shot: [1280, 720],
  },
  "elevator-talks": {
    w: 136,
    h: 228,
    lean: 1.7,
    cloth: "#345a4b",
    dark: "#1c382e",
    thread: C.mustard,
    label: "torn",
    at: "bottom",
    title: 48,
    emblem: 1.1,
    shot: [1600, 900],
  },
};
const PLAIN = {
  w: 140,
  h: 210,
  lean: 0.8,
  cloth: C.wood,
  dark: C.woodDark,
  thread: C.bone,
  label: "torn",
  at: "bottom",
  title: 66,
  emblem: 1,
  shot: [1600, 900],
};
export const boxOf = (id) => BOXES[id] || PLAIN;

/** Room the box canvas needs around the front of the box. */
export const BOX_PAD = 16;

/** Woven cloth: threads both ways, some of them pulled. */
const weave = (ctx, pen, w, h, alpha = 1) => {
  ctx.save();
  ctx.lineWidth = 0.8;
  for (let y = 0; y < h; y += 2.6) {
    ctx.strokeStyle = pen.r() < 0.5 ? "#ffeccb" : "#0b0508";
    ctx.globalAlpha = (0.05 + pen.r() * 0.09) * alpha;
    ctx.beginPath();
    ctx.moveTo(-4, y);
    ctx.quadraticCurveTo(w / 2, y + (pen.r() - 0.5) * 4, w + 4, y);
    ctx.stroke();
  }
  for (let x = 0; x < w; x += 2.6) {
    ctx.strokeStyle = pen.r() < 0.5 ? "#ffeccb" : "#0b0508";
    ctx.globalAlpha = (0.05 + pen.r() * 0.09) * alpha;
    ctx.beginPath();
    ctx.moveTo(x, -4);
    ctx.quadraticCurveTo(x + (pen.r() - 0.5) * 4, h / 2, x, h + 4);
    ctx.stroke();
  }
  ctx.restore();
};

/** A wobbly rectangle, corners `j` out of true. */
const quad = (pen, x, y, w, h, j = 3) => {
  const o = () => (pen.r() - 0.5) * j;
  return [
    [x + o(), y + o(), 1],
    [x + w / 2, y + o() * 0.6],
    [x + w + o(), y + o(), 1],
    [x + w + o() * 0.6, y + h / 2],
    [x + w + o(), y + h + o(), 1],
    [x + w / 2, y + h + o() * 0.6],
    [x + o(), y + h + o(), 1],
    [x + o() * 0.6, y + h / 2],
  ];
};

/** Paper torn off by hand: a rectangle with a nervous edge. */
const torn = (pen, x, y, w, h, bite = 2.6) => {
  const pts = [];
  const side = (ax, ay, bx, by, nx, ny) => {
    const n = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / 11));
    for (let i = 0; i < n; i++) {
      const d = (pen.r() - 0.4) * bite * (i ? 1 : 0.3);
      const t = i / n;
      pts.push([lerp(ax, bx, t) + nx * d, lerp(ay, by, t) + ny * d, 1]);
    }
  };
  side(x, y, x + w, y, 0, 1);
  side(x + w, y, x + w, y + h, -1, 0);
  side(x + w, y + h, x, y + h, 0, -1);
  side(x, y + h, x, y, 1, 0);
  return pts;
};

const seedOf = (id) => {
  let n = 7;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 9973;
  return n;
};

/** A closed box, front towards you, standing on y = h. */
export const paintBox = (ctx, w, h, id) => {
  const B = boxOf(id);
  const pen = createPen(ctx, seedOf(id));
  const k = w / B.w;
  ctx.save();
  // The side we can see: boxes stand a little turned
  const s = 13 * k;
  pen.shape(
    [
      [0, 3 * k, 1],
      [s, 0, 1],
      [s, h, 1],
      [0, h - 3 * k, 1],
    ],
    { fill: B.dark, w: 2.4, blotch: 0.05 },
  );
  pen.stitches(
    [
      [s * 0.52, 12 * k],
      [s * 0.52, h - 12 * k],
    ],
    { gap: 15 * k, len: 8 * k, w: 1.5, color: B.thread, slant: 0 },
  );
  const front = quad(pen, s, 0, w - s, h, 3.4);
  const poly = pen.shape(front, { fill: B.cloth, w: 3, edge: 0.42 });
  pen.inside(poly, () => {
    ctx.save();
    ctx.translate(s, 0);
    weave(ctx, pen, w - s, h);
    ctx.restore();
    // Rubbed corners show the board underneath
    for (const [cx, cy, r] of [
      [s, 0, 17],
      [w, 0, 14],
      [w, h, 20],
      [s, h, 13],
    ]) {
      const c = pen.shape(ellipse(cx, cy, r * k, r * 0.8 * k, 7, pen.r() * 2), {
        fill: B.dark,
        w: 1.6,
        again: 0,
        blotch: 0,
        edge: 0.2,
      });
      pen.hatch(c, { gap: 4, len: 8, alpha: 0.5, w: 1 });
    }
  });
  // Hem
  const m = 8 * k;
  pen.stitches(
    [
      [s + m, m, 1],
      [w - m, m, 1],
      [w - m, h - m, 1],
      [s + m, h - m, 1],
      [s + m, m, 1],
    ],
    {
      gap: 9.5 * k,
      len: 6,
      w: 1.5,
      color: B.thread,
      slant: 1.45,
      holes: false,
    },
  );

  // Label
  const top = B.at === "top";
  const lx = s + 13 * k;
  const lw = w - s - 26 * k;
  const lh = B.title * k;
  const ly = top ? 17 * k : h - lh - 17 * k;
  if (B.label === "torn") {
    pen.shape(torn(pen, lx, ly, lw, lh), {
      fill: C.bone,
      w: 1.8,
      again: 0,
      edge: 0.12,
      blotch: 0.09,
    });
  } else if (B.label === "sewn") {
    pen.shape(quad(pen, lx, ly, lw, lh, 5), {
      fill: C.bone,
      w: 1.9,
      edge: 0.12,
      blotch: 0.09,
    });
    for (const x of [lx + 1, lx + lw - 1])
      pen.stitches(
        [
          [x, ly + 5],
          [x, ly + lh - 5],
        ],
        { gap: 10 * k, len: 10 * k, w: 1.7, color: "#c2352f", slant: 0.2 },
      );
  }

  // Emblem in what is left
  const ey0 = top ? ly + lh + 5 * k : 18 * k;
  const ey1 = top ? h - 16 * k : ly - 5 * k;
  const size = Math.min(w - s - 26 * k, ey1 - ey0) * B.emblem;
  const draw = EMBLEMS[id];
  if (draw) {
    ctx.save();
    ctx.translate((s + w) / 2, (ey0 + ey1) / 2);
    ctx.scale(size / 100, size / 100);
    draw(pen);
    ctx.restore();
  }

  // Lamplight comes from above and to the left
  pen.inside(poly, () => {
    const g = ctx.createLinearGradient(s, 0, w, h);
    g.addColorStop(0, "rgba(255,226,160,.17)");
    g.addColorStop(0.4, "rgba(255,226,160,0)");
    g.addColorStop(1, "rgba(6,2,8,.42)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Dust gathers along the top edge
    for (let i = 0; i < 150; i++) {
      const y = 1 + pen.r() ** 4 * 15;
      ctx.globalAlpha = 0.25 + pen.r() * 0.5;
      pen.dot(lerp(s, w, pen.r()), y, 0.3 + pen.r() * 0.6, "#cbbfa4");
    }
    ctx.globalAlpha = 1;
    grain(ctx, 0, 0, w, h, 0.45);
  });
  ctx.restore();
};

/* ------------------------------------------------------------- furniture */

/** How far the lower plank hangs down at `u` (0..1): it was never level. */
export const plankDrop = (u, wide) =>
  wide ? 6 * Math.sin(Math.PI * u) + (u - 0.5) * 7 : 0;

const plank = (pen, x0, x1, y, th, drop, fill, seed) => {
  const top = [];
  const low = [];
  const n = Math.max(6, Math.round((x1 - x0) / 90));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = lerp(x0, x1, u);
    top.push([x, y + drop(u), i === 0 || i === n ? 1 : 0]);
    low.unshift([
      x + noise(seed + i) * 2,
      y + drop(u) + th + noise(seed + i * 1.7) * 3,
      i === 0 || i === n ? 1 : 0,
    ]);
  }
  const { ctx } = pen;
  const poly = pen.shape([...top, ...low], { fill, w: 3.2, blotch: 0.1 });
  pen.inside(poly, () => {
    for (let i = 0; i < (x1 - x0) / 26; i++) {
      const x = lerp(x0, x1, pen.r());
      const yy = y + 6 + pen.r() * (th - 8);
      const l = 40 + pen.r() * 120;
      const d = drop((x - x0) / (x1 - x0));
      pen.line(
        [
          [x - l, yy + d],
          [x, yy + d + 1.5 * noise(i)],
          [x + l, yy + d],
        ],
        { w: 1.3, alpha: 0.55, color: i % 4 ? INK : "#a07a80", wob: 1.4 },
      );
    }
    // Knots
    for (let i = 0; i < (x1 - x0) / 330; i++) {
      const x = lerp(x0 + 40, x1 - 40, pen.r());
      const yy = y + th / 2 + drop((x - x0) / (x1 - x0));
      for (const q of [7, 4])
        pen.line(ellipse(x, yy, q * 1.7, q * 0.7, 8), {
          w: 1.3,
          closed: true,
          alpha: 0.8,
        });
    }
    ctx.globalAlpha = 1;
  });
  // Lit edge
  pen.line(
    top.map(([x, yy]) => [x, yy + 3.4]),
    { w: 1.5, color: "#b58b90", alpha: 0.7, taper: 0.02, step: 20 },
  );
  return top;
};

/** A leg that has been carrying boxes for too long. */
const leg = (pen, x, y0, y1, side, k = 1) => {
  const h = y1 - y0;
  pen.shape(
    [
      [x - 15 * k, y0, 1],
      [x + 15 * k, y0, 1],
      [x + (11 + side * 6) * k, y0 + h * 0.3],
      [x + (5 + side * 14) * k, y0 + h * 0.62],
      [x + (9 + side * 9) * k, y1 - 5],
      [x + (13 + side * 14) * k, y1, 1],
      [x + (-9 + side * 14) * k, y1, 1],
      [x + (-6 + side * 8) * k, y1 - 8],
      [x + (-8 + side * 13) * k, y0 + h * 0.6],
      [x + (-12 + side * 4) * k, y0 + h * 0.28],
    ],
    { fill: C.wood, w: 3 },
  );
  pen.line(
    [
      [x + (side * 5 - 3) * k, y0 + 8],
      [x + (side * 13 - 3) * k, y0 + h * 0.6],
      [x + (side * 9 - 1) * k, y1 - 8],
    ],
    { w: 1.4, color: "#8c6472", alpha: 0.7 },
  );
};

const bracket = (pen, x, y) => {
  pen.shape(
    [
      [x - 17, y, 1],
      [x + 17, y, 1],
      [x + 15, y + 9],
      [x + 5, y + 17],
      [x + 9, y + 27],
      [x + 4, y + 38, 1],
      [x - 4, y + 44, 1],
      [x - 8, y + 30],
      [x - 6, y + 17],
      [x - 15, y + 9],
    ],
    { fill: C.wood, w: 3 },
  );
  pen.dot(x - 1, y + 30, 2.6);
  pen.dot(x - 1.8, y + 29.2, 1.1, C.boneDim);
};

/**
 * The shelf itself. Boxes stand on y = `floor` (plus plankDrop); the upper
 * plank starts at y = `upper` and the feet reach y = `ground`.
 */
export const paintShelf = (ctx, w, { upper, floor, ground, wide }) => {
  const pen = createPen(ctx, 77);
  const TH = 24;
  const inX = wide ? 34 : -20;
  const drop = (u) => plankDrop(u, wide);

  // Shadow on the floor
  if (wide) {
    ctx.save();
    ctx.translate(w / 2, ground - 2);
    ctx.scale(w / 2, 15);
    const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 1);
    g.addColorStop(0, "rgba(5,2,4,.85)");
    g.addColorStop(1, "rgba(5,2,4,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // Boards at the back, one of them loose
  const by0 = upper + TH - 4;
  const by1 = floor + 10;
  ctx.fillStyle = "#130c11";
  ctx.fillRect(inX, by0, w - inX * 2, by1 - by0);
  let x = inX;
  let i = 0;
  while (x < w - inX) {
    const bw = Math.min(58 + pen.r() * 46, w - inX - x + 2);
    const slip = i % 5 === 3 ? 7 : 0;
    pen.shape(
      [
        [x + 1, by0 - 4, 1],
        [x + bw - 1, by0 - 4, 1],
        [x + bw - 1 + slip, by1 + 6, 1],
        [x + 1 + slip, by1 + 6, 1],
      ],
      { fill: i % 2 ? "#2a1a25" : "#24161f", w: 2.2, edge: 0.5, again: 0.2 },
    );
    pen.line(
      [
        [x + bw * 0.4, by0 + 10],
        [x + bw * 0.36, (by0 + by1) / 2],
        [x + bw * 0.44, by1 - 12],
      ],
      { w: 1.2, alpha: 0.6, color: "#3f2a37" },
    );
    pen.dot(x + bw / 2, by0 + 13, 1.9, "#0b0609");
    x += bw;
    i++;
  }
  // A split board, sewn shut
  const cx = w * (wide ? 0.29 : 0.16);
  const cy = by0 + (by1 - by0) * 0.26;
  pen.line(
    [
      [cx - 4, cy - 34],
      [cx + 5, cy - 6, 1],
      [cx - 3, cy + 12, 1],
      [cx + 4, cy + 46],
    ],
    { w: 3 },
  );
  pen.stitches(
    [
      [cx, cy - 26],
      [cx, cy + 40],
    ],
    { gap: 12, len: 17, w: 1.9, color: "#c2352f" },
  );
  // Shade inside, under the upper plank and in the corners
  const sh = ctx.createLinearGradient(0, by0, 0, by1);
  sh.addColorStop(0, "rgba(5,2,5,.82)");
  sh.addColorStop(0.3, "rgba(5,2,5,.28)");
  sh.addColorStop(1, "rgba(5,2,5,.5)");
  ctx.fillStyle = sh;
  ctx.fillRect(inX, by0, w - inX * 2, by1 - by0);
  const gl = ctx.createRadialGradient(
    w * 0.46,
    floor - 60,
    20,
    w * 0.46,
    floor - 60,
    w * 0.44,
  );
  gl.addColorStop(0, "rgba(226,160,74,.2)");
  gl.addColorStop(1, "rgba(226,160,74,0)");
  ctx.fillStyle = gl;
  ctx.fillRect(inX, by0, w - inX * 2, by1 - by0);

  if (wide) {
    // Posts behind the boxes, turned by somebody in a hurry
    for (const [px, side] of [
      [inX + 6, -1],
      [w - inX - 6, 1],
    ]) {
      const l = [];
      const r = [];
      const n = 7;
      for (let q = 0; q <= n; q++) {
        const y = lerp(by0 - 6, floor + 8, q / n);
        const bulge = 9 + (q % 2 ? 4.5 : 0) + noise(q * 2.3 + side) * 2;
        const off = Math.sin(q * 0.9) * 4 * side;
        l.push([px - bulge + off, y]);
        r.unshift([px + bulge + off, y]);
      }
      pen.shape([...l, ...r], { fill: C.wood, w: 3 });
      for (let q = 1; q < n; q += 2) {
        const y = lerp(by0 - 6, floor + 8, q / n);
        const off = Math.sin(q * 0.9) * 4 * side;
        pen.line(
          [
            [px - 13 + off, y],
            [px + off, y + 4],
            [px + 13 + off, y],
          ],
          { w: 1.8 },
        );
      }
    }
    leg(pen, 78, floor + TH - 4, ground, -1);
    leg(pen, w - 82, floor + TH - 2, ground, 1);
    leg(pen, w * 0.52, floor + TH + 2, ground, 0.35, 0.8);
  } else {
    // On a phone it hangs on the wall
    bracket(pen, 44, floor + TH - 4);
    bracket(pen, w - 46, floor + TH - 4);
  }

  const over = wide ? 2 : -14;
  plank(pen, over, w - over, floor, TH + 2, drop, C.woodLight, 3);
  plank(pen, over, w - over, upper, TH, (u) => drop(u) * -0.35, C.woodLight, 9);

  // Repairs on the lower plank
  if (wide) {
    const rx = w * 0.3;
    const ry = floor + drop(0.3);
    pen.patch(
      [
        [rx, ry + 2, 1],
        [rx + 62, ry + 3, 1],
        [rx + 58, ry + TH + 9, 1],
        [rx + 28, ry + TH + 4],
        [rx - 3, ry + TH + 11, 1],
      ],
      { fill: "#3d5a50", ink2: C.bone, print: "plaid" },
    );
    for (const px of [rx + 1, rx + 59])
      pen.stitches(
        [
          [px, ry + 4],
          [px, ry + TH + 6],
        ],
        { gap: 8, len: 9, w: 1.6 },
      );
  }

  // Dust along the plank
  for (let q = 0; q < w / 1.6; q++) {
    const dx = lerp(over + 8, w - over - 8, pen.r());
    // Thicker towards the ends, where no box has stood for a while
    const thick = Math.abs(dx / w - 0.5) > 0.39;
    if (!thick && pen.r() < 0.4) continue;
    ctx.globalAlpha = 0.3 + pen.r() * 0.5;
    pen.dot(
      dx,
      floor + drop(dx / w) - (thick ? 2.4 : 1) + pen.r() * 3.6,
      0.5 + pen.r() * (thick ? 1 : 0.7),
      "#b7aa90",
    );
  }
  ctx.globalAlpha = 1;
  grain(ctx, 0, upper, w, ground - upper, 0.4);
};

/* --------------------------------------------------------- the open box */

const RIM = 20;

/** The deep half of an open box; the picture lies in it. */
export const paintTray = (ctx, w, h, id, stacked) => {
  const B = boxOf(id);
  const pen = createPen(ctx, seedOf(id) + 3);
  const outer = pen.shape(quad(pen, 0, 0, w, h, 6), {
    fill: B.cloth,
    w: 3.4,
    edge: 0.3,
  });
  pen.inside(outer, () => weave(ctx, pen, w, h));
  pen.stitches(
    [
      [9, 9, 1],
      [w - 9, 9, 1],
      [w - 9, h - 9, 1],
      [9, h - 9, 1],
      [9, 9, 1],
    ],
    { gap: 12, len: 7, w: 1.6, color: B.thread, slant: 1.45, holes: false },
  );
  // Lining
  const inn = quad(pen, RIM, RIM, w - RIM * 2, h - RIM * 2, 4);
  const inner = pen.shape(inn, { fill: "#160f14", w: 3, blotch: 0 });
  pen.inside(inner, () => {
    // Printed paper on the inside of the lid: suits, nearly rubbed off
    ctx.fillStyle = B.dark;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = B.cloth;
    let row = 0;
    for (let y = RIM + 14; y < h; y += 27, row++)
      for (let x = RIM + (row % 2 ? 30 : 12); x < w; x += 37) {
        ctx.globalAlpha = 0.32 + 0.24 * noise(x * 0.02 + y * 0.013);
        ctx.beginPath();
        suitPath(ctx, row + Math.round(x / 37), x, y, 6.5);
        ctx.fill();
      }
    ctx.globalAlpha = 1;
    // It is deep: the walls throw shade on it
    for (const [gx, gy, gx2, gy2] of [
      [0, RIM, 0, RIM + 34],
      [RIM, 0, RIM + 26, 0],
      [w - RIM, 0, w - RIM - 14, 0],
    ]) {
      const g = ctx.createLinearGradient(gx, gy, gx2, gy2);
      g.addColorStop(0, "rgba(4,1,4,.75)");
      g.addColorStop(1, "rgba(4,1,4,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  });
  // Mitred corners of the rim
  for (const [a, b, c, d] of [
    [1, 1, RIM, RIM],
    [w - 1, 1, w - RIM, RIM],
    [w - 1, h - 1, w - RIM, h - RIM],
    [1, h - 1, RIM, h - RIM],
  ])
    pen.line(
      [
        [a, b],
        [c, d],
      ],
      { w: 2, taper: 0.05, alpha: 0.8 },
    );
  // One corner gave up long ago
  const [px, py] = stacked ? [w - 58, -5] : [-5, h - 66];
  pen.patch(
    stacked
      ? [
          [px, py, 1],
          [px + 48, py + 1, 1],
          [px + 46, py + 30, 1],
          [px - 3, py + 28, 1],
        ]
      : [
          [px, py, 1],
          [px + 31, py - 3, 1],
          [px + 30, py + 46, 1],
          [px + 2, py + 49, 1],
        ],
    { fill: C.mustard, ink2: "#6d3a22", print: "stripe" },
  );
  pen.stitches(
    stacked
      ? [
          [px + 2, py + 29],
          [px + 46, py + 30],
        ]
      : [
          [px + 31, py],
          [px + 30, py + 44],
        ],
    { gap: 8, len: 10, w: 1.6, color: C.bone },
  );
  grain(ctx, 0, 0, w, h, 0.35);
};

/** The lid, with a sheet of paper pasted inside. The words go on it. */
export const paintLid = (ctx, w, h, id, stacked) => {
  const B = boxOf(id);
  const pen = createPen(ctx, seedOf(id) + 9);
  const outer = pen.shape(quad(pen, 0, 0, w, h, 6), {
    fill: B.cloth,
    w: 3.4,
    edge: 0.3,
  });
  pen.inside(outer, () => weave(ctx, pen, w, h));
  const p = 13;
  const sheet = torn(pen, p, p, w - p * 2, h - p * 2, 5);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 3;
  trace(ctx, sample(sheet, true, 8));
  ctx.fillStyle = "#e6d9b8";
  ctx.fill();
  ctx.restore();
  const paper = pen.shape(sheet, {
    fill: "#e6d9b8",
    w: 2,
    again: 0,
    edge: 0,
    blotch: 0.05,
  });
  pen.inside(paper, () => {
    // Browned from the edges in
    for (const [x0, y0, x1, y1, a] of [
      [0, 0, 46, 0, 0.3],
      [w, 0, w - 34, 0, 0.26],
      [0, 0, 0, 30, 0.2],
      [0, h, 0, h - 42, 0.3],
    ]) {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(112,70,34,${a})`);
      g.addColorStop(1, "rgba(112,70,34,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    // Old folds and the ring of a cup, both faint enough to read over
    ctx.strokeStyle = "#7a5530";
    const f = pen.r() * 20;
    for (const [a, b, c, d] of [
      [w * 0.5 + f * 0.2, 0, w * 0.5 - f * 0.2, h],
      [0, h * 0.52, w, h * 0.52 + f * 0.3],
    ]) {
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.13;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w - 48, h - 30, 44, 0.3, TAU * 0.86);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  // The hinge: cloth sewn to cloth
  pen.stitches(
    stacked
      ? [
          [22, 1],
          [w - 22, 1],
        ]
      : [
          [1, 20],
          [1, h - 20],
        ],
    { gap: 19, len: 23, w: 2.2, color: "#c2352f", slant: 0.18, cross: 0.12 },
  );
  grain(ctx, 0, 0, w, h, 0.4);
};

/* ----------------------------------------------------------- small finds */

/** Outline of a box that isn't there yet, in chalk on the back boards. */
export const paintChalkBox = (ctx, w, h) => {
  const pen = createPen(ctx, 90);
  const o = [
    [2, h],
    [5, 6],
    [w - 1, 1],
    [w - 3, h],
  ];
  for (let q = 0; q < 3; q++) {
    const [ax, ay] = o[q];
    const [bx, by] = o[q + 1];
    const n = Math.round(Math.hypot(bx - ax, by - ay) / 15);
    for (let d = 0; d < n; d++)
      pen.line(
        [
          [lerp(ax, bx, d / n), lerp(ay, by, d / n)],
          [lerp(ax, bx, (d + 0.6) / n), lerp(ay, by, (d + 0.6) / n)],
        ],
        { w: 2.8, color: C.bone, alpha: 0.55, taper: 0.1, wob: 0.8 },
      );
  }
};

/** The tag that keeps a place free, on `drop` px of thread. Words are type. */
export const paintTag = (ctx, w, h, drop) => {
  const pen = createPen(ctx, 31);
  pen.line(
    [
      [w * 0.5, -drop],
      [w * 0.51, -drop * 0.5],
      [w * 0.5, 9],
    ],
    { w: 1.9, color: "#c2352f", taper: 0 },
  );
  pen.shape(
    [
      [0, 17, 1],
      [w * 0.24, 1, 1],
      [w * 0.76, 0, 1],
      [w, 16, 1],
      [w - 1, h, 1],
      [w * 0.5, h - 2],
      [2, h + 1, 1],
    ],
    { fill: "#d8c79f", w: 2.2, edge: 0.05, blotch: 0.1 },
  );
  pen.line(ellipse(w * 0.5, 9, 5.4, 5.4, 8), {
    w: 1.8,
    closed: true,
    color: "#c2352f",
  });
  pen.dot(w * 0.5, 9, 3.2, "#2a1a20");
  grain(ctx, 0, 0, w, h, 0.4);
};

/** Candle end stuck to the plank with its own wax. Flame at (0, -46). */
export const paintCandle = (ctx) => {
  const pen = createPen(ctx, 5);
  pen.shape(
    [
      [-22, 1, 1],
      [-18, -5],
      [-11, -8],
      [12, -8],
      [19, -4],
      [24, 1, 1],
    ],
    { fill: "#c9b98f", w: 2.2, again: 0 },
  );
  pen.shape(
    [
      [-11, -5, 1],
      [-10, -34],
      [-12, -40, 1],
      [-4, -37],
      [3, -41],
      [10, -36, 1],
      [11, -22],
      [15, -15],
      [11, -5, 1],
    ],
    { fill: C.bone, w: 2.4, again: 0 },
  );
  pen.line(
    [
      [-5, -36],
      [-6, -22],
      [-4, -14],
    ],
    { w: 1.7, alpha: 0.7 },
  );
  pen.line(
    [
      [0, -37],
      [1, -47],
    ],
    { w: 2, taper: 0 },
  );
};

/** Iron arm on the wall holding a candle. The wick ends at (0, 0). */
export const paintSconce = (ctx) => {
  const pen = createPen(ctx, 44);
  const iron = { fill: "#2b2229", w: 2.6, again: 0 };
  // Plate on the wall, shaped like a spade
  pen.shape(
    [
      [0, 34, 1],
      [17, 58],
      [15, 76],
      [5, 76, 1],
      [9, 128],
      [0, 142, 1],
      [-9, 128],
      [-5, 76, 1],
      [-15, 76],
      [-17, 58],
    ],
    iron,
  );
  for (const y of [64, 122]) {
    pen.dot(0, y, 3.4);
    pen.dot(-0.8, y - 1, 1.5, C.boneDim);
  }
  // Arm: a curl that carries the dish
  for (const d of [-1, 1]) {
    const arm = [
      [d * 3, 106],
      [d * 26, 112],
      [d * 35, 92],
      [d * 22, 79],
      [d * 14, 88],
      [d * 21, 95],
    ];
    pen.line(arm, { w: 7.5, taper: 0.1 });
    pen.line(arm, { w: 2.2, color: "#6d5a62", taper: 0.1 });
  }
  pen.shape(
    [
      [-29, 47, 1],
      [29, 46, 1],
      [20, 57],
      [0, 61],
      [-20, 58],
    ],
    { fill: "#3a2d36", w: 2.8, again: 0 },
  );
  pen.shape(
    [
      [-11, 50, 1],
      [-10, 17],
      [-12, 9, 1],
      [-4, 12],
      [3, 8],
      [11, 12, 1],
      [11, 30],
      [16, 39],
      [12, 50, 1],
    ],
    { fill: C.bone, w: 2.5, again: 0 },
  );
  for (const [x, y] of [
    [-6, 30],
    [5, 24],
  ])
    pen.line(
      [
        [x, 13],
        [x - 1, y],
        [x + 1, y + 9],
      ],
      { w: 1.7, alpha: 0.65 },
    );
  pen.line(
    [
      [0, 12],
      [1, 0],
    ],
    { w: 2.2, taper: 0 },
  );
};

/** A small brass key on red thread. The nail is at (0, 0). */
export const paintKey = (ctx) => {
  const pen = createPen(ctx, 12);
  const F = { fill: C.mustard, w: 2, again: 0, blotch: 0.08 };
  pen.line(
    [
      [0, 0],
      [1.5, 20],
      [-1, 40],
    ],
    { w: 1.8, color: "#c2352f", taper: 0 },
  );
  const bow = pen.shape(
    [
      [-11, 50],
      [-7, 39],
      [0, 43, 1],
      [7, 38],
      [12, 49],
      [0, 63, 1],
    ],
    F,
  );
  pen.inside(bow, () =>
    pen.shape(
      [
        [-5, 49],
        [-1, 46, 1],
        [5, 48],
        [0, 56, 1],
      ],
      { fill: "#160f13", w: 1.6, blotch: 0, again: 0 },
    ),
  );
  pen.shape(
    [
      [-2.6, 61, 1],
      [2.8, 61, 1],
      [2.4, 92, 1],
      [-2.4, 92, 1],
    ],
    F,
  );
  for (const [y, l] of [
    [78, 9],
    [86, 7],
  ])
    pen.shape(
      [
        [2, y, 1],
        [2 + l, y - 1, 1],
        [2 + l, y + 4.5, 1],
        [2, y + 5, 1],
      ],
      F,
    );
  pen.dot(0, 0, 3.6);
  pen.dot(-1, -1, 1.5, "#a59877");
};

/** Skirting board where the storey meets its floor. Repeats every `w`. */
export const SKIRT = { w: 640, h: 92 };
export const paintSkirt = (ctx) => {
  const { w, h } = SKIRT;
  const pen = createPen(ctx, 64);
  let x = 0;
  let i = 0;
  while (x < w - 1) {
    const bw = w - x < 90 ? w - x : 44 + pen.r() * 34;
    const p = [
      [x, 14, 1],
      [x + bw, 14, 1],
      [x + bw, h + 6, 1],
      [x, h + 6, 1],
    ];
    pen.shape(p, {
      fill: i % 3 === 1 ? "#38242f" : "#33202b",
      w: 0,
      blotch: 0.1,
      edge: 0.3,
    });
    if (x > 0)
      pen.line(
        [
          [x, 16],
          [x + 2, h * 0.6],
          [x, h],
        ],
        { w: 2.6, taper: 0 },
      );
    pen.line(
      [
        [x + bw * 0.5, 26],
        [x + bw * 0.46, h * 0.6],
        [x + bw * 0.54, h - 4],
      ],
      { w: 1.1, alpha: 0.5, color: "#553a48" },
    );
    if (i % 3 === 0) pen.dot(x + bw * 0.5, 30, 1.9);
    x += bw;
    i++;
  }
  ctx.fillStyle = C.wood;
  ctx.fillRect(0, 1, w, 14);
  for (const [y, lw, c, a] of [
    [1, 2.6, INK, 1],
    [4.5, 1.3, "#8c6472", 0.8],
    [15, 3, INK, 1],
  ])
    pen.line(
      [
        [-4, y],
        [w + 4, y],
      ],
      { w: lw, color: c, alpha: a, taper: 0, wob: 0, step: 24 },
    );
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(8,4,6,0)");
  g.addColorStop(1, "rgba(8,4,6,.62)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  grain(ctx, 0, 0, w, h, 0.35);
};
