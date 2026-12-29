import { noise } from "../../scene/math";
import { createPen, ellipse, grain, sample } from "../../scene/night/ink";
import { NIGHT as C } from "../../scene/night/room";

/* The house over the page: the beam that carries the links, and the red
   curtain that drops from it on a phone. */

export const BEAM_H = 64; // where the room below starts to be painted
export const BEAM_DROP = 16; // room for the crooked lip and its shadow

export const paintBeam = (ctx, w) => {
  const pen = createPen(ctx, 88);
  const lip = (x) => 54 + 1.6 * noise(x * 0.004 + 3) + 0.7 * noise(x * 0.03);
  const under = (x) => 67 + 2.2 * noise(x * 0.006 + 9) + noise(x * 0.041 + 2);
  const along = (f, step = 26) => {
    const pts = [];
    for (let x = -10; x <= w + 10 + step; x += step) pts.push([x, f(x)]);
    return pts;
  };

  // Shadow it throws on the room
  const g = ctx.createLinearGradient(0, 62, 0, BEAM_H + BEAM_DROP);
  g.addColorStop(0, "rgba(6,3,5,.75)");
  g.addColorStop(1, "rgba(6,3,5,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 62, w, BEAM_DROP + 2);

  // The board: stained nearly black, so words and the mark stay clear on it
  ctx.fillStyle = "#1b1316";
  ctx.fillRect(0, 0, w, 58);
  const board = [
    [-10, -4, 1],
    [w + 10, -4, 1],
    [w + 10, 58, 1],
    [-10, 58, 1],
  ];
  pen.inside(sample(board, true, 60), () => {
    // Knots push the grain aside
    const knots = [];
    for (let x = 90 + pen.r() * 200; x < w; x += 330 + pen.r() * 420)
      knots.push([x, 16 + pen.r() * 26, 5 + pen.r() * 4]);
    const flow = (x, y) => {
      let dy = 0;
      for (const [kx, ky, kr] of knots) {
        const d = (x - kx) / (kr * 4.2);
        const away = y - ky || 0.5;
        dy +=
          Math.sign(away) *
          kr *
          1.5 *
          Math.exp(-d * d) *
          Math.exp(-Math.abs(away) / 16);
      }
      return y + dy + 1.5 * noise(x * 0.008 + y);
    };
    for (let y = 3; y < 56; y += 5.2)
      pen.line(
        along((x) => flow(x, y), 13),
        {
          w: 1.1 + pen.r() * 1.1,
          color: pen.r() < 0.62 ? "#2f2127" : "#0e090b",
          alpha: 0.9,
          taper: 0,
          wob: 0.7,
          raw: true,
        },
      );
    for (const [x, y, r] of knots) {
      pen.line(ellipse(x, y, r * 1.7, r, 9), {
        w: 1.3,
        closed: true,
        color: "#35252c",
        wob: 0.6,
      });
      pen.dot(x, y, r * 0.45, "#0e090b");
    }
  });

  // Two boards meet somewhere past the middle
  const seam = Math.round(w * 0.665);
  if (w > 900) {
    pen.line(
      [
        [seam, -4],
        [seam + 3, 26],
        [seam - 1, 56],
      ],
      { w: 2.4, taper: 0, color: "#080506" },
    );
    for (const [dx, y] of [
      [-13, 13],
      [-14, 42],
      [15, 14],
      [14, 41],
    ]) {
      pen.dot(seam + dx, y, 2.6, "#080506");
      pen.dot(seam + dx - 0.7, y - 0.8, 1.1, "#6c4658");
    }
  }

  // The lip along the bottom, sawn by eye
  const strip = [...along(lip), ...along(under).reverse()];
  pen.wash(strip, C.wood, { edge: 0.3, blotch: 0 });
  pen.hatch(strip, { angle: 0.03, gap: 4, w: 1, alpha: 0.55, len: 70 });
  pen.line(
    along((x) => lip(x) + 2.6),
    { w: 1.5, color: C.woodLight, taper: 0, wob: 0.5 },
  );
  pen.line(along(lip), { w: 2.2, taper: 0, wob: 0.4 });
  pen.line(along(under), { w: 3, taper: 0, wob: 0.6 });
  // Splits where it dried
  for (let x = 60 + pen.r() * 150; x < w; x += 210 + pen.r() * 260)
    pen.line(
      [
        [x, under(x)],
        [x + 5, under(x) - 5],
        [x + 19 + pen.r() * 14, under(x) - 7],
      ],
      { w: 1.6, taper: 0.5 },
    );
  grain(ctx, 0, 0, w, 66, 0.28);
};

export const DRAPE = { side: 10, above: 90, hem: 34 };

/** Red cloth, `w` x `h`, cut badly along the bottom. Origin at its top left. */
export const paintDrape = (ctx, w, h) => {
  const pen = createPen(ctx, 61);
  const { above, hem } = DRAPE;
  // The hem: long and short teeth, like scissors in a hurry
  const teeth = [];
  let x = w - 1;
  let down = true;
  while (x > 12) {
    teeth.push([x, down ? h + 14 + pen.r() * (hem - 18) : h - 3, 1]);
    x -= (down ? 15 : 12) + pen.r() * 13;
    down = !down;
  }
  const cloth = pen.shape(
    [
      [2, -above, 1],
      [w - 2, -above, 1],
      [w - 4, h * 0.3],
      [w + 1, h * 0.7],
      [w - 2, h, 1],
      ...teeth,
      [3, h + 8, 1],
      [-1, h * 0.62],
      [4, h * 0.25],
    ],
    { fill: "#7c2226", w: 3.4, edge: 0.4, blotch: 0.12, step: 9 },
  );
  pen.inside(cloth, () => {
    const n = Math.max(6, Math.round(w / 46));
    for (let i = 0; i < n; i++) {
      const fx = ((i + 0.5 + (pen.r() - 0.5) * 0.4) / n) * w;
      const lean = (pen.r() - 0.5) * 18;
      const p = [
        [fx, -above],
        [fx + lean * 0.4, h * 0.3],
        [fx + lean, h * 0.7],
        [fx + lean * 0.7, h + hem],
      ];
      // Soft shade in the fold; ink only near the hem and the top, so the
      // words in the middle have quiet cloth behind them.
      pen.line(p, { w: 17, color: C.bloodDark, alpha: 0.42, taper: 0, wob: 3 });
      pen.line(p, { w: 7, color: "#4a141a", alpha: 0.5, taper: 0, wob: 2 });
      pen.line(
        p.map(([a, b]) => [a + 9, b]),
        { w: 2, color: C.bloodLight, alpha: 0.35, taper: 0.2, wob: 2 },
      );
      pen.line(
        [
          [fx + lean * 0.7, h + hem],
          [fx + lean, h - 30 - pen.r() * 46],
        ],
        { w: 2.2, taper: 0.5, wob: 1.4 },
      );
      pen.line(
        [
          [fx, -above],
          [fx + lean * 0.3, 14 + pen.r() * 30],
        ],
        { w: 2, taper: 0.4, wob: 1.2 },
      );
    }
    // Shade under the beam
    const g = ctx.createLinearGradient(0, 0, 0, 46);
    g.addColorStop(0, "rgba(10,4,6,.7)");
    g.addColorStop(1, "rgba(10,4,6,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-10, -above, w + 20, above + 46);
  });
  pen.hatch(cloth, {
    angle: 1.15,
    gap: 8,
    w: 1.1,
    alpha: 0.4,
    len: 26,
    d: (_x, y) => (y > h - 26 ? 0.7 : y < 24 ? 0.6 : 0),
  });
  // Hem stitched by hand
  pen.stitches(
    [
      [8, h - 14],
      [w * 0.4, h - 11],
      [w - 8, h - 15],
    ],
    { gap: 17, len: 10, w: 1.6, slant: 1.25, holes: false },
  );
  // One hole, mended with whatever cloth there was
  const px = w - 104;
  const py = h * 0.3;
  const patch = [
    [px, py + 5, 1],
    [px + 62, py - 4, 1],
    [px + 68, py + 57, 1],
    [px + 5, py + 63, 1],
  ];
  pen.patch(patch, { fill: "#3d5a50", ink2: C.bone, print: "dots" });
  pen.stitches([...patch, patch[0]], { gap: 9, len: 9, w: 1.4 });
  grain(ctx, -8, -above, w + 16, h + above + hem, 0.3);
};
