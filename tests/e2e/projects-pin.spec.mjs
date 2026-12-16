import { test, expect } from '@playwright/test';

// The 3D project strip pins, plays through every project, and only then does the next part
// ("More on GitHub") scroll in. Before: the ring slid up over the strip halfway through.
test.use({ viewport: { width: 1440, height: 900 } });

async function at(page, f) {
  return page.evaluate((f) => {
    const track = document.querySelector('#projects .pr-scroll');
    const y = track.getBoundingClientRect().top + scrollY + f * (track.offsetHeight - innerHeight);
    window.__lenis.scrollTo(y, { immediate: true, force: true });
    return new Promise((res) => setTimeout(() => {
      const pin = document.querySelector('#projects .pr-pin').getBoundingClientRect();
      const ring = document.getElementById('more-on-github').getBoundingClientRect();
      const offs = [...document.querySelectorAll('#projects .pr-panel')].map((e) => parseFloat(e.style.getPropertyValue('--pr-off')));
      res({ pinTop: pin.top, ringTop: ring.top, first: offs[0], last: offs[offs.length - 1] });
    }, 300));
  }, f);
}

test('the strip is pinned for its whole run and the next part waits until it is done', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!window.__lenis, null, { timeout: 8000 });
  await page.waitForTimeout(400);
  const start = await at(page, 0);
  expect(Math.abs(start.pinTop)).toBeLessThanOrEqual(1);      // pinned as soon as it starts
  expect(start.first).toBeCloseTo(0, 2);                       // first project in front
  for (const f of [0.25, 0.5, 0.75, 0.95]) {
    const r = await at(page, f);
    expect(Math.abs(r.pinTop)).toBeLessThanOrEqual(1);
    expect(r.ringTop).toBeGreaterThanOrEqual(899);              // nothing covers the strip mid-run
  }
  const end = await at(page, 1);
  expect(end.last).toBeCloseTo(0, 2);                          // last project in front
  expect(end.ringTop).toBeGreaterThanOrEqual(899);
});
