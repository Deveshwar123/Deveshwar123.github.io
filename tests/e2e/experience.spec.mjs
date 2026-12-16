import { test, expect } from '@playwright/test';

// Experience: full-bleed pinned panels that settle one at a time, clean ghost words.
// 1728 is a MacBook Pro window: wide enough to expose any leftover section max-width
for (const [w, h] of [[1350, 877], [1728, 1080]]) test.describe(`${w}px`, () => {
test.use({ viewport: { width: w, height: h } });

async function scrollToExperience(page, f) {
  await page.goto('/');
  await page.waitForFunction(() => !!window.__lenis, null, { timeout: 8000 });
  await page.waitForTimeout(400);
  await page.evaluate((f) => {
    const el = document.getElementById('experience');
    window.__lenis.scrollTo(el.offsetTop + f * (el.offsetHeight - innerHeight), { immediate: true, force: true });
  }, f);
  await page.waitForTimeout(500);
}

test('the panels pin as soon as the section arrives (no offset before they stick)', async ({ page }) => {
  await scrollToExperience(page, 0);
  const off = await page.evaluate(() => document.querySelector('#experience .xp-pin').getBoundingClientRect().top);
  expect(Math.abs(off)).toBeLessThanOrEqual(1);
});

test('the pinned track starts at the left edge and panels carry no old card borders', async ({ page }) => {
  await scrollToExperience(page, 0.5);
  const r = await page.evaluate(() => {
    const pin = document.querySelector('.xp-pin').getBoundingClientRect();
    const panel = getComputedStyle(document.querySelector('.xp-panel'));
    return { x: pin.x, w: pin.width, vw: document.documentElement.clientWidth, border: panel.borderTopWidth, pad: panel.paddingLeft };
  });
  expect(Math.abs(r.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(r.w - r.vw)).toBeLessThanOrEqual(1);
  expect(r.border).toBe('0px');
});

test('ghost words are short, filled, and have no outline (no overlap boxes)', async ({ page }) => {
  await scrollToExperience(page, 0.5);
  const g = await page.evaluate(() => [...document.querySelectorAll('.xp-ghost')].map((el) => {
    const cs = getComputedStyle(el, '::before');
    return { text: el.dataset.ghost, stroke: cs.webkitTextStrokeWidth };
  }));
  for (const x of g) {
    expect(x.text.length).toBeLessThanOrEqual(12);
    expect(x.stroke).toBe('0px');
  }
  // the current panel's ghost word fits on screen (not cut off at either edge)
  const box = await page.evaluate(() => { const r = document.querySelector('.xp-panel.is-current .xp-ghost').getBoundingClientRect(); return { l: r.left, r: r.right, vw: document.documentElement.clientWidth }; });
  expect(box.l).toBeGreaterThanOrEqual(-2);
  expect(box.r).toBeLessThanOrEqual(box.vw + 2);
});

test('between two panels the track settles on one panel (no half-and-half stops)', async ({ page }) => {
  // a quarter of the way from panel 3 to panel 4 must still show panel 3 squarely
  await page.goto('/');
  await page.waitForFunction(() => !!window.__lenis, null, { timeout: 8000 });
  const n = await page.evaluate(() => document.querySelectorAll('.xp-panel').length);
  for (const k of [2, 4]) {
    const f = (k + 0.2) / (n - 1);
    await page.evaluate((f) => {
      const el = document.getElementById('experience');
      window.__lenis.scrollTo(el.offsetTop + f * (el.offsetHeight - innerHeight), { immediate: true, force: true });
    }, f);
    await page.waitForTimeout(400);
    const left = await page.evaluate((k) => document.querySelectorAll('.xp-panel')[k].getBoundingClientRect().left, k);
    expect(Math.abs(left)).toBeLessThanOrEqual(2);
  }
});

test('a counter says which panel is showing', async ({ page }) => {
  await scrollToExperience(page, 0);
  await expect(page.locator('.xp-count')).toHaveText(/^0?1\s*\/\s*0?9$/);
});

test('the section number has no box behind it', async ({ page }) => {
  await scrollToExperience(page, 0.3);
  const bg = await page.evaluate(() => getComputedStyle(document.querySelector('#experience .section-head .kicker')).backgroundColor);
  expect(['rgba(0, 0, 0, 0)', 'transparent']).toContain(bg);
});
});

// ---- Round 4: calmer, easier to read ----
async function scrollToExperience(page, f) {
  await page.goto('/');
  await page.waitForFunction(() => !!window.__lenis, null, { timeout: 8000 });
  await page.waitForTimeout(400);
  await page.evaluate((f) => {
    const el = document.getElementById('experience');
    window.__lenis.scrollTo(el.offsetTop + f * (el.offsetHeight - innerHeight), { immediate: true, force: true });
  }, f);
  await page.waitForTimeout(500);
}
test.describe('round 4', () => {
  test.use({ viewport: { width: 1350, height: 877 } });

  test('role titles are solid white, no chrome gradient or shadow', async ({ page }) => {
    await scrollToExperience(page, 0.3);
    const t = await page.evaluate(() => { const cs = getComputedStyle(document.querySelector('.xp-panel.is-current .xp-role-title')); return { fill: cs.webkitTextFillColor, bg: cs.backgroundImage, shadow: cs.textShadow }; });
    expect(t.bg).toBe('none');
    expect(t.shadow).toBe('none');
    expect(t.fill).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('the background word nearly disappears while a panel rests and shows while gliding', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => !!window.__lenis, null, { timeout: 8000 });
    const n = await page.evaluate(() => document.querySelectorAll('.xp-panel').length);
    const alphaAt = async (t) => {
      await page.evaluate((f) => { const el = document.getElementById('experience'); window.__lenis.scrollTo(el.offsetTop + f * (el.offsetHeight - innerHeight), { immediate: true, force: true }); }, t / (n - 1));
      await page.waitForTimeout(300);
      return page.evaluate(() => { const c = getComputedStyle(document.querySelector('.xp-panel.is-current .xp-ghost'), '::before').color; const m = c.match(/[\d.]+(?=\)$)/); return m ? parseFloat(m[0]) : 1; });
    };
    const rest = await alphaAt(3);
    const glide = await alphaAt(3.5);
    expect(rest).toBeLessThan(0.03);
    expect(glide).toBeGreaterThan(rest + 0.02);
  });

  test('a row of organisation names marks the current role and jumps on click', async ({ page }) => {
    await scrollToExperience(page, 0);
    const links = page.locator('.xp-index a');
    await expect(links).toHaveCount(9);
    await expect(links.nth(0)).toHaveAttribute('aria-current', 'true');
    // click where the link is on screen, like a person (Playwright's own scroll-into-view step
    // misplaces links inside a sticky pin in WebKit)
    const b = await links.nth(4).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(1600);
    await expect(links.nth(4)).toHaveAttribute('aria-current', 'true');
    const left = await page.evaluate(() => document.querySelectorAll('.xp-panel')[4].getBoundingClientRect().left);
    expect(Math.abs(left)).toBeLessThanOrEqual(2);
  });
});
