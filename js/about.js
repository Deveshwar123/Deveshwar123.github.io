import { onFrame, onResize } from './clock.js';

export function initAbout({ reduced = false } = {}) {
  if (reduced) return { destroy: () => {} };

  const section = document.querySelector('section.about');
  if (!section) return { destroy: () => {} };

  let sectionTop = 0;
  let sectionHeight = 0;
  let lastPStr = '';
  let wasPinned = false;

  const unsubResize = onResize(() => {
    const scrollY = window.__lenis?.scroll ?? window.scrollY;
    const rect = section.getBoundingClientRect();
    sectionTop = rect.top + scrollY;
    sectionHeight = section.offsetHeight;
  });

  const unsubFrame = onFrame((scrollY, vh) => {
    const maxScroll = sectionHeight - vh;
    const p = maxScroll > 0 ? Math.min(Math.max((scrollY - sectionTop) / maxScroll, 0), 1) : 0;
    const pStr = p.toFixed(4);

    if (pStr !== lastPStr) {
      lastPStr = pStr;
      section.style.setProperty('--about-p', pStr);
    }

    const isPinned = scrollY >= sectionTop && scrollY <= sectionTop + maxScroll;
    if (isPinned !== wasPinned) {
      wasPinned = isPinned;
      section.classList.toggle('is-pinned', isPinned);
    }
  });

  return {
    destroy() {
      unsubResize();
      unsubFrame();
      section.classList.remove('is-pinned');
      section.style.removeProperty('--about-p');
    },
  };
}
