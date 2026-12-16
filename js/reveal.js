// Gentle entrances: content below the fold rises ~12px and fades in once, as it arrives.
// Markup stays fully visible without JS; the hidden start state only applies under html.js
// (see css/echo.css), and reduced motion skips it entirely.
const TARGETS = [
  '#beyond .section-head', '#beyond .interest',
  '#skills .skills-title', '#skills .ide-window',
  '#contact .contact-head', '#contact .contact-actions', '#contact .contact-details-mono',
  '.site-footer .footer-primary',
].join(', ');

export function initReveal({ reduced = false } = {}) {
  const els = [...document.querySelectorAll(TARGETS)];
  if (reduced || !('IntersectionObserver' in window) || !els.length) return { destroy() {} };

  // siblings in one group arrive one after another (60ms apart, capped)
  const seen = new Map();
  for (const el of els) {
    const i = seen.get(el.parentElement) ?? 0;
    seen.set(el.parentElement, i + 1);
    el.dataset.reveal = '';
    if (i) el.style.setProperty('--reveal-delay', `${Math.min(i, 5) * 60}ms`);
  }

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
  for (const el of els) io.observe(el);

  return {
    destroy() {
      io.disconnect();
      for (const el of els) { el.classList.add('is-in'); }
    },
  };
}
