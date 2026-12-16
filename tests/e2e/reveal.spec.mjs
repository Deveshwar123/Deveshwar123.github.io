import { test, expect } from '@playwright/test';

// Gentle entrances: content below the fold rises ~12px and fades in once, as it arrives.
const opacityOf = (page, sel) => page.evaluate((s) => parseFloat(getComputedStyle(document.querySelector(s)).opacity), sel);

test('content waits below the fold, then fades in when scrolled to', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!window.__lenis, null, { timeout: 8000 });
  await page.waitForFunction(() => document.querySelectorAll('[data-reveal]').length > 0, null, { timeout: 8000 });
  const count = await page.locator('[data-reveal]').count();
  expect(count).toBeGreaterThanOrEqual(8);
  expect(await opacityOf(page, '#contact .contact-actions')).toBeLessThan(0.05);
  await page.evaluate(() => window.__lenis.scrollTo('#contact', { immediate: true, force: true }));
  await page.waitForTimeout(1300);
  expect(await opacityOf(page, '#contact .contact-actions')).toBeGreaterThan(0.99);
});

test('jumping straight to a section from the menu shows its content', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.classList.contains('is-loaded'), null, { timeout: 8000 });
  await page.locator('.nav-pill a[href="#skills"]').click();
  await page.waitForTimeout(2200);
  expect(await opacityOf(page, '#skills .ide-window')).toBeGreaterThan(0.99);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('everything is shown at once', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(300);
    expect(await opacityOf(page, '#contact .contact-actions')).toBe(1);
  });
});

test.describe('no JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('everything is shown', async ({ page }) => {
    await page.goto('/');
    expect(await opacityOf(page, '#contact .contact-actions')).toBe(1);
  });
});
