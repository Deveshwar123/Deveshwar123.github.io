// An original line-art hand holding a slim stylus, drawn in the pen's own frame
// (x along the pen, tip at the origin, +y toward the thumb side) and tilted so the
// pen runs down and to the right: the hand comes in from the lower right, over the
// empty space under the writing, with the wrist leaving the frame bottom-right.
// Thumb and index pinch the pen, the other fingers curl under it. Three tones plus
// a soft rim light suit the dark scene. The tip sits at viewBox (30, 30).

export function handMarkup() {
  return `<svg class="sig-hand-svg" viewBox="-30 -30 470 450" width="470" height="450" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="hd-skin" gradientUnits="userSpaceOnUse" x1="0" y1="-70" x2="0" y2="130"><stop offset="0" stop-color="#4b4f59"/><stop offset="0.5" stop-color="#32353d"/><stop offset="1" stop-color="#202228"/></linearGradient>
<linearGradient id="hd-deep" gradientUnits="userSpaceOnUse" x1="120" y1="0" x2="470" y2="0"><stop offset="0" stop-color="#2a2c33"/><stop offset="0.6" stop-color="#1b1d22"/><stop offset="1" stop-color="#15161a" stop-opacity="0"/></linearGradient>
<linearGradient id="hd-rim" gradientUnits="userSpaceOnUse" x1="80" y1="0" x2="360" y2="0"><stop offset="0" stop-color="#fff4de" stop-opacity="0.55"/><stop offset="1" stop-color="#fff4de" stop-opacity="0"/></linearGradient>
<linearGradient id="hd-pen" gradientUnits="userSpaceOnUse" x1="0" y1="-5" x2="0" y2="5"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#e3dcc9"/><stop offset="1" stop-color="#8f8878"/></linearGradient>
</defs>
<g transform="rotate(26)">
<path fill="url(#hd-deep)" d="M188 -50C240 -82 332 -88 402 -52C452 -24 470 40 470 120L470 330L240 330C214 240 200 142 196 92C192 56 174 -18 188 -50Z"/>
<path fill="url(#hd-skin)" stroke="#101115" stroke-opacity="0.5" stroke-width="1" d="M262 96C240 132 258 172 296 180C334 188 366 162 358 128C352 100 322 84 290 88C278 90 268 92 262 96Z"/>
<path fill="url(#hd-skin)" stroke="#101115" stroke-opacity="0.5" stroke-width="1" d="M296 174C284 208 306 240 344 240C382 240 400 210 390 182C382 160 340 156 316 160C306 162 299 168 296 174Z"/>
<path fill="url(#hd-pen)" d="M0 0L18 -1.8L330 -5.2L333 -4.4L333 4.4L330 5.2L18 1.8Z"/>
<path fill="#16171b" d="M0 0L18 -1.8L23 -2L23 2L18 1.8Z"/>
<path fill="none" stroke="#8d8676" stroke-width="0.9" d="M25 -2.2L25 2.2M29 -2.4L29 2.4"/>
<path fill="url(#hd-skin)" stroke="url(#hd-rim)" stroke-width="1.2" d="M104 10C94 12 90 22 98 29C110 38 140 46 175 56C215 68 255 90 290 118C316 122 332 100 318 78C296 50 268 30 235 22C200 14 150 8 104 10Z"/>
<path fill="url(#hd-skin)" stroke="url(#hd-rim)" stroke-width="1.3" d="M98 -12C90 -22 98 -34 116 -37C142 -41 170 -45 200 -52C236 -60 270 -70 304 -68C340 -62 346 -22 316 -15C280 -11 220 -9 176 -7C144 -6 114 -4 98 -12Z"/>
<path fill="none" stroke="#fff4de" stroke-opacity="0.55" stroke-width="1.1" stroke-linecap="round" d="M104 -24C112 -30 124 -33 136 -33"/>
<path fill="none" stroke="#0e0f12" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round" d="M152 -42L150 -9M210 -54L208 -10M172 18L176 52M228 30L236 70"/>
</g>
</svg>`;
}
