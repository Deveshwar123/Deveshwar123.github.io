// One scroll clock for the whole page. main.js owns the only requestAnimationFrame loop:
// each frame it advances Lenis first, then calls every subscriber with the SAME scroll
// position, so no section ever reads last frame's scroll (that mismatch made sections
// jitter against each other). Subscribers must only write (CSS variables / transforms);
// measure layout in onResize() callbacks, never per frame.
const frameFns = new Set();
const resizeFns = new Set();
let lastY = -1;
let dirty = true;

/** Call fn(scrollY, viewportHeight) on every frame where scroll moved (or after a resize). */
export function onFrame(fn) { frameFns.add(fn); dirty = true; return () => frameFns.delete(fn); }
/** Call fn() after layout changes (resize, fonts, images); re-measure offsets here. */
export function onResize(fn) { resizeFns.add(fn); fn(); return () => resizeFns.delete(fn); }

export function measureAll() { for (const fn of resizeFns) fn(); dirty = true; }

/** Called by main.js once per animation frame, after lenis.raf(time). */
export function tick(scrollY) {
  if (!dirty && scrollY === lastY) return;
  lastY = scrollY; dirty = false;
  const vh = window.innerHeight;
  for (const fn of frameFns) fn(scrollY, vh);
}

let rT;
addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(measureAll, 120); }, { passive: true });
if (document.fonts?.ready) document.fonts.ready.then(measureAll);
addEventListener('load', measureAll);
