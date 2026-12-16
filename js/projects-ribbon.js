import { onFrame, onResize } from './clock.js';

export function initProjects({ reduced = false } = {}) {
  if (reduced) return { destroy: () => {} };

  const section = document.getElementById('projects');
  if (!section) return { destroy: () => {} };

  const panels = Array.from(section.querySelectorAll('.pr-panel'));
  const N = panels.length;
  if (!N) return { destroy: () => {} };

  section.dataset.js = 'true';
  section.style.setProperty('--pr-count', String(N));

  const stage = section.querySelector('.pr-stage');
  const track = section.querySelector('.pr-scroll') || section;
  const details = Array.from(section.querySelectorAll('.pr-detail'));
  const openButtons = Array.from(section.querySelectorAll('.pr-open'));

  let activeDetail = null;
  let lastActiveButton = null;

  function openProject(detailId, triggerBtn) {
    const detailEl = document.getElementById(detailId);
    if (!detailEl) return;

    if (activeDetail && activeDetail !== detailEl) {
      activeDetail.removeAttribute('data-open');
    }

    activeDetail = detailEl;
    lastActiveButton = triggerBtn;

    detailEl.setAttribute('data-open', '');
    if (triggerBtn) triggerBtn.setAttribute('aria-expanded', 'true');

    document.documentElement.classList.add('sheet-open');
    window.__lenis?.stop();

    const closeBtn = detailEl.querySelector('.pr-close');
    closeBtn?.focus();
  }

  function closeProject() {
    if (!activeDetail) return;

    activeDetail.removeAttribute('data-open');
    if (lastActiveButton) {
      lastActiveButton.setAttribute('aria-expanded', 'false');
      lastActiveButton.focus();
    }

    activeDetail = null;
    lastActiveButton = null;

    document.documentElement.classList.remove('sheet-open');
    window.__lenis?.start();
  }

  const buttonHandlers = [];
  openButtons.forEach((btn) => {
    const detailId = btn.getAttribute('aria-controls');
    const handler = (e) => {
      if (dragState.dragged) return;
      e.preventDefault();
      openProject(detailId, btn);
    };
    btn.addEventListener('click', handler);
    buttonHandlers.push([btn, handler]);
  });

  const detailHandlers = [];
  details.forEach((det) => {
    const closeBtn = det.querySelector('.pr-close');
    const closeHandler = (e) => {
      e.stopPropagation();
      closeProject();
    };
    closeBtn?.addEventListener('click', closeHandler);

    const backdropHandler = (e) => {
      if (e.target === det) {
        closeProject();
      }
    };
    det.addEventListener('click', backdropHandler);

    detailHandlers.push({ det, closeBtn, closeHandler, backdropHandler });
  });

  const onKeydown = (e) => {
    if (e.key === 'Escape' && activeDetail) {
      e.preventDefault();
      closeProject();
    }
  };
  window.addEventListener('keydown', onKeydown);

  let sectionTop = 0;
  let sectionHeight = 0;
  let isNarrow = false;
  let lastPStr = '';
  let wasPinned = false;

  const unsubResize = onResize(() => {
    isNarrow = window.innerWidth <= 768;
    if (isNarrow) {
      section.classList.remove('is-pinned');
      return;
    }
    // progress runs over the strip's own scroll track, not the whole section (which also
    // holds "More on GitHub"), so the strip is pinned for exactly its run
    const scrollY = window.__lenis?.scroll ?? window.scrollY;
    const rect = track.getBoundingClientRect();
    sectionTop = rect.top + scrollY;
    sectionHeight = track.offsetHeight;
  });

  const unsubFrame = onFrame((scrollY, vh) => {
    if (isNarrow) return;

    const maxScroll = sectionHeight - vh;
    const p = maxScroll > 0 ? Math.min(Math.max((scrollY - sectionTop) / maxScroll, 0), 1) : 0;
    const pStr = p.toFixed(4);

    if (pStr !== lastPStr) {
      lastPStr = pStr;
      const current = p * (N - 1);

      for (let i = 0; i < N; i++) {
        const panel = panels[i];
        const off = i - current;
        const y = Math.sin(off * 0.9) * -40;
        const active = Math.max(0, 1 - Math.abs(off) * 2);

        panel.style.setProperty('--pr-off', off.toFixed(3));
        panel.style.setProperty('--pr-y', `${y.toFixed(1)}px`);
        panel.style.setProperty('--pr-active', active > 0.5 ? '1' : '0');
      }
    }

    const isPinned = scrollY >= sectionTop && scrollY <= sectionTop + maxScroll;
    if (isPinned !== wasPinned) {
      wasPinned = isPinned;
      section.classList.toggle('is-pinned', isPinned);
    }
  });

  const dragState = {
    down: false,
    startX: 0,
    startY: 0,
    dragged: false,
    startScrollY: 0,
  };

  const onPointerDown = (e) => {
    if (isNarrow || e.button !== 0) return;
    dragState.down = true;
    dragState.startX = e.clientX;
    dragState.startY = e.clientY;
    dragState.dragged = false;
    dragState.startScrollY = window.scrollY;
  };

  const onPointerMove = (e) => {
    if (!dragState.down || isNarrow) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;

    if (!dragState.dragged && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
      dragState.dragged = true;
      try {
        stage?.setPointerCapture?.(e.pointerId);
      } catch (_) {}
    }

    if (dragState.dragged) {
      const scrollHeight = sectionHeight - window.innerHeight;
      const panelUnitPx = window.innerWidth * 0.48;
      const scrollDelta = -(dx / (panelUnitPx * (N - 1))) * scrollHeight;
      const targetScroll = Math.min(
        Math.max(dragState.startScrollY + scrollDelta, 0),
        document.documentElement.scrollHeight - window.innerHeight
      );

      if (window.__lenis?.scrollTo) {
        window.__lenis.scrollTo(targetScroll, { immediate: true });
      } else {
        window.scrollTo({ top: targetScroll });
      }
    }
  };

  const onPointerUp = (e) => {
    if (!dragState.down) return;
    if (dragState.dragged) {
      try {
        stage?.releasePointerCapture?.(e.pointerId);
      } catch (_) {}
      setTimeout(() => {
        dragState.dragged = false;
      }, 50);
    }
    dragState.down = false;
  };

  stage?.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  return {
    destroy() {
      unsubResize();
      unsubFrame();

      buttonHandlers.forEach(([btn, handler]) => btn.removeEventListener('click', handler));
      detailHandlers.forEach(({ det, closeBtn, closeHandler, backdropHandler }) => {
        closeBtn?.removeEventListener('click', closeHandler);
        det.removeEventListener('click', backdropHandler);
      });
      window.removeEventListener('keydown', onKeydown);

      stage?.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);

      section.classList.remove('is-pinned');
      delete section.dataset.js;
      section.style.removeProperty('--pr-count');
      for (const panel of panels) {
        panel.style.removeProperty('--pr-off');
        panel.style.removeProperty('--pr-y');
        panel.style.removeProperty('--pr-active');
      }

      document.documentElement.classList.remove('sheet-open');
    },
  };
}
