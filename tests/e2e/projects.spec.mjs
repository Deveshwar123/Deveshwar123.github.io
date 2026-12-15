// Phase 7 gates: mini-worlds without location/camera/model/API use,
// keyboard and touch alternatives to dragging, safe cancellation and cleanup.
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__calls = { geo: 0, media: 0, contexts: 0 };
    if (navigator.geolocation) for (const k of ['getCurrentPosition', 'watchPosition']) navigator.geolocation[k] = () => { window.__calls.geo++; };
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.__calls.media++; throw new Error('blocked'); };
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      const ctx = orig.call(this, type, ...rest);
      if (/webgl/.test(type) && ctx && !this.__counted) { this.__counted = true; window.__calls.contexts++; }
      return ctx;
    };
  });
});

test('no location, camera, model or third-party requests anywhere on the page', async ({ page }) => {
  const foreign = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1:8080/') && !r.url().startsWith('data:')) foreign.push(r.url()); });
  await page.goto('/');
  for (const id of ['agrilife', 'receipts', 'tidecast', 'vedam', 'nfc-card']) {
    await page.evaluate((id) => {
      const el = document.getElementById('project-' + id);
      if (el) (window.__lenis?.scrollTo(el, { immediate: true }) ?? el.scrollIntoView());
    }, id);
    await page.waitForTimeout(300);
  }
  const openButtons = page.locator('.pr-open');
  const count = await openButtons.count();
  for (let i = 0; i < count; i++) {
    await openButtons.nth(i).click();
    await page.waitForTimeout(150);
    const close = page.locator('.pr-close').nth(i);
    if (await close.isVisible()) await close.click();
  }
  expect(foreign).toEqual([]);
  expect(await page.evaluate(() => window.__calls.geo + window.__calls.media)).toBe(0);
});

test('pointercancel mid-drag resets safely', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#project-nfc-card');
  await page.waitForTimeout(1500);
  await page.locator('[data-nfc-view]').evaluate((v) => {
    const r = v.getBoundingClientRect();
    const at = (type, x, y) => v.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true }));
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    at('pointerdown', x, y); at('pointermove', x + 30, y + 2); at('pointermove', x + 60, y + 3);
    at('pointercancel', x + 60, y + 3);
  });
  await expect(page.locator('[data-nfc-view]')).not.toHaveClass(/is-dragging/);
  expect(errors).toEqual([]);
});

test('reduced motion draws no scene and creates no context', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const id of ['experience', 'contact']) {
    await page.evaluate((id) => document.getElementById(id).scrollIntoView(), id);
    await page.waitForTimeout(600);
  }
  expect(await page.evaluate(() => document.querySelectorAll('.scene canvas, .scene.is-live').length)).toBe(0);
  expect(await page.evaluate(() => window.__calls.contexts)).toBe(0);
});

test('CRT screens go flat when focus is inside the media or motion is reduced', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => document.getElementById('project-tidecast').scrollIntoView());
  await page.waitForTimeout(600);
  const tilt = () => page.locator('#project-tidecast .crt-bezel').evaluate((e) => getComputedStyle(e).transform);
  await page.locator('#project-nfc-card [data-nfc="left"]').first().focus();
  expect(await page.locator('#project-nfc-card .crt-bezel').evaluate((e) => getComputedStyle(e).transform)).toBe('none');
  await page.evaluate(() => document.documentElement.setAttribute('data-motion', 'reduced'));
  expect(await tilt()).toBe('none');
});
