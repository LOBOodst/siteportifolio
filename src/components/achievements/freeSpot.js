/*
  Finds a place on the screen where a tag covers no words, no pictures and
  nothing you could press. Returns null when there is none right now.
*/

const SOLID =
  "a, button, input, select, textarea, img, video, iframe, summary, .patch, [role=button], [role=dialog] canvas";

const visible = (r) =>
  r.width > 2 &&
  r.height > 2 &&
  r.bottom > 0 &&
  r.top < innerHeight &&
  r.right > 0 &&
  r.left < innerWidth;

const taken = (root) => {
  const out = [];
  for (const el of root.querySelectorAll(SOLID)) {
    const r = el.getBoundingClientRect();
    if (visible(r)) out.push(r);
  }
  // A pinned sheet walks down its whole column while the page scrolls
  const sheet = root.querySelector(".sheet");
  if (sheet && getComputedStyle(sheet).position === "sticky") {
    const { left, right } = sheet.getBoundingClientRect();
    const { top, bottom } = sheet.parentElement.getBoundingClientRect();
    out.push({ left, right, top, bottom });
  }
  const range = document.createRange();
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode;
    if (!n.data.trim()) continue;
    // Cheap test on the parent before asking for every line
    if (!visible(n.parentElement.getBoundingClientRect())) continue;
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (visible(r)) out.push(r);
  }
  return out;
};

export const freeSpot = (w, h, root) => {
  const W = document.documentElement.clientWidth;
  const H = innerHeight;
  const rects = taken(root);
  const gap = 10;
  const free = (x, y) =>
    !rects.some(
      (r) =>
        x < r.right + gap &&
        x + w > r.left - gap &&
        y < r.bottom + gap &&
        y + h > r.top - gap,
    );
  const edge = W < 900 ? 12 : 24;
  const far = W - w - edge;
  const between = [];
  for (let x = edge + 32; x < far; x += 32) between.push(x);
  // At the sides if possible, low on the screen first, never under the menu
  for (const xs of [[edge, far, (W - w) / 2], between])
    for (let y = H - h - edge; y > 84; y -= 14)
      for (const x of xs) if (x >= 6 && free(x, y)) return { x, y };
  return null;
};
