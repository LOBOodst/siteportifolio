// Small maths kit shared by the room, the drawings and the sketches.

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
export const easeInOut = (t) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

/** Exponential approach that behaves the same at any frame rate. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

/** Shortest signed difference between two angles. */
export const angleDelta = (from, to) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/** Seeded random (mulberry32): the same drawing comes out every time. */
export const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Smooth 1D value noise in -1..1. */
export const noise = (x) => {
  const i = Math.floor(x);
  return lerp(hash(i), hash(i + 1), smoothstep(x - i)) * 2 - 1;
};

/** Damped spring. `t` is the target; `kick` adds velocity. */
export class Spring {
  constructor(v = 0, k = 140, c = 16) {
    this.v = v;
    this.t = v;
    this.vel = 0;
    this.k = k;
    this.c = c;
  }
  step(dt) {
    // Two half steps keep stiff springs stable on slow frames.
    const h = dt / 2;
    for (let i = 0; i < 2; i++) {
      this.vel += ((this.t - this.v) * this.k - this.vel * this.c) * h;
      this.v += this.vel * h;
    }
    return this.v;
  }
  kick(v) {
    this.vel += v;
  }
  set(v) {
    this.v = v;
    this.t = v;
    this.vel = 0;
  }
}
