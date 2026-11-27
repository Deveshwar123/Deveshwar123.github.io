// An original line-art hand holding a slim pen, drawn in the pen's own frame
// (x along the pen, tip at the origin) and then tilted ~38° so the pen points
// up and to the right. The tip sits at viewBox (0, 0), which js/signature.js
// pins to the drawing point. Soft dark silhouette with a light rim; it fades
// out toward the wrist so it never ends in a hard edge.

export function handMarkup() {
  const rim = 'rgb(255 255 255 / 0.38)';
  return `<svg class="sig-hand-svg" viewBox="-30 -330 470 370" width="470" height="370" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="hand-fill" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="470" y2="0"><stop offset="0" stop-color="#4a4e58"/><stop offset="0.45" stop-color="#2c2f36"/><stop offset="1" stop-color="#16181c" stop-opacity="0"/></linearGradient>
<linearGradient id="hand-light" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="360" y2="0"><stop offset="0" stop-color="${rim}"/><stop offset="1" stop-color="${rim}" stop-opacity="0"/></linearGradient>
<linearGradient id="pen-fill" gradientUnits="userSpaceOnUse" x1="0" y1="-7" x2="0" y2="7"><stop offset="0" stop-color="#fbf7ec"/><stop offset="0.55" stop-color="#e4ddca"/><stop offset="1" stop-color="#a39c8b"/></linearGradient>
</defs>
<g transform="rotate(-19)">
<path class="hand-palm" fill="url(#hand-fill)" d="M216 -52C290 -96 392 -106 470 -84L470 150C382 158 286 130 240 78Z"/>
<path class="hand-middle" fill="url(#hand-fill)" stroke="url(#hand-light)" stroke-width="1" d="M140 18C134 34 150 46 182 50L330 72C352 74 358 40 334 36L212 20C186 16 158 12 140 18Z"/>
<path class="hand-thumb" fill="url(#hand-fill)" stroke="url(#hand-light)" stroke-width="1.2" d="M98 7C88 12 92 28 112 32L196 46C226 52 258 62 296 58C312 56 310 18 290 14L150 4C124 1 106 2 98 7Z"/>
<path class="pen" fill="url(#pen-fill)" d="M0 0L20 -2.4L356 -7.2L360 -6.4L360 6.4L356 7.2L20 2.4Z"/>
<path class="pen-nib" fill="#1b1c20" d="M0 0L20 -2.4L24 -2.7L24 2.7L20 2.4Z"/>
<path class="pen-ring" fill="none" stroke="#8d8676" stroke-width="1" d="M26 -3L26 3M30 -3.1L30 3.1"/>
<path class="hand-index" fill="url(#hand-fill)" stroke="url(#hand-light)" stroke-width="1.3" d="M80 -18C70 -25 80 -37 100 -38L160 -42C192 -44 212 -58 244 -62L310 -66C330 -64 332 -22 312 -18L140 -8C108 -6 90 -10 80 -18Z"/>
<path fill="none" stroke="rgb(255 255 255 / 0.34)" stroke-width="1.1" stroke-linecap="round" d="M92 -30C102 -35 116 -36 128 -34"/>
<path fill="none" stroke="rgb(255 255 255 / 0.13)" stroke-width="1" stroke-linecap="round" d="M176 -42L174 -10M222 -56L221 -14M204 34L204 62"/>
</g>
</svg>`;
}
