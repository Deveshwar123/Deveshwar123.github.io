// First-visit loader. Draws a thin line around the wordmark (CSS, ~1.2 s), then
// slides the whole screen up and removes itself. Skipped for reduced motion,
// repeat visits in the same session and blocked storage. Hard-capped at 2.2 s,
// skippable with any key or pointer press, and it never throws: the promise
// always resolves so the rest of the boot continues.

const KEY = 'dv-loaded';
const DRAW_MS = 1600; // line draw + dots, then slide up
const OUT_MS = 600;   // slide up
const CAP_MS = 2200;  // absolute ceiling

function sessionFlag() {
  try {
    const seen = sessionStorage.getItem(KEY) === '1';
    return {
      ok: true,
      seen,
      mark() { try { sessionStorage.setItem(KEY, '1'); } catch { /* ignore */ } },
    };
  } catch {
    // Storage blocked: treat as "already seen" so the loader never runs.
    return { ok: false, seen: true, mark() {} };
  }
}

export function runLoader({ reduced = false } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const done = () => { if (!settled) { settled = true; resolve(); } };
    const root = document.documentElement;
    let loader = null;

    try {
      loader = document.querySelector('.loader');
      const flag = sessionFlag();
      if (reduced || !flag.ok || flag.seen || !loader) { done(); return; }

      const timers = [];
      const after = (ms, fn) => { timers.push(setTimeout(fn, ms)); };
      const clearTimers = () => { for (const t of timers) clearTimeout(t); timers.length = 0; };
      let cap = 0;
      let finishing = false;

      const skip = () => slideUp();

      const finish = () => {
        clearTimers();
        clearTimeout(cap);
        window.removeEventListener('keydown', skip, true);
        window.removeEventListener('pointerdown', skip, true);
        try { loader.remove(); } catch { /* already gone */ }
        root.classList.remove('is-loading');
        root.classList.add('is-loaded');
        flag.mark();
        done();
      };

      function slideUp() {
        if (finishing) return;
        finishing = true;
        clearTimers();
        loader.classList.add('is-done');
        after(OUT_MS, finish);
      }

      window.addEventListener('keydown', skip, true);
      window.addEventListener('pointerdown', skip, true);

      root.classList.add('is-loading');
      loader.removeAttribute('hidden');
      loader.hidden = false;

      const path = loader.querySelector('.loader-line path') || loader.querySelector('path');
      if (path) {
        let len = 0;
        try { len = path.getTotalLength?.() || 0; } catch { len = 0; }
        if (len > 0) {
          const v = len.toFixed(1);
          path.style.setProperty('--len', v);
          loader.style.setProperty('--len', v);
        }
      }

      void loader.offsetWidth; // commit the unhidden state before animating
      loader.classList.add('is-active');

      after(DRAW_MS, slideUp);
      cap = setTimeout(finish, CAP_MS);
    } catch {
      // Any failure: leave the page usable and carry on.
      try {
        root.classList.remove('is-loading');
        root.classList.add('is-loaded');
        loader?.remove();
      } catch { /* ignore */ }
      done();
    }
  });
}
