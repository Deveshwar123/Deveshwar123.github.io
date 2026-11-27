// The hero signature: "Deveshwar Vankeswaram" as hand-authored single-stroke
// letter skeletons (centre-lines, y up, x-height 36) joined into cursive words,
// smoothed with Catmull-Rom splines, leaned into one consistent slant and given
// oversized capitals, flourish loops and a long swash. Built deterministically
// at generate time; the result is a list of strokes in writing order, which the
// browser draws with stroke-dashoffset (js/signature.js).

const SLANT = Math.tan((17 * Math.PI) / 180); // consistent forward lean
const XS = 1.22; // lowercase letters are drawn a little wide and round
const r1 = (n) => Math.round(n * 10) / 10;

// ---- letter skeletons: [dx, dy] relative to the letter's origin, baseline y = 0
export const L = {
  e: [[0, 5], [6, 13], [14, 19], [21, 22], [23, 29], [18, 35], [10, 37], [4, 32], [2, 22], [3, 11], [9, 3], [17, 1], [24, 4], [29, 10]],
  v: [[0, 30], [5, 37], [11, 31], [15, 14], [19, 2], [24, 7], [29, 20], [35, 33], [41, 36], [44, 32]],
  s: [[0, 2], [5, 14], [9, 27], [12, 36, 1], [13, 27], [14, 17], [11, 8], [6, 4], [3, 8], [8, 12], [16, 10], [24, 10]],
  h: [[0, 2], [7, 38], [14, 76], [20, 97], [22, 103], [18, 104], [14, 94], [12, 68], [10, 38], [9, 6], [9, 0], [10, 8], [14, 24], [21, 34], [28, 30], [29, 15], [29, 5], [33, 1], [39, 6]],
  w: [[0, 30], [5, 37], [11, 31], [14, 14], [18, 2], [22, 8], [26, 24], [29, 34], [32, 24], [36, 8], [41, 2], [46, 8], [51, 22], [57, 33], [63, 36], [66, 32]],
  a: [[16, 30], [9, 36], [3, 31], [0, 20], [2, 8], [9, 1], [16, 6], [19, 18], [21, 34], [21, 20], [22, 7], [26, 1], [32, 5]],
  r: [[0, 6], [5, 22], [9, 34], [11, 26], [12, 14], [15, 24], [21, 31], [28, 33], [33, 30]],
  n: [[0, 6], [5, 24], [10, 37], [11, 26], [11, 14], [11, 3], [13, 16], [19, 31], [25, 34], [29, 26], [29, 12], [30, 3], [35, 1], [41, 6]],
  k: [[0, 2], [7, 38], [14, 76], [20, 97], [22, 103], [18, 104], [14, 94], [12, 68], [10, 38], [9, 6], [9, 0], [11, 14], [17, 26], [23, 32], [20, 37], [14, 33], [14, 25], [21, 19], [28, 11], [31, 3], [36, 1], [42, 6]],
  m: [[0, 6], [5, 24], [10, 37], [11, 26], [11, 14], [11, 3], [13, 16], [19, 31], [24, 34], [27, 26], [27, 12], [28, 3], [30, 16], [36, 31], [41, 34], [45, 26], [45, 12], [46, 3], [51, 1], [57, 6]],
};
// Capitals: oversized, with their own flourishes. Several strokes each.
export const CAP = {
  D: [
    // 1: tall opening stem with a little entry tick (as in the reference)
    [[-3, 116], [0, 121], [2, 113], [3, 70], [1, 30], [-2, -2]],
    // 2: big bowl that loops over the stem, a small loop at the foot, then a tail along the baseline
    [[-4, 66], [6, 102], [26, 119], [52, 107], [66, 74], [60, 38], [40, 14], [16, 9], [-6, 12], [-17, 22], [-13, 34], [-3, 26], [5, 12], [16, 2], [40, -1], [74, 3]],
  ],
  V: [
    // 1: a flick at the top-left, then one long stroke to the base
    [[-10, 104], [0, 113], [13, 106], [24, 72], [34, 32], [42, 3]],
    // 2: up the right arm to a clean point; the 'a' starts after a pen lift
    [[42, 3], [51, 30], [62, 70], [73, 104], [78, 112]],
  ],
};

// Catmull-Rom → cubic Bézier path, optionally leaning points into the slant.
export function spline(pts, tension = 1) {
  const p = pts;
  let d = `M${r1(p[0][0])} ${r1(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p1 = p[i];
    const p2 = p[i + 1];
    // A point flagged with a third value is a sharp cusp: no smoothing through it.
    const p0 = p1[2] ? p1 : (p[i - 1] ?? p1);
    const p3 = p2[2] ? p2 : (p[i + 2] ?? p2);
    const k = tension / 6;
    const c1 = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const c2 = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d;
}

const mk = (pts) => ({ d: spline(pts), pts });

// y-up skeleton point at (x, y) on a baseline → leaned, y-down page coordinates.
const place = (base, x, y) => [x + y * SLANT, base - y];

// Writes a word: letters join at the previous letter's exit, shifted to keep the
// baseline. Returns strokes and the final exit point (page coordinates).
function word(x0, base, letters, { joinFrom = null, speed = 1.4 } = {}) {
  const strokes = [];
  let cx = x0; // origin x of the next letter (skeleton space, pre-slant)
  let prev = joinFrom; // previous exit in page coords
  for (const ch of letters) {
    const sk = L[ch];
    const pts = sk.map(([dx, dy]) => place(base, cx + dx * XS, dy));
    // Origin chosen so the first point sits where the pen already is (x only).
    if (prev) pts.unshift(prev);
    strokes.push({ id: ch, d: spline(pts), pts, speed, lift: 0 });
    const last = sk[sk.length - 1];
    cx += (last[0] - 1) * XS; // advance to the exit, overlapping a hair so joins stay smooth
    prev = pts[pts.length - 1];
  }
  return { strokes, end: prev, cx };
}

export function buildSignature() {
  const strokes = [];
  const push = (s, extra = {}) => strokes.push({ ...s, ...extra });

  // ---- Line 1: "Deveshwar" ----------------------------------------------------
  const base1 = 150;
  const dx0 = 28;
  CAP.D.forEach((pts, i) => {
    push({ id: `D${i}`, ...mk(pts.map(([x, y]) => place(base1, x + dx0, y))), speed: i === 0 ? 0.62 : 0.55 }, { lift: 1 });
  });
  const dEnd = place(base1, 74 + dx0, 3);
  const w1 = word(dx0 + 74, base1, [...'eveshwar'], { joinFrom: dEnd, speed: 1.5 });
  w1.strokes.forEach((s) => push(s));

  // ---- Line 2: "Vankeswaram" -----------------------------------------------------
  const base2 = 292;
  const vx0 = 64;
  CAP.V.forEach((pts, i) => {
    push({ id: `V${i}`, ...mk(pts.map(([x, y]) => place(base2, x + vx0, y))), speed: i === 0 ? 0.62 : 0.55 }, { lift: i === 0 ? 1 : 0 });
  });
  const w2 = word(vx0 + 54, base2, [...'ankeswaram'], { joinFrom: null, speed: 1.5 });
  w2.strokes.forEach((s, i) => push(s, i === 0 ? { lift: 1 } : {}));

  // ---- Swash: a long underline sweeping back under the name -------------------------
  const sx = w2.end[0];
  const swash = [
    [sx, w2.end[1]],
    [sx + 18, base2 + 2],
    [sx + 16, base2 + 18],
    [sx - 60, base2 + 25],
    [sx - 240, base2 + 23],
    [sx - 420, base2 + 14],
    [sx - 520, base2 + 9],
    [vx0 + 20, base2 + 4],
    [vx0 - 40, base2 - 16],
  ];
  push({ id: 'swash', ...mk(swash), speed: 1.1 }, { lift: 0 });

  const xs = strokes.flatMap((s) => s.pts.map((p) => p[0]));
  const ys = strokes.flatMap((s) => s.pts.map((p) => p[1]));
  const pad = 10;
  const x0 = Math.floor(Math.min(...xs) - pad);
  const y0 = Math.floor(Math.min(...ys) - pad);
  const w = Math.ceil(Math.max(...xs) + pad) - x0;
  const h = Math.ceil(Math.max(...ys) + pad) - y0;
  return { viewBox: `${x0} ${y0} ${w} ${h}`, w, h, strokes };
}

export function signatureMarkup() {
  const { viewBox, w, h, strokes } = buildSignature();
  const paths = strokes
    .map((s, i) => `<path class="sig-nib" data-i="${i}" d="${s.d}"/><path class="sig-line" data-i="${i}" data-speed="${s.speed}" data-lift="${s.lift}" d="${s.d}"/>`)
    .join('');
  return `<svg class="sig-svg" viewBox="${viewBox}" width="${w}" height="${h}" aria-hidden="true" focusable="false">${paths}</svg>`;
}
