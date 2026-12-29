import { text as elevatorTalks } from "./text/elevator-talks";
import { text as fpsLan } from "./text/fps-lan";
import { text as garageWar } from "./text/garage-war";
import { text as gravebloom } from "./text/gravebloom";
import { text as psychastenia } from "./text/psychastenia";
import { text as spaceShooterPro } from "./text/space-shooter-pro";
import { text as tacticalRpg } from "./text/tactical-rpg";
import { text as unrealPlayground } from "./text/unreal-playground";

/*
  One playable sketch per project, by project id. The words load with the page;
  the sketch itself is only downloaded when the visitor presses play.

  The words of a sketch, all of them per language:
    goal, controls, touch, xray   the sentences around the stage
    pad                           thumb buttons, [{ code, label }], or []
    words                         what the sketch writes itself (host.words)
*/
export const SKETCHES = {
  psychastenia: {
    text: psychastenia,
    load: () => import("./sketches/psychastenia"),
  },
  "fps-lan": { text: fpsLan, load: () => import("./sketches/fps-lan") },
  gravebloom: { text: gravebloom, load: () => import("./sketches/gravebloom") },
  "tactical-rpg": {
    text: tacticalRpg,
    load: () => import("./sketches/tactical-rpg"),
  },
  "garage-war": {
    text: garageWar,
    load: () => import("./sketches/garage-war"),
  },
  "space-shooter-pro": {
    text: spaceShooterPro,
    load: () => import("./sketches/space-shooter-pro"),
  },
  "unreal-playground": {
    text: unrealPlayground,
    load: () => import("./sketches/unreal-playground"),
  },
  "elevator-talks": {
    text: elevatorTalks,
    load: () => import("./sketches/elevator-talks"),
  },
};
