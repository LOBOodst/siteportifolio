/* Words drawn on a canvas, for the sketches that share their pencils. */

export const FONT = '"Kreon Variable", "Kreon", Georgia, serif';
export const DISPLAY = '"Amarante", "Kreon Variable", Georgia, serif';

/** Text with a dark edge so it reads on any background. `halo: 0` leaves it out. */
export const label = (
  ctx,
  text,
  x,
  y,
  {
    size = 15,
    color = "#f7f3ee",
    align = "left",
    face = FONT,
    weight = face === DISPLAY ? 400 : 600,
    halo = 4,
    edge = "rgba(13,8,11,.88)",
  } = {},
) => {
  ctx.font = `${weight} ${size}px ${face}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  if (halo) {
    ctx.lineJoin = "round";
    ctx.lineWidth = halo;
    ctx.strokeStyle = edge;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
};
