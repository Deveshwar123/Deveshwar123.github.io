// Maintenance generator: data/resume.json + data/site-config.json → index.html.
// The committed index.html is the site; serving it needs no build step.
// Usage: node scripts/generate.mjs           (write index.html)
//        node scripts/generate.mjs --check   (fail if index.html is out of date)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateResume, validateConfig, validateGithub, loadData, scanExclusions } from './validate-content.mjs';
import * as R from '../js/render.js';
import { repoWindow } from './lib/repo-windows.mjs';
import { signatureMarkup } from './lib/signature.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const { resume, config, github } = loadData();
const errors = [...validateResume(resume), ...validateConfig(config), ...validateGithub(github)];
if (errors.length) {
  console.error('✗ refusing to generate; content problems:\n  - ' + errors.join('\n  - '));
  process.exit(1);
}
// The résumé keeps one path, so its links carry a content hash: a new PDF gets a
// new URL and browsers can't keep showing a cached older copy.
const resumeVersion = createHash('sha256').update(readFileSync(join(root, resume.assets.resumePdf.path))).digest('hex').slice(0, 10);
const projectImages = new Set(readdirSync(new URL('../assets/projects/', import.meta.url)));
const d = { resume, config, github, resumeVersion, projectImages, signature: signatureMarkup() };

// --- SVG artwork ------------------------------------------------------------
function parseSvg(rel) {
  const src = read(rel);
  const viewBox = /viewBox="([^"]+)"/.exec(src)[1];
  const inner = src.replace(/^[\s\S]*?<svg[^>]*>\s*/, '').replace(/\s*<\/svg>\s*$/, '');
  return { viewBox, inner };
}
const art = {
  // "More on GitHub": each repo's screenshot or a verbatim README excerpt, in a window.
  repoWindows: Object.fromEntries(github.items.map((p) => [p.id, repoWindow(p)])),
};
const symbols = [];
{
  for (const f of readdirSync(join(root, 'assets/svg/glyphs')).sort()) {
    const g = parseSvg(`assets/svg/glyphs/${f}`);
    symbols.push(`<symbol id="glyph-${f.replace('.svg', '')}" viewBox="${g.viewBox}">${g.inner}</symbol>`);
  }
}

// --- Head -----------------------------------------------------------------------
const THEME_KEY = config.theme.storageKey;
const MOTION_KEY = config.theme.motionStorageKey;
// Runs before first paint: applies the saved theme/motion choice and tolerates
// blocked storage. Its hash is allowed by the Content Security Policy below.
const themeInit = `(function(){var d=document.documentElement,t='system',m='system';d.classList.remove('no-js');d.classList.add('js','nav-collapsible');setTimeout(function(){if(!d.classList.contains('is-enhanced'))d.classList.remove('nav-collapsible')},4000);try{t=localStorage.getItem('${THEME_KEY}')||t;m=localStorage.getItem('${MOTION_KEY}')||m}catch(e){}if(t==='light'||t==='dark')d.setAttribute('data-theme',t);if(m==='reduced')d.setAttribute('data-motion','reduced')})();`;
const importMap = JSON.stringify({
  imports: {
    lenis: './vendor/lenis/lenis.min.mjs',
  },
});
const sha = (s) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;
const csp = [
  "default-src 'self'",
  `script-src 'self' ${sha(themeInit)} ${sha(importMap)}`,
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');
// No upgrade-insecure-requests: every URL is relative (HTTPS on Pages already),
// and WebKit applies it to http://127.0.0.1 previews, breaking local Safari tests.

// The subset of site-config.json the enhancement scripts read (no fetch needed).
const runtimeConfig = {
  theme: config.theme,
  meta: { themeColorDark: config.meta.themeColorDark, themeColorLight: config.meta.themeColorLight },
  labels: {
    pauseMotion: config.labels.pauseMotion,
    contact: config.labels.contact,
    skills: config.labels.skills,
    loader: config.labels.loader,
    hero: config.labels.hero,
  },
  illustrations: config.illustrations,
  motion: config.motion,
};
const M = config.meta;
const absolute = (p) => (M.deployApproved ? new URL(p, M.deployUrl).href : p);
// Hero silhouette: preloaded with the same src/srcset renderHero() emits, so the
// warm-up hits the exact URL the browser picks. Only emitted if the data has it.
const heroArt = config.hero?.image || config.heroImage || config.illustrations?.heroSilhouette || null;
const heroPreload = heroArt?.src
  ? R.html`  <link rel="preload" href="${heroArt.src}" as="image"${heroArt.srcset ? R.html` imagesrcset="${heroArt.srcset}"` : ''}${heroArt.sizes ? R.html` imagesizes="${heroArt.sizes}"` : ''} fetchpriority="high">\n`
  : '';
const head = R.html`<!doctype html>
<html lang="en" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <title>${M.title}</title>
  <meta name="description" content="${M.description}">
  <meta name="author" content="${resume.person.name}">
  <meta name="color-scheme" content="dark light">
  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="${M.themeColorDark}">
  <meta name="theme-color" media="(prefers-color-scheme: light)" content="${M.themeColorLight}">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
${M.deployApproved ? R.html`  <link rel="canonical" href="${M.deployUrl}">\n  <meta property="og:url" content="${M.deployUrl}">\n` : ''}  <meta property="og:type" content="profile">
  <meta property="og:title" content="${M.title}">
  <meta property="og:description" content="${M.description}">
  <meta property="og:image" content="${absolute(M.socialImage)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${M.socialImageAlt}">
  <meta name="twitter:card" content="summary_large_image">
  <script>${R.raw(themeInit)}</script>
  <link rel="preload" href="assets/fonts/outfit-latin-var.woff2" as="font" type="font/woff2" crossorigin>
${heroPreload}  <link rel="stylesheet" href="css/tokens.css">
  <link rel="stylesheet" href="css/base.css">
  <link rel="stylesheet" href="css/sections.css">
  <link rel="stylesheet" href="css/echo.css">
  <link rel="stylesheet" href="css/about.css">
  <link rel="stylesheet" href="css/experience.css">
  <link rel="stylesheet" href="css/projects.css">
  <link rel="stylesheet" href="css/ring.css">
  <link rel="stylesheet" href="css/skills.css">
  <link rel="stylesheet" href="css/ide.css">
  <link rel="stylesheet" href="css/contact.css">
  <script type="importmap">${R.raw(importMap)}</script>
  <script type="module" src="js/main.js"></script>
  <script type="application/ld+json">${R.raw(R.jsonForScript(R.personJsonLd(d)))}</script>
  <script type="application/json" id="site-config">${R.raw(R.jsonForScript(runtimeConfig))}</script>
</head>`;

const body = R.html`
<body>
  <a class="skip-link" href="#main">${config.labels.skipLink}</a>
  <svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false">
${R.raw(symbols.join('\n'))}
  </svg>
${R.renderLoader(d)}
${R.renderHeader(d)}
  <main id="main" tabindex="-1">
${R.renderHero(d)}
${R.renderAbout(d)}
${R.renderExperience(d, art)}
${R.renderProjects(d, art)}
${R.renderSkills(d)}
${R.renderLeadership(d)}
${R.renderBeyond(d)}
${R.renderContact(d, art)}
  </main>
${R.renderFooter(d)}
</body>
</html>
`;

const page = `<!-- Generated by scripts/generate.mjs from data/*.json. Edit the data, then run \`npm run generate\`. -->\n${head}${body}`;

const leaks = scanExclusions(page);
if (leaks.length) {
  console.error('✗ generated page contains excluded content:', leaks);
  process.exit(1);
}

const target = join(root, 'index.html');
if (process.argv.includes('--check')) {
  let current = '';
  try { current = readFileSync(target, 'utf8'); } catch {}
  if (current !== page) {
    console.error('✗ index.html is out of date with data/; run `npm run generate` and commit the result.');
    process.exit(1);
  }
  console.log('✓ index.html matches the data (no drift)');
} else {
  writeFileSync(target, page);
  console.log(`✓ wrote index.html (${(page.length / 1024).toFixed(1)} KB)`);
}
