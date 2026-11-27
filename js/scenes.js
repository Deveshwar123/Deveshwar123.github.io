// Section scenes on the full tier: a copper corridor behind Experience and a red
// neon world behind Contact. Both borrow the page's single WebGL renderer (the
// canvas moves into the section's scene host, never a second context), render
// only while their section is on screen, and map the section's scroll fraction
// to the camera, so one scroll position is always one frame. Fallback art is
// generated into the page and stays when anything here is unavailable.

import { addTask, removeTask, wake } from './scheduler.js';
import { motionMode, clamp } from './motion.js';
import { getRenderer, claim, release } from './renderer.js';

const MODULES = { corridor: () => import('./scene-corridor.js'), neon: () => import('./scene-neon.js') };

export function initScenes({ tier, report }) {
  const noop = { destroy() {} };
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (tier !== 'full' || coarse || motionMode().reduced) return noop;
  const hosts = [...document.querySelectorAll('[data-scene]')].filter((h) => MODULES[h.dataset.scene]);
  if (!hosts.length) return noop;

  let destroyed = false;
  const scenes = hosts.map((host) => ({ host, name: host.dataset.scene, section: host.closest('section'), built: null, loading: null, active: false, visible: false, dirty: true, lastP: -1, size: [0, 0] }));
  const observers = [];

  for (const s of scenes) {
    const owner = {
      onRelease() { deactivate(s, false); },
      onLost() { deactivate(s, false); },
    };
    s.owner = owner;
  }

  function progress(s) {
    const r = s.section.getBoundingClientRect();
    const vh = innerHeight;
    return clamp((vh - r.top) / (vh + r.height));
  }

  async function load(s) {
    if (s.built || s.loading || destroyed) return s.loading;
    s.loading = (async () => {
      try {
        const R = await getRenderer();
        if (!R || destroyed) return;
        const mod = await MODULES[s.name]();
        if (destroyed || motionMode().reduced) return;
        s.R = R;
        s.built = mod.build(R.THREE);
        if (s.visible) activate(s);
      } catch (err) {
        report(`${s.name} scene`, err);
      }
    })();
    return s.loading;
  }

  function activate(s) {
    if (!s.built || s.active || destroyed || s.R.lost) return;
    const { THREE, renderer, canvas } = s.R;
    if (!claim(s.owner, s.host)) return;
    s.active = true;
    s.host.classList.add('is-live');
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(s.built.background, 1);
    canvas.style.opacity = '1';
    s.size = [0, 0];
    s.dirty = true;
    addTask(`scene-${s.name}`, () => frame(s));
    wake();
  }

  function deactivate(s, doRelease = true) {
    if (!s.active) return;
    s.active = false;
    removeTask(`scene-${s.name}`);
    s.host.classList.remove('is-live');
    const { THREE, renderer } = s.R;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    if (doRelease) release(s.owner);
  }

  function frame(s) {
    if (!s.active || s.R.lost) return false;
    const { renderer } = s.R;
    const r = s.host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w !== s.size[0] || h !== s.size[1]) {
      s.size = [w, h];
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      s.built.resize(w, h);
      s.dirty = true;
    }
    const p = progress(s);
    if (!s.dirty && Math.abs(p - s.lastP) < 1e-5) return false;
    s.dirty = false;
    s.lastP = p;
    s.built.update(p);
    renderer.render(s.built.scene, s.built.camera);
    return false;
  }

  const invalidate = () => { for (const s of scenes) if (s.active) { s.dirty = true; } wake(); };
  addEventListener('scroll', invalidate, { passive: true });
  addEventListener('resize', invalidate, { passive: true });

  // Prepare a scene when its section is within a screen of the viewport, draw it
  // while any of it shows, and give the canvas back as soon as it leaves.
  const near = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) load(scenes.find((s) => s.section === e.target));
  }, { rootMargin: '100% 0px' });
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const s = scenes.find((x) => x.section === e.target);
      s.visible = e.isIntersecting;
      if (s.visible) activate(s); else deactivate(s);
    }
  }, { rootMargin: '0px' });
  for (const s of scenes) { near.observe(s.section); seen.observe(s.section); }
  observers.push(near, seen);

  return {
    destroy() {
      destroyed = true;
      observers.forEach((o) => o.disconnect());
      removeEventListener('scroll', invalidate);
      removeEventListener('resize', invalidate);
      for (const s of scenes) {
        deactivate(s);
        s.built?.dispose();
        s.built = null;
      }
    },
  };
}
