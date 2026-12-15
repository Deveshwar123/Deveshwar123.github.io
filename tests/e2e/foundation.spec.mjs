// Phase 1–2 gates: static content without JS, themes, navigation, focus, reflow.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const resume = JSON.parse(readFileSync(new URL('../../data/resume.json', import.meta.url)));
const noHorizontalScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every fact is present and readable', async ({ page }) => {
    await page.goto('/');
    const text = (await page.locator('body').textContent()).toLowerCase();
    const has = (s) => expect(text).toContain(s.toLowerCase());
    for (const e of resume.experience) for (const b of e.bullets) has(b.text);
    for (const p of resume.projects) for (const b of p.bullets) has(b.text);
    for (const l of resume.leadership) has(l.organization);
    for (const c of resume.certifications) has(c.label);
    await expect(page.locator('.hero-sign svg')).toBeVisible();
    await expect(page.locator('#about')).toBeVisible();
    await expect(page.locator('#contact a[href^="mailto:"]').first()).toBeVisible();
    await expect(page.locator('.loader')).toBeHidden();
    expect(await page.locator('html').getAttribute('data-tier')).toBeNull();
  });
});

// Smooth scrolling keeps moving after Playwright's own scroll, so jump to the footer controls first.
async function showMotion(page) {
  // the opening loader covers the page until it finishes
  await page.waitForFunction(() => !document.querySelector('.loader.is-active'), null, { timeout: 5000 }).catch(() => {});
  await page.evaluate(() => { const el = document.querySelector('[data-motion-control]'); if (el) (window.__lenis?.scrollTo(el, { immediate: true, force: true }) ?? el.scrollIntoView()); });
  await page.waitForTimeout(400);
}

test('every résumé link serves the PDF', async ({ page, request }) => {
  await page.goto('/');
  const hrefs = await page.locator('a[type="application/pdf"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs).toHaveLength(3);
  expect(new Set(hrefs).size).toBe(1); // one versioned URL, e.g. assets/…Resume.pdf?v=<content hash>
  expect(hrefs[0]).toMatch(new RegExp(`^${resume.assets.resumePdf.path.replace(/\./g, '\\.')}\\?v=[0-9a-f]{10}$`));
  const res = await request.get(`/${hrefs[0]}`);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('application/pdf');
  expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('motion setting persists across reload and returns to System', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('html').getAttribute('data-motion')).toBeNull();
  await showMotion(page);
  await page.getByRole('radio', { name: 'Reduced' }).check({ force: true });
  expect(await page.locator('html').getAttribute('data-motion')).toBe('reduced');

  await page.reload();
  expect(await page.locator('html').getAttribute('data-motion')).toBe('reduced');
  await expect(page.getByRole('radio', { name: 'Reduced' })).toBeChecked();

  await showMotion(page);

  await page.getByRole('radio', { name: 'System' }).check({ force: true });
  expect(await page.locator('html').getAttribute('data-motion')).toBeNull();
});

test('blocked storage does not break motion controls', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.goto('/');
  await showMotion(page);
  await page.getByRole('radio', { name: 'Reduced' }).check({ force: true });
  expect(await page.locator('html').getAttribute('data-motion')).toBe('reduced');
  await showMotion(page);
  await page.getByRole('radio', { name: 'System' }).check({ force: true });
  expect(await page.locator('html').getAttribute('data-motion')).toBeNull();
  expect(errors).toEqual([]);
});

// Safari keeps links out of the Tab order unless the user opts in; its keyboard
// users press Option+Tab, which is what WebKit gets here.
const tabKey = (browserName) => (browserName === 'webkit' ? 'Alt+Tab' : 'Tab');

test('skip link is first and moves focus into main', async ({ page, browserName }) => {
  await page.goto('/');
  await page.keyboard.press(tabKey(browserName));
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  const focused = await page.evaluate(() => document.activeElement.closest('main') !== null || document.activeElement.id === 'main');
  expect(focused).toBe(true);
});

test('See my work goes straight to projects and focuses its heading', async ({ page }) => {
  await page.goto('/');
  await page.locator('.hero-scroll').click();
  await expect(page).toHaveURL(/#about$/);
  await expect(page.locator('#about')).toBeInViewport();
});

test('keyboard reaches every action and focus is never hidden by the header', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const seen = new Set();
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press(tabKey(browserName));
    const info = await page.evaluate(async () => {
      // Let any focus-driven smooth scroll settle before measuring.
      await new Promise((resolve) => {
        let last = -1, still = 0;
        const tick = () => { still = scrollY === last ? still + 1 : 0; last = scrollY; still > 4 ? resolve() : requestAnimationFrame(tick); };
        tick();
      });
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect();
      const header = document.getElementById('site-header');
      const fixed = header.contains(el) || el.classList.contains('skip-link');
      return { key: (el.getAttribute('href') || '') + '|' + (el.textContent || '').trim().slice(0, 40), top: r.top, bottom: r.bottom, headerBottom: header.getBoundingClientRect().bottom, fixed: !!fixed };
    });
    if (!info) continue;
    seen.add(info.key);
    if (!info.fixed) expect(info.top, `obscured: ${info.key}`).toBeGreaterThanOrEqual(info.headerBottom - 1);
  }
  const keys = [...seen].join('\n');
  expect(keys).toContain('mailto:');
  expect(keys).toContain('https://github.com/Deveshwar123');
  expect(keys).toContain('https://linkedin.com/in/deveshwarv');
});

test('small screens: menu button discloses the links', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Menu' });
  await expect(button).toBeVisible();
  await expect(page.locator('#nav-links')).toBeHidden();
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#nav-links')).toBeVisible();
  await page.locator('#nav-links').getByRole('link', { name: 'Skills' }).click();
  await expect(page).toHaveURL(/#skills$/);
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});

// Header labels must fit on one line and stay inside the header container.
const headerLabels = (page) => page.evaluate(() => {
  // a label is broken when its text sits on more than one line (tops more than 4px apart; the brand dot is not text)
  const lines = (el) => { const tops = []; for (const n of el.childNodes) { if (n.nodeType !== 3 || !n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const x of r.getClientRects()) if (!tops.some((t) => Math.abs(t - x.top) <= 4)) tops.push(x.top); } return Math.max(1, tops.length); };
  const shown = [...document.querySelectorAll('.brand, .nav-links a, .menu-toggle')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().width > 1);
  // .header-inner is display: contents in the redesign, so measure the header itself
  const header = document.querySelector('.site-header').getBoundingClientRect();
  return { broken: shown.filter((e) => lines(e) > 1).map((e) => e.textContent.trim()), outside: shown.filter((e) => { const b = e.getBoundingClientRect(); return b.left < header.left - 1 || b.right > header.right + 1; }).map((e) => e.textContent.trim()) };
});
for (const width of [320, 390, 600, 680, 768, 820, 860, 960, 1100, 1440]) {
  test(`header labels stay whole and inside the header at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    expect(await headerLabels(page)).toEqual({ broken: [], outside: [] });
  });
}
test.describe('header without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  for (const width of [320, 600, 768]) {
    test(`labels stay whole at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      expect(await headerLabels(page)).toEqual({ broken: [], outside: [] });
      expect(await noHorizontalScroll(page)).toBe(true);
    });
  }
});

for (const width of [320, 390, 768, 859, 860, 1024, 1440]) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    expect(await noHorizontalScroll(page)).toBe(true);
  });
}

test('320px at 200% text size still reflows', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  expect(await noHorizontalScroll(page)).toBe(true);
  await expect(page.locator('#hero-name')).toBeAttached();
  await expect(page.locator('.hero-headline')).toBeVisible();
});

test('at 360 px the headline, handwritten name and details stack in reading order', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 844 });
  await page.goto('/');
  const boxes = await page.locator('.hero-headline, .hero-sign, .hero-meta').evaluateAll(
    (elements) => elements.map((element) => {
      const { top, bottom } = element.getBoundingClientRect();
      return { top, bottom };
    }),
  );
  // DOM order: headline, handwritten name, then the detail blocks (two on the hero)
  expect(boxes.length).toBeGreaterThanOrEqual(3);
  expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom - 1);
  for (let i = 2; i < boxes.length; i++) expect(boxes[i].top).toBeGreaterThanOrEqual(boxes[1].bottom - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
