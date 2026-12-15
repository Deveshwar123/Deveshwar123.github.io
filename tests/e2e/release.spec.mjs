// Phase 10 gates: automated accessibility scan, CSP compliance, subdirectory
// hosting. Automated checks cannot certify WCAG AA; manual results live in
// reports/verification.md.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { spawn } from 'node:child_process';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const scan = (page) => new AxeBuilder({ page }).withTags(TAGS).analyze();
const summarize = (r) => r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);

const sectionIds = ['top', 'about', 'experience', 'projects', 'more-on-github', 'skills', 'beyond', 'contact'];

async function revealAll(page) {
  for (const id of sectionIds) {
    await page.evaluate((id) => {
      const el = document.getElementById(id);
      if (el) (window.__lenis?.scrollTo(el, { immediate: true }) ?? el.scrollIntoView());
    }, id);
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => {
    const el = document.getElementById('top');
    if (el) (window.__lenis?.scrollTo(el, { immediate: true }) ?? el.scrollIntoView());
  });
  await page.waitForTimeout(500);
}

for (const scheme of ['dark', 'light']) {
  for (const [name, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
    test(`axe: no WCAG 2.2 AA violations (${scheme}, ${name})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.waitForFunction(() => document.documentElement.classList.contains('is-enhanced'));
      await revealAll(page);
      expect(summarize(await scan(page))).toEqual([]);
    });
  }
}

test.describe('static tier', () => {
  test.use({ reducedMotion: 'reduce' });
  test('axe: no violations in the reduced-motion page', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1200);
    await revealAll(page);
    expect(summarize(await scan(page))).toEqual([]);
  });
});

// Smooth scrolling keeps moving after Playwright's own scroll, so jump to the footer controls first.
async function showMotion(page) {
  // the opening loader covers the page until it finishes
  await page.waitForFunction(() => !document.querySelector('.loader.is-active'), null, { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { const el = document.querySelector('[data-motion-control]'); if (el) (window.__lenis?.scrollTo(el, { immediate: true, force: true }) ?? el.scrollIntoView()); });
  await page.waitForTimeout(400);
}

test('no Content Security Policy violations while the page is exercised', async ({ page }) => {
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForTimeout(1500);
  for (const id of sectionIds) {
    await page.evaluate((id) => {
      const el = document.getElementById(id);
      if (el) (window.__lenis?.scrollTo(el, { immediate: true }) ?? el.scrollIntoView());
    }, id);
    await page.waitForTimeout(300);
  }
  const summary = page.locator('.skill-summary').first();
  if (await summary.isVisible()) await summary.click();
  await showMotion(page);
  await page.getByRole('radio', { name: 'Reduced' }).check({ force: true });
  await showMotion(page);
  await page.getByRole('radio', { name: 'System' }).check({ force: true });
  expect(await page.evaluate(() => window.__csp)).toEqual([]);
  expect(errors).toEqual([]);
});

test.describe('subdirectory hosting', () => {
  let server;
  test.beforeAll(async () => {
    server = spawn('node', ['scripts/serve.mjs', '8091', '--base', '/portfolio/'], { stdio: 'ignore' });
    await new Promise((r) => setTimeout(r, 500));
  });
  test.afterAll(() => server?.kill());

  test('every resource loads under /portfolio/ (relative paths only)', async ({ page }) => {
    const failed = [];
    page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
    page.on('requestfailed', (r) => failed.push(`failed ${r.url()}`));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:8091/portfolio/');
    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      const el = document.getElementById('projects');
      if (el) (window.__lenis?.scrollTo(el, { immediate: true }) ?? el.scrollIntoView());
    });
    await page.waitForTimeout(1200);
    expect(failed).toEqual([]);
    await expect(page.locator('#about')).toBeVisible();
  });
});
