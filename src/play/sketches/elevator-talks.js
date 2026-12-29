import {
  clamp,
  damp,
  easeInOut,
  lerp,
  noise,
  Spring,
  TAU,
} from "../../scene/math";
import { INK } from "../../scene/night/ink";
import { createInside } from "./elevator-talks/inside";
import { createPeople, drawGuests } from "./elevator-talks/people";
import { createReader, score } from "./elevator-talks/reader";
import { ENDINGS, SCENE } from "./elevator-talks/scene";
import {
  CAB,
  createSet,
  dialAngle,
  drawGate,
  HALF,
  PITCH,
} from "./elevator-talks/stage";
import {
  brush,
  burningThread,
  createShadows,
  DISPLAY,
  FONT,
  fitText,
  layText,
  panel,
  say,
  stroke,
} from "./elevator-talks/ui";

/*
  Elevator Talks: a conversation in a lift that stopped between two floors.

  elevator-talks/scene.js    the conversation, as plain data in three languages
  elevator-talks/reader.js   walks that data: conditions, trust, flags, rhythm
  elevator-talks/people.js   the two passengers
  elevator-talks/stage.js    the building, the lift, the cake
  elevator-talks/ui.js       text, answers, the burning thread
  elevator-talks/inside.js   the "see inside" view

  This file plays the nodes the reader hands over: it types the line, cuts the
  camera, runs the timer and turns what is left of it into light and posture.
*/

// Camera cuts: the point of the scene in the middle of the picture, and the
// zoom on a stage of 1088 pixels, or 350 on a phone.
const CUTS = {
  wide: [0, -190, 0.9],
  both: [2, -214, 1.42],
  he: [-46, -252, 2.05],
  you: [114, -198, 2.4],
  cable: [0, -372, 1.12],
  door: [-262, -152, 1.16],
};
const CUTS_NARROW = {
  wide: [0, -176, 0.5],
  both: [2, -214, 0.76],
  he: [-50, -256, 1.02],
  you: [84, -180, 1.02],
  cable: [0, -346, 0.6],
  door: [-228, -290, 0.47],
};
// Beside the open tree there is one picture for the whole conversation, so
// that both faces stay in it: its middle, and the size that has to fit.
const TALK = [2, -190, 468, 372];
const CUTS_INSIDE = {
  wide: [0, -190, 700, 430],
  both: TALK,
  he: TALK,
  you: TALK,
  cable: [0, -316, 500, 372],
  door: [-236, -176, 850, 430],
};
const CAKE = [470, 400];

const kindOf = (floor) =>
  floor === -1
    ? "party"
    : floor === 0
      ? "lobby"
      : floor === 9
        ? "ninth"
        : floor % 2
          ? "office"
          : "hall";

export default (host) => {
  const { input } = host;
  let set = createSet(host.narrow ? 0.62 : 1);
  let people = createPeople(host, host.narrow ? 0.56 : 1);
  const reader = createReader(SCENE, ENDINGS);
  const inside = createInside(SCENE, ENDINGS);
  const shadows = createShadows();
  const ruler = document.createElement("canvas").getContext("2d");

  let t = 0;
  /* the lift */
  let floor = 8.4;
  let ride = null; // { from, to, t, time }
  const swing = new Spring(0, 14, 1.1);
  const drop = new Spring(0, 130, 9);
  const lamp = new Spring(0, 30, 1.6);
  const needle = new Spring(8.4, 60, 5);
  let light = 1;
  let gate = 0;
  let gateTo = 0;
  let fade = 0; // black between floors when motion is reduced
  let guests = 0;
  let warm = 0;
  let written = null; // the name on the cake
  let eaten = 0;

  /* the line on screen */
  const state = {
    phase: "act", // act, type, hold, choose, answer, end
    trust: 0,
    t: 0,
    cps: 0,
    score: null,
  };
  let node = null;
  let clock = 0;
  let who = null;
  let raw = "";
  let laid = null;
  let shown = -1;
  let offer = [];
  let picked = null;
  let focus = -1;
  let left = 1; // of the timer
  let tense = 0;
  let cut = "wide";
  let cutFor = 0;
  let open = 0; // how far the panel is up
  let tall = 0; // extra height for a line that needs a third row
  let peek = 0; // how far the tree is open
  let result = null;
  const ptr = { x: -1, y: -1 };

  /* ---------------------------------------------------------------- layout */
  const M = {};
  const measure = () => {
    const nar = host.narrow;
    const low = host.h < 520; // a tablet or a small laptop
    M.pad = nar ? 14 : low ? 24 : 34;
    M.name = nar ? 16 : low ? 19 : 21;
    M.size = nar ? 17 : low ? 21 : 24;
    M.lead = nar ? 22 : low ? 27 : 32;
    M.choice = nar ? 16 : low ? 17 : 18;
    M.box = nar ? 43 : low ? 52 : 58;
    M.gap = nar ? 3 : 16;
    M.panel = nar ? 240 : low ? 180 : 206; // with answers
    M.low = nar ? 94 : low ? 98 : 112; // without
    M.nameAt = nar ? 14 : low ? 24 : 27;
    M.textAt = nar ? 37 : low ? 53 : 60;
    M.wide = host.w - M.pad * 2 - (nar ? 0 : 60);
  };
  const settle = () => {
    M.why = host.narrow ? 0 : 25 * peek; // a row for the conditions
    M.full = M.panel + tall;
    M.view = host.h - M.full;
    M.nameY = M.view + M.nameAt;
    M.textY = M.view + M.textAt;
    M.threadY = host.h - (host.narrow ? 153 : M.box + 29 + M.why);
  };
  measure();
  settle();
  // It is only as tall as it has to be: a line, or a line and your answers.
  const extra = () => {
    const rows = laid ? Math.max(0, laid.rows - (host.narrow ? 2 : 1)) : 0;
    const yours = node?.choices && state.phase !== "answer";
    return rows * M.lead + (yours || !who ? M.why : M.low - M.panel);
  };

  // The inside view also shows the answers you were not offered.
  const columns = () =>
    Math.max(3, host.xray && node?.choices ? node.choices.length : 0);

  const boxOf = (i, n) => {
    if (host.narrow) {
      const h = n < 3 ? 50 : M.box;
      const y0 = M.threadY + 11;
      return {
        x: M.pad - 4,
        y: y0 + i * (h + M.gap + (n < 3 ? 6 : 0)),
        w: host.w - M.pad * 2 + 8,
        h,
      };
    }
    const cols = columns();
    const w = (host.w - M.pad * 2 - M.gap * (cols - 1)) / cols;
    return {
      x: M.pad + i * (w + M.gap),
      y: host.h - M.box - 14 - M.why,
      w,
      h: M.box,
    };
  };

  const lay = () => {
    state.score = score(raw, node?.mood === "stern" ? 1.25 : 1);
    laid = layText(
      ruler,
      state.score.text,
      `500 ${M.size}px ${FONT}`,
      M.wide,
      M.lead,
    );
  };

  const speak = (speaker, line) => {
    who = speaker;
    raw = line;
    clock = 0;
    shown = -1;
    lay();
  };

  const shot = (name) => {
    if (!name || name === cut) return;
    cut = name;
    cutFor = 0;
  };

  /* --------------------------------------------------------------- actions */
  const ACTS = {
    stop() {
      ride = { from: 8.4, to: 6.5, t: 0, time: 1.7, hard: true };
    },
    "lift-box": () => {
      people.body.box.t = 1;
      people.he.look("box");
    },
    "open-box": () => {
      people.body.lid.t = 1;
    },
    groan() {
      drop.kick(110);
      swing.kick(0.03);
      lamp.kick(1.4);
      people.jolt(1.3);
      host.shake(4);
    },
    "write-you": () => {
      written = "me";
      people.you.set("scared");
    },
    "write-boss": () => {
      written = "boss";
      people.you.set("wary");
    },
    ride(n) {
      ride = { from: floor, to: n.to, t: 0, time: n.wait - 0.5 };
      people.body.lid.t = 0;
      people.body.box.t = 0;
      people.you.set(n.to === 0 ? "smile" : "wary", "dial");
      people.he.set(n.to === 0 ? "happy" : "polite", "dial");
      warm = n.to === 0 ? 1 : 0;
    },
    doors() {
      gateTo = 1;
      people.he.look("left");
      if (floor < -0.5) people.you.set("scared", "left");
    },
    leave() {
      people.body.hx.t = -452;
      people.body.hx.k = 5;
      people.body.hx.c = 5.4;
      people.you.look("left");
    },
    eat() {
      people.you.set("smile", "boxYou");
      people.body.lid.t = 1;
      eaten = 0.001;
    },
  };

  const advance = () => {
    node = reader.next();
    clock = 0;
    left = 1;
    offer = node?.choices ? reader.offered() : [];
    picked = null;
    if (!node) return;
    if (node.end) {
      state.phase = "end";
      result = { won: node.won, line: node.line[host.lang] };
      return;
    }
    if (node.mood && node.who === "he") people.he.set(node.mood);
    if (node.act) ACTS[node.act](node);
    // Back from your own close-up when he speaks again.
    shot(node.cut ?? (node.say && cut === "you" ? "both" : null));
    if (node.say) {
      state.phase = "type";
      speak(node.who, node.say[host.lang]);
      if (node.who === "he" && node.act !== "lift-box")
        people.you.set(
          reader.trust >= 3 ? "smile" : reader.trust < 0 ? "wary" : "tired",
        );
    } else {
      state.phase = "act";
      who = null;
    }
  };

  const choose = (c) => {
    picked = c;
    clock = 0;
    state.phase = "chosen";
    const good = (c?.trust ?? 0) > 0;
    people.you.set(c ? (good ? "smile" : "wary") : "scared");
  };

  const answer = () => {
    state.phase = "answer";
    if (picked) reader.choose(picked);
    else reader.stayQuiet();
    shot("you");
    speak("you", picked ? picked.text[host.lang] : host.words.quiet);
  };

  /* ---------------------------------------------------------------- update */
  const skip = () =>
    (input.pointer.pressed && input.pointer.y < host.h) ||
    input.pressed("Space", "Enter");

  const typing = (dt) => {
    clock += dt;
    const { at, end, text } = state.score;
    const before = shown;
    while (shown < at.length - 1 && at[shown + 1] <= clock) {
      shown += 1;
      const face = who === "you" ? people.you : people.he;
      if (who !== "all") face.letter(text[shown]);
    }
    if (shown !== before) {
      const i = Math.max(1, Math.min(at.length - 1, shown));
      state.cps = damp(state.cps, 1 / Math.max(0.02, at[i] - at[i - 1]), 9, dt);
    }
    return clock >= end;
  };

  const chooseStep = (dt) => {
    clock += dt;
    const n = offer.length;
    left = clamp(1 - clock / node.time);
    if (left <= 0) {
      choose(null);
      return;
    }
    const p = input.pointer;
    let over = -1;
    if (p.over || p.down || p.pressed)
      for (let i = 0; i < n; i++) {
        const b = boxOf(i, n);
        if (
          p.x > b.x - 4 &&
          p.x < b.x + b.w + 4 &&
          p.y > b.y - 2 &&
          p.y < b.y + b.h + 2
        )
          over = i;
      }
    if (p.x !== ptr.x || p.y !== ptr.y) {
      ptr.x = p.x;
      ptr.y = p.y;
      focus = over;
    }
    if (input.pressed("ArrowRight", "ArrowDown", "KeyD", "KeyS"))
      focus = (focus + 1) % n;
    if (input.pressed("ArrowLeft", "ArrowUp", "KeyA", "KeyW"))
      focus = (focus + n - (focus < 0 ? 0 : 1)) % n;
    // A tap meant to hurry the line along must not pick an answer.
    if (clock < 0.3) return;
    for (let i = 0; i < n; i++)
      if (input.pressed(`Digit${i + 1}`)) {
        focus = i;
        choose(offer[i]);
        return;
      }
    if (p.pressed && over >= 0) {
      focus = over;
      choose(offer[over]);
    } else if (focus >= 0 && input.pressed("Enter", "Space"))
      choose(offer[focus]);
  };

  const storyStep = (dt) => {
    if (state.phase === "act") {
      clock += dt;
      if (!node || clock > node.wait) advance();
    } else if (state.phase === "type") {
      const done = typing(dt);
      if (!done && clock > 0.25 && skip()) clock = state.score.end;
      else if (done) {
        clock = 0;
        if (node.choices) {
          focus = -1;
          state.phase = "choose";
          shot(node.ask);
          // Nothing moves right now: the best moment for a slow frame
          set.prepare();
          if (node.act === "lift-box") people.he.look("you");
        } else state.phase = "hold";
      }
    } else if (state.phase === "hold") {
      clock += dt;
      const read = 0.75 + state.score.text.length * 0.013;
      if (clock > read || (clock > 0.12 && skip())) advance();
    } else if (state.phase === "choose") chooseStep(dt);
    else if (state.phase === "chosen") {
      clock += dt;
      if (clock > 0.42) answer();
    } else if (state.phase === "answer") {
      if (typing(dt) && clock > state.score.end + 0.55) advance();
      else if (clock > 0.2 && skip()) clock = state.score.end + 0.5;
    } else if (state.phase === "end") {
      clock += dt;
      if (clock > 0.9) host.finish(result);
    }
  };

  const liftStep = (dt) => {
    if (ride) {
      ride.t += dt;
      const k = clamp(ride.t / ride.time);
      if (host.reduced && !ride.hard) {
        fade = Math.sin(k * Math.PI);
        if (k > 0.5) floor = ride.to;
      } else {
        // It starts gently. When it gets stuck, it does not stop gently.
        const e = ride.hard ? k : easeInOut(k);
        floor = lerp(ride.from, ride.to, e);
      }
      if (k >= 1) {
        const hard = ride.hard;
        ride = null;
        fade = 0;
        if (hard) {
          drop.kick(-230);
          swing.kick(0.055);
          lamp.kick(2.6);
          people.jolt(3.4);
          host.shake(9);
          people.he.look("up");
          people.you.set("wary", "up");
        } else {
          drop.kick(-50);
          people.jolt(0.8);
          host.shake(2);
        }
      }
    }
    needle.t = floor + noise(t * 9) * 0.12 * tense;
    needle.step(dt);
    swing.t = noise(t * 0.32) * 0.006 * (host.reduced ? 0.3 : 1);
    swing.t += tense * 0.012;
    swing.step(dt);
    drop.step(dt);
    lamp.t = -swing.v * 3;
    lamp.step(dt);
    gate = damp(gate, gateTo, 4.5, dt);
    guests = damp(guests, gateTo && floor < -0.5 ? 1 : 0, 2.4, dt);
    if (eaten > 0) eaten = Math.min(1, eaten + dt / 2.4);

    // Light follows the timer. The flicker is slow and shallow on purpose.
    const want = 1 - tense * 0.62;
    const flick = host.reduced
      ? 0
      : (Math.max(0, noise(t * 4.2)) * 0.13 + noise(t * 1.7) * 0.05) *
        (0.25 + tense);
    light = damp(light, clamp(want - flick, 0.2, 1), 9, dt);
  };

  advance();

  /* ------------------------------------------------------------------ draw */
  const drawCable = (ctx) => {
    const y1 = -CAB.h - 72;
    const y0 = y1 - 700;
    const gone = clamp(tense) * 4.4;
    ctx.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const broke = clamp(gone - i);
      const at = y1 - 44 - i * 23;
      const path = (from, to) => {
        ctx.beginPath();
        for (let y = from; y >= to; y -= 7) {
          const x = Math.sin(y * 0.05 + (i * TAU) / 5) * 6;
          if (y === from) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      };
      for (let p = 0; p < 2; p++) {
        ctx.strokeStyle = p ? (i % 2 ? "#8d8790" : "#6f6a74") : INK;
        ctx.lineWidth = p ? 2.8 : 5.4;
        if (broke <= 0) {
          path(y1, y0);
          ctx.stroke();
          continue;
        }
        path(y1, at);
        ctx.stroke();
        path(at - 10, y0);
        ctx.stroke();
        // the loose ends curl away
        for (const s of [-1, 1]) {
          const x = Math.sin(at * 0.05 + (i * TAU) / 5) * 6;
          const d = i % 2 ? 1 : -1;
          const e = broke * (17 + i * 2);
          ctx.beginPath();
          ctx.moveTo(x, at + (s > 0 ? 0 : -10));
          ctx.quadraticCurveTo(
            x + d * e,
            at - s * e * 0.2,
            x + d * e * 1.1,
            at + s * e * 0.7,
          );
          ctx.stroke();
        }
      }
    }
    ctx.lineCap = "butt";
  };

  const drawLamp = (ctx) => {
    ctx.save();
    ctx.translate(112, -CAB.h + 2);
    ctx.rotate(lamp.v * 0.16);
    ctx.fillStyle = INK;
    ctx.beginPath();
    stroke(ctx, 0, -4, 0, 30, 3, 1);
    ctx.fill();
    ctx.fillRect(-1, -4, 2, 28);
    ctx.fillStyle = light > 0.5 ? "#ffe2a0" : "#d9a552";
    ctx.beginPath();
    ctx.ellipse(0, 40, 8, 9, 0, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = "#7c3a34";
    ctx.beginPath();
    ctx.moveTo(-7, 20);
    ctx.lineTo(7, 20);
    ctx.lineTo(27, 38);
    ctx.quadraticCurveTo(0, 43, -27, 38);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();
  };

  const drawLight = (ctx) => {
    const x = 112 - Math.sin(lamp.v * 0.16) * 40;
    const y = -CAB.h + 44;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-CAB.w - 2, -CAB.h, CAB.w * 2 + 4, CAB.h + 4);
    ctx.clip();
    // dark first, thinner near the bulb
    const d = ctx.createRadialGradient(x - 40, y + 60, 40, x - 60, y + 70, 380);
    d.addColorStop(0, `rgba(16,8,18,${(1 - light) * 0.42})`);
    d.addColorStop(1, `rgba(16,8,18,${0.28 + (1 - light) * 0.62})`);
    ctx.fillStyle = d;
    ctx.fillRect(-CAB.w - 4, -CAB.h, CAB.w * 2 + 8, CAB.h + 6);
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(x, y, 4, x - 20, y + 30, 330);
    g.addColorStop(0, `rgba(255,190,104,${0.42 * light})`);
    g.addColorStop(0.35, `rgba(214,130,66,${0.16 * light})`);
    g.addColorStop(1, "rgba(160,90,50,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-CAB.w - 4, -CAB.h, CAB.w * 2 + 8, CAB.h + 6);
    ctx.restore();
  };

  const drawNeedle = (ctx) => {
    const a = dialAngle(needle.v);
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.save();
    ctx.translate(0, -262);
    ctx.fillStyle = INK;
    ctx.beginPath();
    stroke(ctx, -c * 8, -s * 8, c * 46, s * 41, 7, 2);
    ctx.fill();
    ctx.fillStyle = "#b5302f";
    ctx.beginPath();
    stroke(ctx, -c * 5, -s * 5, c * 42, s * 37, 4, 2);
    ctx.fill();
    ctx.fillStyle = "#c1923a";
    ctx.beginPath();
    ctx.arc(0, 0, 5.4, 0, TAU);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  };

  /** Light, or something else, coming in once the gate folds up. */
  const drawOutside = (ctx) => {
    if (gate < 0.03 || floor < -0.5) return;
    const lobby = floor < 0.5;
    const c = lobby ? "236,220,150" : "214,140,62";
    ctx.save();
    ctx.beginPath();
    ctx.rect(-CAB.w - 20, -CAB.h, CAB.w * 2 + 20, CAB.h + 4);
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(
      -CAB.w - 60,
      -70,
      20,
      -CAB.w - 60,
      -70,
      400,
    );
    g.addColorStop(0, `rgba(${c},${0.42 * gate})`);
    g.addColorStop(0.5, `rgba(${c},${0.16 * gate})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-CAB.w - 20, -CAB.h, CAB.w * 2 + 20, CAB.h + 4);
    ctx.restore();
  };

  const drawBuilding = (ctx) => {
    ctx.fillStyle = "#120c10";
    ctx.fillRect(-HALF, -900, HALF * 2, 1500);
    for (let i = Math.floor(floor) - 1; i <= Math.floor(floor) + 2; i++) {
      if (i < -1 || i > 11) continue;
      const y = (floor - i) * PITCH;
      if (y < -560 || y - PITCH > 330) continue;
      ctx.save();
      ctx.translate(0, y);
      set.storey(kindOf(i)).draw(ctx);
      if (i === -1) {
        drawGuests(ctx, t, guests);
        ctx.fillStyle = `rgba(12,6,12,${0.72 * (1 - guests)})`;
        ctx.fillRect(-HALF, -PITCH + 22, HALF - 300, PITCH - 22);
      }
      // which floor this is, painted on the shaft
      if (i >= 0 && i <= 9)
        for (const s of [-1, 1])
          say(ctx, `${i}`, s * 274, -150, {
            size: 30,
            face: DISPLAY,
            align: "center",
            color: "#a59877",
          });
      ctx.restore();
    }
  };

  // Eaten from the front to the back, on both sides at once.
  const drawEaten = (ctx, k) => {
    const half = k * Math.PI;
    const deep = 20;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -3);
    for (let q = 0; q <= 40; q++) {
      const a = Math.PI / 2 + ((q / 40) * 2 - 1) * half;
      const s = Math.sin(a);
      ctx.lineTo(Math.cos(a) * 200, -3 + s * 134 + Math.max(0, s) * deep);
    }
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = "#d3ccbb";
    ctx.fillRect(-210, -150, 420, 310);
    // pattern of the paper, and the shade the cake leaves on it
    ctx.strokeStyle = "rgba(110,92,74,0.4)";
    ctx.lineWidth = 1.6;
    for (const q of [0.34, 0.62, 0.9]) {
      ctx.beginPath();
      ctx.ellipse(0, 6, 196 * q, 134 * q, 0, 0, TAU);
      ctx.stroke();
    }
    // The two cut faces: sponge, cream, sponge, with the marks of the forks.
    for (const s of k < 0.985 ? [-1, 1] : []) {
      const a = Math.PI / 2 + s * half;
      const c = Math.cos(a);
      const d = Math.sin(a);
      const band = (y0, y1, color) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let q = 0; q <= 24; q++) edge(q / 24, y0, q);
        for (let q = 24; q >= 0; q--) edge(q / 24, y1, 1);
        ctx.closePath();
        ctx.fill();
      };
      const edge = (q, y, first) => {
        const nib = Math.abs(Math.sin(q * 13)) * 9 * clamp((1 - k) * 7);
        const x = c * 200 * q + s * d * nib * -1;
        const v = -3 + d * 134 * q + s * c * nib * 0.7 + y;
        if (first) ctx.lineTo(x, v);
        else ctx.moveTo(x, v);
      };
      band(deep, deep + 12, "rgba(70,44,34,0.22)");
      band(-9, deep, "#8a4f2a");
      band(6, 11, "#f0e2c0");
      band(-9, 1, "#f6ecd2");
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      for (const y of [1, deep]) {
        ctx.beginPath();
        for (let q = 0; q <= 24; q++) edge(q / 24, y, q);
        ctx.stroke();
      }
    }
    ctx.restore();
    // crumbs, until those are gone too
    ctx.fillStyle = "#8a4f2a";
    const crumbs = 30 * k * clamp((1 - k) * 5);
    for (let i = 0; i < crumbs; i++) {
      const a = Math.PI / 2 + Math.sin(i * 2.4) * half * 0.8;
      const q = 50 + ((i * 37) % 120);
      ctx.fillRect(Math.cos(a) * q, 8 + Math.sin(a) * q * 0.68, 5, 4);
    }
  };

  const sideOf = () => inside.width(host.w, host.narrow) * peek;

  const drawCake = (ctx, w, h) => {
    const side = sideOf();
    const k = lerp(
      host.narrow ? Math.max(h / 470, 0.42) : Math.max(h / 452, 0.9),
      Math.min((w - side) / CAKE[0], h / CAKE[1]),
      peek,
    );
    const push = 1 + Math.min(cutFor, 8) * 0.007;
    ctx.fillStyle = "#1d1318";
    ctx.fillRect(-20, -20, w + 40, h + 60);
    ctx.save();
    ctx.translate((w + side) / 2, h / 2 + 6);
    ctx.scale(k * push, k * push);
    ctx.rotate(-0.02 + noise(t * 0.5) * 0.008 + tense * noise(t * 7) * 0.006);
    set.cake().draw(ctx);
    const { words } = host;
    const text = (s, y, size, color, alpha = 1) => {
      ctx.globalAlpha = alpha;
      say(ctx, s, 0, y, { size, face: DISPLAY, align: "center", color });
      ctx.globalAlpha = 1;
    };
    if (eaten < 0.05) {
      // icing: a dark edge, then the letters
      text(words.goodbye, -47, 62, "#4a1418");
      text(words.goodbye, -50, 62, "#a52c2c");
      const name = written === "boss" ? "Prado" : words.me;
      if (written) {
        const n = Math.ceil(clamp((cutFor - 0.3) * 1.3) * name.length);
        text(name.slice(0, n), 33, 58, "#4a1418");
        text(name.slice(0, n), 30, 58, "#a52c2c");
      } else {
        if (reader.flags.has("name")) text(words.me, 26, 50, "#6b6058", 0.6);
        ctx.strokeStyle = "#a52c2c";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.setLineDash([2, 13]);
        ctx.beginPath();
        ctx.moveTo(-80, 50);
        ctx.quadraticCurveTo(0, 55, 80, 49);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineCap = "butt";
      }
    } else {
      drawEaten(ctx, eaten);
      for (const s of [-1, 1]) {
        const bite = Math.abs(Math.sin(t * 4.2 + s)) * 26;
        ctx.save();
        ctx.translate(s * (118 - bite), 26 - bite * 0.7);
        ctx.rotate(s * -1.12);
        for (let p = 0; p < 2; p++) {
          ctx.strokeStyle = p ? "#d5d0cc" : INK;
          ctx.lineWidth = p ? 6 : 11;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, 260);
          ctx.lineTo(0, 12);
          for (const q of [-13, -4.4, 4.4, 13]) {
            ctx.moveTo(q, -36);
            ctx.lineTo(q, 2);
            ctx.quadraticCurveTo(q * 0.6, 12, 0, 16);
          }
          ctx.stroke();
        }
        ctx.lineCap = "butt";
        ctx.restore();
      }
    }
    ctx.restore();
  };

  const drawScene = (ctx, w, h) => {
    const cuts = host.narrow ? CUTS_NARROW : CUTS;
    const [x0, y0, z] = cuts[cut] ?? cuts.both;
    const [x1, y1, fitW, fitH] = CUTS_INSIDE[cut] ?? TALK;
    const side = sideOf();
    const push = host.reduced ? 1 : 1 + Math.min(cutFor, 9) * 0.006;
    const size = clamp(w / (host.narrow ? 350 : 1088), 0.65, 1.1);
    const k = lerp(
      z * size * push,
      Math.min((w - side) / fitW, h / fitH),
      peek,
    );
    ctx.save();
    ctx.translate((w + side) / 2, h / 2);
    ctx.scale(k, k);
    ctx.translate(-lerp(x0, x1, peek), -lerp(y0, y1, peek));
    drawBuilding(ctx);
    // night outside the lift gets deeper as the lamp fades
    ctx.fillStyle = `rgba(12,6,14,${0.16 + (1 - light) * 0.4 - warm * 0.1})`;
    ctx.fillRect(-HALF, -900, HALF * 2, 1500);

    ctx.save();
    ctx.translate(0, -1100);
    ctx.rotate(swing.v);
    ctx.translate(0, 1100 + drop.v);
    drawCable(ctx);
    set.back.draw(ctx);
    drawNeedle(ctx);
    drawLamp(ctx);
    const gone = people.body.hx.v < -CAB.w + 40;
    people.draw(ctx, tense, gone ? 2 : 3);
    drawLight(ctx);
    drawOutside(ctx);
    set.frame.draw(ctx);
    drawGate(ctx, -1, gate);
    drawGate(ctx, 1, 0);
    if (gone) people.draw(ctx, 0, 1);
    ctx.restore();
    ctx.restore();
  };

  const drawWords = (ctx) => {
    const y = lerp(host.h + 30, M.view, open);
    panel(ctx, host.w, y, M.full);
    if (!who || open < 0.6) return;
    const dy = y - M.view;
    ctx.globalAlpha = clamp((open - 0.6) * 3);
    const color = who === "you" ? "#ee7a74" : "#d9b45e";
    const nameY = M.nameY + dy;
    say(ctx, host.words[who], M.pad, nameY, {
      size: M.name,
      face: DISPLAY,
      color,
    });
    if (host.xray) {
      const x = M.pad + ctx.measureText(host.words[who]).width + 20;
      const { speed } = host.words;
      if (!host.narrow)
        say(ctx, speed.replace("{n}", Math.round(state.cps)), x, nameY, {
          size: 15,
          weight: 500,
          color: "#bfe0ff",
        });
      inside.drawTrust(
        ctx,
        x,
        host.w - M.pad,
        nameY,
        state.trust,
        reader,
        host,
      );
      inside.rhythm(
        ctx,
        laid.letters,
        state.score.at,
        M.pad,
        M.textY + dy + M.size * 0.58,
        shown,
      );
    }
    ctx.font = laid.font;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    // Settled letters go down in one piece per row; the newest ones still move.
    let run = "";
    let rx = 0;
    let ry = 0;
    ctx.fillStyle = "#f7f3ee";
    const flush = () => {
      if (run) ctx.fillText(run, M.pad + rx, M.textY + dy + ry);
      run = "";
    };
    for (const l of laid.letters) {
      if (l.i > shown) break;
      const age = clock - state.score.at[l.i];
      if (age > 0.12 || host.reduced || state.phase !== "type") {
        if (run && l.y !== ry) flush();
        if (!run) {
          rx = l.x;
          ry = l.y;
        }
        run += l.ch;
      } else {
        flush();
        const k = clamp(age / 0.12);
        ctx.fillStyle = k < 0.6 ? "#ff9a8c" : "#f7f3ee";
        ctx.fillText(l.ch, M.pad + l.x, M.textY + dy + l.y - (1 - k) * 6);
        ctx.fillStyle = "#f7f3ee";
      }
    }
    flush();
    ctx.globalAlpha = 1;
  };

  /** One answer: a brush stroke with its number on a scrap of card. */
  const drawAnswer = (ctx, c, i) => {
    const b = boxOf(i, offer.length);
    const chosen = state.phase === "chosen";
    const k = chosen ? 1 : clamp((clock - 0.05 - i * 0.07) * 5);
    if (k <= 0) return;
    const on = i === focus;
    const lost = chosen && picked !== c;
    const won = chosen && picked === c;
    const go = chosen ? clamp(clock * 4) : 0;
    ctx.save();
    ctx.globalAlpha = lost ? 1 - go * 0.85 : k;
    ctx.translate(
      b.x + (1 - k) * -26,
      b.y + (on && !lost ? -3 : 0) - (won ? go * 8 : 0),
    );
    ctx.scale(1 + Math.sin(k * Math.PI) * 0.05, 1);
    ctx.fillStyle = on || won ? "#b53338" : "#9c262a";
    ctx.fill(brush(b.w, b.h, i + 1));
    const card = host.narrow ? 24 : b.w < 200 ? 22 : 30;
    const cx = card / 2 + (host.narrow ? 10 : b.w < 200 ? 8 : 15);
    ctx.save();
    ctx.translate(cx, b.h / 2);
    ctx.rotate(noise(i * 4.4) * 0.12);
    ctx.fillStyle = "#f7f7f7";
    ctx.fillRect(-card / 2, -card / 2, card, card);
    say(ctx, `${i + 1}`, 0, 1.5, {
      size: card < 26 ? 16 : 19,
      align: "center",
      color: "#171113",
      weight: 700,
    });
    ctx.restore();
    drawRows(ctx, c, cx + card / 2 + (b.w < 200 ? 8 : 12), b, "#ffffff");
    ctx.restore();
  };

  const drawRows = (ctx, c, x, b, color) => {
    const text = c.text[host.lang];
    const room = b.w * 0.94 - x;
    const { rows, px } = fitText(ctx, text, room, b.h - 4, M.choice);
    for (const [r, s] of rows.entries())
      say(ctx, s, x, b.h / 2 + 1 + (r - (rows.length - 1) / 2) * px * 1.18, {
        size: px,
        color,
      });
  };

  /** What each answer asks for, and the answers that ask for too much. */
  const drawConditions = (ctx) => {
    const locked = node.choices.filter((c) => !reader.meets(c.when));
    for (const [i, c] of [...offer, ...locked].entries()) {
      const b = boxOf(i, offer.length);
      if (i >= offer.length) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "#8d6a68";
        ctx.stroke(brush(b.w, b.h, i + 1));
        ctx.setLineDash([]);
        drawRows(ctx, c, 14, b, "#c4b4ae");
        ctx.restore();
      }
      inside.drawCondition(
        ctx,
        b.x + 8,
        b.y + b.h + 16,
        c,
        reader,
        host.words,
        15,
      );
    }
  };

  const drawChoices = (ctx) => {
    const asking = state.phase === "choose" || state.phase === "chosen";
    if (!asking && !(state.phase === "type" && node.choices)) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, lerp(host.h + 30, M.view, open) + 8, host.w, host.h);
    ctx.clip();
    burningThread(
      ctx,
      M.pad + 8,
      M.threadY,
      host.w - M.pad * 2 - 16,
      left,
      t,
      host.reduced,
      asking,
    );
    // While he talks, dry strokes already wait where your answers will be.
    if (!asking || clock < 0.4)
      for (let i = 0; i < offer.length; i++) {
        const b = boxOf(i, offer.length);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.fillStyle = "#2b1c21";
        ctx.fill(brush(b.w, b.h, i + 1));
        ctx.restore();
      }
    ctx.restore();
    if (!asking) return;
    for (const [i, c] of offer.entries()) drawAnswer(ctx, c, i);
    if (peek < 0.5) return;
    if (!host.narrow) drawConditions(ctx);
    else
      inside.drawAsked(ctx, sideOf(), host.w, M.view, node, reader, host.words);
  };

  const drawInside = (ctx, h) => {
    ctx.save();
    ctx.globalAlpha = clamp(peek * 2 - 1);
    const y = host.narrow ? 20 : 26;
    inside.drawFlags(ctx, host.w - 12, y, reader, host.words, host.narrow);
    ctx.globalAlpha = 1;
    ctx.translate((peek - 1) * (inside.width(host.w, host.narrow) + 12), 0);
    inside.drawTree(
      ctx,
      {
        w: host.w,
        h,
        narrow: host.narrow,
        words: host.words,
        t,
        calm: host.reduced,
      },
      reader,
    );
    ctx.restore();
  };

  return {
    update(dt) {
      t += dt;
      state.t = t;
      cutFor += dt;
      storyStep(dt);
      state.trust = damp(state.trust, reader.trust, 7, dt);
      const want =
        state.phase === "choose" || state.phase === "chosen"
          ? clamp((1 - left) * 1.08) ** 1.35
          : 0;
      tense = damp(tense, want, want > tense ? 8 : 3.2, dt);
      open = damp(open, who || state.phase === "end" ? 1 : 0, 9, dt);
      tall = host.reduced ? extra() : damp(tall, extra(), 12, dt);
      peek = host.reduced ? +host.xray : damp(peek, +host.xray, 8, dt);
      settle();
      liftStep(dt);
      people.step(dt, tense);
    },
    snap() {
      peek = +host.xray;
      settle();
      tall = extra();
      settle();
    },
    resize() {
      set = createSet(host.narrow ? 0.62 : 1);
      const old = people.body;
      people = createPeople(host, host.narrow ? 0.56 : 1);
      for (const k in old) Object.assign(people.body[k], old[k]);
      measure();
      if (state.score) lay();
      settle();
    },
    draw(ctx) {
      // The language can change in the middle of a line.
      if (node?.say && who === node.who && node.say[host.lang] !== raw) {
        raw = node.say[host.lang];
        lay();
        shown = state.phase === "type" ? Math.min(shown, raw.length) : 1e4;
      }
      const w = host.w;
      const h = lerp(host.h, M.view + 6, open);
      ctx.save();
      ctx.beginPath();
      ctx.rect(-20, -20, w + 40, h + 40);
      ctx.clip();
      if (cut === "cake") {
        drawCake(ctx, w, h);
        ctx.fillStyle = `rgba(14,7,14,${(1 - light) * 0.6})`;
        ctx.fillRect(-20, -20, w + 40, h + 60);
      } else drawScene(ctx, w, h);
      shadows(ctx, w, h, tense, t);
      if (fade > 0) {
        ctx.fillStyle = `rgba(14,8,12,${fade})`;
        ctx.fillRect(-20, -20, w + 40, h + 60);
      }
      ctx.restore();
      if (peek > 0.01) drawInside(ctx, h);
      drawWords(ctx);
      drawChoices(ctx);
    },
  };
};
