# Redesign "ECHO" — spec (15 Dec 2026)

The owner wants a whole redesign that matches a reference portfolio reel (Instagram DexTHhNTeh0, a site
called "ECHO") **as closely as possible**: same layout, motion, type feel, colour and section order.
Reference stills: `~/.claude/brains/jobs/2026-12-15-portfolio-echo/ref/*.png` (numbered in scroll order).
We build it ourselves: our own code, fonts, art and name. Never copy the word "ECHO" or any of its text.

## Hard rules (unchanged from the current site)
- Every fact comes from `data/resume.json` / `data/site-config.json` / `data/github-projects.json` via
  `scripts/generate.mjs` → committed `index.html`. New labels (e.g. "EXPLORE MY PORTFOLIO") go in
  `site-config.json`, never hard-coded facts. No invented facts, numbers, clients or dates.
- Every word, date and link on the current site must still be on the page (content unit tests check this).
- Never public: phone number, street address, high school. Major is always "Computer Engineering".
- No runtime network calls, strict CSP stays, self-hosted fonts only, no new runtime dependencies
  (gsap, lenis, three are already devDependencies / vendored — use them).
- No-JS: page is complete, readable semantic HTML. Reduced motion: no pinning/scrubbing/3D, simple fades.
- Mobile (< 768 px): same sections, simplified (no pinned horizontal scroll, no WebGL; stacked cards).
- Lighthouse target ≥ 95 mobile / 100 desktop; no layout shift.

## Look
- Two grounds only: **near-black `#0a0a0a`** and **off-white `#ecebe8`**. Ink `#111` on light, `#f2f2f2` on dark.
  Greys for secondary text. No accent colour (one tiny white dot after the logo).
- Fonts (already in `assets/fonts/`, OFL): **Outfit** variable (display + UI; the hero/nav/LET'S TALK feel),
  **Archivo** variable (heavy wide titles in Experience), **JetBrains Mono** (small index lists, meta).
  Remove DM Sans, Newsreader, Dancing Script, Herr Von Muellerhoff and their CSS once unused.
- Tiny caps labels everywhere: 11–12 px, letter-spacing .08em, uppercase.
- Smoothness: Lenis smooth scroll (lerp ~0.08), ONE easing for everything (`cubic-bezier(.22,1,.36,1)` /
  GSAP `expo.out`/`power4.out`), section-to-section handoffs (pins + scrubs), never hard cuts.

## Sections, in order (ref still → what to build)

1. **Loader** (ref 01–02). Black screen, glowing white wide-tracked wordmark `DEVESHWAR.` (text-shadow glow).
   A single thin white line draws itself around the word as a wobbly organic closed loop (SVG path, stroke
   dash animation ~1.2 s), the loop's two ends meet with two small dots, then the line retracts, and the
   loader slides/fades up to reveal the hero. Total ≤ 2.2 s; skippable (any key/click); skipped entirely
   for reduced motion and on repeat visits in the same session.

2. **Nav** (ref 03). Fixed top bar on the hero: left wordmark `DEVESHWAR•`; centre a pill group of tiny caps
   links (HOME, ABOUT ME, EXPERIENCE, PROJECTS, SKILLS, CONTACT) with the active one in a lighter pill;
   right a pill group of 3–4 small icon buttons (LinkedIn, GitHub, email, résumé). Colours invert
   automatically over dark sections. Mobile: wordmark + menu button → full-screen black menu.

3. **Hero `#top`** (ref 03). Off-white. Huge centred two-line headline `EXPLORE MY` / `PORTFOLIO`
   (Outfit ~700, clamp(64px, 11vw, 190px), tight tracking −0.03em, line-height .9). Line 2 has a vertical
   gradient from ink to transparent. In front of line 2, bottom-centre, the owner's **black silhouette
   portrait** (from `~/.claude/brains/jobs/2026-12-15-portfolio-echo/headshot-cut.png`, a 224 px cut-out:
   make `assets/photos/hero-silhouette-{800,1200}.webp` via a script — grayscale, crushed to near-black
   with only a faint rim/hair detail, upscaled cleanly, transparent background; bottom edge cropped by the
   viewport). Bottom-left tiny caps: role line (from data, e.g. "COMPUTER ENGINEERING · TEXAS A&M") and a
   small round ↘ scroll button. Bottom-right: a 3-line tiny-caps statement (the existing tagline from
   data) and below it a short tiny-caps list of disciplines (Computer Engineering / Computer Science /
   Finance / Web — the existing field tags). The person's real name must still appear as the page `h1`
   (it can be visually the nav wordmark + an sr-only h1, or a small line — keep SEO/accessibility).
   On scroll: headline scales down slightly and the portrait rises a little (parallax), then section 4
   slides up over it.

4. **About `#about`** (ref 04–06). Pinned scroll scene on black:
   a. Full-bleed **engraved-line artwork**: a black-and-white flow-line engraving (Van-Gogh-Starry-Night-like
      swirling sky over a dark silhouette skyline). Ours = generated from `assets/photos/campus-1600.webp`
      (the Texas A&M Academic Building dome): a build script draws thousands of thin white streamlines that
      follow a swirl field in the sky and the image's edge directions on the building, building/trees as
      black silhouette with a few rim lines. Output `assets/art/engraving-{1280,2560}.webp`. Deterministic.
   b. Centred small dark card (≈ 22 vw × 28 vw, radius 18 px) with chunky white `ABOUT` / `ME` text.
      As you scroll, the card grows to fill the viewport (scrub), the label fades, and inside it a dark
      scene appears: a diagonal **volumetric light beam** from the top right (CSS/SVG gradients + soft noise)
      falling on a small glowing white figure (use the owner's silhouette, inverted to glowing white,
      small, lower-centre).
   c. Then the bio slides in over the bottom of the scene: tiny-caps kicker ("DISCIPLINE & CRAFT"-style label
      from site-config) + the existing summary/bio text in caps 12–13 px, two pill buttons right
      (white filled "RÉSUMÉ", outlined "CONTACT").
   Also show education here (degree, minor, M.S. Finance 4+1, school) as small mono meta lines.

5. **Experience `#experience`** (ref 07–08). Black. Kicker label top-left ("WHERE I'VE BEEN"-style
   heading big white chunky). Pinned **horizontal scroll** through each role (and leadership items after
   them): behind, giant faded outline/ghost words (role keyword + years) slide at a slower rate (parallax);
   front, the role title in **chrome** type (Archivo, wide, ~900, white→grey gradient fill + subtle
   3D extrude via stacked text-shadows), org + dates small caps above, description below, then a row of
   3 mono "MILESTONE 01/02/03" columns from that role's bullets. Between roles a quick RGB-split / doubled-
   letter glitch (clip-path + translate on duplicated text, 250 ms) like ref 08. Progress line top-right.
   Every bullet of every role and leadership entry must be present in the HTML.

6. **Featured projects `#projects`** (ref 09–11). Off-white. Kicker `FEATURED PROJECT` big light-grey
   letters top-left. A **curved 3D ribbon** of project screenshot panels (AgriLife, Receipts, TideCast,
   Strategy Terminal, … in data order) bending like a wave (three.js: a subdivided plane bent along a
   sine/curve, each panel a textured segment with dark rounded backing, perspective camera), sliding
   sideways with scroll and dragging; below the centred panel: project title + one-line caption + "01 / 06"
   counter in tiny text. Click/Enter opens the existing project detail (keep all bullets, chips, links,
   award line "Winner, Google x Aggies in Tech Hackathon" for AgriLife). Fallback (mobile / no WebGL /
   reduced motion): horizontal scroll-snap row of flat cards with the same info.

7. **More work ring `#more`** (ref 12–14). Off-white. Pinned: the "More on GitHub" cards arranged as a
   **hexagonal ring** of tilted 3D cards (CSS 3D) around a centre label `WORKS '26`-style (ours from
   site-config, e.g. `MORE ON GITHUB`); scroll rotates the ring; a mono index list top-right highlights
   the current one. Continuing to scroll, the ring unfolds into a vertical stack where the current card is
   large in the centre, its title big on the left (`AETHER PROTOCOL`-style caps), neighbours small above
   and below. Hint text "SCROLL OR DRAG TO CYCLE" bottom. All card text/links present in HTML.

8. **Skills `#skills`** (ref 15, their "services"). Off-white → transitions to black. Centred small-caps
   heading, then a stack of black rounded pill rows (one per skill group) with mono text, hover expands
   a row to show the skills and their evidence links. Keep the existing evidence links.

9. **Beyond `#beyond`** (photos + interests). Keep the existing photos/captions/credits in the same visual
   language (black ground, grayscale photos that colour on hover, tiny caps captions).

10. **Contact `#contact`** (ref 16). Black. Huge centred **`LET'S TALK`** (Outfit 800, white with a soft
    glossy top-light gradient + slight 3D extrude), row of outlined pill buttons (LINKEDIN, GITHUB,
    EMAIL, RÉSUMÉ) and a white filled pill (CONTACT ME → mailto). Footer: tiny caps left "© 2026
    DEVESHWAR VANKESWARAM", right privacy link + theme/motion controls (keep them, restyled).

## Remove
Old hero dot-matrix/PCB board story, journey/story-state scenes, flow.js, corridor, signature, the card
layers story, snapshot/MCHP chart, cursor ring polish — and their tests, data ranges and assets that become
unused (keep `hardware/` source files). Anything content-bearing (text) from them must move into the new
sections or be listed in the job report for the owner to decide.
