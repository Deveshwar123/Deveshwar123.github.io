// Progressive boot. The generated HTML is complete before this runs; each
// enhancement initialises in isolation, and a failure is reported once and
// leaves the static page (content, links and static art) untouched.

import { runIntro } from './intro.js';
import { initSignature } from './signature.js';
import { initTheme } from './theme.js';
import { initMotion, motionMode, onMotionChange } from './motion.js';
import { initNav, refreshNav, restoreHash } from './nav.js';
import { initContact } from './contact.js';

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

// --- Essentials first: theme, motion mode, navigation -------------------------
attempt('theme', () => initTheme(cfg));
attempt('motion', () => initMotion(cfg));
const introRan = attempt('intro', () => runIntro({ cfg }));
attempt('signature', () => initSignature({ introRan: Boolean(introRan) }));
attempt('nav', () => initNav(cfg));
attempt('contact', () => initContact(cfg));
document.querySelector('.footer-controls')?.removeAttribute('hidden');
root.classList.add('is-enhanced');

// Viewport picks framing and texture quality. The lazy renderer decides GPU availability.
export function chooseTier() {
  if (motionMode().reduced) return 'static';
  return innerWidth < cfg.journey.compactBreakpoint ? 'compact' : 'full';
}

const fontsSettled = Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1500))]);

// Optional modules start loading only after the first contentful paint, so the
// readable page always wins the network and main thread.
const firstPaint = new Promise((resolve) => {
  if (performance.getEntriesByType('paint').some((e) => e.name === 'first-contentful-paint')) { resolve(); return; }
  try {
    new PerformanceObserver((list, obs) => {
      if (list.getEntries().some((e) => e.name === 'first-contentful-paint')) { obs.disconnect(); resolve(); }
    }).observe({ type: 'paint', buffered: true });
  } catch { resolve(); }
  setTimeout(resolve, 1200);
}).then(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))));

let story = null;
let storyVersion = 0;
async function startStory() {
  const version = ++storyVersion;
  const current = () => version === storyVersion;
  const tier = chooseTier();
  if (story) { attempt('journey teardown', () => story.destroy()); story = null; }
  root.removeAttribute('data-tier');
  if (tier === 'static') { root.classList.add('story-settled'); refreshNav(); return; }
  await Promise.all([fontsSettled, firstPaint]);
  if (!current()) return;
  const mod = await attemptAsync('journey module', () => import('./journey.js'));
  if (!mod) { root.classList.add('story-settled'); return; }
  if (!current()) return;
  const result = await attemptAsync('journey', () => mod.createStory({ cfg, tier, report, current }));
  if (!current()) return;
  story = result;
  if (story) root.setAttribute('data-tier', story.tier);
  else root.classList.add('story-settled');
  refreshNav();
}

// After-content motion (count-ups, timeline trace, line reveals): not under
// reduced motion, and torn down if reduced motion switches on.
let reveals = null;
let revealVersion = 0;
async function startReveals() {
  const version = ++revealVersion;
  if (reveals) { attempt('reveals teardown', () => reveals.destroy()); reveals = null; }
  if (motionMode().reduced) return;
  await fontsSettled;
  const mod = await attemptAsync('reveals module', () => import('./reveal.js'));
  if (version !== revealVersion || motionMode().reduced) return;
  reveals = mod ? attempt('reveals', () => mod.initReveals(cfg)) : null;
}

// Project mini-worlds run in every tier (the NFC card stays interactive with
// stepped poses under reduced motion). Only the full tier draws through the shared renderer.
let projects = null;
let projectVersion = 0;
async function startProjects() {
  const version = ++projectVersion;
  if (projects) { attempt('projects teardown', () => projects.destroy()); projects = null; }
  const mod = await attemptAsync('projects module', () => import('./projects.js'));
  if (mod && version === projectVersion) projects = attempt('projects', () => mod.initProjects({ cfg, tier: story?.tier ?? 'static', report }));
}

// Full-tier section scenes (copper corridor and contact core) borrow the shared renderer.
let scenes = null;
let sceneVersion = 0;
async function startScenes() {
  const version = ++sceneVersion;
  if (scenes) { attempt('scenes teardown', () => scenes.destroy()); scenes = null; }
  const tier = story?.tier ?? chooseTier();
  if (tier !== 'full') return;
  await fontsSettled;
  const mod = await attemptAsync('scenes module', () => import('./scenes.js'));
  if (mod && version === sceneVersion && chooseTier() === 'full') scenes = attempt('scenes', () => mod.initScenes({ tier, report }));
}

async function boot() {
  await startStory();
  await fontsSettled;
  refreshNav();
  restoreHash();
  await startReveals();
  await startProjects();
  startScenes();
  const skills = await attemptAsync('skills module', () => import('./skills-board.js'));
  if (skills) attempt('skills', () => skills.initSkills(cfg));
  // Final, optional polish: a failure here never affects navigation or content.
  const cursor = await attemptAsync('cursor module', () => import('./cursor.js'));
  if (cursor) attempt('cursor', () => cursor.initCursor(cfg));
}
boot();

// Rebuild across capability boundaries, including a resize across the compact breakpoint.
let lastTier = chooseTier();
function refreshTier() {
  const tier = chooseTier();
  if (tier === lastTier) return;
  lastTier = tier;
  const pending = startStory();
  const version = storyVersion;
  if (tier !== 'full') {
    startProjects();
    startScenes();
  }
  startReveals();
  pending.then(() => {
    if (version !== storyVersion) return;
    startProjects();
    startScenes();
  });
}
onMotionChange(refreshTier);
matchMedia(`(width < ${cfg.journey.compactBreakpoint}px)`).addEventListener('change', refreshTier);

// Returning from the back-forward cache: re-measure without replaying the intro.
addEventListener('pageshow', (e) => { if (e.persisted) { story?.remeasure?.(); refreshNav(); } });

export { cfg, report, attempt, attemptAsync };
