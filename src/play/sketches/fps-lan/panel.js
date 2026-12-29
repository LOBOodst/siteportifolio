import { clamp, Spring, TAU } from "../../../scene/math";
import { FONT, label } from "../../lettering";

/*
  The controls inside the stage: a coat button on a red thread for the ping,
  a switch for prediction and a brush stroke to cheat with. On touch screens
  the last two live outside the canvas, so a second finger can reach them.
*/

export const MAX_PING = 400;

export const createPanel = (host, net) => {
  const touch = window.matchMedia("(hover: none)").matches;
  const knob = new Spring(0, 220, 19); // drawn ping, springs to the real one
  const flip = new Spring(1, 260, 17);
  const push = new Spring(0, 320, 16);
  const box = { y: 0, h: 0 };
  const slider = { x0: 0, x1: 0, y: 0 };
  const sw = { x: 0, y: 0, w: 54, h: 26, left: 0, right: 0 };
  const cheat = { x: 0, y: 0, w: 0, h: 0 };
  let art = null;
  let brush = null;
  let dragging = false;
  const panel = {
    touch,
    height: touch ? 58 : 64,
    usedPing: false,
    usedPredict: false,
    nudge: 0, // seconds left of pointing at the cheat button

    layout(sprites, y) {
      art = sprites;
      box.y = y;
      box.h = panel.height;
      const n = host.narrow;
      const mid = host.w < 820;
      const pad = n ? 24 : 40;
      slider.x0 = pad;
      slider.y = y + box.h - 19;
      if (touch) slider.x1 = host.w - pad;
      else {
        cheat.w = n ? 98 : mid ? 136 : 190;
        cheat.h = n ? 38 : 42;
        cheat.x = host.w - cheat.w - (n ? 8 : 24);
        cheat.y = y + (box.h - cheat.h) / 2;
        const room = n ? 74 : mid ? 136 : 190;
        sw.left = cheat.x - room - (n ? 4 : mid ? 14 : 24);
        sw.right = sw.left + room;
        sw.w = n ? 44 : 54;
        sw.x = n ? sw.left + (room - sw.w) / 2 : sw.right - sw.w;
        sw.y = n ? slider.y - sw.h / 2 + 2 : y + (box.h - sw.h) / 2;
        slider.x1 = sw.left - (n ? 20 : mid ? 34 : 60);
        brush = sprites.brush(cheat.w, cheat.h, "#9c262a");
      }
    },

    /** Handles the pointer. Returns true if the press belonged to a control. */
    pointer() {
      const p = host.input.pointer;
      if (p.pressed) {
        dragging = false;
        if (p.y >= box.y) {
          if (!touch && p.x >= cheat.x - 6) panel.doCheat();
          else if (!touch && p.x >= sw.left && p.x <= sw.right) panel.toggle();
          else if (p.x < slider.x1 + 24) dragging = true;
        }
      }
      if (!p.down) dragging = false;
      if (dragging) {
        const u = clamp((p.x - slider.x0) / (slider.x1 - slider.x0));
        net.ping = Math.round((u * MAX_PING) / 10) * 10;
        panel.usedPing = true;
      }
      return p.pressed && p.y >= box.y;
    },
    toggle() {
      net.predict = !net.predict;
      panel.usedPredict = true;
    },
    doCheat() {
      if (net.tryCheat()) {
        push.kick(14);
        panel.nudge = 0;
      }
    },
    keys(dt) {
      const { input } = host;
      if (input.held("KeyQ")) panel.slide(-dt);
      if (input.held("KeyE")) panel.slide(dt);
      if (input.pressed("KeyP")) panel.toggle();
      if (input.pressed("Space")) panel.doCheat();
    },
    slide(d) {
      panel.usedPing = true;
      net.ping = clamp(net.ping + d * 260, 0, MAX_PING);
    },
    step(dt) {
      panel.nudge -= dt;
      knob.t = net.ping / MAX_PING;
      flip.t = net.predict ? 1 : 0;
      knob.step(dt);
      flip.step(dt);
      push.step(dt);
    },

    draw(ctx) {
      const { words, narrow } = host;
      const size = narrow ? 15 : 16;
      ctx.save();
      ctx.translate(0, box.y);
      art.panel.draw(ctx);
      ctx.restore();

      // Ping
      const u = clamp(knob.v);
      const x = slider.x0 + (slider.x1 - slider.x0) * u;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#0d0a0c";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(slider.x0, slider.y);
      ctx.lineTo(slider.x1, slider.y);
      ctx.stroke();
      ctx.strokeStyle = "#7a5262";
      ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i++) {
        const tx = slider.x0 + ((slider.x1 - slider.x0) * i) / 4;
        ctx.beginPath();
        ctx.moveTo(tx, slider.y + 6);
        ctx.lineTo(tx, slider.y + 11);
        ctx.stroke();
      }
      ctx.strokeStyle = "#a59877";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x, slider.y);
      ctx.lineTo(slider.x1, slider.y);
      ctx.stroke();
      ctx.strokeStyle = "#d2423b";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(slider.x0, slider.y);
      ctx.lineTo(x, slider.y);
      ctx.stroke();
      ctx.save();
      ctx.translate(x, slider.y);
      ctx.rotate(u * 5);
      const z = narrow ? 0.9 : 1;
      ctx.scale(z, z);
      art.knob.draw(ctx);
      ctx.restore();
      label(
        ctx,
        `${words.ping} ${Math.round(net.ping)} ms`,
        slider.x0 - (narrow ? 8 : 14),
        box.y + 19,
        { size, halo: 3 },
      );
      if (touch) {
        label(
          ctx,
          net.predict ? words.predictOn : words.predictOff,
          host.w - 17,
          box.y + 19,
          {
            size,
            halo: 3,
            align: "right",
            color: net.predict ? "#f7f3ee" : "#f0b14a",
          },
        );
        return;
      }

      // Prediction
      const f = clamp(flip.v, -0.1, 1.1);
      const cy = sw.y + sw.h / 2;
      ctx.beginPath();
      ctx.roundRect(sw.x, sw.y, sw.w, sw.h, 6);
      ctx.fillStyle = net.predict ? "#33574b" : "#1a1016";
      ctx.fill();
      ctx.strokeStyle = "#0d0a0c";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = net.predict ? "#8fb8a2" : "#7a5262";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = "#e8dcbd";
      ctx.strokeStyle = "#0d0a0c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sw.x + 13 + f * (sw.w - 26), cy, 10, 0, TAU);
      ctx.fill();
      ctx.stroke();
      if (narrow)
        label(ctx, words.predict, (sw.left + sw.right) / 2, box.y + 19, {
          size,
          align: "center",
          halo: 3,
        });
      else {
        label(ctx, words.predict, sw.x - 14, cy - 1, {
          size,
          align: "right",
          halo: 3,
        });
      }

      // Cheat
      const ready = net.cheatWait <= 0;
      const swell =
        panel.nudge > 0 && !host.reduced
          ? 1 + 0.045 * Math.sin(host.time * 7)
          : 1;
      ctx.save();
      ctx.translate(cheat.x + cheat.w / 2, cheat.y + cheat.h / 2 + push.v * 3);
      ctx.scale(swell, swell);
      ctx.globalAlpha = ready ? 1 : 0.55;
      ctx.translate(-cheat.w / 2, -cheat.h / 2);
      brush.draw(ctx);
      ctx.globalAlpha = 1;
      ctx.font = `600 ${narrow ? 16 : 18}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f7f7f7";
      ctx.fillText(words.cheat_button, cheat.w / 2 - 5, cheat.h / 2 + 1);
      ctx.restore();
    },
  };
  return panel;
};
