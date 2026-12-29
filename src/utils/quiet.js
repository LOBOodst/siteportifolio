/*
  Work that can wait: drawings further down the page, code for later. It runs
  in idle moments, and not at all until the first screen has been drawn, so on a
  slow machine the storeys below never hold up the room the visitor looks at.
*/

const LONGEST_HOLD = 5000; // ms, in case the room never says it is ready
const ROOM_FOR_ONE = 15; // ms of idle time left that are worth another job
const SLICE = 3; // ms of drawing before the page gets its turn

const waiting = new Set();
let held = true;
let pumping = false;

const idle = (fn) =>
  window.requestIdleCallback
    ? window.requestIdleCallback(fn, { timeout: 150 })
    : setTimeout(fn, 60);

const pump = (deadline) => {
  pumping = false;
  try {
    do {
      const [job] = waiting;
      if (!job) return;
      waiting.delete(job);
      job();
    } while (deadline?.timeRemaining() > ROOM_FOR_ONE);
  } finally {
    start();
  }
};
const start = () => {
  if (held || pumping || !waiting.size) return;
  pumping = true;
  idle(pump);
};

/**
 * Runs `job` in some later quiet moment, before everything else in the queue
 * if it is `urgent`. Returns a way to call it off.
 */
export const whenQuiet = (job, urgent = false) => {
  const rest = urgent ? [...waiting] : [];
  if (urgent) waiting.clear();
  waiting.add(job);
  for (const j of rest) waiting.add(j);
  start();
  return () => waiting.delete(job);
};

/**
 * Runs `job` as soon as the first screen is up, in a task of its own, so that
 * ten things coming near at once don't add up to one long wait. Returns a way
 * to call it off.
 */
export const afterFirstScreen = (job) => {
  if (held) return whenQuiet(job, true);
  const timer = setTimeout(job);
  return () => clearTimeout(timer);
};

const begun = []; // { job, done }, one after the other
const { port1, port2 } = new MessageChannel();
let turning = false;

const turn = () => {
  if (turning || !begun.length) return;
  turning = true;
  port2.postMessage(0);
};
port1.onmessage = () => {
  turning = false;
  const until = performance.now() + SLICE;
  try {
    while (begun.length && performance.now() < until) {
      const one = begun.shift();
      const r = one.job.next();
      if (r.done) one.done(r.value);
      else begun.unshift(one);
    }
  } finally {
    turn();
  }
};

/**
 * Runs a generator in short slices, so that a big painting never freezes the
 * page, and hands what it returns to `done`. An `urgent` one goes before those
 * already begun; asking again for the same one is a way to hurry it. Returns a
 * way to call it off.
 */
export const inSlices = (job, done = () => {}, urgent = false) => {
  const stop = () => {
    const i = begun.findIndex((one) => one.job === job);
    if (i >= 0) begun.splice(i, 1);
  };
  stop();
  begun[urgent ? "unshift" : "push"]({ job, done });
  turn();
  return stop;
};

/** The first screen is up, or the visitor has already left it. */
export const firstScreenDone = () => {
  held = false;
  start();
};
setTimeout(firstScreenDone, LONGEST_HOLD);
window.addEventListener("scroll", firstScreenDone, {
  once: true,
  passive: true,
});
