import { clamp, noise, rng, TAU } from "../../../scene/math";

/* Text, brush strokes and the thread that burns while you think. */

export const FONT = '"Kreon Variable", Kreon, Georgia, serif';
export const DISPLAY = "Amarante, Georgia, serif";

/** One pen stroke added to the current path: thin ends, slightly bent. */
export const stroke = (ctx, ax, ay, bx, by, w, seed = 0) => {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  const off = noise(seed * 7.7 + 0.3) * d * 0.09;
  const mx = (ax + bx) / 2 + nx * off;
  const my = (ay + by) / 2 + ny * off;
  ctx.moveTo(ax + nx * w * 0.5, ay + ny * w * 0.5);
  ctx.quadraticCurveTo(mx + nx * w * 0.5, my + ny * w * 0.5, bx, by);
  ctx.quadraticCurveTo(
    mx - nx * w * 0.5,
    my - ny * w * 0.5,
    ax - nx * w * 0.5,
    ay - ny * w * 0.5,
  );
  ctx.closePath();
};

// Where a line may break. French keeps a space before ? ! : ; and inside «».
const BREAK = /(?<= )(?<!« )(?![?!:;»])/;

/**
 * Breaks a line to a width once, and remembers where every letter goes, so
 * that nothing jumps while it is being typed.
 */
export const layText = (ctx, text, font, width, height) => {
  ctx.font = font;
  const letters = [];
  let row = 0;
  let line = "";
  let start = 0;
  const words = text.split(BREAK);
  const flush = (s, from) => {
    for (let i = 0; i < s.length; i++)
      letters.push({
        ch: s[i],
        x: ctx.measureText(s.slice(0, i)).width,
        y: row * height,
        i: from + i,
      });
  };
  let at = 0;
  for (const w of words) {
    if (line && ctx.measureText((line + w).trimEnd()).width > width) {
      flush(line, start);
      start = at;
      line = "";
      row += 1;
    }
    line += w;
    at += w.length;
  }
  flush(line, start);
  return { letters, rows: row + 1, font };
};

const wrap = (ctx, text, width) => {
  const out = [];
  let line = "";
  for (const w of text.split(BREAK)) {
    if (line && ctx.measureText((line + w).trimEnd()).width > width) {
      out.push(line.trimEnd());
      line = "";
    }
    line += w;
  }
  out.push(line.trimEnd());
  return out;
};

const LEAST = 14; // px: nothing on the stage is smaller than this

/** The rows of a text in a box, a little smaller if it would not fit. */
export const fitText = (ctx, text, width, height, size) => {
  let px = size + 1;
  let rows;
  do {
    px -= 1;
    ctx.font = `600 ${px}px ${FONT}`;
    rows = wrap(ctx, text, width);
  } while (px > LEAST && rows.length * px * 1.18 > height);
  return { rows, px };
};

/* A dry brush stroke, like the buttons of the page: solid at the start, split
   into bristles at the end. Paths are built once per size. */
const strokes = new Map();
export const brush = (w, h, seed) => {
  const key = `${Math.round(w)}/${Math.round(h)}/${seed}`;
  let p = strokes.get(key);
  if (p) return p;
  if (strokes.size > 60) strokes.clear();
  p = new Path2D();
  const r = rng(seed * 97 + 5);
  const n = Math.max(7, Math.round(h / 5));
  p.moveTo(-3 + r() * 4, 1);
  for (let i = 1; i <= 7; i++) p.lineTo((w * 0.93 * i) / 7, (r() - 0.5) * 3.4);
  for (let i = 0; i < n; i++) {
    const y0 = (h * i) / n;
    const y1 = (h * (i + 1)) / n;
    const out = w * (0.955 + r() * 0.045);
    const back = w * (0.9 + r() * 0.045);
    p.lineTo(out, y0 + (y1 - y0) * 0.2);
    p.lineTo(out - r() * 5, y0 + (y1 - y0) * 0.72);
    if (i < n - 1) p.lineTo(back, y1);
  }
  for (let i = 6; i >= 0; i--)
    p.lineTo((w * 0.93 * i) / 7, h + (r() - 0.5) * 3.4);
  for (let i = 3; i > 0; i--) p.lineTo(-r() * 5, (h * i) / 4);
  p.closePath();
  strokes.set(key, p);
  return p;
};

/**
 * Time left, as a red thread that burns from its far end. Before it is your
 * turn it already lies there, pale and not lit.
 */
export const burningThread = (ctx, x, y, len, left, t, calm, lit) => {
  if (len < 1) return;
  const tense = 1 - left;
  const end = x + len * left;
  const shake = calm ? 0 : tense * tense * 2.4;
  const yAt = (px) =>
    y +
    Math.sin(((px - x) / len) * Math.PI) * 3 * left +
    noise(px * 0.03) * 1.6 +
    Math.sin(px * 0.11 + t * 41) * shake * 0.6;
  for (let p = 0; p < 2; p++) {
    ctx.strokeStyle = p ? (lit ? "#d8443c" : "#6d2b2d") : "rgba(8,4,6,0.9)";
    ctx.lineWidth = p ? 3 : 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, yAt(x));
    for (let q = x + 9; q < end; q += 9) ctx.lineTo(q, yAt(q));
    ctx.lineTo(end, yAt(end));
    ctx.stroke();
  }
  // twist marks
  ctx.strokeStyle = "rgba(70,10,16,0.8)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let q = x + 6; q < end - 4; q += 7) {
    ctx.moveTo(q - 1.4, yAt(q) + 1.6);
    ctx.lineTo(q + 1.4, yAt(q) - 1.6);
  }
  ctx.stroke();
  // what is already ash
  ctx.strokeStyle = "rgba(170,157,151,0.5)";
  ctx.lineWidth = 1.4;
  ctx.setLineDash([3, 6]);
  ctx.beginPath();
  ctx.moveTo(end + 9, y + 1);
  ctx.lineTo(x + len, y + 1);
  ctx.stroke();
  ctx.setLineDash([]);
  // a needle holds the near end
  ctx.strokeStyle = "#e8dcbd";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 8);
  ctx.lineTo(x + 3, y + 8);
  ctx.stroke();
  ctx.lineCap = "butt";
  if (!lit) return;
  // ember
  const ey = yAt(end);
  const glow = 9 + (calm ? 0 : noise(t * 5) * 2);
  const g = ctx.createRadialGradient(end, ey, 0, end, ey, glow * 2);
  g.addColorStop(0, "rgba(255,196,98,0.9)");
  g.addColorStop(0.35, "rgba(238,122,62,0.45)");
  g.addColorStop(1, "rgba(238,122,62,0)");
  ctx.fillStyle = g;
  ctx.fillRect(end - 20, ey - 20, 40, 40);
  ctx.fillStyle = "#fff0c4";
  ctx.beginPath();
  ctx.arc(end, ey, 2.8, 0, TAU);
  ctx.fill();
};

/** The torn strip of dark wallpaper that holds the words. */
export const panel = (ctx, w, y, h) => {
  ctx.fillStyle = "#cdbf9b";
  ctx.beginPath();
  ctx.moveTo(-20, y + h + 40);
  for (let x = -20; x <= w + 24; x += 11)
    ctx.lineTo(x, y - 4 + noise(x * 0.045) * 4 + noise(x * 0.4) * 2.4);
  ctx.lineTo(w + 24, y + h + 40);
  ctx.fill();
  ctx.fillStyle = "#171113";
  ctx.beginPath();
  ctx.moveTo(-20, y + h + 40);
  for (let x = -20; x <= w + 24; x += 9)
    ctx.lineTo(x, y + 2 + noise(x * 0.06 + 30) * 4.4 + noise(x * 0.5) * 1.6);
  ctx.lineTo(w + 24, y + h + 40);
  ctx.fill();
};

/** The same wallpaper, torn down its right side: the tree hangs on it. */
export const tornStrip = (ctx, w, h) => {
  for (const [out, color] of [
    [4, "#cdbf9b"],
    [0, "#171113"],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-20, -20);
    for (let y = -20; y <= h + 20; y += 10)
      ctx.lineTo(
        w + out - 3 + noise(y * 0.05 + out) * 4 + noise(y * 0.45 + out) * 2,
        y,
      );
    ctx.lineTo(-20, h + 20);
    ctx.fill();
  }
};

export const say = (
  ctx,
  str,
  x,
  y,
  {
    size = 16,
    color = "#f7f3ee",
    align = "left",
    face = FONT,
    weight = 600,
  } = {},
) => {
  ctx.font = `${face === DISPLAY ? 400 : weight} ${size}px ${face}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
};

/** Shadows that reach in from the edges of the picture as time runs out. */
export const createShadows = () => {
  const r = rng(77);
  const list = Array.from({ length: 92 }, (_, i) => ({
    side: i % 4,
    at: r(),
    len: 0.35 + r() * 0.65,
    bend: (r() - 0.5) * 0.7,
    w: 5 + r() * 12,
    s: r() * 9,
  }));
  return (ctx, w, h, k, t) => {
    if (k < 0.02) return;
    ctx.fillStyle = "#0b0709";
    ctx.beginPath();
    for (const s of list) {
      const reach =
        clamp(k * 1.25 - (1 - s.len) * 0.3) *
        s.len *
        Math.min(w * 0.2, h * 0.5) *
        (1 + noise(t * 0.8 + s.s) * 0.1);
      if (reach < 3) continue;
      const a = s.bend;
      if (s.side < 2) {
        const x = s.side ? w + 6 : -6;
        const y = s.at * h;
        const d = s.side ? -1 : 1;
        stroke(
          ctx,
          x,
          y,
          x + d * Math.cos(a) * reach * 1.5,
          y + Math.sin(a) * reach,
          s.w,
          s.s,
        );
      } else {
        const x = s.at * w;
        const y = s.side === 2 ? -6 : h + 6;
        const d = s.side === 2 ? 1 : -1;
        stroke(
          ctx,
          x,
          y,
          x + Math.sin(a) * reach,
          y + d * Math.cos(a) * reach * 0.8,
          s.w,
          s.s,
        );
      }
    }
    ctx.fill();
  };
};
