// Phase 7 gates: mini-worlds without location/camera/model/API use, one renderer,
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
  for (const id of ['agrilife', 'tidecast', 'vedam', 'nfc-card']) {
    await page.evaluate((id) => document.getElementById('project-' + id).scrollIntoView(), id);
    await page.waitForTimeout(700);
  }
  await page.getByRole('button', { name: 'Show NFC field' }).click();
  expect(foreign).toEqual([]);
  expect(await page.evaluate(() => window.__calls.geo + window.__calls.media)).toBe(0);
});

test('one WebGL renderer serves the story and the NFC card', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-tier'));
  test.skip(await page.locator('html').getAttribute('data-tier') !== 'full', 'WebGL2 unavailable in this run (GPU shared by parallel workers)');
  await page.evaluate(() => document.getElementById('project-nfc-card').scrollIntoView());
  // The card renders through the shared canvas, or through SVG if the context was
  // lost; either way there is never a second canvas or context.
  await page.waitForFunction(() => document.querySelector('[data-nfc-view] canvas') || getComputedStyle(document.querySelector('.nfc-live .stage-board')).display !== 'none');
  expect(await page.evaluate(() => window.__calls.contexts)).toBeLessThanOrEqual(1);
  expect(await page.locator('canvas').count()).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.__calls.contexts)).toBeLessThanOrEqual(1);
  await page.evaluate(() => window.scrollTo({ top: 800, behavior: 'instant' }));
  await page.waitForTimeout(800);
  expect(await page.locator('canvas').count()).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.__calls.contexts)).toBeLessThanOrEqual(1);
  expect(await page.locator('[data-nfc-view] canvas').count()).toBe(0);
});

test('buttons rotate the card, keep focus and report briefly', async ({ page }) => {
  await page.goto('/#project-nfc-card');
  const right = page.getByRole('button', { name: 'Rotate right' });
  await right.focus();
  await page.keyboard.press('Enter');
  await expect(right).toBeFocused();
  await expect(page.locator('.nfc-status')).toHaveText('Turned right 15°');
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect(page.locator('.nfc-status')).toHaveText('View reset');
  const field = page.getByRole('button', { name: 'Show NFC field' });
  await field.click();
  await expect(field).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Illustrative NFC field and energy harvesting.')).toBeVisible();
  await expect(page.locator('.world-nfc')).not.toContainText(/transaction|confirmed|shared successfully/i);
});

test('vertical gestures keep scrolling the page over the card', async ({ page }) => {
  await page.goto('/#project-nfc-card');
  await page.waitForTimeout(1500);
  expect(await page.locator('[data-nfc-view]').evaluate((v) => getComputedStyle(v).touchAction)).toBe('pan-y');
  const box = await page.locator('[data-nfc-view]').boundingBox();
  const before = await page.evaluate(() => scrollY);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 200);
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

test('re-initialising (motion change) leaves no duplicate views or contexts', async ({ page }) => {
  await page.goto('/#project-nfc-card');
  await page.waitForTimeout(1500);
  await page.getByRole('radio', { name: 'Reduced' }).check();
  await page.waitForTimeout(800);
  await page.getByRole('radio', { name: 'System' }).last().check();
  await page.waitForTimeout(1200);
  await expect(page.locator('.nfc-live')).toHaveCount(1);
  expect(await page.locator('canvas').count()).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.__calls.contexts)).toBeLessThanOrEqual(1);
});

test('TideCast steps follow the panel scroll position, forwards and back', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1500);
  const top = await page.evaluate(() => document.getElementById('project-tidecast').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => scrollTo({ top: y - 900, behavior: 'instant' }), top);
  await page.waitForTimeout(300);
  const early = await page.locator('.pipeline-step.is-active').count();
  await page.evaluate((y) => scrollTo({ top: y + 100, behavior: 'instant' }), top);
  await page.waitForTimeout(300);
  const late = await page.locator('.pipeline-step.is-active').count();
  await page.evaluate((y) => scrollTo({ top: y - 900, behavior: 'instant' }), top);
  await page.waitForTimeout(300);
  expect(late).toBeGreaterThan(early);
  expect(await page.locator('.pipeline-step.is-active').count()).toBe(early);
});

test.describe('renderer creation', () => {
  test.use({ reducedMotion: 'reduce' }); // nothing claims the renderer on load
  test('callers that arrive together share one renderer and one canvas', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => window.__calls.contexts)).toBe(0);
    const r = await page.evaluate(async () => {
      const m = await import('/js/renderer.js');
      const all = await Promise.all([m.getRenderer(), m.getRenderer(), m.getRenderer()]);
      return { same: all.every((x) => x === all[0]), contexts: window.__calls.contexts };
    });
    test.skip(r.contexts === 0, 'WebGL2 unavailable in this run');
    expect(r.same).toBe(true);
    expect(r.contexts).toBe(1);
  });
});

// ---- Milestones 4–5: project index, section scenes, reflow ----
test('project index links are plain anchors that land on their article and track scroll', async ({ page }) => {
  await page.goto('/');
  const links = page.locator('.project-index a');
  expect(await links.evaluateAll((a) => a.map((x) => x.getAttribute('href')))).toEqual(['#project-agrilife', '#project-tidecast', '#project-vedam', '#project-nfc-card']);
  await page.evaluate(() => document.getElementById('projects').scrollIntoView());
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => history.length);
  await links.nth(2).click();
  await expect(page).toHaveURL(/#project-vedam$/);
  await expect(links.nth(2)).toHaveAttribute('aria-current', 'location', { timeout: 4000 });
  expect(await page.evaluate(() => document.getElementById('project-vedam').getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
  // Scrolling afterwards never steals focus or adds history.
  const focus = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName)).toBe(focus);
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
});

test('the corridor scene uses the single WebGL context and releases it', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.getAttribute('data-tier'));
  test.skip(await page.locator('html').getAttribute('data-tier') !== 'full', 'WebGL2 unavailable in this run');
  for (const id of ['experience', 'project-nfc-card', 'contact']) {
    await page.evaluate((id) => document.getElementById(id).scrollIntoView(), id);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => document.querySelectorAll('canvas').length)).toBeLessThanOrEqual(1);
  }
  expect(await page.evaluate(() => window.__calls.contexts)).toBeLessThanOrEqual(1);
  await page.evaluate(() => document.getElementById('contact').scrollIntoView());
  await page.waitForTimeout(800);
  await expect(page.locator('.scene.is-live')).toHaveCount(0);
  await expect(page.locator('#contact canvas, #contact .scene')).toHaveCount(0);
  expect(await page.evaluate(() => [...document.querySelectorAll('#contact, #contact *')].filter((e) => e.getAnimations().length).length)).toBe(0);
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

test('a narrow phone gets no scenes and no horizontal scroll through the new worlds', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 844 });
  await page.goto('/');
  for (const id of ['snapshot', 'experience', 'projects', 'skills', 'leadership', 'beyond', 'contact']) {
    await page.evaluate((id) => document.getElementById(id).scrollIntoView(), id);
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), id).toBe(true);
  }
  expect(await page.evaluate(() => document.querySelectorAll('.scene canvas').length)).toBe(0);
  expect(await page.evaluate(() => window.__calls.contexts)).toBeLessThanOrEqual(1);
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

test('compact story, projects and contact never acquire a WebGL context', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-tier', 'compact');
  for (const id of ['journey', 'experience', 'project-nfc-card', 'contact']) {
    await page.locator('#' + id).scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
  }
  expect(await page.evaluate(() => window.__calls.contexts)).toBe(0);
});
