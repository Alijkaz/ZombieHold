// What things look like: people, zombies, trees, buildings. Only shapes and colours, no game logic.
// Creatures return a finished geometry, facing +x and standing on y = 0. Scenery returns a list of parts (see models.js) which
// the map merges into one mesh: x, z = where it stands, k = size, rnd = random numbers 0..1 (always the same ones, so every player sees the same map).
import * as THREE from '../lib/three.min.js';
import { box, cyl, ball, model } from './models.js';

// ---------- people ----------
export const playerModel = (c) => model([
  box(10, 18, 16, 0, 25, 0, c), box(5, 14, 13, -7, 26, 0, '#3b3f35'), box(12, 3, 17, 0, 17, 0, '#2a2420'),
  ball(7, 0, 41, 0, '#e7b48c'), cyl(7.5, 8, 6, -0.5, 45, 0, c), box(6, 2, 11, 8, 43, 0, c),
  box(15, 5, 5, 8, 28, 9, c), box(16, 5, 5, 8, 27, -6, c, -0.6), box(4, 5, 5, 16, 27, 8, '#e7b48c'),
]);
export const playerLeg = () => model([box(7, 13, 6, 0, -7, 0, '#39404d'), box(10, 4, 7, 1.5, -14.5, 0, '#191714')]); // hangs from the hip at y = 0

// ---------- zombies, t = type: 0 walker, 1 runner, 2 brute, 3 bloater ----------
export const ZSKIN = ['#8aa85c', '#c0a548', '#7d93a6', '#a3b53c'];
const ZCLOTH = ['#4a5b6b', '#7a3f33', '#40354a', '#5c5a34'], ZPANTS = ['#3a352e', '#2c3440', '#241f2a', '#33301f'];
export const zBody = (t) => model([
  box(9, 18, 16, 1, 25, 0, ZCLOTH[t], 0, -0.15), box(9.5, 5, 7, 2, 21, 4, '#5a1712', 0, -0.15), box(6, 4, 6, 3.5, 34.5, 0, '#5a0f0b'),
  ...(t === 3 ? [ball(12, 5, 23, 0, ZSKIN[3]), ball(4, 13, 28, 5, '#d6e05a'), ball(3.5, 14, 20, -5, '#d6e05a'), ball(5, -5, 30, -4, '#d6e05a')] : []),
]);
export const zHead = (t) => model([ // turns around the neck at (3, 35)
  box(11, 11, 11, 2, 5, 0, ZSKIN[t], 0, -0.1),
  box(1, 2.5, 2.5, 8, 6, -3, '#ff2a1a'), box(1, 2.5, 2.5, 8, 6, 3, '#ff2a1a'), box(1, 2, 6, 7.6, 1.5, 0, '#2a0d0b'),
]);
export const zArm = (t) => model([box(18, 4.5, 4.5, 9, 0, 0, ZSKIN[t]), box(7, 5.5, 5.5, 3, 0, 0, ZCLOTH[t])]); // reaches along +x from the shoulder
export const zLeg = (t) => model([box(6, 16, 6, 0, -8, 0, ZPANTS[t]), box(9, 3, 6.5, 1.5, -15, 0, '#1d1a17')]); // hangs from the hip at y = 0

// ---------- crossroads ----------
export const pine = (x, z, k, rnd) => [
  cyl(4 * k, 6 * k, 34 * k, x, 17 * k, z, '#5a4028', 6),
  { g: new THREE.ConeGeometry(25 * k, 40 * k, 7), x, y: 44 * k, z, color: '#33552c', ry: rnd() * 3, rz: 0 },
  { g: new THREE.ConeGeometry(18 * k, 34 * k, 7), x, y: 66 * k, z, color: '#406a36', ry: rnd() * 3, rz: 0 },
];
export const bush = (x, z, k) => [ball(20 * k, x, 6 * k, z, '#3a5a30')];
export function house(X, Y, L, D) { // L x D = footprint along x and z
  const half = D / 2 + 8, a = Math.atan2(50, half), len = Math.hypot(50, half), parts = [box(L, 110, D, X, 55, Y, '#a08e78'), box(L + 3, 8, D + 3, X, 4, Y, '#5a5148')];
  for (let i = 0; i < L / 40 - 1; i += 2) for (const e of [-1, 1]) parts.push(box(22, 20, 2, X - L / 2 + 40 + i * 40, 32, Y + (e * D) / 2, i === 2 && e > 0 ? '#4b3324' : '#20282e'), box(26, 3, 4, X - L / 2 + 40 + i * 40, 21, Y + (e * D) / 2, '#d5cbb8'));
  for (const e of [-1, 1]) { const g = new THREE.BoxGeometry(L + 16, 5, len + 2).rotateX(e * a); parts.push({ g, x: X, y: 110 + 25, z: Y + (e * half) / 2, color: e > 0 ? '#7a4538' : '#6b3b30', ry: 0, rz: 0 }); }
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 42)]), { depth: L - 2, bevelEnabled: false }).translate(0, 0, 1 - L / 2).rotateY(Math.PI / 2); // triangle walls under the roof
  parts.push({ g: gable, x: X, y: 110, z: Y, color: '#8d7c68', ry: 0, rz: 0 }, box(18, 60, 18, X + L / 4, 155, Y - D / 5, '#5d4a42')); return parts;
}
export const concrete = (x, z, rnd) => [box(40, 88 + rnd() * 3, 40, x, 44, z, rnd() < 0.5 ? '#7d868b' : '#747d82'), box(40, 6, 40, x, 92, z, '#929ba0'), box(41, 10, 41, x, 5, z, '#596166')]; // one 40 x 40 wall tile, at least 88 high

// ---------- jungle ----------
export const jungleTree = (x, z, k, rnd) => [
  cyl(7 * k, 13 * k, 130 * k, x, 65 * k, z, '#4a3a26', 7),
  ...[0, 1, 2, 3].map((i) => ball(38 * k, x + Math.cos(i * 1.6) * 26 * k, (125 + rnd() * 25) * k, z + Math.sin(i * 1.6) * 26 * k, i % 2 ? '#1f4a26' : '#2a5a2b')),
];
export const thicket = (x, z, rnd) => [ // one solid 40 x 40 tile of jungle nobody gets through, at least 90 high
  ball(30, x, 18, z, '#1d4022'), ball(26 + rnd() * 8, x + rnd() * 10 - 5, 58, z + rnd() * 10 - 5, '#265229'), ball(20 + rnd() * 10, x, 92, z, '#2e5f2d'),
];
export const fern = (x, z, k, rnd) => [0, 1, 2, 3, 4].map((i) => box(22 * k, 1, 6 * k, x + Math.cos(i * 1.257) * 9 * k, 7 * k, z + Math.sin(i * 1.257) * 9 * k, rnd() < 0.5 ? '#3a7434' : '#2f6530', -i * 1.257, 0.5));
export const ruin = (x, z, rnd) => [box(40, 60, 40, x, 30, z, '#6d7564'), box(38, 34 + rnd() * 6, 38, x, 75, z, '#7b8370'), box(41, 6, 41, x, 58, z, '#4c6540')]; // one tile of old stone wall, at least 90 high
export const temple = (X, Z, L, D) => [0, 1, 2, 3].flatMap((i) => [box(L - i * 56, 45, D - i * 56, X, 22 + i * 45, Z, i % 2 ? '#7b8370' : '#6d7564'), box(L - i * 56 + 3, 5, D - i * 56 + 3, X, 44 + i * 45, Z, '#4c6540')]);
export const plane = (X, Z, L, D) => [cyl(D * 0.45, D * 0.4, L, X, D * 0.35, Z, '#a9adab', 12, Math.PI / 2), box(L * 0.18, 5, D * 1.6, X, D * 0.4, Z, '#8d9290'), box(L * 0.14, D * 0.9, 5, X + L * 0.43, D * 0.9, Z, '#a33a2c')]; // crashed; nose towards -x
