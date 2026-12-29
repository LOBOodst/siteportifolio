import { useSyncExternalStore } from "react";

/*
  Small rewards for poking around. The page calls `unlock("hat")` from
  anywhere; whatever shows them (toast, list) subscribes with `useAchievements`.
  Remembered in this browser only.
*/

const KEY = "hosch_achievements";

export const ACHIEVEMENTS = [
  "hat", // you tipped the hat
  "toys", // you played with every toy in the room
  "opened", // you opened a project
  "played", // you played a sketch to the end
  "debug", // you typed the old code
];

const read = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
    return ACHIEVEMENTS.filter((id) => saved.includes(id));
  } catch {
    return [];
  }
};

let state = { unlocked: read(), latest: null };
const listeners = new Set();
const set = (next) => {
  state = next;
  for (const fn of listeners) fn();
};

export const unlock = (id) => {
  if (!ACHIEVEMENTS.includes(id) || state.unlocked.includes(id)) return;
  const unlocked = [...state.unlocked, id];
  set({ unlocked, latest: { id, at: Date.now() } });
  try {
    localStorage.setItem(KEY, JSON.stringify(unlocked));
  } catch {
    // Storage blocked: they last for this visit.
  }
};

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** { unlocked: string[], latest: { id, at } | null } */
export const useAchievements = () =>
  useSyncExternalStore(subscribe, () => state);
