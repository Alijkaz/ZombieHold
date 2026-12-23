// What zombies leave behind: glowing green things that float and turn. Same order as DROPS in shared.js.
import * as THREE from '../lib/three.min.js';
import { Shape, seeded } from './models.js';
const G = '#4fe06a', D = '#23803a', L = '#b9ffc4';
const MODELS = [
  (s) => { s.box(20, 11, 12, 0, -3, 0, G); s.box(21, 2, 13, 0, 1.6, 0, D); s.box(12, 3, 0.8, 0, -4, 6.2, L); s.box(12, 3, 0.8, 0, -4, -6.2, L); for (const x of [-6, 0, 6]) { s.box(3.6, 7, 3.6, x, 5.5, 0, L); s.box(3.6, 4.5, 3.6, x, 11, 0, D, { top: 0.15 }); } }, // box with bullets
  (s) => { s.loft([{ y: -13, a: 1.5, b: 1.5, c: D }, { y: -8, a: 5.5, b: 5.5, c: G }, { y: 0, a: 6.8, b: 6.8, c: G }, { y: 6, a: 4, b: 4, c: D }, { y: 9, a: 2.4, b: 2.4, c: D }], 9, { cap: 'ab' }); s.box(13, 7, 1, 0, 10.5, 0, L); s.box(1, 7, 13, 0, 10.5, 0, L); s.loft([{ y: -2, a: 7.1, b: 7.1, c: L }, { y: 0.4, a: 7.1, b: 7.1, c: L }], 9); }, // bomb, nose down
  (s) => { s.blob(0, 3, 0, 9, 8.5, 8.5, G, { detail: 1, rough: 0.08 }); s.box(9, 6, 8, 0, -6, 2, G); for (const e of [-1, 1]) s.box(4.4, 4.4, 2, e * 3.6, 2.6, 7.6, '#06180a', { rot: [0, e * 0.25, e * 0.2] }); s.box(2, 2.6, 1.4, 0, -1.6, 8, '#06180a', { top: 0.3 }); for (let i = -1.5; i < 2; i++) s.box(1.8, 3.4, 0.8, i * 2.2, -6.4, 6.3, L); }, // skull
  (s) => { for (const e of [-1, 1]) s.box(2.8, 13, 3.4, 6.2, -1, 0, G, { rot: [0, 0, e * 0.62] }); for (const [w, h, x, y] of [[9, 2.8, -6.5, 8], [2.8, 7, -3, 4.5], [9, 2.8, -6.5, 0.6], [2.8, 7, -10, -3.4], [9.6, 2.8, -6.5, -7.2]]) s.box(w, h, 3.4, x, y, 0, L); }, // 2x
  (s) => { s.box(3, 22, 3, 0, -3, 0, D, { rot: [0, 0, 0.35] }); s.box(15, 6, 6, -4, 8.5, 0, G, { rot: [0, 0, 0.35] }); s.box(3, 7, 7, -11.5, 5.6, 0, L, { rot: [0, 0, 0.35] }); }, // hammer
  (s) => { s.box(15, 15, 3, 0, -2, 0, G, { rot: [0, 0, 0.785] }); s.box(8, 10, 3, 0, 7, 0, G); s.box(3, 3, 3.6, 0, 9.4, 0, '#06180a'); for (const e of [-1, 1]) { s.box(1.8, 11, 0.6, 0, -2.5, e * 1.8, L, { rot: [0, 0, -0.7] }); s.box(2.8, 2.8, 0.6, -3, 0.6, e * 1.8, L); s.box(2.8, 2.8, 0.6, 3, -5.6, e * 1.8, L); } }, // price tag
];
const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#1f9a3c', emissiveIntensity: 0.55 });
function haloMap() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(120,255,140,.85)'); r.addColorStop(0.35, 'rgba(60,230,90,.3)'); r.addColorStop(1, 'rgba(0,120,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

export class Drops {
  constructor(scene) { this.scene = scene; this.on = new Map(); this.geo = MODELS.map((f, i) => { const s = new Shape(seeded(60 + i), 0.04); f(s); return s.part().g; }); this.halo = new THREE.SpriteMaterial({ map: haloMap(), blending: THREE.AdditiveBlending, depthWrite: false }); }
  // drops = [id, kind, x, y, seconds left] from the game
  draw({ drops = [], now, dt }) {
    const ids = new Set();
    for (const [id, k, x, y, left] of drops) {
      ids.add(id); let g = this.on.get(id);
      if (!g) { g = new THREE.Group(); const m = new THREE.Mesh(this.geo[k], mat), h = new THREE.Sprite(this.halo); m.castShadow = true; h.scale.setScalar(62); g.add(m, h); g.size = 0; this.scene.add(g); this.on.set(id, g); }
      g.size = Math.min(1, g.size + dt * 4); g.position.set(x, 27 + Math.sin(now / 380 + id) * 2.5, y); g.children[0].rotation.y = now / 700 + id; g.scale.setScalar(g.size); g.visible = left > 8 || now % (left > 4 ? 600 : 260) < (left > 4 ? 420 : 160); // blinks when it's almost gone
    }
    for (const [id, g] of this.on) if (!ids.has(id)) { this.scene.remove(g); this.on.delete(id); }
  }
}
