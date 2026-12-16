// The moment the loader finishes, the signature starts writing itself (CSS) and the headline
// ("EXPLORE MY PORTFOLIO") starts flipping very fast through dozens of fonts. When the signature
// is done (~3 s) the name joins in, and from then on both flip together, each step longer,
// easing into their clean fonts (from CSS); then every letter of both runs through the alphabet
// and lands on its own letter. Plays once. Reduced motion and no-JS show the clean text at once.
//
// The flipping is drawn on an SVG layer laid over the real text (which is hidden, not removed,
// while it runs). Changing SVG text never moves the page, so the animation causes no layout
// shift; at the end the layer goes and the real text, in the same place, shows again.
import { NAME_FONTS } from './name-fonts.js';

const SIGNED_MS = 3000 + 350; // last stroke ends at 3.0 s, then a short hold
const FADE_MS = 220;          // the signature fades before the name joins
const FAST_MS = 34;           // about two frames per font at the start
const SLOW_EXTRA_MS = 360;    // added by the last step
const EASE_POWER = 7;         // stays fast for most of the run, then slows sharply

const LETTER_STEP_MS = 16;    // a new letter every frame
const LETTER_STAGGER_MS = 18; // each letter starts just after the one to its left

const SVG_NS = 'http://www.w3.org/2000/svg';
const family = (i) => `Name Font ${String(i + 1).padStart(2, '0')}`;
const isLetter = (ch) => /[A-Za-z]/.test(ch);

// One piece of text that flips fonts and decodes: the name, or the headline.
// `parts` are its lines; `maxWidth()` is the widest a line may be drawn.
function makeTarget(el, parts, maxWidth) {
  const t = { el, parts, layer: null, lines: [] };

  // Build the layer from the clean text as laid out now: one <text> per line, placed on the
  // real line's baseline and centre, with each letter's final position kept for the decode.
  t.build = () => {
    const cs = getComputedStyle(el);
    t.base = { family: cs.fontFamily, weight: cs.fontWeight, style: cs.fontStyle, size: parseFloat(cs.fontSize), spacing: cs.letterSpacing };
    const layer = document.createElementNS(SVG_NS, 'svg');
    layer.setAttribute('class', 'flip-layer');
    layer.setAttribute('aria-hidden', 'true');
    el.append(layer);
    t.layer = layer;
    const L = layer.getBoundingClientRect();
    const k = L.width / Math.max(1, el.clientWidth) || 1; // the headline may be scaled a little
    const r = document.createRange();
    t.lines = parts.map((p) => {
      const text = p.textContent;
      r.selectNodeContents(p);
      const b = r.getBoundingClientRect();
      const node = document.createElementNS(SVG_NS, 'text');
      layer.append(node);
      t.style(node, null, 1);
      node.textContent = text;
      // baseline: place at y=0, the box top is then -ascent; the real line's box top is b.top
      node.setAttribute('x', '0'); node.setAttribute('y', '0');
      const bb = node.getBBox();
      const baseline = (b.top - L.top) / k - bb.y;
      const left = (b.left - L.left) / k;
      // each letter's centre, read off the real text (browsers differ in how SVG spaces letters)
      const centers = [];
      const tn = p.firstChild;
      for (let i = 0; i < text.length; i++) {
        r.setStart(tn, i); r.setEnd(tn, i + 1);
        const c = r.getBoundingClientRect();
        centers.push((c.left + c.width / 2 - L.left) / k);
      }
      const line = { node, text, baseline, cx: left + (b.width / k) / 2, left, centers, cleanW: b.width / k, cleanH: bb.height };
      node.setAttribute('y', String(baseline));
      t.center(line);
      return line;
    });
  };
  t.style = (node, font, fit) => {
    node.style.fontFamily = font ? `"${font.family}", ${t.base.family}` : t.base.family;
    node.style.fontWeight = font ? String(font.weight) : t.base.weight;
    node.style.fontStyle = font ? font.style : t.base.style;
    node.style.fontSize = `${(t.base.size * fit).toFixed(2)}px`;
    node.style.letterSpacing = t.base.spacing;
  };
  t.center = (line) => { line.node.setAttribute('x', String(line.cx)); line.node.setAttribute('text-anchor', 'middle'); };
  // how much a font must shrink so every line fits its box (never grows past the clean size)
  t.fit = (font) => {
    let fit = 1;
    for (const line of t.lines) {
      t.style(line.node, font, 1);
      const w = line.node.getComputedTextLength();
      const h = line.node.getBBox().height;
      fit = Math.min(fit, maxWidth(line) / Math.max(1, w), (line.cleanH * 1.1) / Math.max(1, h));
    }
    return fit;
  };
  t.show = (font) => { for (const line of t.lines) t.style(line.node, font, font ? font.fits.get(t) : 1); };
  // decode: one <tspan> per letter, each centred on its letter's final spot, so nothing jiggles
  t.split = () => {
    t.cells = [];
    for (const line of t.lines) {
      const node = line.node;
      node.textContent = '';
      node.setAttribute('text-anchor', 'middle');
      node.removeAttribute('x');
      [...line.text].forEach((ch, i) => {
        if (!isLetter(ch)) return;
        const span = document.createElementNS(SVG_NS, 'tspan');
        span.setAttribute('x', String(line.centers[i]));
        span.setAttribute('y', String(line.baseline));
        node.append(span);
        const base = ch === ch.toUpperCase() ? 65 : 97;
        t.cells.push({ el: span, target: ch, base, steps: Math.max(0, ch.charCodeAt(0) - base) });
      });
    }
    t.cells.forEach((c, i) => { c.delay = i * LETTER_STAGGER_MS; c.el.textContent = String.fromCharCode(c.base); });
  };
  t.begin = () => el.classList.add('is-flipping');
  t.end = () => { el.classList.remove('is-flipping'); t.layer?.remove(); t.layer = null; t.lines = []; t.cells = null; };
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
  let running = false;

  const targets = [];
  const nameT = makeTarget(name, [...name.children], () => box.clientWidth * 0.96);
  targets.push(nameT);
  // the headline: no font may be wider than the clean headline or the screen, whichever is wider
  const head = document.querySelector('.hero-headline');
  const lines = head ? [...head.querySelectorAll('.hero-line')] : [];
  const headT = head && lines.length ? makeTarget(head, lines, (line) => {
    const cs = getComputedStyle(head);
    const avail = head.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return Math.max(Math.max(...headT.lines.map((l) => l.cleanW)), avail * 0.98);
  }) : null;
  if (headT) targets.push(headT);

  const settle = () => {
    for (const t of timers) { clearTimeout(t); clearInterval(t); }
    for (const t of targets) t.end();
    running = false;
    box.dataset.state = 'done';
  };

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
    return face.load().then(() => ({ family: family(i), weight: f.weight, style: f.style, fits: new Map() })).catch(() => null);
  });
  const allFaces = Promise.all(faces);

  const start = async () => {
    running = true;
    const t0 = performance.now();
    const signed = new Promise((r) => timers.push(setTimeout(r, SIGNED_MS)));
    const timeout = new Promise((r) => timers.push(setTimeout(() => r(null), SIGNED_MS + 1500)));
    const loaded = await Promise.race([allFaces, timeout]);
    if (!running) return;
    const fonts = (loaded || []).filter(Boolean);
    if (document.fonts?.ready) await document.fonts.ready; // the clean font, for exact positions
    if (!running) return;

    // the layers are measured off the clean text, then the real text hides under them
    if (fonts.length) {
      for (const t of targets) t.build();
      for (const f of fonts) for (const t of targets) f.fits.set(t, t.fit(f));
      for (const t of targets) { t.show(null); t.begin(); }
    }

    // the headline flips fast while the signature is written (cycling through the fonts)
    let spin = null;
    if (headT && fonts.length) {
      let k = 0;
      headT.show(fonts[0]);
      spin = setInterval(() => { k = (k + 1) % fonts.length; headT.show(fonts[k]); }, FAST_MS);
      timers.push(spin);
    }
    await signed;
    if (!running) return;

    box.dataset.state = 'signed'; // the signature fades first, then the name joins the fonts
    if (!fonts.length) { timers.push(setTimeout(settle, FADE_MS)); return; }
    // the name's run starts after the fade; until then the headline keeps spinning, then both
    // follow one schedule
    let t = Math.max(0, SIGNED_MS + FADE_MS - (performance.now() - t0));
    const last = Math.max(1, fonts.length - 1);
    fonts.forEach((f, i) => {
      timers.push(setTimeout(() => {
        if (i === 0) { clearInterval(spin); box.dataset.state = 'cycling'; }
        for (const tg of targets) tg.show(f);
      }, t));
      t += FAST_MS + SLOW_EXTRA_MS * Math.pow(i / last, EASE_POWER);
    });
    timers.push(setTimeout(async () => {
      for (const tg of targets) tg.show(null);
      box.dataset.state = 'decoding';
      await decode();
      settle();
    }, t));
  };

  if (root.classList.contains('is-loaded')) start();
  else {
    mo = new MutationObserver(() => { if (root.classList.contains('is-loaded')) { mo.disconnect(); start(); } });
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  // the layers are laid out for one window size: if it changes mid-run, finish at once
  if ('ResizeObserver' in window) {
    let first = true;
    ro = new ResizeObserver(() => { if (first) { first = false; return; } if (running) settle(); });
    ro.observe(box);
  }

  return {
    destroy() {
      mo?.disconnect();
      ro?.disconnect();
      settle();
    },
  };
}
