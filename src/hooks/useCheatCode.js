import { useEffect, useEffectEvent } from "react";

// ↑ ↑ ↓ ↓ ← → ← → B A
const KONAMI = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

/** Calls `onCode` every time the Konami code is typed. */
export const useCheatCode = (onCode) => {
  const found = useEffectEvent(onCode);

  useEffect(() => {
    // The last keys, however many came before them
    let typed = [];
    const onKeyDown = (e) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      typed = [...typed, key].slice(-KONAMI.length);
      if (typed.join() !== KONAMI.join()) return;
      typed = [];
      found();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
};
