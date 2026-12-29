import { lerp, TAU } from "../../../scene/math";

/*
  The dark. The library is painted fully lit; every frame a small light map
  (a quarter of the size) collects the candles and what the player can see from
  where they stand, and is multiplied over the picture. Being small it is cheap,
  and stretching it back up softens every shadow edge for free.
*/

const DOWN = 4;

export const createLight = (level, k) => {
  const w = Math.ceil((level.w * k) / DOWN);
  const h = Math.ceil((level.h * k) / DOWN);
  const s = k / DOWN;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const tracePoly = (c, n) => {
    const { poly } = level;
    c.beginPath();
    c.moveTo(poly[0], poly[1]);
    for (let i = 1; i < n; i++) c.lineTo(poly[i * 2], poly[i * 2 + 1]);
    c.closePath();
  };

  // Candles never move, so their light and shadows are worked out once.
  const lamps = level.plan.lamps.map((l) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    g.scale(s, s);
    const n = level.sight(l.x, l.y, 12);
    tracePoly(g, n);
    const glow = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    glow.addColorStop(0, "rgb(255,214,140)");
    glow.addColorStop(0.18, "rgb(228,160,86)");
    glow.addColorStop(0.5, "rgb(120,68,42)");
    glow.addColorStop(1, "rgb(0,0,0)");
    g.fillStyle = glow;
    g.fill();
    return c;
  });

  /** Is this point inside a candle's bright part? */
  const isLit = (x, y) => {
    for (const l of level.plan.lamps) {
      const d = Math.hypot(x - l.x, y - l.y);
      if (d > l.r * 0.55) continue;
      if (
        d < 1 ||
        level.cast(l.x, l.y, (x - l.x) / d, (y - l.y) / d, 0, d) >= d - 0.5
      )
        return true;
    }
    return false;
  };

  return {
    canvas,
    isLit,
    /** `door` 0..1 lets the outside in, `gloom` 0..1 smothers the candles. */
    render(player, time, reduced, door, gloom) {
      const candles = 1 - 0.7 * gloom;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgb(56,52,74)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < lamps.length; i++) {
        const flicker = reduced
          ? 0.92
          : 0.88 +
            0.07 * Math.sin(time * 9 + i * 2) +
            0.05 * Math.sin(time * 23 + i);
        ctx.globalAlpha = flicker * candles;
        ctx.drawImage(lamps[i], 0, 0);
      }
      ctx.setTransform(s, 0, 0, s, 0, 0);
      ctx.globalAlpha = 1;
      const n = level.sight(player.x, player.y, 12);
      tracePoly(ctx, n);
      const g = ctx.createRadialGradient(
        player.x,
        player.y,
        6,
        player.x,
        player.y,
        330,
      );
      g.addColorStop(0, "rgb(158,170,158)");
      g.addColorStop(0.35, "rgb(92,106,104)");
      g.addColorStop(1, "rgb(0,0,0)");
      ctx.fillStyle = g;
      ctx.fill();
      {
        const { x, y } = level.plan.door;
        const d = ctx.createRadialGradient(x, y, 4, x, y, 210);
        d.addColorStop(0, "rgb(255,226,160)");
        d.addColorStop(0.4, "rgb(150,104,60)");
        d.addColorStop(1, "rgb(0,0,0)");
        // Even shut, a line of light under the door says where to go.
        ctx.globalAlpha = 0.42 + 0.58 * door;
        ctx.beginPath();
        ctx.moveTo(x, y - 34);
        ctx.lineTo(x - 230, y - 130);
        ctx.lineTo(x - 230, y + 130);
        ctx.lineTo(x, y + 34);
        ctx.fillStyle = d;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    },
  };
};

/**
 * The player's own eyelids. `shut` 0 is open, 1 is closed; `y0` is where the
 * view starts. Two lids with lashes meet a little below the middle.
 */
export const drawLids = (ctx, W, H, y0, shut, lid, shake) => {
  if (shut < 0.004) return;
  const h = H - y0;
  const meet = y0 + h * 0.57 + shake;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y0, W, h);
  ctx.clip();
  for (const side of [-1, 1]) {
    const open = side < 0 ? y0 - 34 : H + 34;
    // The corners of an eye close before its middle does.
    const edge = (u) => {
      const v = (u * 2 - 1) ** 2;
      const p = lerp(shut, Math.min(1, shut * 1.5), v);
      return lerp(open, meet - h * 0.08 * v, p) - side * 0.6;
    };
    const line = () => {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) ctx.lineTo((i / 24) * W, edge(i / 24));
    };
    const far = side < 0 ? y0 - 40 : H + 40;
    line();
    ctx.lineTo(W, far);
    ctx.lineTo(0, far);
    ctx.closePath();
    ctx.fillStyle = "#1a0c0f";
    ctx.fill();
    ctx.save();
    ctx.clip();
    // The skin travels with its edge.
    const reach =
      side < 0
        ? Math.max(edge(0), edge(0.5)) + 2
        : Math.min(edge(0), edge(0.5)) - 2;
    ctx.translate(0, reach);
    ctx.scale(1, -side);
    ctx.translate(0, -lid.h);
    lid.draw(ctx);
    ctx.restore();

    line();
    ctx.strokeStyle = "#6a2025";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = "#0a0608";
    ctx.lineWidth = 3;
    ctx.stroke();
    const n = Math.round(W / 26);
    ctx.fillStyle = "#070405";
    for (let i = 1; i < n; i++) {
      const u = (i + 0.3 * Math.sin(i * 5.1)) / n;
      const x = u * W;
      const y = edge(u);
      const lean = (u - 0.5) * 46;
      const len =
        -side * (side < 0 ? 34 : 18) * (0.8 + 0.3 * Math.sin(i * 7.3));
      ctx.beginPath();
      ctx.moveTo(x - 2.8, y);
      ctx.quadraticCurveTo(x + lean * 0.2, y + len * 0.7, x + lean, y + len);
      ctx.quadraticCurveTo(x + lean * 0.2 + 4, y + len * 0.5, x + 2.8, y);
      ctx.fill();
    }
  }
  ctx.restore();
};

/** Candles are strong enough to glow through closed eyelids. */
export const drawThroughLids = (ctx, lamps, shut) => {
  ctx.globalAlpha = shut;
  for (const l of lamps) {
    const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, 90);
    g.addColorStop(0, "rgba(150,48,34,.34)");
    g.addColorStop(0.5, "rgba(120,34,30,.14)");
    g.addColorStop(1, "rgba(120,34,30,0)");
    ctx.fillStyle = g;
    ctx.fillRect(l.x - 90, l.y - 90, 180, 180);
  }
  ctx.globalAlpha = 1;
};

/** Candle flame from above and a little in front. */
export const drawFlame = (ctx, x, y, time, seed, reduced) => {
  const f = reduced ? 0 : Math.sin(time * 11 + seed) * 0.6;
  const g = reduced ? 0 : Math.sin(time * 17 + seed * 3) * 0.8;
  ctx.fillStyle = "#e58a35";
  ctx.beginPath();
  ctx.moveTo(x - 4.4, y);
  ctx.quadraticCurveTo(x - 5 + f, y - 8, x + g, y - 16 - f * 2);
  ctx.quadraticCurveTo(x + 5 + f, y - 8, x + 4.4, y);
  ctx.arc(x, y, 4.4, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "#fff0bd";
  ctx.beginPath();
  ctx.ellipse(x + g * 0.3, y - 3, 2.4, 5, 0, 0, TAU);
  ctx.fill();
};
