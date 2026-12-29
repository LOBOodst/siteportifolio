import { clamp, lerp, rng } from "./math";

/*
  Where everything stands. The painting, the live drawing, the physics and the
  real buttons on top all read this one plan.

  Floor objects have their origin at the middle of their base, wall objects at
  the point they hang from. `k` is the drawing scale.
*/

const SIZES = {
  clock: { w: 128, h: 486 },
  window: { w: 262, h: 452 },
  tv: { w: 316, h: 352 },
  shelf: { w: 196, h: 536 },
  lantern: { w: 96, h: 178 },
  letter: { w: 104, h: 76 },
  tank: { w: 176, h: 196 },
  horn: { w: 170, h: 200 },
  box: { w: 124, h: 62 },
};

export const computeLayout = ({ W, H, text, capH, navH = 64 }) => {
  const wide = W >= 900;
  // Large tablets held upright: the words on top, the whole wall below them.
  const upright = wide && H > W;
  const s = wide
    ? clamp(
        upright ? Math.min(W / 1000, H / 1300) : Math.min(W / 1440, H / 880),
        0.72,
        1.4,
      )
    : clamp(W / 600, 0.62, 1);
  const edge = wide ? 30 * s : 14;
  const left = edge;
  const right = W - edge;

  const front = H - capH; // front edge of the floor, where the cut starts
  // Phones: the room is what is left under the text, a third of it floor.
  const pad = wide ? { x: 40 * s, y: 30 * s } : { x: 12, y: 18 };
  const under = text.y + text.h + pad.y;
  const depth = wide ? 186 * s : clamp((front - under) * 0.36, 178 * s, 300);
  const back = front - depth; // where the wall meets the floor
  const top = navH + (wide ? 18 * s : 12);

  // Nothing here is quite level.
  const wall = {
    tl: [left + 6, top + 12 * s],
    tr: [right - 4, top],
    br: [right + 2, back - 9 * s],
    bl: [left - 2, back + 8 * s],
  };
  const floorAt = (x) => lerp(wall.bl[1], wall.br[1], invert(x, left, right));
  const topAt = (x) => lerp(wall.tl[1], wall.tr[1], invert(x, left, right));

  const items = {};
  const put = (id, x, y, k, extra = {}) => {
    items[id] = { id, x, y, k, ...SIZES[id], ...extra };
  };

  // The bare patch of wall that holds the text.
  const panel = {
    x: Math.max(left + 8, text.x - pad.x),
    y: Math.max(top + 14, text.y - pad.y),
  };
  panel.w = Math.min(right - 8, text.x + text.w + pad.x) - panel.x;
  panel.h = text.y + text.h + pad.y - panel.y;

  let walk;
  if (wide) {
    // Left of the window: the words, or only the clock.
    const ceiling = upright ? under : top;
    const x1 = right - 6 * s;
    const ownWall = Math.min((x1 - left) / 912, (back - ceiling) / 548);
    const x0 = upright
      ? left + Math.min(ownWall, s) * 144
      : panel.x + panel.w + 8 * s;
    const zone = x1 - x0;
    // Short laptop screens: the curtain rail stays under the ceiling.
    const k = Math.min(s, zone / 768, (back - ceiling) / 548);
    const slack = Math.max(0, zone - 768 * k);
    const wx = x0 + 170 * k + slack * 0.12;
    const bx = x1 - 104 * k - slack * 0.1;
    const tx = lerp(wx + 131 * k, bx - 98 * k, 0.5) + 2 * k;
    put("window", wx, back - 76 * k, k);
    put("shelf", bx, back + 26 * k, k);
    put("tv", tx, back + 62 * k, k);
    put("lantern", tx - 74 * k, upright ? under - 8 : topAt(tx) + 6, k);
    put("letter", tx + 66 * k, back - 330 * k, k);
    const gap = upright ? x0 - left : panel.x - left;
    if (gap > 72) {
      const ck = Math.min(s * 1.04, gap / 118);
      put("clock", left + gap * 0.5 + 1, back + 30 * s, ck);
    }
    // The bowl is the taller of the two, so it keeps clear of the text panel.
    const toys = upright ? left + 40 * s : text.x;
    put("horn", toys + 96 * s, front - 30 * s, s * 0.88);
    put("tank", toys + 352 * s, front - 26 * s, s * 0.92);
    walk = {
      min: (upright ? left : x0) + 46 * k,
      max: x1 - 66 * k,
      y: back + depth * 0.76,
      k: k * 1.12,
    };
  } else {
    // One wall of a phone: window left, television right, the lantern between
    // them. The toys stand in front of all that, along the edge of the floor.
    const wall = back - under;
    const k = Math.min(clamp((right - left) / 640, 0.5, 0.9), wall / 474);
    const mid = (left + right) / 2;
    const wk = k * 0.96;
    put("window", left + 162 * wk, back - 26 * k, wk);
    put("tv", right - 160 * k, back + 50 * k, k);
    put("letter", right - 84 * k, back - 366 * k, k * 1.05);
    put("lantern", lerp(left + 316 * wk, right - 250 * k, 0.42), under - 8, k);
    const tk = Math.min(k, depth / 236);
    put("tank", left + 96 * tk, front - 12 * s, tk);
    put("horn", right - 116 * tk, front - 14 * s, tk * 0.94);
    walk = {
      min: left + 40 * k,
      max: right - 40 * k,
      y: front - 36 * s,
      k: k * 1.02,
      home: (mid + 6 * k - left - 40 * k) / (right - left - 80 * k),
    };
  }

  // The striped box lives on the low shelf of the television table.
  const tv = items.tv;
  put("box", tv.x - 3 * tv.k, tv.y - 49 * tv.k, tv.k);

  // Wallpaper motifs: only where the wall is bare.
  const r = rng(7);
  const motifs = [];
  const gapX = 66 * s;
  const gapY = 118 * s;
  const boxes = [
    grow(panel, 26 * s),
    ...["window", "tv", "shelf", "clock"]
      .filter((id) => items[id])
      .map((id) => grow(boxOf(items[id]), id === "window" ? 34 * s : 6 * s)),
    ...["letter"]
      .filter((id) => items[id])
      .map((id) => {
        const it = items[id];
        return grow(
          {
            x: it.x - (it.w * it.k) / 2,
            y: it.y - (it.h * it.k) / 2,
            w: it.w * it.k,
            h: it.h * it.k,
          },
          10 * s,
        );
      }),
  ];
  for (let y = top + 70 * s; y < back - 96 * s; y += gapY) {
    let col = 0;
    for (let x = left + 32 * s; x < right - 20 * s; x += gapX, col++) {
      const my = y + (col % 2 ? gapY / 2 : 0);
      if (my > back - 92 * s) continue;
      const m = {
        x: x + (r() - 0.5) * 5,
        y: my + (r() - 0.5) * 6,
        k: s,
        seed: motifs.length + 1,
      };
      if (
        boxes.some(
          (b) => m.x > b.x && m.x < b.x + b.w && m.y > b.y && m.y < b.y + b.h,
        )
      )
        continue;
      motifs.push(m);
    }
  }

  const mid = (walk.min + walk.max) / 2;
  const rug = {
    x: mid - 10 * s,
    y: back + depth * 0.66,
    rx: Math.min(270 * s, (walk.max - walk.min) * 0.44),
    ry: 40 * s,
  };

  return {
    W,
    H,
    s,
    wide,
    left,
    right,
    top,
    back,
    front,
    depth,
    capH,
    wall,
    floorAt,
    topAt,
    items,
    panel,
    walk,
    motifs,
    rug,
    text,
    bounds: { x0: left, y0: top, x1: right, y1: front },
  };
};

const invert = (x, a, b) => (x - a) / (b - a);
const grow = (b, m) => ({
  x: b.x - m,
  y: b.y - m,
  w: b.w + m * 2,
  h: b.h + m * 2,
});

/** Screen box of a floor-standing or hanging item. */
export const boxOf = (it) => {
  const w = it.w * it.k;
  const h = it.h * it.k;
  if (it.id === "lantern") return { x: it.x - w / 2, y: it.y, w, h };
  // Only the set itself is a target, not the table under it.
  if (it.id === "tv")
    return { x: it.x - w / 2, y: it.y - 372 * it.k, w, h: 230 * it.k };
  if (it.id === "letter") return { x: it.x - w / 2, y: it.y - h / 2, w, h };
  return { x: it.x - w / 2, y: it.y - h, w, h };
};

/** The two knobs beside the picture change the channel. */
export const dialBox = (tv) => ({
  x: tv.x + 96 * tv.k,
  y: tv.y - 342 * tv.k,
  w: 50 * tv.k,
  h: 82 * tv.k,
});

/** Anything you can press is at least a fingertip wide. */
export const reach = (b, min = 44) => {
  const w = Math.max(min, b.w);
  const h = Math.max(min, b.h);
  return { x: b.x - (w - b.w) / 2, y: b.y - (h - b.h) / 2, w, h };
};
