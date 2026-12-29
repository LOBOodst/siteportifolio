import { clamp, damp, noise, TAU } from "../../../scene/math";
import { mapTree } from "./reader";
import { FONT, say, tornStrip } from "./ui";

/*
  "See inside": the whole conversation as a tree, laid out from the same data
  the reader walks. It hangs down the left side of the picture and the red
  thread is the path you took. The state the story runs on sits where it is
  used: trust beside the name, flags as tags in the picture, and under each
  answer its condition, met or not. The answers you were not offered show too.
*/

const OK = "#a8dc8e";
const NO = "#ff9a8c";
const PALE = "#e8dcbd";
const DIM = "rgba(232,220,189,0.34)";
const ROW = 15; // px: the least distance between two lines of the tree

const minus = (n) => `${n}`.replace("-", "−");

export const createInside = (scene, endings) => {
  const map = mapTree(scene, endings);
  const reach = Math.max(...map.dots.map((d) => Math.abs(d.y)));
  let view = 0;
  let drawn = 0; // when the tree was last drawn
  let story = 0; // how far down the tree the last spoken line was

  return {
    /** How much of the left side of the picture the tree takes. */
    width: (w, narrow) => (narrow ? 104 : clamp(w * 0.26, 212, 272)),

    drawTree(ctx, { w, h, narrow, words, t, calm }, reader) {
      const W = this.width(w, narrow);
      tornStrip(ctx, W, h);

      const pad = narrow ? 17 : 42;
      const top = narrow ? 20 : 26;
      const steps = W < 240; // the names of the endings, side by side or not
      const foot = steps ? 68 : 44;
      const col = (W - pad * 2) / (reach * 2);
      const row = Math.max(ROW, (h - top - foot) / map.maxX);
      const cur = map.dots.find((d) => d.ref === reader.node);
      // A tree that is too tall for the picture follows the story, and shows
      // its endings, names and all, as soon as they fit.
      const over = Math.max(0, map.maxX * row - (h - top - foot));
      story = cur?.x ?? story;
      const at = story * row;
      const want = at >= over ? over : clamp(at - h * 0.3, 0, over);
      view = calm ? want : damp(view, want, 5, t - drawn);
      drawn = t;
      const X = (d) => W / 2 + d.y * col;
      const Y = (d) => top + d.x * row - view;
      const been = (d) => reader.path.has(d.ref);

      for (const pass of [0, 1]) {
        ctx.beginPath();
        for (const l of map.lines) {
          const on = been(l.a) && been(l.b);
          if (on !== !!pass) continue;
          const y0 = Y(l.a);
          const y1 = Y(l.b);
          const my = (y0 + y1) / 2;
          ctx.moveTo(X(l.a), y0);
          ctx.bezierCurveTo(X(l.a), my, X(l.b), my, X(l.b), y1);
        }
        ctx.lineWidth = pass ? (narrow ? 2.6 : 3.4) : 1.2;
        ctx.strokeStyle = pass ? "#d8443c" : DIM;
        ctx.stroke();
      }

      const r = narrow ? 3.6 : 5;
      let offered = 0;
      let end = 0;
      for (const d of map.dots) {
        const x = X(d);
        const y = Y(d);
        const on = been(d);
        const met = !d.choice?.when || reader.meets(d.choice.when);
        ctx.beginPath();
        if (d.kind === "ask")
          ctx.rect(x - r * 1.35, y - r * 1.35, r * 2.7, r * 2.7);
        else if (d.kind === "end") {
          ctx.moveTo(x, y - r * 2);
          ctx.lineTo(x + r * 1.7, y);
          ctx.lineTo(x, y + r * 2);
          ctx.lineTo(x - r * 1.7, y);
          ctx.closePath();
        } else ctx.arc(x, y, d.kind === "say" ? r * 0.8 : r, 0, TAU);
        const hollow = !met || d.kind === "quiet";
        ctx.fillStyle = on ? "#d8443c" : hollow ? "#1a1114" : "#6f6155";
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = on ? "#ffb3a8" : met ? PALE : NO;
        if (hollow) ctx.setLineDash([2, 2]);
        ctx.stroke();
        ctx.setLineDash([]);
        if (d === cur) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#ffe9a8";
          ctx.beginPath();
          ctx.arc(x, y, r * 2.5 + Math.sin(t * 4) * 1.4, 0, TAU);
          ctx.stroke();
        }
        // the numbers of the answers on offer
        if (!narrow && cur && d.of === cur && d.choice && met) {
          offered += 1;
          say(ctx, `${offered}`, x + r + 4, y - 4, {
            size: 14,
            weight: 700,
            color: on ? "#ffb3a8" : PALE,
          });
        }
        if (d.kind === "end") {
          const name = words.ends[d.end];
          const ny = y + 21 + (steps ? end * 15 : 0);
          ctx.font = `500 14px ${FONT}`;
          const half = ctx.measureText(name).width / 2;
          if (ny < h - 12)
            say(ctx, name, clamp(x, half + 6, W - half - 8), ny, {
              size: 14,
              align: "center",
              color: on ? "#ffb3a8" : "#d5ccc5",
              weight: 500,
            });
          end += 1;
        }
      }
    },

    /** Trust, on the line of the speaker's name, between `left` and `x`. */
    drawTrust(ctx, left, x, y, trust, reader, { words, narrow }) {
      const w = narrow ? 64 : 140;
      const size = narrow ? 14 : 16;
      const x0 = x - w - 26;
      const at = (v) => x0 + ((v + 1) / 7) * w;
      ctx.font = `500 ${size}px ${FONT}`;
      if (left + ctx.measureText(words.trust).width < x0 - 12)
        say(ctx, words.trust, x0 - 12, y, {
          size,
          weight: 500,
          align: "right",
        });
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALE;
      ctx.beginPath();
      ctx.moveTo(at(-1), y + 1);
      ctx.lineTo(at(6), y + 1);
      for (let v = -1; v <= 6; v++) {
        ctx.moveTo(at(v), y - 3);
        ctx.lineTo(at(v), y + 5);
      }
      ctx.stroke();
      // what the last question asks for
      ctx.strokeStyle = OK;
      ctx.beginPath();
      ctx.moveTo(at(3), y - 8);
      ctx.lineTo(at(3), y + 10);
      ctx.stroke();
      ctx.fillStyle = "#d8443c";
      ctx.strokeStyle = "#ffe0d8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(at(clamp(trust, -1, 6)), y + 1, narrow ? 5 : 6, 0, TAU);
      ctx.fill();
      ctx.stroke();
      say(ctx, minus(reader.trust), x, y, {
        size: size + 1,
        weight: 700,
        align: "right",
      });
    },

    /** The flags the story left so far, as paper tags. `x` is the right end. */
    drawFlags(ctx, x, y, reader, words, narrow) {
      const size = narrow ? 14 : 16;
      let right = x;
      for (const [i, flag] of [...reader.flags].reverse().entries()) {
        const name = words.flags[flag];
        ctx.font = `600 ${size}px ${FONT}`;
        const w = ctx.measureText(name).width + size * 1.5;
        const h = size * 1.5;
        ctx.save();
        ctx.translate(right - w / 2, y);
        ctx.rotate(noise(i * 3.7 + 1) * 0.07);
        ctx.beginPath();
        ctx.moveTo(-w / 2 + h * 0.32, -h / 2);
        ctx.lineTo(w / 2, -h / 2 + 1);
        ctx.lineTo(w / 2 - 1, h / 2);
        ctx.lineTo(-w / 2 + h * 0.32, h / 2 - 1);
        ctx.lineTo(-w / 2, 0);
        ctx.closePath();
        ctx.fillStyle = PALE;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#171113";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-w / 2 + h * 0.4, 0, 2, 0, TAU);
        ctx.stroke();
        say(ctx, name, h * 0.2, 1, { size, align: "center", color: "#231518" });
        ctx.restore();
        right -= w + 7;
      }
    },

    /** The condition of an answer, with a tick or a cross. Returns its end. */
    drawCondition(ctx, x, y, choice, reader, words, size, name = "") {
      const { when } = choice;
      const met = reader.meets(when);
      const color = !when ? "#d5ccc5" : met ? OK : NO;
      const need = !when
        ? words.free
        : when.flag
          ? `${words.flag} ${words.flags[when.flag]}`
          : when.under === undefined
            ? `${words.trust} ≥ ${when.trust}`
            : `${words.trust} < ${when.under}`;
      let at = x;
      if (name) {
        say(ctx, name, at, y, { size, weight: 700, color });
        at += ctx.measureText(name).width + 5;
      }
      if (when) {
        const r = size * 0.27;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        if (met) {
          ctx.moveTo(at, y);
          ctx.lineTo(at + r * 0.8, y + r);
          ctx.lineTo(at + r * 2.2, y - r * 1.1);
        } else {
          ctx.moveTo(at, y - r);
          ctx.lineTo(at + r * 2, y + r);
          ctx.moveTo(at + r * 2, y - r);
          ctx.lineTo(at, y + r);
        }
        ctx.stroke();
        ctx.lineCap = "butt";
        at += r * 2 + 6;
      }
      say(ctx, need, at, y, { size, weight: 500, color });
      return at + ctx.measureText(need).width;
    },

    /**
     * On a phone there is no room under the answers: the conditions of this
     * question go on the lower edge of the picture, two to a row if they fit.
     */
    drawAsked(ctx, x0, x1, y, node, reader, words) {
      const asked = node.choices.filter((c) => c.when);
      const cols = x1 - x0 > 220 ? 2 : 1;
      const rows = Math.ceil(asked.length / cols);
      if (!rows) return;
      const y0 = y - 6 - rows * 20;
      ctx.fillStyle = "rgba(23,17,19,0.86)";
      ctx.fillRect(x0, y0, x1 - x0, y - y0);
      const offered = node.choices.filter((c) => reader.meets(c.when));
      for (const [i, c] of asked.entries())
        this.drawCondition(
          ctx,
          x0 + 12 + (i % cols) * ((x1 - x0) / 2 - 2),
          y0 + 11 + Math.floor(i / cols) * 20,
          c,
          reader,
          words,
          14,
          reader.meets(c.when) ? `${offered.indexOf(c) + 1}` : "",
        );
    },

    /** The delay of every letter, as a row of small bars under the words. */
    rhythm(ctx, letters, times, x, y, shown) {
      ctx.beginPath();
      for (const l of letters) {
        const wait = clamp(
          ((times[l.i + 1] ?? times[l.i] + 0.03) - times[l.i]) / 0.6,
        );
        if (l.i <= shown) ctx.rect(x + l.x, y + l.y, 2.2, 1.5 + wait * 6.5);
      }
      ctx.fillStyle = "rgba(191,224,255,0.75)";
      ctx.fill();
    },
  };
};
