import { prepare, usePainted } from "../../components/common/Decor";
import { paintSign } from "./boxPaint";

/** A board let down on two strings: paused, finished, failed. */
export const Sign = ({ children, ...rest }) => {
  const ref = usePainted((canvas) => {
    const m = 20;
    const { offsetWidth: w, offsetHeight: h } = canvas.parentElement;
    const ctx = prepare(canvas, w + m * 2, h + m * 2);
    canvas.style.left = `${-m}px`;
    canvas.style.top = `${-m}px`;
    ctx.translate(m, m);
    paintSign(ctx, w, h);
  }, []);
  return (
    <div className="play-sign" {...rest}>
      <canvas ref={ref} className="play-sign-board" aria-hidden="true" />
      {children}
    </div>
  );
};
