import { onFrame, onResize } from './clock.js';

export function initRing({ reduced = false } = {}) {
  const moreEl = document.getElementById('more-on-github');
  if (!moreEl) return { destroy: () => {} };

  if (reduced) {
    moreEl.classList.remove('has-ring');
    return { destroy: () => {} };
  }

  const stage = moreEl.querySelector('.ring-stage');
  const cards = [...moreEl.querySelectorAll('.ring-card')];
  const indexItems = [...moreEl.querySelectorAll('.ring-index li')];
  const n = cards.length;
  if (n === 0) return { destroy: () => {} };

  moreEl.style.setProperty('--n', String(n));

  let sectionTop = 0;
  let sectionHeight = 0;
  let isNarrow = false;
  let dragOffset = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartOffset = 0;
  let lastCurrent = -1;
  let lastRotStr = '';
  let lastUnfoldStr = '';
  let wasPinned = false;
  let lastY = 0;
  let lastVh = 0;

  function applyState(scrollY, vh) {
    if (isNarrow) return;

    const total = sectionHeight - vh;
    const p = total > 0 ? Math.min(Math.max((scrollY - sectionTop) / total, 0), 1) : 0;

    const pRot = Math.min(1, Math.max(0, p / 0.6));
    const baseRot = -pRot * 360;
    const rot = baseRot + dragOffset;

    let unfold = 0;
    if (p > 0.6) {
      const u = Math.min(1, Math.max(0, (p - 0.6) / 0.4));
      unfold = u * u * (3 - 2 * u);
    }

    const rotStr = `${rot.toFixed(2)}deg`;
    const unfoldStr = unfold.toFixed(4);

    if (rotStr !== lastRotStr) {
      lastRotStr = rotStr;
      moreEl.style.setProperty('--ring-rot', rotStr);
    }

    if (unfoldStr !== lastUnfoldStr) {
      lastUnfoldStr = unfoldStr;
      moreEl.style.setProperty('--ring-unfold', unfoldStr);
      moreEl.dataset.unfolded = unfold > 0.5 ? 'true' : 'false';
    }

    const step = 360 / n;
    const normRot = (((-rot) % 360) + 360) % 360;
    const current = Math.round(normRot / step) % n;

    if (current !== lastCurrent || unfold > 0) {
      lastCurrent = current;
      cards.forEach((card, i) => {
        const isCur = i === current;
        card.classList.toggle('is-current', isCur);
        card.setAttribute('aria-current', isCur ? 'true' : 'false');

        let diff = i - current;
        if (diff > n / 2) diff -= n;
        if (diff < -n / 2) diff += n;
        card.style.setProperty('--stack-y', `${diff * 220}px`);
      });

      indexItems.forEach((li, i) => {
        const isCur = i === current;
        li.setAttribute('aria-current', isCur ? 'true' : 'false');
        li.classList.toggle('is-current', isCur);
      });
    }

    const isPinned = scrollY >= sectionTop && scrollY <= sectionTop + total;
    if (isPinned !== wasPinned) {
      wasPinned = isPinned;
      moreEl.classList.toggle('is-pinned', isPinned);
    }
  }

  const unsubResize = onResize(() => {
    isNarrow = window.innerWidth <= 768;
    if (isNarrow) {
      moreEl.classList.remove('has-ring');
      moreEl.classList.remove('is-pinned');
      return;
    }
    moreEl.classList.add('has-ring');
    const scrollY = window.__lenis?.scroll ?? window.scrollY;
    const rect = moreEl.getBoundingClientRect();
    sectionTop = rect.top + scrollY;
    sectionHeight = moreEl.offsetHeight;
    lastY = scrollY;
    lastVh = window.innerHeight;
    applyState(lastY, lastVh);
  });

  const unsubFrame = onFrame((scrollY, vh) => {
    lastY = scrollY;
    lastVh = vh;
    applyState(scrollY, vh);
  });

  function onPointerDown(e) {
    if (isNarrow || (e.button !== 0 && e.pointerType === 'mouse')) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartOffset = dragOffset;
    stage?.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    if (!isDragging || isNarrow) return;
    const dx = e.clientX - dragStartX;
    dragOffset = dragStartOffset + dx * 0.45;
    applyState(lastY, lastVh);
  }

  function onPointerUp(e) {
    if (!isDragging) return;
    isDragging = false;
    try {
      stage?.releasePointerCapture?.(e.pointerId);
    } catch (_) {}
  }

  function onIndexClick(e) {
    if (isNarrow) return;
    const a = e.target.closest('a');
    if (!a) return;
    const li = a.closest('li');
    if (!li || li.dataset.index === undefined) return;
    e.preventDefault();
    const targetIdx = parseInt(li.dataset.index, 10);
    if (isNaN(targetIdx)) return;

    const step = 360 / n;
    const total = sectionHeight - lastVh;
    const p = total > 0 ? Math.min(Math.max((lastY - sectionTop) / total, 0), 1) : 0;
    const pRot = Math.min(1, Math.max(0, p / 0.6));
    const baseRot = -pRot * 360;

    const targetRot = -targetIdx * step;
    dragOffset = targetRot - baseRot;
    applyState(lastY, lastVh);
  }

  const indexList = moreEl.querySelector('.ring-index');
  indexList?.addEventListener('click', onIndexClick);

  stage?.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  return {
    destroy() {
      unsubResize();
      unsubFrame();
      indexList?.removeEventListener('click', onIndexClick);
      stage?.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      moreEl.classList.remove('has-ring');
      moreEl.classList.remove('is-pinned');
      moreEl.removeAttribute('data-unfolded');
      moreEl.style.removeProperty('--ring-rot');
      moreEl.style.removeProperty('--ring-unfold');
      moreEl.style.removeProperty('--n');
      for (const card of cards) {
        card.classList.remove('is-current');
        card.removeAttribute('aria-current');
        card.style.removeProperty('--stack-y');
      }
      for (const li of indexItems) {
        li.classList.remove('is-current');
        li.removeAttribute('aria-current');
      }
    },
  };
}
