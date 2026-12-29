import { clamp, easeOut, lerp, TAU } from "../scene/math";
import { FONT, label } from "./lettering";

/*
  Shared by the two sketches seen from above: how a keyboard, a mouse or a
  finger turns into "go that way, this hard", and a few cheap live strokes.
*/

/**
 * Steering. Read it once per step; the result object is reused.
 *   mouse  hold the button: walk towards the pointer, further away = harder
 *   touch  drag from anywhere: the first touch is the centre of a stick
 *   keys   arrows or WASD
 */
export const createSteer = (host, { reach = 150, stick = 58 } = {}) => {
  const out = {
    x: 0,
    y: 0,
    force: 0, // 0..1 for pointer and touch, 1 for keys
    by: null, // "keys" | "mouse" | "touch" | null
    // The stick or thread, in canvas pixels, for drawing
    ox: 0,
    oy: 0,
    px: 0,
    py: 0,
  };
  let active = false;
  return {
    out,
    stick,
    reach,
    /**
     * `px, py`: where the player is on the canvas. `free` is false when the
     * press landed on something else (a slider, the player itself).
     */
    read(px, py, free = true) {
      const { pointer } = host.input;
      if (pointer.pressed) {
        active = free;
        out.ox = pointer.x;
        out.oy = pointer.y;
      }
      if (!pointer.down) active = false;
      const keys = host.input.axis();
      out.x = 0;
      out.y = 0;
      out.force = 0;
      out.by = null;
      if (keys.x || keys.y) {
        const l = Math.hypot(keys.x, keys.y);
        out.x = keys.x / l;
        out.y = keys.y / l;
        out.force = 1;
        out.by = "keys";
      } else if (active) {
        const cx = pointer.touch ? out.ox : px;
        const cy = pointer.touch ? out.oy : py;
        const dx = pointer.x - cx;
        const dy = pointer.y - cy;
        const d = Math.hypot(dx, dy);
        const dead = pointer.touch ? 7 : 12;
        out.by = pointer.touch ? "touch" : "mouse";
        if (d > dead) {
          out.x = dx / d;
          out.y = dy / d;
          out.force = clamp(
            (d - dead) / ((pointer.touch ? stick : reach) - dead),
          );
        }
        // The stick follows a finger that slides away from its centre.
        if (pointer.touch && d > stick * 1.25) {
          out.ox = pointer.x - out.x * stick * 1.25;
          out.oy = pointer.y - out.y * stick * 1.25;
        }
      }
      out.px = pointer.x;
      out.py = pointer.y;
      return out;
    },
  };
};

/** A live stroke that thins from one end to the other. */
export const taper = (ctx, x0, y0, x1, y1, w0, w1) => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d / 2;
  const ny = dx / d / 2;
  ctx.beginPath();
  ctx.moveTo(x0 + nx * w0, y0 + ny * w0);
  ctx.lineTo(x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.lineTo(x0 - nx * w0, y0 - ny * w0);
  ctx.closePath();
  ctx.fill();
};

/** A ring drawn by a hand that is not quite steady. Adds to no path. */
export const wobblyRing = (ctx, x, y, r, seed = 0, amount = 0.02) => {
  const n = Math.max(36, Math.min(110, Math.round(r / 2)));
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    const k =
      r *
      (1 +
        amount * Math.sin(a * 3 + seed) +
        amount * 0.7 * Math.sin(a * 7 + seed * 2.3));
    const px = x + Math.cos(a) * k;
    const py = y + Math.sin(a) * k;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
};

/** Sags a thread between two points; `slack` 0 is taut. */
export const thread = (ctx, x0, y0, x1, y1, slack, w, color) => {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + slack, x1, y1);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.stroke();
};

/**
 * A ring that closes in on the player with a word beside it: "You" when a run
 * starts, or what to do right now.
 */
export const createMarker = (host) => {
  let word = "you";
  let age = 0;
  let shown = 0;
  let least = 0; // seconds it stays, even if let go before
  let held = false;
  return {
    call(id, seconds = 0) {
      word = id;
      least = seconds;
      age = 0;
      shown = 1;
      held = true;
    },
    letGo() {
      held = false;
    },
    step(dt) {
      age += dt;
      if (!held && age > least) shown = Math.max(0, shown - dt * 2.2);
    },
    draw(ctx, x, y, r) {
      if (shown <= 0) return;
      const close = host.reduced ? 1 : easeOut(clamp(age / 0.75));
      const beat = host.reduced ? 0 : Math.sin(age * 4.2) * 1.6 * close;
      const ring = lerp(r * 7, r, close) + beat;
      ctx.globalAlpha = shown * clamp(age * 6);
      for (const [w, color] of [
        [6.5, "rgba(13,8,11,.75)"],
        [3, "#ffd98a"],
      ]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = color;
        wobblyRing(ctx, x, y, ring, 4, 0.03);
        ctx.stroke();
      }
      ctx.globalAlpha = shown * clamp((age - 0.5) * 5);
      const size = host.narrow ? 15 : 18;
      ctx.font = `600 ${size}px ${FONT}`;
      const text = host.words[word];
      const half = ctx.measureText(text).width / 2 + 6;
      label(ctx, text, clamp(x, half, host.w - half), y - r - size * 0.9, {
        size,
        align: "center",
        color: "#ffe7b4",
        halo: 5,
      });
      ctx.globalAlpha = 1;
    },
  };
};

/**
 * One short line of help at a time, written on the wall above the game.
 * A weaker line never talks over a stronger one.
 */
export const createHint = (host) => {
  const h = { id: "", life: 0, weight: 0, shown: 0 };
  const given = {};
  const cache = { key: "", lines: [] };
  const touch = window.matchMedia("(hover: none)").matches;
  const split = (ctx, text, room, size) => {
    const key = `${text}|${Math.round(room)}`;
    if (cache.key === key) return cache.lines;
    ctx.font = `600 ${size}px ${FONT}`;
    const lines = [];
    let line = "";
    for (const word of text.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > room) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    cache.key = key;
    cache.lines = lines;
    return lines;
  };
  return {
    say(id, seconds = 4.5, weight = 1, once = true) {
      if (once && given[id]) return;
      if (h.life > 0.4 && h.weight > weight) return;
      given[id] = true;
      h.id = id;
      h.life = seconds;
      h.weight = weight;
    },
    clear() {
      h.life = 0;
    },
    step(dt) {
      h.life -= dt;
      h.shown += ((h.life > 0 ? 1 : 0) - h.shown) * (1 - Math.exp(-9 * dt));
    },
    /** `y` is the middle of the text; `room` is how wide it may get. */
    draw(ctx, x, y, room) {
      if (h.shown < 0.02) return;
      const { words } = host;
      const text = (touch && words[`${h.id}_touch`]) || words[h.id];
      if (!text) return;
      const size = host.narrow ? 15 : 18;
      const lines = split(ctx, text, room, size);
      ctx.globalAlpha = h.shown;
      for (let i = 0; i < lines.length; i++)
        label(ctx, lines[i], x, y + (i - (lines.length - 1) / 2) * (size + 3), {
          size,
        });
      ctx.globalAlpha = 1;
    },
  };
};
