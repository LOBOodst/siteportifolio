/*
  A bullet pool with an intrusive free list, the way the C++ game does it.

  All the memory is taken once, up front. A bullet is eight 32-bit words in one
  ArrayBuffer, seen through two views: floats for the motion, ints for the rest.

      word   while it flies   while it is free
      0      x                index of the next free bullet
      1      y                -
      2, 3   vx, vy           -
      4      kind             0, which means "free"
      5      age              -
      6      radius           -
      7      angle            -

  The list of free bullets costs no extra memory: it lives inside the bullets
  nobody is using. Firing takes the head of the list, dying puts the bullet
  back in front of it. Both are a couple of writes, whatever the size of the
  pool, and nothing is ever handed to the garbage collector.
*/

export const WORDS = 8;
export const X = 0;
export const NEXT = 0; // same word as X, on purpose
export const Y = 1;
export const VX = 2;
export const VY = 3;
export const KIND = 4;
export const AGE = 5;
export const RADIUS = 6;
export const ANGLE = 7;

const END = -1;

export const createPool = (capacity) => {
  const memory = new ArrayBuffer(capacity * WORDS * 4);
  const f = new Float32Array(memory);
  const i = new Int32Array(memory);
  // Only for the inside view: how recently a slot was taken or given back.
  const heat = new Float32Array(capacity);
  let head = END;
  let used = 0;

  const reset = () => {
    for (let n = 0; n < capacity; n++) {
      i[n * WORDS + NEXT] = n + 1 < capacity ? n + 1 : END;
      i[n * WORDS + KIND] = 0;
    }
    head = 0;
    used = 0;
  };
  reset();

  return {
    f,
    i,
    heat,
    capacity,
    get head() {
      return head;
    },
    get used() {
      return used;
    },
    /** Takes the first free bullet. A full pool simply does not fire. */
    fire(kind, x, y, vx, vy, radius) {
      if (head === END) return END;
      const n = head;
      const at = n * WORDS;
      head = i[at + NEXT]; // read the link before x overwrites it
      f[at + X] = x;
      f[at + Y] = y;
      f[at + VX] = vx;
      f[at + VY] = vy;
      i[at + KIND] = kind;
      f[at + AGE] = 0;
      f[at + RADIUS] = radius;
      f[at + ANGLE] = Math.atan2(vy, vx);
      heat[n] = 1;
      used += 1;
      return n;
    },
    free(n) {
      const at = n * WORDS;
      i[at + KIND] = 0;
      i[at + NEXT] = head;
      head = n;
      heat[n] = 0.7;
      used -= 1;
    },
    /** The link stored inside a free bullet. */
    next: (n) => i[n * WORDS + NEXT],
    kind: (n) => i[n * WORDS + KIND],
  };
};
