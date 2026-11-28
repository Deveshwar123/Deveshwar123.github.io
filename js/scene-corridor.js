// Copper corridor: rows of routed traces, pads, vias and IC packages line the
// walls, floor and ceiling of a long tunnel; light trails converge on a glow at
// the far end. The camera depth is a pure function of the scroll fraction p.

import { rng, geometry, strips, softDisc } from './scene-common.js';

const W = 7, H = 3.6, LEN = 260;
const COPPER = 0xffad79, HOT = 0xffd3b0, BG = 0x080b0d;

// Surfaces: (u along the corridor, v across) → world position, with a normal.
const SURF = {
  left: { at: (u, v) => [-W, v, -u], n: [1, 0, 0] },
  right: { at: (u, v) => [W, v, -u], n: [-1, 0, 0] },
  floor: { at: (u, v) => [v, -H, -u], n: [0, 1, 0] },
  ceil: { at: (u, v) => [v, H, -u], n: [0, -1, 0] },
};

export function build(THREE) {
  const g = geometry();
  const rand = rng(20261127);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 8, 120);
  const camera = new THREE.PerspectiveCamera(64, 1, 0.1, 400);

  const segs = [], norms = [];
  const add = (surf, pts, mapUV, closed = false) => {
    const S = SURF[surf];
    for (let i = 1; i < pts.length + (closed ? 1 : 0); i++) {
      const a = mapUV(pts[i - 1]), b = mapUV(pts[i % pts.length]);
      segs.push([...S.at(a[0], a[1]), ...S.at(b[0], b[1])]);
      norms.push(S.n);
    }
  };
  const padSegs = [], padN = [];
  const viaSegs = [], viaN = [];

  // Walls carry the bus traces, floor and ceiling the antenna turns, tiled along the tunnel.
  const sw = 0.0105, tw = 1120 * sw;
  for (let t = 0; t * tw < LEN + tw; t++) {
    const flip = t % 2 === 1;
    const u0 = t * tw;
    const uu = (x) => u0 + (flip ? 1120 - x : x) * sw;
    for (const { pts } of g.busTraces) {
      add('left', pts, ([x, y]) => [uu(x), (320 - y) * sw]);
      add('right', pts, ([x, y]) => [uu(1120 - x), (y - 320) * sw]);
    }
    for (const p of g.padPolys) {
      const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
      const [px, py, pz] = SURF.left.at(uu(cx), (320 - cy) * sw);
      padSegs.push([px, py, pz + 0.16, px, py, pz - 0.16]); padN.push(SURF.left.n);
      const [qx, qy, qz] = SURF.right.at(uu(1120 - cx), (cy - 320) * sw);
      padSegs.push([qx, qy, qz + 0.16, qx, qy, qz - 0.16]); padN.push(SURF.right.n);
    }
    for (const v of g.vias) {
      const [px, py, pz] = SURF.left.at(uu(v.x ?? v[0]), (320 - (v.y ?? v[1])) * sw);
      viaSegs.push([px, py, pz + 0.12, px, py, pz - 0.12]); viaN.push(SURF.left.n);
    }
    const fs = 0.026, ftw = 1120 * fs;
    for (const surf of ['floor', 'ceil']) {
      const off = surf === 'floor' ? 0 : ftw / 2;
      g.antenna.forEach((turn) => add(surf, turn, ([x, y]) => [t * ftw + off + (x - 560) * fs * (flip ? -1 : 1) + ftw / 2, (y - 320) * fs]));
    }
  }

  // Dim routed copper, a bright core and a soft halo (3 draw calls for the traces).
  const halo = strips(THREE, segs, norms, { color: COPPER, width: 0.2, opacity: 0.1, additive: true });
  const core = strips(THREE, segs, norms, { color: COPPER, width: 0.045 });
  const pads = strips(THREE, padSegs, padN, { color: HOT, width: 0.14, opacity: 0.9 });
  const vias = strips(THREE, viaSegs, viaN, { color: 0xfff1e2, width: 0.12 });

  // IC packages along the walls: dark bodies with copper pin rows.
  const ics = [];
  const pinSegs = [], pinN = [];
  for (let u = 6, k = 0; u < LEN; u += 11 + rand() * 9, k++) {
    const side = k % 2 ? 'left' : 'right';
    const v = (rand() - 0.5) * 3.2;
    const S = SURF[side];
    const [cx, cy, cz] = S.at(u, v);
    ics.push([cx + S.n[0] * 0.2, cy, cz, 0.4, 1 + rand() * 1.2, 1.8 + rand() * 1.8]);
    const half = ics[ics.length - 1][4] / 2, lz = ics[ics.length - 1][5] / 2;
    for (let q = -3; q <= 3; q++) {
      for (const sgn of [-1, 1]) {
        const pz = cz + (q / 3) * (lz * 0.8);
        pinSegs.push([cx, cy + sgn * half, pz, cx, cy + sgn * (half + 0.28), pz]); pinN.push(S.n);
      }
    }
  }
  const icMat = new THREE.MeshBasicMaterial({ color: 0x1a1512, fog: true });
  const icMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), icMat, ics.length);
  icMesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), q0 = new THREE.Quaternion();
  ics.forEach(([x, y, z, sx, sy, sz], i) => { m4.compose(ps.set(x, y, z), q0, sc.set(sx, sy, sz)); icMesh.setMatrixAt(i, m4); });
  const pins = strips(THREE, pinSegs, pinN, { color: COPPER, width: 0.12, opacity: 0.9 });

  // Long light trails along the walls, plus short bright comets whose depth is a function of p.
  const trailSegs = [], trailN = [], base = [];
  for (let i = 0; i < 70; i++) {
    const surf = ['left', 'right', 'floor', 'ceil'][i % 4];
    const S = SURF[surf];
    const across = surf === 'left' || surf === 'right' ? 3.2 : W - 0.5;
    const v = (rand() * 2 - 1) * across;
    const u = rand() * LEN, len = 30 + rand() * 80;
    trailSegs.push([...S.at(u, v), ...S.at(u + len, v)]); trailN.push(S.n);
    base.push({ S, v, u, len, speed: 1.5 + rand() * 3 });
  }
  const trails = strips(THREE, trailSegs, trailN, { color: HOT, width: 0.035, opacity: 0.55, additive: true });
  const trailHalo = strips(THREE, trailSegs, trailN, { color: COPPER, width: 0.22, opacity: 0.07, additive: true });
  const comets = strips(THREE, trailSegs.slice(0, 70), trailN, { color: 0xffffff, width: 0.09, opacity: 0.95, additive: true });
  const cometSeg = [0, 0, 0, 0, 0, 0];
  const updateComets = (p) => {
    base.forEach((b, i) => {
      const t = (((b.u + p * LEN * b.speed) % b.len) + b.len) % b.len;
      const u = b.u + t;
      cometSeg.splice(0, 6, ...b.S.at(u, b.v), ...b.S.at(u + 5, b.v));
      comets.set(i, cometSeg, b.S.n);
    });
    comets.mesh.instanceMatrix.needsUpdate = true;
  };

  // The light at the far end.
  const tex = softDisc(THREE, 128);
  const glowMat = new THREE.MeshBasicMaterial({ map: tex, color: 0xff9a55, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), glowMat);
  glow.position.set(0, 0, -110);
  camera.add(glow);
  scene.add(camera);

  [halo.mesh, core.mesh, pads.mesh, vias.mesh, icMesh, pins.mesh, trails.mesh, trailHalo.mesh, comets.mesh].forEach((o) => scene.add(o));
  const meshes = [halo, core, pads, vias, pins, trails, trailHalo, comets].map((s) => s.mesh).concat(icMesh);

  return {
    background: BG,
    scene, camera,
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    update(p) {
      const z = -p * (LEN - 90) + 4;
      camera.position.set(Math.sin(p * 9) * 0.5, Math.sin(p * 6.3) * 0.22, z);
      camera.rotation.set(Math.sin(p * 5) * 0.012, 0, Math.sin(p * 7) * 0.008);
      updateComets(p);
    },
    dispose() {
      meshes.forEach((o) => { o.geometry.dispose(); o.material.dispose(); o.dispose?.(); });
      tex.dispose(); glow.geometry.dispose(); glowMat.dispose();
    },
  };
}
