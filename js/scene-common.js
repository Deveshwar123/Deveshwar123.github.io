// Helpers shared by the procedural section scenes. Everything is generated from
// the card's real geometry plus a seeded generator, so a given scroll position
// always draws the same frame.

import { boardGeometry } from './art.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const geometry = () => boardGeometry();

// One instanced draw call of flat strips. Each segment is [ax, ay, az, bx, by, bz]
// lying in a plane whose normal is n. `width` is the strip's thickness.
export function strips(THREE, segs, normals, { color, width, opacity = 1, additive = false, fog = true }) {
  const mat = new THREE.MeshBasicMaterial({
    color, transparent: opacity < 1 || additive, opacity, fog, side: THREE.DoubleSide, depthWrite: !additive && opacity >= 1,
  });
  if (additive) mat.blending = THREE.AdditiveBlending;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, Math.max(1, segs.length));
  mesh.frustumCulled = false;
  const api = { mesh, count: segs.length, set };
  const m = new THREE.Matrix4();
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), c = new THREE.Vector3();
  function set(i, s, n, w = width) {
    x.set(s[3] - s[0], s[4] - s[1], s[5] - s[2]);
    const len = x.length() || 1e-4;
    x.divideScalar(len);
    z.set(n[0], n[1], n[2]);
    y.crossVectors(z, x).normalize();
    m.makeBasis(x.multiplyScalar(len), y.multiplyScalar(w), z);
    c.set((s[0] + s[3]) / 2, (s[1] + s[4]) / 2, (s[2] + s[5]) / 2);
    m.setPosition(c);
    mesh.setMatrixAt(i, m);
  }
  segs.forEach((s, i) => set(i, s, normals[i]));
  mesh.instanceMatrix.needsUpdate = true;
  return api;
}

export function softDisc(THREE, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
