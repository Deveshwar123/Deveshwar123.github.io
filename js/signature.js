// The hero signature, written live. The SVG (scripts/lib/signature.mjs) holds
// the name as single-stroke paths in writing order; each one is revealed with
// stroke-dashoffset while a pen-and-hand overlay follows the drawing point
// (getPointAtLength) with a little wobble and a lift between strokes. Slower on
// capitals and flourishes, quicker on the lowercase runs; about four seconds.
//
// Without script, with reduced motion, after the visitor paused motion, on a
// hash or scrolled arrival, or when anything throws, the finished signature is
// simply there and no hand appears. Nothing here listens for scroll, key or
// pointer input, so it can never block the page; only the skip control (which
// stays visible while it draws) finishes it early.

import { motionMode, onMotionChange, clamp, smoothstep } from './motion.js';
import { hideSkip } from './intro.js';

const WRITE_MS = 3500; // pen on paper, all strokes
const APPROACH_MS = 380; // the hand arrives
const EXIT_MS = 520; // the hand leaves
const LIFT_MIN = 120;
const LIFT_MAX = 340;

// A touch of ease at both ends of every stroke, mostly linear in between.
const stroke = (p) => 0.62 * p + 0.38 * smoothstep(p);

export function initSignature({ introRan = false } = {}) {
  const root = document.querySelector('.sig');
  if (!root) return;
  const svg = root.querySelector('.sig-svg');
  const hand = root.querySelector('.sig-hand');
  const skip = document.querySelector('.hero-skip');
  if (!svg || !hand) return;

  const lines = [...svg.querySelectorAll('.sig-line')];
  const nibs = [...svg.querySelectorAll('.sig-nib')];
  const vb = svg.viewBox.baseVal;
  const navigation = performance.getEntriesByType('navigation')[0];
  const settled = () => root.classList.add('is-done');

  if (motionMode().reduced || location.hash || scrollY > 2 || navigation?.type === 'back_forward') {
    settled();
    return;
  }

  let raf = 0;
  let live = false;
  let offMotion = () => {};

  function complete() {
    cancelAnimationFrame(raf);
    offMotion();
    for (const el of [...lines, ...nibs]) {
      el.style.removeProperty('stroke-dasharray');
      el.style.removeProperty('stroke-dashoffset');
    }
    hand.style.removeProperty('transform');
    hand.style.removeProperty('opacity');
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
    const lens = lines.map((l) => l.getTotalLength());
    const speeds = lines.map((l) => Number(l.dataset.speed) || 1);
    const lifts = lines.map((l) => l.dataset.lift === '1');
    const ends = lines.map((l, i) => l.getPointAtLength(lens[i]));
    const begins = lines.map((l) => l.getPointAtLength(0));

    // Timeline: [approach] then per stroke an optional pen-up travel and the stroke.
    const rawWrite = lens.reduce((sum, len, i) => sum + len / speeds[i], 0);
    const segments = [];
    let t = APPROACH_MS;
    let liftTotal = 0;
    lines.forEach((_, i) => {
      let travel = 0;
      if (i > 0 && lifts[i]) {
        const d = Math.hypot(begins[i].x - ends[i - 1].x, begins[i].y - ends[i - 1].y);
        travel = clamp(LIFT_MIN + d * 0.5, LIFT_MIN, LIFT_MAX);
      }
      liftTotal += travel;
      segments.push({ travel });
    });
    const k = Math.max(0.2, (WRITE_MS - liftTotal) / rawWrite);
    segments.forEach((seg, i) => {
      seg.t0 = t;
      t += seg.travel;
      seg.start = t;
      seg.dur = (lens[i] / speeds[i]) * k;
      t += seg.dur;
      seg.end = t;
    });
    const writeEnd = t;
    const total = writeEnd + EXIT_MS;

    lines.forEach((l, i) => {
      for (const el of [l, nibs[i]]) {
        const L = lens[i] + 1;
        el.style.strokeDasharray = `${L} ${L}`;
        el.style.strokeDashoffset = `${L}`;
      }
    });
    root.classList.add('is-live');
    if (skip) {
      skip.hidden = false;
      skip.addEventListener('click', complete);
    }
    offMotion = onMotionChange(({ reduced, paused }) => { if (reduced || paused) complete(); });

    const setOffset = (i, p) => {
      const L = lens[i] + 1;
      const off = `${L * (1 - p)}`;
      lines[i].style.strokeDashoffset = off;
      nibs[i].style.strokeDashoffset = off;
    };
    let drawn = -1; // strokes before this index are finished
    const hand0 = { x: 0, y: 0 };

    const t0 = performance.now();
    const frame = (now) => {
      const elapsed = now - t0;
      const rect = svg.getBoundingClientRect();
      const s = rect.width / vb.width || 1;
      const toPx = (pt) => ({ x: (pt.x - vb.x) * s, y: (pt.y - vb.y) * s });
      const handScale = clamp(rect.width / 560, 0.5, 0.92);
      let tip;
      let lift = 0;
      let phase = 'write';

      if (elapsed >= writeEnd) {
        phase = 'exit';
        if (drawn < lines.length - 1) {
          for (let i = drawn + 1; i < lines.length; i++) setOffset(i, 1);
          drawn = lines.length - 1;
        }
      } else {
        // find the active segment
        let i = Math.max(0, drawn);
        while (i < segments.length - 1 && elapsed >= segments[i].end) i++;
        for (let j = drawn + 1; j < i; j++) setOffset(j, 1);
        drawn = i - 1;
        const seg = segments[i];
        if (elapsed < seg.start) {
          // hand arriving (first stroke) or travelling pen-up to the next stroke
          phase = 'travel';
          const from = i === 0 ? null : toPx(ends[i - 1]);
          const to = toPx(begins[i]);
          const g = i === 0 ? smoothstep(clamp((elapsed) / APPROACH_MS)) : smoothstep(clamp((elapsed - seg.t0) / (seg.start - seg.t0)));
          const origin = from ?? { x: to.x + rect.width * 0.34, y: to.y - rect.width * 0.16 };
          tip = { x: origin.x + (to.x - origin.x) * g, y: origin.y + (to.y - origin.y) * g };
          lift = Math.sin(Math.PI * g) * (i === 0 ? 0 : 1);
          if (i === 0) lift = 0.6 * (1 - g);
        } else {
          const p = clamp((elapsed - seg.start) / seg.dur);
          const e = stroke(p);
          setOffset(i, e);
          const pt = lines[i].getPointAtLength(e * lens[i]);
          tip = toPx(pt);
        }
      }

      let tx;
      let ty;
      let alpha = 1;
      let rot = 0;
      if (phase === 'exit') {
        const g = clamp((elapsed - writeEnd) / EXIT_MS);
        const e = g * g * (3 - 2 * g);
        const last = toPx(ends[ends.length - 1]);
        tx = last.x + e * rect.width * 0.5;
        ty = last.y - e * rect.width * 0.2 - 6 * Math.sin(Math.PI * Math.min(1, g * 2)) * s;
        alpha = 1 - e;
        rot = -2 * e;
      } else {
        // natural wobble: two slow incommensurate sines, a hair of rotation
        const w = elapsed;
        tx = tip.x + (Math.sin(w * 0.021) * 0.9 + Math.sin(w * 0.047 + 1.3) * 0.5) * handScale * 1.6;
        ty = tip.y + (Math.sin(w * 0.026 + 0.6) * 0.8 + Math.sin(w * 0.053) * 0.5) * handScale * 1.6 - lift * 16 * handScale;
        rot = Math.sin(w * 0.009) * 0.9 - lift * 3;
      }
      hand0.x = tx;
      hand0.y = ty;
      // the tip sits at (30, 330) in the hand's own box
      hand.style.transform = `translate(${(tx - 30).toFixed(2)}px, ${(ty - 330).toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${handScale.toFixed(3)})`;
      hand.style.opacity = String(alpha.toFixed(3));

      if (elapsed >= total) { complete(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  if (introRan) {
    document.addEventListener('portfolio:intro-end', (e) => {
      if (e.detail?.skipped) { settled(); hideSkip(skip); } else start();
    }, { once: true });
  } else {
    start();
  }
}
