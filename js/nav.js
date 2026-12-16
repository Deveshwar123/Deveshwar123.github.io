// Navigation: the header's ground (light/dark) mirrors the section under it,
// the nav link for the section most in view gets aria-current, the small-screen
// menu traps focus, and in-page links scroll with the smooth scroller when one
// is running. Passive scrolling never moves focus or writes history.

const MOBILE_MAX = 767; // keep in step with the CSS breakpoint (768px)
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
const THRESHOLDS = Array.from({ length: 21 }, (_, i) => i / 20);

const root = document.documentElement;

let header = null;
let navEl = null;
let navList = null;
let toggle = null;
let links = [];
let groundSections = [];
let groundIO = null;
let activeIO = null;
let activeLink = null;
const visibility = new Map(); // section element → visible fraction of the viewport
const linkFor = new Map();    // section element → nav link

const reducedMotion = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

function headerHeight() {
  if (!header) return 64;
  const h = Math.round(header.getBoundingClientRect().height);
  return h > 0 ? h : 64;
}

// ---- Ground inversion -------------------------------------------------------

function setGround(ground) {
  if (!header || !ground) return;
  if (header.dataset.ground !== ground) header.dataset.ground = ground;
}

function syncGroundNow() {
  if (!header || !groundSections.length) return;
  const probe = headerHeight() + 1;
  for (const s of groundSections) {
    const r = s.getBoundingClientRect();
    if (r.top <= probe && r.bottom > probe) { setGround(s.dataset.ground); return; }
  }
}

function buildGroundObserver() {
  groundIO?.disconnect();
  groundIO = null;
  groundSections = [...document.querySelectorAll('section[data-ground]')];
  if (!header || !groundSections.length) return;
  const h = headerHeight();
  const vh = window.innerHeight || 800;
  const bottom = Math.max(0, vh - h - 2); // a ~2px band right under the header
  try {
    groundIO = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setGround(e.target.dataset.ground);
    }, { rootMargin: `-${h}px 0px -${bottom}px 0px`, threshold: 0 });
    for (const s of groundSections) groundIO.observe(s);
  } catch { /* no IntersectionObserver: the static ground stays */ }
  syncGroundNow();
}

// ---- Active link ------------------------------------------------------------

function pickActive() {
  let best = null;
  let bestV = 0;
  for (const [section, v] of visibility) {
    if (v > bestV) { bestV = v; best = section; }
  }
  const link = best ? linkFor.get(best) : null;
  if (link === activeLink) return;
  for (const a of links) a.removeAttribute('aria-current');
  if (link) link.setAttribute('aria-current', 'true');
  activeLink = link || null;
}

function buildActiveObserver() {
  activeIO?.disconnect();
  activeIO = null;
  visibility.clear();
  linkFor.clear();
  for (const a of links) {
    const id = (a.getAttribute('href') || '').slice(1);
    const el = id ? document.getElementById(id) : null;
    if (el && !linkFor.has(el)) linkFor.set(el, a);
  }
  if (!linkFor.size) return;
  try {
    activeIO = new IntersectionObserver((entries) => {
      const vh = window.innerHeight || 1;
      for (const e of entries) {
        visibility.set(e.target, e.isIntersecting ? e.intersectionRect.height / vh : 0);
      }
      pickActive();
    }, { threshold: THRESHOLDS });
    for (const el of linkFor.keys()) activeIO.observe(el);
  } catch { /* no IntersectionObserver: no active state */ }
}

// ---- Small-screen menu ------------------------------------------------------

const isOpen = () => root.classList.contains('menu-open');

function menuFocusables() {
  const scope = navEl || navList;
  const list = scope ? [...scope.querySelectorAll(FOCUSABLE)] : [];
  if (toggle) list.unshift(toggle);
  return list.filter((el) => el.offsetParent !== null || el === toggle);
}

function onMenuKeydown(e) {
  if (!isOpen()) return;
  if (e.key === 'Escape') { e.preventDefault(); closeMenu({ focusToggle: true }); return; }
  if (e.key !== 'Tab') return;
  const items = menuFocusables();
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || !items.includes(active))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

function openMenu() {
  if (isOpen()) return;
  root.classList.add('menu-open');
  toggle?.setAttribute('aria-expanded', 'true');
  document.addEventListener('keydown', onMenuKeydown, true);
  const items = menuFocusables();
  (items.find((el) => el !== toggle) || toggle)?.focus();
}

export function closeMenu({ focusToggle = false } = {}) {
  if (!isOpen()) return;
  root.classList.remove('menu-open');
  toggle?.setAttribute('aria-expanded', 'false');
  document.removeEventListener('keydown', onMenuKeydown, true);
  if (focusToggle) toggle?.focus();
}

// ---- Smooth in-page navigation ---------------------------------------------

function scrollToEl(el, { immediate = false } = {}) {
  const lenis = window.__lenis;
  if (lenis && typeof lenis.scrollTo === 'function') {
    try { lenis.scrollTo(el, { offset: 0, immediate }); return; } catch { /* fall through */ }
  }
  try {
    el.scrollIntoView({ behavior: immediate || reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  } catch {
    el.scrollIntoView();
  }
}

function onDocumentClick(e) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href^="#"]');
  if (!a) return;
  const hash = a.getAttribute('href');
  if (!hash || hash === '#') return;
  const el = document.getElementById(hash.slice(1));
  if (!el) return;
  e.preventDefault();
  closeMenu();
  scrollToEl(el);
  // Move keyboard focus with the scroll (skip link, in-page links), as the browser would.
  if (!el.matches('a[href],button,input,select,textarea,[tabindex]')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
  if (location.hash !== hash) {
    try { history.pushState(null, '', hash); } catch { /* ignore */ }
  }
}

// ---- Public API -------------------------------------------------------------

function onFocusIn(e) {
  const el = e.target;
  if (!el || !el.getBoundingClientRect) return;
  if (el.closest?.('header.site-header') || el.classList?.contains('skip-link')) return;
  // Only keyboard focus needs this. A click inside <main tabindex="-1"> (the skip-link target)
  // focuses main itself, and scrolling "main's top" into view threw the page to the top.
  let keyboard = true;
  try { keyboard = el.matches(':focus-visible'); } catch { /* old engines: assume keyboard */ }
  if (!keyboard || el === document.getElementById('main')) return;
  // pinned (sticky) areas are always on screen while in use
  if (el.closest?.('.xp-pin, .pr-pin, .about-pin')) return;
  const h = headerHeight() + 16;
  const r = el.getBoundingClientRect();
  if (r.height > window.innerHeight * 0.8) return; // a whole section: nothing sensible to align
  if (r.top < h) {
    const diff = r.top - h;
    const lenis = window.__lenis;
    if (lenis && typeof lenis.scrollTo === 'function') {
      try { lenis.scrollTo(window.scrollY + diff, { immediate: true }); return; } catch { /* ignore */ }
    }
    window.scrollBy(0, diff);
  }
}

export function refreshNav() {
  const h = headerHeight();
  root.style.setProperty('--header-h', `${h}px`);
  buildGroundObserver();
  buildActiveObserver();
  syncGroundNow();
  pickActive();
}

// Re-apply an initial or restored hash once layout has settled.
export function restoreHash() {
  const hash = location.hash;
  if (!hash || hash.length < 2) return;
  let el = null;
  try { el = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { el = null; }
  if (!el) return;
  scrollToEl(el, { immediate: true });
}

export function initNav(cfg = {}) {
  header = document.querySelector('header.site-header');
  navList = document.getElementById('nav-links');
  navEl = navList?.closest('nav') || document.querySelector('nav.nav-pill');
  toggle = document.querySelector('.menu-toggle');
  links = navList ? [...navList.querySelectorAll('a[href^="#"]')] : [];

  refreshNav();

  document.addEventListener('click', onDocumentClick);

  if (toggle) {
    toggle.setAttribute('aria-expanded', String(isOpen()));
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isOpen()) closeMenu({ focusToggle: true });
      else openMenu();
    });
  }
  navList?.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
  window.addEventListener('focusin', onFocusIn);

  let raf = 0;
  const onResize = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (window.innerWidth > MOBILE_MAX) closeMenu();
      refreshNav();
    });
  };
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  document.fonts?.ready.then(() => refreshNav()).catch(() => {});

  return {
    refresh: refreshNav,
    destroy() {
      document.removeEventListener('click', onDocumentClick);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('keydown', onMenuKeydown, true);
      window.removeEventListener('focusin', onFocusIn);
      groundIO?.disconnect();
      activeIO?.disconnect();
      closeMenu();
    },
  };
}
