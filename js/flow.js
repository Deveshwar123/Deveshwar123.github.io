// Screen-space copper routes share a vanishing point with the current piece of art.
import { addTask, wake } from './scheduler.js';
import { clamp } from './motion.js';

export function initFlow() {
  const main = document.querySelector('main');
  const field = main?.querySelector('.flow-field');
  if (!field) return () => {};
  const routes = [...field.querySelectorAll('.flow-routes path')];
  // Each stop specifies the trace spread, trace brightness and grid brightness.
  const originalPaths = routes.map(path => path.getAttribute('d'));
  const stops = [
    ['.hero-card', 24, .06, .16],
    ['#journey', 8, .10, .12],
    ['#snapshot', 72, .36, .12],
    ['#experience', 30, .42, .09],
    ['.crt-glass', 6, .31, .08],
    ['#skills', 150, .33, .14],
    ['#leadership', 100, .22, .12],
    ['.interests', 185, .09, .05],
    ['.contact-panel', 5, .42, .10],
  ].map(([selector, ...channels]) => ({ el: document.querySelector(selector), channels }))
    .filter(stop => stop.el);
  if (stops.length < 2) return () => {};
  let anchors, previous;
  function measure() {
    anchors = stops.map(({ el, channels }) => {
      const r = el.getBoundingClientRect();
      const height = Math.min(r.height, innerHeight);
      return { y: scrollY + r.top + height / 2 - innerHeight / 2,
        values: [(r.left + r.width / 2) * 1000 / innerWidth, ...channels] };
    });
    previous = null;
    wake();
  }
  measure();
  const remove = addTask('flow', () => {
    if (previous === scrollY || scrollY > anchors[anchors.length - 1].y + innerHeight * 2) return false;
    previous = scrollY;
    let i = 1;
    while (i < anchors.length - 1 && scrollY > anchors[i].y) i++;
    const a = anchors[i - 1], b = anchors[i];
    const t = clamp((scrollY - a.y) / Math.max(1, b.y - a.y));
    const ease = t * t * (3 - 2 * t);
    const [x, spread, strength, grid] = a.values.map((v, j) => v + (b.values[j] - v) * ease);
    field.style.setProperty('--route-strength', strength);
    field.style.setProperty('--grid-strength', grid);
    routes.forEach((path, j) => {
      const side = j < 6 ? -1 : 1;
      const lane = j % 6 - 2.5;
      const y = 400 + lane * spread;
      const elbow = x + side * (200 + lane * 17);
      path.setAttribute('d', `M${x} ${y} L${elbow} ${400 + lane * 100} H${side < 0 ? 0 : 1000}`);
    });
    return false;
  });
  const observer = new ResizeObserver(measure);
  observer.observe(main);
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', measure); // height-only viewport changes don't resize <main>
  return () => {
    observer.disconnect();
    removeEventListener('scroll', wake);
    removeEventListener('resize', measure);
    remove();
    field.removeAttribute('style');
    routes.forEach((path, i) => path.setAttribute('d', originalPaths[i]));
  };
}
