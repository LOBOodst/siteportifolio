import { paintUnderfloor } from "../../scene/night/underfloor";
import { Ink } from "./Ink";

/** Middle of the mail pipe in page pixels, when it comes down from above. */
const pipeX = (host) => {
  const slot = document.querySelector("[data-pipe]");
  if (!slot) return 0;
  const s = slot.getBoundingClientRect();
  const left = s.left - host.getBoundingClientRect().left;
  return left > 300 ? left + s.width * 0.83 : 0;
};

/** The cut floor between two storeys. `under` names the room below it. */
export const FloorSlab = ({ under }) => (
  <div className="floor-slab" aria-hidden="true">
    <Ink
      deps={[under]}
      cap={1.75}
      paint={(ctx, w, h) =>
        paintUnderfloor(ctx, w, h, {
          under,
          pipeX: under === "cellar" ? pipeX(ctx.canvas.parentElement) : 0,
        })
      }
    />
  </div>
);
