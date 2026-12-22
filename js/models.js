// Helpers to build low-poly models: a list of coloured boxes / cylinders merged into one mesh.
import * as THREE from '../lib/three.min.js';
export const box = (w, h, d, x, y, z, color, ry = 0, rz = 0) => ({ g: new THREE.BoxGeometry(w, h, d), x, y, z, color, ry, rz });
export const cyl = (r0, r1, h, x, y, z, color, n = 10, rz = 0) => ({ g: new THREE.CylinderGeometry(r0, r1, h, n), x, y, z, color, ry: 0, rz });
export const ball = (r, x, y, z, color) => ({ g: new THREE.IcosahedronGeometry(r, 1), x, y, z, color, ry: 0, rz: 0 });
export function model(parts) {
  const pos = [], nor = [], col = [], m = new THREE.Matrix4(), c = new THREE.Color();
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g; m.makeRotationFromEuler(new THREE.Euler(0, p.ry, p.rz)).setPosition(p.x, p.y, p.z); g.applyMatrix4(m); c.set(p.color);
    for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
export const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });
