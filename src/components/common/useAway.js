import { useEffect } from "react";
import { whenNear } from "../../utils/near";

/**
 * Marks an element with `data-away` while it is off screen. Flames and glows
 * inside it rest until it is back (`--burning` in world.css). `deps` change
 * when the element is replaced by another one.
 */
export const useAway = (ref, deps = []) => {
  useEffect(() => {
    const el = ref.current;
    return whenNear(el, "0px", (is) => el.toggleAttribute("data-away", !is));
  }, [ref, ...deps]);
};
