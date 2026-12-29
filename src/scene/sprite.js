/** Paints artwork once into its own canvas so it can move cheaply later. */
export const makeSprite = (w, h, ox, oy, res, paint) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * res);
  canvas.height = Math.ceil(h * res);
  const ctx = canvas.getContext("2d");
  ctx.scale(res, res);
  ctx.translate(ox, oy);
  paint(ctx);
  return {
    canvas,
    w,
    h,
    ox,
    oy,
    res,
    draw(to) {
      to.drawImage(canvas, -ox, -oy, w, h);
    },
    /**
     * Cloth: draws the sprite as horizontal strips, each pushed sideways by
     * `push(v)`, where v is 0 at the top and 1 at the hem.
     */
    drawCloth(to, push, strips = 30) {
      const sh = canvas.height / strips;
      const dh = h / strips;
      for (let i = 0; i < strips; i++) {
        to.drawImage(
          canvas,
          0,
          i * sh,
          canvas.width,
          sh + 1,
          -ox + push(i / strips),
          -oy + i * dh,
          w,
          dh + 0.8,
        );
      }
    },
  };
};
