import { motionMode, onMotionChange } from './motion.js';

// Hide the skip control without dropping keyboard focus: if it had focus, the
// heading takes it (no scroll), so the next Tab continues from the hero.
export function hideSkip(skip) {
  if (!skip || skip.hidden) return;
  const hadFocus = document.activeElement === skip;
  skip.hidden = true;
  if (!hadFocus) return;
  const target = document.getElementById('hero-name') ?? document.getElementById('main');
  if (!target) return;
  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
  }
  target.focus({ preventScroll: true });
}

// Returns true when the loader intro started, false when it was skipped outright.
export function runIntro({ cfg }) {
  const { duration, expiry } = cfg.motion.intro;
  const navigation = performance.getEntriesByType('navigation')[0];
  if (navigation?.type !== 'navigate' || location.hash || scrollY > 2 ||
      motionMode().reduced || performance.now() + duration > expiry) return false;

  const loader = document.querySelector('.hero-loader');
  const skip = document.querySelector('.hero-skip');
  const events = ['pointerdown', 'wheel', 'touchstart', 'keydown', 'scroll', 'hashchange', 'popstate', 'pagehide'];
  const stop = (event) => {
    // Let Tab reach the skip control and let its native activation run.
    if (event.key === 'Tab') return;
    if (event.target === skip &&
        (event.type === 'pointerdown' || event.key === 'Enter' || event.key === ' ')) return;
    finish();
  };
  // The signature (js/signature.js) keeps the skip control until it is drawn,
  // so only the loader ends here unless the visitor pressed skip itself.
  function finish(event) {
    const skipped = event?.type === 'click';
    clearTimeout(timer);
    for (const type of events) removeEventListener(type, stop, true);
    document.removeEventListener('portfolio:navigate', finish);
    skip.removeEventListener('click', finish);
    loader.hidden = true;
    if (skipped || !document.querySelector('.sig')) hideSkip(skip);
    loader.parentElement.style.removeProperty('--intro-duration');
    offMotion();
    document.dispatchEvent(new CustomEvent('portfolio:intro-end', { detail: { skipped } }));
    // If the signature never took over (script failure), don't leave Skip hanging.
    if (!skipped) {
      setTimeout(() => {
        const sig = document.querySelector('.sig');
        if (sig && !sig.classList.contains('is-live') && !sig.classList.contains('is-done')) {
          sig.classList.add('is-done');
          hideSkip(skip);
        }
      }, 1000);
    }
  }

  const offMotion = onMotionChange(({ reduced, paused }) => { if (reduced || paused) finish(); });
  const timer = setTimeout(finish, Math.min(duration, expiry - performance.now()));
  loader.parentElement.style.setProperty('--intro-duration', `${duration}ms`);
  loader.hidden = false;
  skip.hidden = false;
  for (const type of events) addEventListener(type, stop, { capture: true, passive: true });
  document.addEventListener('portfolio:navigate', finish);
  skip.addEventListener('click', finish);
  return true;
}
