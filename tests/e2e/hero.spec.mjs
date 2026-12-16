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

// ---- the name flips through a series of fonts after it is signed, then lands on a clean font ----
test('the signature has no underline stroke after the name', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero-sign .sig-wipe')).toHaveCount(4);
});

test('after signing, the name flips through the fonts and settles on a clean one', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-loaded'), null, { timeout: 9000 });
  const seen = new Set();
  const t0 = Date.now();
  while (Date.now() - t0 < 9000) {
    const f = await page.evaluate(() => { const el = document.querySelector('.hero-name-cycle'); return el && getComputedStyle(el).opacity > 0.5 ? getComputedStyle(el).fontFamily : null; });
    if (f) seen.add(f);
    await page.waitForTimeout(60);
  }
  expect(seen.size).toBeGreaterThanOrEqual(8);
  const end = await page.evaluate(() => ({
    font: getComputedStyle(document.querySelector('.hero-name-cycle')).fontFamily,
    nameOpacity: parseFloat(getComputedStyle(document.querySelector('.hero-name-cycle')).opacity),
    signOpacity: parseFloat(getComputedStyle(document.querySelector('.hero-sign .sig-svg')).opacity),
  }));
  expect(end.font).toMatch(/Outfit/);
  expect(end.nameOpacity).toBe(1);
  expect(end.signOpacity).toBe(0);
  // the settled name sits under the headline and clear of the side notes
  const r = await page.evaluate(() => {
    const box = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
    return { name: box(document.querySelector('.hero-name-cycle')), head: box(document.querySelector('.hero-headline')), metas: [...document.querySelectorAll('.hero-meta')].map(box) };
  });
  expect(r.name.t).toBeGreaterThanOrEqual(r.head.b - 8);
  for (const m of r.metas) expect(r.name.l < m.r && r.name.r > m.l && r.name.t < m.b && r.name.b > m.t).toBe(false);
});

test.describe('reduced motion: clean name at once', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no flipping, the clean name shows straight away', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(400);
    const a = await page.evaluate(() => getComputedStyle(document.querySelector('.hero-name-cycle')).fontFamily);
    await page.waitForTimeout(1500);
    const b = await page.evaluate(() => ({ f: getComputedStyle(document.querySelector('.hero-name-cycle')).fontFamily, o: getComputedStyle(document.querySelector('.hero-name-cycle')).opacity }));
    expect(a).toMatch(/Outfit/);
    expect(b.f).toBe(a);
    expect(b.o).toBe('1');
  });
});

test.describe('no JavaScript: clean name', () => {
  test.use({ javaScriptEnabled: false });
  test('the clean name shows', async ({ page }) => {
    await page.goto('/');
    const o = await page.evaluate(() => getComputedStyle(document.querySelector('.hero-name-cycle')).opacity);
    expect(o).toBe('1');
  });
});
