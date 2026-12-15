import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const indexHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const siteConfig = JSON.parse(readFileSync(new URL('../../data/site-config.json', import.meta.url), 'utf8'));

test('loader element validation', () => {
  const loaderMatches = indexHtml.match(/<div class="loader"[^>]*>[\s\S]*?<\/div>/);
  assert.ok(loaderMatches, 'Exactly one loader element exists');
  assert.equal(loaderMatches.length, 1, 'Only one loader element');
  
  const loader = loaderMatches[0];
  assert.ok(loader.includes('hidden'), 'Loader has hidden attribute');
  assert.ok(loader.includes('aria-hidden="true"'), 'Loader has aria-hidden="true"');
  assert.ok(loader.includes(siteConfig.labels.loader.word), 'Loader contains correct word');
  
  const svgMatch = loader.match(/<svg class="loader-line"[^>]*>[\s\S]*?<\/svg>/);
  assert.ok(svgMatch, 'Loader contains svg element');
  const svg = svgMatch[0];
  assert.ok(svg.includes('<path'), 'SVG contains path element');
  const dotMatches = svg.match(/<circle class="loader-dot"/g);
  assert.ok(dotMatches && dotMatches.length === 2, 'SVG contains exactly two loader-dot circles');
});

test('header validation', () => {
  const headerMatch = indexHtml.match(/<header[^>]*id="site-header"[^>]*>[\s\S]*?<\/header>/);
  assert.ok(headerMatch, 'Header has correct id');
  
  const header = headerMatch[0];
  assert.ok(header.includes('<a class="brand" href="#top">'), 'Header contains brand link to #top');
  assert.ok(header.includes(siteConfig.labels.brand), 'Brand contains correct text');
  
  const navMatch = header.match(/<nav[^>]*>[\s\S]*?<\/nav>/);
  assert.ok(navMatch, 'Header contains nav element');
  const nav = navMatch[0];
  
  const navHrefs = siteConfig.labels.nav.map(item => item.href);
  for (let i = 0; i < navHrefs.length; i++) {
    assert.ok(nav.includes(`href="${navHrefs[i]}"`), `Nav contains href ${navHrefs[i]}`);
  }
  
  // Check that each nav href has matching id in page
  for (const href of navHrefs) {
    if (href === '#top') continue;
    const idMatch = indexHtml.match(new RegExp(`id="${href.substring(1)}"`));
    assert.ok(idMatch, `Page contains id matching nav href ${href}`);
  }
});

test('nav icon links validation', () => {
  const iconLinks = indexHtml.match(/<a class="nav-icon-link"[^>]*href="(https:\/\/linkedin\.com\/[^"]*)"[^>]*>[\s\S]*?<\/a>/g);
  assert.ok(iconLinks && iconLinks.length === 1, 'Exactly one LinkedIn link');
  
  const githubLink = indexHtml.match(/<a class="nav-icon-link"[^>]*href="(https:\/\/github\.com\/[^"]*)"[^>]*>[\s\S]*?<\/a>/g);
  assert.ok(githubLink && githubLink.length === 1, 'Exactly one GitHub link');
  
  const mailtoLink = indexHtml.match(/<a class="nav-icon-link"[^>]*href="(mailto:[^"]*)"[^>]*>[\s\S]*?<\/a>/g);
  assert.ok(mailtoLink && mailtoLink.length === 1, 'Exactly one mailto link');
  
  // Check aria-labels are non-empty
  const allLinks = [...iconLinks, ...githubLink, ...mailtoLink];
  for (const link of allLinks) {
    assert.ok(link.includes('aria-label="'), 'Each icon link has aria-label');
  }
});

test('section data-ground attributes', () => {
  const sections = indexHtml.match(/<section[^>]*>/g);
  assert.ok(sections, 'Page contains section elements');
  
  let firstSection = true;
  for (const section of sections) {
    const groundMatch = section.match(/data-ground="([^"]*)"/);
    assert.ok(groundMatch, 'Each section has data-ground attribute');
    const groundValue = groundMatch[1];
    assert.ok(groundValue === 'light' || groundValue === 'dark', 'data-ground is either light or dark');
    
    if (firstSection) {
      assert.equal(groundValue, 'light', 'First section has data-ground="light"');
      firstSection = false;
    }
  }
});

test('no forbidden classes or references', () => {
  const forbiddenClasses = ['journey', 'chapters', 'snapshot', 'flow-field', 'scene--corridor'];
  for (const className of forbiddenClasses) {
    assert.ok(!indexHtml.includes(`class="${className}"`) && !indexHtml.includes(`class=" ${className}"`), 
      `No element has forbidden class ${className}`);
  }
  
  assert.ok(!indexHtml.includes('hero-pcb-dots'), 'No hero-pcb-dots reference remains');
});
