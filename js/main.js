// Progressive boot. The generated HTML is complete before this runs; each
// enhancement initialises in isolation, and a failure is reported once and
// leaves the static page (content, links and static art) untouched.

import { tick } from './clock.js';
import { initTheme } from './theme.js';
import { initMotion, motionMode, onMotionChange } from './motion.js';
import { initNav, refreshNav, restoreHash } from './nav.js';
import { initContact } from './contact.js';
import { runLoader } from './loader.js';

const root = document.documentElement;
const cfg = JSON.parse(document.getElementById('site-config').textContent);
const reported = new Set();

function report(name, err) {
  if (reported.has(name)) return;
  reported.add(name);
  console.warn(`[portfolio] ${name} unavailable; the static page remains.`, err);
}
function attempt(name, fn) {
  try { return fn(); } catch (err) { report(name, err); return undefined; }
}
async function attemptAsync(name, fn) {
  try { return await fn(); } catch (err) { report(name, err); return undefined; }
}

const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);

// Layout variables travel as data-vars="--name: value;" (inline style attributes are blocked by
// the CSP); setting them through the CSSOM is allowed.
for (const el of document.querySelectorAll('[data-vars]')) {
  for (const pair of el.dataset.vars.split(';')) {
    const i = pair.indexOf(':');
    if (i > 0) el.style.setProperty(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
}

// --- Essentials first: theme and motion mode ---------------------------------
attempt('theme', () => initTheme(cfg));
attempt('motion', () => initMotion(cfg));
attempt('nav', () => initNav(cfg));
attempt('contact', () => initContact(cfg));
document.querySelector('.footer-controls')?.removeAttribute('hidden');
root.classList.add('is-enhanced');

const fontsSettled = Promise.race([
  document.fonts?.ready ?? Promise.resolve(),
  new Promise((r) => setTimeout(r, 1500)),
]);

// --- Smooth scroll + hero parallax, driven by one rAF loop --------------------
const hero = document.querySelector('section.hero');
let lenis = null;
let lenisPending = null;
let rafId = 0;

function setHeroP(p) {
  hero?.style.setProperty('--hero-p', p.toFixed(4));
}

let cachedHeroSpan = 1;
function updateHeroSpan() {
  if (!hero) return;
  cachedHeroSpan = Math.max(1, (hero.offsetHeight || window.innerHeight) * 0.9);
}
if (hero) {
  updateHeroSpan();
  window.addEventListener('resize', updateHeroSpan, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    const heroRO = new ResizeObserver(() => updateHeroSpan());
    heroRO.observe(hero);
  }
}

function heroProgress() {
  if (!hero) return 0;
  return clamp(window.scrollY / cachedHeroSpan, 0, 1);
}
function frame(time) {
  rafId = requestAnimationFrame(frame);
  if (lenis) { try { lenis.raf(time); } catch (err) { report('smooth scroll frame', err); } }
  setHeroP(heroProgress());
  // every section updates from the same scroll position, in this same frame
  try { tick(lenis ? lenis.scroll : window.scrollY); } catch (err) { report('scroll clock', err); }
}
function startLoop() { if (!rafId) rafId = requestAnimationFrame(frame); }
function stopLoop() { if (rafId) cancelAnimationFrame(rafId); rafId = 0; }

function stopSmooth() {
  stopLoop();
  if (lenis) {
    attempt('smooth scroll teardown', () => lenis.destroy());
    lenis = null;
  }
  try { delete window.__lenis; } catch { window.__lenis = undefined; }
  setHeroP(0);
}

async function startSmooth() {
  if (motionMode().reduced) { stopSmooth(); return; }
  if (!lenis) {
    lenisPending = lenisPending || attemptAsync('smooth scroll module', () => import('lenis'));
    const mod = await lenisPending;
    const Lenis = mod?.default ?? mod?.Lenis;
    if (motionMode().reduced) { stopSmooth(); return; }
    if (Lenis) {
      lenis = attempt('smooth scroll', () => new Lenis({ lerp: 0.08, smoothWheel: true })) ?? null;
      if (lenis) window.__lenis = lenis;
    }
  }
  // The loop also drives the hero parallax, so it runs even without Lenis.
  startLoop();
}

onMotionChange((m) => {
  if (m.reduced) stopSmooth();
  else startSmooth();
});

// Section scenes: each module exports init<Name>({ reduced }) → { destroy }. One failing
// leaves its section static; motion changes rebuild them all.
const SECTIONS = [
  ['about', './about.js', 'initAbout'],
  ['experience', './experience.js', 'initExperience'],
  ['projects', './projects-ribbon.js', 'initProjects'],
  ['ring', './ring.js', 'initRing'],
  ['ide', './ide.js', 'initIde'],
  ['reveal', './reveal.js', 'initReveal'],
  ['hero-name', './hero-name.js', 'initHeroName'],
];
let sectionHandles = [];
async function startSections() {
  for (const h of sectionHandles) attempt('section teardown', () => h?.destroy?.());
  sectionHandles = [];
  const reduced = motionMode().reduced;
  for (const [name, path, fn] of SECTIONS) {
    const mod = await attemptAsync(`${name} module`, () => import(path));
    const handle = mod?.[fn] ? attempt(name, () => mod[fn]({ reduced })) : undefined;
    if (handle) sectionHandles.push(handle);
  }
}
onMotionChange(() => { startSections(); });

async function boot() {
  await attemptAsync('loader', () => runLoader({ reduced: motionMode().reduced }));
  await startSmooth();
  await startSections();
  await fontsSettled;
  refreshNav();
  restoreHash();
}
boot();

// Returning from the back-forward cache: re-measure the nav bands.
addEventListener('pageshow', (e) => { if (e.persisted) refreshNav(); });

export { cfg, report, attempt, attemptAsync };
