// Pure data-to-markup helpers. The maintenance generator (scripts/generate.mjs)
// uses them to write index.html; nothing here touches the DOM, and every
// interpolated value is escaped unless it is explicitly marked raw.

export class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
export const raw = (s) => new Raw(s);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ESC[c]);

function fmt(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(fmt).join('');
  return escapeHtml(v);
}

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += fmt(values[i]) + strings[i + 1];
  return raw(out);
}

export function safeUrl(u) {
  const url = new URL(u);
  if (url.protocol !== 'https:' && url.protocol !== 'mailto:') throw new Error(`Disallowed URL scheme: ${u}`);
  return u;
}

// JSON for <script type="application/json|ld+json">: never lets content close the tag.
export const jsonForScript = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

// Résumé links: versioned by content (see generate.mjs) and downloaded under a readable name.
const resumeHref = (d) => d.resumeVersion ? `${d.resume.assets.resumePdf.path}?v=${d.resumeVersion}` : d.resume.assets.resumePdf.path;
const RESUME_FILE = 'Deveshwar_Vankeswaram_Resume.pdf';
const glyph = (name, cls = 'glyph') => html`<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#glyph-${name}"></use></svg>`;
const time = (display, iso) => (iso ? html`<time datetime="${iso}">${display}</time>` : html`<span>${display}</span>`);
const rangeIso = (r) => (r && r.start && r.end && r.start === r.end ? r.start : null);

function sectionHead(id, { kicker, title }, extraClass = '') {
  return html`
      <header class="section-head${extraClass}">
        <p class="kicker" aria-hidden="true">${kicker}</p>
        <h2 class="section-title" id="${id}-title">${title}</h2>
      </header>`;
}

// A card's heading with its field tags (the hero's disciplines). The heading comes
// first for screen readers; CSS shows the tags above it.
function titled(heading, fields, label) {
  return html`<div class="titled">${heading}${fields?.length ? html`<ul class="field-tags" aria-label="${label}">${fields.map((f) => html`<li>${f}</li>`)}</ul>` : ''}</div>`;
}

// ---------------------------------------------------------------------------

// The four allowed disciplines, as listed in site-config (fall back to the
// distinct discipline names already tagged on cards, in first-seen order).
function disciplineNames(d) {
  const f = d.config.fields;
  return f.all ?? f.list ?? f.disciplines ?? [...new Set(Object.values(f.items ?? {}).flat())];
}

export function renderHeader(d) {
  const L = d.config.labels;
  const C = L.contact;
  const { links } = d.resume;
  const resume = d.resume.assets.resumePdf;
  return html`
  <header class="site-header" id="site-header" data-ground="light">
    <div class="header-inner">
      <a class="brand" href="#top">${L.brand}<span class="brand-dot" aria-hidden="true"></span></a>
      <nav class="nav-pill" aria-label="${L.primaryNav}">
        <ul class="nav-links" id="nav-links">
${L.nav.map((n) => html`          <li><a class="nav-link" href="${n.href}">${n.label}</a></li>\n`)}        </ul>
      </nav>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-links">${L.menu}</button>
      <ul class="nav-icons">
        <li><a class="nav-icon-link" href="${safeUrl(links.linkedin.url)}" aria-label="${C.linkedin}">${glyph('linkedin', 'glyph nav-icon')}</a></li>
        <li><a class="nav-icon-link" href="${safeUrl(links.github.url)}" aria-label="${C.github}">${glyph('github', 'glyph nav-icon')}</a></li>
        <li><a class="nav-icon-link" href="${safeUrl('mailto:' + links.email)}" aria-label="${C.emailLabel}">${glyph('mail', 'glyph nav-icon')}</a></li>
        ${resume.approved ? html`<li><a class="nav-icon-link" href="${resumeHref(d)}" type="application/pdf" download="${RESUME_FILE}" aria-label="${L.hero.resume}">${glyph('download', 'glyph nav-icon')}</a></li>` : ''}
      </ul>
      <button class="pause-toggle" type="button" aria-pressed="false" hidden>${glyph('pause')}<span class="pause-label">${L.pauseMotion}</span></button>
    </div>
  </header>`;
}

// Intro curtain. Ships hidden and inert; the motion code reveals it, so no-JS
// and reduced-motion visitors never see it.
export function renderLoader(d) {
  const W = d.config.labels.loader.word;
  return html`
  <div class="loader" aria-hidden="true" hidden>
    <div class="loader-mark">
      <span class="loader-word">${W}</span>
      <svg class="loader-line" viewBox="0 0 600 300" aria-hidden="true" focusable="false">
        <path class="loader-path" d="M300 262 C236 268 170 266 120 250 C70 234 38 208 36 170 C34 132 32 104 44 80 C58 54 96 44 150 38 C200 32 250 28 300 30 C352 32 404 32 452 40 C506 49 542 60 560 86 C576 110 574 148 566 176 C556 208 528 238 480 252 C424 268 360 256 300 262 Z"></path>
        <circle class="loader-dot" cx="294" cy="262" r="4"></circle>
        <circle class="loader-dot" cx="306" cy="262" r="4"></circle>
      </svg>
    </div>
  </div>`;
}

export function renderAbout(d) {
  const A = d.config.labels.about;
  const H = d.config.labels.hero;
  const { person } = d.resume;
  const edu = d.resume.education[0] ?? {};
  const resume = d.resume.assets.resumePdf;
  const contactNav = (d.config.labels.nav ?? []).find((n) => n.href === '#contact');
  const contactLabel = contactNav ? contactNav.label : 'Contact';
  return html`
    <section class="about" id="about" data-ground="dark" aria-labelledby="about-title">
      <div class="about-pin">
        <div class="about-art" aria-hidden="true"></div>
        <div class="about-card" aria-hidden="true">
          <span class="about-card-label">ABOUT<br>ME</span>
          <div class="about-beam"></div>
          <img class="about-figure" src="assets/photos/hero-silhouette-800.webp" alt="" width="800" height="807" loading="lazy" decoding="async">
        </div>
        <div class="about-inner">
          <p class="kicker" aria-hidden="true">${A.kicker}</p>
          <h2 class="section-title about-title visually-hidden" id="about-title">${A.title}</h2>
          <p class="about-bio">${person.heroSubtitle}</p>
          <dl class="about-facts">
            ${edu.degree ? html`<div class="about-fact"><dt>${H.majorTerm}</dt><dd>${edu.minor ? html`${edu.degree}, ${edu.minor}` : edu.degree}</dd></div>` : ''}
            ${edu.institution ? html`<div class="about-fact"><dt>${H.universityTerm}</dt><dd>${edu.institution}${edu.location ? html`, <span class="about-location">${edu.location}</span>` : ''}</dd></div>` : ''}
            ${edu.gpa ? html`<div class="about-fact"><dt>${H.gpaTerm}</dt><dd>${edu.gpa}</dd></div>` : ''}
          </dl>
          ${edu.graduateProgram ? html`<p class="about-grad">${edu.graduateProgram}</p>` : ''}
          ${edu.dateDisplay ? html`<p class="about-dates meta">${time(edu.dateDisplay, edu.dateRange?.end)}</p>` : ''}
          ${edu.honors?.length ? html`<ul class="about-honors meta">${edu.honors.map((h) => html`<li>${h}</li>`)}</ul>` : ''}
          <ul class="about-stats">
${(d.resume.snapshot ?? []).map((s, i) => html`            <li class="about-stat"><span class="about-stat-index meta">${String(i + 1).padStart(2, '0')}</span> <span class="about-stat-value">${s.value}</span> <span class="about-stat-label">${s.label}</span></li>\n`)}          </ul>
          <div class="about-actions">
            ${resume.approved ? html`<a class="button button--about-resume" href="${resumeHref(d)}" type="application/pdf" download="${RESUME_FILE}">${H.resume}</a>` : ''}
            <a class="button button--about-contact" href="#contact">${contactLabel}</a>
          </div>
        </div>
      </div>
    </section>`;
}

export function renderHero(d) {
  const { person } = d.resume;
  const H = d.config.labels.hero;
  const L = d.config.labels;
  return html`
    <section class="hero" id="top" data-ground="light" aria-labelledby="hero-name">
      <h1 id="hero-name" class="visually-hidden">${person.name}</h1>
      <div class="hero-stage">
      <p class="visually-hidden">${H.headline.join(' ')}</p>
      <p class="hero-headline" aria-hidden="true">${H.headline.map((line, i) => html`<span class="hero-line hero-line--${i + 1}">${line}</span>`)}</p>
      <div class="hero-sign">${raw(d.signature)}<p class="hero-name-cycle" aria-hidden="true">${person.name.split(' ').map((w) => html`<span>${w}</span>`)}</p></div>
      <div class="hero-meta hero-meta--left">
        <p class="hero-role">${H.roleLine}</p>
        <a class="hero-scroll" href="#about" aria-label="${H.scrollLabel}">${glyph('arrow-down', 'glyph hero-scroll-glyph')}<span class="visually-hidden">${H.seeWork}</span></a>
      </div>
      <div class="hero-meta hero-meta--right">
        <p class="hero-statement">${person.heroSubtitle}</p>
        <ul class="hero-fields" aria-label="${L.fields}">
${disciplineNames(d).map((f) => html`          <li>${f}</li>\n`)}        </ul>
      </div>
      <nav class="hero-projects visually-hidden" aria-labelledby="hero-projects-label">
        <p class="hero-projects-label" id="hero-projects-label">${H.projectsLabel}</p>
        <ul>
${d.resume.projects.map((p) => html`          <li><a href="#project-${p.id}">${p.title}</a></li>\n`)}        </ul>
      </nav>
      </div>
    </section>`;
}

function ghostYear(item) {
  const all = String(item.dateDisplay || '').match(/\b(20\d\d|19\d\d)\b/g);
  if (all && all.length) return all[all.length - 1];
  if (item.dateRange?.end && item.dateRange.end !== 'present') return item.dateRange.end.slice(0, 4);
  if (item.dateRange?.start) return item.dateRange.start.slice(0, 4);
  return '';
}

export function renderExperience(d, art) {
  const S = d.config.labels.sections;
  const F = d.config.fields.items;
  const L = d.config.labels;

  const items = [
    ...d.resume.experience.map((e) => ({ ...e, isLeadership: false })),
    ...d.resume.leadership.map((l) => ({ ...l, isLeadership: true })),
  ];

  return html`
    <section class="section experience" id="experience" data-ground="dark" aria-labelledby="experience-title" data-vars="--xp-n: ${items.length};">
      <header class="section-head">
        <p class="kicker" aria-hidden="true">${S.experience.kicker}</p>
        <h2 class="section-title" id="experience-title">${S.experience.title}</h2>
      </header>
      <div class="xp-pin">
        <p class="xp-count" aria-hidden="true"><span class="xp-count-now">01</span> / ${String(items.length).padStart(2, '0')}</p>
        <nav class="xp-index" aria-label="${L.experienceJump || 'Jump to a role'}">
          <ol>
${items.map((item, idx) => html`            <li><a href="#${item.isLeadership ? `activity-${item.id}` : `role-${item.id}`}" data-xp-jump="${idx}"${idx === 0 ? raw(' aria-current="true"') : ''}>${L.experienceShort?.[item.id] || item.organization}</a></li>
`)}          </ol>
        </nav>
        <div class="xp-track">
${items.map((item, idx) => {
  const idAttr = item.isLeadership ? `activity-${item.id}` : `role-${item.id}`;
  const titleId = `${idAttr}-title`;
  const fields = F[item.id] ?? [];
  const bullets = item.bullets && item.bullets.length ? item.bullets : (item.description ? [{ text: item.description }] : []);
  const chips = d.resume.experienceChips?.[item.id] ?? item.chips ?? [];
  const year = ghostYear(item);
  // one short word that fits on screen (configured), else the acronym in brackets, else the first word
  const ghostText = L.experienceGhost?.[item.id] || (item.organization.match(/\(([A-Z]{2,})\)/)?.[1]) || item.organization.split(/[\s,]+/)[0].toUpperCase();

  return html`          <article class="xp-panel${item.isLeadership ? ' activity' : ' role'}${idx === 0 ? ' is-current' : ''}" id="${idAttr}" aria-labelledby="${titleId}" data-vars="--xp-index: ${idx};">
            <div class="xp-ghost" aria-hidden="true" data-ghost="${ghostText}" data-vars="--ghost-len: ${ghostText.length};"></div>
            <div class="xp-body">
              ${fields.length ? titled(html`<h3 class="xp-role-title" data-text="${item.role}" id="${titleId}">${item.role}</h3>`, fields, L.fields) : html`<h3 class="xp-role-title" data-text="${item.role}" id="${titleId}">${item.role}</h3>`}
              <p class="xp-meta-line">${item.isLeadership ? html`<span class="xp-tag">${S.leadership.title}</span><span class="xp-sep" aria-hidden="true"> · </span>` : ''}<span class="xp-dates">${time(item.dateDisplay, rangeIso(item.dateRange))}</span></p>
              <p class="xp-org-loc">
                ${item.glyph ? glyph(item.glyph, 'glyph activity-glyph xp-org-glyph') : ''}
                <span class="xp-org">${item.organization}</span>${item.location ? html`<span class="xp-sep" aria-hidden="true"> · </span><span class="xp-loc">${item.location}</span>` : ''}
              </p>
              ${bullets.length ? html`<div class="xp-milestones">
${bullets.map((b, i) => html`                <div class="xp-milestone">
                  <span class="xp-milestone-label">MILESTONE ${String(i + 1).padStart(2, '0')}</span>
                  <p class="xp-milestone-text">${b.text}</p>
                </div>\n`)}              </div>` : ''}
              ${chips.length ? html`<ul class="chips xp-chips" aria-label="${L.project?.chipsLabel || 'Technologies used'}">${chips.map((c) => html`<li>${c.label ?? c}</li>`)}</ul>` : ''}
            </div>
          </article>\n`;
})}        </div>
      </div>
    </section>`;
}

function projectActions(p, L) {
  const actions = [];
  if (p.liveUrl) actions.push(html`<a class="button button--small" href="${safeUrl(p.liveUrl)}"><span class="visually-hidden">${p.title} </span>${L.live}${glyph('external')}</a>`);
  if (p.codeUrl) {
    const label = p.id === 'nfc-card' ? L.hardware : L.code;
    actions.push(html`<a class="button button--small" href="${safeUrl(p.codeUrl)}"><span class="visually-hidden">${p.title} </span>${label}${glyph('external')}</a>`);
  }
  return actions.length ? html`<p class="project-actions">${actions}</p>` : '';
}

// Real screenshots of a live project in CSS-drawn laptop and phone frames.
function devices(id) {
  return html`<div class="devices" aria-hidden="true">
              <div class="laptop"><div class="laptop-screen"><img src="assets/projects/${id}-desktop.webp" width="1280" height="800" alt="" loading="lazy" decoding="async" fetchpriority="low"></div><div class="laptop-base"></div></div>
              <div class="phone"><div class="phone-screen"><img src="assets/projects/${id}-phone.webp" width="390" height="844" alt="" loading="lazy" decoding="async" fetchpriority="low"></div></div>
            </div>`;
}

// A charcoal bezel and glass around a project's media. Controls stay outside.
function crt(inner, flat = false) {
  return html`<div class="crt-bezel${flat ? ' crt-bezel--flat' : ''}"><div class="crt-glass">${inner}</div></div>`;
}

function projectWorld(p, d, art) {
  const W = d.config.illustrations.projects[p.id];
  const N = d.config.illustrations.projects['nfc-card'];
  if (p.id === 'tidecast') {
    return html`
          <figure class="project-world world-tidecast">
            ${crt(html`<div class="world-art">${devices('tidecast')}</div>`)}
            <div class="pipeline">
              <p class="pipeline-label">${W.modeLabel}</p>
              <ol class="pipeline-steps">
${W.steps.map((s, i) => html`                <li class="pipeline-step" data-step="${i}">${s}</li>\n`)}              </ol>
            </div>
            <figcaption class="world-caption">${W.description}</figcaption>
          </figure>`;
  }
  if (p.id === 'agrilife') {
    return html`
          <figure class="project-world world-agrilife">
            ${crt(html`<div class="world-art">${devices('agrilife')}</div>`)}
            <figcaption class="world-caption">${W.description}</figcaption>
          </figure>`;
  }
  if (p.id === 'vedam') {
    return html`
          <figure class="project-world world-vedam">
            ${crt(html`<div class="world-art vedam-art">${devices('vedam')}</div>`)}
            <figcaption class="world-caption">${W.description}</figcaption>
          </figure>`;
  }
  if (p.id === 'receipts') {
    return html`
          <figure class="project-world world-receipts">
            ${crt(html`<div class="world-art">${devices('receipts')}</div>`)}
            <figcaption class="world-caption">${W.description}</figcaption>
          </figure>`;
  }
  return html`
          <figure class="project-world world-nfc">
            ${crt(html`<div class="world-art nfc-view" data-nfc-view>
              ${raw(art.nfcStill)}
            </div>`, true)}
            <div class="nfc-controls" role="group" aria-label="${N.controlsLabel}" hidden>
              <button type="button" class="icon-button" data-nfc="left">${glyph('rotate-left')}<span>${N.rotateLeft}</span></button>
              <button type="button" class="icon-button" data-nfc="right">${glyph('rotate-right')}<span>${N.rotateRight}</span></button>
              <button type="button" class="icon-button" data-nfc="reset">${glyph('reset')}<span>${N.reset}</span></button>
              <button type="button" class="icon-button nfc-field-toggle" data-nfc="field" aria-pressed="false">${glyph('field')}<span>${N.fieldToggle}</span></button>
            </div>
            <p class="nfc-field-note" hidden>${N.hotspot}</p>
            <p class="visually-hidden nfc-status" role="status" aria-live="polite"></p>
            <figcaption class="world-caption">${W.description}</figcaption>
          </figure>`;
}

export function renderProjects(d, art) {
  const S = d.config.labels.sections;
  const L = d.config.labels.project;
  const kickerText = S.projects.kicker ?? S.projects.title;
  return html`
    <section class="section projects" id="projects" data-ground="light" aria-labelledby="projects-title">
      <header class="pr-head">
        <p class="pr-kicker" aria-hidden="true" data-text="${kickerText}"></p>
        <h2 class="section-title visually-hidden" id="projects-title">${S.projects.title}</h2>
      </header>
      <div class="pr-scroll">
      <div class="pr-pin">
        <div class="pr-stage">
          <ol class="pr-ribbon">
${d.resume.projects.map((p, i) => html`            <li class="pr-panel" data-index="${i}">
              <button class="pr-open" type="button" aria-controls="project-${p.id}-details" aria-expanded="false">
                <div class="pr-frame">
                  ${d.projectImages?.has(`${p.id}-desktop.webp`) ? html`<img class="pr-thumb" src="assets/projects/${p.id}-desktop.webp" width="1280" height="800" alt="${p.title}" loading="lazy" decoding="async">` : html`<span class="pr-thumb pr-thumb-text" aria-hidden="true">${p.title}</span>`}
                </div>
                <p class="pr-caption">
                  <span class="pr-caption-title">${p.title}</span>
                  <span class="pr-caption-meta">${p.role} · ${p.dateDisplay}</span>
                  <span class="pr-caption-counter">${String(i + 1).padStart(2, '0')} / ${String(d.resume.projects.length).padStart(2, '0')}</span>
                </p>
              </button>
            </li>\n`)}          </ol>
        </div>
      </div>
      </div>
      <div class="pr-details">
${d.resume.projects.map((p) => html`        <div class="pr-detail" id="project-${p.id}-details">
          <div class="pr-sheet">
            <button class="pr-close" type="button" aria-label="Close details">
              <svg class="glyph" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
            <article class="project project--${p.id}" id="project-${p.id}" aria-labelledby="project-${p.id}-title">
              <div class="project-text">
                ${titled(html`<h3 class="project-title" id="project-${p.id}-title">${p.title}</h3>`, d.config.fields.items[p.id], d.config.labels.fields)}
                ${p.award
                  ? html`<p class="project-award">${glyph('trophy')}<span>${p.role}</span></p>
                <p class="meta">${time(p.dateDisplay, rangeIso(p.dateRange))}</p>`
                  : html`<p class="meta"><span>${p.role}</span> · ${time(p.dateDisplay, rangeIso(p.dateRange))}</p>`}
                <ul class="bullets">
${p.bullets.map((b) => html`                  <li>${b.text}</li>\n`)}                </ul>
                <ul class="chips" aria-label="${L.chipsLabel}">
${(d.resume.projectChips[p.id] ?? []).map((c) => html`                  <li>${c.label}</li>\n`)}                </ul>
                ${projectActions(p, L)}
              </div>
${projectWorld(p, d, art)}
            </article>
          </div>
        </div>\n`)}      </div>
${renderMoreProjects(d, art)}
    </section>`;
}

// "More on GitHub": the works ring.
function renderMoreProjects(d, art) {
  const M = d.config.labels.more;
  const L = d.config.labels.project;
  return html`
      <div class="more" id="more-on-github" data-ground="light" aria-labelledby="more-title" data-vars="--n: ${d.github.items.length};">
        <div class="ring-pin">
          <div class="ring-stage">
            <h2 class="ring-centre" id="more-title">${M.title}</h2>
            <ul class="ring">
${d.github.items.map((p, idx) => html`              <li class="ring-card" data-vars="--i: ${idx};">
                <article class="repo repo--${p.picture.kind}" id="repo-${p.id}" aria-labelledby="repo-${p.id}-title">
                  <div class="repo-stage" aria-hidden="true">
                    ${raw(art.repoWindows[p.id])}
                  </div>
                  <div class="repo-body">
                    ${titled(html`<h3 class="repo-title" id="repo-${p.id}-title">${p.title}</h3>`, p.disciplines, d.config.labels.fields)}
                    <p class="repo-summary">${p.summary.text}</p>
                    <ul class="repo-points">
${p.points.map((b) => html`                      <li>${b.text}</li>\n`)}                    </ul>
                    <ul class="chips" aria-label="${L.chipsLabel}">${p.stack.map((s) => html`<li>${s}</li>`)}</ul>
                    <p class="repo-actions project-actions">
                      <a class="button button--small repo-link" href="${p.repo}"><span class="visually-hidden">${p.title} </span>Source code${glyph('external')}</a>
                      ${(p.liveUrl || p.live) ? html`\n                      <a class="button button--small repo-link" href="${safeUrl(p.liveUrl || p.live)}"><span class="visually-hidden">${p.title} </span>Live site${glyph('external')}</a>` : ''}
                    </p>
                  </div>
                </article>
              </li>\n`)}            </ul>
          </div>
          <ol class="ring-index" aria-label="${M.title}">
${d.github.items.map((p, idx) => html`            <li data-index="${idx}"><a href="#repo-${p.id}">${p.title}</a></li>\n`)}          </ol>
          <p class="ring-hint" aria-hidden="true">SCROLL OR DRAG TO CYCLE</p>
        </div>
      </div>`;
}

function entityName(d, id) {
  const e = [...d.resume.experience, ...d.resume.projects, ...d.resume.leadership].find((x) => x.id === id);
  return e.title ?? e.organization;
}
function entityAnchor(d, id) {
  if (d.resume.experience.some((e) => e.id === id)) return `#role-${id}`;
  if (d.resume.projects.some((e) => e.id === id)) return `#project-${id}`;
  return `#activity-${id}`;
}

export function skillGraphData(d) {
  const skills = [
    ...d.resume.skills.languages.map((s) => ({ ...s, group: 'languages' })),
    ...d.resume.skills.tools.map((s) => ({ ...s, group: 'tools' })),
  ];
  const entityIds = [...new Set(d.resume.skillRelations.map((r) => r.entityId))];
  const order = [...d.resume.experience, ...d.resume.projects, ...d.resume.leadership].map((e) => e.id);
  entityIds.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return {
    skills: skills.map(({ id, label, group }) => ({ id, label, group })),
    entities: entityIds.map((id) => ({ id, label: entityName(d, id), href: entityAnchor(d, id) })),
    relations: d.resume.skillRelations.map(({ skillId, entityId, evidenceRef }) => ({ skillId, entityId, evidenceRef })),
  };
}

export function renderSkills(d) {
  const S = d.config.labels.sections;
  const languages = d.resume.skills?.languages ?? [];
  const tools = d.resume.skills?.tools ?? [];
  const certifications = d.resume.certifications ?? [];

  const langLines = [
    html`<span class="tok-kw">LANGUAGES</span> = [`,
    ...languages.map((l) => html`    <span class="tok-str">&quot;${l.label}&quot;</span>,`),
    html`]`,
  ];

  const toolLines = [
    html`{`,
    html`  <span class="tok-key">&quot;tools&quot;</span>: [`,
    ...tools.map((t, i) => html`    <span class="tok-str">&quot;${t.label}&quot;</span>${i < tools.length - 1 ? ',' : ''}`),
    html`  ]`,
    html`}`,
  ];

  const certLines = [
    html`<span class="tok-kw">#</span> <span class="tok-key">Certifications</span>`,
    ...certifications.map((c) => {
      const meta = [c.issuer, c.date].filter(Boolean).join(' · ');
      return html`- <span class="tok-str">${c.label}</span>${meta ? html` — <span class="tok-com">${meta}</span>` : ''}`;
    }),
  ];

  return html`
    <section class="section skills" id="skills" data-ground="dark" aria-labelledby="skills-title">
      <h2 class="section-title skills-title" id="skills-title">${S.skills.title}</h2>
      <div class="ide-window">
        <div class="ide-chrome">
          <div class="ide-traffic" aria-hidden="true">
            <span class="ide-dot ide-dot--close"></span>
            <span class="ide-dot ide-dot--min"></span>
            <span class="ide-dot ide-dot--max"></span>
          </div>
          <div class="ide-chrome-title">deveshwar — skills</div>
          <div class="ide-chrome-spacer" aria-hidden="true"></div>
        </div>
        <div class="ide-body">
          <nav class="ide-nav" aria-label="Skills file tree">
            <div class="ide-nav-header">EXPLORER</div>
            <div class="ide-tree">
              <div class="ide-folder">
                <span class="ide-folder-chevron" aria-hidden="true">▾</span>
                <span class="ide-folder-name">skills/</span>
              </div>
              <ul class="ide-tree-files" role="list">
                <li>
                  <button type="button" class="ide-tree-file is-active" data-index="0" aria-controls="ide-panel-0" aria-current="true">
                    <span class="ide-badge ide-badge--py" aria-hidden="true">py</span>
                    <span class="ide-file-name">languages.py</span>
                  </button>
                </li>
                <li>
                  <button type="button" class="ide-tree-file" data-index="1" aria-controls="ide-panel-1" aria-current="false">
                    <span class="ide-badge ide-badge--json" aria-hidden="true">{}</span>
                    <span class="ide-file-name">tools.json</span>
                  </button>
                </li>
                <li>
                  <button type="button" class="ide-tree-file" data-index="2" aria-controls="ide-panel-2" aria-current="false">
                    <span class="ide-badge ide-badge--md" aria-hidden="true">md</span>
                    <span class="ide-file-name">certifications.md</span>
                  </button>
                </li>
              </ul>
            </div>
          </nav>
          <div class="ide-main">
            <div class="ide-tabbar" role="tablist" aria-label="Skill files">
              <button type="button" class="ide-tab is-active" role="tab" id="ide-tab-0" aria-controls="ide-panel-0" aria-selected="true" tabindex="0">
                <span class="ide-tab-name">languages.py</span>
              </button>
              <button type="button" class="ide-tab" role="tab" id="ide-tab-1" aria-controls="ide-panel-1" aria-selected="false" tabindex="-1">
                <span class="ide-tab-name">tools.json</span>
              </button>
              <button type="button" class="ide-tab" role="tab" id="ide-tab-2" aria-controls="ide-panel-2" aria-selected="false" tabindex="-1">
                <span class="ide-tab-name">certifications.md</span>
              </button>
            </div>
            <div class="ide-editor">
              <div class="ide-panel" role="tabpanel" id="ide-panel-0" aria-labelledby="ide-tab-0" tabindex="0">
                <ol class="ide-lines">
${langLines.map((line) => html`                  <li>${line}</li>\n`)}                </ol>
              </div>
              <div class="ide-panel" role="tabpanel" id="ide-panel-1" aria-labelledby="ide-tab-1" tabindex="0">
                <ol class="ide-lines">
${toolLines.map((line) => html`                  <li>${line}</li>\n`)}                </ol>
              </div>
              <div class="ide-panel" role="tabpanel" id="ide-panel-2" aria-labelledby="ide-tab-2" tabindex="0">
                <ol class="ide-lines">
${certLines.map((line) => html`                  <li>${line}</li>\n`)}                </ol>
              </div>
            </div>
          </div>
        </div>
        <footer class="ide-statusbar">
          <span class="ide-status-item">Ln 1, Col 1</span>
          <span class="ide-status-sep" aria-hidden="true">·</span>
          <span class="ide-status-item">UTF-8</span>
          <span class="ide-status-sep" aria-hidden="true">·</span>
          <span class="ide-status-item ide-status-lang">Python</span>
        </footer>
      </div>
    </section>`;
}

export function renderLeadership() {
  // Leadership entries are panels in the Experience scroll (renderExperience); keep the old anchor.
  return html`
    <span id="leadership" class="anchor" aria-hidden="true"></span>`;
}

// Responsive photo markup for a credited image processed into assets/photos/.
function photo(id, item, { sizes, alt = '', cls }) {
  const [aw, ah] = item.aspect;
  const [big, small] = aw > ah ? [1600, 800] : [720, 420];
  return html`<img class="${cls}" src="assets/photos/${id}-${big}.webp" srcset="assets/photos/${id}-${small}.webp ${small}w, assets/photos/${id}-${big}.webp ${big}w" sizes="${sizes}" width="${big}" height="${Math.round((big * ah) / aw)}" alt="${alt}" loading="lazy" decoding="async" fetchpriority="low">`;
}

export function renderBeyond(d) {
  const S = d.config.labels.sections;
  const P = d.config.photos.items;
  return html`
    <section class="section beyond" id="beyond" data-ground="dark" aria-labelledby="beyond-title">
      ${sectionHead('beyond', S.beyond)}
      <ul class="interests">
${d.resume.interests.map((i) => html`        <li class="interest interest--${i.id}">
          ${P[i.id] ? html`<div class="interest-photo interest-frame">${photo(i.id, P[i.id], { sizes: '(min-width: 860px) 600px, 90vw', cls: 'interest-img' })}</div>` : ''}
          <div class="interest-meta">
            <span class="interest-text">${glyph(i.glyph, 'glyph interest-glyph')}<span class="interest-label">${i.label}</span></span>
            ${P[i.id] ? html`<span class="interest-credit">Photo: <a href="${safeUrl(P[i.id].source)}" target="_blank" rel="noopener noreferrer">${P[i.id].author}</a>, <a href="${safeUrl(P[i.id].licenseUrl)}" target="_blank" rel="noopener noreferrer">${P[i.id].license}</a> (${d.config.labels.footer.creditsChanges})</span>` : ''}
          </div>
        </li>\n`)}      </ul>
    </section>`;
}

export function renderContact(d, art) {
  const S = d.config.labels.sections.contact;
  const C = d.config.labels.contact;
  const { links } = d.resume;
  const resume = d.resume.assets.resumePdf;
  const bigTitle = d.config.labels.contact?.big ?? "LET'S TALK";
  return html`
    <section class="section contact" id="contact" data-ground="dark" aria-labelledby="contact-title">
      <div class="contact-panel">
        <header class="contact-head">
          <p class="kicker" aria-hidden="true">${S.kicker}</p>
          <h2 class="contact-big-title" id="contact-title">${bigTitle}</h2>
          <p class="contact-subtitle">${S.title}</p>
        </header>
        <div class="contact-actions">
          <a class="contact-pill contact-pill--primary" href="${safeUrl('mailto:' + links.email)}">${C.contactMe ?? 'CONTACT ME'}</a>
          <a class="contact-pill contact-pill--outline" href="${safeUrl(links.linkedin.url)}" target="_blank" rel="noopener noreferrer">${C.linkedin}</a>
          <a class="contact-pill contact-pill--outline" href="${safeUrl(links.github.url)}" target="_blank" rel="noopener noreferrer">${C.github}</a>
          <a class="contact-pill contact-pill--outline" href="${safeUrl('mailto:' + links.email)}">${C.emailLabel ?? 'EMAIL'}</a>
          ${resume.approved ? html`<a class="contact-pill contact-pill--outline" href="${resumeHref(d)}" type="application/pdf" download="${RESUME_FILE}"><span class="contact-link-kind">${d.config.labels.hero.resume}</span></a>` : ''}
          <button class="button copy-email" type="button" data-email="${links.email}" hidden><span class="copy-icon">${glyph('copy')}${glyph('check', 'glyph glyph-check')}</span><span class="copy-label">${C.copy}</span></button>
          <span class="copy-status" role="status" aria-live="polite"></span>
          <span class="visually-hidden">${C.emailAction}</span>
        </div>
        <div class="contact-details-mono">
          <span class="contact-detail"><span class="contact-label">${C.emailLabel}:</span> <span class="email-address">${raw(links.email.split("@").map(escapeHtml).join("@<wbr>"))}</span></span>
          <span class="contact-sep" aria-hidden="true"> · </span>
          <span class="contact-detail"><span class="contact-link-kind">${C.linkedin}:</span> <a class="contact-link-url" href="${safeUrl(links.linkedin.url)}" target="_blank" rel="noopener noreferrer">${links.linkedin.display}</a></span>
          <span class="contact-sep" aria-hidden="true"> · </span>
          <span class="contact-detail"><span class="contact-link-kind">${C.github}:</span> <a class="contact-link-url" href="${safeUrl(links.github.url)}" target="_blank" rel="noopener noreferrer">${links.github.display}</a></span>
        </div>
      </div>
    </section>`;
}

export function renderFooter(d) {
  const F = d.config.labels.footer;
  const year = new Date().getFullYear();
  const privacyLabel = F.privacy ?? 'Privacy';
  const privacyHref = F.privacyHref ?? 'privacy/';
  const radios = (name, opts) => opts.map(([value, label]) => html`<label class="segment"><input type="radio" name="${name}" value="${value}"><span>${label}</span></label>`);
  return html`
  <footer class="site-footer" data-ground="dark">
    <div class="footer-inner">
      <div class="footer-primary">
        <p class="footer-copy">© <time datetime="${year}">${year}</time> <span class="footer-name">${d.resume.person.name}</span></p>
        <div class="footer-right">
          <a class="footer-privacy" href="${privacyHref}">${privacyLabel}</a>
          <div class="footer-controls">
            <fieldset class="segmented" data-motion-control>
              <legend class="visually-hidden">${F.motion}</legend>
              ${radios('motion', [['system', F.motionSystem], ['reduced', F.motionReduced]])}
            </fieldset>
          </div>
        </div>
      </div>
      <div class="footer-secondary">
        <p class="footer-note">${F.note}</p>
        <details class="photo-credits">
          <summary>${F.credits}</summary>
          <ul>
${Object.values(d.config.photos.items).map((c) => html`            <li><a href="${safeUrl(c.source)}">${c.title}</a> by ${c.author}, <a href="${safeUrl(c.licenseUrl)}">${c.license}</a> (${F.creditsChanges})</li>\n`)}          </ul>
        </details>
      </div>
    </div>
  </footer>`;
}

export function personJsonLd(d) {
  const { person, links, education } = d.resume;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: person.name,
    description: person.heroSubtitle,
    email: `mailto:${links.email}`,
    affiliation: { '@type': 'CollegeOrUniversity', name: education[0].institution },
    sameAs: [links.linkedin.url, links.github.url],
  };
  if (d.config.meta.deployApproved) ld.url = d.config.meta.deployUrl;
  return ld;
}
