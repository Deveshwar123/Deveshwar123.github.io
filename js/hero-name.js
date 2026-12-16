// The moment the loader finishes, the signature starts writing itself (CSS) and the headline
// ("EXPLORE MY PORTFOLIO") starts flipping very fast through dozens of fonts. When the signature
// is done (~3 s) the name joins in, and from then on both flip together, each step longer,
// easing into their clean fonts (from CSS); then every letter of both runs through the alphabet
// and lands on its own letter. Plays once. Reduced motion and no-JS show the clean text at once.
import { NAME_FONTS } from './name-fonts.js';

const SIGNED_MS = 3000 + 350; // last stroke ends at 3.0 s, then a short hold
const FADE_MS = 220;          // the signature fades before the fonts start
const FAST_MS = 34;           // about two frames per font at the start
const SLOW_EXTRA_MS = 360;    // added by the last step
const EASE_POWER = 7;         // stays fast for most of the run, then slows sharply

const LETTER_STEP_MS = 16;    // a new letter every frame
const LETTER_STAGGER_MS = 18; // each letter starts just after the one to its left

const family = (i) => `Name Font ${String(i + 1).padStart(2, '0')}`;
const isLetter = (ch) => /[A-Za-z]/.test(ch);

// One piece of text that flips fonts and decodes: the name, or the headline.
// `parts` are its lines/words; `bounds()` is the box each font is fitted into.
function makeTarget(el, parts, fitVar, bounds) {
  const t = { el, parts, fitVar, cleanFit: 1, cells: null };
  t.apply = (font) => {
    if (font) {
      el.style.fontFamily = `"${font.family}", var(--font-display)`;
      el.style.fontWeight = String(font.weight);
      el.style.fontStyle = font.style;
    } else {
      el.style.removeProperty('font-family');
      el.style.removeProperty('font-weight');
      el.style.removeProperty('font-style');
    }
  };
  // ink size of the text at fit 1 (a Range measures the text itself, even inside block lines)
  t.size = () => {
    const r = document.createRange();
    let w = 0; let h = 0;
    for (const p of parts) {
      r.selectNodeContents(p);
      const b = r.getBoundingClientRect();
      w = Math.max(w, b.width); h += b.height;
    }
    return { w, h };
  };
  t.measure = (font, clean) => {
    t.apply(font);
    el.style.setProperty(fitVar, '1');
    const { w, h } = t.size();
    const b = bounds(clean);
    return Math.min(1, b.w / Math.max(1, w), b.h / Math.max(1, h));
  };
  t.show = (font) => {
    t.apply(font);
    el.style.setProperty(fitVar, String(font ? font[fitVar] : t.cleanFit));
  };
  t.finishLetters = () => { if (t.cells) for (const c of t.cells) c.el.textContent = c.target; };
  // split into one fixed-width span per letter (em widths follow the font size, so nothing
  // jiggles); spaces and other characters stay as plain text
  t.split = () => {
    const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
    t.cells = [];
    for (const p of parts) {
      const text = p.textContent;
      p.textContent = '';
      for (const ch of text) {
        if (!isLetter(ch)) { p.append(ch); continue; }
        const span = document.createElement('span');
        span.className = 'nc';
        span.textContent = ch;
        p.append(span);
        t.cells.push({ el: span, target: ch });
      }
    }
    t.cells.forEach((c, i) => {
      c.el.style.width = `${(c.el.getBoundingClientRect().width / fs).toFixed(4)}em`;
      c.base = c.target === c.target.toUpperCase() ? 65 : 97;
      c.steps = Math.max(0, c.target.charCodeAt(0) - c.base);
      c.delay = i * LETTER_STAGGER_MS;
      c.el.textContent = String.fromCharCode(c.base);
    });
  };
  return t;
}

export function initHeroName({ reduced = false } = {}) {
  const box = document.querySelector('.hero-sign');
  const name = box?.querySelector('.hero-name-cycle');
  if (!box || !name) return { destroy() {} };
  const timers = [];
  const root = document.documentElement;
  let ro = null;
  let mo = null;

  const targets = [];
  const nameT = makeTarget(name, [...name.children], '--name-fit',
    () => ({ w: box.clientWidth * 0.96, h: box.clientHeight * 0.92 }));
  targets.push(nameT);

  // the headline: every font is fitted inside the clean headline's width (or the viewport's,
  // whichever is wider) and height, so it never grows into the name below it
  const head = document.querySelector('.hero-headline');
  const lines = head ? [...head.querySelectorAll('.hero-line')] : [];
  let headClean = null;
  if (head && lines.length) {
    const headT = makeTarget(head, lines, '--hl-fit', (clean) => {
      if (clean) return { w: Infinity, h: Infinity }; // the clean headline keeps its CSS size
      const cs = getComputedStyle(head);
      const avail = head.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return { w: Math.max(headClean.w, avail * 0.98), h: headClean.h * 1.05 };
    });
    targets.push(headT);
  }
  const headT = targets[1];

  const measureAll = (font) => {
    for (const t of targets) {
      if (font) font[t.fitVar] = t.measure(font, false);
      else {
        if (t === headT) { t.apply(null); t.el.style.setProperty('--hl-fit', '1'); headClean = t.size(); }
        t.cleanFit = t.measure(null, true);
      }
    }
  };
  const showAll = (font) => { for (const t of targets) t.show(font); };
  const settle = () => {
    for (const t of targets) t.finishLetters();
    measureAll(null);
    showAll(null);
    box.dataset.state = 'done';
  };

  // Each letter runs through the alphabet in order (a, b, c ... or A, B, C ...) and stops on
  // its own letter; letters start left to right, one frame apart, in the name and the
  // headline at the same time.
  const decode = () => new Promise((resolve) => {
    for (const t of targets) t.split();
    const cells = targets.flatMap((t) => t.cells);
    const t0 = performance.now();
    const id = setInterval(() => {
      const now = performance.now() - t0;
      let busy = false;
      for (const c of cells) {
        const k = Math.floor((now - c.delay) / LETTER_STEP_MS);
        const ch = k >= c.steps ? c.target : String.fromCharCode(c.base + Math.max(0, k));
        if (k < c.steps) busy = true;
        if (c.el.textContent !== ch) c.el.textContent = ch;
      }
      if (!busy) { clearInterval(id); resolve(); }
    }, LETTER_STEP_MS);
    timers.push(id);
  });

  if (reduced) { settle(); return { destroy() {} }; }

  // fonts start loading now, so they are ready when the loader finishes; any that fail are skipped
  const faces = NAME_FONTS.map((f, i) => {
    const face = new FontFace(family(i), `url(assets/fonts/name/${f.file})`, { weight: String(f.weight), style: f.style, display: 'block' });
    document.fonts.add(face);
    return face.load().then(() => ({ family: family(i), weight: f.weight, style: f.style })).catch(() => null);
  });
  const allFaces = Promise.all(faces);

  const start = async () => {
    const t0 = performance.now();
    const signed = new Promise((r) => timers.push(setTimeout(r, SIGNED_MS)));
    const timeout = new Promise((r) => timers.push(setTimeout(() => r(null), SIGNED_MS + 1500)));
    const loaded = await Promise.race([allFaces, timeout]);
    const fonts = (loaded || []).filter(Boolean);
    measureAll(null);
    for (const f of fonts) measureAll(f);
    showAll(null);

    // the headline flips fast while the signature is written (cycling through the fonts)
    let spin = null;
    if (headT && fonts.length) {
      let k = 0;
      headT.show(fonts[0]);
      spin = setInterval(() => { k = (k + 1) % fonts.length; headT.show(fonts[k]); }, FAST_MS);
      timers.push(spin);
    }
    await signed;

    box.dataset.state = 'signed'; // the signature fades first, then the name joins the fonts
    if (!fonts.length) { timers.push(setTimeout(settle, FADE_MS)); return; }
    // the name's run starts after the fade; until then the headline keeps spinning, then both
    // follow one schedule
    let t = Math.max(0, SIGNED_MS + FADE_MS - (performance.now() - t0));
    const last = Math.max(1, fonts.length - 1);
    fonts.forEach((f, i) => {
      timers.push(setTimeout(() => {
        if (i === 0) { clearInterval(spin); box.dataset.state = 'cycling'; }
        showAll(f);
      }, t));
      t += FAST_MS + SLOW_EXTRA_MS * Math.pow(i / last, EASE_POWER);
    });
    timers.push(setTimeout(async () => {
      showAll(null);
      box.dataset.state = 'decoding';
      await decode();
      box.dataset.state = 'done';
    }, t));
  };

  if (root.classList.contains('is-loaded')) start();
  else {
    mo = new MutationObserver(() => { if (root.classList.contains('is-loaded')) { mo.disconnect(); start(); } });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  // keep the settled text fitted when the window changes size
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(() => { if (box.dataset.state === 'done') settle(); });
    ro.observe(box);
  }

  return {
    destroy() {
      for (const t of timers) { clearTimeout(t); clearInterval(t); }
      mo?.disconnect();
      ro?.disconnect();
      settle();
    },
  };
}
