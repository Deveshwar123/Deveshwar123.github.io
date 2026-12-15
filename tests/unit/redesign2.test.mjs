import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const html = read('index.html');
const resume = JSON.parse(read('data/resume.json'));
const hero = html.slice(html.indexOf('<section class="hero'), html.indexOf('<section class="about'));
const skills = html.slice(html.indexOf('id="skills"'), html.indexOf('</section>', html.indexOf('id="skills"')));

test('hero shows the handwritten name, not a photo', () => {
  assert.ok(hero.includes('<svg class="sig-svg"'));
  assert.ok(hero.includes('class="hero-sign"'));
  assert.ok(!hero.includes('hero-portrait'));
  assert.ok(!hero.includes('hero-silhouette'));
  const h1Count = (hero.match(/<h1/g) || []).length;
  assert.strictEqual(h1Count, 1);
  const h1Text = hero.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1] || '';
  assert.ok(h1Text.includes('Deveshwar Vankeswaram'));
});

test('the signature svg is decorative', () => {
  const svgMatch = hero.match(/<svg class="sig-svg"[^>]*>/);
  assert.ok(svgMatch);
  assert.ok(svgMatch[0].includes('aria-hidden="true"'));
});

test('skills is an editor with one tab per file', () => {
  assert.ok(skills.includes('class="ide-window"'));
  assert.ok(skills.includes('role="tablist"'));

  const tabs = (skills.match(/role="tab"/g) || []).length;
  const tabpanels = (skills.match(/role="tabpanel"/g) || []).length;
  assert.strictEqual(tabs, tabpanels);
  assert.ok(tabs >= 3);

  const tabMatches = [...skills.matchAll(/role="tab" aria-controls="([^"]*)"/g)];
  for (const match of tabMatches) {
    const id = match[1];
    assert.ok(skills.includes(`id="${id}"`));
  }
});

test('every skill and certification is in the editor', () => {
  const escapeHtml = (str) => str.replace(/&/g, '&amp;');
  
  for (const s of [...resume.skills.languages, ...resume.skills.tools]) {
    const label = typeof s === 'string' ? s : s.label;
    assert.ok(skills.includes(escapeHtml(label)));
  }

  for (const c of resume.certifications) {
    assert.ok(skills.includes(escapeHtml(c.label)));
  }
});

test('no tabpanel is hidden in the HTML', () => {
  const tabpanelRegex = /<[^>]*role="tabpanel"[^>]*>/g;
  let match;
  while ((match = tabpanelRegex.exec(skills)) !== null) {
    assert.ok(!match[0].includes(' hidden'));
  }
});

test('one animation loop', () => {
  const files = ['js/about.js','js/experience.js','js/projects-ribbon.js','js/ring.js'];
  for (const file of files) {
    const content = read(file);
    assert.ok(!content.includes('requestAnimationFrame('));
    assert.ok(content.includes("from './clock.js'"));
  }
});

test('clock order', () => {
  const main = read('js/main.js');
  const rafIndex = main.indexOf('lenis.raf(time)');
  const tickIndex = main.indexOf('tick(');
  assert.ok(rafIndex !== -1);
  assert.ok(tickIndex !== -1);
  assert.ok(rafIndex < tickIndex);
});
