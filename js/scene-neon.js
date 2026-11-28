// Closing copper: the card's antenna turns and bus traces become glowing tubes
// on three depth layers, with soft bokeh lights between them. A slow camera
// drift follows the scroll fraction p.

import { rng, geometry, strips, softDisc } from './scene-common.js';

const BG = 0x080b0d;
const CORE = 0xffead9, MID = 0xffad79, EDGE = 0xa5ffe1;

export function build(THREE) {
  const g = geometry();
  const rand = rng(8675309);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 30, 150);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

  const segs = [], norms = [];
  const flat = [0, 0, 1];
  const put = (pts, map, closed) => {
    for (let i = 1; i < pts.length + (closed ? 1 : 0); i++) {
      const a = map(pts[i - 1]), b = map(pts[i % pts.length]);
      segs.push([a[0], a[1], a[2], b[0], b[1], b[2]]);
      norms.push(flat);
    }
  };
  // Layers: [z, scale, x offset, mirror]. The centre stays quiet for the link panel.
  const layers = [
    [0, 0.085, -30, 1], [0, 0.085, 30, -1],
    [-28, 0.13, -48, -1], [-28, 0.13, 52, 1],
    [-60, 0.2, -70, 1], [-60, 0.2, 76, -1],
  ];
  for (const [z, s, ox, mir] of layers) {
    const map = ([x, y]) => [ox + (x - 560) * s * mir * 0.6, (320 - y) * s, z];
    g.antenna.forEach((turn) => put(turn, map, true));
    g.busTraces.forEach(({ pts }) => put(pts, map));
    put(g.outline, map, true);
  }
  const mats = [
    strips(THREE, segs, norms, { color: EDGE, width: 0.9, opacity: 0.08, additive: true }),
    strips(THREE, segs, norms, { color: MID, width: 0.32, opacity: 0.3, additive: true }),
    strips(THREE, segs, norms, { color: MID, width: 0.11, opacity: 0.95 }),
    strips(THREE, segs, norms, { color: CORE, width: 0.04, opacity: 1 }),
  ];
  mats.forEach((s) => scene.add(s.mesh));

  // Bokeh.
  const N = 110;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const palette = [[0.47, 1, 0.78], [1, 0.55, 0.28], [0.27, 0.68, 0.52]];
  for (let i = 0; i < N; i++) {
    pos.set([(rand() - 0.5) * 150, (rand() - 0.5) * 70, -rand() * 110 + 15], i * 3);
    const c = palette[Math.floor(rand() * palette.length)], k = 0.35 + rand() * 0.65;
    col.set([c[0] * k, c[1] * k, c[2] * k], i * 3);
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const tex = softDisc(THREE, 96);
  const coreMaterial = new THREE.MeshBasicMaterial({
    map: tex, color: EDGE, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const core = new THREE.Mesh(new THREE.PlaneGeometry(84, 60), coreMaterial);
  core.position.z = -35;
  scene.add(core);
  const bokeh = new THREE.Points(bg, new THREE.PointsMaterial({
    map: tex, size: 7, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.8,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  bokeh.frustumCulled = false;
  scene.add(bokeh);

  return {
    background: BG,
    scene, camera,
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    update(p) {
      camera.position.set(Math.sin(p * Math.PI * 1.4) * 9, Math.cos(p * Math.PI) * 3, 34 - p * 22);
      camera.lookAt(Math.sin(p * 3) * 3, 0, -30);
    },
    dispose() {
      mats.forEach((s) => { s.mesh.geometry.dispose(); s.mesh.material.dispose(); s.mesh.dispose(); });
      core.geometry.dispose(); coreMaterial.dispose();
      bg.dispose(); bokeh.material.dispose(); tex.dispose();
    },
  };
}
