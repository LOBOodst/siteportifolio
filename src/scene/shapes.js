import { LOGO_CARD, LOGO_STROKES } from "../components/common/logoPaths";

/* Plain shapes any drawing can use: card suits and his hat. */

const TAU = Math.PI * 2;

/** Adds one suit to the current path. i: 0 heart, 1 spade, 2 diamond, 3 club. */
export const suitPath = (ctx, i, x, y, r) => {
  const s = i % 4;
  if (s === 2) {
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.28, y - r * 0.3, x + r * 0.76, y);
    ctx.quadraticCurveTo(x + r * 0.28, y + r * 0.3, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.28, y + r * 0.3, x - r * 0.76, y);
    ctx.quadraticCurveTo(x - r * 0.28, y - r * 0.3, x, y - r);
    return;
  }
  if (s === 3) {
    for (const [dx, dy] of [
      [0, -0.46],
      [-0.46, 0.14],
      [0.46, 0.14],
    ]) {
      ctx.moveTo(x + dx * r + r * 0.42, y + dy * r);
      ctx.arc(x + dx * r, y + dy * r, r * 0.42, 0, TAU);
    }
  } else {
    // A heart, or the same heart upside down on a stalk
    const d = s ? -1 : 1;
    const cy = y - (s ? r * 0.12 : 0);
    ctx.moveTo(x, cy + d * r * 0.92);
    ctx.bezierCurveTo(
      x - r * 1.5,
      cy + d * r * 0.02,
      x - r * 0.86,
      cy - d * r * 1.22,
      x,
      cy - d * r * 0.42,
    );
    ctx.bezierCurveTo(
      x + r * 0.86,
      cy - d * r * 1.22,
      x + r * 1.5,
      cy + d * r * 0.02,
      x,
      cy + d * r * 0.92,
    );
  }
  if (s) {
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x, y + r * 0.7, x - r * 0.36, y + r * 0.96);
    ctx.lineTo(x + r * 0.36, y + r * 0.96);
    ctx.quadraticCurveTo(x, y + r * 0.7, x, y);
  }
};

export const suit = (ctx, i, x, y, r, fill) => {
  ctx.beginPath();
  suitPath(ctx, i, x, y, r);
  ctx.fillStyle = fill;
  ctx.fill();
};

let mark = null;

/** His hat, `w` wide, standing on (x, y). Never redraw or recolour it. */
export const hatMark = (ctx, x, y, w) => {
  mark ??= {
    strokes: LOGO_STROKES.map((d) => new Path2D(d)),
    card: new Path2D(LOGO_CARD),
  };
  ctx.save();
  ctx.translate(x - w / 2, y - (w * 316) / 656);
  ctx.scale(w / 328, w / 328);
  ctx.fillStyle = "#9c262a";
  for (const p of mark.strokes) ctx.fill(p);
  ctx.fillStyle = "#f7f7f7";
  ctx.fill(mark.card);
  ctx.restore();
};
