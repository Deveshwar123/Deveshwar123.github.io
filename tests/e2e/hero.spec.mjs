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

test('after signing, the name flips very fast through many fonts, slows down, and settles', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // record every font change with its time, straight from the page
  await page.addInitScript(() => {
    window.__fontLog = [];
    document.addEventListener('DOMContentLoaded', () => {
      const el = document.querySelector('.hero-name-cycle');
      if (!el) return;
      new MutationObserver(() => window.__fontLog.push([performance.now(), getComputedStyle(el).fontFamily])).observe(el, { attributes: true, attributeFilter: ['style'] });
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('.hero-sign')?.dataset.state === 'done', null, { timeout: 15000 });
  const log = await page.evaluate(() => window.__fontLog);
  const changes = log.filter((e, i) => i === 0 || e[1] !== log[i - 1][1]);
  const fonts = new Set(changes.map((e) => e[1]));
  expect(fonts.size).toBeGreaterThanOrEqual(30);
  const gaps = changes.slice(1).map((e, i) => e[0] - changes[i][0]);
  const early = gaps.slice(0, 12).sort((a, b) => a - b)[6];
  expect(early).toBeLessThan(80);                       // very fast at first
  const late = gaps.slice(-4);
  for (const g of late) expect(g).toBeGreaterThan(150); // then slows down into the final font
  expect(late[late.length - 1]).toBeGreaterThan(early * 4);
  const end = await page.evaluate(() => ({
    font: getComputedStyle(document.querySelector('.hero-name-cycle')).fontFamily,
    nameOpacity: parseFloat(getComputedStyle(document.querySelector('.hero-name-cycle')).opacity),
    signOpacity: parseFloat(getComputedStyle(document.querySelector('.hero-sign .sig-svg')).opacity),
  }));
  expect(end.font).toMatch(/Outfit/);
  expect(end.nameOpacity).toBe(1);
  expect(end.signOpacity).toBe(0);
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

test('after the fonts, each letter runs through the alphabet and lands on the right one, fast', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => {
    window.__textLog = [];
    document.addEventListener('DOMContentLoaded', () => {
      const el = document.querySelector('.hero-name-cycle');
      if (!el) return;
      new MutationObserver(() => window.__textLog.push([performance.now(), [...el.children].map((w) => w.textContent).join(' ')]))
        .observe(el, { childList: true, characterData: true, subtree: true });
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.querySelector('.hero-sign')?.dataset.state === 'done', null, { timeout: 15000 });
  const log = await page.evaluate(() => window.__textLog);
  const target = 'Deveshwar Vankeswaram';
  const frames = log.filter((e) => e[1].length === target.length && e[1] !== target);
  expect(frames.length).toBeGreaterThan(8);
  // every position only moves forward through the alphabet (a → b → … → its letter)
  for (let i = 0; i < target.length; i++) {
    if (target[i] === ' ') continue;
    const seq = frames.map((f) => f[1][i]);
    for (let k = 1; k < seq.length; k++) expect(seq[k].charCodeAt(0)).toBeGreaterThanOrEqual(seq[k - 1].charCodeAt(0));
  }
  const final = await page.evaluate(() => [...document.querySelector('.hero-name-cycle').children].map((w) => w.textContent).join(' '));
  expect(final).toBe(target);
  // fast: from the first scrambled frame to the settled name in well under a second and a half
  const first = frames[0][0];
  const settled = log.find((e) => e[0] > first && e[1] === target)[0];
  expect(settled - first).toBeLessThan(1200);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('.hero-name-cycle')).fontFamily)).toMatch(/Outfit/);
});

// ---- the headline ("EXPLORE MY PORTFOLIO") runs the same animation, alongside the name ----
test.describe('headline animation', () => {
  test('flips through the same fonts at the same time as the name, then decodes and settles', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      window.__log = { name: [], head: [], headText: [], loaded: 0 };
      document.addEventListener('DOMContentLoaded', () => {
        // the loader finishes well after this point
        new MutationObserver(() => { if (!window.__log.loaded && document.documentElement.classList.contains('is-loaded')) window.__log.loaded = performance.now(); })
          .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        const name = document.querySelector('.hero-name-cycle');
        const head = document.querySelector('.hero-headline');
        new MutationObserver(() => window.__log.name.push([performance.now(), getComputedStyle(name).fontFamily])).observe(name, { attributes: true, attributeFilter: ['style'] });
        new MutationObserver(() => window.__log.head.push([performance.now(), getComputedStyle(head).fontFamily])).observe(head, { attributes: true, attributeFilter: ['style'] });
        new MutationObserver(() => window.__log.headText.push([...head.querySelectorAll('.hero-line')].map((l) => l.textContent).join(' '))).observe(head, { childList: true, subtree: true, characterData: true });
      });
    });
    await page.goto('/');
    await page.waitForFunction(() => document.querySelector('.hero-sign')?.dataset.state === 'done', null, { timeout: 15000 });
    const log = await page.evaluate(() => window.__log);
    const dedupe = (l) => l.filter((e, i) => i === 0 || e[1] !== l[i - 1][1]);
    // only the flips (the clean font and the one-off size measuring are left out)
    const flips = (l) => dedupe(l).filter((e) => /Name Font/.test(e[1]));
    const name = flips(log.name); const head = flips(log.head);
    expect(new Set(head.map((e) => e[1])).size).toBeGreaterThanOrEqual(30);
    // it starts with the name's animation (the signature), right when the loader finishes,
    // well before the name itself starts flipping
    expect(head[0][0] - log.loaded).toBeLessThan(700);
    expect(name[0][0] - head[0][0]).toBeGreaterThan(2500);
    // once the name joins, both follow one schedule: same fonts, same moments
    const tail = head.slice(-name.length);
    expect(tail.map((e) => e[1])).toEqual(name.map((e) => e[1]));
    tail.forEach((e, i) => { if (i) expect(Math.abs(e[0] - name[i][0])).toBeLessThan(40); });
    // the letters ran through the alphabet (an intermediate text was seen) and landed right
    expect(log.headText.some((t) => t !== 'EXPLORE MY PORTFOLIO' && /^[A-Z ]+$/.test(t))).toBe(true);
    const end = await page.evaluate(() => {
      const h = document.querySelector('.hero-headline');
      const l2 = getComputedStyle(document.querySelector('.hero-line--2'));
      return { text: [...h.querySelectorAll('.hero-line')].map((l) => l.textContent).join(' '), font: getComputedStyle(h).fontFamily, fill: l2.webkitTextFillColor, bg: l2.backgroundImage, right: h.getBoundingClientRect().right, vw: innerWidth };
    });
    expect(end.text).toBe('EXPLORE MY PORTFOLIO');
    expect(end.font).toMatch(/Outfit/);
    expect(end.bg).toBe('none');                       // no fade over "PORTFOLIO"
    expect(end.fill).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  });

  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`no font is wider than the screen while it flips (${vp.width}px)`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.addInitScript(() => {
        window.__over = 0;
        document.addEventListener('DOMContentLoaded', () => {
          const head = document.querySelector('.hero-headline');
          new MutationObserver(() => {
            const r = document.createRange();
            for (const l of head.querySelectorAll('.hero-line')) {
              r.selectNodeContents(l);
              const b = r.getBoundingClientRect();
              if (b.left < -2 || b.right > innerWidth + 2) window.__over++;
            }
          }).observe(head, { attributes: true, attributeFilter: ['style'] });
        });
      });
      await page.goto('/');
      await page.waitForFunction(() => document.querySelector('.hero-sign')?.dataset.state === 'done', null, { timeout: 15000 });
      expect(await page.evaluate(() => window.__over)).toBe(0);
    });
  }

  test('screen readers get the headline once, as plain text', async ({ page }) => {
    await page.goto('/');
    const r = await page.evaluate(() => ({
      hidden: document.querySelector('.hero-headline').getAttribute('aria-hidden'),
      sr: [...document.querySelectorAll('.hero .visually-hidden')].map((e) => e.textContent.trim()),
    }));
    expect(r.hidden).toBe('true');
    expect(r.sr).toContain('EXPLORE MY PORTFOLIO');
  });
});
