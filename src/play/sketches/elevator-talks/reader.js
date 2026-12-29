/*
  Reads the conversation. It knows nothing about lifts or cakes: it only walks
  lists of nodes, checks conditions, and keeps the trust value and the flags.
*/

/** A stack of open lists. The top one is playing; when it ends, it closes. */
export const createReader = (scene, endings) => {
  const stack = [{ list: scene, i: 0 }];
  const reader = {
    trust: 0,
    flags: new Set(),
    path: new Set(), // every node and choice that was played
    node: null,

    /** Are the conditions of this choice met right now? */
    meets(when) {
      if (!when) return true;
      if (when.flag && !reader.flags.has(when.flag)) return false;
      if (when.trust !== undefined && reader.trust < when.trust) return false;
      if (when.under !== undefined && reader.trust >= when.under) return false;
      return true;
    },

    /** The choices on offer. Locked ones are left out, not greyed out. */
    offered() {
      return (reader.node?.choices ?? []).filter((c) => reader.meets(c.when));
    },

    open(after) {
      const list = typeof after === "string" ? endings[after] : after;
      if (list) stack.push({ list, i: 0 });
    },

    /** Moves on to the next node, or null when the story is over. */
    next() {
      while (stack.length) {
        const top = stack[stack.length - 1];
        const node = top.list[top.i];
        if (!node) {
          stack.pop();
          continue;
        }
        top.i += 1;
        if (node.jump) {
          stack.length = 0;
          reader.open(node.jump);
          continue;
        }
        reader.node = node;
        reader.path.add(node);
        return node;
      }
      reader.node = null;
      return null;
    },

    choose(choice) {
      reader.path.add(choice);
      reader.trust += choice.trust ?? 0;
      if (choice.flag) reader.flags.add(choice.flag);
      reader.open(choice.after);
    },

    /** The timer ran out. Not answering is an answer. */
    stayQuiet() {
      reader.path.add(reader.node.silence);
      reader.open(reader.node.silence);
    },
  };
  return reader;
};

/**
 * Walks the same data once to lay the tree out for the inside view.
 * Recursive, like the story: a list is a row of nodes, a choice is a branch,
 * and each branch is a list again. Returns flat arrays of dots and lines.
 */
export const mapTree = (scene, endings) => {
  const dots = [];
  const lines = [];
  const ends = {};

  const walkList = (list, x, y, from) => {
    let last = from;
    let at = x;
    for (const node of list) {
      if (node.jump) {
        lines.push({ a: last, to: node.jump });
        return { x: at, last: null };
      }
      if (!node.say && !node.end) continue;
      const dot = { x: at, y, ref: node, kind: node.choices ? "ask" : "say" };
      if (node.end) {
        dot.kind = "end";
        dot.end = node.end;
      }
      dots.push(dot);
      if (last) for (const l of [last].flat()) lines.push({ a: l, b: dot });
      last = dot;
      at += 1;
      if (node.choices) {
        const branches = [
          ...node.choices.map((c) => ({ c, after: c.after })),
          { c: node.silence, after: node.silence, silent: true },
        ];
        const tails = [];
        let far = at;
        const up = (branches.length - 1) / 2;
        for (const [k, b] of branches.entries()) {
          const cd = {
            x: at,
            y: y + k - up,
            ref: b.c,
            kind: b.silent ? "quiet" : "choice",
            choice: b.silent ? null : b.c,
            of: dot,
          };
          dots.push(cd);
          lines.push({ a: dot, b: cd });
          if (typeof b.after === "string") {
            lines.push({ a: cd, to: b.after });
            continue;
          }
          const r = walkList(b.after, at + 1, cd.y, cd);
          if (r.last) tails.push(r.last);
          far = Math.max(far, r.x);
        }
        last = tails;
        at = far;
      }
    }
    return { x: at, last };
  };

  const main = walkList(scene, 0, 0, null);
  let row = 0;
  const names = Object.keys(endings);
  for (const name of names) {
    const first = dots.length;
    walkList(endings[name], main.x, (row - (names.length - 1) / 2) * 2, null);
    ends[name] = dots[first];
    row += 1;
  }
  for (const l of lines) if (l.to) l.b = ends[l.to];
  const maxX = Math.max(...dots.map((d) => d.x));
  return { dots, lines, maxX };
};

/* --------------------------------------------------------------- rhythm */

const BEAT = 0.27;
const FAST = 1 / 38;
const SLOW = 1 / 8;

/**
 * Turns a marked-up line into plain text plus the moment each letter appears.
 * Punctuation breathes on its own; "|" adds a beat and "~" slows letters down.
 */
export const score = (raw, pace = 1) => {
  let slow = false;
  let t = 0;
  let text = "";
  const at = [];
  for (const ch of raw) {
    if (ch === "|") {
      t += BEAT;
      continue;
    }
    if (ch === "~") {
      slow = !slow;
      continue;
    }
    text += ch;
    at.push(t);
    t += (slow ? SLOW : FAST) * pace;
    if (!slow && ",;:".includes(ch)) t += 0.09;
    if (!slow && ".?!".includes(ch)) t += 0.16;
  }
  return { text, at, end: t };
};
