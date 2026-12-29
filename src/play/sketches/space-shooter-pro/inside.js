import { clamp, TAU } from "../../../scene/math";
import { DASH, DOTS, ring, segment, TONE } from "../../inside";
import { DISPLAY, label } from "../../lettering";
import { TILE } from "./map";
import { KIND, VX, VY, WORDS, X, Y } from "./pool";
import { WORLD } from "./tube";

/*
  "See inside" the television.

  On the picture: the rows of tiles, the real hit circles, whom a cursed enemy
  has picked and why, and what the boss is about to do.
  Behind the speaker cloth: the bullet pool itself, one cell per bullet, with
  the chain of free ones, and the strip of map with the rows being drawn.
*/

const PINK = "#ff9ad6";
const CELL = ["#2c2229", "#b0ec78", "#ff7a6e", "#ec60be", "#ff9ad6"];

export const drawOverPicture = (pic, g) => {
  const { host, L, ship, enemies, boss, rows, map, pool, muzzle } = g;
  const w = host.words;
  const size = 15 / L.k; // 15 px once it is on the glass
  pic.save();

  // Rows: only these exist for the renderer
  for (let j = 0; j <= rows.count; j++) {
    const y = rows.offset + j * TILE;
    segment(pic, 0, y, WORLD, y, "rgba(143,192,216,.42)", 1, DOTS);
    if (j < rows.count && y > 40 && y < WORLD - 120 && !host.narrow) {
      const r = (((rows.first + j) % map.rows) + map.rows) % map.rows;
      label(pic, String(r), WORLD - 16, y + TILE / 2, {
        color: TONE.blue,
        align: "right",
        size,
      });
    }
  }

  // Where each shot will be in a tenth of a second
  pic.strokeStyle = "rgba(255,160,150,.9)";
  pic.lineWidth = 1.3;
  pic.beginPath();
  for (let n = 0; n < pool.capacity; n++) {
    const at = n * WORDS;
    if (pool.i[at + KIND] !== g.ORB) continue;
    const x = pool.f[at + X];
    const y = pool.f[at + Y];
    pic.moveTo(x, y);
    pic.lineTo(x + pool.f[at + VX] * 0.16, y + pool.f[at + VY] * 0.16);
  }
  pic.stroke();

  for (const e of enemies) {
    if (e.wait > 0 || e.dead) continue;
    if (e.kind === "boss") {
      pic.beginPath();
      pic.ellipse(e.x, e.y, e.r * 1.75, e.r, 0, 0, TAU);
      pic.strokeStyle = TONE.gold;
      pic.lineWidth = 1.6;
      pic.setLineDash(DASH);
      pic.stroke();
      pic.setLineDash([]);
    } else {
      ring(pic, e.x, e.y, e.r, e.curse > 0 ? PINK : TONE.gold, 1.4);
    }
  }

  // The curse: distance to everybody, and the shortest one wins
  for (const e of enemies) {
    if (!(e.curse > 0) || e.dead) continue;
    // Every candidate gets a line; only the closest few get their number
    const near = enemies
      .filter((o) => o !== e && !o.dead && !(o.wait > 0) && !(o.curse > 0))
      .map((o) => ({ o, d: Math.hypot(o.x - e.x, o.y - e.y) }))
      .sort((a, b) => a.d - b.d);
    near.forEach(({ o, d }, order) => {
      const chosen = o === e.target;
      segment(
        pic,
        e.x,
        e.y,
        o.x,
        o.y,
        chosen ? PINK : "rgba(255,196,232,.5)",
        chosen ? 3 : 1,
        chosen ? undefined : DASH,
      );
      if (chosen || (order < 4 && !host.narrow))
        label(pic, String(Math.round(d)), (e.x + o.x) / 2, (e.y + o.y) / 2, {
          color: chosen ? "#ffe0f3" : "#e6bcd6",
          align: "center",
          size: chosen ? size * 1.15 : size * 0.95,
        });
    });
    label(
      pic,
      `${w.cursed} ${Math.ceil(e.curse)} s`,
      clamp(e.x, 70, WORLD - 70),
      e.y + e.r + 24,
      { color: PINK, align: "center", size },
    );
  }

  if (!ship.gone) {
    ring(pic, ship.x, ship.y, g.SHIP_R, TONE.green, 2);
    if (ship.beam > 0) {
      for (const s of [-1, 1])
        segment(
          pic,
          ship.x + s * g.LASER.half,
          ship.y - 24,
          ship.x + s * g.LASER.half,
          0,
          "#c9fbff",
          1.6,
          DASH,
        );
      if (ship.beamHits > 0)
        label(
          pic,
          w.pierce.replace("{n}", ship.beamHits),
          clamp(ship.x + 22, 10, WORLD - 150),
          ship.y - 60,
          { color: "#c9fbff", size },
        );
    }
  }

  if (boss && !boss.dead) {
    if (boss.ring >= 0) {
      // The next ring, before it exists
      const turn = boss.turn + TAU / g.RING / 2;
      for (let j = 0; j < g.RING; j++) {
        const a = turn + (j / g.RING) * TAU;
        segment(
          pic,
          boss.x + Math.cos(a) * 46,
          boss.y + Math.sin(a) * 40,
          boss.x + Math.cos(a) * 520,
          boss.y + Math.sin(a) * 520,
          "rgba(255,122,110,.5)",
          1,
          DOTS,
        );
      }
      label(pic, w.ring.replace("{n}", g.RING), boss.x, boss.y + 84, {
        color: TONE.red,
        align: "center",
        size,
      });
    }
    if (boss.aim >= 0) {
      const { follow, lock, half } = g.AIM;
      const locked = boss.aim >= follow;
      if (!locked)
        segment(pic, muzzle.x, muzzle.y, ship.x, ship.y, TONE.gold, 1.4, DASH);
      const nx = -Math.sin(boss.look) * half;
      const ny = Math.cos(boss.look) * half;
      const fx = Math.cos(boss.look) * 640;
      const fy = Math.sin(boss.look) * 640;
      for (const s of [-1, 1])
        segment(
          pic,
          muzzle.x + nx * s,
          muzzle.y + ny * s,
          muzzle.x + nx * s + fx,
          muzzle.y + ny * s + fy,
          "rgba(255,122,110,.75)",
          1.2,
          DASH,
        );
      const left = Math.max(0, follow + lock - boss.aim);
      label(
        pic,
        `${locked ? (left > 0 ? w.locked : w.firing) : w.aiming}${left > 0 ? ` ${left.toFixed(1).replace(".", host.lang === "en" ? "." : ",")} s` : ""}`,
        clamp(boss.x + 74, 60, WORLD - 90),
        boss.y + 84,
        { color: locked ? TONE.red : TONE.gold, align: "center", size },
      );
    }
  }
  pic.restore();
};

/** The pool and the map strip, behind the speaker cloth. */
export const drawGuts = (ctx, g) => {
  const { host, L, pool, map, rows, open } = g;
  const { grid, cloth } = L;
  const { cols, cell } = grid;
  const w = host.words;
  const lines = pool.capacity / cols;
  const small = host.narrow;
  ctx.save();
  if (small) {
    ctx.fillStyle = "#140e12";
    ctx.fillRect(6, L.panel.y - 6, L.W - 12, L.H - L.panel.y - 3);
  }
  ctx.globalAlpha = clamp(open * 1.4 - 0.2);
  const gap = small || L.mid ? 1 : 2;
  // One pass per colour keeps this to a handful of fills
  for (let kind = 0; kind < CELL.length; kind++) {
    ctx.beginPath();
    for (let n = 0; n < pool.capacity; n++) {
      if (pool.kind(n) !== kind) continue;
      ctx.rect(
        grid.x + (n % cols) * cell,
        grid.y + Math.floor(n / cols) * cell,
        cell - gap,
        cell - gap,
      );
    }
    ctx.fillStyle = CELL[kind];
    ctx.fill();
  }
  // Just taken or just given back
  for (let n = 0; n < pool.capacity; n++) {
    const h = pool.heat[n];
    if (h <= 0) continue;
    const busy = pool.kind(n) !== 0;
    ctx.fillStyle = busy
      ? `rgba(255,255,240,${h * 0.8})`
      : `rgba(143,192,216,${h * 0.7})`;
    ctx.fillRect(
      grid.x + (n % cols) * cell,
      grid.y + Math.floor(n / cols) * cell,
      cell - gap,
      cell - gap,
    );
  }
  // The free list: from the head, follow the index stored in each free bullet
  const cx = (n) => grid.x + (n % cols) * cell + (cell - gap) / 2;
  const cy = (n) => grid.y + Math.floor(n / cols) * cell + (cell - gap) / 2;
  let n = pool.head;
  if (n >= 0) {
    ctx.beginPath();
    ctx.moveTo(cx(n), cy(n));
    let q = n;
    for (let j = 0; j < 12; j++) {
      q = pool.next(q);
      if (q < 0) break;
      ctx.lineTo(cx(q), cy(q));
    }
    ctx.lineJoin = "round";
    ctx.strokeStyle = TONE.gold;
    ctx.lineWidth = small ? 1.3 : 2;
    ctx.stroke();
    q = n;
    ctx.fillStyle = TONE.gold;
    for (let j = 0; j < 12; j++) {
      q = pool.next(q);
      if (q < 0) break;
      ctx.beginPath();
      ctx.arc(cx(q), cy(q), small ? 1.5 : 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = TONE.bone;
    ctx.lineWidth = small ? 1.6 : 2.6;
    const half = cell * (small ? 0.8 : 0.72);
    ctx.strokeRect(cx(n) - half, cy(n) - half, half * 2, half * 2);
  }
  n = Math.max(0, n);

  const bottom = grid.y + Math.ceil(lines) * cell;
  if (small) {
    label(ctx, `${w.used} ${pool.used}`, grid.x, L.H - 11, {
      color: CELL[1],
      size: 14,
    });
    label(ctx, `${w.head} ${n}`, L.W / 2, L.H - 11, {
      color: TONE.gold,
      align: "center",
      size: 14,
    });
    label(ctx, `${w.rowsShort} ${rows.count}/${map.rows}`, L.W - 15, L.H - 11, {
      color: TONE.blue,
      align: "right",
      size: 14,
    });
    ctx.restore();
    return;
  }
  const x0 = grid.x;
  const x1 = cloth.x + cloth.w - 10;
  const tx = x0 + cols * cell + 14;
  let my = bottom + 14;
  if (L.mid) {
    // No room beside the pool: one line per number, below it
    const row = (j, name, value, color) => {
      label(ctx, name, x0, bottom + 14 + j * 19, { color, size: 14 });
      label(ctx, String(value), x1, bottom + 14 + j * 19, {
        color,
        align: "right",
      });
    };
    row(0, w.used, pool.used, CELL[1]);
    row(1, w.head, n, TONE.gold);
    row(2, w.rowsShort, `${rows.count}/${map.rows}`, TONE.blue);
    my = bottom + 76;
    if (my + map.cols * 4 > cloth.y + cloth.h - 4) {
      ctx.restore();
      return;
    }
  } else {
    const figure = (y, name, value, color) => {
      label(ctx, name, tx, y, { color });
      label(ctx, String(value), tx, y + 23, { size: 28, face: DISPLAY });
    };
    const fy = grid.y + 10;
    const every = (cols * cell) / 4;
    figure(fy, w.used, pool.used, CELL[1]);
    figure(fy + every, w.free, pool.capacity - pool.used, TONE.blue);
    figure(fy + every * 2, w.head, n, TONE.gold);
    figure(fy + every * 3, w.next, Math.max(0, pool.next(n)), TONE.gold);
  }

  // The whole map on its side, one column per row of tiles
  const rw = (x1 - x0) / map.rows;
  const th = 4;
  const strip = (from, to, ground, dark) => {
    ctx.fillStyle = ground;
    ctx.fillRect(x0 + from * rw, my, (to - from) * rw, map.cols * th);
    ctx.beginPath();
    for (let r = from; r < to; r++)
      for (let c = 0; c < map.cols; c++)
        if (map.cells[r * map.cols + c] >= 20)
          ctx.rect(x0 + r * rw, my + c * th, rw + 0.3, th);
    ctx.fillStyle = dark;
    ctx.fill();
  };
  strip(0, map.rows, "#392d2e", "#171013");
  // The camera's window can run off one end and come back at the other
  const first = ((rows.first % map.rows) + map.rows) % map.rows;
  const last = first + rows.count;
  for (const [from, to] of [
    [first, Math.min(last, map.rows)],
    [0, last - map.rows],
  ]) {
    if (to <= from) continue;
    strip(from, to, "#b59b88", "#1d1417");
    ctx.strokeStyle = TONE.blue;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(
      x0 + from * rw - 1,
      my - 3,
      (to - from) * rw + 2,
      map.cols * th + 6,
    );
  }
  if (L.mid) {
    ctx.restore();
    return;
  }
  label(
    ctx,
    w.rows.replace("{n}", rows.count).replace("{m}", map.rows),
    x0,
    Math.min(my + map.cols * th + 17, cloth.y + cloth.h - 6),
    { color: TONE.blue },
  );
  ctx.restore();
};
