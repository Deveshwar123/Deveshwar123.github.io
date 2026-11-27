// Decorative SVG scenery for the résumé worlds, built from the card's real copper
// paths. It is the whole picture when WebGL, motion or a wide screen is missing.
import { boardGeometry } from '../../js/art.js';

const f = (n) => n.toFixed(1);
const path = (pts, map) => 'M' + pts.map((p) => map(p).map(f).join(' ')).join('L');

// Two bundles of rails converge on a vanishing point outside the text column;
// the card's bus traces and antenna turns run along them like routed copper.
export function traceStrip() {
  const g = boardGeometry();
  const rails = [];
  for (let i = 0; i < 9; i++) {
    const y = 40 + i * 90;
    rails.push(`M0 ${y}L600 400`, `M1200 ${y}L600 400`);
  }
  for (let i = 1; i < 7; i++) {
    rails.push(`M${i * 200 - 100} 0L600 400`, `M${i * 200 - 100} 800L600 400`);
  }
  const traces = [];
  const left = ([x, y]) => [30 + x * 0.3, 120 + y * 0.8];
  const right = ([x, y]) => [1170 - x * 0.3, 680 - y * 0.8];
  for (const { pts } of g.busTraces) traces.push(path(pts, left), path(pts, right));
  for (const turn of g.antenna) traces.push(path(turn, ([x, y]) => [1170 - (x - 780) * 0.7, 80 + y * 0.9]), path(turn, ([x, y]) => [30 + (x - 780) * 0.7, 720 - y * 0.9]));
  const pads = g.padPolys.map((p) => path([...p, p[0]], left)).join('');
  return `<svg class="scene-strip" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">`
    + `<defs><radialGradient id="scene-fade" cx="50%" cy="50%" r="65%"><stop offset="0.25" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>`
    + `<mask id="scene-mask"><rect width="1200" height="800" fill="url(#scene-fade)"/></mask></defs>`
    + `<g mask="url(#scene-mask)" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">`
    + `<path d="${rails.join('')}" stroke-opacity="0.16" stroke-width="1" vector-effect="non-scaling-stroke"/>`
    + `<path d="${traces.join('')}" stroke-opacity="0.75" stroke-width="2" vector-effect="non-scaling-stroke"/>`
    + `<path d="${pads}" stroke-opacity="0.6" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`
    + `</g></svg>`;
}
