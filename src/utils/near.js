/**
 * Tells `fn` when `el` comes within `margin` of the screen, and when it is
 * further away again. Returns a way to stop.
 */
export const whenNear = (el, margin, fn) => {
  const io = new IntersectionObserver(
    (entries) => fn(entries.at(-1).isIntersecting),
    { rootMargin: margin },
  );
  io.observe(el);
  return () => io.disconnect();
};
