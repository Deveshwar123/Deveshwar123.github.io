import { onFrame, onResize } from './clock.js';

export function initHeroSign({ reduced = false } = {}) {
  const hero = document.getElementById('top') || document.querySelector('.hero');
  const paths = hero ? Array.from(hero.querySelectorAll('.sig-wipe')) : [];

  if (!paths.length) {
    return { destroy() {} };
  }

  paths.sort((a, b) => Number(a.dataset.i ?? 0) - Number(b.dataset.i ?? 0));

  if (reduced) {
    for (const el of paths) {
      el.style.setProperty('--sig-o', '0');
    }
    return { destroy() {} };
  }

  const n = paths.length;
  const p0 = 0.06; // the first stroke of the D shows on load
  let heroHeight = window.innerHeight;
  let heroTop = 0;

  function update(scrollY) {
    // the hero's stage is pinned for (heroHeight - viewport); the name writes across that pin
    const span = Math.max(1, heroHeight - window.innerHeight);
    const s = Math.min(1, Math.max(0, (scrollY - heroTop) / (span * 0.85)));
    const p = p0 + (1 - p0) * s;
    for (let idx = 0; idx < n; idx++) {
      const el = paths[idx];
      const i = Number(el.dataset.i ?? idx);
      const groupProgress = Math.min(1, Math.max(0, (p - i / n) * n));
      el.style.setProperty('--sig-o', (1 - groupProgress).toFixed(4));
    }
  }

  const unResize = onResize(() => {
    if (hero) { heroHeight = hero.offsetHeight || window.innerHeight; heroTop = hero.offsetTop; }
  });

  const unFrame = onFrame((scrollY) => {
    update(scrollY);
  });

  update(window.scrollY || 0);

  return {
    destroy() {
      unFrame();
      unResize();
    },
  };
}
