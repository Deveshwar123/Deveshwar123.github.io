import { BOARD, boardGeometry } from '../../js/art.js';

export function heroPlate() {
  const { W, H } = BOARD;
  const board = boardGeometry();
  const stride = W + 10;
  const mask = new Uint8Array(stride * (H + 10));
  const paint = (x, y, value) => {
    const index = (y + 5) * stride + x + 5;
    mask[index] = Math.max(mask[index], value);
  };
  function fill(points, value) {
    const ys = points.map((p) => p[1]);
    for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const crossings = [];
      points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length];
        if ((ay > y) !== (by > y)) crossings.push(ax + (bx - ax) * (y - ay) / (by - ay));
      });
      crossings.sort((a, b) => a - b);
      for (let i = 0; i < crossings.length; i += 2) {
        for (let x = Math.ceil(crossings[i]); x < crossings[i + 1]; x++) paint(x, y, value);
      }
    }
  }
  function stroke(points, radius) {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1];
      const [bx, by] = points[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - x, by - y)));
      for (let j = 0; j <= steps; j++) {
        const cx = Math.round(x + (bx - x) * j / steps);
        const cy = Math.round(y + (by - y) * j / steps);
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (dx * dx + dy * dy <= radius * radius) paint(cx + dx, cy + dy, 255);
          }
        }
      }
    }
  }

  // Structural geometry only, with no fabrication markings.
  fill(board.outline, 34);
  stroke([...board.outline, board.outline[0]], 2);
  board.antenna.forEach((turn) => stroke(turn, 2));
  board.busTraces.forEach(({ pts }) => stroke(pts, 1));
  board.bridge.forEach((line) => stroke(line, 1));
  [...board.padPolys, ...board.viaRings, ...board.partOutlines].forEach((poly) => fill(poly, 220));

  const bands = ['', '', ''];
  const previous = [[0, 0], [0, 0], [0, 0]];
  for (let y = 0; y <= H; y += 5) {
    for (let x = 0; x <= W; x += 5) {
      let sum = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) sum += mask[(y + dy + 5) * stride + x + dx + 5];
      }
      if (sum < 300) continue;
      const band = sum < 1000 ? 0 : sum < 3400 ? 1 : 2;
      const size = [2, 3, 4][band];
      const inset = Math.floor(size / 2);
      const [px, py] = previous[band];
      const sx = x - inset, sy = y - inset;
      bands[band] += `m${sx - px} ${sy - py}h${size}v${size}h-${size}z`;
      previous[band] = [sx, sy];
    }
  }
  const paths = bands.map((d, i) => `<path fill="${['#478b78', '#67d6b7', '#a5ffe1'][i]}" d="${d}"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1130" height="650" viewBox="-5 -5 1130 650">\n${paths.join('\n')}\n</svg>\n`;
}

export function heroGrid() {
  const paths = [];
  // Vertical curves fan out from a vanishing point behind the card and bend hard toward the edges.
  for (let i = 0; i < 20; i++) {
    const x = (i - 9.5) / 9.5;
    const edge = (600 + 760 * x).toFixed(1);
    const waist = 600 + 330 * Math.sin(x * Math.PI / 2) * Math.abs(x) ** 0.4;
    paths.push(`M${edge} 0Q${(2 * waist - edge).toFixed(1)} 400 ${edge} 800`);
  }
  // Horizontals sag toward the corners so the whole stage reads as a curved lattice.
  for (let i = 0; i < 12; i++) {
    const y = (i - 5.5) / 5.5;
    const edge = (400 + 470 * Math.sign(y) * Math.abs(y) ** 0.9).toFixed(1);
    paths.push(`M0 ${edge}Q600 ${(400 + y * 400).toFixed(1)} 1200 ${edge}`);
  }
  return `<svg class="hero-grid" viewBox="0 0 1200 800" preserveAspectRatio="none" aria-hidden="true"><path d="${paths.join('')}" fill="none" stroke="white" stroke-width="1.1" vector-effect="non-scaling-stroke"/></svg>`;
}
