import { clamp, lerp, noise, TAU } from "../../../scene/math";
import { createPen, ellipse, grain, INK } from "../../../scene/night/ink";
import { NIGHT } from "../../../scene/night/room";
import { hatMark } from "../../../scene/shapes";

/*
  The television. The game is drawn flat into its own canvas; `warp` then lays
  it on the glass in horizontal strips that are narrower and shorter near the
  top and the bottom, which is what a curved tube does to a picture.
*/

const C = NIGHT;
export const WORLD = 480;

export const layout = (W, H, narrow) => {
  if (narrow) {
    const s = W - 28;
    return {
      W,
      H,
      narrow,
      screen: { x: 14, y: 12, s },
      k: s / WORLD,
      panel: { x: 14, y: s + 25, w: s, h: H - s - 38 },
      knob: { x: 42, y: s + 25 + (H - s - 38) / 2, r: 17 },
      cloth: { x: 84, y: s + 27, w: s - 126, h: H - s - 42 },
      badge: { x: W - 32, y: s + 25 + (H - s - 38) / 2, w: 34 },
      // The pool: 43 x 6 cells
      grid: { x: 14, y: s + 25, cols: 43, cell: Math.min((W - 28) / 43, 7.6) },
    };
  }
  const s = H - 76;
  const px = 74 + s + 46;
  const pw = W - px - 48;
  // Between a phone and a desk the panel gets narrow: the dials shrink with it
  // and the cloth takes the height they leave free
  const q = clamp(pw / 384, 0.4, 1);
  const top = 40 + 172 * q;
  const cloth = { x: px + 4, y: top, w: pw - 8, h: H - 64 - top };
  const mid = pw < 330;
  return {
    W,
    H,
    narrow,
    mid,
    screen: { x: 66, y: 34, s },
    k: s / WORLD,
    panel: { x: px, y: 40, w: pw, h: H - 92 },
    knob: { x: px + pw * 0.25, y: 40 + 82 * q, r: 47 * q },
    gauge: { x: px + pw * 0.72, y: 40 + 90 * q, r: 62 * q },
    cloth,
    badge: { x: px + pw * 0.5, y: 0, w: 96 },
    // The pool: 16 x 16 cells with the numbers beside it, or 32 x 8 with the
    // numbers below when there is no room beside
    grid: mid
      ? { x: cloth.x + 10, y: top + 18, cols: 32, cell: (cloth.w - 20) / 32 }
      : { x: px + 14, y: top + 20, cols: 16, cell: (cloth.h - 112) / 16 },
  };
};

/** Outline of the glass: four bowed sides and soft corners. */
export const glassPath = (ctx, { x, y, s }, grow = 0) => {
  const b = s * 0.018;
  const r = s * 0.05;
  const l = x - grow;
  const t = y - grow;
  const e = s + grow * 2;
  ctx.beginPath();
  ctx.moveTo(l + r + b, t + b);
  ctx.quadraticCurveTo(l + e / 2, t - b * 0.6, l + e - r - b, t + b);
  ctx.quadraticCurveTo(l + e - b, t + b, l + e - b, t + r + b);
  ctx.quadraticCurveTo(l + e + b * 0.6, t + e / 2, l + e - b, t + e - r - b);
  ctx.quadraticCurveTo(l + e - b, t + e - b, l + e - r - b, t + e - b);
  ctx.quadraticCurveTo(l + e / 2, t + e + b * 0.6, l + r + b, t + e - b);
  ctx.quadraticCurveTo(l + b, t + e - b, l + b, t + e - r - b);
  ctx.quadraticCurveTo(l - b * 0.6, t + e / 2, l + b, t + r + b);
  ctx.quadraticCurveTo(l + b, t + b, l + r + b, t + b);
  ctx.closePath();
};

const BULGE = 0.03;
const STRIPS = 54;
const bow = (v) => v * (1 + BULGE * (1 - v * v));

/**
 * Lays the flat picture on the curved glass. `roll` 0..1 slides it up and
 * around, like a set that lost its vertical hold for a moment.
 */
export const warp = (ctx, picture, screen, roll = 0) => {
  const { x, y, s } = screen;
  const H = picture.height;
  const sh = H / STRIPS;
  const mid = y + s / 2;
  for (let i = 0; i < STRIPS; i++) {
    const v0 = (i / STRIPS) * 2 - 1;
    const v1 = ((i + 1) / STRIPS) * 2 - 1;
    const v = (v0 + v1) / 2;
    const y0 = mid + (bow(v0) * s) / 2;
    const y1 = mid + (bow(v1) * s) / 2;
    const w = s * (1 + BULGE * (0.6 - v * v));
    const from = Math.min((i * sh + roll * H) % H, H - sh);
    ctx.drawImage(
      picture,
      0,
      from,
      picture.width,
      sh,
      x + (s - w) / 2,
      y0,
      w,
      y1 - y0 + 0.7,
    );
  }
};

/** From a point on the glass back to the flat picture, in world units. */
export const unwarp = (out, px, py, screen) => {
  const { x, y, s } = screen;
  const t = clamp(((py - y) / s) * 2 - 1, -1, 1);
  let v = t;
  for (let i = 0; i < 3; i++) v = t / (1 + BULGE * (1 - v * v));
  const w = s * (1 + BULGE * (0.6 - v * v));
  out.x = ((px - x - (s - w) / 2) / w) * WORLD;
  out.y = ((v + 1) / 2) * WORLD;
  return out;
};

/** What the glass adds: bent scan lines, dark corners, a reflection. */
export const paintGlass = (ctx, L, calm) => {
  const { screen } = L;
  const { x, y, s } = screen;
  ctx.save();
  glassPath(ctx, screen);
  ctx.clip();
  if (!calm) {
    ctx.strokeStyle = "rgba(10,4,12,.17)";
    ctx.lineWidth = L.narrow ? 0.9 : 1.3;
    const gap = L.narrow ? 2.6 : 3.6;
    for (let j = 0; j * gap < s + 8; j++) {
      const v = ((j * gap) / s) * 2 - 1;
      const bend = v * s * 0.012;
      ctx.beginPath();
      ctx.moveTo(x - 4, y + j * gap - bend);
      ctx.quadraticCurveTo(
        x + s / 2,
        y + j * gap + bend,
        x + s + 4,
        y + j * gap - bend,
      );
      ctx.stroke();
    }
  }
  const g = ctx.createRadialGradient(
    x + s / 2,
    y + s / 2,
    s * 0.42,
    x + s / 2,
    y + s / 2,
    s * 0.74,
  );
  g.addColorStop(0, "rgba(8,3,8,0)");
  g.addColorStop(0.6, "rgba(8,3,8,.3)");
  g.addColorStop(1, "rgba(8,3,8,.82)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 6, y - 6, s + 12, s + 12);
  // The window behind the visitor
  ctx.save();
  ctx.translate(x + s * 0.13, y + s * 0.075);
  ctx.transform(1, -0.08, -0.22, 1, 0, 0);
  const r = ctx.createLinearGradient(0, 0, 0, s * 0.2);
  r.addColorStop(0, "rgba(240,236,205,.12)");
  r.addColorStop(1, "rgba(240,236,205,.015)");
  ctx.fillStyle = r;
  ctx.fillRect(s * 0.03, 0, s * 0.075, s * 0.18);
  ctx.fillRect(s * 0.117, 0, s * 0.085, s * 0.18);
  ctx.restore();
  ctx.restore();
};

export const paintSet = (ctx, L) => {
  const { W, H, narrow, screen, panel } = L;
  const pen = createPen(ctx, 701);
  const s = narrow ? 0.62 : 1;
  // The wall behind, only at the corners
  ctx.fillStyle = "#1d2624";
  ctx.fillRect(0, 0, W, H);
  if (!narrow) {
    for (let x = 0; x < W; x += 54)
      pen.line(
        [
          [x, 0],
          [x + 5 * noise(x), H / 2],
          [x, H],
        ],
        { w: 2, taper: 0, alpha: 0.7 },
      );
    ctx.fillStyle = "#120d10";
    ctx.fillRect(0, H - 20, W, 20);
  }
  const m = narrow ? 2 : 14;
  const foot = narrow ? 0 : 20;
  if (!narrow)
    for (const x of [W * 0.13, W * 0.84])
      pen.shape(
        [
          [x - 34, H - 34, 1],
          [x + 34, H - 34, 1],
          [x + 25, H - 3, 1],
          [x - 25, H - 3, 1],
        ],
        { fill: C.woodDark, w: 3 },
      );
  const body = [
    [m + 6 * s, m, 1],
    [W * 0.5, m - 6 * s],
    [W - m - 4 * s, m + 3 * s, 1],
    [W - m + 5 * s, H * 0.5],
    [W - m - 9 * s, H - m - foot, 1],
    [W * 0.5, H - m - foot + 5 * s],
    [m + 10 * s, H - m - foot + 1, 1],
    [m - 5 * s, H * 0.5],
  ];
  const b = pen.shape(body, { fill: "#5d3d46", w: narrow ? 2.8 : 4 });
  pen.inside(b, () => {
    for (let j = 0; j < H / (17 * s); j++) {
      const y = j * 17 * s;
      pen.line(
        [
          [0, y],
          [W * 0.35, y + 7 * noise(j)],
          [W, y - 6 + 9 * noise(j + 5)],
        ],
        { w: 1.5 * s, alpha: 0.42, taper: 0, wob: 2.4 },
      );
    }
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "rgba(255,214,150,.16)");
    g.addColorStop(0.45, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(4,2,4,.5)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });

  // Mask of the tube, with a line of brass
  const edge = narrow ? 8 : 25;
  glassPath(ctx, screen, edge);
  ctx.fillStyle = "#241620";
  ctx.fill();
  ctx.lineWidth = narrow ? 2.4 : 4;
  ctx.strokeStyle = INK;
  ctx.stroke();
  glassPath(ctx, screen, edge * 0.52);
  ctx.lineWidth = narrow ? 1.2 : 2;
  ctx.strokeStyle = C.mustard;
  ctx.globalAlpha = 0.85;
  ctx.stroke();
  ctx.globalAlpha = 1;
  glassPath(ctx, screen, narrow ? 2 : 5);
  ctx.fillStyle = "#070507";
  ctx.fill();

  if (narrow) {
    grainOver(ctx, W, H);
    return;
  }

  // Dial plate for the channels
  const { knob, gauge } = L;
  pen.shape(ellipse(knob.x, knob.y, knob.r * 1.62, knob.r * 1.56, 16), {
    fill: "#2a1d26",
    w: 3,
  });
  for (let i = 0; i < 6; i++) {
    const a = channelAngle(i);
    pen.line(
      [
        [
          knob.x + Math.cos(a) * knob.r * 1.08,
          knob.y + Math.sin(a) * knob.r * 1.08,
        ],
        [
          knob.x + Math.cos(a) * knob.r * 1.22,
          knob.y + Math.sin(a) * knob.r * 1.22,
        ],
      ],
      { w: 3, color: C.mustard, taper: 0 },
    );
  }
  // Needle gauge: how full the laser is
  const { x: gx, y: gy, r } = gauge;
  const face = [
    [gx - r * 1.12, gy + r * 0.42, 1],
    [gx - r * 1.1, gy - r * 0.45],
    [gx - r * 0.5, gy - r * 0.98],
    [gx + r * 0.55, gy - r],
    [gx + r * 1.13, gy - r * 0.4],
    [gx + r * 1.1, gy + r * 0.45, 1],
  ];
  pen.shape(
    face.map(([a, c, k]) => [gx + (a - gx) * 1.13, gy + (c - gy) * 1.14, k]),
    { fill: "#8a6424", w: 3.2 },
  );
  pen.shape(face, { fill: C.bone, w: 2.4, edge: 0.3 });
  for (let i = 0; i <= 8; i++) {
    const a = gaugeAngle(i / 8);
    const long = i % 4 === 0;
    pen.line(
      [
        [gx + Math.cos(a) * r * 0.86, gy + r * 0.3 + Math.sin(a) * r * 0.98],
        [
          gx + Math.cos(a) * r * (long ? 0.7 : 0.77),
          gy + r * 0.3 + Math.sin(a) * r * (long ? 0.8 : 0.88),
        ],
      ],
      { w: long ? 3 : 1.8, color: i === 8 ? C.blood : INK, taper: 0, wob: 0.2 },
    );
  }
  // Recess for the speaker, dark: the cloth is a separate piece
  const { cloth: c } = L;
  pen.shape(
    [
      [c.x - 9, c.y - 9, 1],
      [c.x + c.w + 9, c.y - 11, 1],
      [c.x + c.w + 10, c.y + c.h + 9, 1],
      [c.x - 8, c.y + c.h + 10, 1],
    ],
    { fill: "#140e12", w: 3.4 },
  );
  for (const [x, y] of [
    [panel.x - 14, 34],
    [panel.x + panel.w + 14, 34],
    [panel.x + panel.w + 14, H - 58],
    [panel.x - 14, H - 58],
  ]) {
    pen.shape(ellipse(x, y, 6, 6, 8), { fill: C.mustard, w: 2 });
    pen.line(
      [
        [x - 4, y - 2],
        [x + 4, y + 2],
      ],
      { w: 2, taper: 0 },
    );
  }
  grainOver(ctx, W, H);
};

const grainOver = (ctx, W, H) => {
  grain(ctx, 0, 0, W, H, 0.42);
};

/** Speaker cloth with slats and his plate. It rolls up in the inside view. */
export const paintCloth = (ctx, L) => {
  const pen = createPen(ctx, 719);
  const { w, h } = L.cloth;
  const { narrow } = L;
  const p = pen.shape(
    [
      [0, 0, 1],
      [w, -1, 1],
      [w - 1, h, 1],
      [1, h + 1, 1],
    ],
    { fill: "#7d6c4b", w: narrow ? 2 : 3 },
  );
  pen.inside(p, () => {
    const gap = narrow ? 5 : 9;
    for (let y = gap * 0.6; y < h; y += gap)
      pen.line(
        [
          [-2, y],
          [w * 0.5, y + 1.5 * noise(y)],
          [w + 2, y - 1],
        ],
        { w: narrow ? 1.8 : 3.4, taper: 0, wob: 0.8 },
      );
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(0,0,0,.35)");
    g.addColorStop(0.3, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,.3)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  if (!narrow) {
    pen.stitches(
      [
        [w * 0.06, h * 0.78],
        [w * 0.17, h * 0.62],
        [w * 0.2, h * 0.42],
      ],
      { gap: 13, len: 22, w: 2.2, color: C.bone },
    );
    pen.patch(
      [
        [w * 0.76, h * 0.66, 1],
        [w * 0.93, h * 0.62, 1],
        [w * 0.95, h * 0.88, 1],
        [w * 0.78, h * 0.91, 1],
      ],
      { fill: "#2f5a52", print: "dots", ink2: C.bone },
    );
  }
  grain(ctx, 0, 0, w, h, 0.4);
  if (!narrow) {
    plate(ctx, pen, w * 0.5, h * 0.46, Math.min(118, h * 0.48));
  }
};

const plate = (ctx, pen, x, y, w) => {
  const h = w * 0.86;
  pen.shape(
    [
      [x - w / 2, y - h / 2, 1],
      [x + w / 2, y - h / 2 - 3, 1],
      [x + w / 2 + 2, y + h / 2, 1],
      [x - w / 2 + 2, y + h / 2 + 3, 1],
    ],
    { fill: "#171113", w: w > 60 ? 3.2 : 2, edge: 0, blotch: 0 },
  );
  hatMark(ctx, x, y, w * 0.7);
};

export const paintBadge = (ctx, w) => {
  plate(ctx, createPen(ctx, 727), 0, 0, w * 1.3);
};

export const channelAngle = (i) => -Math.PI * 0.86 + (i / 5) * Math.PI * 1.22;
export const gaugeAngle = (t) => lerp(-Math.PI * 0.86, -Math.PI * 0.14, t);

export const paintKnob = (ctx, r) => {
  const pen = createPen(ctx, 733);
  const s = r / 47;
  const n = 14;
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU;
    const k = r * (i % 2 ? 0.93 : 1);
    pts.push([Math.cos(a) * k, Math.sin(a) * k]);
  }
  pen.shape(pts, { fill: C.mustard, w: 3.4 * Math.max(0.6, s), step: 4 });
  pen.shape(ellipse(0, 0, r * 0.72, r * 0.72, 12), {
    fill: "#b98a35",
    w: 2.2 * Math.max(0.6, s),
  });
  // A bar to grab; it points at the channel
  const bar = pen.shape(
    [
      [-r * 0.6, -r * 0.17, 1],
      [r * 0.9, -r * 0.14, 1],
      [r * 0.9, r * 0.14, 1],
      [-r * 0.6, r * 0.17, 1],
    ],
    { fill: "#8a6424", w: 2.6 * Math.max(0.6, s), step: 4 },
  );
  pen.hatch(bar, { angle: 0, gap: 4, len: 20 * s, alpha: 0.4 });
  pen.line(
    [
      [r * 0.4, 0],
      [r * 0.86, 0],
    ],
    { w: 4 * s, color: C.bone, taper: 0 },
  );
};
