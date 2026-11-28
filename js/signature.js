// The hero signature, written on. The SVG (scripts/lib/signature.mjs) holds the
// name as filled calligraphy outlines, each group under a mask made of one thick
// stroked path. The masks are revealed with stroke-dashoffset in writing order:
// the capital D, the rest of the first word, the capital V, the second word, then
// the underline swash as a quick last stroke. About 2.3 s, with a fast-pen ease.
//
// Without script, with reduced motion, after the visitor paused motion, on a
// hash or scrolled arrival, or when anything throws, the finished signature is
// simply there. Nothing here listens for scroll, key or pointer input, so it can
// never block the page; only the skip control (which stays visible while it
// draws) finishes it early. Dash lengths are in SVG units, so nothing is measured
// from layout while drawing (and a resize needs no re-measure).

import { motionMode, onMotionChange, clamp } from './motion.js';
import { hideSkip } from './intro.js';

const WRITE_MS = 2300; // pen on paper, all groups
const GAP_MS = 45; // pen lift between groups
// Share of the time each group gets: D, eveshwar, V, ankeswaram, swash.
const WEIGHTS = [0.13, 0.24, 0.12, 0.29, 0.22];

// Fast pen: quick start, a long run, a little ease at the end of each group.
const ease = (p) => 0.55 * p + 0.45 * (1 - (1 - p) * (1 - p));

export function initSignature(opts = {}) {
  const root = document.querySelector('.sig');
  if (!root) return;
  try {
    setup(root, opts);
  } catch (err) {
    // Whatever went wrong, show the finished signature and never leave Skip hanging.
    console.warn('[portfolio] signature animation unavailable; showing it finished.', err);
    root.classList.remove('is-live');
    root.classList.add('is-done');
    const skip = document.querySelector('.hero-skip');
    if (skip) hideSkip(skip);
  }
}

function setup(root, { introRan = false }) {
  const svg = root.querySelector('.sig-svg');
  const skip = document.querySelector('.hero-skip');
  if (!svg) return;

  const wipes = [...svg.querySelectorAll('.sig-wipe')];
  const navigation = performance.getEntriesByType('navigation')[0];
  const settled = () => root.classList.add('is-done');

  if (motionMode().reduced || location.hash || scrollY > 40 || navigation?.type === 'back_forward') {
    settled();
    return;
  }

  let raf = 0;
  let live = false;
  let offMotion = () => {};
  const fail = (err) => {
    console.warn('[portfolio] signature animation stopped; showing it finished.', err);
    try { complete(); } catch { /* ignore */ }
    root.classList.add('is-done');
    if (skip) skip.hidden = true;
  };

  function complete() {
    cancelAnimationFrame(raf);
    offMotion();
    for (const el of wipes) {
      el.style.removeProperty('stroke-dasharray');
      el.style.removeProperty('stroke-dashoffset');
    }
    root.classList.remove('is-live');
    settled();
    skip?.removeEventListener('click', complete);
    hideSkip(skip);
    live = false;
  }

  function start() {
    if (live) return;
    const mode = motionMode();
    if (mode.reduced || mode.paused) { settled(); hideSkip(skip); return; }
    live = true;
    // Measured once, in SVG units; no layout reads while drawing.
    const lens = wipes.map((w) => w.getTotalLength() + 1);
    const total = WRITE_MS + GAP_MS * (wipes.length - 1);
    const sum = WEIGHTS.reduce((a, b) => a + b, 0);
    const spans = [];
    let t = 0;
    wipes.forEach((_, i) => {
      const dur = (WRITE_MS * (WEIGHTS[i] ?? 0.2)) / sum;
      spans.push([t, t + dur]);
      t += dur + GAP_MS;
    });
    wipes.forEach((w, i) => {
      w.style.strokeDasharray = `${lens[i]} ${lens[i]}`;
      w.style.strokeDashoffset = `${lens[i]}`;
    });
    root.classList.add('is-live');
    if (skip) {
      skip.hidden = false;
      skip.addEventListener('click', complete);
    }
    offMotion = onMotionChange(({ reduced, paused }) => { if (reduced || paused) complete(); });

    const t0 = performance.now();
    const frame = (now) => {
      try { step(now); } catch (err) { fail(err); }
    };
    const step = (now) => {
      const elapsed = now - t0;
      wipes.forEach((w, i) => {
        const [a, b] = spans[i];
        const p = clamp((elapsed - a) / (b - a));
        w.style.strokeDashoffset = `${(lens[i] * (1 - ease(p))).toFixed(1)}`;
      });
      if (elapsed >= total) { complete(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function startSafe() {
    try { start(); } catch (err) { fail(err); }
  }

  if (introRan) {
    document.addEventListener('portfolio:intro-end', (e) => {
      if (e.detail?.skipped) { settled(); hideSkip(skip); } else startSafe();
    }, { once: true });
  } else {
    startSafe();
  }
}
