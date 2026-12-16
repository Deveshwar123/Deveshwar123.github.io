import { test, expect } from '@playwright/test';

// Regression: <main tabindex="-1"> (the skip-link target) took focus on any click inside it, and
// the "keep focus clear of the header" helper then scrolled to main's top = the top of the page.
test('clicking plain text mid-page does not throw the page to the top', async ({ page }) => {
  await page.setViewportSize({ width: 1350, height: 877 });
  await page.goto('/');
  await page.waitForFunction(() => !!window.__lenis, null, { timeout: 8000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__lenis.scrollTo('#beyond', { immediate: true, force: true }));
  await page.waitForTimeout(600);
  const before = await page.evaluate(() => scrollY);
  const box = await page.locator('#beyond .section-title').boundingBox();
  await page.mouse.click(box.x + 10, box.y + box.height / 2);
  await page.waitForTimeout(500);
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThanOrEqual(2);
});

test('keyboard focus still clears the fixed header', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1350, height: 877 });
  await page.goto('/');
  await page.waitForFunction(() => !!window.__lenis, null, { timeout: 8000 });
  await page.evaluate(() => window.__lenis.scrollTo('#contact', { immediate: true, force: true }));
  await page.waitForTimeout(600);
  // put the first contact button just under the header, then Tab onto it
  await page.evaluate(() => { const a = document.querySelector('#contact .contact-actions a'); window.__lenis.scrollTo(scrollY + a.getBoundingClientRect().top - 20, { immediate: true, force: true }); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const a = document.querySelector('#contact .contact-actions a'); const prev = a.closest('section').querySelector('h2'); prev.setAttribute('tabindex', '-1'); prev.focus(); });
  // Safari keeps links out of the Tab order; its keyboard users press Option+Tab
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.activeElement === document.querySelector('#contact .contact-actions a'))).toBe(true);
  const top = await page.evaluate(() => document.activeElement.getBoundingClientRect().top);
  const header = await page.evaluate(() => document.querySelector('.site-header').getBoundingClientRect().bottom);
  expect(top).toBeGreaterThanOrEqual(header);
});
