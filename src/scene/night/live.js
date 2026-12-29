import { clamp, damp, lerp, noise, smoothstep, TAU } from "../math";
import { suit } from "../shapes";
import { makeSprite } from "../sprite";
import { GLASS } from "../window";
import { drawChalk, makeChalk } from "./chalk";
import { createPen, ellipse, INK, sample } from "./ink";
import {
  bareWall,
  drawBeam,
  drawDark,
  drawDust,
  drawMoon,
  drawShadows,
  makeCast,
  makeDark,
  makeShade,
} from "./light";
import {
  NIGHT as C,
  DOME,
  grade,
  KNOBS,
  listBooks,
  moonBox,
  paintBook,
  paintBranch,
  paintCurtain,
  paintFront,
  paintHills,
  paintHorn,
  paintLantern,
  paintLetter,
  paintMoonlight,
  paintRoom,
  paintSky,
  paintTank,
  paintUnlit,
  SCREEN,
  SHELF_LEAN,
  shadeShelf,
} from "./room";
import {
  BALL_R,
  bloom,
  CARD,
  DRAPE,
  drawCrank,
  drawDing,
  drawJack,
  drawSmoke,
  FACES,
  GATHERED,
  paintBall,
  paintBloomSuit,
  paintBox,
  paintCard,
  paintCloud,
  paintDrape,
  paintFlame,
  paintFlower,
  paintLid,
  paintPetal,
  paintRodOf,
  paintStub,
} from "./toys";

/* The parts of the living room that move. */

const place = (ctx, it, fn, lean = 0) => {
  ctx.save();
  ctx.translate(it.x, it.y);
  ctx.scale(it.k, it.k);
  if (lean) ctx.rotate(lean);
  fn();
  ctx.restore();
};

/* ---------------------------------------------------------------- sprites */

/** The same picture in one flat colour. */
const tone = (spr, color) =>
  makeSprite(spr.w, spr.h, spr.ox, spr.oy, spr.res, (c) => {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(spr.canvas, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = color;
    c.fillRect(0, 0, spr.canvas.width, spr.canvas.height);
    c.restore();
  });

/**
 * A sprite that gets the light, shade and paper of the spot it stands on.
 * `m` takes its own units to room pixels.
 */
const graded = (L, dpr, m, w, h, ox, oy, paint) => {
  const res = Math.hypot(m.a, m.b) * dpr;
  const spr = makeSprite(w, h, ox, oy, res, paint);
  const raw = document.createElement("canvas");
  raw.width = spr.canvas.width;
  raw.height = spr.canvas.height;
  raw.getContext("2d").drawImage(spr.canvas, 0, 0);
  const c = spr.canvas.getContext("2d");
  const inv = m.inverse();
  c.save();
  c.transform(inv.a, inv.b, inv.c, inv.d, inv.e, inv.f);
  grade(c, L);
  c.restore();
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "destination-in";
  c.drawImage(raw, 0, 0);
  c.restore();
  return spr;
};

const matrixOf = (it, lean = 0) =>
  new DOMMatrix()
    .translate(it.x, it.y)
    .scale(it.k)
    .rotate((lean * 180) / Math.PI);

function* createSprites(L, dpr, room) {
  const it = L.items;
  const wr = it.window.k * dpr;
  const s = {
    sky: makeSprite(330, 520, 0, 0, wr, (c) => paintSky(c, 330, 520)),
    hills: makeSprite(330, 520, 0, 0, wr, (c) => paintHills(c, 330, 520)),
    branch: makeSprite(230, 260, 180, 110, wr, paintBranch),
  };
  yield;
  s.clouds = [0, 1, 2, 3].map((i) => {
    const w = 150 + i * 34;
    return makeSprite(w + 20, 44, w / 2 + 10, 14, wr, (c) =>
      paintCloud(c, i, w),
    );
  });
  s.cloth = {
    L: makeSprite(140, 440, 60, 6, wr, (c) => paintCurtain(c, -1)),
    R: makeSprite(120, 310, 78, 6, wr, (c) => paintCurtain(c, 1)),
  };
  yield;
  for (const side of ["L", "R"]) {
    const { w, h } = DRAPE[side];
    s.cloth[`${side}wide`] = makeSprite(w, h, 0, 0, wr, (c) =>
      paintDrape(c, side),
    );
    yield;
  }
  s.dusk = Object.fromEntries(
    Object.entries(s.cloth).map(([id, spr]) => [id, tone(spr, "#0b060d")]),
  );
  yield;

  const lr = it.letter.k * dpr;
  s.letter = makeSprite(170, 130, 95, 65, lr, paintLetter);
  s.letterShade = makeShade(
    makeSprite(110, 80, 55, 40, 0.5, (c) => {
      c.rotate(0.07);
      c.fillRect(-46, -28, 92, 57);
    }),
  );
  const lk = it.lantern.k * dpr;
  s.lantern = makeSprite(100, 190, 50, 6, lk, (c) => paintLantern(c));
  s.cold = makeSprite(100, 190, 50, 6, lk, (c) => paintLantern(c, false));
  s.flames = [0, 1, 2, 3].map((i) =>
    makeSprite(24, 44, 12, 34, 2 * dpr, (c) => paintFlame(c, i)),
  );
  s.stub = makeSprite(40, 48, 20, 10, 2 * dpr, paintStub);
  s.glow = makeSprite(256, 256, 128, 128, 1, (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 128);
    g.addColorStop(0, "rgba(255,206,120,.5)");
    g.addColorStop(0.35, "rgba(240,170,80,.18)");
    g.addColorStop(1, "rgba(240,170,80,0)");
    c.fillStyle = g;
    c.fillRect(-128, -128, 256, 256);
  });
  yield;

  const tk = it.tank.k * dpr;
  s.tank = graded(L, dpr, matrixOf(it.tank), 170, 222, 85, 208, paintTank);
  s.tankShade = makeShade(s.tank);
  s.fishHead = makeSprite(30, 26, 0, 13, tk * 1.2, paintFishHead);
  s.fishTail = makeSprite(20, 26, 16, 13, tk * 1.2, paintFishTail);
  s.shine = makeSprite(140, 100, 70, 170, tk, paintShine);
  yield;
  const hk = it.horn.k * dpr;
  s.horn = graded(L, dpr, matrixOf(it.horn), 150, 142, 75, 132, paintHorn);
  s.flower = makeSprite(120, 160, 100, 80, hk * 1.15, paintFlower);
  s.hornShade = makeShade(
    makeSprite(190, 210, 105, 200, 0.6, (c) => {
      c.drawImage(s.horn.canvas, -75, -132, 150, 142);
      c.translate(14, -124);
      c.rotate(-0.42);
      s.flower.draw(c);
    }),
  );
  yield;
  const bm = matrixOf(it.box, 0.012);
  s.box = graded(L, dpr, bm, 120, 64, 54, 58, paintBox);
  s.lid = graded(
    L,
    dpr,
    bm.translate(48, -50).scale(-1, 1),
    112,
    18,
    8,
    12,
    paintLid,
  );
  const tvr = it.tv.k * dpr;
  s.rodL = makeSprite(100, 90, 86, 80, tvr, (c) => paintRodOf(c, -1));
  s.rodR = makeSprite(90, 100, 16, 90, tvr, (c) => paintRodOf(c, 1));
  s.rodLShade = makeShade(s.rodL, 44);
  s.rodRShade = makeShade(s.rodR, 44);
  s.snow = [0, 1, 2].map(makeStatic);
  yield;
  // A bit larger than life: thrown cards come towards you.
  s.cards = Array.from({ length: FACES }, (_, f) =>
    makeSprite(40, 54, 20, 27, L.s * dpr * 1.3, (c) => paintCard(c, f)),
  );
  s.cardBack = makeSprite(40, 54, 20, 27, L.s * dpr * 1.3, (c) =>
    paintCard(c, -1),
  );
  s.cardShade = makeShade(s.cardBack, 16);
  s.ball = makeSprite(56, 56, 28, 28, L.walk.k * dpr, paintBall);
  s.petal = makeSprite(24, 36, 12, 32, L.s * dpr * 1.2, paintPetal);
  s.suits = [0, 1, 2, 3].map((i) =>
    makeSprite(40, 40, 20, 20, L.s * dpr * 1.2, (c) => paintBloomSuit(c, i)),
  );
  yield;
  if (it.clock) {
    const ck = it.clock.k * dpr;
    s.pendulum = makeSprite(44, 182, 22, 4, ck, paintPendulum);
    s.hourHand = makeSprite(16, 36, 8, 26, ck * 1.3, (c) =>
      paintHand(c, 15, 4),
    );
    s.minuteHand = makeSprite(16, 48, 8, 36, ck * 1.3, (c) =>
      paintHand(c, 25, 2.8),
    );
    s.clockDoor = pathOf(CLOCK_DOOR);
  }
  s.books = [];
  if (it.shelf) {
    const base = matrixOf(it.shelf, SHELF_LEAN);
    for (const b of listBooks()) {
      const m = base.translate(b.x, b.y).rotate((b.lean * 180) / Math.PI);
      const spr = graded(L, dpr, m, b.w + 8, b.h + 10, 4, b.h + 6, (c) => {
        paintBook(c, b);
        // The case shades its right side; so do its books.
        c.save();
        c.globalCompositeOperation = "source-atop";
        c.rotate(-b.lean);
        c.translate(-b.x, -b.y);
        c.fillStyle = shadeShelf(c);
        c.fillRect(-120, -560, 240, 580);
        c.restore();
      });
      const mid = m.transformPoint(new DOMPoint(b.w / 2, -b.h / 2));
      s.books.push({ ...b, spr, at: { x: mid.x, y: mid.y } });
      if (s.books.length % 3 === 0) yield;
    }
  }
  yield;
  s.cast = makeCast();
  s.bareWall = bareWall(L);
  s.glass = pathOf(GLASS);
  s.screen = pathOf(SCREEN);
  s.dome = pathOf(DOME);
  s.dark = makeDark(L);
  s.moon = makeMoon(L, dpr, room);
  yield;
  s.chalk = yield* makeChalk(L, dpr);
  return s;
}

const pathOf = (pts) => {
  const p = new Path2D();
  sample(pts, true, 7).forEach(([x, y], i) => {
    if (i) p.lineTo(x, y);
    else p.moveTo(x, y);
  });
  p.closePath();
  return p;
};

/** The floor under the window as the moon shows it, cut to the four panes. */
const makeMoon = (L, dpr, room) => {
  const box = moonBox(L);
  const c = document.createElement("canvas");
  c.width = Math.round(box.w * dpr);
  c.height = Math.round(box.h * dpr);
  const ctx = c.getContext("2d");
  ctx.drawImage(
    room,
    box.x * dpr,
    box.y * dpr,
    c.width,
    c.height,
    0,
    0,
    c.width,
    c.height,
  );
  ctx.setTransform(dpr, 0, 0, dpr, -box.x * dpr, -box.y * dpr);
  paintMoonlight(ctx, L);
  const mask = document.createElement("canvas");
  mask.width = c.width;
  mask.height = c.height;
  const m = mask.getContext("2d");
  m.setTransform(dpr, 0, 0, dpr, -box.x * dpr, -box.y * dpr);
  paintMoonlight(m, L, true);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(mask, 0, 0);
  return { canvas: c, box };
};

const makeStatic = (seed) =>
  makeSprite(110, 84, 0, 0, 1, (c) => {
    const img = c.createImageData(110, 84);
    let a = seed * 971 + 7;
    for (let i = 0; i < img.data.length; i += 4) {
      a = (a * 16807) % 2147483647;
      const v = (a % 255) * (0.35 + 0.65 * ((i / 440) % 7 > 2));
      img.data[i] = v;
      img.data[i + 1] = v * 0.95;
      img.data[i + 2] = v * 0.8;
      img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });

const CLOCK_DOOR = [
  [-23, -132, 1],
  [25, -134, 1],
  [20, -230],
  [27, -304],
  [5, -321],
  [-15, -304],
  [-23, -220],
];

const paintPendulum = (ctx) => {
  const pen = createPen(ctx, 5);
  pen.line(
    [
      [0, 0],
      [0, 142],
    ],
    { w: 3, color: C.mustard, taper: 0, wob: 0.6 },
  );
  pen.shape(ellipse(0, 150, 17, 17, 9), { fill: C.mustard, w: 2.4, blotch: 0 });
  suit(ctx, 1, 0, 150.5, 8.4, INK);
};

const paintHand = (ctx, l, w) => {
  const pen = createPen(ctx, 6 + l);
  pen.line(
    [
      [0, 7],
      [0, -l * 0.55],
      [0, -l],
    ],
    { w, taper: 0.12, wob: 0.4 },
  );
  pen.shape(
    [
      [0, -l - 6, 1],
      [4.4, -l + 5],
      [0, -l + 8, 1],
      [-4.4, -l + 5],
    ],
    { fill: INK, w: 0.8, again: 0, blotch: 0, edge: 0 },
  );
};

const paintFishHead = (ctx) => {
  const pen = createPen(ctx, 71);
  pen.shape(
    [
      [27, 1, 1],
      [16, -10],
      [7, -7],
      [8, 7],
      [16, 9],
    ],
    { fill: C.bone, w: 2, again: 0, blotch: 0 },
  );
  pen.dot(17, -2, 3);
  pen.line(
    [
      [26, 2],
      [18, 4],
    ],
    { w: 1.6, wob: 0.2 },
  );
};

const paintFishTail = (ctx) => {
  createPen(ctx, 72).shape(
    [
      [1, 0, 1],
      [-11, -9, 1],
      [-7, 0],
      [-11, 9, 1],
    ],
    { fill: C.bone, w: 1.6, again: 0, blotch: 0 },
  );
};

const paintShine = (ctx) => {
  const pen = createPen(ctx, 73);
  pen.line(
    [
      [-50, -84],
      [-54, -120],
      [-42, -154],
    ],
    { w: 4.5, color: "#dfe8c8", alpha: 0.5, taper: 0.4, wob: 0.4 },
  );
  pen.line(
    [
      [52, -78],
      [55, -104],
    ],
    { w: 2.6, color: "#dfe8c8", alpha: 0.4, taper: 0.4, wob: 0.4 },
  );
};

/* ----------------------------------------------------- through the window */

/** The view through the glass; units are the window's (330 x 520). */
const drawOutside = (ctx, st, s) => {
  const { t, px, py } = st;
  ctx.save();
  ctx.translate(-px * 3, -py * 2);
  s.sky.draw(ctx);
  ctx.restore();
  s.clouds.forEach((cloud, i) => {
    const w = 150 + i * 34;
    const x = ((t * (4 + i * 1.6) + i * 160) % (330 + w * 2)) - w;
    ctx.save();
    ctx.translate(x, 96 + i * 52 + (i % 2) * 14);
    cloud.draw(ctx);
    ctx.restore();
  });
  ctx.save();
  ctx.translate(-px * 8, -py * 4);
  s.hills.draw(ctx);
  ctx.restore();
  // The branch leans on the wind
  ctx.save();
  ctx.translate(330 - px * 15 + 6, 214 - py * 7);
  ctx.rotate(0.035 * Math.sin(t * 0.8) + 0.02 * noise(t * 1.7));
  s.branch.draw(ctx);
  ctx.restore();
};

/* --------------------------------------------------------------- curtains */

const edgesAt = (table, y) => {
  let i = 1;
  while (i < table.length - 1 && table[i][0] < y) i++;
  const [y0, a0, b0] = table[i - 1];
  const [y1, a1, b1] = table[i];
  const v = clamp((y - y0) / (y1 - y0));
  return [lerp(a0, a1, v), lerp(b0, b1, v)];
};

// Where the cloth hangs from, and how wide it is once drawn.
const HANG = {
  L: { x: -146, shut: [-4, 156], sway: 26, beat: 1.1, phase: 0 },
  R: { x: 140, shut: [-150, 10], sway: 22, beat: 1.25, phase: 1 },
};

/** Both curtains in window units; `set` is the cloth or its dark double. */
const drawCurtains = (ctx, st, set) => {
  const strips = 28;
  const g = st.curtain.sway.v;
  for (const side of ["L", "R"]) {
    const { x, shut, sway, beat, phase } = HANG[side];
    const c = st.curtain[side];
    const push = (v) =>
      (g * sway + 3.2 * Math.sin(st.t * beat + phase - v * 3.4)) * v * v * 1.35;
    const closed = Math.max(c.v, c.hem.v, 0);
    ctx.save();
    ctx.translate(x, -458);
    if (closed > 0.015) {
      const wide = set[`${side}wide`];
      const { canvas, h } = wide;
      const sh = canvas.height / strips;
      const dh = h / strips;
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * smoothstep(closed / 0.05);
      const rush = clamp((c.vel - c.hem.vel) * 0.06, -0.2, 0.2);
      for (let i = 0; i < strips; i++) {
        const v = i / strips;
        const y = i * dh;
        const k = lerp(c.v, c.hem.v, v) + rush * Math.sin(v * Math.PI);
        const [a0, b0] = edgesAt(GATHERED[side], y);
        const x0 = lerp(a0, shut[0], k) + push(v);
        const x1 = lerp(b0, shut[1], k) + push(v);
        ctx.drawImage(
          canvas,
          0,
          i * sh,
          canvas.width,
          sh + 1,
          x0,
          y,
          x1 - x0,
          dh + 0.8,
        );
      }
      ctx.globalAlpha = a;
    }
    // Tied back it is the curtain of the painting; letting go undoes the tie.
    const tied = 1 - smoothstep((closed - 0.03) / 0.09);
    if (tied > 0.01) {
      ctx.globalAlpha *= tied;
      set[side].drawCloth(ctx, push);
    }
    ctx.restore();
  }
};

/* ------------------------------------------------------------- the big set */

const drawTv = (ctx, st, s) => {
  const it = st.L.items.tv;
  const tv = st.tv;
  place(
    ctx,
    it,
    () => {
      ctx.save();
      ctx.clip(s.screen);
      ctx.fillStyle = "#0b090b";
      ctx.fillRect(-140, -360, 240, 190);
      const pic = tv.img;
      if (pic?.complete && pic.naturalWidth)
        cover(ctx, pic, -129, -349, 214, 165, 0.5 + 0.5 * Math.sin(tv.pan));
      if (tv.burst > 0 || !pic) {
        const n = Math.floor(st.t * 24);
        ctx.globalAlpha = pic
          ? Math.min(1, Math.sin(clamp(tv.burst) * Math.PI) * 1.6)
          : 0.8;
        ctx.drawImage(s.snow[n % 3].canvas, -130, -350, 218, 168);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      // Shade only where the glass meets its frame, the picture stays clean.
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.stroke(s.screen);
      // Knobs
      ctx.lineCap = "round";
      ctx.lineWidth = 3.4;
      for (const [y, r] of KNOBS) {
        const a = y * 0.1 + tv.dial.v * (r > 13 ? 1 : 0.35);
        const c = Math.cos(a) * r * 0.76;
        const n = Math.sin(a) * r * 0.76;
        ctx.beginPath();
        ctx.moveTo(118 - c, y - n);
        ctx.lineTo(118 + c, y + n);
        ctx.stroke();
      }
      ctx.translate(-2, -382);
      ctx.save();
      ctx.rotate(tv.wag.v);
      s.rodL.draw(ctx);
      ctx.restore();
      ctx.rotate(tv.wag.v * -0.8);
      s.rodR.draw(ctx);
    },
    0.012,
  );
};

/** Fills a box with an image; `pan` 0..1 slides along what does not fit. */
const cover = (ctx, img, x, y, w, h, pan) => {
  const r = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / r;
  const sh = h / r;
  ctx.drawImage(
    img,
    (img.naturalWidth - sw) * pan,
    (img.naturalHeight - sh) * pan,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
};

const drawBox = (ctx, st, s) => {
  const { box } = st;
  place(
    ctx,
    st.L.items.box,
    () => {
      const shake = box.fuse > 0 ? noise(st.t * 40) * 1.6 : 0;
      ctx.translate(shake, 0);
      ctx.rotate(shake * 0.012);
      const lid = clamp(box.lid.v, 0, 2.9);
      // Open, the lid hangs behind the spring; shut, it sits on the box.
      const drawLid = () => {
        ctx.save();
        ctx.translate(48, -50);
        ctx.scale(-1, 1);
        ctx.rotate(-lid);
        s.lid.draw(ctx);
        ctx.restore();
      };
      if (lid > 0.5) drawLid();
      s.box.draw(ctx);
      if (box.ext.v > 0.03) {
        ctx.save();
        ctx.translate(0, -49);
        drawJack(ctx, s, box.ext.v, box.bend.v);
        ctx.restore();
      }
      if (lid <= 0.5) drawLid();
      drawCrank(ctx, 61, -29, 15, box.crank, C.mustard);
    },
    0.012,
  );
};

/* --------------------------------------------------------------- the toys */

const drawClock = (ctx, st, s) => {
  const it = st.L.items.clock;
  if (!it) return;
  const c = st.clock;
  place(
    ctx,
    it,
    () => {
      ctx.save();
      // Swung too wide for its case, the bob comes out through the door.
      if (c.amp < 0.19) ctx.clip(s.clockDoor);
      ctx.translate(4, -326);
      ctx.rotate(c.swing);
      s.pendulum.draw(ctx);
      ctx.restore();
      // Hands show the visitor's own time, unless somebody just poked them.
      for (const [a, spr] of [
        [c.hour, s.hourHand],
        [c.minute, s.minuteHand],
      ]) {
        ctx.save();
        ctx.translate(5, -388);
        ctx.rotate(a);
        spr.draw(ctx);
        ctx.restore();
      }
      ctx.fillStyle = C.blood;
      ctx.beginPath();
      ctx.arc(5, -388, 3.6, 0, TAU);
      ctx.fill();
      drawDing(ctx, 5, -388, 50, c.ding, Math.floor(c.ding * 6) + 3);
    },
    0.035,
  );
};

const drawBooks = (ctx, st, s) => {
  const it = st.L.items.shelf;
  if (!it) return;
  place(
    ctx,
    it,
    () => {
      s.books.forEach((b, i) => {
        const p = st.books[i];
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.lean);
        if (p) {
          // Leaning, a book turns on the corner it leans over.
          const a = p.tilt.v;
          const pivot = a > 0 ? b.w : 0;
          ctx.translate(pivot, 0);
          ctx.rotate(a);
          ctx.translate(-pivot, -p.out.v * 11);
          const k = 1 + p.out.v * 0.1;
          ctx.translate(b.w / 2, 0);
          ctx.scale(k, k);
          ctx.translate(-b.w / 2, 0);
        }
        b.spr.draw(ctx);
        ctx.restore();
      });
    },
    SHELF_LEAN,
  );
};

const drawTank = (ctx, st, s) => {
  const f = st.fish;
  place(ctx, st.L.items.tank, () => {
    ctx.rotate(st.tank.v);
    s.tank.draw(ctx);
    ctx.save();
    ctx.clip(s.dome);
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir || 0.01, 1);
    ctx.rotate(f.pitch);
    const wag = Math.sin(f.beat) * (3 + Math.min(f.speed, 160) * 0.035);
    // Bones only
    ctx.strokeStyle = C.bone;
    ctx.lineCap = "round";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.quadraticCurveTo(-8, 0.5, -25, wag);
    ctx.stroke();
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const x = 6 - i * 5.6;
      const h = 10 - i * 1.4;
      const y = (i / 5) ** 2 * wag * 0.8;
      ctx.moveTo(x - 3, y - h);
      ctx.lineTo(x, y);
      ctx.lineTo(x - 3, y + h);
    }
    ctx.stroke();
    s.fishHead.draw(ctx);
    ctx.translate(-24, wag);
    ctx.rotate(wag * -0.05);
    s.fishTail.draw(ctx);
    ctx.restore();
    ctx.strokeStyle = C.bone;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = 0.8;
    for (const b of st.bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    s.shine.draw(ctx);
  });
};

const drawHorn = (ctx, st, s) => {
  const h = st.horn;
  place(ctx, st.L.items.horn, () => {
    s.horn.draw(ctx);
    // Record
    ctx.save();
    ctx.translate(-6, -64);
    ctx.scale(1, 0.2);
    ctx.rotate(h.turn);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#5b4552";
    ctx.lineWidth = 1.6;
    for (const q of [22, 30, 38]) {
      ctx.beginPath();
      ctx.arc(0, 0, q, 0.3, 2.4);
      ctx.stroke();
    }
    ctx.fillStyle = C.blood;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.bone;
    ctx.fillRect(4, -2.5, 7, 5);
    ctx.restore();
    drawCrank(ctx, 76, -31, 19, h.crank, C.bone);
    // The flower breathes, and swells when it has something to say.
    const p = h.puff.v;
    ctx.translate(14, -124);
    ctx.rotate(-0.42 + 0.02 * Math.sin(st.t * 0.9) + p * 0.05);
    ctx.scale(1 + p * 0.1, 1 + p * 0.16);
    s.flower.draw(ctx);
  });
};

const drawBall = (ctx, st, s) => {
  const b = st.ball;
  ctx.save();
  ctx.globalAlpha = hush(st.L, b.x, b.y);
  ctx.translate(b.x, b.floor);
  const h = clamp(1 - (b.floor - b.r - b.y) / (260 * b.k));
  ctx.fillStyle = `rgba(5,2,4,${0.55 * h})`;
  ctx.beginPath();
  ctx.ellipse(0, 1, b.r * (0.7 + 0.4 * h), b.r * 0.22, 0, 0, TAU);
  ctx.fill();
  ctx.translate(-b.x, -b.floor);
  ctx.translate(b.x, b.y);
  // Stretched along the way it flies, flattened where it lands
  const v = Math.hypot(b.vx, b.vy);
  const long = clamp((v / st.L.s - 300) / 5200, 0, 0.16);
  if (long > 0.005) {
    const a = Math.atan2(b.vy, b.vx);
    ctx.rotate(a);
    ctx.scale(1 + long, 1 - long * 0.7);
    ctx.rotate(-a);
  }
  const k = b.k * (1 + b.near.v * 0.18);
  ctx.scale(k * (1 + b.squash.v * 0.5), k * (1 - b.squash.v));
  ctx.rotate(b.rot);
  s.ball.draw(ctx);
  ctx.restore();
};

/**
 * How much of something passing behind the words may show: all of it in the
 * open, a shadow of it behind the text.
 */
const hush = (L, x, y) => {
  const { x: tx, y: ty, w, h } = L.text;
  const m = 26 * L.s;
  const out = Math.max(tx - x, x - tx - w, ty - y, y - ty - h);
  return lerp(0.2, 1, clamp(out / m));
};

const drawCard = (ctx, st, s, c) => {
  const k = st.L.s * c.k;
  ctx.save();
  if (c.down) {
    ctx.translate(c.x, c.y);
    ctx.transform(1, 0, -0.18, 0.5, 0, 0);
    ctx.rotate(c.rot);
    ctx.scale(k, k);
    ctx.globalAlpha = 0.7 * c.fade;
    ctx.translate(2, 5);
    s.cardShade.draw(ctx);
    ctx.translate(-2, -5);
    ctx.globalAlpha = c.fade;
  } else {
    // Bright as it leaves the hat, dim while it falls behind the words.
    ctx.globalAlpha = Math.max(hush(st.L, c.x, c.y), 1 - c.age * 2.6);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    const turn = Math.cos(c.flip);
    ctx.scale(k, k * (Math.sign(turn) || 1) * Math.max(0.12, Math.abs(turn)));
  }
  (Math.cos(c.flip) > 0 ? s.cards[c.face] : s.cardBack).draw(ctx);
  ctx.restore();
};

const drawLantern = (ctx, st, s) => {
  const { lamp, t } = st;
  const lan = st.L.items.lantern;
  const on = clamp(lamp.level, 0, 1.2);
  ctx.save();
  ctx.translate(lan.x, lan.y);
  ctx.scale(lan.k, lan.k);
  ctx.rotate(lamp.a);
  if (on < 0.99) s.cold.draw(ctx);
  ctx.globalAlpha = clamp(on);
  s.lantern.draw(ctx);
  ctx.globalAlpha = 1;
  const fl = 1 + 0.1 * noise(t * 7) + 0.05 * noise(t * 17);
  if (lamp.flame > 0.03) {
    ctx.save();
    ctx.translate(1, 138);
    ctx.rotate(-lamp.a * 1.6 - lamp.v * 0.12 + 0.12 * noise(t * 5));
    ctx.scale(0.55 + 0.45 * lamp.flame, lamp.flame * fl);
    s.flames[Math.floor(t * 9) % 4].draw(ctx);
    ctx.restore();
  }
  if (on > 0.02) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.75 * fl * clamp(on);
    ctx.translate(1, 134);
    ctx.scale(2.1 * fl, 2.1 * fl);
    s.glow.draw(ctx);
  }
  ctx.restore();
};

/** Moths want the brightest thing in the room: lamp, moon or screen. */
const drawMoths = (ctx, st) => {
  const { L, t, moths } = st;
  const lan = L.items.lantern;
  const win = L.items.window;
  const lit = st.lamp.level > 0.4;
  const open = st.curtain.L.v + st.curtain.R.v < 1.2;
  const goal = lit
    ? [lan.x, lan.y + 130 * lan.k]
    : open
      ? [win.x + 14 * win.k, win.y - 250 * win.k]
      : [L.items.tv.x - 20 * L.items.tv.k, L.items.tv.y - 260 * L.items.tv.k];
  moths.x = moths.x === null ? goal[0] : damp(moths.x, goal[0], 1.3, st.dt);
  moths.y = moths.y === null ? goal[1] : damp(moths.y, goal[1], 1.3, st.dt);
  const wide = lit ? 1 : 1.5;
  for (let i = 0; i < 3; i++) {
    const a = t * (0.9 + i * 0.33) + i * 2.1;
    const R = (46 + i * 20) * L.s * wide;
    const x = moths.x + Math.cos(a) * R + 16 * noise(t * 1.4 + i * 7);
    const y =
      moths.y + Math.sin(a * 1.3) * R * 0.6 + 14 * noise(t * 1.7 + i * 3);
    const fl = 0.3 + 0.7 * Math.abs(Math.sin(t * 17 + i * 2));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(a) * 0.6);
    ctx.fillStyle = lit ? "#cbb98d" : "#3b3340";
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(d * 8 * fl, -9, d * 9 * fl, -1);
      ctx.quadraticCurveTo(d * 6 * fl, 6, 0, 2);
      ctx.fill();
    }
    ctx.fillStyle = INK;
    ctx.fillRect(-0.9, -3, 1.8, 6);
    ctx.restore();
  }
};

/* ------------------------------------------------------------- everything */

const drawScene = (ctx, st, s) => {
  const { L } = st;
  const dark = 1 - clamp(st.lamp.level);

  // On the painted wall
  st.motifs.forEach((m, i) => {
    if (m.v > 0.02) bloom(ctx, s, L.motifs[i], m.v);
  });
  place(ctx, L.items.window, () => drawCurtains(ctx, st, s.cloth));
  if (dark > 0.01) drawChalk(ctx, st, s, dark);
  drawClock(ctx, st, s);
  drawBooks(ctx, st, s);
  const le = L.items.letter;
  ctx.save();
  ctx.translate(le.x - 26 * le.k, le.y - 12 * le.k);
  ctx.rotate(st.letter.v);
  ctx.translate(26 * le.k, 12 * le.k);
  ctx.scale(le.k, le.k);
  s.letter.draw(ctx);
  ctx.restore();
  drawTv(ctx, st, s);
  drawBox(ctx, st, s);

  // On the floor, back to front
  const line = L.items.tank.y - 6 * L.s;
  for (const c of st.cards)
    if (c.on && c.down && c.y < line) drawCard(ctx, st, s, c);
  drawTank(ctx, st, s);
  drawHorn(ctx, st, s);
  for (const c of st.cards)
    if (c.on && c.down && c.y >= line) drawCard(ctx, st, s, c);
  drawBall(ctx, st, s);
  drawLantern(ctx, st, s);
  for (const c of st.cards) if (c.on && !c.down) drawCard(ctx, st, s, c);
  drawMoths(ctx, st);

  drawDust(ctx, st);
  if (dark > 0.01) {
    drawDark(ctx, st, s);
    // Cloth against the glass is lit from behind: it glows instead of vanishing.
    place(ctx, L.items.window, () => {
      ctx.clip(s.glass);
      ctx.globalAlpha = 0.66 * dark;
      drawCurtains(ctx, st, s.dusk);
    });
    drawChalk(ctx, st, s, 0.34 * dark, true);
  }
  if (st.lamp.age < 2.6) {
    const lan = L.items.lantern;
    const d = 132 * lan.k;
    drawSmoke(
      ctx,
      lan.x - Math.sin(st.lamp.a) * d,
      lan.y + Math.cos(st.lamp.a) * d,
      lan.k,
      st.lamp.age,
      st.t,
    );
  }
  const c = st.candle;
  if (c.k > 0.02) {
    ctx.save();
    ctx.globalAlpha = clamp(c.k * 1.4);
    ctx.translate(c.x, c.y);
    const k = 0.92 * (L.wide ? L.s : 0.9);
    ctx.scale(k, k);
    s.stub.draw(ctx);
    ctx.translate(0, -5);
    ctx.rotate(clamp(-c.vx * 0.0011, -0.7, 0.7) + 0.1 * noise(st.t * 5));
    const fl = 1 + 0.1 * noise(st.t * 8);
    ctx.scale(0.92, 0.92 * fl);
    s.flames[Math.floor(st.t * 9) % 4].draw(ctx);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.5 * c.k;
    s.glow.draw(ctx);
    ctx.restore();
  }

  if (!st.rings.length) return;
  // Sound crosses the room but stays off the wall with the words on it.
  ctx.save();
  const p = L.panel;
  ctx.beginPath();
  ctx.rect(L.left, L.top, L.right - L.left, L.front - L.top);
  ctx.rect(p.x, p.y, p.w, p.h);
  ctx.clip("evenodd");
  for (const n of st.rings) drawRing(ctx, n);
  ctx.restore();
};

/** Sound travelling out: a scratched ring that breaks up as it dies. */
const drawRing = (ctx, n) => {
  const pen = createPen(ctx, n.seed);
  const life = 1 - n.r / n.R;
  const a = clamp(life * 1.5);
  const arcs = 7;
  for (let i = 0; i < arcs; i++) {
    const a0 = (i / arcs) * TAU + n.seed;
    const a1 = a0 + (TAU / arcs) * (0.55 + 0.4 * life);
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const q = lerp(a0, a1, j / 6);
      pts.push([n.x + Math.cos(q) * n.r, n.y + Math.sin(q) * n.r]);
    }
    pen.line(pts, {
      w: (2.4 + 5 * life) * n.loud,
      color: C.moon,
      alpha: a * 0.9,
      wob: 2.6,
      taper: 0.3,
      step: 12,
    });
    if (n.r > 40)
      pen.line(
        pts.map(([x, y]) => [n.x + (x - n.x) * 0.9, n.y + (y - n.y) * 0.9]),
        {
          w: 2.6 * n.loud,
          color: C.bloodLight,
          alpha: a * 0.8,
          wob: 2.6,
          taper: 0.4,
          step: 14,
        },
      );
  }
};

/** Everything soft: what the lamp shades and what the moon cuts through. */
const drawShade = (ctx, st, s) => {
  drawShadows(ctx, st, s);
  drawBeam(ctx, st);
};

export const night = {
  ballRadius: BALL_R,
  card: CARD,
  faces: FACES,
  paintUnlit,
  paintRoom,
  paintFront,
  createSprites,
  moonBox,
  drawOutside,
  drawMoon,
  drawShade,
  drawScene,
};
