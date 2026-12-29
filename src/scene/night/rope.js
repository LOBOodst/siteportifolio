import { clamp, easeInOut, lerp } from "../math";

/*
  One red thread. A needle pulls it along a route of nails; behind the needle
  it is a chain of points with weight (verlet), so it whips, sags and settles.
*/

const STEP = 1 / 60;
const GRAVITY = 1500;
const SPACING = 15;

export class Rope {
  /** `route`: [x, y] points. The thread is held at every one of them. */
  constructor(route, { slack = 1.008, delay = 0 } = {}) {
    this.route = route;
    this.acc = [0];
    for (let i = 1; i < route.length; i++)
      this.acc.push(
        this.acc[i - 1] +
          Math.hypot(
            route[i][0] - route[i - 1][0],
            route[i][1] - route[i - 1][1],
          ),
      );
    this.len = Math.max(1, this.acc[route.length - 1]);
    const n = clamp(Math.round(this.len / SPACING), 6, 90);
    this.rest = (this.len / n) * slack;
    this.s = Array.from({ length: n + 1 }, (_, i) => (i / n) * this.len);
    this.x = new Float32Array(n + 1).fill(route[0][0]);
    this.y = new Float32Array(n + 1).fill(route[0][1]);
    this.px = this.x.slice();
    this.py = this.y.slice();
    // The points held by a nail
    this.held = new Map();
    route.forEach((p, k) => {
      let best = 0;
      this.s.forEach((s, i) => {
        if (Math.abs(s - this.acc[k]) < Math.abs(this.s[best] - this.acc[k]))
          best = i;
      });
      this.held.set(best, p);
    });
    this.time = -delay;
    this.out = clamp(this.len / 1500, 0.34, 0.85);
    this.head = 0;
    this.leaving = false;
    this.gone = false;
    this.arrived = false;
    this.heat = 1;
    this.tip = [route[0][0], route[0][1]];
    this.angle = Math.PI / 2;
  }

  /** Pulls the thread back to where it came from. */
  leave() {
    if (this.leaving) return;
    this.leaving = true;
    this.time = 0;
    this.from = this.head;
  }

  at(d) {
    const { route, acc } = this;
    let k = 1;
    while (k < acc.length - 1 && acc[k] < d) k++;
    const t = clamp((d - acc[k - 1]) / (acc[k] - acc[k - 1] || 1));
    return [
      lerp(route[k - 1][0], route[k][0], t),
      lerp(route[k - 1][1], route[k][1], t),
    ];
  }

  step() {
    this.time += STEP;
    if (this.time < 0) return;
    const before = this.head;
    if (this.leaving) {
      const t = clamp(this.time / 0.3);
      this.head = this.from * (1 - t * t);
      if (t >= 1) this.gone = true;
    } else {
      this.head = this.len * easeInOut(this.time / this.out);
      if (!this.arrived && this.time >= this.out) this.arrived = true;
      // Landed: the needle tips over and stays stuck in
      if (this.arrived) this.angle = lerp(this.angle, 1.12, 0.16);
    }
    const flying = this.leaving || !this.arrived;
    const [hx, hy] = this.at(this.head);
    // The needle weaves a little on its way
    const sway = flying && !this.leaving ? Math.sin(this.time * 24) * 7 : 0;
    const dx = hx - this.tip[0];
    const dy = hy - this.tip[1];
    if (Math.hypot(dx, dy) > 0.4 && flying && !this.leaving)
      this.angle = Math.atan2(dy, dx);
    this.tip = [hx, hy];
    const n = this.x.length;
    const { x, y, px, py, s } = this;
    let heat = Math.abs(this.head - before);
    for (let i = 0; i < n; i++) {
      if (s[i] > this.head) {
        px[i] = x[i];
        py[i] = y[i];
        x[i] = hx + sway * 0.5;
        y[i] = hy + sway;
        continue;
      }
      const vx = (x[i] - px[i]) * 0.965;
      const vy = (y[i] - py[i]) * 0.965;
      px[i] = x[i];
      py[i] = y[i];
      x[i] += vx;
      y[i] += vy + GRAVITY * STEP * STEP;
    }
    for (let k = 0; k < 16; k++) {
      for (let i = 1; i < n; i++) {
        if (s[i] > this.head + SPACING) break;
        const ex = x[i] - x[i - 1];
        const ey = y[i] - y[i - 1];
        const d = Math.hypot(ex, ey) || 1;
        // A thread only resists being pulled
        if (d <= this.rest) continue;
        const f = ((d - this.rest) / d) * 0.5;
        x[i] -= ex * f;
        y[i] -= ey * f;
        x[i - 1] += ex * f;
        y[i - 1] += ey * f;
      }
      for (const [i, p] of this.held) {
        if (s[i] > this.head) continue;
        if (this.leaving && i > 0) continue;
        x[i] = p[0];
        y[i] = p[1];
      }
    }
    for (let i = 0; i < n; i += 2)
      heat += Math.abs(x[i] - px[i]) + Math.abs(y[i] - py[i]);
    this.heat = lerp(this.heat, heat, 0.2);
  }

  get still() {
    return this.arrived && !this.leaving && this.heat < 0.35;
  }

  /** Straight to its resting shape, for people who asked for less motion. */
  settle() {
    this.time = this.out;
    for (let i = 0; i < 260; i++) this.step();
  }

  path() {
    const { x, y } = this;
    const f = (v) => v.toFixed(1);
    let d = `M${f(x[0])} ${f(y[0])}`;
    const n = x.length;
    for (let i = 1; i < n - 1; i++)
      d += `Q${f(x[i])} ${f(y[i])} ${f((x[i] + x[i + 1]) / 2)} ${f((y[i] + y[i + 1]) / 2)}`;
    return `${d}L${f(x[n - 1])} ${f(y[n - 1])}`;
  }
}
