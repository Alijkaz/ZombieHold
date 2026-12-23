// Turns a level from shared.js into ground, walls, buildings and trees, plus the light and weather of the place.
import * as THREE from '../lib/three.min.js';
import { model, box, cyl, solidMat } from './models.js';
import * as Art from './art.js';
const { T, W, H } = window.S, MW = W * T, MH = H * T, CX = MW / 2, CY = MH / 2;

// [between waves, during a wave]
export const THEMES = {
  farm: { fog: ['#8fa3ad', '#1a232c'], near: [500, 250], far: [3000, 1700], sky: [1.7, 1.1], sun: [2.6, 1.3], sunColor: ['#ffe2b0', '#9fb8ff'], skyColor: '#c4d8e6', torch: 260, outside: '#3c4a2f', rain: 0 },
  jungle: { fog: ['#5d7566', '#0f1a17'], near: [220, 90], far: [1750, 1150], sky: [1.35, 0.8], sun: [1.3, 0.75], sunColor: ['#d5e6bd', '#7fa6b8'], skyColor: '#a9cbb4', torch: 340, outside: '#24331f', rain: 1 },
};
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

function ground(L) { // flat detail, painted once
  const c = document.createElement('canvas'); c.width = MW; c.height = MH; const g = c.getContext('2d'), rnd = seeded(7), jungle = L.theme === 'jungle';
  g.fillStyle = jungle ? '#37452a' : '#56693f'; g.fillRect(0, 0, MW, MH);
  const dark = jungle ? 'rgba(14,22,10,.2)' : 'rgba(25,38,18,.13)', light = jungle ? 'rgba(96,110,52,.13)' : 'rgba(170,180,105,.1)';
  for (let i = 0; i < 6000; i++) { g.fillStyle = rnd() < 0.5 ? dark : light; const r = 3 + rnd() * 14; if (jungle) { g.beginPath(); g.arc(rnd() * MW, rnd() * MH, r, 0, 7); g.fill(); } else g.fillRect(rnd() * MW, rnd() * MH, r, r); }
  if (!jungle) {
    g.fillStyle = '#625e57'; for (const [x, y, w, h] of L.roads) g.fillRect(x * T, y * T, w * T, h * T);
    g.fillStyle = 'rgba(235,220,165,.45)'; for (let y = 10; y < MH; y += 70) g.fillRect(30 * T - 3, y, 6, 34); for (let x = 10; x < MW; x += 70) g.fillRect(x, 20 * T - 3, 34, 6);
    g.fillStyle = '#6c675e'; g.fillRect(23 * T, 16 * T, 14 * T, 8 * T); // the junction: worn tarmac, no lines
    for (let i = 0; i < 1200; i++) { g.fillStyle = 'rgba(0,0,0,.06)'; const r = 4 + rnd() * 18; g.fillRect(28 * T + rnd() * 4 * T - r / 2, rnd() * MH, r, r); g.fillRect(rnd() * MW, 18 * T + rnd() * 4 * T - r / 2, r, r); }
    g.strokeStyle = 'rgba(20,18,15,.4)'; g.lineWidth = 1.5; for (let i = 0; i < 46; i++) { let x = 23 * T + rnd() * 14 * T, y = 16 * T + rnd() * 8 * T, a = rnd() * 6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += rnd() - 0.5; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); } g.stroke(); } // cracks
  }
  const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * T, y * T)); g.stroke(); };
  for (const [k, col] of [[1.35, 'rgba(78,64,40,.45)'], [1, '#5a4a31']]) for (const l of L.trails) line(l, L.trailWidth * T * k, col);
  for (const l of L.trails) for (const e of [-0.5, 0.5]) line(l.map(([x, y]) => [x + e * 0.7, y + e]), 9, 'rgba(38,29,18,.45)'); // ruts
  if (L.river) for (const [k, col] of [[1.5, 'rgba(66,54,34,.8)'], [1.15, '#3f3a25'], [1, '#2b3a30']]) line(L.river, L.riverWidth * T * k, col);
  g.fillStyle = 'rgba(20,14,10,.35)'; for (let i = 0; i < 26; i++) { const r = 4 + rnd() * 16; g.beginPath(); g.ellipse(30.5 * T + (rnd() - 0.35) * 150, 20.5 * T + (rnd() - 0.5) * 40, r, r * 0.6, 0, 0, 7); g.fill(); } // oil under the car
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function grit() { // fine grain so the ground isn't a blur up close
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.55 ? `rgba(0,0,0,${Math.random() * 0.3})` : `rgba(255,255,235,${Math.random() * 0.16})`; const r = 1 + Math.random() * 3; g.fillRect(Math.random() * 256, Math.random() * 256, r, r); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(MW / 110, MH / 110); t.anisotropy = 16; return t;
}

export function buildLand(L) {
  const land = new THREE.Group(), jungle = L.theme === 'jungle', rnd = seeded(11), parts = [], add = (geo, mat = solidMat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; land.add(m); return m; };
  const flat = (w, h, mat) => add(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), mat, false);
  flat(6000, 6000, new THREE.MeshLambertMaterial({ color: THEMES[L.theme].outside })).position.set(CX, -1.5, CY);
  flat(MW, MH, new THREE.MeshLambertMaterial({ map: ground(L) })).position.set(CX, 0, CY);
  const fine = flat(MW, MH, new THREE.MeshLambertMaterial({ map: grit(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); fine.position.set(CX, 0, CY); fine.renderOrder = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = L.map[y * W + x], X = (x + 0.5) * T, Y = (y + 0.5) * T; if (v === 1) parts.push(...(jungle ? Art.ruin : Art.concrete)(X, Y, rnd)); else if (v === 5) parts.push(...Art.thicket(X, Y, rnd)); }
  for (const { kind, r: [x, y, w, h] } of L.blocks) parts.push(...Art[kind]((x + w / 2) * T, (y + h / 2) * T, w * T, h * T, rnd));
  for (const [x, y] of L.trees) { const X = (x + 0.5) * T, Y = (y + 0.5) * T; if (jungle) parts.push(...Art.jungleTree(X, Y, 1.1 + rnd() * 0.5, rnd)); else parts.push(...Art.pine(X, Y, 1.9, rnd), ...Art.bush(X, Y, 1, rnd)); }
  const onWay = (X, Y) => L.gates.some((g) => (g.w > g.h ? Math.abs(X - (g.x + g.w / 2) * T) < 130 && (g.y ? Y > CY : Y < CY) : Math.abs(Y - (g.y + g.h / 2) * T) < 130 && (g.x ? X > CX : X < CX)));
  for (let i = 0; i < 260; i++) { // forest outside, clear of the ways in
    const X = -700 + rnd() * (MW + 1400), Y = -700 + rnd() * (MH + 1400); if ((X > -50 && X < MW + 50 && Y > -50 && Y < MH + 50) || onWay(X, Y)) continue;
    parts.push(...(jungle ? Art.jungleTree(X, Y, 1.3 + rnd() * 0.7, rnd) : Art.pine(X, Y, 2 + rnd() * 1.6, rnd)));
  }
  if (jungle) for (let i = 0; i < 620; i++) { // undergrowth, only for looks
    const x = 1 + rnd() * (W - 2), y = 1 + rnd() * (H - 2), k = 0.8 + rnd() * 0.9, near = (x - 30.5) ** 2 + (y - 20.5) ** 2; if (L.solid(Math.floor(x), Math.floor(y)) || L.isWet(Math.floor(x), Math.floor(y)) || near < 14 || L.trails.some((l) => l.some((p, j) => j && between(x, y, l[j - 1], p) < 1.9))) continue; parts.push(...Art.fern(x * T, y * T, k, rnd));
  }
  const way = jungle ? '#4a3d29' : '#625e57'; for (const g of L.gates) { const across = g.w > g.h, x = (g.x + g.w / 2) * T, y = (g.y + g.h / 2) * T; parts.push(across ? box(150, 1, 700, x, -0.9, g.y ? MH + 350 : -350, way) : box(700, 1, 150, g.x ? MW + 350 : -350, -0.9, y, way)); } // roads carry on outside
  for (const [x, y, w, h] of L.bridges) { for (let i = 0; i < w * 3; i++) parts.push(box(11.5, 3, h * T - 8 + rnd() * 10, (x + (i + 0.5) / 3) * T, 0.2, (y + h / 2) * T, rnd() < 0.5 ? '#6b5335' : '#5a4429', (rnd() - 0.5) * 0.04)); for (const e of [0, 1]) for (let i = 0; i <= w; i += 2) parts.push(cyl(3, 3.5, 24, (x + i) * T, 10, (y + e * h) * T, '#4a3823', 6)); }
  add(model(parts));
  if (L.river) { // a sheet of water over the river bed, a little below knee height on whoever wades in
    const water = [], up = []; for (let i = 0; i < W * H; i++) if (L.wet[i]) { const x = (i % W) * T, y = Math.floor(i / W) * T; water.push(x, 0, y, x, 0, y + T, x + T, 0, y, x + T, 0, y, x, 0, y + T, x + T, 0, y + T); for (let k = 0; k < 6; k++) up.push(0, 1, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(water, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
    land.water = add(g, new THREE.MeshPhongMaterial({ color: '#4c6a5c', transparent: true, opacity: 0.42, shininess: 90, specular: '#c5d8cc', depthWrite: false }), false); land.water.position.y = 1.2; land.water.renderOrder = 1;
  }
  return land;
}
function between(x, y, [ax, ay], [bx, by]) { const dx = bx - ax, dy = by - ay, q = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(ax + dx * q - x, ay + dy * q - y); }
export function dropLand(land) { for (const m of land.children) { m.geometry.dispose(); if (m.material !== solidMat) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } } land.removeFromParent(); }

// Rain that follows the camera: one block of drops, repeated so it never seems to move along with you
export class Rain {
  constructor(scene) {
    const B = 300, p = []; for (let i = 0; i < 90; i++) { const x = Math.random() * B, y = Math.random() * B, z = Math.random() * B; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0]) p.push(x + a * B, y + b * B, z + c * B, x + a * B + 1, y + b * B + 17, z + c * B); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.B = B; this.m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b9d0cd', transparent: true, opacity: 0.3, depthWrite: false })); this.m.frustumCulled = false; scene.add(this.m);
  }
  draw(cam, now, on) { const B = this.B, s = (v) => Math.round(v / B) * B; this.m.visible = on > 0; this.m.material.opacity = 0.3 * on; this.m.position.set(s(cam.position.x), Math.floor(cam.position.y / B) * B - ((now * 0.75) % B) + B / 2, s(cam.position.z)); }
}
