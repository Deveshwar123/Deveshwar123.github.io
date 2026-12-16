// After the signature writes itself (CSS, ~3 s after the loader), the name flips through a
// series of fonts and settles on a clean one (Outfit). Plays once. Reduced motion and no-JS
// show the clean name straight away (see css/echo.css).
const FONTS = [
  ['playfair', '700 40px "Name Playfair"'], ['fraktur', '40px "Name Fraktur"'],
  ['pixel', '600 40px "Name Pixel"'], ['mono', null], ['unbounded', '800 40px "Name Unbounded"'],
  ['bebas', '40px "Name Bebas"'], ['monoton', '40px "Name Monoton"'], ['pacifico', '40px "Name Pacifico"'],
  ['dmserif', 'italic 40px "Name DM Serif"'], ['grotesk', '300 40px "Name Grotesk"'],
];
const SIGNED_MS = 3000 + 450; // last stroke ends at 3.0 s, then a short hold
const STEP_MS = 210;

export function initHeroName({ reduced = false } = {}) {
  const box = document.querySelector('.hero-sign');
  const name = box?.querySelector('.hero-name-cycle');
  if (!box || !name) return { destroy() {} };
  const timers = [];
  const root = document.documentElement;
  let ro = null;

  // fit each font inside the signature's box: measured once per font (layout read at setup only)
  const fit = new Map();
  const measure = (key) => {
    if (key) name.dataset.font = key; else delete name.dataset.font;
    name.style.setProperty('--name-fit', '1');
    const w = Math.max(...[...name.children].map((s) => s.getBoundingClientRect().width));
    const h = [...name.children].reduce((a, s) => a + s.getBoundingClientRect().height, 0);
    const bw = box.clientWidth * 0.96, bh = box.clientHeight * 0.92;
    return Math.min(1, bw / Math.max(1, w), bh / Math.max(1, h));
  };
  const show = (key) => {
    if (key) name.dataset.font = key; else delete name.dataset.font;
    name.style.setProperty('--name-fit', String(fit.get(key || 'clean') ?? 1));
  };
  const settle = () => {
    fit.set('clean', measure(null));
    show(null);
    box.dataset.state = 'done';
  };

  if (reduced) { settle(); return { destroy() {} }; }

  const start = async () => {
    // fonts load while the signature is being written; a font that fails is skipped
    const loads = FONTS.map(([key, spec]) => (spec ? document.fonts.load(spec).then((f) => (f.length ? key : null)).catch(() => null) : Promise.resolve(key)));
    const timeout = new Promise((r) => timers.push(setTimeout(() => r('timeout'), 4500)));
    const signed = new Promise((r) => timers.push(setTimeout(r, SIGNED_MS)));
    const ready = await Promise.race([Promise.all(loads), timeout]);
    const keys = Array.isArray(ready) ? ready.filter(Boolean) : FONTS.filter(([k, s]) => !s).map(([k]) => k);
    await signed;
    for (const k of keys) fit.set(k, measure(k));
    fit.set('clean', measure(null));
    // the signature fades out first, then the fonts start (no overlap)
    box.dataset.state = 'signed';
    const FADE_MS = 240;
    timers.push(setTimeout(() => { show(keys[0]); box.dataset.state = 'cycling'; }, FADE_MS));
    keys.forEach((k, i) => i && timers.push(setTimeout(() => show(k), FADE_MS + i * STEP_MS)));
    timers.push(setTimeout(() => { show(null); box.dataset.state = 'done'; }, FADE_MS + keys.length * STEP_MS));
  };

  if (root.classList.contains('is-loaded')) start();
  else {
    const mo = new MutationObserver(() => { if (root.classList.contains('is-loaded')) { mo.disconnect(); start(); } });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    timers.push({ mo });
  }

  // keep the settled name fitted when the window changes size
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(() => { if (box.dataset.state === 'done') { fit.set('clean', measure(null)); show(null); } });
    ro.observe(box);
  }

  return {
    destroy() {
      for (const t of timers) { if (t?.mo) t.mo.disconnect(); else clearTimeout(t); }
      ro?.disconnect();
      settle();
    },
  };
}
