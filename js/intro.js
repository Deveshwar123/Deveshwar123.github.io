import { motionMode, onMotionChange } from './motion.js';

export function runIntro({ cfg }) {
  const { duration, expiry } = cfg.motion.intro;
  const navigation = performance.getEntriesByType('navigation')[0];
  if (navigation?.type !== 'navigate' || location.hash || scrollY > 2 ||
      motionMode().reduced || performance.now() + duration > expiry) return;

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
  function finish() {
    clearTimeout(timer);
    for (const type of events) removeEventListener(type, stop, true);
    document.removeEventListener('portfolio:navigate', finish);
    skip.removeEventListener('click', finish);
    loader.hidden = true;
    skip.hidden = true;
    loader.parentElement.style.removeProperty('--intro-duration');
    offMotion();
  }

  const offMotion = onMotionChange(({ reduced, paused }) => { if (reduced || paused) finish(); });
  const timer = setTimeout(finish, Math.min(duration, expiry - performance.now()));
  loader.parentElement.style.setProperty('--intro-duration', `${duration}ms`);
  loader.hidden = false;
  skip.hidden = false;
  for (const type of events) addEventListener(type, stop, { capture: true, passive: true });
  document.addEventListener('portfolio:navigate', finish);
  skip.addEventListener('click', finish);
}
