import { clamp, lerp, noise, TAU } from "../math";
import { makeSprite } from "../sprite";
import { GLASS } from "../window";
import { sample } from "./ink";
import { DARK, flameOf, moonPoint, PANES, SCREEN } from "./room";

/*
  Light in the room, three cheap tricks:

  1. The lit room is a second painting that fades over the unlit one
     (`warm` in engine.js), so blowing the lamp out is an opacity.
  2. Shadows are silhouettes shrunk to a few pixels. Drawn large again they
     come out blurred, and they are laid down from where the flame is now.
  3. Darkness is a small canvas filled with night, with soft holes rubbed into
     it wherever something shines. It is scaled up over the whole room.
*/

const BLACK = "rgb(7,3,8)";

/* ---------------------------------------------------------------- shadows */

/**
 * What the lantern's own iron does to the wall: a cap above, a floor below and
 * four posts. 256 px across, stretched over the lamp's whole reach.
 */
export const makeCast = () =>
  makeSprite(256, 256, 128, 128, 1, (ctx) => {
    ctx.fillStyle = BLACK;
    const wedge = (dir, half, a) => {
      // Feathered: the same wedge a few times, each a little narrower.
      for (let i = 0; i < 6; i++) {
        const w = half * (1 - i * 0.11);
        ctx.globalAlpha = a / 6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 180, dir - w, dir + w);
        ctx.closePath();
        ctx.fill();
      }
    };
    wedge(-Math.PI / 2, 0.86, 0.72);
    wedge(Math.PI / 2, 0.62, 0.66);
    for (const a of [-0.2, 0.36, Math.PI + 0.2, Math.PI - 0.36])
      wedge(a, 0.085, 0.5);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 126);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.2, "rgba(0,0,0,.95)");
    g.addColorStop(0.55, "rgba(0,0,0,.55)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-128, -128, 256, 256);
  });

/** A blurred black copy of a sprite, for the shadow it throws. */
export const makeShade = (spr, px = 30) => {
  const pad = 5;
  const k = px / Math.max(spr.w, spr.h);
  const w = Math.ceil(spr.w * k);
  const h = Math.ceil(spr.h * k);
  const c = document.createElement("canvas");
  c.width = w + pad * 2;
  c.height = h + pad * 2;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  // Several faint copies a pixel apart are a blur that works in every browser.
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const r = i % 2 ? 1.1 : 2.2;
    ctx.drawImage(
      spr.canvas,
      pad + Math.cos(a) * r,
      pad + Math.sin(a) * r,
      w,
      h,
    );
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, c.width, c.height);
  const u = 1 / k;
  return {
    canvas: c,
    draw: (to) =>
      to.drawImage(
        c,
        -spr.ox - pad * u,
        -spr.oy - pad * u,
        c.width * u,
        c.height * u,
      ),
  };
};

/** Where the flame is right now, swing included. */
const flameNow = (st) => {
  const lan = st.L.items.lantern;
  const a = st.lamp.a;
  const d = 134 * lan.k;
  return { x: lan.x - Math.sin(a) * d, y: lan.y + Math.cos(a) * d };
};

/** Everything but the window opening and the picture on the television. */
export const bareWall = (L) => {
  const p = new Path2D();
  p.rect(0, 0, L.W, L.H);
  const add = (it, pts, lean) => {
    const c = Math.cos(lean) * it.k;
    const s = Math.sin(lean) * it.k;
    pts.forEach(([x, y], i) => {
      const X = it.x + x * c - y * s;
      const Y = it.y + x * s + y * c;
      if (i) p.lineTo(X, Y);
      else p.moveTo(X, Y);
    });
    p.closePath();
  };
  add(L.items.window, sample(GLASS, true, 7), 0);
  add(L.items.tv, sample(SCREEN, true, 7), 0.012);
  return p;
};

/** Shadows on the wall and on the floor, before anything that moves. */
export const drawShadows = (ctx, st, s) => {
  const { L } = st;
  const on = clamp(st.lamp.level);
  if (on < 0.02) return;
  const f = flameNow(st);
  const swing = st.lamp.a;
  const lan = L.items.lantern;

  // The wall, down to the skirting
  ctx.save();
  ctx.clip(s.bareWall, "evenodd");
  ctx.beginPath();
  ctx.rect(L.left, L.top, L.right - L.left, L.back - L.top + 6);
  ctx.clip();
  ctx.save();
  const R = (flameOf(L).r * 1.12) / 128;
  ctx.translate(f.x, f.y);
  ctx.rotate(swing * 1.25);
  ctx.scale(R, R);
  ctx.globalAlpha = 0.62 * on;
  s.cast.draw(ctx);
  ctx.restore();
  // Things hung a hand's width off the wall: bigger, and away from the flame.
  const throwIt = (off, alpha, fn) => {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(off, off);
    ctx.translate(-f.x, -f.y);
    ctx.globalAlpha = alpha * on;
    fn();
    ctx.restore();
  };
  const le = L.items.letter;
  throwIt(1.16, 0.62, () => {
    ctx.translate(le.x, le.y);
    ctx.scale(le.k, le.k);
    ctx.rotate(st.letter.v);
    s.letterShade.draw(ctx);
  });
  const tv = L.items.tv;
  throwIt(1.2, 0.6, () => {
    ctx.translate(tv.x, tv.y);
    ctx.scale(tv.k, tv.k);
    ctx.translate(-2, -382);
    ctx.rotate(st.tv.wag.v);
    s.rodLShade.draw(ctx);
    s.rodRShade.draw(ctx);
  });
  ctx.restore();

  // The floor: silhouettes laid flat, stretched away from the lamp.
  ctx.save();
  ctx.beginPath();
  ctx.rect(L.left, L.back - 4, L.right - L.left, L.front - L.back + 4);
  ctx.clip();
  const high = L.back + 24 * lan.k - f.y;
  const lay = (it, shade, alpha, slope = 0.2) => {
    const away = clamp((it.x - f.x) / high, -1.5, 1.5) - swing * 0.9;
    ctx.save();
    ctx.translate(it.x, it.y - 6 * it.k);
    ctx.transform(1, 0, -away, -slope, 0, 0);
    ctx.scale(it.k, it.k);
    ctx.globalAlpha = alpha * on;
    shade.draw(ctx);
    ctx.restore();
  };
  lay(L.items.tank, s.tankShade, 0.6);
  lay(L.items.horn, s.hornShade, 0.6);
  // Table legs draw long bars across the rug, and these swing the most.
  ctx.fillStyle = BLACK;
  const reach = Math.min(L.front - tv.y - 6, 116 * tv.k);
  for (const [x, y] of [
    [-122, 0],
    [-64, -16],
    [74, -18],
    [128, -2],
  ]) {
    const x0 = tv.x + x * tv.k;
    const y0 = tv.y + y * tv.k;
    const slant = (x0 - f.x) / high - swing * 2.4;
    for (let i = 0; i < 4; i++) {
      const w0 = (6 - i) * tv.k;
      const w1 = (17 - i * 3.6) * tv.k;
      const x1 = x0 + slant * reach;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + reach);
      g.addColorStop(0, `rgba(7,3,8,${0.2 * on})`);
      g.addColorStop(1, "rgba(7,3,8,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0 - w0, y0);
      ctx.lineTo(x0 + w0, y0);
      ctx.lineTo(x1 + w1, y0 + reach);
      ctx.lineTo(x1 - w1, y0 + reach);
      ctx.fill();
    }
  }
  ctx.restore();
};

/* --------------------------------------------------------------- moonlight */

/** How much of the glass each curtain leaves free, in window units. */
export const opening = (st) => {
  const l = st.curtain.L;
  const r = st.curtain.R;
  const edge = (from, to, v) => lerp(from, to, clamp(v));
  return {
    // Upper panes land far into the room, lower panes near the wall.
    far: [edge(-112, 8, l.v), edge(97, -8, r.v)],
    near: [edge(-122, 8, l.hem.v), 98],
  };
};

/** Lays the moonlit patch of floor wherever the curtains let it through. */
export const drawMoon = (ctx, st, s) => {
  const { L } = st;
  const o = opening(st);
  const box = s.moon.box;
  // Nested outlines make a soft edge along the cloth.
  for (const [inset, a] of [
    [0, 0.2],
    [3, 0.25],
    [6, 0.34],
    [9, 0.5],
    [12, 1],
  ]) {
    ctx.save();
    ctx.beginPath();
    let any = false;
    for (const [a0, b0, v0, v1] of PANES) {
      const [lo, hi] = v0 < 0.4 ? o.near : o.far;
      // Only a curtain's edge is soft; the bars stay as painted.
      const a1 = lo > -100 ? lo + inset : -120;
      const b1 = hi < 97 ? hi - inset : 124;
      const x0 = Math.max(a0 - (a0 < -90 ? 14 : 7), a1);
      const x1 = Math.min(b0 + (b0 > 90 ? 14 : 7), b1);
      if (x1 <= x0) continue;
      any = true;
      const q = [
        moonPoint(L, x0, v0 < 0.4 ? -0.05 : 0.39),
        moonPoint(L, x1, v0 < 0.4 ? -0.05 : 0.39),
        moonPoint(L, x1, v0 < 0.4 ? 0.39 : v1 + 0.08),
        moonPoint(L, x0, v0 < 0.4 ? 0.39 : v1 + 0.08),
      ];
      ctx.moveTo(...q[0]);
      for (const p of q.slice(1)) ctx.lineTo(...p);
      ctx.closePath();
    }
    if (any) {
      ctx.clip();
      ctx.globalAlpha = a;
      ctx.drawImage(s.moon.canvas, box.x, box.y, box.w, box.h);
    }
    ctx.restore();
    // Nothing is drawn across the glass: one pass is enough.
    if (o.far[0] < -100 && o.far[1] > 96 && inset === 0) {
      ctx.drawImage(s.moon.canvas, box.x, box.y, box.w, box.h);
      return;
    }
  }
};

/* ---------------------------------------------------------------- darkness */

const Q = 5; // room pixels per pixel of darkness

export const makeDark = (L) => {
  const c = document.createElement("canvas");
  c.width = Math.ceil(L.W / Q);
  c.height = Math.ceil(L.H / Q);
  return { canvas: c, ctx: c.getContext("2d") };
};

const hole = (ctx, x, y, r, a, mid = 0.45) => {
  if (a <= 0.004) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(0.5, `rgba(0,0,0,${a * mid})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
};

/** Night over the whole room, except where moon, screen or candle reach. */
export const drawDark = (ctx, st, s) => {
  const { L, t } = st;
  const lit = clamp(st.lamp.level);
  const dark = 1 - lit;
  if (dark < 0.01) return;
  const { canvas, ctx: d } = s.dark;
  const { window: win, tv, lantern: lan } = L.items;
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = "source-over";
  d.clearRect(0, 0, canvas.width, canvas.height);
  d.fillStyle = `rgba(${DARK},${0.93 * dark})`;
  d.fillRect(0, 0, canvas.width, canvas.height);
  d.setTransform(1 / Q, 0, 0, 1 / Q, 0, 0);
  d.globalCompositeOperation = "destination-out";

  const o = opening(st);
  const wide = clamp((o.far[1] - o.far[0]) / 200);
  const low = clamp((o.near[1] - o.near[0]) / 200);
  // Moon on the floor
  for (const [a0, b0, v0, v1] of PANES) {
    const [lo, hi] = v0 < 0.4 ? o.near : o.far;
    const x0 = Math.max(a0 - 6, lo);
    const x1 = Math.min(b0 + 6, hi);
    if (x1 <= x0) continue;
    const q = [
      moonPoint(L, x0, v0 - 0.03),
      moonPoint(L, x1, v0 - 0.03),
      moonPoint(L, x1, v1 + 0.03),
      moonPoint(L, x0, v1 + 0.03),
    ];
    d.fillStyle = `rgba(0,0,0,${v0 < 0.4 ? 0.8 : 0.66})`;
    d.beginPath();
    d.moveTo(...q[0]);
    for (const p of q.slice(1)) d.lineTo(...p);
    d.fill();
  }
  // and what bounces back off it, and off the window's own frame
  const [mx, my] = moonPoint(L, 0, 0.4);
  hole(d, mx, my, 330 * L.s, 0.34 * (wide * 0.5 + low * 0.5));
  hole(d, win.x, win.y - 230 * win.k, 330 * win.k, 0.5 * wide + 0.12);
  // The television, breathing with its picture
  const hum = 0.9 + 0.1 * noise(t * 5) + 0.35 * st.tv.burst;
  const cx = tv.x - 20 * tv.k;
  const cy = tv.y - 266 * tv.k;
  hole(d, cx, cy, 300 * tv.k, 0.62 * hum);
  hole(d, cx, tv.y - 20 * tv.k, 210 * tv.k, 0.3 * hum);
  // The candle in your hand
  const c = st.candle;
  if (c.k > 0.01) {
    const fl = 1 + 0.07 * noise(t * 7) + 0.04 * noise(t * 19);
    hole(d, c.x, c.y - 8, 215 * L.s * (L.wide ? 1 : 1.25) * fl, c.k, 0.62);
  }
  // The wick stays red a while
  if (st.lamp.age < 3)
    hole(
      d,
      lan.x,
      lan.y + 130 * lan.k,
      60 * lan.k,
      0.5 * (1 - st.lamp.age / 3),
    );

  ctx.save();
  ctx.clip(s.bareWall, "evenodd");
  ctx.drawImage(canvas, 0, 0, canvas.width * Q, canvas.height * Q);
  // Coloured light on top: the screen's own colour, then the candle's.
  const tint = (x, y, r, rgb, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  tint(cx, cy, 270 * tv.k, st.tv.tint, 0.26 * dark * hum);
  if (c.k > 0.01) tint(c.x, c.y - 8, 150 * L.s, "255,176,84", 0.2 * c.k);
  ctx.restore();
};

/** A slanted shaft from the window to its patch of floor. */
export const drawBeam = (ctx, st, _s) => {
  const { L } = st;
  const o = opening(st);
  const dark = 1 - clamp(st.lamp.level);
  const a = (0.05 + 0.1 * dark) * clamp((o.far[1] - o.far[0]) / 200);
  if (a < 0.01) return;
  const { x, y, k } = L.items.window;
  const x0 = Math.max(-92, o.far[0]);
  const x1 = Math.min(96, o.far[1]);
  const p = moonPoint(L, x1, 0.82);
  const q = moonPoint(L, x0, 0.82);
  const g = ctx.createLinearGradient(0, y - 380 * k, 0, p[1]);
  g.addColorStop(0, `rgba(240,230,180,${a * 0.4})`);
  g.addColorStop(0.55, `rgba(240,230,180,${a})`);
  g.addColorStop(1, "rgba(240,230,180,0)");
  ctx.fillStyle = g;
  for (const [m, w] of [
    [0, 1],
    [12, 0.8],
  ]) {
    ctx.globalAlpha = w * 0.6;
    ctx.beginPath();
    ctx.moveTo(x + (x0 + m) * k, y - 380 * k);
    ctx.lineTo(x + (x1 - m) * k, y - 400 * k);
    ctx.lineTo(p[0] - m * k, p[1]);
    ctx.lineTo(q[0] + m * k, q[1]);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

/** Dust that only shows inside the shaft. */
export const drawDust = (ctx, st) => {
  const { L, t } = st;
  const [lo, hi] = opening(st).far;
  const x0 = Math.max(-92, lo);
  const x1 = Math.min(96, hi);
  if (x1 - x0 < 20) return;
  const dark = 1 - clamp(st.lamp.level);
  const { x, y, k } = L.items.window;
  ctx.fillStyle = "#f5ecc4";
  for (let i = 0; i < 12; i++) {
    const u = ((i * 0.381 + t * 0.008 * (1 + (i % 3))) % 1) * 0.9 + 0.05;
    const v = (i * 0.617 + t * (0.012 + 0.004 * (i % 4))) % 1;
    const xx = lerp(x0, x1, u);
    const [fx, fy] = moonPoint(L, xx, 0.6);
    ctx.globalAlpha =
      Math.sin(v * Math.PI) * (0.25 + 0.4 * dark) * (0.6 + 0.4 * noise(t + i));
    ctx.beginPath();
    ctx.arc(
      lerp(x + xx * k, fx, v) + 6 * noise(t * 0.4 + i * 5),
      lerp(y - 300 * k, fy, v),
      1 + (i % 3) * 0.4,
      0,
      TAU,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};
