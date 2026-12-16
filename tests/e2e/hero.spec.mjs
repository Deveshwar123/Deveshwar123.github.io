import { test, expect } from '@playwright/test';

const offsets = (page) => page.evaluate(() => [...document.querySelectorAll('.sig-wipe')].map((p) => parseFloat(getComputedStyle(p).strokeDashoffset)));

test('the hero is not pinned: it is one screen tall', async ({ page }) => {
  await page.goto('/');
  const r = await page.evaluate(() => ({ h: document.getElementById('top').offsetHeight, vh: innerHeight }));
  expect(r.h).toBeLessThanOrEqual(r.vh * 1.15);
});

test('no flash: before the loader finishes, the name is not drawn', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const state = await page.evaluate(() => document.documentElement.classList.contains('is-loaded'));
  test.skip(state, 'loader already finished');
  for (const o of await offsets(page)) expect(o).toBeCloseTo(1, 2);
});

test('the name writes itself out with no scrolling', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-loaded'), null, { timeout: 8000 });
  await page.waitForTimeout(4200);
  for (const o of await offsets(page)) expect(o).toBeCloseTo(0, 2);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the finished name shows at once', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(300);
    for (const o of await offsets(page)) expect(o).toBeCloseTo(0, 2);
  });
});

// the handwritten name sits clear of the headline and the side notes at common window sizes
for (const [w, h] of [[1280, 720], [1440, 900], [1728, 1080]]) {
  test.describe(`${w}x${h}`, () => {
    test.use({ viewport: { width: w, height: h } });
    test('the name does not run into the headline or the side notes', async ({ page }) => {
      await page.goto('/');
      const r = await page.evaluate(() => {
        const box = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
        const parts = [...document.querySelectorAll('.hero-sign .sig-ink')].map(box);
        const ink = { l: Math.min(...parts.map((p) => p.l)), r: Math.max(...parts.map((p) => p.r)), t: Math.min(...parts.map((p) => p.t)), b: Math.max(...parts.map((p) => p.b)) };
        return { ink, head: box(document.querySelector('.hero-headline')), metas: [...document.querySelectorAll('.hero-meta')].map(box) };
      });
      const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
      expect(r.ink.t).toBeGreaterThanOrEqual(r.head.b - 8);
      for (const m of r.metas) expect(hit(r.ink, m)).toBe(false);
    });
  });
}
