// Section refinements after the hero redesign: field tags and role chips tie each
// card to the hero's disciplines, and the closing ornament is the real card's copper.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateResume, validateConfig, DISCIPLINES, resolveEvidence } from '../../scripts/validate-content.mjs';
import { escapeHtml } from '../../js/render.js';

const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
const resume = JSON.parse(read('data/resume.json'));
const config = JSON.parse(read('data/site-config.json'));
const html = read('index.html');
const clone = (o) => JSON.parse(JSON.stringify(o));
const card = (id) => html.slice(html.indexOf(`id="${id}"`), html.indexOf('</article>', html.indexOf(`id="${id}"`)));

test('every role and featured project carries a field tag from the hero\'s disciplines', () => {
  const ids = [...resume.experience, ...resume.projects].map((e) => e.id);
  assert.deepEqual(Object.keys(config.fields.items).sort(), [...ids].sort());
  for (const [id, fields] of Object.entries(config.fields.items)) for (const f of fields) assert.ok(DISCIPLINES.includes(f), `${id}: ${f}`);
  for (const e of resume.experience) {
    const c = card(`role-${e.id}`);
    for (const f of config.fields.items[e.id]) assert.ok(c.includes(`<li>${f}</li>`), `${e.id}: ${f}`);
  }
  for (const p of resume.projects) {
    const c = card(`project-${p.id}`);
    for (const f of config.fields.items[p.id]) assert.ok(c.includes(`<li>${f}</li>`), `${p.id}: ${f}`);
  }
});

test('headings come before their field tags, so screen readers reach the heading first', () => {
  for (const m of html.matchAll(/<div class="titled">([\s\S]*?)<\/div>/g)) {
    assert.match(m[1], /^<h[34][^>]*>[\s\S]*?<\/h[34]><ul class="field-tags" aria-label="Fields">/);
  }
  assert.equal((html.match(/<div class="titled">/g) || []).length, resume.experience.length + resume.projects.length + JSON.parse(read('data/github-projects.json')).items.length);
});

test('role chips cite a bullet of the same role that names them, and show on that card', () => {
  for (const [id, chips] of Object.entries(resume.experienceChips)) {
    const c = card(`role-${id}`);
    for (const chip of chips) {
      assert.ok(chip.evidenceRef.startsWith(`experience.${id}.`));
      assert.ok(resolveEvidence(resume, chip.evidenceRef).includes(chip.label.split('/')[0]), chip.label);
      assert.ok(c.includes(`<li>${chip.label}</li>`), `${id}: ${chip.label}`);
    }
  }
  const r1 = clone(resume); r1.experienceChips.radicubs.push({ label: 'Rust', evidenceRef: 'experience.radicubs.b1' });
  assert.ok(validateResume(r1).some((e) => /not named in its evidence/.test(e)));
  const r2 = clone(resume); r2.experienceChips.vantashala.push({ label: 'Pine Script', evidenceRef: 'experience.quant-research.b1' });
  assert.ok(validateResume(r2).some((e) => /lacks experience evidence/.test(e)));
  const c1 = clone(config); c1.fields.items.vedam = ['Fashion'];
  assert.ok(validateConfig(c1).some((e) => /fields\.items\.vedam/.test(e)));
});

test('contact is plain: no scene, canvas, closing art or animated extras', () => {
  const c = html.slice(html.indexOf('id="contact"'), html.indexOf('</main>'));
  assert.ok(c.includes('class="contact-panel"'));
  assert.doesNotMatch(c, /<canvas|data-scene|class="scene|contact-art|closing-art|<svg class="art|<animate|<video/);
  assert.doesNotMatch(html, /closing-jali|Line art and 3D are original illustrations/);
  assert.doesNotMatch(html, /#glyph-arch"/);
});

test('there is no footer; each Beyond photo credits its author, licence and changes', () => {
  assert.doesNotMatch(html, /<footer class="site-footer"|data-motion-control|class="footer-/);
  for (const [id, p] of Object.entries(config.photos.items)) {
    if (!resume.interests.some((i) => i.id === id)) continue;
    const li = html.slice(html.indexOf(`interest--${id}`), html.indexOf('</li>', html.indexOf(`interest--${id}`)));
    assert.ok(li.includes(p.author), `${id}: author`);
    assert.ok(li.includes(`href="${p.licenseUrl}"`) && li.includes(p.license), `${id}: licence`);
    assert.ok(li.includes(config.labels.footer.creditsChanges), `${id}: changes`);
  }
});

test('the TideCast screenshot hides the leaderboard name, now and on recapture', () => {
  const capture = read('scripts/capture-projects.mjs');
  assert.match(capture, /teaser-sub/);
  assert.match(capture, /blur\(5px\)/);
  assert.match(capture, /await s\.redact\?\.\(page\)/);
});

test('project ribbon: one panel per project, in order, AgriLife first, each opening its own details', () => {
  const ribbon = html.slice(html.indexOf('class="pr-ribbon"'), html.indexOf('</ol>', html.indexOf('class="pr-ribbon"')));
  const ids = [...ribbon.matchAll(/aria-controls="project-([\w-]+)-details"/g)].map((m) => m[1]);
  assert.deepEqual(ids, resume.projects.map((p) => p.id));
  assert.equal(ids[0], 'agrilife');
  for (const id of ids) {
    assert.equal(html.split(`id="project-${id}-details"`).length - 1, 1, id);
    assert.equal(html.split(`id="project-${id}"`).length - 1, 1, id);
  }
});

test('every project screen sits in a CRT bezel, with the NFC controls outside the glass', () => {
  for (const p of resume.projects) {
    const c = card(`project-${p.id}`);
    assert.equal(c.split('class="crt-bezel').length - 1, 1, p.id);
    assert.ok(c.includes('class="crt-glass"'), p.id);
  }
  const nfc = card('project-nfc-card');
  const glass = nfc.slice(nfc.indexOf('class="crt-glass"'), nfc.indexOf('class="nfc-controls"'));
  assert.ok(glass.includes('data-nfc-view') && !glass.includes('nfc-controls'));
  assert.ok(nfc.indexOf('class="crt-bezel crt-bezel--flat"') >= 0, 'the NFC viewport is never tilted');
});
