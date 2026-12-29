import { angleDelta } from "../../../scene/math";
import { BALL_R, PLAYER_R, SPEED, TARGET_R } from "./arena";

/*
  A client, a server and the delay between them, in one page.

    client  reads the stick, sends inputs, and (prediction on) moves at once
            without waiting. Keeps every input the server has not answered yet.
    server  replays those inputs with the same rules. It alone decides where
            you are, who was hit and which tags count. Sends its state back.
    client  takes the server's state as the truth, runs the unanswered inputs
            on top of it, and lands where it already was, unless the server
            disagreed. The difference is the correction you see.

  Nothing here is smoothed or faked for the show: the only trick is that the
  "network" is a queue whose packets wait half a ping.
*/

const DT = 1 / 60;
const EVERY = 2; // steps per packet: 30 packets a second each way
const MASK = 255; // input history, a ring of 256 steps
const CHEAT = 5; // times faster than allowed
const CHEAT_STEPS = 26;
const TAG = PLAYER_R + TARGET_R + 4;
const SLACK = 13; // the server forgives this much
const LIVE = 2; // targets on the floor

const state = (p) => ({ x: p.x, y: p.y, kx: 0, ky: 0, stun: 0 });
const copy = (to, from) => {
  to.x = from.x;
  to.y = from.y;
  to.kx = from.kx;
  to.ky = from.ky;
  to.stun = from.stun;
};

export const createNet = (arena, on) => {
  const { start } = arena.plan;
  const n = {
    t: 0,
    ping: 20, // what the slider says, ms
    lag: 0.02, // what the wire does, s; follows the slider
    predict: true,
    seq: 0,
    acked: 0,
    client: state(start),
    server: state(start),
    facing: 0,
    cheat: 0, // steps of cheating left
    cheatWait: 0,
    error: 0, // size of the last correction
    confirmed: 0,
    refused: 0, // impossible moves
    denied: 0, // tags
    hits: 0,
    // Where the client thought it was after each input
    px: new Float32Array(MASK + 1),
    py: new Float32Array(MASK + 1),
    MASK,
  };
  const ix = new Float32Array(MASK + 1);
  const iy = new Float32Array(MASK + 1);
  const fast = new Uint8Array(MASK + 1);
  const spot = { x: 0, y: 0 };

  /* ------------------------------------------------------------ wire */
  const wire = () => {
    const slots = Array.from({ length: 64 }, () => ({
      live: false, // still travelling
      sent: 0,
      at: 0,
      from: 0,
      to: 0,
      x: 0,
      y: 0,
      len: 0, // how far the client says it went
      tag: -1,
      ok: false,
      bad: false,
      ended: -9,
      body: state(start),
    }));
    let head = 0;
    let tail = 0;
    let last = 0;
    return {
      slots,
      send() {
        const p = slots[tail % 64];
        tail += 1;
        p.live = true;
        p.sent = n.t;
        // Packets keep their order even if the ping drops.
        last = Math.max(last, n.t + n.lag / 2);
        p.at = last;
        p.tag = -1;
        p.bad = false;
        p.ok = false;
        return p;
      },
      deliver(read) {
        while (head < tail && slots[head % 64].at <= n.t) {
          const p = slots[head % 64];
          head += 1;
          p.live = false;
          p.ended = n.t;
          read(p);
        }
      },
    };
  };
  const up = wire();
  const down = wire();
  n.up = up.slots;
  n.down = down.slots;

  /* --------------------------------------------------------- targets */
  let nextPath = 0;
  const place = (target, wait) => {
    target.path = nextPath % arena.plan.paths.length;
    nextPath += 1;
    target.born = n.t + wait;
    target.dead = false; // server's word
    target.asked = false; // the client says it touched it
    target.wait = 0;
  };
  n.targets = Array.from({ length: LIVE }, (_, i) => {
    const target = { id: i, path: 0, born: 0, dead: false, asked: false };
    place(target, i * 0.25);
    return target;
  });
  /** What the client can see is what the server said half a ping ago. */
  n.seen = () => n.t - n.lag / 2;

  /* ---------------------------------------------------------- server */
  const sv = n.server;
  let safe = 0;
  let sinceDown = 0;
  let verdict = false; // an impossible move to report
  const answers = []; // tag results waiting for a packet

  const serverRead = (p) => {
    for (let q = p.from; q <= p.to; q++)
      arena.step(sv, ix[q & MASK], iy[q & MASK], SPEED);
    n.reached = p.to;
    // Speed check: nobody covers this distance in this many steps.
    const most = ((p.to - p.from + 1) * SPEED) / 60;
    if (p.len > most * 1.08 + 0.5) {
      p.bad = true;
      verdict = true;
      n.refused += 1;
      on("refused", p);
    }
    if (p.tag >= 0) {
      const target = n.targets[p.tag];
      arena.targetAt(target, n.t, spot);
      const ok =
        !target.dead &&
        n.t >= target.born &&
        Math.hypot(spot.x - sv.x, spot.y - sv.y) <= TAG + SLACK;
      if (ok) target.dead = true;
      answers.push(ok ? p.tag : p.tag - LIVE);
    }
  };

  const serverStep = () => {
    safe -= 1;
    if (safe <= 0 && sv.stun === 0)
      for (let i = 0; i < arena.balls.length; i++) {
        arena.ballAt(i, n.t, spot);
        const dx = sv.x - spot.x;
        const dy = sv.y - spot.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > PLAYER_R + BALL_R - 3) continue;
        sv.stun = 34;
        sv.kx = (dx / d) * 430;
        sv.ky = (dy / d) * 430;
        safe = 100;
        n.hits += 1;
        break;
      }
    sinceDown += 1;
    if (sinceDown < EVERY) return;
    sinceDown = 0;
    const p = down.send();
    copy(p.body, sv);
    p.to = n.reached;
    p.bad = verdict;
    verdict = false;
    if (answers.length) {
      const a = answers.shift();
      p.ok = a >= 0;
      p.tag = a >= 0 ? a : a + LIVE;
    }
  };

  /* ---------------------------------------------------------- client */
  const cl = n.client;
  let steps = 0;
  let len = 0;
  let tag = -1;
  let wasDown = false;
  const claim = { x: 0, y: 0 };

  const clientRead = (p) => {
    const wasX = cl.x;
    const wasY = cl.y;
    n.acked = p.to;
    if (p.bad) {
      // Caught. Forget the speed and accept where the server says we are.
      n.cheat = 0;
      fast.fill(0);
    }
    copy(cl, p.body);
    if (n.predict)
      // Reconciliation: the truth, plus everything it hasn't heard yet.
      for (let q = n.acked + 1; q <= n.seq; q++) {
        const i = q & MASK;
        arena.step(cl, ix[i], iy[i], SPEED * (fast[i] ? CHEAT : 1));
        n.px[i] = cl.x;
        n.py[i] = cl.y;
      }
    n.error = Math.hypot(wasX - cl.x, wasY - cl.y);
    if (n.error > 0.01) on("moved", wasX - cl.x, wasY - cl.y, p.bad);
    if (p.body.stun > 0 && !wasDown) on("hit");
    wasDown = p.body.stun > 0;
    if (p.tag >= 0) {
      const target = n.targets[p.tag];
      target.asked = false;
      if (p.ok) {
        n.confirmed += 1;
        on("confirmed", target);
        place(target, n.lag / 2 + 0.45);
      } else {
        n.denied += 1;
        target.wait = 40;
        on("denied", target);
      }
    }
  };

  const clientStep = (sx, sy) => {
    n.seq += 1;
    const i = n.seq & MASK;
    const cheating = n.cheat > 0;
    if (cheating) {
      n.cheat -= 1;
      sx = Math.cos(n.facing);
      sy = Math.sin(n.facing);
    } else if (sx || sy)
      n.facing += angleDelta(n.facing, Math.atan2(sy, sx)) * 0.3;
    if (n.cheatWait > 0) n.cheatWait -= 1;
    ix[i] = sx;
    iy[i] = sy;
    fast[i] = cheating ? 1 : 0;
    const speed = SPEED * (cheating ? CHEAT : 1);
    if (n.predict) {
      const bx = cl.x;
      const by = cl.y;
      const free = cl.stun === 0;
      arena.step(cl, sx, sy, speed);
      if (free) len += Math.hypot(cl.x - bx, cl.y - by);
      claim.x = cl.x;
      claim.y = cl.y;
    } else {
      // Without prediction the client only asks, and waits to be told.
      if (!cheating) {
        claim.x = cl.x;
        claim.y = cl.y;
      }
      claim.x += (sx * speed) / 60;
      claim.y += (sy * speed) / 60;
      if (cheating) len += speed / 60;
    }
    n.px[i] = cl.x;
    n.py[i] = cl.y;

    // Touched a target, as far as this screen knows? Ask the server.
    const now = n.seen();
    for (const target of n.targets) {
      if (target.wait > 0) target.wait -= 1;
      if (target.asked || target.wait > 0 || now < target.born || tag >= 0)
        continue;
      arena.targetAt(target, now, spot);
      if (Math.hypot(spot.x - cl.x, spot.y - cl.y) > TAG) continue;
      target.asked = true;
      tag = target.id;
      on("asked", target);
    }

    steps += 1;
    if (steps < EVERY) return;
    const p = up.send();
    p.from = n.seq - steps + 1;
    p.to = n.seq;
    p.x = claim.x;
    p.y = claim.y;
    p.len = len;
    p.tag = tag;
    steps = 0;
    len = 0;
    tag = -1;
  };

  n.reached = 0;
  /** Asks for an impossible burst of speed. */
  n.tryCheat = () => {
    if (n.cheat > 0 || n.cheatWait > 0 || cl.stun > 0) return false;
    n.cheat = CHEAT_STEPS;
    n.cheatWait = 70;
    return true;
  };
  n.step = (sx, sy) => {
    n.t += DT;
    const want = n.ping / 1000;
    n.lag += Math.max(-0.4 * DT, Math.min(0.4 * DT, want - n.lag));
    clientStep(sx, sy);
    up.deliver(serverRead);
    serverStep();
    down.deliver(clientRead);
  };
  return n;
};
