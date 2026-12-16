// The hero signature: "Deveshwar Vankeswaram" as filled calligraphy outlines
// (scripts/lib/signature-data.mjs, one-time conversion of an OFL script font).
// Each group (capital D, the rest of the first word, capital V, the second word,
// the underline swash) sits under its own SVG mask. A mask holds one thick
// stroked path (a zig-zag sweep across the group, or the swash's centre line)
// that js/signature.js reveals with stroke-dashoffset, so the ink appears in
// writing order. With no script the masks stay fully open: finished signature.
import { SIGNATURE } from './signature-data.mjs';

const r1 = (n) => Math.round(n * 10) / 10;

// A slanted zig-zag that covers the whole bounding box, left to right.
function sweep([x0, y0, x1, y1], pitch, slant) {
  const pad = pitch;
  const top = y0 - pad;
  const bottom = y1 + pad;
  const dx = (bottom - top) * slant;
  let d = '';
  let up = false;
  for (let x = x0 - pad; x <= x1 + pad + dx; x += pitch) {
    const a = up ? [x + dx, top] : [x, bottom];
    const b = up ? [x, bottom] : [x + dx, top];
    d += d ? `L${r1(a[0])} ${r1(a[1])}` : `M${r1(a[0])} ${r1(a[1])}`;
    d += `L${r1(b[0])} ${r1(b[1])}`;
    up = !up;
  }
  return d;
}

// swash: false drops the underline stroke and tightens the viewBox to the name itself
export function signatureMarkup({ swash = true } = {}) {
  const groups = swash ? SIGNATURE.groups : SIGNATURE.groups.filter((g) => g.name !== 'swash');
  let viewBox = SIGNATURE.viewBox;
  if (!swash) {
    const pad = 60;
    const x0 = Math.min(...groups.map((g) => g.bb[0])), y0 = Math.min(...groups.map((g) => g.bb[1]));
    const x1 = Math.max(...groups.map((g) => g.bb[2])), y1 = Math.max(...groups.map((g) => g.bb[3]));
    viewBox = [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad];
  }
  const [vx, vy, vw, vh] = viewBox;
  const masks = [];
  const inks = [];
  groups.forEach((g, i) => {
    const id = `sig-m${i}`;
    const stroke = g.name === 'swash'
      ? `M${g.bb[0] - 40} ${g.bb[3]}C${g.bb[0] + 900} ${g.bb[3]} ${g.bb[0] + 2600} ${g.bb[3] - 70} ${g.bb[2] + 60} ${g.bb[1]}`
      : sweep(g.bb, g.name.length === 1 ? 70 : 90, 0.2);
    masks.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="${vx}" y="${vy}" width="${vw}" height="${vh}"><path class="sig-wipe" data-i="${i}" pathLength="1" d="${stroke}"/></mask>`);
    inks.push(`<path class="sig-ink" mask="url(#${id})" d="${g.d}"/>`);
  });
  return `<svg class="sig-svg" viewBox="${viewBox.join(' ')}" aria-hidden="true" focusable="false"><defs>${masks.join('')}</defs>${inks.join('')}</svg>`;
}
