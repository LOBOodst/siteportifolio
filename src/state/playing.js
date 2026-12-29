import { useSyncExternalStore } from "react";

/* Is a sketch being played right now? Notices wait until it is not. */

let playing = false;
const listeners = new Set();

export const setPlaying = (on) => {
  playing = on;
  for (const fn of listeners) fn();
};

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const usePlaying = () => useSyncExternalStore(subscribe, () => playing);
