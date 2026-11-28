// Capture against the running preview server. Preserve scroll order in filenames.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

const folder = new URL('../qa/redesign-shots/flow/', import.meta.url);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  await mkdir(folder, { recursive: true });
  for (const [viewport, scheme] of [[{ width: 1440, height: 900 }, 'dark'], [{ width: 1440, height: 900 }, 'light'], [{ width: 390, height: 844 }, 'dark']]) {
    const page = await browser.newPage({ viewport, colorScheme: scheme });
    const prefix = scheme === 'light' ? 'light-' : '';
    await page.goto('http://127.0.0.1:8080');
    await page.locator('html[data-tier]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const capture = async (y, name) => {
      await page.evaluate(top => scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(1600);
      await page.screenshot({ path: new URL(name + '.png', folder).pathname });
    };
    if (viewport.width === 1440) {
      const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (let y = 0; y < end + 600; y += 600)
        await capture(Math.min(end, y), prefix + 'desktop-' + String(Math.min(end, y)).padStart(6, '0'));
      if (scheme === 'dark') for (const [id, name] of [['snapshot', 'story-exit'], ['experience', 'story-experience'], ['projects', 'experience-projects'], ['skills', 'projects-skills'], ['contact', 'beyond-contact']]) {
        const y = await page.locator('#' + id).evaluate(el => scrollY + el.getBoundingClientRect().top - innerHeight / 2);
        await capture(y, name);
      }
    } else {
      for (const el of await page.locator('main section[id]').all()) {
        const y = await el.evaluate(node => scrollY + node.getBoundingClientRect().top - 56);
        await capture(y, 'mobile-' + await el.getAttribute('id'));
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}
