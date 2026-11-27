// The hero name is a signature written live by a hand and pen (js/signature.js).
import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });

test('the heading is the signature SVG and still reads "Deveshwar Vankeswaram"', async ({ page }) => {
  await page.goto('/');
  const h1 = page.getByRole('heading', { level: 1, name: 'Deveshwar Vankeswaram' });
  await expect(h1).toHaveCount(1);
  await expect(page.locator('#hero-name .sig-svg')).toBeVisible();
  expect(await page.locator('.sig-line').count()).toBeGreaterThan(15);
  // The drawing is decoration: hidden from the accessibility tree, the real text is not.
  await expect(page.locator('.sig')).toHaveAttribute('aria-hidden', 'true');
  expect(await h1.evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim())).toBe('Deveshwar Vankeswaram');
});

test('the pen tip follows the drawing point and the hand leaves when the name is finished', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.sig')).toHaveClass(/is-live/, { timeout: 4000 });
  const read = () => page.locator('.sig-hand').evaluate((el) => el.style.transform);
  const a = await read();
  await page.waitForTimeout(700);
  const b = await read();
  expect(a).not.toBe(b);
  await expect(page.locator('.sig-hand')).toBeVisible();
  await expect(page.locator('.sig')).toHaveClass(/is-done/, { timeout: 9000 });
  await expect(page.locator('.sig-hand')).toBeHidden();
  // finished: every stroke fully inked, no leftover dash state
  expect(await page.locator('.sig-line').evaluateAll((els) => els.every((el) => !el.style.strokeDashoffset))).toBe(true);
});

test('reduced motion shows the finished signature at once and no hand', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.sig')).toHaveClass(/is-done/);
  await expect(page.locator('.sig-hand')).toBeHidden();
  await expect(page.locator('.sig-svg')).toHaveCSS('opacity', '1');
  expect(await page.locator('.sig-line').evaluateAll((els) => els.every((el) => !el.style.strokeDashoffset))).toBe(true);
});

test('arriving on a hash shows the finished signature without the hand', async ({ page }) => {
  await page.goto('/#projects');
  await expect(page.locator('.sig')).toHaveClass(/is-done/);
  await expect(page.locator('.sig-hand')).toBeHidden();
});

test('the signature box never moves: no layout shift from drawing it', async ({ page }) => {
  await page.addInitScript(() => {
    window.__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/');
  const box = () => page.locator('.sig-svg').evaluate((el) => { const r = el.getBoundingClientRect(); return [r.top + scrollY, r.height, r.width]; });
  const early = await box();
  await expect(page.locator('.sig')).toHaveClass(/is-done/, { timeout: 9000 });
  expect(await box()).toEqual(early);
  expect(await page.evaluate(() => window.__cls)).toBeLessThan(0.001);
});

test('Skip intro finishes the signature at once and keeps keyboard focus', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.sig')).toHaveClass(/is-live/, { timeout: 4000 });
  const skip = page.locator('.hero-skip');
  await expect(skip).toBeVisible();
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.sig')).toHaveClass(/is-done/);
  await expect(page.locator('.sig-hand')).toBeHidden();
  await expect(skip).toBeHidden();
  // focus moved to the heading instead of being dropped to the page
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('hero-name');
  expect(await page.evaluate(() => scrollY)).toBeLessThan(5);
});

test('focus on Skip intro survives the signature finishing by itself', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.sig')).toHaveClass(/is-live/, { timeout: 4000 });
  await page.locator('.hero-skip').focus();
  await expect(page.locator('.sig')).toHaveClass(/is-done/, { timeout: 9000 });
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('hero-name');
});

test('scrolling and keys while it draws never block the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.sig')).toHaveClass(/is-live/, { timeout: 4000 });
  await page.mouse.wheel(0, 300);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect(page.getByRole('link', { name: 'See my work' })).toBeAttached();
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('the signature and a smaller hand fit the screen without sideways scrolling', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.sig')).toHaveClass(/is-live/, { timeout: 4000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    const w = await page.locator('.sig-hand-svg').evaluate((el) => el.getBoundingClientRect().width);
    expect(w).toBeLessThan(470);
    await expect(page.locator('.sig')).toHaveClass(/is-done/, { timeout: 9000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});

test('if the animation throws, the finished signature shows and Skip does not hang', async ({ page }) => {
  await page.addInitScript(() => {
    SVGGeometryElement.prototype.getTotalLength = () => { throw new Error('boom'); };
  });
  await page.goto('/');
  await expect(page.locator('.sig')).toHaveClass(/is-done/, { timeout: 4000 });
  await expect(page.locator('.sig-svg')).toHaveCSS('opacity', '1');
  await expect(page.locator('.sig-hand')).toBeHidden();
  await expect(page.locator('.hero-skip')).toBeHidden();
});
