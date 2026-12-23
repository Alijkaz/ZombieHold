// What people look like: the players, each with their own face and gear, and the shopkeeper with the stall.
// Everything faces +x and stands on y = 0, except the stall, whose front is towards +z.
import { model, Shape, seeded, lit, mix } from './models.js';
const clamp = (v) => Math.max(0, Math.min(1, v));
const DARK = '#171816', BRASS = '#d9a93a', WHITE = '#e9e4d6';
const both = (f) => { f(-1); f(1); };
const at = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);

// ---------- a face ----------
// The head is centred on x = 0.8, chin at 36.6, eyes at 41.6, top of the skull at 47
function face(s, { skin, hair, beard = 0, lash = 0, old = 0, brow = hair }) {
  const shade = lit(skin, 0.78), warm = mix(skin, '#b0503c', 0.28);
  s.loft([{ y: 33.4, x: 0, a: 2.7, b: 2.7, c: shade }, { y: 38, x: 0.2, a: 2.7, b: 2.7, c: shade }], 8); // neck
  s.loft([{ y: 36.5, x: 2, a: 2, b: 1.8, c: shade, e: skin }, { y: 37.4, x: 1.7, a: 3.1, b: 2.8, c: skin }, { y: 39.3, x: 1.1, a: 4, b: 3.7, c: skin }, { y: 41.6, x: 0.7, a: 4.4, b: 4.1, c: skin }, { y: 44.2, x: 0.5, a: 4.6, b: 4.2, c: skin }, { y: 46.2, x: 0.3, a: 3.7, b: 3.4, c: skin }, { y: 47.2, x: 0.1, a: 1.8, b: 1.7, c: skin }], 12, { cap: 'ab' });
  s.box(1.5, 2.6, 1.3, 5.3, 40.6, 0, lit(skin, 1.05), { rot: [0, 0, 0.2], top: 0.55 }); s.box(1.3, 0.8, 1.9, 5.5, 39.6, 0, warm, { top: 0.8 }); // nose
  s.box(0.7, 0.42, 2.3, 4.85, 38.35, 0, lit(warm, 0.75)); s.box(0.7, 0.4, 1.8, 4.8, 37.95, 0, warm); // lips
  both((k) => {
    s.box(0.5, 0.95, 1.6, 4.85, 41.75, k * 1.75, WHITE); s.box(0.3, 0.75, 0.75, 5.05, 41.7, k * 1.65, '#2c2118'); s.box(0.7, 0.35 + lash * 0.2, 1.9, 4.95, 42.35, k * 1.8, lash ? '#241a16' : shade); s.box(0.8, 0.5, 2.1, 4.95, 43.1, k * 1.8, brow, { rot: [k * -0.12, 0, 0] }); // eyes
    s.box(1.5, 2.2, 0.7, 0.8, 41.2, k * 4.35, skin, { rot: [0, k * 0.3, 0], top: 1.15 }); s.box(0.8, 1.2, 0.3, 0.9, 41.3, k * 4.7, warm); // ears
    if (old) { s.box(0.3, 0.2, 1.5, 4.85, 40.95, k * 1.9, shade); s.box(0.3, 1.4, 0.25, 4.6, 39.2, k * 1.9, shade, { rot: [k * 0.4, 0, 0] }); }
  });
  if (old) for (const y of [44.1, 44.8]) s.box(0.3, 0.18, 3.6, 4.95 - (y - 44) * 0.3, y, 0, shade);
  if (beard) { // 1 = short, 2 = full, 3 = long
    s.loft([{ y: 36.4 - beard * 1.1 - (beard > 2 ? 2.4 : 0), x: 2.8, a: 0.9, b: 0.9 + beard * 0.2, c: lit(hair, 0.8), e: hair }, { y: 36.6, x: 1.9, a: 2.8 + beard * 0.25, b: 2.6 + beard * 0.2, c: hair }, { y: 38, x: 1.5, a: 3.3 + beard * 0.2, b: 3.4 + beard * 0.15, c: hair }, { y: 40.2, x: 0.9, a: 3.6, b: 4.15, c: hair }], 11, { cap: 'a' });
    s.box(0.9, 0.7, 3.4, 5.1, 38.95, 0, hair, { top: [1, 0.7] }); both((k) => { s.box(0.8, 1.5, 0.7, 4.9, 38.2, k * 1.7, hair); s.box(1.5, 2.6, 0.5, 1.4, 41, k * 4.05, hair); });
  }
}
const mop = (s, c, back = 39) => { // hair: leaves the face free
  s.loft([{ y: back, x: -0.4, a: 4.2, b: 4.2, c: (j) => (j < 3 || j > 8 ? 0 : lit(c, 0.8)), e: c }, { y: 42, x: 0, a: 4.8, b: 4.5, c: (j) => (j < 2 || j > 9 ? 0 : c) }, { y: 44.4, x: 0.3, a: 5, b: 4.7, c }, { y: 46.6, x: 0.1, a: 4.2, b: 3.9, c: lit(c, 1.15) }, { y: 48, x: -0.2, a: 2, b: 2, c: lit(c, 1.15) }], 12, { cap: 'b' });
  for (let i = 0; i < 5; i++) s.box(1.6, 1.5, 1.7, 4.3, 45, -3 + i * 1.5, lit(c, 0.9 + (i % 2) * 0.25), { rot: [0.25, 0, -0.45 + (i % 3) * 0.1], top: 1.2 });
};
const peak = (s, c, x = 6.2, y = 44.3) => { s.box(4.2, 0.6, 6.6, x, y, 0, c, { rot: [0, 0, -0.16], top: [0.95, 0.9] }); s.box(1.6, 0.55, 5, x + 2.2, y - 0.4, 0, c, { rot: [0, 0, -0.2] }); };
const dome = (s, c, e = lit(c, 1.15), y = 44) => s.loft([{ y, x: 0.1, a: 5.1, b: 4.8, c: lit(c, 0.85) }, { y: y + 0.9, x: 0.1, a: 5.15, b: 4.85, c, e }, { y: y + 2.8, x: 0, a: 4.5, b: 4.2, c, e }, { y: y + 4.3, x: -0.2, a: 2.4, b: 2.3, c: e }], 12, { cap: 'ab' });
const goggles = (s, y, glass, x = 0) => { s.box(1.5, 2.6, 7.4, 5 + x, y, 0, DARK, { top: 0.95 }); both((k) => { s.box(0.5, 1.8, 2.9, 5.75 + x, y, k * 1.8, glass); s.box(0.1, 0.5, 1.1, 6.02 + x, y + 0.4, k * 1.8 + 0.6, lit(glass, 2.4), { rot: [0.5, 0, 0] }); }); s.loft([{ y: y - 0.7, x: 0.4, a: 5.2, b: 4.9, c: '#33352f' }, { y: y + 0.7, x: 0.4, a: 5.2, b: 4.9, c: '#33352f' }], 12); };
const muffs = (s, y, c) => both((k) => { s.loft([{ z: k * 4.4, x: 0.6, y, a: 2.1, b: 2.1, c: DARK }, { z: k * 5.3, x: 0.6, y, a: 2.1, b: 2.1, c }, { z: k * 6, x: 0.6, y, a: 1.4, b: 1.4, c, k: lit(c, 1.3) }], 8, { axis: 'z', cap: 'b' }); });

// ---------- players: colour -> who it is ----------
const HATS = {
  helmet(s, c) {
    dome(s, c, lit(c, 1.15), 43.8); s.loft([{ y: 40.6, x: -0.6, a: 5.4, b: 5.3, c: (j) => (j < 3 || j > 8 ? 0 : lit(c, 0.7)), e: c }, { y: 44, x: 0, a: 5.7, b: 5.4, c, e: lit(c, 1.1) }, { y: 46.4, x: 0, a: 5, b: 4.7, c, e: lit(c, 1.2) }, { y: 48.6, x: -0.2, a: 2.8, b: 2.7, c: lit(c, 1.2) }], 12, { cap: 'b' });
    s.box(1.8, 0.7, 7.4, 5.7, 44.2, 0, lit(c, 0.6), { rot: [0, 0, -0.2] }); s.box(1.3, 1.9, 2.2, 5.3, 46.1, 0, DARK, { rot: [0, 0, 0.35] }); both((k) => { s.box(5.4, 0.8, 0.5, 0.2, 44.6, k * 5.3, DARK); s.box(0.7, 5, 0.4, 2.2, 39.4, k * 3.9, '#2a2c26', { rot: [0, 0, 0.35] }); }); s.box(2.6, 2, 0.4, -3, 46.6, 3.6, WHITE, { rot: [-0.7, 0.5, 0] });
    goggles(s, 46.4, [0.3, 0.42, 0.45], 0.1);
  },
  cap(s, c) { dome(s, c); peak(s, lit(c, 0.7)); s.box(0.5, 1.7, 2.4, 4.95, 46, 0, WHITE, { rot: [0, 0, 0.3] }); s.box(1, 0.5, 1, -0.2, 48.5, 0, lit(c, 0.7)); },
  bandana(s, c, o) { mop(s, o.hair, 37.5); s.loft([{ y: 43.6, x: 0.3, a: 5.15, b: 4.85, c }, { y: 45.3, x: 0.3, a: 5.1, b: 4.8, c: lit(c, 0.8) }], 12); s.tube([[-4.6, 44.6, 0.6, 0.9], [-7, 43, 1.2, 0.7], [-8, 40, 1.4, 0]], 4, c); s.tube([[-4.6, 44.4, -0.2, 0.9], [-7.2, 42, -0.8, 0.7], [-7.6, 38.6, -1.2, 0]], 4, lit(c, 0.8)); s.tube([[-3.6, 46, 0, 1.6], [-6.6, 45.4, 0, 1.9], [-8, 41, 0, 1.6], [-7.4, 36, 0, 0]], 7, o.hair, lit(o.hair, 1.3)); },
  boonie(s, c) { dome(s, c, lit(c, 1.05)); s.loft([{ y: 43.4, x: 0.4, a: 8.2, b: 7.8, c: lit(c, 0.8), w: (j) => (j % 6 === 3 ? 1.4 : 0) }, { y: 44.4, x: 0.2, a: 5.2, b: 4.9, c: lit(c, 0.95) }], 12, { cap: 'a' }); s.loft([{ y: 44.4, x: 0.1, a: 5.3, b: 5, c: '#3a3324' }, { y: 45.5, x: 0.1, a: 5.2, b: 4.9, c: '#3a3324' }], 12); both((k) => s.box(0.4, 7, 0.4, 1.8, 40, k * 4.3, '#3a3324', { rot: [0, 0, 0.35] })); },
  hood(s, c) { // hood and gas mask
    s.loft([{ y: 34.4, x: -0.6, a: 5, b: 5.6, c: lit(c, 0.7) }, { y: 38, x: -0.6, a: 5.4, b: 5.4, c: (j) => (j < 1 || j > 10 ? 0 : lit(c, 0.85)), e: c }, { y: 43, x: -0.2, a: 5.9, b: 5.5, c: (j) => (j < 1 || j > 10 ? 0 : c) }, { y: 46, x: 0.4, a: 5.6, b: 4.9, c }, { y: 48.6, x: -0.6, a: 3, b: 2.7, c: lit(c, 1.15) }], 12, { cap: 'b' });
    s.loft([{ y: 36.4, x: 2.6, a: 2.6, b: 2.4, c: '#24272a' }, { y: 39, x: 1.9, a: 4.3, b: 3.9, c: '#2c3033' }, { y: 43.8, x: 1.4, a: 4.8, b: 4.5, c: '#24272a' }, { y: 47, x: 0.9, a: 4.2, b: 3.8, c: '#24272a' }], 10, { cap: 'ab' }); both((k) => { s.loft([{ x: 5, y: 41.8, z: k * 1.9, a: 1.5, b: 1.5, c: '#4a5055' }, { x: 5.9, y: 41.8, z: k * 2, a: 1.4, b: 1.4, c: '#4a5055', k: [0.5, 0.36, 0.1] }], 9, { axis: 'x', cap: 'b' }); s.loft([{ x: 4, y: 38.2, z: k * 2.4, a: 1.5, b: 1.5, c: '#3c4246' }, { x: 6, y: 37.4, z: k * 3.9, a: 1.5, b: 1.5, c: '#59626a', k: '#8a9298' }], 8, { axis: 'x', cap: 'b' }); }); s.box(1.8, 3, 1.9, 5.8, 40.6, 0, '#2c3033', { top: 0.7 }); s.box(1.6, 1.9, 1.7, 6, 38.6, 0, '#3c4246'); s.box(0.3, 1, 1, 6.9, 38.6, 0, '#8a9298');
  },
  hardhat(s, c) { const y = '#d8b02a'; dome(s, y, lit(y, 1.15), 44.2); s.loft([{ y: 43.7, x: 0.7, a: 6.6, b: 5.8, c: lit(y, 0.75) }, { y: 44.6, x: 0.4, a: 5.3, b: 5, c: y }], 12, { cap: 'a' }); s.box(8, 0.8, 1.3, -0.2, 48.4, 0, lit(y, 1.2)); s.box(0.6, 1.8, 2.4, 5, 46.2, 0, c, { rot: [0, 0, 0.3] }); muffs(s, 41.4, c); },
  beanie(s, c) { dome(s, c, lit(c, 1.1), 44.4); s.loft([{ y: 43.2, x: 0.2, a: 5.25, b: 4.95, c: lit(c, 0.65) }, { y: 45.4, x: 0.2, a: 5.3, b: 5, c: lit(c, 0.7) }], 12); for (let i = 0; i < 12; i++) { const a = i * 0.5236; s.box(0.35, 2.2, 0.5, 0.2 + Math.cos(a) * 5.25, 44.3, Math.sin(a) * 4.95, lit(c, 0.9), { rot: [0, -a, 0] }); } s.blob(-0.3, 49.4, 0, 1.7, 1.5, 1.7, lit(c, 1.3), { detail: 0 }); },
  visor(s, c, o) { mop(s, o.hair, 38.4); s.loft([{ y: 43.8, x: 0.3, a: 5.2, b: 4.9, c }, { y: 45.6, x: 0.3, a: 5.1, b: 4.8, c }], 12); peak(s, lit(c, 0.75), 6.3, 44.3); both((k) => s.tube([[0, 42, k * 4.4, 1.3], [-1, 38, k * 5, 1.2], [0.6, 33, k * 5.4, 0]], 5, o.hair, lit(o.hair, 1.25))); },
};
export const COLORS = ['#4fc3ff', '#ffb52e', '#ff7ac8', '#9dff6a', '#c69bff', '#ff8552', '#5affd6', '#fff27a'];
const LOOKS = [
  { hat: 'helmet', skin: '#d3a07a', hair: '#4a3324', beard: 1, pack: 'roll' },
  { hat: 'cap', skin: '#c98f66', hair: '#6b3a1c', beard: 2, pack: 'roll', shades: true },
  { hat: 'bandana', skin: '#e0b08c', hair: '#3a2218', lash: 1, pack: 'slim' },
  { hat: 'boonie', skin: '#7a4e34', hair: '#1c1613', beard: 1, pack: 'big' },
  { hat: 'hood', skin: '#d3a07a', hair: '#1c1613', pack: 'slim' },
  { hat: 'hardhat', skin: '#8d5b3c', hair: '#1c1613', beard: 2, pack: 'tools' },
  { hat: 'beanie', skin: '#dba985', hair: '#8a5a30', beard: 3, pack: 'big' },
  { hat: 'visor', skin: '#b87d56', hair: '#8f3d1e', lash: 1, pack: 'tools', glasses: true },
];
const PACKS = {
  roll(s, strap) {
    s.box(5.6, 12.5, 11.5, -7, 26.4, 0, '#4d4b36', { top: [0.75, 0.86], skip: '+x' }); s.box(2.6, 6, 8, -10.2, 23.4, 0, '#434231', { top: 0.85 }); s.box(2.8, 1.6, 8.4, -10.3, 26.4, 0, '#5a583f', { top: 0.8 }); s.box(6, 2.2, 11.6, -7, 32, 0, '#3a3a2b', { top: 0.9 });
    s.loft([{ z: -7.6, x: -7, y: 34.6, a: 2.3, b: 2.3, c: '#6d5b3c' }, { z: 7.6, x: -7, y: 34.6, a: 2.3, b: 2.3, c: '#6d5b3c', k: '#4e4029' }], 9, { axis: 'z', cap: 'ab' }); for (const z of [-4.4, 4.4]) s.box(5.1, 5.1, 1, -7, 34.6, z, strap); both((k) => { s.box(0.8, 11, 1.2, -10.6, 27, k * 3.2, strap, { rot: [0, 0, -0.12] }); s.box(0.5, 0.9, 1.6, -11.9, 24.9, k * 3.2, BRASS); s.box(3.6, 5, 2, -7, 23.6, k * 6.4, '#434231', { top: 0.85 }); });
  },
  slim(s, strap) { // a small pack with a crowbar strapped on
    s.box(4.4, 11.5, 9.6, -6.6, 26.6, 0, '#3b4048', { top: [0.7, 0.8], skip: '+x' }); s.box(1.8, 5, 7, -9, 24, 0, '#30343b', { top: 0.85 }); s.box(4.6, 1.8, 9, -6.5, 32, 0, '#30343b', { top: 0.85 }); for (const y of [23, 28.6]) s.box(0.6, 0.9, 9.4, -9.4 + (y - 23) * 0.12, y + 1, 0, strap);
    s.tube([[-10.2, 16.6, 5.4, 0.55], [-9.4, 27, 0, 0.55], [-8.6, 37, -5, 0.55], [-9, 38.6, -6.6, 0.6], [-10.2, 38, -7.6, 0.3]], 6, '#8e2a20', '#8e2a20', 'a');
  },
  big(s, strap) { // hiking pack, with a pan
    s.box(7.4, 14, 11, -7.8, 26, 0, '#5b4a30', { top: [0.9, 0.95], skip: '+x' }); s.box(7.8, 3, 11.6, -7.6, 34.2, 0, '#46391f', { top: [0.7, 0.8] }); s.box(2, 7, 8.6, -11.9, 23, 0, '#4b3d25', { top: 0.9 }); both((k) => { s.box(4.6, 8, 2.2, -7.6, 23.6, k * 6.4, '#4b3d25', { top: 0.8 }); s.box(0.6, 13, 1, -11.8, 28.4, k * 3, strap, { rot: [0, 0, -0.03] }); });
    s.loft([{ x: -13.2, y: 24, a: 3.2, b: 3.2, c: '#2b2e30', k: '#3a3e41' }, { x: -12.4, y: 24, a: 3.6, b: 3.6, c: '#2b2e30' }], 10, { axis: 'x', cap: 'a' }); s.box(0.5, 6, 0.9, -12.7, 30, 0, '#2b2e30'); s.loft([{ y: 19.5, x: -7, z: 8, a: 1.6, b: 1.6, c: '#7d98a6' }, { y: 24.6, x: -7, z: 8, a: 1.6, b: 1.6, c: '#7d98a6' }, { y: 26, x: -7, z: 8, a: 0.8, b: 0.8, c: DARK }], 8, { cap: 'ab' });
  },
  tools(s, strap) { // canvas roll with a hatchet and a spanner
    s.box(5, 11, 10.6, -6.8, 26, 0, '#6a5638', { top: [0.8, 0.9], skip: '+x' }); s.box(2, 4.6, 9, -9.8, 22.6, 0, '#574629', { top: 0.9 }); both((k) => s.box(0.7, 11.4, 1, -9.7, 27, k * 3.6, strap, { rot: [0, 0, -0.08] })); s.box(5.2, 1.6, 10, -6.8, 32, 0, '#574629', { top: 0.85 });
    s.tube([[-10.6, 19, 2, 0.5], [-9.4, 35, 2, 0.5]], 6, '#7d5a34', '#7d5a34', 'ab'); s.box(1, 3, 4.6, -9.6, 35, 3.6, '#8e989d', { top: [1, 1.2] }); s.box(1.1, 1.4, 2.2, -9.6, 35, 0.8, '#8e2a20'); s.tube([[-10.8, 21, -2.4, 0.5], [-9.8, 32, -2.4, 0.5]], 5, '#8e989d'); s.box(0.8, 2.4, 2.6, -9.7, 33, -2.4, '#8e989d');
  },
};
// a hand in a fingerless glove, closed around something: p = the wrist, d = +1 or -1, the side the knuckles are on
const fist = (s, x, y, z, d, glove, skin) => {
  s.box(4, 3.4, 2.8, x, y, z, glove, { top: 0.88 }); s.box(2.6, 0.5, 2, x, y + 1.7, z, '#3c3a35');
  for (let i = 0; i < 4; i++) { s.box(1, 1.7, 1.2, x + 1.4 - i * 0.95, y + 0.6, z + d * 1.7, glove, { rot: [d * 0.25, 0, 0] }); s.box(0.9, 1.3, 1, x + 1.4 - i * 0.95, y - 0.7, z + d * 1.9, skin); } s.box(2.6, 1, 1, x + 1.3, y + 1.4, z - d * 1.1, glove, { rot: [0, 0, 0.15] }); s.box(1.1, 0.8, 0.85, x + 2.9, y + 1.6, z - d * 1.1, skin);
};

// pistol = arms out in front with both hands on a small gun, otherwise as if holding a long one
export const playerModel = (c, pistol = false) => {
  const o = LOOKS[Math.max(0, COLORS.indexOf(c))], s = new Shape(seeded(5), 0.05), cloth = mix(c, '#3c3d38', 0.5), dark = lit(cloth, 0.62), vest = '#3d4234', strap = '#262821', glove = '#23211e', pants = '#39404d';
  // trunk: trousers, jacket with a hem, belt with buckle and pouches
  s.loft([{ y: 14.2, a: 3.8, b: 5.8, c: pants }, { y: 18.5, x: 0.2, a: 4.5, b: 6.3, c: pants }], 12, { cap: 'a' });
  s.loft([{ y: 16.4, a: 5.1, b: 7.2, c: dark }, { y: 17.4, a: 5, b: 7, c: cloth }, { y: 21, x: 0.2, a: 4.7, b: 6.7, c: cloth }, { y: 27, x: 0.5, a: 5.2, b: 7.9, c: cloth }, { y: 31.6, x: 0.3, a: 4.9, b: 8.5, c: cloth }, { y: 34, x: 0.1, a: 3.9, b: 6.2, c: cloth, e: dark }, { y: 35.6, a: 3.2, b: 4, c: dark }], 12, { cap: 'b' });
  s.loft([{ y: 17.6, a: 5.5, b: 7.4, c: strap }, { y: 19.4, a: 5.4, b: 7.3, c: strap }], 12); s.box(0.8, 2.2, 2.8, 5.5, 18.5, 0, '#8c8565'); s.box(0.9, 1.2, 1.6, 5.6, 18.5, 0, strap); s.box(4, 4.4, 2.8, 1.5, 17, -7.3, vest, { top: 1.1 }); s.box(4.2, 1.4, 3, 1.5, 18.9, -7.4, lit(vest, 0.75)); s.box(3, 5, 4.6, -4.6, 17.8, 3, vest); s.loft([{ y: 15, x: -4.6, z: -3.4, a: 1.7, b: 1.7, c: '#56603f' }, { y: 19.6, x: -4.6, z: -3.4, a: 1.7, b: 1.7, c: '#56603f' }, { y: 20.6, x: -4.6, z: -3.4, a: 0.8, b: 0.8, c: DARK }], 8, { cap: 'ab' });
  // armour vest: webbing, magazines, first aid, radio, a knife
  s.loft([{ y: 20.5, x: 0.4, a: 6, b: 7.2, c: lit(vest, 0.8), e: vest }, { y: 27, x: 0.7, a: 6.4, b: 7.9, c: vest }, { y: 31.5, x: 0.6, a: 5.8, b: 7, c: vest, k: vest }], 12, { cap: 'b' }); s.loft([{ y: 21.4, x: 0.45, a: 6.25, b: 7.5, c: strap }, { y: 22.4, x: 0.5, a: 6.3, b: 7.6, c: strap }], 12);
  both((k) => { s.box(8.6, 1.5, 2.6, 0.2, 33, k * 5, vest, { rot: [k * 0.25, 0, 0] }); s.box(1, 0.5, 2.8, 3.4, 33.7, k * 5, BRASS, { rot: [k * 0.25, 0, 0] }); }); for (const y of [27.4, 28.7, 30]) s.box(0.3, 0.45, 9, 6.75 - (y - 27) * 0.12, y, 0, lit(vest, 0.65));
  for (const z of [-3.8, 0, 3.8]) { s.box(2.2, 4.6, 3.2, 6.6, 23.2, z, lit(vest, 1.18), { top: 0.92, skip: '-x' }); s.box(1.5, 1.8, 2.3, 6.7, 25.6, z, '#4a5055'); s.box(2.5, 0.6, 0.9, 6.7, 25, z, strap); s.box(0.2, 0.6, 0.6, 7.8, 24, z, BRASS); }
  s.box(1.2, 2.6, 3.4, 6.8, 29, 1.6, lit(cloth, 1.2), { skip: '-x' }); s.box(1.4, 0.5, 2.2, 6.9, 29, 1.6, WHITE); s.box(1.4, 1.8, 0.5, 6.9, 29, 1.6, WHITE); // first aid
  s.box(1.8, 4.6, 2, 6.2, 30, -4.8, DARK); s.box(0.3, 1.2, 1.3, 7.2, 31, -4.8, [0.2, 0.5, 0.2]); s.tube([[6.2, 32, -5.4, 0.35], [5.6, 39, -6, 0.15]], 4, '#111'); s.tube([[6.4, 32, -4.2, 0.2], [4.8, 34.6, -4.6, 0.2], [2, 36, -4.8, 0.2]], 4, '#111'); s.box(1, 4.4, 1.1, 6.4, 29.4, 5.4, '#4c3a22', { rot: [0.15, 0, 0] }); s.box(1, 2, 0.9, 6.2, 32.2, 5.8, DARK, { rot: [0.15, 0, 0] });
  PACKS[o.pack](s, strap); both((k) => s.tube([[4.2, 33.6, k * 4.6, 0.6], [0.4, 35, k * 4.8, 0.6], [-4.6, 32.6, k * 4.4, 0.6]], 4, strap));
  // head
  face(s, o); if (o.shades) { both((k) => s.box(0.6, 1.5, 2.6, 5.5, 41.8, k * 1.75, '#101214', { top: 1.1 })); s.box(0.5, 0.4, 7.8, 5.2, 42.4, 0, '#101214'); both((k) => s.box(4.6, 0.4, 0.3, 3, 42.4, k * 4.2, '#101214')); }
  if (o.glasses) both((k) => { for (const [h, w, y, z] of [[0.3, 2.6, 42.6, 0], [0.3, 2.6, 40.8, 0], [2, 0.3, 41.7, 1.2], [2, 0.3, 41.7, -1.2]]) s.box(0.35, h, w, 5.7, y, k * 1.8 + z, '#2a1d14'); s.box(4.6, 0.3, 0.25, 3.2, 42.3, k * 4.3, '#2a1d14'); });
  s.loft([{ y: 43, x: 0, a: 4.75, b: 4.45, c: (j) => (j < 2 || j > 9 ? 0 : o.hair) }, { y: 45, x: 0, a: 4.8, b: 4.5, c: o.hair }], 12); HATS[o.hat](s, cloth, o);
  s.loft([{ y: 33.6, x: 0.3, a: 4.5, b: 4.9, c: lit(c, 0.42), e: lit(c, 0.6) }, { y: 35.2, x: 0.7, a: 4.5, b: 4.6, c: lit(c, 0.6), e: lit(c, 0.45) }, { y: 36.4, x: 0.5, a: 3.4, b: 3.5, c: lit(c, 0.5) }], 10, { cap: 'b' }); s.box(1, 5, 3.2, 5.4, 32.2, 1.4, lit(c, 0.5), { rot: [0.15, 0, 0.12], top: 1.2 }); // scarf in your colour
  // arms: shoulder pads, folds at the elbow, cuffs, gloves
  const sleeve = (a, b, e) => {
    s.tube([[...a, 2.8], [...at(a, b, 0.35), 3.05], [...at(a, b, 0.8), 2.6], [...b, 2.7]], 9, cloth, cloth, 'ab'); s.tube([[...b, 2.7], [...at(b, e, 0.2), 2.75], [...at(b, e, 0.28), 2.4], [...at(b, e, 0.75), 2.1]], 9, cloth, cloth, 'ab'); s.tube([[...at(b, e, 0.68), 2.45], [...at(b, e, 0.82), 2.35]], 9, dark, dark, 'ab'); s.tube([[...at(b, e, 0.8), 1.8], [...e, 1.7]], 8, glove, glove, 'ab');
    s.blob(...b, 2.95, 2.7, 2.8, '#2b2d28', { detail: 1, rough: 0.03 }); s.blob(a[0], a[1] + 0.7, a[2] * 0.98, 3.7, 3.2, 3.2, vest, { detail: 1, rough: 0.03 });
  };
  const R = [11.2, 23.4, 8.3], Lh = pistol ? [13.4, 21.6, 6.6] : [21, 23.8, 7.4];
  sleeve([0.6, 31, 8.6], [3.6, 23.2, 11.6], [9.6, 23.2, 8.8]); if (pistol) sleeve([0.6, 31, -8.6], [6.4, 22.8, -6.6], [12, 21.8, 4.4]); else sleeve([0.6, 31, -8.6], [9.6, 23.4, -6.4], [19.4, 23.4, 5.2]);
  fist(s, ...R, 1, glove, o.skin); fist(s, ...Lh, 1, glove, o.skin); s.tube([[8, 23.2, 9.4, 2.2], [8.8, 23.2, 9.1, 2.2]], 8, '#3a2c1c', '#3a2c1c', 'ab'); s.box(1.4, 0.5, 1.4, 8.4, 25.4, 9.2, [0.3, 0.45, 0.5]); // a watch
  s.box(2.6, 1.8, 0.3, 1.8, 29.4, 11.7, lit(c, 0.75), { rot: [0.3, 0.1, 0] }); // patch on the sleeve
  s.shade((x, y) => 0.74 + 0.26 * clamp((y - 14) / 14)); return model([s.part()]);
};
export const playerLeg = () => { // hangs from the hip at y = 0
  const s = new Shape(seeded(6), 0.05), p = '#39404d', d = '#2c323d', boot = '#2b241e', sole = '#0f0d0c';
  s.loft([{ y: 1.4, a: 3.8, b: 3.4, c: p }, { y: -3, x: 0.2, a: 3.9, b: 3.5, c: p, e: d }, { y: -5.8, x: 0.4, a: 3.1, b: 3, c: d, e: p }, { y: -7.4, x: 0.5, a: 3, b: 2.9, c: p, e: d }, { y: -8.6, x: 0.2, a: 2.8, b: 2.7, c: d, e: p }, { y: -10.6, x: -0.1, a: 3.2, b: 3.1, c: p }, { y: -11.6, x: 0, a: 3.4, b: 3.2, c: d }, { y: -12, x: 0, a: 2.7, b: 2.6, c: d }], 10, { cap: 'a' });
  s.box(1.6, 3.8, 4.2, 3, -7.2, 0, '#262822', { top: 0.8, rot: [0, 0, 0.05] }); s.box(0.8, 1.8, 2.8, 3.8, -7.1, 0, '#3a3d34', { top: 0.8 }); for (const y of [-6.2, -8.4]) s.loft([{ y, x: 0.4, a: 3.2, b: 3.1, c: '#1e201c' }, { y: y - 0.6, x: 0.4, a: 3.2, b: 3.1, c: '#1e201c' }], 10); // knee pad
  s.box(4, 4, 1.4, 0, -3.2, 3.3, lit(p, 0.85)); s.box(4.2, 1.2, 1.6, 0, -1.6, 3.4, lit(p, 1.15)); s.box(0.5, 0.5, 0.2, 0, -1.9, 4.25, DARK); // pocket
  s.loft([{ y: -11.4, x: 0, a: 2.9, b: 2.7, c: '#4a3d30' }, { y: -12.1, x: 0, a: 2.9, b: 2.7, c: boot }, { y: -14.2, x: 0.2, a: 3, b: 2.7, c: boot }], 10, { cap: 'a' }); s.box(5, 2.8, 5, 0.1, -14.4, 0, boot, { top: 0.9 }); s.loft([{ x: 1.4, y: -14.1, a: 1.7, b: 2.6, c: boot }, { x: 4, y: -14.5, a: 1.4, b: 2.7, c: lit(boot, 1.25) }, { x: 6, y: -14.9, a: 0.9, b: 2, c: lit(boot, 1.25) }], 10, { axis: 'x', cap: 'b' });
  s.box(4, 1, 5.2, -0.6, -15.8, 0, sole); s.box(5.2, 0.8, 5.6, 3.6, -15.9, 0, sole, { top: 1 }); for (let i = 0; i < 4; i++) s.box(0.5, 0.35, 2.4, 2.9 + i * 0.55, -12.2 - i * 0.55, 0, '#8a7d66', { rot: [i % 2 ? 0.2 : -0.2, 0, -0.5] }); // laces
  return model([s.part()]);
};

// ---------- the shopkeeper: an old trader. Body and head are separate, so the eyes can follow you ----------
const WEATHERED = '#c48d66', GREY = '#b9b2a4', SHIRT = '#77402f', LEATHER = '#5d3b22', COAT = '#34424a';
export const keeperBody = () => {
  const s = new Shape(seeded(31), 0.05), stripe = lit(SHIRT, 0.7);
  s.loft([{ y: 0, a: 4.6, b: 6.4, c: '#2f2a26' }, { y: 16, a: 5, b: 7, c: '#2f2a26' }], 10, { cap: 'a' });
  s.loft([{ y: 14, x: 0.4, a: 6, b: 7.8, c: SHIRT }, { y: 20, x: 0.8, a: 6.8, b: 8.2, c: SHIRT }, { y: 26, x: 0.5, a: 6.2, b: 8.4, c: SHIRT }, { y: 31, x: 0, a: 5.2, b: 8.6, c: SHIRT }, { y: 34, x: -0.2, a: 4, b: 6.2, c: SHIRT }, { y: 36, a: 3, b: 3.8, c: stripe }], 12, { cap: 'b' });
  // open coat vest, fur collar
  s.loft([{ y: 13, x: -0.4, a: 6.8, b: 8.8, c: (j) => (j < 1 || j > 10 ? 0 : lit(COAT, 0.8)), e: COAT }, { y: 21, x: 0.2, a: 7.2, b: 9, c: (j) => (j < 1 || j > 10 ? 0 : COAT) }, { y: 29, x: 0, a: 6.4, b: 9.2, c: (j) => (j < 1 || j > 10 ? 0 : COAT) }, { y: 33.6, x: -0.4, a: 4.8, b: 7.2, c: COAT }], 12); for (let i = 0; i < 13; i++) { const a = 0.55 + (i / 12) * 5.18; s.blob(-0.2 + Math.cos(a) * 4.6, 34.4 - Math.cos(a) * 1.2, Math.sin(a) * 5.6, 1.7, 1.5, 1.7, i % 2 ? '#8c7758' : '#6d5a40', { detail: 0, rough: 0.25 }); }
  // apron, belt, pocket with tools
  s.box(0.8, 13, 9.6, 7.3, 20, 0, LEATHER, { top: [1, 0.72], rot: [0, 0, 0.05] }); s.box(0.7, 6, 6.4, 6.4, 29, 0, LEATHER, { top: [1, 0.8], rot: [0, 0, 0.14] }); both((k) => s.tube([[6, 31.6, k * 2.4, 0.4], [3, 35, k * 3.6, 0.4], [-1, 36, k * 3.4, 0.4]], 4, lit(LEATHER, 0.7))); s.box(0.9, 4, 6.6, 8, 18, 0, lit(LEATHER, 1.25)); s.box(1, 0.4, 6.8, 8.05, 20, 0, BRASS); for (const [z, h, c] of [[-2, 3, '#8e989d'], [-0.6, 2.2, '#b3261c'], [1.6, 3.4, '#caa04a']]) s.box(0.5, h, 0.7, 7.9, 20.4 + h / 2, z, c);
  // bandolier of shells across the chest
  for (let i = 0; i < 13; i++) { const t = i / 12, z = -7.4 + t * 13.6, y = 32.6 - t * 11, x = 1.6 + Math.sin(0.35 + t * 2.4) * 6.4; s.box(1.2, 2.3, 1.5, x, y, z, lit(LEATHER, 0.65), { rot: [0.7, 0, 0] }); s.box(1.1, 2, 0.95, x + 0.9, y + 0.3, z, i % 4 === 3 ? '#2d5f38' : '#a62a1e', { rot: [0.2, 0, 0] }); s.box(1.15, 0.6, 1, x + 0.9, y - 0.9, z, BRASS, { rot: [0.2, 0, 0] }); }
  // rolled-up sleeves, bare arms, hands resting on the counter
  both((k) => {
    const a = [0, 31.6, k * 8.4], b = [3.4, 25.2, k * 12.6], e = [11.2, 27, k * 8.6], m = at(b, e, 0.3);
    s.tube([[...a, 3.2], [...at(a, b, 0.5), 3.1], [...b, 2.8]], 9, SHIRT, SHIRT, 'ab'); s.tube([[...b, 2.8], [...m, 2.8]], 9, stripe, stripe, 'ab'); s.tube([[...m, 2], [...at(b, e, 0.6), 2.1], [...e, 1.4]], 9, WEATHERED, WEATHERED, 'ab'); s.blob(a[0], a[1] + 0.8, a[2], 3.6, 3, 3.1, COAT, { rough: 0.04 });
    s.tube([[...at(b, e, 0.86), 1.75], [...at(b, e, 0.96), 1.7]], 8, k > 0 ? BRASS : '#3a2c1c', k > 0 ? BRASS : '#3a2c1c', 'ab'); s.box(3.6, 1.7, 3.4, 13, 26.5, k * 8, '#3a332a', { rot: [0, k * 0.2, -0.12], top: 0.85 });
    for (let i = 0; i < 4; i++) { const z = k * (6.7 + i * 0.95); s.tube([[14.4, 26.7, z, 0.6], [15.8, 26.6, z - k * 0.15, 0.56], [17, 25.8, z - k * 0.25, 0.4]], 5, i === 2 && k > 0 ? BRASS : WEATHERED, WEATHERED, 'b'); } s.tube([[12.8, 26.7, k * 6.4, 0.7], [14.4, 26.3, k * 5, 0.6], [15.4, 25.9, k * 4.7, 0.4]], 5, WEATHERED, WEATHERED, 'b');
  });
  for (const [x, y, z] of [[2.6, 30, 9.4], [2.6, 27.6, -9.8]]) s.box(2.2, 2.4, 0.4, x, y, z, '#8c7758', { rot: [0.1, 0, 0.1] }); // patches
  s.shade((x, y) => 0.7 + 0.3 * clamp((y - 12) / 16)); return model([s.part()]);
};
export const keeperHead = () => { // turns around x = z = 0
  const s = new Shape(seeded(32), 0.05), felt = '#7a5a3a'; face(s, { skin: WEATHERED, hair: GREY, brow: '#d6d0c2', beard: 3, old: 1 });
  s.loft([{ y: 39.6, x: -0.3, a: 4.6, b: 4.7, c: (j) => (j < 3 || j > 8 ? 0 : GREY) }, { y: 44.6, x: 0, a: 4.9, b: 4.7, c: GREY }], 12); both((k) => { s.tube([[5.4, 39.2, k * 0.5, 0.6], [5.5, 38.9, k * 2, 0.6], [4.6, 37.6, k * 3.4, 0]], 5, '#cfc9ba'); });
  for (let i = 0; i < 6; i++) s.tube([[4.4 - (i % 2), 36.4, -2 + i * 0.8, 0.8], [4.6 - (i % 3) * 0.4, 33.6, -1.6 + i * 0.64, 0.6], [4.2, 31 - (i % 2), -0.9 + i * 0.36, 0]], 4, lit(GREY, 0.8 + (i % 3) * 0.14)); s.tube([[4.3, 33.4, 0, 0.85], [4.3, 32.6, 0, 0.85]], 6, '#8e2a20', '#8e2a20', 'ab'); // beard with a ring
  // round spectacles low on the nose, one lens cracked
  both((k) => { s.tube(Array.from({ length: 11 }, (_, i) => [5.95, 41.3 + Math.cos(i * 0.6283) * 1.25, k * 1.8 + Math.sin(i * 0.6283) * 1.25, 0.16]), 4, BRASS); s.tube([[5.9, 41.6, k * 3, 0.14], [1, 42, k * 4.6, 0.14]], 4, BRASS); }); s.box(0.2, 0.2, 1.2, 6, 41.7, 0, BRASS); s.box(0.1, 1.6, 0.12, 6, 41.3, 2, WHITE, { rot: [0.6, 0, 0] });
  // wide hat: bent brim, dented crown, band with a feather and a cartridge
  s.loft([{ y: 44.5, x: 0.3, a: 10.4, b: 10, c: lit(felt, 0.75), w: (j) => [0.2, 0.4, 1.4, 2, 1.4, 0.4, 0, 0, 0.4, 1.4, 2, 1.4, 0.4, 0.2][j % 14] }, { y: 44.9, x: 0.2, a: 5.4, b: 5.1, c: felt }], 14, { cap: '' }); s.loft([{ y: 44.4, x: 0.3, a: 10.4, b: 10, c: lit(felt, 0.5), w: (j) => [0.2, 0.4, 1.4, 2, 1.4, 0.4, 0, 0, 0.4, 1.4, 2, 1.4, 0.4, 0.2][j % 14] }, { y: 44.3, x: 0.2, a: 4, b: 4, c: lit(felt, 0.45) }], 14);
  s.loft([{ y: 44.8, x: 0.1, a: 5.4, b: 5.1, c: felt }, { y: 48.6, x: 0, a: 5, b: 4.4, c: felt, e: lit(felt, 1.2) }, { y: 51, x: -0.2, a: 4.4, b: 3.4, c: lit(felt, 1.2) }, { y: 50.2, x: -0.3, a: 2.6, b: 1.4, c: lit(felt, 0.8) }], 12, { cap: 'b' }); s.loft([{ y: 45, x: 0.1, a: 5.55, b: 5.25, c: '#1f1712' }, { y: 46.6, x: 0.1, a: 5.4, b: 5, c: '#1f1712' }], 12);
  s.leaf(-1, 46, 5.2, 2.4, 1.1, 8, 1.8, 1.5, '#b3402c', '#e8c46a', 2); for (let i = 0; i < 3; i++) s.box(0.6, 1.9, 0.6, 4.6 - i * 1.1, 46.1, 3.4 + i * 0.7, BRASS); s.tube([[1.4, 42.6, -4.9, 0.28], [6.2, 43.4, -4.2, 0.28]], 5, '#d8a51f', '#d8a51f', 'ab'); // pencil behind the ear
  return model([s.part()]);
};

// ---------- the stall, 80 wide ----------
export const stallModel = () => {
  const s = new Shape(seeded(33), 0.08), W = '#7a5230', DK = '#4a3220', PALE = '#9a7046', IRON = '#33383b', OL = '#56633a';
  const crate = (x, y, z, w, h, d, c, r = 0, mark) => { s.box(w, h, d, x, y + h / 2, z, c, { rot: [0, r, 0] }); const cs = Math.cos(r), sn = Math.sin(r), at = (a, b) => [x + a * cs + b * sn, z - a * sn + b * cs]; both((k) => { for (const f of [0.14, 0.86]) { const [X, Z] = at(0, k * (d / 2 + 0.2)); s.box(w + 0.6, h * 0.16, 0.5, X, y + h * f, Z, lit(c, 0.72), { rot: [0, r, 0] }); } for (const q of [-1, 1]) { const [X, Z] = at(q * (w / 2 - 0.7), k * (d / 2 + 0.3)); s.box(1.3, h, 0.5, X, y + h / 2, Z, lit(c, 0.85), { rot: [0, r, 0] }); } }); if (mark) { const [X, Z] = at(0, d / 2 + 0.3); s.box(w * 0.5, h * 0.3, 0.3, X, y + h / 2, Z, mark, { rot: [0, r, 0] }); } };
  const can = (x, y, z, r, h, c, band) => { s.loft([{ y, x, z, a: r, b: r, c: '#9aa3a6' }, { y: y + h * 0.12, x, z, a: r, b: r, c }, { y: y + h * 0.35, x, z, a: r * 1.01, b: r * 1.01, c: band || c }, { y: y + h * 0.65, x, z, a: r * 1.01, b: r * 1.01, c }, { y: y + h * 0.9, x, z, a: r, b: r, c: '#9aa3a6' }, { y: y + h, x, z, a: r, b: r, c: '#9aa3a6', k: '#b9c0c2' }], 9, { cap: 'b' }); };
  const jar = (x, y, z, c, cap) => { s.loft([{ y, x, z, a: 1.7, b: 1.7, c }, { y: y + 4, x, z, a: 1.7, b: 1.7, c: lit(c, 1.3) }, { y: y + 4.8, x, z, a: 1.2, b: 1.2, c: cap }, { y: y + 5.8, x, z, a: 1.3, b: 1.3, c: cap }], 9, { cap: 'b' }); };
  const nade = (x, y, z) => { s.blob(x, y + 1.7, z, 1.5, 1.8, 1.5, '#4d5d33', { rough: 0.06 }); s.box(0.9, 0.9, 0.9, x, y + 3.8, z, '#737d83'); s.box(1.9, 0.35, 0.6, x + 0.7, y + 3.9, z, '#737d83', { rot: [0, 0, -0.5] }); };
  // floor and counter: separate planks, corner posts, a cloth hanging over the edge
  for (let i = 0; i < 6; i++) s.box(12.4, 1.4, 34, -31.5 + i * 12.6, 0.7, -2, i % 2 ? DK : lit(DK, 1.2)); for (let i = 0; i < 9; i++) s.box(8.2, 20 + (i % 3) * 0.5, 1.6, -33.8 + i * 8.45, 11.4, 17.4, lit(W, 0.82 + ((i * 7) % 5) * 0.09), { rot: [0, 0, ((i % 3) - 1) * 0.012] });
  for (const y of [5, 18]) { s.box(76, 2.4, 1.2, 0, y, 18.6, DK); for (let i = 0; i < 9; i++) s.box(0.6, 0.6, 0.3, -33.8 + i * 8.45, y, 19.3, '#9aa3a6'); } both((k) => { s.box(1.6, 21, 12, k * 37.2, 11.5, 12, W); s.box(3.4, 22, 3.4, k * 36.6, 11, 17.6, DK); });
  for (let i = 0; i < 3; i++) s.box(81, 2, 5.1, 0, 23.9, 6.8 + i * 5.3, lit(PALE, [0.9, 1.05, 0.95][i])); s.box(81.4, 1.2, 0.8, 0, 23.6, 20.1, DK);
  for (let i = 0; i < 6; i++) s.box(4, 9 + (i % 2) * 2 - (i === 3 ? 3 : 0), 0.5, -10 + i * 4, 19.6 - (i % 2), 20.6, i % 2 ? '#8e2f22' : '#a63a2a', { rot: [0.04 * ((i % 3) - 1), 0, 0] }); s.box(24, 0.4, 13.6, 0, 25, 13.8, '#a63a2a'); s.box(24.2, 0.45, 1.4, 0, 25.03, 18.6, '#d9b45a');
  // posts, back wall of planks with gaps, frame
  both((k) => { for (const z of [-17, 20]) s.box(3, z < 0 ? 78 : 72, 3, k * 38, z < 0 ? 39 : 36, z, DK, { top: 0.85 }); s.box(2, 2, 38, k * 38, 71, 1.5, DK); s.tube([[k * 38, 58, 20, 0.9], [k * 30, 70.5, 20, 0.9]], 4, DK); for (let i = 0; i < 3; i++) s.box(1.2, 9.4, 32, k * 37.6, 6 + i * 10.2, -1, lit(W, 0.7 + i * 0.12), { rot: [k * 0.01 * (i - 1), 0, 0] }); });
  for (let i = 0; i < 6; i++) s.box(77 - (i % 3), 9.6, 1.4, (i % 2) - 0.5, 6 + i * 10.4, -18.4, lit(W, 0.62 + ((i * 5) % 4) * 0.1), { rot: [0, 0, ((i % 3) - 1) * 0.008] }); s.box(78, 2, 2, 0, 71, 20, DK); s.box(78, 2, 2, 0, 77, -17, DK);
  // awning: patched canvas that sags between the beams, with a scalloped edge
  const n = 12, w = 84 / n, Y = (x, t) => 78 - t * 6 - Math.sin(t * Math.PI) * 2.2 - Math.cos((x / 42) * Math.PI * 1.5) * 0.7, Z = (t) => -21 + t * 47;
  for (let i = 0; i < n; i++) { const a = -42 + i * w, b = a + w, c = i % 2 ? '#ddd2b8' : '#ab3425'; for (let j = 0; j < 4; j++) { const p = j / 4, q = (j + 1) / 4, P = [a, Y(a, p), Z(p)], Q = [b, Y(b, p), Z(p)], R = [b, Y(b, q), Z(q)], S = [a, Y(a, q), Z(q)], k = lit(c, 1 - (j === 1 ? 0.08 : 0)); s.quad(P, S, R, Q, k); s.quad(P, Q, R, S, lit(c, 0.5)); }
    const y0 = Y(a, 1), y1 = Y(b, 1), z = Z(1), m = a + w / 2, tip = 5.5 + ((i * 5) % 3) * 0.7, A = [a, y0, z], B = [b, y1, z], C = [b, y1 - 3.8, z + 0.5], D = [m, y1 - tip, z + 0.8], E = [a, y0 - 3.8, z + 0.5], g = lit(c, 0.9); s.quad(A, E, C, B, g); s.tri(E, D, C, g); s.quad(A, B, C, E, lit(c, 0.45)); s.tri(E, C, D, lit(c, 0.45)); }
  s.box(8, 0.3, 7, -20, Y(-20, 0.52) + 0.5, Z(0.52), '#5f6d7a', { rot: [0.13, 0.2, 0] });
  // on the counter: ammunition, grenades in a tray, cash box, scales, bell. The middle stays free for the hands
  crate(-31, 25, 12, 11, 6.6, 8, OL, 0.12, '#d8c36a'); crate(-31.6, 31.6, 11.6, 9, 5, 7, lit(OL, 1.25), -0.1, WHITE); s.box(9, 1, 7, -20, 25.5, 14, DK); both((k) => s.box(9.4, 1.8, 0.6, -20, 26, 14 + k * 3.6, W)); for (let i = 0; i < 6; i++) nade(-22.8 + (i % 3) * 2.9, 26, 12.6 + Math.floor(i / 3) * 3);
  s.box(9.5, 4.4, 7, 21, 27.2, 12, '#7d2b20'); s.box(9.8, 0.9, 7.3, 21, 29.6, 12, '#933626'); s.box(3.4, 0.7, 0.8, 21, 30.4, 12, '#9aa3a6'); s.box(1.4, 1.6, 0.4, 21, 27.8, 15.7, BRASS); for (let i = 0; i < 3; i++) s.box(3.6, 0.35, 1.9, 20 + i * 0.4, 25.3 + i * 0.35, 17.6, '#6f8f5c', { rot: [0, i * 0.3, 0] }); for (let i = 0; i < 4; i++) s.loft([{ y: 25 + i * 0.5, x: 25.2 + (i % 2) * 0.2, z: 17.4, a: 0.9, b: 0.9, c: BRASS }, { y: 25.45 + i * 0.5, x: 25.2, z: 17.4, a: 0.9, b: 0.9, c: BRASS }], 8, { cap: 'b' });
  s.box(1, 9, 1, 32, 29.5, 11, BRASS); s.box(5, 1, 4, 32, 25.5, 11, '#6d5423'); s.box(11, 0.6, 0.7, 32, 34, 11, BRASS, { rot: [0, 0, 0.1] }); both((k) => { const y = 34 + k * 0.5; both((q) => s.tube([[32 + k * 5.2, y, 11, 0.12], [32 + k * 5.2 + q * 1.8, y - 5, 11, 0.12]], 3, BRASS)); s.loft([{ y: y - 6, x: 32 + k * 5.2, z: 11, a: 1, b: 1, c: BRASS }, { y: y - 5, x: 32 + k * 5.2, z: 11, a: 2.4, b: 2.4, c: BRASS }], 9, { cap: 'ab' }); }); s.box(1.2, 1.6, 1.2, 37.2, 30.2, 11, '#a62a1e');
  for (let i = 0; i < 6; i++) { s.tube([[-12 + i * 1.5, 25.2, 17.4 - (i % 2) * 0.4, 0.55], [-12 + i * 1.5, 27.2, 17.4 - (i % 2) * 0.4, 0.55]], 6, i % 3 ? '#a62a1e' : '#2d5f38', i % 3 ? '#a62a1e' : '#2d5f38', 'b'); s.box(1.15, 0.6, 1.15, -12 + i * 1.5, 25.4, 17.4 - (i % 2) * 0.4, BRASS); }
  // shelves at the back, full of things; a pegboard for the guns on the left
  for (const y of [22, 38, 53]) { const x0 = y === 22 ? -36 : 7, L = 36 - x0; s.box(L, 1.4, 8, x0 + L / 2, y, -13.6, PALE); for (let x = x0 + 3; x < 36; x += 14) s.box(1, 3.4, 6, x, y - 2.2, -14.6, DK, { top: [1, 1.2] }); }
  s.box(40, 27, 0.8, -16.5, 42, -17.2, '#5e4a34'); for (let i = 0; i < 28; i++) s.box(0.5, 0.5, 0.3, -34 + (i % 7) * 5.8, 31 + Math.floor(i / 7) * 7, -16.7, '#2b2117'); for (const [x, y] of [[-29, 45], [-12, 45], [-29, 33], [-12, 33]]) { s.box(0.7, 0.7, 4, x, y, -15.4, '#9aa3a6'); }
  [['#a33a28', '#e2d6b8'], ['#3d6f8a', '#e2d6b8'], ['#6d8a3a', '#e8c46a'], ['#a33a28', '#e8c46a'], ['#3d6f8a', '#e8c46a']].forEach(([c, b], i) => can(10.4 + i * 4.2, 38.7, -13.4 + (i % 2), 1.8, 5, c, b)); can(12.6, 43.7, -13, 1.8, 5, '#6d8a3a', '#e2d6b8'); can(16.8, 43.7, -13, 1.8, 5, '#a33a28', '#e2d6b8'); crate(32, 38.7, -13.4, 6.4, 7, 5.6, OL, 0.1, '#d8c36a');
  ['#8a5a24', '#7d3d2a', '#8d8a3c', '#4a6d5a'].forEach((c, i) => jar(10.6 + i * 4.4, 53.7, -13.2, c, i % 2 ? '#c8b98c' : '#8e2a20')); s.box(5.6, 4.6, 5, 31.6, 56, -13.4, '#d9d4c4'); s.box(3, 1, 0.3, 31.6, 56, -10.8, '#b3261c'); s.box(1, 3, 0.3, 31.6, 56, -10.8, '#b3261c'); s.box(1.6, 3, 0.8, 26.8, 55.2, -12, '#2b2e30'); s.box(0.2, 5, 0.2, 27.3, 58, -12, '#2b2e30');
  crate(-29, 22.7, -13.4, 11, 7, 7, lit(OL, 0.9), 0.05, WHITE); crate(-15, 22.7, -13.6, 10, 6, 6.6, '#7d98a6', -0.06); for (let i = 0; i < 4; i++) can(11 + i * 4.6, 22.7, -12.8, 2, 6.4, i % 2 ? '#8b8d88' : '#7a2a1e', '#caa04a'); s.loft([{ x: 31, y: 26, z: -13, a: 3.6, b: 3.6, c: '#191a1b' }, { x: 33, y: 26, z: -13, a: 3.6, b: 3.6, c: '#191a1b' }], 12, { axis: 'x', cap: 'ab' });
  // hanging from the beam: lantern, rope, pans
  s.tube([[27, 70, 19, 0.2], [27, 62.6, 19, 0.2]], 4, IRON); s.loft([{ y: 55.4, x: 27, z: 19, a: 2, b: 2, c: IRON }, { y: 56.4, x: 27, z: 19, a: 1.5, b: 1.5, c: [3.4, 2, 0.75] }, { y: 60, x: 27, z: 19, a: 1.3, b: 1.3, c: IRON }, { y: 61, x: 27, z: 19, a: 2, b: 2, c: IRON }, { y: 62.8, x: 27, z: 19, a: 0.5, b: 0.5, c: IRON }], 8, { cap: 'ab' }); for (let i = 0; i < 4; i++) s.box(0.3, 5, 0.3, 27 + Math.cos(i * 1.57 + 0.78) * 1.8, 58.2, 19 + Math.sin(i * 1.57 + 0.78) * 1.8, IRON);
  s.tube(Array.from({ length: 13 }, (_, i) => [-31 + Math.sin(i * 0.5236) * 2.6, 61 + Math.cos(i * 0.5236) * 4.4, 19 + (i % 2) * 0.5, 0.65]), 5, '#b39a66'); s.tube(Array.from({ length: 13 }, (_, i) => [-30.6 + Math.sin(i * 0.5236) * 2.2, 60.4 + Math.cos(i * 0.5236) * 3.8, 19.8, 0.6]), 5, '#9c8452'); s.tube([[-31, 70, 19.4, 0.25], [-31, 65, 19.4, 0.25]], 4, '#9c8452');
  // beside the counter: sacks, a fuel can, a board with prices
  s.blob(-33, 3.6, 24, 5, 4.2, 4, '#a08a5e', { rough: 0.1 }); s.blob(-26, 3, 24.5, 4.4, 3.4, 3.6, '#8f7a50', { rough: 0.1 }); s.box(1.4, 1.4, 1.4, -33, 8.2, 24, '#7a6540', { rot: [0.3, 0.4, 0] }); s.box(7, 9, 3.6, 31, 4.5, 23, '#8e2a20'); both((k) => s.box(7.2, 0.5, 0.3, 31, 4.6, 24.8, '#5f1a12', { rot: [0, 0, k * 0.85] })); s.box(3.4, 0.7, 0.8, 31, 10.2, 23, '#5f1a12'); s.box(1.4, 1.6, 1.4, 33.6, 9.8, 23, DARK);
  s.box(13, 13, 0.8, 18, 13, 20.2, DK, { rot: [-0.05, 0, 0.03] }); s.box(11.4, 11.4, 0.5, 18, 13, 20.6, '#22302a', { rot: [-0.05, 0, 0.03] }); for (let i = 0; i < 4; i++) { s.box(5 - (i % 2), 0.6, 0.2, 15.6, 17 - i * 2.5, 20.95 - i * -0.1, WHITE); s.box(2, 0.6, 0.2, 21.6, 17 - i * 2.5, 20.95 + i * 0.1, '#e8c46a'); }
  s.shade((x, y, z) => (0.7 + 0.3 * clamp(y / 16)) * (y > 25 && y < 70 && z < -10 ? 1.15 : 1)); return model([s.part()]);
};
