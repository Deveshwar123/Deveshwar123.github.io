# Cinematic portfolio redesign

The opening shot should make Deveshwar’s actual NFC card recognizable before it moves. Show the antenna turns, chip, traces and LED as a field of luminous squares. On scroll, that same silhouette resolves into the fabricated board, turns over, separates into its four skill layers, rejoins and lights up. That gives the redesign a visual subject specific to its owner. The rest of the page can change environments while the visitor keeps an ordinary, linkable résumé underneath.

## A. Visual language

Use local section tokens `--world-bg`, `--world-surface`, `--world-ink`, `--world-muted` and `--world-accent`. The following are proposed design values. Verify the rendered pairs in both themes before release.

| World | Background / text surface | Primary / secondary text | Accent and composition |
|---|---|---|---|
| Hero and board story | `#080B0D` / `#11171A` | `#F3F6F2` / `#BAC6C3` | `#A5FFE1` phosphor against a receding white grid. Reserve `#FFD36A` for the actual LED. |
| Snapshot and experience | `#101614` / `#18211E` | `#F3F5EF` / `#BBCAC1` | `#FFAD79` copper routing. Two bundles converge toward a vanishing point outside the text column. |
| Finance inset | `#0A1519` / `#122128` | `#ECF6F6` / `#B3CBCD` | `#86DAD8` chart furniture. Keep the existing chart legend and distinguish series by line style as well as color. |
| Featured projects and GitHub | `#F3F0E8` / `#FFFCF5` | `#17201F` / `#465652` | `#225D55` active index mark. Matte charcoal bezels and a narrow contact shadow give screenshots depth. |
| Skills, leadership and interests | `#101B29` / `#182738` | `#F2F6FB` / `#BDCEE0` | `#9FCEFF` blue routing. The geometry opens out into an unfiltered photo gallery. |
| Contact | `#210C13` / `#33141D` | `#FFF3EC` / `#E4C2C5` | `#FF9C96` illuminated copper. Move the strongest red to the edges and keep the center quiet for links. |

- **Type.** Use the bundled OFL DM Sans variable font for the name, headings and prose. Use `ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace` for navigation, chapter captions, dates and field tags. Set labels at 12–14 px, body at 16–18 px with roughly 1.55 line height. Keep the full name as one semantic `h1`. Allow a deliberate break between names on narrow phones. Apply uppercase through CSS to short labels only.
- **Texture.** Build scanlines with a repeating linear gradient at 4 px pitch and roughly 3% opacity. Confine them to screen glass or scenery. Use a fixed, low-opacity stipple tile in artwork for grain. Keep body copy, focus rings, screenshots’ meaningful labels and interest photos clear. Use one short red offset rule beside the name for the glitch accent.
- **Motion.** Reuse the configured UI and scene easings. Target 180 ms for control feedback, 320 ms for a media crossfade and 560 ms for an optional reveal. Use a single 120 ms edge-color separation when the selected project changes, with no flash or repeated flicker. Derive spatial movement from scroll position. Pause suppresses autonomous decoration. Reduced motion removes spatial transforms, animated texture, reveals and intro delays.
- **Theme and accessibility.** Preserve System, Light and Dark. Keep the gallery’s light surround and the hero’s dark art direction as artwork. In Light, place reading content on light opaque surfaces with dark ink. In Dark, use the dark surface tokens for reading panels, including project descriptions. Test ordinary text at 4.5:1 and control boundaries and focus indicators at 3:1 against their actual surfaces. Keep focus outside clipped media.

## B. Page structure and data

Keep the generated document order and existing hash targets. A recruiter can jump directly from the header to Experience, Projects, Skills, Contact or the approved résumé PDF without traversing the story.

| Position | What the visitor sees | Source of truth |
|---|---|---|
| Header and `#top` | Skip link first. Compact owner name at top left, Contact and the existing navigation/menu at right. The card dominates center stage. Put the full name to its left and the existing academic introduction to its right. At 360 px, stack name, card, introduction and links. Keep the hero’s project shortcuts and résumé link. | Existing header and hero renderers, `data/resume.json`, labels and navigation in `data/site-config.json` |
| `#journey` | The grid fades as the pixel card resolves into the real board. Follow the configured front, back, layer and reassembled-board beats. Show all four skill names with their evidence. End on the assembled card and yellow LED. | `illustrations`, `journey`, existing Gerber-derived board geometry, layer captions and stills |
| `#snapshot` | A quiet reading panel for the current snapshot and education, including Computer Engineering, Computer Science minor and the finance path as recorded. Below it, show the existing TideCast source window and MCHP chart as two instruments. This moves the workbench evidence one section down and gives the hero room for the board. | Existing snapshot renderer, `heroPanels`, pinned code and `data/market/mchp-daily.json` |
| `#experience` | Roles sit beside a copper-trace corridor. Keep headings, organizations, dates, field tags, bullets and evidence-backed role chips together. The finance role picks up the chart inset’s blue-green accent. | Résumé roles and `experienceChips`, config `fields.items` |
| `#projects` | Cut to a bright gallery. Feature AgriLife first with its recorded hackathon result, followed by TideCast, Vedam and the NFC card. A slim project index links to each article. Follow with the existing More on GitHub collection. | Résumé projects, project chips, existing screenshots and project-specific visuals, `data/github-projects.json` |
| `#skills`, `#leadership`, `#beyond` | Blue circuit traces become the existing interactive skills/evidence board. Leadership reads as a sequence of ordinary records. Beyond opens into a gallery of the existing credited interest photos. | Résumé skill relations, leadership and interests, config `photos.items` |
| `#contact` and footer | Center the existing contact heading and approved links inside a red-lit enlargement of the card’s closing copper artwork. Keep résumé access, contact behavior, photo credits and theme/motion controls. | Existing Contact and Footer renderers, approved résumé and profile links, `assets/svg/closing-card.svg` |

Keep the generator’s URL handling, null-link suppression, PDF approval/versioning, JSON-LD, canonical metadata and owner-approved wording. The visual treatment needs no new biography, client claims, ticker values, social accounts or footer policies.

## C. Loading screen and dot-matrix hero

**Opening.** Use the black hero stage as the loader’s backdrop. Keep the header, skip link, heading and actions visible from first paint. Center a tiny `Loading` label and a 56 × 2 px line *inside the artwork rectangle*. Treat the line as an entrance animation, without reporting fictitious download progress. Generate the decorative overlay hidden and `aria-hidden`. The essential boot code may enable it on a fresh, top-of-page navigation when motion is allowed. Target 600 ms total and enforce a CSS expiry by 1,200 ms **from navigation start**. Skip it if setup starts too late. A visible, focusable “Skip intro” control dismisses it. Pointer input, wheel, touch, keyboard input, hash navigation and enabling reduced motion dismiss it immediately without consuming the triggering action. Back/forward restoration bypasses it. Never lock scroll, hide `<main>`, move focus on startup or await fonts, textures or WebGL.

**Build the hero artwork once.** Add a deterministic build helper that uses `boardGeometry()` from `js/art.js`, backed by `js/board-data.js`. Rasterize the approved front-view outline, antenna turns, pads, chip and traces to a small build-time mask in the board’s existing 1120 × 640 coordinate space. Sample a regular lattice roughly 5 board units apart. Quantize coverage into three square sizes and emit one compound SVG path per brightness band. Keep the five antenna turns distinguishable and the LED unlit. Inspect the mask and output for excluded text, including any markings from fabrication artwork. Use an external cacheable SVG with a fixed viewBox and explicit dimensions. The visitor downloads the finished dots, with no geometry parsing or per-dot DOM nodes at first paint.

**Compose and hand off.** Place a separate decorative SVG behind the board. Draw approximately 20 vertical and 12 horizontal curves, with a shallow bend around the card and tighter spacing toward the outer vanishing points. Preserve the board’s physical aspect ratio. Keep `.hero-card` as the measurable art box used by the journey. Register the visible board outline within that box against `heroPose()` and the shared projection, accounting for transparent margins. During the start of the configured `arrive` range, crossfade the dot plate into the same pose rendered by the SVG board, or by the shared WebGL renderer once its first frame is ready. Fade the grid at the same time. Scrolling backward must reconstruct the same frame. A slow GPU must never leave a hole between plates.

**Fallbacks.** With JS off, show the complete dot plate, grid and normal-flow story beats. Reduced motion gets the same composition and all configured stills. Without WebGL, keep the existing projected SVG story. If an optional module fails, leave the generated artwork and captions visible. The selected implementation requires no hero shader, video or additional canvas.

## D. Section worlds and scroll behavior

| World | Implementation and scroll rule | Static presentation |
|---|---|---|
| Board story | Keep `p = .62 × clamp((scrollY − startY) / travel, 0, 1)` and the configured ranges. Add a pure dot-plate opacity channel to `evaluateStory`. Keep front/back projection, layer separation, rejoin and LED timing. Silkscreen = Software & design, Copper = Hardware, FR-4 = Leadership, and the bull-and-bear back = Finance. Retain the shared `renderer.js` ownership model for journey and NFC project. | One normal-flow illustrated beat per configured beat, including the assembled ending. All layer names and evidence remain readable. |
| Snapshot, finance and experience | Generate a decorative SVG strip from a small subset of real copper paths. Mirror the framing rails toward a vanishing point, leaving a solid reading column. On wide screens move only the background strip up to 24 px across the section’s local scroll range. Present MCHP as the existing **dated historical snapshot**, with its source, EMA and RSI. Use pinned TideCast lines verbatim with their source link. | Stationary traces, legible source excerpt and complete chart. Keep chart labels at readable size on phones and wrap or locally scroll code inside its panel. |
| Projects | Use CSS perspective on each article’s media bezel. As the article approaches the middle of the viewport, ease from a slight tilt toward face-on. Native document scroll advances between projects. | All four articles, their visuals and the index remain in normal flow. |
| Skills and leadership | Use a static blue gradient and thin routed lines behind the existing evidence board. Keep the board’s own keyboard, selection and evidence-link behavior. Leadership cards share the palette without a second interactive scene. | Text lists, evidence destinations and leadership records remain accessible. |
| Beyond | Arrange existing responsive images as framed prints. Let the page’s own scroll reveal the gallery. | Same photos, captions and credits in document order. |
| Contact | Use the existing closing SVG over two dark red radial gradients. Enlarge a decorative crop of the copper near the edges and preserve the recognizable closing card. Keep link text on an opaque dark-red surface. | Same art and links. Retain visible contact information when clipboard enhancement is unavailable. |

For enhanced scroll ornaments, use the existing `scheduler.js`, cache geometry on layout changes and update visible sections only. Use a clamped local fraction such as `(viewportHeight − rect.top) / (viewportHeight + rect.height)`. No section needs wheel interception, a continuous noise loop or another WebGL scene. Below the existing 860 px compact breakpoint, flatten the gallery and corridor, use the shorter existing journey and reserve width for content.

## E. Featured projects as CRT screens

Keep each `<article id="project-…">` as the unit of reading, evidence and navigation. Generate the project index from the same ordered list as the articles. On desktop put it in a narrow sticky left rail below the header. On mobile put it above the articles as wrapping links. Use native anchors and `scroll-margin-top`. An optional observer may set `aria-current="location"` on the most visible project’s index link. Scrolling must never steal focus or create history entries.

```html
<article class="project project--agrilife"
         id="project-agrilife" aria-labelledby="project-agrilife-title">
  <!-- Existing generated heading, field tags and award text -->
  <div class="crt-bezel">
    <div class="crt-glass">
      <!-- Existing responsive project media -->
    </div>
  </div>
  <!-- Existing generated bullets, chips and available links -->
</article>
```

Give the bezel a charcoal border, beveled inset and soft contact shadow. Use rounded glass corners, a faint edge vignette and one diagonal reflection in `pointer-events:none` pseudo-elements. Apply perspective only to the visual housing, with a maximum desktop tilt of about 4°. Keep article text and controls on a flat plane. Reserve each media box’s aspect ratio before its image loads. Do not crop away important screenshot content.

Preserve the existing TideCast pipeline, Vedam arch and NFC rotate controls. Put NFC controls and their status outside the clipped glass. Keep the NFC viewport untransformed wherever the shared renderer or drag hit-testing depends on its measured rectangle. For touch, reduced motion, keyboard focus inside a panel or absent JS, render face-on. More on GitHub uses smaller flat frames around its existing screenshot or verbatim pinned README excerpt. Preserve its citations and line numbers.

## F. File-by-file changes

| File | Change |
|---|---|
| `data/site-config.json` | Add the intro label, skip label and project-index accessible name if absent. Replace the 1.8 s intro schedule with the short entrance and expiry. Keep existing beat IDs, ranges, captions and content sources. |
| `scripts/validate-content.mjs` | Validate any new required labels and timing bounds. Preserve approval, evidence, URL and exclusion checks. |
| New `scripts/lib/hero-plate.mjs` and `assets/svg/hero-pcb-dots.svg` | Produce the deterministic, privacy-reviewed plate from `boardGeometry()`. Check the committed SVG against regenerated output in drift checking. |
| `scripts/generate.mjs` | Supply dot artwork and grid to the hero. Pass the existing `codePanel()` and `chartPanel()` output to Snapshot. Adjust font preloads and early intro handling. Regenerate CSP hashes using the existing mechanism. |
| `js/render.js`, generated `index.html` | Change `renderHero`, `renderSnapshot`, `renderProjects` and the section wrappers. Generate the index, CRT housings and decorative layers. Preserve HTML escaping, heading relationships, IDs, approved links and static content. Regenerate `index.html`. |
| `css/tokens.css`, `css/base.css` | Implement world palettes, theme mappings, type, focus treatment, header and compact navigation. Remove obsolete workbench layout rules and unnecessary font preloads. |
| `css/journey.css`, `css/sections.css` | Implement hero plate/grid registration, bounded loader, section scenery, CRT frames and responsive layouts. Include explicit no-JS, reduced-motion, forced-colors and print treatments. Clip artwork locally. Do not mask document overflow as a reflow fix. |
| `js/intro.js`, `js/main.js` | Replace the delayed GSAP bloom with the bounded entrance. Start independently of optional story imports. Keep failure isolation. Remove the throwaway `hasWebGL2()` probe context and determine GPU success through the lazy singleton renderer. Preserve compact texture selection; guard asynchronous initialization against stale completions during live motion changes. |
| `js/story-state.js`, `js/journey.js` | Add the deterministic plate handoff and release it on teardown. Keep measurement, inverse hash mapping, SVG fallback and existing rendering budgets. |
| `js/projects.js`, `js/reveal.js` | Attach optional index state, bezel tilt and corridor movement through existing lifecycle and scheduler hooks. Remove listeners and decorative styles on teardown. Preserve project-specific interactions. |
| `scripts/check-contrast.mjs`, tests, `README.md` | Cover the new token pairs and behavior. Update the architecture description and record newly measured performance separately from historical measurements. |

Reuse `js/board.js`, `js/board-svg.js`, `js/projection.js`, `js/renderer.js`, `scripts/lib/hero-panels.mjs` and `scripts/lib/repo-windows.mjs`. Keep the existing price snapshot, résumé facts, GitHub fixtures, images and vendored libraries. No file deletion or new runtime dependency is required.

## G. Test plan and release gates

- **Content and generation.** In `tests/unit/content.test.mjs` and `sections.test.mjs`, update assertions tied to the old workbench location. Assert that each moved panel appears once, every project index link resolves, AgriLife remains first, tags follow their headings, and layer evidence and closing copper survive. Keep `hero.test.mjs` coverage for exact code, price integrity and EMA/RSI. Keep `github.test.mjs` coverage for every pinned excerpt and claim. Run validation, generation, drift and the allowlisted production build with the private exclusion list available. Verify the public PDF separately because the text-file scanner does not inspect it.
- **Story and loading.** In `tests/unit/story.test.mjs`, test both handoff endpoints, continuity and forward/reverse equivalence. In `tests/e2e/story.spec.mjs`, replace the photoreal-first-frame expectation with dot-plate visibility and matched outline position. Replace the 1.8 s intro assertion with the new deadline. Cover initial hash, back/forward restoration, keyboard and pointer skip, stalled optional imports, blocked WebGL and context loss. Keep chapter history, final LED, compact tier, triangle/draw-call limits and live reduced-motion teardown.
- **Navigation, reflow and access.** Extend `foundation.spec.mjs` for the 360 px stacked layout and retain its broader width coverage, including the full name at 320 px. Check `scrollWidth <= clientWidth`, visible focus, usable header links on the first frame, and correct anchor landings beneath the header. Disable JS and read through every beat, role, project, GitHub entry and contact link. Exercise both themes and reduced motion. Extend existing axe and contrast checks to active CRT links, the finance inset and red contact surface.
- **Project behavior.** In `projects.spec.mjs`, test plain index anchors, forward/reverse active state, flat focused media, NFC control focus and normal vertical touch scrolling. Count **all** successful WebGL contexts including probes. Expect zero in reduced motion on initial load and at most one across journey, NFC and reinitialization. Preserve the TideCast, gesture, concurrent renderer and no-third-party-request coverage.
- **Other suites and engines.** Keep `after`, `skills`, `more`, `polish` and `release` coverage, updating selectors only for deliberately moved elements. Keep critical new cases inside `foundation`, `story` and `projects` so the existing `playwright.config.mjs` runs them in Chrome and WebKit, plus opt-in Firefox. Review screenshots at 360 px and desktop for board registration, chart label collisions, CRT cropping and red-world focus visibility.
- **Performance.** Run `npm run test:all`, `node scripts/check-contrast.mjs`, `node scripts/measure-budget.mjs` and the existing production Lighthouse workflow. Gate on three cold runs per profile, median **desktop ≥95 and mobile ≥90**. Compare initial transfer, LCP, CLS and blocking time to the recorded baseline. Confirm first paint requests neither Three nor PBR textures and that scrolling offstage stops decorative frame work. If the dot SVG is costly, reduce sampling density or simplify its paths before adding preload pressure.

## H. Independently shippable milestones

1. **Static visual foundation.** Ship theme tokens, readable typography, section surfaces and responsive header around the existing page. Gate on contrast, keyboard navigation, no-JS access and width tests.
2. **Static hero and instrument move.** Ship the generated dot plate, warped grid and relocated TideCast/MCHP panels together. Keep the existing journey functional. Gate on deterministic asset output, drift, content tests, screenshot alignment and first-load transfer.
3. **Hero-to-board transition.** Ship the pure handoff, bounded skippable entrance and probe removal. Gate on reverse scrolling, hash restoration, live motion switching, context loss and the single-context test.
4. **CRT project gallery.** Ship native project links and flat functional screens first, with tilt enabled only where supported. Gate on project order, screenshot legibility, NFC interaction, TideCast progression and 360 px reflow.
5. **Résumé worlds and contact.** Ship the copper corridor, finance styling, blue skills/leadership treatment, framed photos and red closing artwork. Gate on evidence navigation, photo credits, contact links and every reduced-motion fallback.
6. **Release verification.** Run the full unit, browser, exclusion, drift, production-build and Lighthouse checks against the same generated page. Record measurements and any outstanding real-device or assistive-technology checks in `reports/verification.md`.

This is a read-only implementation specification. The palette values, plate density and motion timings are proposed design choices. Their final contrast, visual alignment and performance require measurement on the implementation.


## I. Owner direction (overrides D where they conflict)

The owner asked for the FULL cinematic redesign, so the section worlds must feel like the reference's 3D fly-throughs, not just flat SVG strips:
- **Experience: "copper corridor" fly-through.** On the *full* tier (wide screen + WebGL2 + motion allowed), the shared renderer (`js/renderer.js`, the ONE WebGL context; no second context) draws a procedural corridor: rows of extruded PCB traces, pads, vias and IC packages lining both walls and floor, copper (#FFAD79) light trails converging to a vanishing point, light fog. Scroll position through `#experience` maps deterministically to camera depth (same scroll = same frame, both directions). The reading column stays on an opaque surface on top. Render only while the section is on screen; release on teardown. The compact/static tiers and no-WebGL keep the SVG strip from section D.
- **Contact: red neon world.** On the full tier, a slow, scroll-driven camera drift through a dark-red procedural scene built from the card's copper geometry (glowing traces as neon tubes, bokeh lights), behind the opaque link panel. The fallback is the SVG + radial gradients from section D.
- Generate both scenes procedurally from existing geometry (`boardGeometry()`), with no new model or texture downloads beyond a few KB. Lazy-import the scene modules only when the section approaches the viewport on the full tier.
- Performance gates from G still apply (desktop ≥95, mobile ≥90). Mobile never loads these scenes.

## J. Unified theme + flow

The portfolio uses one fixed warped grid and twelve green and copper routes over a graphite base. The scroll scheduler interpolates their spread, brightness and vanishing point from the hero card through Snapshot into the experience corridor, into the first CRT, across the skills and leadership boards, out around the photo frames and back into the contact panel. Scene edges feather into the grid. The CRT surround and photo mounts use dark reading surfaces in both themes. Compact screens use SVG for the story and NFC card. Only full-tier scenes borrow the shared WebGL renderer. Reduced motion keeps the background still.
