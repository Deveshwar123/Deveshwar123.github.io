import { onFrame, onResize } from './clock.js';

export function initExperience({ reduced = false } = {}) {
  if (reduced) return { destroy: () => {} };

  const section = document.getElementById('experience');
  if (!section) return { destroy: () => {} };

  const panels = Array.from(section.querySelectorAll('.xp-panel'));
  const n = panels.length;
  if (n <= 1) return { destroy: () => {} };

  section.style.setProperty('--xp-n', String(n));

  let sectionTop = 0;
  let sectionHeight = 0;
  let isNarrow = false;
  let lastPStr = '';
  let lastIndex = 0;
  let glitchTimer = null;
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
    const pStr = p.toFixed(4);

    if (pStr !== lastPStr) {
      lastPStr = pStr;
      section.style.setProperty('--xp-p', pStr);

      const currentIndex = Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))));
      if (currentIndex !== lastIndex) {
        if (lastIndex >= 0 && panels[lastIndex]) {
          panels[lastIndex].classList.remove('is-current');
        }
        const curPanel = panels[currentIndex];
        if (curPanel) {
          curPanel.classList.add('is-current');
          const title = curPanel.querySelector('.xp-role-title');
          if (title) {
            title.classList.remove('is-glitch');
            void title.offsetWidth;
            title.classList.add('is-glitch');
            clearTimeout(glitchTimer);
            glitchTimer = setTimeout(() => {
              title.classList.remove('is-glitch');
            }, 280);
          }
        }
        lastIndex = currentIndex;
      }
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
      clearTimeout(glitchTimer);
      section.classList.remove('is-pinned');
      section.style.removeProperty('--xp-p');
      section.style.removeProperty('--xp-n');
      for (const panel of panels) {
        panel.classList.remove('is-current');
        const title = panel.querySelector('.xp-role-title');
        if (title) title.classList.remove('is-glitch');
      }
    },
  };
}
