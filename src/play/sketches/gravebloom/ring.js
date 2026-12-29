import { clamp, TAU } from "../../../scene/math";

/*
  One ring of the garden: a heavy wheel with notches.

  Three things can move it.
    hand   it follows the pointer, and the notches pull at it on the way
    motor  a key press: a spring drives it to the next notch
    free   thrown: friction slows it down, and the notches do the rest

  The notches are a cogging torque, -K sin(N a): a row of N valleys around the
  wheel. A fast ring rolls over them, a slow one falls into the nearest valley
  and rocks until it is still. No tween, and it always ends on a lane.
*/

const COG = 13;
const DRAG = 2.3;
// Extra friction once it no longer has the energy to leave its valley.
const SETTLE = 7;
const HAND_K = 1100;
const HAND_C = 44;
const MOTOR_K = 190;
const MOTOR_C = 17;
const TOP_SPEED = 9;
// How much the notches hold back the hand, 0..1.
const STICK = 0.62;

export class Ring {
  constructor(notches, turn = 0) {
    this.n = notches;
    this.step = TAU / notches;
    this.angle = turn * this.step;
    this.vel = 0;
    this.acc = 0;
    this.mode = "free";
    this.goal = 0;
    this.hand = 0;
    this.notch = turn;
  }

  grab() {
    this.mode = "hand";
    this.hand = this.angle;
  }
  /** The pointer moved by `da` radians around the tree. */
  drag(da) {
    this.hand += da;
  }
  letGo() {
    if (this.mode !== "hand") return;
    this.vel = clamp(this.vel, -TOP_SPEED, TOP_SPEED);
    this.mode = "free";
  }
  /** Key press. Presses add up, so three quick ones turn three lanes. */
  nudge(dir) {
    const from =
      this.mode === "motor" ? this.goal : Math.round(this.angle / this.step);
    this.goal = from + dir;
    this.mode = "motor";
  }

  /** Energy left to climb out of the valley it is in? */
  get trapped() {
    const hump = (COG / this.n) * (1 + Math.cos(this.n * this.angle));
    return (this.vel * this.vel) / 2 < hump;
  }
  get resting() {
    return this.mode === "free" && Math.abs(this.vel) < 0.02 && this.trapped;
  }

  /** Moves the wheel. Returns how many notches it passed (signed). */
  update(dt) {
    let torque = 0;
    if (this.mode === "hand") {
      const want = this.hand - (STICK / this.n) * Math.sin(this.n * this.hand);
      torque = (want - this.angle) * HAND_K - this.vel * HAND_C;
    } else if (this.mode === "motor") {
      const off = this.goal * this.step - this.angle;
      torque = off * MOTOR_K - this.vel * MOTOR_C;
      if (Math.abs(off) < 0.015 && Math.abs(this.vel) < 0.12)
        this.mode = "free";
    } else {
      torque =
        -COG * Math.sin(this.n * this.angle) -
        this.vel * (DRAG + (this.trapped ? SETTLE : 0));
    }
    this.acc = torque;
    this.vel += torque * dt;
    this.angle += this.vel * dt;
    const now = Math.round(this.angle / this.step);
    const passed = now - this.notch;
    this.notch = now;
    return passed;
  }
}
