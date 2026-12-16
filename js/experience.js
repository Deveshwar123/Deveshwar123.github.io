import { onFrame, onResize } from './clock.js';

export function initExperience({ reduced = false } = {}) {
  if (reduced) return { destroy: () => {} };

  const section = document.getElementById('experience');
  if (!section) return { destroy: () => {} };

  const panels = Array.from(section.querySelectorAll('.xp-panel'));
  const countNow = section.querySelector('.xp-count-now');
  const jumps = Array.from(section.querySelectorAll('.xp-index a'));
  const index = section.querySelector('.xp-index');
  const n = panels.length;
  if (n <= 1) return { destroy: () => {} };

  section.style.setProperty('--xp-n', String(n));

  let sectionTop = 0;
  let sectionHeight = 0;
  let isNarrow = false;
  let lastPStr = '';
  let lastIndex = 0;
  let lastGlide = '';
  let wasPinned = false;

  if (panels[0]) {
    panels[0].classList.add('is-current');
  }

  const unsubResize = onResize(() => {
    isNarrow = window.innerWidth <= 768;
    if (isNarrow) {
      section.classList.remove('is-pinned');
      return;
    }
    const scrollY = window.__lenis?.scroll ?? window.scrollY;
    const rect = section.getBoundingClientRect();
    sectionTop = rect.top + scrollY;
    sectionHeight = section.offsetHeight;
  });

  const unsubFrame = onFrame((scrollY, vh) => {
    if (isNarrow) return;

    const maxScroll = sectionHeight - vh;
    const p = maxScroll > 0 ? Math.min(Math.max((scrollY - sectionTop) / maxScroll, 0), 1) : 0;
    // Hold-then-glide: each panel rests for the first and last 22% of its share of the scroll and
    // eases across in the middle, so the track always comes to rest on one whole panel.
    const t = p * (n - 1);
    const i = Math.min(n - 1, Math.floor(t));
    const f = t - i;
    const HOLD = 0.22;
    const u = Math.min(1, Math.max(0, (f - HOLD) / (1 - 2 * HOLD)));
    const eased = u * u * (3 - 2 * u);
    const pos = n > 1 ? Math.min(n - 1, i + eased) / (n - 1) : 0;
    const pStr = pos.toFixed(4);
    // 0 while a panel rests, 1 at the middle of a glide: the backdrop word only shows in motion
    const glide = Math.sin(Math.PI * u).toFixed(3);
    if (glide !== lastGlide) { lastGlide = glide; section.style.setProperty('--xp-glide', glide); }

    if (pStr !== lastPStr) {
      lastPStr = pStr;
      section.style.setProperty('--xp-p', pStr);

      const currentIndex = Math.min(n - 1, Math.max(0, Math.round(pos * (n - 1))));
      if (currentIndex !== lastIndex) {
        if (lastIndex >= 0 && panels[lastIndex]) {
          panels[lastIndex].classList.remove('is-current');
        }
        const curPanel = panels[currentIndex];
        if (countNow) countNow.textContent = String(currentIndex + 1).padStart(2, '0');
        if (curPanel) curPanel.classList.add('is-current');
        jumps[lastIndex]?.removeAttribute('aria-current');
        jumps[currentIndex]?.setAttribute('aria-current', 'true');
        lastIndex = currentIndex;
      }
    }

    const isPinned = scrollY >= sectionTop && scrollY <= sectionTop + maxScroll;
    if (isPinned !== wasPinned) {
      wasPinned = isPinned;
      section.classList.toggle('is-pinned', isPinned);
    }
  });

  // the row jumps to the scroll position where that panel rests (t = k); the link's own #hash
  // would only reach the section top, so the click stops here instead of reaching nav.js
  const onJump = (e) => {
    const a = e.target.closest('a[data-xp-jump]');
    if (!a || isNarrow) return;
    e.preventDefault();
    e.stopPropagation();
    const k = Number(a.dataset.xpJump);
    const y = sectionTop + (n > 1 ? k / (n - 1) : 0) * (sectionHeight - window.innerHeight);
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.1 });
    else window.scrollTo({ top: y, behavior: 'smooth' });
  };
  index?.addEventListener('click', onJump);

  return {
    destroy() {
      index?.removeEventListener('click', onJump);
      unsubResize();
      unsubFrame();
      section.style.removeProperty('--xp-glide');
      section.classList.remove('is-pinned');
      section.style.removeProperty('--xp-p');
      section.style.removeProperty('--xp-n');
      for (const panel of panels) {
        panel.classList.remove('is-current');
      }
    },
  };
}
