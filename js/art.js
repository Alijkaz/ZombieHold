// What things look like: zombies, trees, buildings (people are in people.js). Only shapes and colours, no game logic.
// Creatures return a finished geometry, facing +x and standing on y = 0. Scenery returns a list of parts (see models.js) which
// the map merges into one mesh: x, z = where it stands, k = size, rnd = random numbers 0..1 (always the same ones, so every player sees the same map).
import { model, Shape, seeded, hex, lit, mix } from './models.js';

const ID = (p) => p;
const clamp = (v) => Math.max(0, Math.min(1, v)), noRnd = seeded(3);
const BLOOD = '#5a120d', GORE = '#7d1a12', BONE = '#cfc3a0', DARK = '#120d0b', TOOTH = '#c9bd8f';
const EYE = [2.6, 0.22, 0.08]; // brighter than white: glows in the dark
// a finger, claw, spike or strand from one point to another, thick at the start
const spike = (s, a, b, r, c, e = c, n = 3) => s.tube([[...a, r], [...b, 0]], n, c, e);
const finger = (s, x, y, z, len, curl, r, c, e = c) => s.tube([[x, y, z, r], [x + len * 0.55, y - curl * 0.25, z, r * 0.8], [x + len, y - curl, z, 0]], 3, c, e);

// ---------- zombies, t = type: 0 walker, 1 runner, 2 brute, 3 bloater, 4 clown ----------
export const ZSKIN = ['#8aa85c', '#c0a548', '#7d93a6', '#a3b53c', '#e8e0d2'];
const SKIN = ['#7f9560', '#b39a52', '#76858c', '#94a045', '#dcd5c6'].map(hex), ZCLOTH = ['#52667a', '#8a3527', '#3b3248', '#6e6638', '#d8a52c'], ZPANTS = ['#3d372f', '#2f3a4d', '#26222c', '#3b3826', '#6a3a94'];
const PUS = [1.25, 1.2, 0.2];

// torn hole with ribs or guts showing, on the surface at (x, y, z)
const gash = (s, x, y, z, ry, rz) => s.blob(x, y, z, 1.6, ry, rz, GORE, { detail: 0, rough: 0.12, under: 0.45, out: [1, 0, 0] });
const boil = (s, x, y, z, r, k, out) => s.blob(x, y, z, r, r, r, k, { detail: 0, rough: 0.05, tip: PUS, out });

const BODY = [
  () => { // walker: office shirt half out of the trousers, tie, belly torn open
    const s = new Shape(seeded(11)), k = SKIN[0], sh = ZCLOTH[0], shd = lit(sh, 0.62), stain = mix(sh, BLOOD, 0.75);
    s.loft([{ y: 14.6, a: 3.8, b: 6, c: ZPANTS[0] }, { y: 19.5, x: 0.3, a: 4, b: 6, c: ZPANTS[0] }], 8, { cap: 'a' });
    const front = (j) => (j === 0 || j === 7 ? stain : j === 1 ? mix(sh, BLOOD, 0.35) : sh);
    s.loft([{ y: 17.4, x: 0.2, a: 5, b: 7.1, c: (j) => mix(front(j), '#1c1512', 0.45), e: front, w: (j) => [-1.2, 0.8, -2, 0.4, -1.4, -2.2, 0.6, 1.8][j] }, { y: 21.5, x: 0.9, a: 4.4, b: 6.5, c: front }, { y: 27.5, x: 2, a: 4.9, b: 7.8, c: front, e: sh }, { y: 31.6, x: 2.8, a: 4.4, b: 8, c: sh }, { y: 34.2, x: 3, a: 3, b: 4.6, c: shd, k: shd }], 8, { cap: 'b' });
    s.loft([{ y: 33, x: 3, a: 2.7, b: 2.8, c: lit(k, 0.7), e: k }, { y: 36.6, x: 3.3, a: 2.3, b: 2.4, c: k, k: BLOOD }], 7, { cap: 'b' });
    for (const e of [-1, 1]) s.box(2.2, 2.2, 3, 5.3, 33.8, e * 2, lit(sh, 1.25), { rot: [e * 0.5, 0, 0.5], top: 0.7 }); // collar
    s.box(0.7, 2, 1.8, 6.9, 32.4, 0.1, '#2c1f2e', { rot: [0, 0, 0.2] }); s.box(0.6, 8, 2, 7.2, 27.6, 0.8, '#38273b', { rot: [0.16, 0, 0.12], top: 0.6 }); // tie
    gash(s, 4.7, 22, 3.2, 3.2, 2.8); for (const y of [20.6, 22.4, 24.2]) s.box(0.7, 0.7, 3.8, 6, y, 3.2, BONE, { rot: [0.2, 0.35, 0], skip: '-x-y' });
    s.tube([[5.6, 20.4, 2.6, 0.9], [6.6, 17.6, 2.2, 0.9], [5.6, 13, 3, 0]], 4, '#8a3a30', GORE); // a loop of gut
    s.box(0.8, 6, 1.6, -2.9, 27.4, 0.6, GORE, { rot: [0.5, 0, -0.17], skip: '+x-y', top: 0.6 }); s.box(0.8, 5, 1.2, -2.7, 26, 2.6, BLOOD, { rot: [0.5, 0, -0.17], skip: '+x-y', top: 0.5 }); // clawed back
    return s.shade((x, y) => 0.68 + 0.32 * clamp((y - 14) / 13));
  },
  () => { // runner: starved, ribs and spine showing, rags of a red shirt over one shoulder
    const s = new Shape(seeded(12)), k = SKIN[1], kd = lit(k, 0.6), sh = ZCLOTH[1], p = ZPANTS[1];
    s.loft([{ y: 14.8, a: 3.6, b: 5.4, c: p }, { y: 18.6, x: 0.2, a: 3.9, b: 5.6, c: p }], 8, { cap: 'ab' }); s.box(0.8, 5, 0.8, 4.2, 16, 1, '#b9ad94', { rot: [0.2, 0, 0] });
    const rag = (j) => (j >= 1 && j <= 4 ? sh : 0);
    s.loft([{ y: 17.5, x: 0, a: 3.2, b: 4.7, c: kd }, { y: 20.5, x: 0.4, a: 2.8, b: 4.2, c: k, e: kd }, { y: 23.6, x: 1.4, a: 3.9, b: 5.6, c: k }, { y: 29, x: 2.6, a: 4.4, b: 7, c: k }, { y: 32.6, x: 3.2, a: 3.7, b: 7.4, c: k }, { y: 34.4, x: 3.6, a: 2.4, b: 3.4, c: k }, { y: 37, x: 4, a: 1.9, b: 2, c: k, k: BLOOD }], 8, { cap: 'b' });
    s.loft([{ y: 20, x: 1.3, a: 4, b: 5.7, c: (j) => rag(j) && lit(sh, 0.55), e: rag, w: (j) => [0, 3, -1.5, 1.6, -2, 2, 0, 0][j] }, { y: 25, x: 2, a: 4.6, b: 6.6, c: rag }, { y: 32.4, x: 3.1, a: 4.2, b: 7.7, c: rag }, { y: 34.6, x: 3.4, a: 2.8, b: 3.8, c: 0 }], 8);
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) if (e < 0 || i < 1) s.box(0.9, 0.8, 3.6, 4.9 + i * 0.42, 23.6 + i * 1.9, e * 2.3, lit(k, 1.22), { rot: [e * 0.18, e * 0.5, 0], skip: '-x-y' }); // ribs
    for (let i = 0; i < 5; i++) spike(s, [-2.2 + i * 0.6, 21 + i * 2.9, 0], [-4.8 + i * 0.6, 22 + i * 2.9, 0], 1.1, k, BONE); // spine
    gash(s, 3.4, 21.6, -2.4, 2, 2); s.box(0.5, 6, 1.4, 6.8, 29, 1.6, GORE, { rot: [0.5, 0, -0.2] }); for (const e of [-1, 1]) s.box(1, 1, 5.5, 6, 32.4, e * 3.4, lit(k, 1.15), { rot: [e * -0.15, e * 0.3, 0], skip: '-x-y' });
    return s.shade((x, y) => 0.7 + 0.3 * clamp((y - 14) / 13));
  },
  () => { // brute: hump of muscle, torn vest, chains, iron stuck in the back
    const s = new Shape(seeded(13), 0.1), k = SKIN[2], kd = lit(k, 0.62), sh = ZCLOTH[2], p = ZPANTS[2], open = (j) => (j === 0 || j === 7 ? 0 : sh);
    s.loft([{ y: 13.8, a: 4.8, b: 7.4, c: p }, { y: 19.4, x: 0.2, a: 5.4, b: 8, c: p }], 8, { cap: 'a' }); s.loft([{ y: 18, x: 0.2, a: 5.8, b: 8.3, c: '#1c1613' }, { y: 20, x: 0.3, a: 5.7, b: 8.2, c: '#1c1613' }], 8); s.box(0.9, 2.8, 3.2, 5.8, 19, 0, '#8f8a7a');
    s.loft([{ y: 18.6, x: 0.3, a: 5.4, b: 7.8, c: kd, e: k }, { y: 22.6, x: 0.8, a: 5.2, b: 7.7, c: mix(k, '#5a3a44', 0.3), e: k }, { y: 28, x: 1.6, a: 5.5, b: 9.8, c: k }, { y: 32.6, x: 0.6, a: 6.6, b: 10.4, c: k }, { y: 36.4, x: -0.4, a: 5, b: 6.6, c: k, e: lit(k, 0.8) }, { y: 38, x: 0.6, a: 2.6, b: 3.4, c: lit(k, 0.8), k: BLOOD }], 8, { cap: 'b' });
    s.loft([{ y: 18.8, x: 0.4, a: 5.9, b: 8.4, c: (j) => open(j) && lit(sh, 0.5), e: open, w: (j) => [2, -1, 1.5, -1.6, 0.5, -2, 1, 0][j] }, { y: 28, x: 1.4, a: 5.9, b: 10.2, c: open }, { y: 32.8, x: 0.4, a: 7, b: 10.7, c: open, e: lit(sh, 1.2), w: (j) => [0, 0, -1.5, 1, 0.8, -1.2, 0, 0][j] }, { y: 35.6, x: -0.2, a: 5.8, b: 7.6, c: 0 }], 8);
    for (const e of [-1, 1]) s.box(1.4, 3.8, 6, 6.2, 29.4, e * 3.2, lit(k, 1.1), { rot: [0, e * 0.22, -0.1], top: [0.8, 0.95], skip: '-x-z+z' }); for (const [y, z] of [[22, -2], [22, 2], [25, -2], [25, 2]]) s.box(0.8, 2.4, 3, 5.9 + (y - 22) * 0.12, y, z, lit(k, 1.05), { top: 0.9, skip: '-x-y-z+z' });
    for (let i = 0; i < 7; i++) { const t = i / 6; s.box(1, 1.3, 2.5, 6.4 + Math.sin(t * 3.1) * 1.1, 33 - t * 12, 7 - t * 13, i % 2 ? '#5c5f60' : '#3c3f41', { rot: [0.75, 0, i % 2 ? 0.7 : 0], skip: '-x-z+z' }); } // chain across the chest
    s.tube([[-4, 32, -4, 0.8], [-9, 41, -7, 0.8]], 4, '#6b4a33', '#8a5d3a', 'b'); s.tube([[-5, 31, 4.5, 0.6], [-10, 37, 7, 0.6]], 3, '#5a5f62', '#7c8285', 'b'); s.blob(-4.4, 33, -4, 2.2, 1.6, 2, GORE, { detail: 0 }); // pipes in the back
    gash(s, 3.6, 23, -6.4, 2.6, 2.2); for (let i = 0; i < 3; i++) spike(s, [-4.6 + i * 0.4, 27 + i * 2.7, 0], [-8 + i * 0.4, 29 + i * 2.7, 0], 1.3, k, BONE);
    return s.shade((x, y) => 0.66 + 0.34 * clamp((y - 14) / 14));
  },
  () => { // bloater: a drum of a belly bursting out of the shirt, glowing boils
    const s = new Shape(seeded(14)), k = SKIN[3], kd = mix(k, '#4a2f2a', 0.5), sh = ZCLOTH[3], p = ZPANTS[3];
    s.loft([{ y: 13.6, x: 0, a: 5.4, b: 8, c: p }, { y: 18, x: 0.6, a: 7.4, b: 9.6, c: p }], 9, { cap: 'a' });
    const skin = (j) => (j === 0 || j === 8 ? mix(k, '#c9c46a', 0.35) : k);
    s.loft([{ y: 15.6, x: 2, a: 7, b: 8.4, c: kd, e: k }, { y: 19, x: 4, a: 11, b: 11, c: skin }, { y: 24, x: 4.4, a: 12, b: 11.8, c: skin }, { y: 29, x: 3.6, a: 9.8, b: 10.6, c: skin }, { y: 32.6, x: 2.6, a: 6.4, b: 9, c: k }, { y: 35, x: 2.6, a: 4.4, b: 5.4, c: k, e: kd }, { y: 37, x: 3, a: 3.2, b: 3.4, c: kd, k: BLOOD }], 9, { cap: 'ab' });
    const back = (j) => (j >= 2 && j <= 6 ? sh : 0); // the shirt only covers the back and shoulders now
    s.loft([{ y: 18.6, x: 3.4, a: 11, b: 11.3, c: (j) => back(j) && lit(sh, 0.5), e: back, w: (j) => [0, 0, 3, -1.5, 1, -2, 1.5, 3, 0][j] }, { y: 24, x: 3.8, a: 11.9, b: 12.2, c: back }, { y: 29, x: 3.2, a: 9.9, b: 11, c: (j) => (j >= 1 && j <= 7 ? sh : 0) }, { y: 32.8, x: 2.4, a: 6.6, b: 9.4, c: (j) => (j >= 1 && j <= 7 ? lit(sh, 1.15) : 0) }, { y: 35, x: 2.5, a: 4.8, b: 5.9, c: 0 }], 9);
    for (const [x, y, z, r] of [[14.6, 26.6, 4.2, 2.6], [15.6, 20.6, -3.4, 2.1], [12, 29.4, -5, 1.8], [11.6, 19.6, 8, 1.7], [-7.6, 27, -4.4, 2.8]]) boil(s, x, y, z, r, k, [Math.sign(x), 0, z * 0.08]);
    s.tube([[15.8, 27.8, -1.4, 0.5], [16.6, 24.6, 0.2, 0.7], [16.4, 21, 1, 0.7], [14.4, 17.4, 0.4, 0]], 3, BLOOD, GORE); // split down the front
    for (const [a, b] of [[[15.4, 26, -2], [13, 28.6, -6.4]], [[16, 22, 1.6], [13.4, 19, 5.6]], [[15.8, 23.6, -1], [13.8, 21.6, -7]]]) spike(s, a, b, 0.55, '#6d5a4a', '#5e7440');
    return s.shade((x, y) => 0.66 + 0.34 * clamp((y - 14) / 13));
  },
  () => { // clown: a baggy suit, half yellow and half purple, pompons, a ruff, all of it stained
    const s = new Shape(seeded(15)), k = SKIN[4], a = ZCLOTH[4], b = '#7a42a8', red = '#c4261d', suit = (j) => (j < 4 ? a : b), dirty = (j) => (j === 0 || j === 7 ? mix(suit(j), BLOOD, 0.45) : suit(j));
    s.loft([{ y: 14, a: 4.6, b: 6.4, c: ZPANTS[4] }, { y: 18, x: 0.3, a: 6.4, b: 8, c: suit, e: dirty }, { y: 22.5, x: 0.9, a: 6.6, b: 8, c: dirty }, { y: 28, x: 2, a: 5.4, b: 7.8, c: suit }, { y: 32, x: 2.8, a: 4.4, b: 7.8, c: suit }, { y: 34.2, x: 3, a: 3, b: 4.6, c: suit }], 8, { cap: 'ab' });
    for (const [y, x] of [[30, 7.4], [25.4, 7.7], [20.6, 7.3]]) s.blob(x, y, 0, 1.6, 1.6, 1.6, red, { detail: 0, rough: 0.2 });
    for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283; s.box(4.4, 0.9, 3.4, 3.1 + Math.cos(q) * 4.2, 34.2 + (i % 2) * 0.9, Math.sin(q) * 4.8, i % 2 ? '#efe7d6' : red, { rot: [0, -q, -0.2] }); } // ruff
    s.loft([{ y: 33, x: 3, a: 2.6, b: 2.7, c: k }, { y: 36.6, x: 3.3, a: 2.2, b: 2.3, c: k }], 7, { cap: 'b' }); s.box(0.6, 6, 2.4, 6.8, 27.4, 3, GORE, { rot: [0.4, 0, -0.1] });
    return s.shade((x, y) => 0.72 + 0.28 * clamp((y - 14) / 13));
  },
];
export const zBody = (t) => model([BODY[t]().part()]);

// skull: wide = half width, jaw = how far the mouth hangs open. Returns nothing, draws into s. Origin = the neck joint
function skull(s, k, { wide = 4.6, jaw = 1.4, x = 1.8, brow = 1, teeth = 4, chin = 1 } = {}) {
  const kd = lit(k, 0.55), W = wide / 4.6, f = x + 4.5, hole = '#170d0a'; // f = front of the face
  s.loft([{ y: 0.4, x: x - 0.8, a: 2.6, b: 2.7 * W, c: kd, e: k }, { y: 3.4, x, a: 4.2, b: 4 * W, c: mix(k, kd, 0.5), e: k }, { y: 5.8, x: x + 0.1, a: 4.8, b: 4.6 * W, c: k }, { y: 8.4, x: x - 0.1, a: 4.9, b: 4.5 * W, c: k, e: lit(k, 1.1) }, { y: 10.2, x: x - 0.4, a: 3.2, b: 3 * W, c: lit(k, 1.1) }], 8, { cap: 'b' });
  s.box(2.4, 2.4 + jaw * 0.7, 4.7 * W, f - 1.55, 2.2 - jaw * 0.3, 0, DARK, { skip: '-x-y+y' }); // mouth
  s.loft([{ y: -1 - jaw, x: x + 1.5, a: 2.2 * chin, b: 1.9 * W * chin, c: kd }, { y: 1 - jaw * 0.8, x: x + 1.6, a: 3.2 * chin, b: 3 * W, c: k, k: DARK }], 6, { cap: 'ab' }); // lower jaw
  for (let i = 0; i < teeth; i++) { const z = (i - (teeth - 1) / 2) * (3.8 * W / teeth), l = (i % 2) * 0.5; s.tri([f - 0.28, 2.1 - l, z], [f - 0.18, 3.5, z - 0.55], [f - 0.18, 3.5, z + 0.55], TOOTH, undefined, undefined, [f - 3, 3, z]); s.tri([f - 0.5, 0.8 - jaw * 0.8, z + 0.1], [f - 0.5, 2.1 - l - jaw * 0.8, z + 0.5], [f - 0.5, 0.8 - jaw * 0.8, z + 0.9], lit(TOOTH, 0.8), undefined, undefined, [f - 3, 1, z]); }
  for (const e of [-1, 1]) {
    s.box(1, 2, 2.5 * W, f - 0.32, 6, e * 1.95 * W, hole, { rot: [0, -e * 0.28, 0], skip: '-x-y+y' }); s.box(0.4, 0.8 / brow ** 0.4, 1.1 / brow ** 0.4, f + 0.14, 5.95, e * 1.85 * W, EYE, { rot: [e * 0.2, -e * 0.28, 0], skip: '-x-y+y-z+z' });
    s.box(1.5, 1 * brow, 3.1 * W, f - 0.1, 7.45, e * 1.95 * W, lit(k, 0.95), { rot: [e * -0.26, -e * 0.28, 0], skip: '-x' }); s.box(1.9, 1.1, 2 * W, f - 0.95, 4.3, e * 2.5 * W, lit(k, 1.08), { rot: [0, -e * 0.5, 0], top: [1, 0.8], skip: '-x-z+z' }); s.box(1.6, 2, 0.9, x - 0.3, 5.6, e * 4.6 * W, lit(k, 0.85), { top: 1.3, skip: e > 0 ? '-z' : '+z' }); // brow, cheekbone, ear
  }
  s.tri([f + 0.35, 3.8, -0.9], [f + 0.35, 3.8, 0.9], [f + 0.35, 5.5, 0], hole, undefined, undefined, [f - 3, 4, 0]); s.box(1.2, 2, 1.1, f - 0.1, 6, 0, k, { top: 0.6, skip: '-x-y' }); // rotten nose
}
const HEAD = [
  () => { // walker: messy hair, bite out of the cheek
    const s = new Shape(seeded(21)), k = SKIN[0], h = '#2b2119'; skull(s, k, { jaw: 1.2 });
    s.loft([{ y: 6, x: 1, a: 5.1, b: 4.9, c: (j) => (j < 1 || j > 6 ? 0 : lit(h, 0.8)), w: (j) => [2, 2.6, 0, -1.8, -0.6, -2.4, 0.4, 2.4][j] }, { y: 8.8, x: 1.3, a: 5.5, b: 5, c: h, w: (j) => [0.4, -0.6, 0.4, 0, 0, 0, 0.3, 1][j] }, { y: 10.9, x: 0.9, a: 3.4, b: 3.4, c: lit(h, 1.3), w: (j) => [0.3, 0.8, 0, 0.7, 0, 0.6, 0, 0][j] }], 8, { cap: 'b' });
    for (const [a, b] of [[[5, 9.6, -2], [7.4, 7.4, -3]], [[5.4, 9.8, 0.6], [7.6, 8.4, 0.2]], [[-2, 10, 1.5], [-5, 9.4, 2.4]], [[0, 10.6, -1.6], [-2.4, 12, -2.6]]]) spike(s, a, b, 0.9, h);
    s.blob(4.4, 2.8, 3.4, 1.7, 1.6, 1.3, GORE, { detail: 0 }); s.box(1.4, 0.6, 0.6, 5.4, 2.9, 4.1, BONE); return s;
  },
  () => { // runner: long skull, screaming mouth, strings of hair flying back
    const s = new Shape(seeded(22)), k = SKIN[1], h = '#17120f'; skull(s, k, { wide: 4, jaw: 3, x: 2.3, teeth: 5, chin: 0.9 });
    s.loft([{ y: 7, x: 1.3, a: 4.8, b: 4.2, c: (j) => (j < 2 || j > 5 ? 0 : h), w: (j) => [2, 2, 0, -2, -3, -1, 0, 2][j] }, { y: 9, x: 1.6, a: 4.9, b: 4.2, c: (j) => (j < 1 || j > 6 ? 0 : h) }, { y: 10.6, x: 1, a: 3, b: 2.8, c: h }], 8, { cap: 'b' });
    for (const [z, y, l] of [[-3.4, 8, 6], [-1.6, 10, 7.4], [0.4, 10.4, 8.4], [2.2, 9.6, 7], [3.6, 7.6, 5]]) spike(s, [-0.6, y, z], [-0.6 - l, y - 1.5 - Math.abs(z) * 0.6, z * 1.5], 1.2, h, '#33261d');
    s.box(0.8, 3.2, 1, 5.9, 3, -3.1, GORE, { rot: [0.25, 0.6, 0], skip: '-x-y' }); s.box(0.5, 4.5, 2, 5.9, -2.8, 0.3, BLOOD); return s;
  },
  () => { // brute: small head sunk into the shoulders, slab of a jaw, staples over a scar
    const s = new Shape(seeded(23), 0.1), k = SKIN[2]; skull(s, k, { wide: 4.7, jaw: -0.9, x: 2, brow: 1.7, teeth: 0, chin: 1.25 });
    for (const [z, l] of [[-2.6, 2.6], [-0.9, 1.3], [0.9, 1.5], [2.6, 2.2]]) spike(s, [6.5, 1.2, z], [7.2, 1.4 + l, z * 1.08], 0.75, TOOTH, BONE); // tusks
    s.box(0.7, 0.6, 4.4, 1.9, 10.1, 0, BLOOD, { rot: [0, 0.6, 0], skip: '-y' }); for (let i = 0; i < 3; i++) s.box(1.9, 0.5, 0.4, 1.1 + i * 0.8, 10.3, -1.3 + i * 1.3, '#8b8f90', { rot: [0, 0.6, 0], skip: '-y-x+x' });
    s.box(1.2, 4, 3.4, 4.6, 4.6, -3.9, '#4e4238', { rot: [0, 0.95, 0], top: 0.8, skip: '-x' }); return s; // iron plate over one cheek
  },
  () => { // bloater: jowls, slack mouth full of bile
    const s = new Shape(seeded(24)), k = SKIN[3]; skull(s, k, { wide: 5, jaw: 1.6, x: 1.9, teeth: 3, chin: 1.2 });
    s.blob(1.6, 0.6, 0, 4.6, 2.5, 5.2, k, { detail: 0, under: 0.6 });
    s.tube([[6.6, 0.8, 0.4, 0.9], [7.2, -1.6, 0.6, 0.7], [6.8, -4, 0.5, 0]], 4, PUS, lit(PUS, 0.6)); boil(s, -0.6, 8.4, 3.4, 1.9, k, [-0.4, 0.6, 0.7]);
    for (const [x, z, l] of [[0, 1.6, 3], [-0.6, -1, 3.4]]) spike(s, [x, 9.6, z], [x - l, 10.4, z * 1.4], 0.6, '#3a3524'); return s;
  },
  () => { // clown: white face, a painted grin with far too many teeth in it, a red nose, two tufts of hair and a tiny hat
    const s = new Shape(seeded(25)), k = SKIN[4], red = '#d0211a'; skull(s, k, { wide: 4.7, jaw: 2.4, x: 1.9, teeth: 7 });
    s.blob(7.3, 5, 0, 1.7, 1.6, 1.7, red, { detail: 1, rough: 0.05 }); s.box(0.7, 0.9, 5, 6.3, -0.9, 0, red, { skip: '-x' }); // nose, lower lip
    for (const e of [-1, 1]) { s.box(0.7, 4.6, 1, 5.8, 2.2, e * 3, red, { rot: [e * -0.35, -e * 0.4, 0], skip: '-x' }); s.box(0.5, 2.6, 0.9, 6.5, 9, e * 1.9, '#2f7fd0', { rot: [0, -e * 0.25, 0], top: 0.3, skip: '-x' }); s.box(0.5, 1.9, 0.8, 6.2, 3.9, e * 2.1, '#2f7fd0', { rot: [3.14, -e * 0.3, 0], top: 0.2, skip: '-x' }); // painted cheeks and eyes
      for (const [x, y, z, r] of [[0.4, 8, 5.6, 3.1], [-1.4, 5.4, 5.8, 2.7], [1.2, 10.4, 4.2, 2.4], [-2.6, 8.6, 4, 2.8]]) s.blob(x, y, e * z, r, r, r, e > 0 ? '#e8641c' : '#3fae3a', { detail: 0, rough: 0.3 }); }
    s.box(5, 0.6, 5, 1.6, 10.8, 1, '#2a1d3a', { rot: [0.16, 0, 0] }); s.loft([{ y: 11, x: 1.6, z: 1, a: 1.9, b: 1.9, c: '#4a2c6e' }, { y: 15, x: 1.4, z: 1.6, a: 1.5, b: 1.5, c: '#4a2c6e' }], 6, { cap: 'b' }); s.box(3.9, 0.9, 3.9, 1.6, 11.8, 1.1, '#e0b030'); return s;
  },
];
export const zHead = (t) => model([HEAD[t]().part()]); // turns around the neck at (3, 35)

const ARM = [
  () => { const s = new Shape(seeded(31)); arm(s, SKIN[0], 1, 4, ZCLOTH[0], 9); return s; },
  () => { const s = new Shape(seeded(32)); arm(s, SKIN[1], 0.78, 7.2, 0, 0); return s; },
  () => { // brute: forearms like clubs
    const s = new Shape(seeded(33), 0.1), k = SKIN[2], kd = lit(k, 0.7);
    s.loft([{ x: -3.4, y: 0, a: 3, b: 3, c: kd }, { x: -0.6, y: 0.6, a: 4.6, b: 4.4, c: k }, { x: 3.6, y: 0.4, a: 4.1, b: 3.9, c: k, e: kd }, { x: 7.2, y: -0.8, a: 3, b: 3, c: kd, e: k }, { x: 11, y: -0.6, a: 4.3, b: 4.1, c: k }, { x: 15, y: 0, a: 3.4, b: 3.4, c: mix(k, '#5a3a44', 0.4), e: kd }], 7, { axis: 'x', cap: 'a' });
    s.box(5.4, 5.8, 6.2, 17.2, -0.4, 0, mix(k, '#5a3a44', 0.3), { top: [0.8, 0.86], rot: [0, 0, 0.1], skip: '-x' }); for (const z of [-2.1, 0, 2.1]) { s.tube([[18.4, 1.8, z, 1.35], [21.4, 0.9, z * 1.06, 1.3], [20.6, -2.6, z * 0.95, 1]], 4, mix(k, '#4a2f36', 0.25), mix(k, '#4a2f36', 0.55)); if (z) spike(s, [20.6, 1.8, z], [22.8, 3, z], 0.7, BLOOD, BONE); }
    s.box(3.8, 1.8, 1.8, 18.8, -1.8, -3, kd, { rot: [0, 0.5, 0], skip: '-x' }); spike(s, [7, -3, 0], [3.4, -6, 0], 1.3, k, BONE); s.box(5, 0.5, 1.2, 3, 4.1, 0.6, GORE, { rot: [0, 0.4, 0], skip: '-y' }); return s;
  },
  () => { const s = new Shape(seeded(34)); arm(s, SKIN[3], 1.22, 3.2, ZCLOTH[3], 5); boil(s, 9.6, 1.8, 1.2, 1.7, SKIN[3], [0, 1, 0.3]); return s; },
  () => { const s = new Shape(seeded(35)); arm(s, SKIN[4], 0.95, 3.6, '#e0b030', 11); for (let i = 0; i < 7; i++) { const q = (i / 7) * 6.283; s.box(1.4, 2, 2, 11.6, -0.6 + Math.cos(q) * 3, Math.sin(q) * 3, i % 2 ? '#efe7d6' : '#c4261d', { rot: [q, 0, 0] }); } return s; }, // clown: a frilly cuff
];
function arm(s, k, w, claw, cloth, len) { // shoulder at 0, wrist at 15, fingers beyond
  const kd = lit(k, 0.68), bl = mix(k, BLOOD, 0.7);
  s.loft([{ x: -2.6, a: 2.3 * w, b: 2.2 * w, c: k }, { x: 0, y: 0.3, a: 2.9 * w, b: 2.7 * w, c: k }, { x: 4.4, y: -0.2, a: 2.3 * w, b: 2.2 * w, c: k, e: kd }, { x: 7.6, y: -1, a: 1.9 * w, b: 1.9 * w, c: kd, e: k }, { x: 10.4, y: -0.6, a: 2.2 * w, b: 2 * w, c: k, e: bl }, { x: 14.6, y: 0.3, a: 1.4 * w, b: 1.4 * w, c: bl }].filter((q, i) => i !== 2 || !cloth), 5, { axis: 'x', cap: 'a' });
  if (cloth) s.loft([{ x: -2.8, a: 2.7 * w, b: 2.6 * w, c: cloth }, { x: 0.2, y: 0.4, a: 3.4 * w, b: 3.2 * w, c: cloth }, { x: len, y: -0.8, a: 2.7 * w, b: 2.6 * w, c: lit(cloth, 0.5), w: (j) => [0.8, -1.6, 1.4, -1, 0.6][j] }], 5, { axis: 'x' });
  s.box(3.4, 1.7 * w, 3.5 * w, 15.8, 0.3, 0, bl, { top: 0.88, rot: [0, 0, 0.12], skip: '-x' });
  for (let i = 0; i < 3; i++) finger(s, 17, 0.6, (i - 1) * 1.25 * w, claw * (i === 1 ? 1 : 0.85), 1.4 + (i % 2) * 0.9, 0.72 * w, k, '#3a2a1c');
  s.tube([[15.6, 0, -1.6 * w, 0.7 * w], [17.4, -0.8, -3 * w, 0.6 * w], [18.8, -1.8, -3 * w, 0]], 3, k, '#3a2a1c'); // thumb
}
export const zArm = (t) => model([ARM[t]().part()]); // reaches along +x from the shoulder
export const zLeg = (t) => { // hangs from the hip at y = 0
  const s = new Shape(seeded(41 + t)), k = SKIN[t], p = ZPANTS[t], pd = lit(p, 0.6), kd = lit(k, 0.62), w = [1, 0.84, 1.3, 1.24, 1.15][t], shoe = ['#2a211a', 0, '#1d1a18', '#2f2a20', '#c4261d'][t], tear = (j) => [0.8, -1.4, 0.6, -0.8, 1.6, -1][j];
  const knee = { y: -7.6, x: 0.7, a: 2.4 * w, b: 2.3 * w };
  s.loft([{ y: 1.6, a: 3.3 * w, b: 3 * w, c: p }, { y: -3.4, x: 0.3, a: 3.2 * w, b: 2.9 * w, c: p, e: pd }, { ...knee, c: t === 1 ? k : pd, e: t === 1 ? k : p }, { y: -11, x: -0.2, a: (t === 1 ? 2.3 : 2.5) * w, b: 2.3 * w, c: t === 1 ? k : k, e: kd }, { y: -15, x: 0, a: 1.6 * w, b: 1.6 * w, c: kd }], 6);
  if (t === 1) s.loft([{ y: -3, x: 0.3, a: 3.6, b: 3.2, c: p, e: pd }, { y: -7, x: 0.7, a: 2.9, b: 2.8, c: 0, w: tear }], 6); else s.loft([{ y: -7, x: 0.6, a: 2.7 * w, b: 2.6 * w, c: p, e: pd }, { y: t === 0 ? -11.8 : -13, x: -0.1, a: 2.9 * w, b: 2.8 * w, c: 0, w: tear }], 6);
  if (shoe) { s.box(7.4 * Math.sqrt(w), 2.6, 4.6 * Math.sqrt(w), 1.4, -15.2, 0, shoe, { top: [0.66, 0.8], skip: '-y' }); s.box(3.4, 2.4, 3.6 * w, -0.4, -13.4, 0, shoe, { top: 0.9, skip: '-y+y' }); }
  else { s.box(5.6, 1.6, 3.2, 1.2, -15.7, 0, k, { top: [0.6, 0.8], skip: '-y' }); for (const z of [-1.1, 0, 1.1]) spike(s, [3.6, -15.8, z], [5.8, -16.3, z * 1.3], 0.65, k, '#3a2a1c'); } // barefoot
  if (t === 4) { s.box(7, 3.2, 6, 7, -14.9, 0, shoe, { top: 0.72, skip: '-y' }); s.box(2.4, 1.2, 4, 3.4, -12.9, 0, '#f0e9d8'); for (const y of [-1, -4.6]) s.box(7.6, 1.5, 7.2, 0.3, y, 0, '#e0b030'); } // shoes far too long, striped trousers
  if (t === 0) s.box(1, 2.6, 2, 2.9, -8, 0.6, GORE, { top: 0.6, skip: '-x-y+y' }); if (t === 2) s.box(1.6, 4.4, 5, 3.2, -7.6, 0, '#4e4238', { top: 0.8, skip: '-x' });
  s.shade((x, y) => 0.62 + 0.38 * clamp((y + 17) / 12)); return model([s.part()]);
};

// ---------- crossroads ----------
export const pine = (x, z, k, rnd = noRnd) => { // layers of drooping boughs with ragged edges, dark near the trunk
  const s = new Shape(rnd, 0.12), a0 = rnd() * 6.3, lean = 1 + rnd() * 2.5, at = (y) => [Math.cos(a0) * lean * (y / 80) ** 2 * 3, Math.sin(a0) * lean * (y / 80) ** 2 * 3], deep = '#16271a', green = mix('#2c4a2b', '#3e5a2c', rnd()), tip = mix(green, '#7c8a4c', 0.42);
  s.loft([{ y: -1, a: 7.4, c: '#33241a' }, { y: 4, a: 4.8, c: '#4a3626' }, { y: 28, x: at(28)[0], z: at(28)[1], a: 3.6, c: '#3b2b1f' }, { y: 62, x: at(62)[0], z: at(62)[1], a: 1.6, c: '#3b2b1f' }], 6, { shape: (t, i) => (i ? 1 : 1 + 0.35 * Math.sin(t * 3)) });
  for (let i = 0; i < 4; i++) { const a = rnd() * 6.3, y = 11 + i * 3.4, l = 6 + rnd() * 9; spike(s, [0, y, 0], [Math.cos(a) * l, y - 1 - rnd() * 3, Math.sin(a) * l], 0.8, '#4a3626', '#6b5a48'); } // dead stubs
  const L = 6; for (let i = 0; i < L; i++) {
    const f = i / (L - 1), y = 25 + f * 43, r = 25 * (1 - f * 0.74), h = 19 - f * 3, n = i < 3 ? 8 : 6, [cx, cz] = at(y), turn = rnd() * 6.3, top = [at(y + h)[0], y + h, at(y + h)[1]], q = [];
    for (let j = 0; j < n * 2; j++) { const a = turn + ((j + (rnd() - 0.5) * 0.5) / (n * 2)) * 6.283, out = j % 2 === 0, d = r * (out ? 0.86 + rnd() * 0.3 : 0.5 + rnd() * 0.12); q.push([cx + Math.cos(a) * d, y + (out ? -4 - rnd() * 4 * (1 - f * 0.6) : 1.6), cz + Math.sin(a) * d]); }
    const g = lit(green, 0.85 + f * 0.3), t = lit(tip, 0.85 + f * 0.3), up = [cx, y + 3.5, cz], shade = lit(deep, 0.75);
    for (let j = 0; j < n * 2; j++) { const m = (j + 1) % (n * 2), o = j % 2 === 0; s.tri(q[m], q[j], top, o ? g : t, o ? t : g, deep, up); s.tri(up, q[j], q[m], shade, o ? g : shade, o ? shade : g, [cx, y + 30, cz]); }
  }
  spike(s, [at(76)[0], 78, at(76)[1]], [at(84)[0], 88, at(84)[1]], 1.6, green, tip, 4);
  for (let i = 0; i < s.p.length; i++) s.p[i] *= k; return [s.part(x, 0, z)];
};
export const bush = (x, z, k, rnd = noRnd) => { // a mound of arching leaves, dead ones among them
  const s = new Shape(rnd, 0.14), a0 = rnd() * 6.3; s.blob(0, 3 * k, 0, 13 * k, 9 * k, 13 * k, '#1a2a17', { detail: 0, rough: 0.2 });
  for (let i = 0; i < 48; i++) { const f = i / 48, a = a0 + i * 2.4, d = (4 + 9 * (1 - f)) * k, l = (15 + rnd() * 8) * k, e = i % 7 === 3 ? '#8a7f4c' : mix('#4c6a35', '#74874a', rnd()); s.leaf(Math.cos(a) * d, (1 + f * 9) * k, Math.sin(a) * d, a, 0.35 + f * 0.95 + rnd() * 0.2, l, 6.2 * k, (6 + rnd() * 5) * k, '#1e3019', lit(e, 0.7 + f * 0.35)); }
  return [s.part(x, 0, z)];
};

const WALLS = ['#9a9280', '#7f8c8c', '#8c8a6a', '#94735c'], TRIM = ['#c9c0ac', '#b9bcae', '#bdb294', '#cfc3ac'];
export function house(X, Y, L, D, rnd = noRnd) { // L x D = footprint along x and z, ridge along x
  const s = new Shape(rnd, 0.07), pick = Math.floor(Math.abs(X * 0.013 + Y * 0.021)) % 4, paint = hex(WALLS[pick]), trim = hex(TRIM[pick]), bare = hex('#5b4a3a'), black = hex('#0d0f11'), H = 110, F = 10; // F = top of the foundation
  // the four walls as sheets: u along the wall, v up, w out of it
  const sides = [[L, (p) => [p[0], p[1], D / 2 + p[2]]], [L, (p) => [-p[0], p[1], -D / 2 - p[2]]], [D, (p) => [L / 2 + p[2], p[1], -p[0]]], [D, (p) => [-L / 2 - p[2], p[1], p[0]]]];
  const slab = (u, v, w, h, d, c, rot = 0, o = 0, skip = '') => s.box(w, h, d, u, v, o + d / 2, c, { rot: rot && [0, 0, rot], skip: '-z' + skip });
  const board = (u, v, w, h, rot, o) => { slab(u, v, w, h, 1.4, mix('#6e5a41', '#8a7860', rnd()), rot, o, '-x+x'); };
  const opening = (u, v, w, h, c) => { // a frame standing out from the wall with the dark hole sunk inside it
    const o = 3.2, i = 1.5, t = 3.4, W = w / 2, G = h / 2, A = [[-W - t, -G - t], [W + t, -G - t], [W + t, G + t], [-W - t, G + t]], B = [[-W, -G], [W, -G], [W, G], [-W, G]], P = (q, z) => [u + q[0], v + q[1], z];
    for (let j = 0; j < 4; j++) { const m = (j + 1) % 4, k = [0.75, 0.95, 1.12, 0.95][j]; s.quad(P(A[j], 0), P(A[m], 0), P(A[m], o), P(A[j], o), lit(c, k * 0.75)); s.quad(P(A[j], o), P(A[m], o), P(B[m], o), P(B[j], o), lit(c, k)); s.quad(P(B[j], o), P(B[m], o), P(B[m], i), P(B[j], i), lit(c, 0.42)); }
    s.quad(P(B[0], i), P(B[1], i), P(B[2], i), P(B[3], i), '#262b2c', '#1c2224', black, black);
  };
  const window = (u, v, w, h, shutters) => {
    opening(u, v, w, h, trim); slab(u, v - h / 2 - 3, w + 11, 2.4, 5.6, lit(trim, 1.1)); if (v > 60) slab(u, v + h / 2 + 4, w + 10, 2, 4.6, trim, 0, 0, '+y');
    const kind = rnd(), P = (a, b, z = 1.7) => [u + a * w / 2, v + b * h / 2, z], glass = [0.13, 0.17, 0.18];
    if (kind < 0.42) { const n = 3 + (rnd() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) board(u + (rnd() - 0.5) * 3, v - h / 2 + ((i + 0.5) / n) * h, w + 9 + rnd() * 3, h / n - 1.6 - rnd() * 1.6, (rnd() - 0.5) * 0.26, 3); }
    else {
      if (kind < 0.75) { const c = [(rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.6]; for (const [a, b] of [[[-1, -1], [0.2, -1]], [[1, -1], [1, 0.3]], [[1, 1], [0.1, 1]], [[-1, 1], [-1, 0]]]) if (rnd() < 0.85) s.tri(P(...a), P(...b), P(a[0] * 0.55 + c[0] * 0.45, a[1] * 0.5 + c[1] * 0.5), glass, lit(glass, 1.5), lit(glass, 2.2)); } // shards
      else { s.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), glass, lit(glass, 1.3), lit(glass, 3.4), lit(glass, 1.8)); s.quad(P(-1, -0.1, 1.9), P(-0.35, 1, 1.9), P(-1, 1, 1.9), P(-1, 0.5, 1.9), '#7d7766', '#8d8772'); } // whole, with a rag of curtain
      for (const [a, b] of [[0.75, h / 2], [w / 2, 0.75]]) s.quad([u - a, v - b, 2.2], [u + a, v - b, 2.2], [u + a, v + b, 2.2], [u - a, v + b, 2.2], lit(trim, 0.85));
    }
    if (shutters) for (const e of [-1, 1]) if (rnd() < 0.8) { const r = rnd() < 0.3 ? e * 0.16 : 0, q = u + e * (w * 0.5 + 9.4), c = lit(['#3e4f4a', '#5e3a30', '#43503a', '#39424e'][pick], 0.9); slab(q, v - Math.abs(r) * 14, 10.6, h + 5, 2, c, r, 0, '-y+y'); if (!r) for (let i = -1; i < 2; i++) { const y = v + i * h * 0.29, b = h * 0.11; s.quad([q - 3.8, y - b, 2.1], [q + 3.8, y - b, 2.1], [q + 3.8, y + b, 2.1], [q - 3.8, y + b, 2.1], lit(c, 1.5), lit(c, 1.5), lit(c, 0.6)); } }
  };
  const door = (u) => { // porch roof on two brackets, step, door planked shut or hanging open
    const open = rnd() < 0.35, c = ['#5b2f26', '#33474a', '#5a4a2c', '#4a3a30'][pick]; opening(u, F + 25, 25, 50, trim);
    if (open) s.box(1.8, 47, 13, u - 11, F + 24, 6.6, c, { rot: [0, 0.35, 0] });
    else { slab(u, F + 25, 24.6, 49, 1, c, 0, 1.2); for (const [a, b, w, h] of [[-6, 34, 8, 20], [6, 34, 8, 20]]) slab(u + a, F + b, w, h, 0.7, lit(c, 1.35), 0, 2); s.box(1.6, 1.6, 2, u + 9.6, F + 23, 3.2, '#a08c50'); board(u, F + 33, 37, 6, 0.12, 3.1); board(u, F + 17, 38, 6, -0.16, 3.1); }
    slab(u, 3.6, 36, 7.2, 6.5, '#75736b'); slab(u, 1.6, 44, 3.2, 10, '#64635c');
    s.quad([u - 24, 66, 17], [u + 24, 66, 17], [u + 21, 77, 0.5], [u - 21, 77, 0.5], '#5c3b30', '#5c3b30', '#40291f'); s.quad([u + 24, 65.6, 17], [u - 24, 65.6, 17], [u - 21, 74, 0.5], [u + 21, 74, 0.5], '#241c17'); s.box(48.6, 3, 1.6, u, 65.2, 17, trim);
    for (const e of [-1, 1]) { s.tri([u + e * 23, 65, 16.4], [u + e * 21, 76, 0.5], [u + e * 21, 65, 0.5], lit(trim, 0.7), undefined, undefined, [u, 68, 6]); s.tube([[u + e * 19, 50, 1, 1.3], [u + e * 20, 65, 14, 1.3]], 4, trim); }
  };
  s.box(L - 0.4, H, D - 0.4, 0, H / 2, 0, '#1a1511', { skip: '-y' });
  sides.forEach(([W, map], n) => {
    s.map = map; const wide = W / 2, rows = 13, h = (H - F) / rows, wet = rnd() * 6;
    for (let u = -wide; u < wide - 1;) { const w = Math.min(wide - u, 26 + rnd() * 22), e = wide - u - w < 14 ? wide : u + w; { const q = (v) => (Math.abs(v) === wide ? Math.sign(v) * 1.8 : 0), c = lit('#66635b', 0.85 + rnd() * 0.3); s.quad([u + q(u), 0, 1.8], [e + q(e), 0, 1.8], [e + q(e), F, 1.8], [u + q(u), F, 1.8], lit(c, 0.6), lit(c, 0.6), c, c); } u = e; } s.quad([-wide - 1.8, F, 1.8], [wide + 1.8, F, 1.8], [wide, F, -1], [-wide, F, -1], '#7c7a72'); // foundation stones
    for (let i = 0; i < rows; i++) for (let u = -wide; u < wide - 1;) { // weatherboards, each darker under the edge of the one above
      const w = 60 + rnd() * 80, e = wide - u - w < 34 ? wide : u + w, v = F + i * h, grime = 0.66 + 0.34 * clamp(i / 5) - 0.1 * clamp((i - 9) / 3) + Math.sin(u * 0.05 + wet) * 0.05, gone = rnd(), c = gone < 0.035 ? lit(bare, 0.4) : gone < 0.2 ? mix(paint, bare, 0.35 + rnd() * 0.4) : paint, o = gone < 0.035 ? 0.1 : 1.3, lo = lit(c, grime * 1.06), hi = lit(c, grime * 0.62);
      s.quad([u, v, o], [e, v, o], [e, v + h, 0.1], [u, v + h, 0.1], lo, lo, hi); u = e;
    }
    slab(0, H - 3.4, W, 6.8, 2.4, lit(trim, 0.85)); for (const e of [-1, 1]) slab(e * (wide - 2.6), (H + F) / 2, 5.6, H - F, 2.2, lit(trim, 0.92)); slab(0, 60, W, 3, 2, lit(trim, 0.8));
    const bays = Math.max(2, Math.round(W / (n < 2 ? 62 : 90))), gap = W / bays, mid = n < 2 ? Math.floor(bays / 2) : -1;
    for (let i = 0; i < bays; i++) { const u = (i - (bays - 1) / 2) * gap; if (i === mid) door(u); else window(u, 39, 21, 28, n < 2); if (i !== mid || n === 0) window(u, 84, 17, 21, false); }
    if (n < 2) { const u = wide - 8; s.box(2.8, H - 12, 2.8, u, (H - 12) / 2 + 8, 3.6, '#6b6c66'); for (const v of [30, 72]) s.box(4.4, 1.6, 4, u, v, 3.2, '#4a4b46'); s.box(2.8, 2.8, 9, u, 8, 6, '#6b6c66', { rot: [0.5, 0, 0] }); } // drainpipe
    if (n === 2) for (let i = 0; i < 44; i++) { const v = rnd() ** 1.3 * 92, u = -wide + 4 + rnd() * (36 - v * 0.3), a = 1.57 + (rnd() - 0.5) * 2; s.leaf(u, v + 5, 1.5, a, 0.5, 7 + rnd() * 6, 6.5, 8, '#24381f', i % 5 ? '#4b6233' : '#7a7a3e'); } // ivy
  });
  s.map = ID; const half = D / 2 + 9, R = L / 2 + 9, slope = 51, sag = (x, t) => 5.5 * Math.cos((x / R) * 1.5) * t + 1.6 * Math.sin(x * 0.045 + 1) * t, roof = (x, t, e, up = 0) => [x, H - 0.5 + slope * t - sag(x, t) + up, e * half * (1 - t)], tile = hex(['#5d3a31', '#434a4e', '#4b4339', '#523f38'][pick]);
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0, x = -R; x < R - 1; j++) { // shingles in rows, some slipped, some gone
    const w = 38 + rnd() * 30, x2 = R - x - w < 16 ? R : x + w, t = i / 9, t2 = (i + 1) / 9, r = rnd(), slip = r < 0.12 ? 0.05 : rnd() * 0.016, gone = r > 0.95, c = gone ? hex('#241b15') : mix(tile, i < 3 ? '#4a5238' : '#6b6258', rnd() * 0.4), up = gone ? 0.6 : 3, a = roof(x, t - slip, e, up), b = roof(x2, t - slip, e, up), hi = lit(c, 0.6), inn = [0, H - 40, 0];
    s.quad(a, b, roof(x2, t2, e, 0.7), roof(x, t2, e, 0.7), lit(c, 1.1), lit(c, 1.1), hi, hi, inn); s.quad(roof(x, t - slip, e, 0), roof(x2, t - slip, e, 0), b, a, lit(c, 0.45), lit(c, 0.45), lit(c, 0.8), lit(c, 0.8), [(x + x2) / 2, a[1], 0]); x = x2;
  }
  for (let i = 0; i < 8; i++) { const x = -R + ((i + 0.5) / 8) * 2 * R; s.box((2 * R) / 8 + 0.8, 3, 7, x, H + slope - sag(x, 1) + 1.5, 0, lit(tile, 0.8), { skip: '-y-x+x', top: [1, 0.5], rot: [0, 0, 0.022 * Math.sin((x / R) * 1.5) * 4] }); }
  for (const e of [-1, 1]) {
    s.quad([-R, H - 1, e * half], [R, H - 1, e * half], [R, H - 1, (e * D) / 2 - e], [-R, H - 1, (e * D) / 2 - e], lit(trim, 0.4), undefined, undefined, undefined, [0, H + 20, 0]); s.box(2 * R, 5.5, 2, 0, H - 1.6, e * half, lit(trim, 0.8)); s.box(2 * R, 3, 4.4, 0, H + 1, e * (half + 2.6), '#5a5b56', { top: [1, 1.3] }); // soffit, fascia, gutter
    s.map = sides[e > 0 ? 2 : 3][1]; const rows = 6, ht = (slope - 4) / rows, wd = (v) => (D / 2) * (1 - v / (slope - 1)) + 2; s.tri([-D / 2, H - 1, 0], [D / 2, H - 1, 0], [0, H + slope - 3, 0], '#1a1511');
    for (let i = 0; i < rows; i++) { const v = i * ht, a = wd(v), b = wd(v + ht), g = mix(paint, bare, rnd() * 0.3); s.quad([-a, H + v, 1.4], [a, H + v, 1.4], [b, H + v + ht, 0.3], [-b, H + v + ht, 0.3], lit(g, 0.95), lit(g, 0.95), lit(g, 0.55)); } opening(0, H + 19, 15, 15, trim); for (let i = 0; i < 3; i++) slab(0, H + 14 + i * 5, 15, 2.6, 1.4, lit(trim, 0.6), 0, 0.8);
    s.map = ID; for (const f of [-1, 1]) for (let i = 0; i < 4; i++) { const p = roof(e * R, i / 4, f, -2), q = roof(e * R, (i + 1) / 4, f, -2), d = (v, y, o) => [v[0] + o, v[1] + y, v[2]]; s.quad(d(p, -3, 0), d(q, -3, 0), d(q, 4.4, 0), d(p, 4.4, 0), trim, undefined, undefined, undefined, [0, H, 0]); s.quad(d(p, -3, 0), d(q, -3, 0), d(q, -3, -e * 9.5), d(p, -3, -e * 9.5), lit(trim, 0.38), undefined, undefined, undefined, [0, H + 90, 0]); } // barge boards
  }
  const cx = L / 4, cz = -D / 5; for (let i = 0; i < 9; i++) s.box(18 + (i > 6 ? 3 : 0), 6.4, 17 + (i > 6 ? 3 : 0), cx + (rnd() - 0.5) * 0.7, 132 + i * 6.4, cz, mix('#6b4438', '#4a3a34', rnd()), { skip: '-y' }); s.box(13, 0.6, 12, cx, 187, cz, black); for (const e of [-1, 1]) s.box(4.4, 8, 4.4, cx + e * 3.8, 190, cz, '#7d4e3a', { top: 0.85 }); // chimney
  return [s.part(X, 0, Y)];
}

const concreteTop = 95;
export const concrete = (x, z, rnd = noRnd) => { // one 40 x 40 wall tile, at least 88 high: sunk panels between posts, a heavy cap, rust running down
  const s = new Shape(rnd, 0.025), base = mix('#7b8283', '#6d7271', rnd()), foot = '#4d5250', post = '#838987', cap = '#8f9592', turns = [(p) => p, (p) => [p[2], p[1], -p[0]], (p) => [-p[0], p[1], -p[2]], (p) => [-p[2], p[1], p[0]]], T = 20, lo = 11, hi = 85;
  for (const map of turns) {
    s.map = map; const w = T - 1.6, stain = [0, 1, 2, 3].map(() => rnd()), top = stain.map((q) => (q < 0.3 ? mix(base, '#5a3a24', 0.75) : lit(base, 0.62 + q * 0.3))), mid = stain.map((q) => (q < 0.3 ? mix(base, '#6b4a30', 0.45) : lit(base, 0.95 + q * 0.12))), low = stain.map((q) => mix(base, '#3e4634', 0.35 + q * 0.35)), us = [-15.5, rnd() * 12 - 6, 15.5], m = 40 + rnd() * 22;
    for (let i = 0; i < 2; i++) { const a = us[i], b = us[i + 1]; s.quad([a, lo, w], [b, lo, w], [b, m, w], [a, m, w], low[i], low[i + 1], mid[i + 1], mid[i]); s.quad([a, m, w], [b, m, w], [b, hi, w], [a, hi, w], mid[i], mid[i + 1], top[i + 1], top[i]); }
    for (const e of [-1, 1]) { s.quad([e < 0 ? -T : 15, lo, T], [e < 0 ? -15 : T, lo, T], [e < 0 ? -15 : T, hi, T], [e < 0 ? -T : 15, hi, T], lit(post, 0.66), lit(post, 0.66), post, post); s.quad([e * 15, lo, T], [e * 15.5, lo, w], [e * 15.5, hi, w], [e * 15, hi, T], lit(post, 0.5), undefined, undefined, undefined, [e * 19, 40, 15]); }
    s.quad([-T, 0, T], [T, 0, T], [T, lo, T], [-T, lo, T], lit(foot, 0.6), lit(foot, 0.6), foot, foot); s.quad([-15, lo, T], [15, lo, T], [15.5, lo + 1.5, w], [-15.5, lo + 1.5, w], '#5d625e');
    s.quad([-T, hi, T], [T, hi, T], [T, concreteTop - 2, T], [-T, concreteTop - 2, T], lit(cap, 0.85), lit(cap, 0.85), cap, cap); s.quad([-15, hi, w], [15, hi, w], [15, hi, T], [-15, hi, T], lit(cap, 0.35)); s.quad([-T, concreteTop - 2, T], [T, concreteTop - 2, T], [T - 2, concreteTop, T - 2], [-T + 2, concreteTop, T - 2], lit(cap, 1.15));
    if (rnd() < 0.22) { let u = rnd() * 16 - 8, v = hi - 2 - rnd() * 20, w1 = 0.5; const c = lit(base, 0.42), o = w + 0.12; for (let i = 0; i < 3; i++) { const u2 = Math.max(-14, Math.min(14, u + (rnd() - 0.5) * 11)), v2 = v - 4 - rnd() * 6, w2 = i === 2 ? 0 : 0.35; s.quad([u2 - w2, v2, o], [u2 + w2, v2, o], [u + w1, v, o], [u - w1, v, o], c); u = u2; v = v2; w1 = w2; } } // crack
  }
  s.map = ID; s.quad([-18, concreteTop, 18], [18, concreteTop, 18], [18, concreteTop, -18], [-18, concreteTop, -18], cap);
  if (rnd() < 0.3) for (let i = 0; i < 2; i++) { const a = rnd() * 24 - 12, b = rnd() * 24 - 12; s.tube([[a, concreteTop - 1, b, 0.6], [a + rnd() * 3, concreteTop + 6, b, 0.6], [a + rnd() * 9 - 3, concreteTop + 11 + rnd() * 4, b + 3, 0]], 3, '#6b3f28'); } // bare rebar
  return [s.part(x, 0, z)];
};

// ---------- barricades: one model per upgrade, all 40 x 40 with a deck at 18 ----------
const SIDES = [(p) => p, (p) => [p[2], p[1], -p[0]], (p) => [-p[0], p[1], -p[2]], (p) => [-p[2], p[1], p[0]]]; // the same drawing on all four sides: +z, +x, -z, -x
const bags = (s, w, y0, rows) => { // sandbags, stacked crosswise
  for (let r = 0; r < rows; r++) for (let i = 0; i < 3; i++) { const o = (i - 1) * (w / 3), c = lit(['#a08a5e', '#8f7a50', '#ab9566'][(i + r) % 3], 0.85 + s.rnd() * 0.25), l = w - 1 - s.rnd() * 3; for (const e of [-1, 1]) if (r % 2) s.blob((e * l) / 4, y0 + r * 5.6, o, l / 3.6, 3.5, w / 5.4, c, { rough: 0.05, under: 0.6 }); else s.blob(o, y0 + r * 5.6, (e * l) / 4, w / 5.4, 3.5, l / 3.6, c, { rough: 0.05, under: 0.6 }); }
};
const BARRICADE = [
  null, // 0 = the plain sandbags in view.js
  () => { // 1: sandbags boxed in with timber, sharpened stakes, a deck of planks
    const s = new Shape(seeded(61), 0.1), wood = ['#8a6238', '#75502c', '#9a7042', '#694627']; bags(s, 31, 3.6, 2);
    for (let i = 0; i < 5; i++) s.box(7, 2, 37 - (i % 2) * 2, (i - 2) * 7.3, 17, 0, wood[i % 4], { rot: [0, (s.rnd() - 0.5) * 0.04, 0] });
    SIDES.forEach((map, n) => { s.map = map; for (const [y, k] of [[4, 0], [11.4, 1]]) s.box(37, 4.6, 1.8, 0, y, 17.2, wood[(n + k * 2) % 4], { rot: [0, 0, (s.rnd() - 0.5) * 0.06] }); s.box(3.4, 4, 1.4, n % 2 ? 7 : -8, 7.6, 18.6, wood[3], { rot: [0, 0, n % 2 ? 0.7 : -0.7], top: 1 });
      for (const e of [-1, 1]) for (const y of [4, 11.4]) s.box(0.9, 0.9, 0.6, e * 14.5, y, 18.3, '#2f2f2f', { skip: '-z' }); for (const x of [-11, 1, 12]) { s.tube([[x, 2, 15.6, 1.4], [x + 0.6, 13, 18.6, 1.3], [x + 1, 20.5, 20.6, 0]], 5, '#6b4726', '#c9a06a'); } });
    s.map = ID; for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(4, 19, 4, x * 17.2, 9.5, z * 17.2, wood[1], { top: 0.8 }); return s;
  },
  () => { // 2: walled in with rusty corrugated iron, patched with whatever was lying around
    const s = new Shape(seeded(62), 0.08), iron = ['#8b8f8d', '#7d6a58', '#87603f', '#80898c'], rust = '#7c4424';
    SIDES.forEach((map, n) => { s.map = map; const c = iron[n], N = 18, at = (i) => [-18 + i * 2, 17.4 + (i % 2) * 1.4], top = (i) => 17 + (i % 7 === 3 ? 1.6 : 0);
      for (let i = 0; i < N; i++) { const [a, za] = at(i), [b, zb] = at(i + 1), low = mix(c, rust, 0.35 + s.rnd() * 0.5), hi = s.rnd() < 0.2 ? mix(c, rust, 0.8) : c; s.quad([a, 0, za + 0.8], [b, 0, zb + 0.8], [b, top(i), zb], [a, top(i), za], low, low, hi, hi, [0, 9, 0]); }
      s.box(39, 2, 2.4, 0, 14.6, 18.2, '#5d4127'); for (const x of [-13, 0, 13]) s.box(1.3, 1.3, 0.8, x, 14.6, 19.6, '#c3c6c4', { skip: '-z' }); });
    s.map = ID; s.box(12, 8.4, 0.8, -7, 6.4, 19.7, '#356a78', { rot: [0.04, 0, 0.12] }); s.box(10, 9.5, 0.8, 8, 6.2, -19.6, '#a8892f', { rot: [-0.04, 0, -0.16] }); s.box(0.8, 9, 13, 19.7, 6.4, 5, '#7f2f22', { rot: [0.13, 0, 0] }); s.box(0.8, 8, 11, -19.7, 6, -6, '#5b625f', { rot: [-0.1, 0, 0] }); // scrap: car doors and signs
    for (let i = 0; i < 18; i++) { const a = -18 + i * 2, b = a + 2, u = 16.6 + (i % 2) * 1.4, w = 16.6 + ((i + 1) % 2) * 1.4, c = i < 7 ? mix('#8a7a68', rust, s.rnd() * 0.5) : mix('#90979a', rust, s.rnd() * 0.25); s.quad([a, u, 18], [b, w, 18], [b, w, -18], [a, u, -18], c); } // the deck
    s.box(17, 0.7, 12, 7, 17.9, -7, '#6e4a30', { rot: [0, 0.2, 0], skip: '-y' }); for (const x of [-1, 1]) for (const z of [-1, 1]) { s.box(3.4, 19.6, 3.4, x * 18, 9.8, z * 18, '#55585a'); s.tube([[x * 16, 17, z * 18, 0.6], [x * 17, 21, z * 19.5, 0.5], [x * 15, 24, z * 21, 0]], 4, rust, '#a0a5a6'); }
    return s;
  },
  () => { // 3: a bunker of bolted steel plates, hazard stripes, rams' teeth all round
    const s = new Shape(seeded(63), 0.04), st = '#5d6a74', dark = '#39434b', edge = '#93a1ab', Y = '#e0a916', K = '#1b1c1d';
    SIDES.forEach((map, n) => { s.map = map; s.quad([-19, 0, 19.4], [19, 0, 19.4], [17.6, 12, 17.6], [-17.6, 12, 17.6], lit(st, 0.6), lit(st, 0.6), st, st); // sloping armour
      s.box(17, 9, 1, -8.9, 5.8, 19.1, lit(st, 1.12), { rot: [-0.15, 0, 0] }); s.box(17, 9, 1, 8.9, 5.8, 19.1, lit(st, 0.96), { rot: [-0.15, 0, 0] }); for (const x of [-15.8, -2, 2, 15.8]) for (const y of [2.6, 9]) s.blob(x, y, 20.4 - y * 0.15, 0.95, 0.95, 0.7, edge, { detail: 0, rough: 0 });
      s.box(37, 5.4, 2, 0, 14.6, 18, K, { skip: '-z' }); for (let i = 0; i < 6; i++) { const a = -17.6 + i * 6; s.quad([a, 12.1, 19.06], [a + 3, 12.1, 19.06], [a + 5.4, 17.1, 19.06], [a + 2.4, 17.1, 19.06], Y); }
      for (const x of [-12, 0, 12]) { s.box(3.6, 3.6, 1.2, x, 5.8, 19.9, dark, { rot: [-0.15, 0, 0] }); s.tube([[x, 5.8, 20, 1.5], [x, 8.6, 25, 0]], 5, '#7d8a93', '#e4ebef'); } });
    s.map = ID; s.box(36.6, 1.4, 36.6, 0, 17.3, 0, '#68757e', { skip: '-y' }); for (let i = 0; i < 36; i++) { const x = (i % 6) * 5.4 - 13.5, z = Math.floor(i / 6) * 5.4 - 13.5; s.box(3, 0.35, 0.7, x, 18.1, z, edge, { rot: [0, (i + Math.floor(i / 6)) % 2 ? 0.8 : -0.8, 0], skip: '-y' }); } // tread plate
    for (const x of [-1, 1]) for (const z of [-1, 1]) { s.box(5, 18.6, 5, x * 17.3, 9.3, z * 17.3, dark, { top: 0.86 }); s.blob(x * 17.3, 18.6, z * 17.3, 1.4, 0.9, 1.4, edge, { detail: 0, rough: 0 }); } return s;
  },
];
export const barricade = (n) => model([BARRICADE[n]().part()]);

// The hole a zombie dug itself out of: a ring of loose earth around a dark middle, about 17 in radius. hard = broken tarmac around it
export const hole = (hard) => {
  const s = new Shape(seeded(hard ? 72 : 71), 0.12), N = 13, earth = hard ? '#4b4136' : '#4d3b26', R = [[5, 0.7, '#0d0a07'], [7.5, 2.2, lit(earth, 0.45)], [11, 3.6, earth], [14, 2, lit(earth, 1.15)], [18.5, 0.1, lit(earth, 0.8)]];
  const pts = R.map(([r, y], i) => Array.from({ length: N }, (_, j) => { const a = (j / N) * 6.283, q = r * (1 + (s.rnd() - 0.5) * (i > 2 ? 0.4 : 0.18)); return [Math.cos(a) * q, y * (i && i < 4 ? 0.55 + s.rnd() * 0.9 : 1), Math.sin(a) * q]; }));
  for (let j = 0; j < N; j++) { const k = (j + 1) % N; s.tri([0, 0.6, 0], pts[0][j], pts[0][k], R[0][2], undefined, undefined, [0, -9, 0]); for (let i = 0; i < 4; i++) s.quad(pts[i][j], pts[i][k], pts[i + 1][k], pts[i + 1][j], R[i][2], R[i][2], R[i + 1][2], R[i + 1][2], [0, -20, 0]); }
  for (let i = 0; i < 16; i++) { const a = s.rnd() * 6.283, r = 9 + s.rnd() * 12, q = 0.7 + s.rnd() * 1.5; s.blob(Math.cos(a) * r, r < 15 ? 3 : 0.6, Math.sin(a) * r, q * 1.2, q, q, lit(earth, 0.7 + s.rnd() * 0.7), { detail: 0, rough: 0.2 }); }
  if (hard) { // slabs pushed up and outwards, cracks running away
    for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + s.rnd() * 0.5, r = 13 + s.rnd() * 3, w = 5 + s.rnd() * 4; s.box(w, 1.6, w * (0.8 + s.rnd() * 0.5), Math.cos(a) * r, 3, Math.sin(a) * r, lit('#625e57', 0.85 + s.rnd() * 0.3), { rot: [Math.sin(a) * -0.5, s.rnd(), Math.cos(a) * 0.5], top: 0.92 }); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + s.rnd() * 0.6, l = 20 + s.rnd() * 9, b = a + (s.rnd() - 0.5) * 0.3, at = (g, r) => [Math.cos(g) * r, 0.5, Math.sin(g) * r]; s.tri(at(a - 0.05, 14), at(a + 0.05, 14), at(b, l), '#1f1c19', undefined, undefined, [0, -900, 0]); }
  } else for (let i = 0; i < 9; i++) { const a = s.rnd() * 6.283, r = 14 + s.rnd() * 5; for (let j = 0; j < 3; j++) spike(s, [Math.cos(a) * r + j, 0.5, Math.sin(a) * r], [Math.cos(a) * (r + 2) + j * 2 - 1, 3.5 + s.rnd() * 2.5, Math.sin(a) * (r + 2)], 0.5, '#46572f', '#6c7d45'); } // torn up grass
  return model([s.part()]);
};

// ---------- jungle ----------
const LEAF = ['#1d4426', '#2a5a2e', '#235034'], SUN = ['#4f8a3c', '#6b9440', '#3f7d4a'];
const vine = (s, x, z, top, len, sway, a) => s.tube([[x, top, z, 0.9], [x + Math.cos(a) * sway, top - len * 0.55, z + Math.sin(a) * sway, 0.8], [x + Math.cos(a) * sway * 0.4, top - len, z + Math.sin(a) * sway * 0.4, 0]], 3, '#33401f', '#4d6b30');
export const jungleTree = (x, z, k, rnd = noRnd) => { // roots like fins, a bent trunk with moss, layers of canopy, hanging vines
  const s = new Shape(rnd, 0.13), a0 = rnd() * 6.3, bend = 5 + rnd() * 7, at = (y) => { const q = Math.sin((y / 130) * 2.6) * bend; return [Math.cos(a0) * q, Math.sin(a0) * q]; }, bark = mix('#4b3d2b', '#5a5040', rnd()), moss = '#3d5a2c', ring = (y, r, c, e) => ({ x: at(y)[0], z: at(y)[1], y, a: r, c, e });
  const side = (c) => (j) => (j < 3 ? mix(c, moss, 0.6) : c), fins = 4 + (rnd() < 0.5 ? 1 : 0);
  s.loft([ring(-1, 11, lit(bark, 0.5), side(bark)), ring(16, 7.4, side(bark)), ring(52, 6, side(bark)), ring(92, 5.2, bark, lit(bark, 0.6)), ring(126, 3, bark)], 7);
  for (let i = 0; i < fins; i++) { const a = a0 + (i / fins) * 6.283 + rnd() * 0.5, c = Math.cos(a), n = Math.sin(a), l = 14 + rnd() * 5, h = 24 + rnd() * 16, w = 1.8, P = (r, y, o) => [c * r - n * o, y, n * r + c * o], tip = P(l, -1, 0), top = P(5, h, 0); for (const e of [-1, 1]) { s.tri(P(4, -1, e * w * 1.6), tip, P(7.5, h * 0.42, e * w * 0.6), lit(bark, 0.5), lit(bark, 0.7), mix(bark, moss, 0.5), P(6, 6, 0)); s.tri(P(4, -1, e * w * 1.6), P(7.5, h * 0.42, e * w * 0.6), top, lit(bark, 0.5), mix(bark, moss, 0.5), bark, P(4.5, 6, 0)); } s.quad(tip, P(7.5, h * 0.42, -w * 0.6), P(7.5, h * 0.42, w * 0.6), tip, mix(bark, moss, 0.7)); }
  const n = 5; for (let i = 0; i < n; i++) {
    const a = a0 + i * 2.4 + rnd() * 0.5, top = i === n - 1, y0 = 78 + i * 9, d = top ? 4 : 22 + rnd() * 12, y = top ? 146 : 106 + i * 9 + rnd() * 8, [bx, bz] = at(y0), px = Math.cos(a) * d, pz = Math.sin(a) * d, r = top ? 27 : 22 + rnd() * 7, q = Math.floor(rnd() * 3);
    if (!top) s.tube([[bx, y0, bz, 2.6], [bx * 0.4 + px * 0.6, y0 + (y - y0) * 0.45, bz * 0.4 + pz * 0.6, 1.9], [px, y - 2, pz, 1]], 4, lit(bark, 0.8), lit(bark, 0.5));
    s.blob(px, y, pz, r * 1.15, r * 0.6, r * 1.15, LEAF[q], { rough: 0.26, under: 0.5, tip: SUN[q] });
    for (let j = 0; j < 5; j++) { const b = a + (j - 2) * 0.9 + rnd() * 0.4, e = r * (0.62 + rnd() * 0.2); s.leaf(px + Math.cos(b) * e, y + r * 0.22, pz + Math.sin(b) * e, b, 0.2, 17 + rnd() * 9, 10, 15, LEAF[q], SUN[(q + 1) % 3]); }
    if (i % 2 === 0) vine(s, px * 1.1, pz * 1.1, y - 5, 30 + rnd() * 34, 5, rnd() * 6);
  }
  for (let i = 0; i < 6; i++) { const a = rnd() * 6.3, y = 30 + rnd() * 40, [bx, bz] = at(y); s.leaf(bx + Math.cos(a) * 5, y, bz + Math.sin(a) * 5, a, 0.7, 11, 5, 9, '#26482a', '#5f8a3c'); } // plants on the trunk
  for (let i = 0; i < s.p.length; i++) s.p[i] *= k; return [s.part(x, 0, z)];
};
export const thicket = (x, z, rnd = noRnd) => { // one solid 40 x 40 tile of jungle nobody gets through, at least 90 high
  const s = new Shape(rnd, 0.2), q = Math.floor(rnd() * 3), tall = rnd() * 8, tiers = 5; s.box(40, 92, 40, 0, 45, 0, '#0c1a0f', { skip: '-y' });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571, X = Math.round(Math.cos(a)), Z = Math.round(Math.sin(a)), at = (o, v, d) => [X * (20 + d) - Z * o, v, Z * (20 + d) + X * o];
    for (let j = 0; j < tiers; j++) { // ragged curtains of leaves, each hanging over the one below
      const y = 27 + j * 17.5 + rnd() * 5 + tall * (j / tiers), k = (q + (rnd() < 0.3 ? 1 : 0)) % 3, f = 0.3 + 0.17 * j, dark = lit(LEAF[k], f * 0.5), leaf = lit(mix(LEAF[k], SUN[k], 0.45), f), tip = lit(SUN[k], f * 1.1), cuts = [-20, -8 + rnd() * 5, 5 + rnd() * 5, 20], out = 1 + j * 0.5;
      const notch = cuts.map((u) => at(u, y - 9 - rnd() * 6, out + 2)), top = cuts.map((u) => at(u, y + 3 + (j === tiers - 1 ? rnd() * 11 - 3 : 0), 0.3)), into = [0, y, 0];
      for (let n = 0; n < 3; n++) { const p = at((cuts[n] + cuts[n + 1]) / 2 + rnd() * 8 - 4, y - 21 - rnd() * 13, out + 4 + rnd() * 6); s.tri(top[n], notch[n], p, dark, leaf, tip, into); s.tri(top[n], p, top[n + 1], dark, tip, dark, into); s.tri(top[n + 1], p, notch[n + 1], dark, tip, leaf, into); }
    }
    const o = rnd() * 26 - 13, v = 30 + rnd() * 50, b = at(o, v, 2), k = (q + 1 + i) % 3; s.leaf(b[0], b[1], b[2], a + rnd() - 0.5, 0.7, 20 + rnd() * 8, 9, 20, LEAF[k], lit(SUN[k], 0.95)); // one big leaf sticking out
  }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(), k = (q + i) % 3; s.leaf(Math.cos(a) * 13, 92, Math.sin(a) * 13, a, 0.95 + rnd() * 0.4, 28 + rnd() * 12, 12, 14, LEAF[k], SUN[k]); } // crown
  return [s.part(x, 0, z)];
};
export const fern = (x, z, k, rnd = noRnd) => {
  const s = new Shape(rnd, 0.1), a0 = rnd() * 6.3, c = '#1c3d20', e = mix('#4f8a3c', '#7f9a48', rnd()); for (let i = 0; i < 5; i++) s.leaf(0, 0, 0, a0 + i * 1.257 + (rnd() - 0.5) * 0.5, 0.95 + rnd() * 0.2, (24 + rnd() * 7) * k, 6.4 * k, 17 * k, c, e, 2);
  for (let i = 0; i < 4; i++) s.leaf(0, 0, 0, a0 + 0.6 + i * 1.571, 1.25, (17 + rnd() * 5) * k, 4 * k, 5 * k, c, lit(e, 1.15)); return [s.part(x, 0, z)];
};

const STONE = ['#6b6f60', '#7a7c6b', '#5f655a', '#747160'], MOSS = '#44592f';
// a course of big stones around a box, each in its own shade, leaning in a little. hx, hz = half sizes at the bottom
function course(s, rnd, y, h, hx, hz, size, inset, grey = 1, mossy = 0.25, rough = 1, corner = inset) {
  const join = corner ? 0.5 : 0; // tiles that meet leave no slit to look through
  for (const [W, D, map] of [[hx, hz, (p) => p], [hx, hz, (p) => [-p[0], p[1], -p[2]]], [hz, hx, (p) => [p[2], p[1], -p[0]]], [hz, hx, (p) => [-p[2], p[1], p[0]]]]) {
    const old = s.map; s.map = (p) => old(map(p)); let u = -W; while (u < W - 0.5) { const w = size * (0.65 + rnd() * 0.7), e = W - u - w < size * 0.5 ? W : u + w, c = lit(rnd() < mossy ? mix(STONE[Math.floor(rnd() * 4)], MOSS, 0.3 + rnd() * 0.4) : STONE[Math.floor(rnd() * 4)], grey), i = (q) => Math.sign(q) * Math.max(0, Math.abs(q) - (Math.abs(q) === W ? corner : 0)), z = D - rnd() * rough, g = 0.35, L = u === -W ? u : u + g, R = e === W ? e : e - g, top = rnd() < mossy ? mix(c, MOSS, 0.6) : c; s.quad([L, y, z], [R, y, z], [i(R), y + h - join, z - inset], [i(L), y + h - join, z - inset], lit(c, 0.55), lit(c, 0.65), lit(top, 1.05), top); u = e; } s.map = old;
  }
}
export const ruin = (x, z, rnd = noRnd) => { // one tile of old stone wall, at least 90 high
  const s = new Shape(rnd, 0.08), hs = [22, 20, 18, 17, 15]; let y = -1;
  hs.forEach((h, i) => { course(s, rnd, y, h, 20, 20, 24, 0.9, 0.6 + 0.4 * clamp((y + h) / 60), i > 2 || i === 0 ? 0.4 : 0.15, 1.2, 0); y += h; s.quad([-20, y - 0.4, 20], [20, y - 0.4, 20], [20, y - 0.4, -20], [-20, y - 0.4, -20], i === 4 ? MOSS : lit(STONE[2], 0.4)); });
  s.box(35.6, 88, 35.6, 0, 44, 0, '#1b1e17', { skip: '-y+y' });
  if (rnd() < 0.6) s.box(17 + rnd() * 9, 7 + rnd() * 6, 18 + rnd() * 10, rnd() * 8 - 4, y + 3, rnd() * 6 - 3, STONE[1], { rot: [0, rnd() - 0.5, 0], top: 0.86, skip: '-y' });
  for (let i = 0; i < 5; i++) { const a = Math.floor(rnd() * 4) * 1.571, o = rnd() * 30 - 15; s.leaf(Math.cos(a) * 18 - Math.sin(a) * o, y - rnd() * 6, Math.sin(a) * 18 + Math.cos(a) * o, a, 0.3, 13 + rnd() * 4, 8, 20 + rnd() * 14, '#2b4a28', '#567a38'); } return [s.part(x, 0, z)];
};
export const temple = (X, Z, L, D) => { // stepped pyramid with a stairway up each side and a shrine on top, half eaten by the jungle
  const rnd = seeded(77), s = new Shape(rnd, 0.09), H = 45, N = 4, st = Math.min(26, Math.min(L, D) / 9), edge = 14; let y = -1;
  for (let i = 0; i < N; i++) {
    const hx = L / 2 - edge - i * st, hz = D / 2 - edge - i * st; for (let j = 0; j < 3; j++) { course(s, rnd, y, 13.4, hx - j * 1.4, hz - j * 1.4, 30, 1.4, i === 0 ? 0.62 + j * 0.16 : 0.86 + j * 0.07, 0.22 + (j === 0 ? 0.2 : 0)); y += 13.4; } s.box(hx * 2 - 9, H - 1, hz * 2 - 9, 0, i * H + H / 2 - 1, 0, '#1b1e17', { skip: '-y+y' });
    const lx = hx - 2, lz = hz - 2; course(s, rnd, y, H - 40.2, lx + 2.4, lz + 2.4, 46, 0.4, 1.12, 0.5); s.quad([-lx - 2, y - 0.1, lz + 2], [lx + 2, y - 0.1, lz + 2], [lx + 2, y - 0.1, -lz - 2], [-lx - 2, y - 0.1, -lz - 2], '#23271f', undefined, undefined, undefined, [0, y + 50, 0]); y = -1 + (i + 1) * H; s.quad([-lx - 2, y - 0.5, lz + 2], [lx + 2, y - 0.5, lz + 2], [lx + 2, y - 0.5, -lz - 2], [-lx - 2, y - 0.5, -lz - 2], mix(MOSS, STONE[0], 0.4)); // overhanging lip and terrace
  }
  const topY = y, sides = [[L, D, (p) => p], [L, D, (p) => [-p[0], p[1], -p[2]]], [D, L, (p) => [p[2], p[1], -p[0]]], [D, L, (p) => [-p[2], p[1], p[0]]]];
  sides.forEach(([W, Q, map], n) => { // stairs run from the edge of the footprint to the last terrace
    s.map = map; const w = Math.min(26, W * 0.12), z0 = Q / 2 - 1, z1 = Q / 2 - edge - (N - 1) * st, steps = 20, dy = (topY + 1) / steps, dz = (z0 - z1) / steps;
    for (let i = 0; i < steps; i++) { const a = i * dy - 1, b = a + dy, z = z0 - i * dz, c = lit(rnd() < 0.3 ? mix(STONE[1], MOSS, 0.6) : STONE[Math.floor(rnd() * 4)], 0.75 + i * 0.02), broken = rnd() < 0.15 ? 4 : 0; s.quad([-w, a, z], [w - broken, a, z], [w - broken, b, z], [-w, b, z], lit(c, 0.5), lit(c, 0.5), lit(c, 0.85), lit(c, 0.85)); s.quad([-w, b, z], [w, b, z], [w, b, z - dz], [-w, b, z - dz], lit(c, 1.2)); }
    for (const e of [-1, 1]) { const a = e * (w + 7), b = e * w, y0 = 10, lx = Math.min(a, b), rx = Math.max(a, b); for (let i = 0; i < 5; i++) { const f = i / 5, g = (i + 1) / 5, P = (u, t, o) => [u, y0 + (topY - 4) * t + o, z0 - (z0 - z1) * t], c = STONE[(i + n) % 4]; s.quad(P(lx, f, 0), P(rx, f, 0), P(rx, g, 0), P(lx, g, 0), c); for (const q of [lx, rx]) s.quad(P(q, f, 0), P(q, g, 0), [q, Math.max(-1, P(q, g, 0)[1] - 50), P(q, g, 0)[2]], [q, Math.max(-1, P(q, f, 0)[1] - 50), P(q, f, 0)[2]], lit(c, 0.8), lit(c, 0.8), lit(c, 0.4), lit(c, 0.4), [(lx + rx) / 2, topY / 2, (z0 + z1) / 2]); } s.quad([lx, -1, z0], [rx, -1, z0], [rx, 10, z0], [lx, 10, z0], lit(STONE[2], 0.7)); // balustrade
      const u = e * (w + 3.5); s.box(9, 13, 10, u, 15, z0 - 5, STONE[1], { top: 0.9 }); s.box(8, 5, 5, u, 12, z0 - 0.4, STONE[3], { top: 0.8 }); s.box(6.6, 1.6, 0.8, u, 12.6, z0 + 2, DARK); for (const q of [-1, 1]) { s.box(2, 2, 1, u + q * 2.4, 18, z0 + 0.4, DARK); s.box(2.6, 5, 4, u + q * 3, 23, z0 - 7, mix(STONE[0], MOSS, 0.5), { top: 0.4 }); } } // serpent heads at the foot
  });
  s.map = ID; const a = L / 2 - edge - (N - 1) * st - 12, b = D / 2 - edge - (N - 1) * st - 10; // shrine
  for (let j = 0; j < 4; j++) { const y0 = topY + j * 9; course(s, rnd, y0, 9, a, b, 20, 0.2, 0.95, 0.3); } s.box(a * 2 - 4, 37, b * 2 - 4, 0, topY + 18, 0, '#1b1e17', { skip: '-y+y' }); course(s, rnd, topY + 36, 6, a + 4, b + 4, 26, -1, 1.15, 0.5); course(s, rnd, topY + 42, 12, a - 1, b - 1, 24, 6, 0.95, 0.45); course(s, rnd, topY + 54, 12, a * 0.62, b * 0.5, 14, 2, 1.05, 0.3);
  for (const [yy, p, q] of [[36, a + 4, b + 4]]) s.quad([-p, topY + yy, q], [p, topY + yy, q], [p, topY + yy, -q], [-p, topY + yy, -q], '#23271f', undefined, undefined, undefined, [0, 999, 0]); for (const [yy, p, q] of [[42, a + 5, b + 5], [54, a - 7, b - 7], [66, a * 0.62 - 2, b * 0.5 - 2]]) s.quad([-p, topY + yy - 0.5, q], [p, topY + yy - 0.5, q], [p, topY + yy - 0.5, -q], [-p, topY + yy - 0.5, -q], MOSS);
  sides.forEach(([, , map], n) => { const d = n < 2 ? b : a; s.map = map; s.quad([-9, topY, d + 0.4], [9, topY, d + 0.4], [7.4, topY + 28, d + 0.4], [-7.4, topY + 28, d + 0.4], '#15160f', '#15160f', '#050505'); for (const e of [-1, 1]) s.box(4.5, 29, 4, e * 10.6, topY + 14.5, d + 1.6, STONE[1], { top: 0.85 }); s.box(28, 5, 4.6, 0, topY + 30.5, d + 1.8, STONE[3]); s.box(9, 9, 3, 0, topY + 47.5, d - 1.5, STONE[1], { rot: [-0.3, 0, 0], top: 0.8 }); for (const e of [-1, 1]) s.box(2, 2, 1, e * 2.2, topY + 48.6, d - 0.2, DARK, { rot: [-0.3, 0, 0] }); });
  s.map = ID; for (let i = 0; i < 150; i++) { const t = Math.floor(rnd() * 4), long = rnd() < 0.5, hx = L / 2 - edge - t * st, hz = D / 2 - edge - t * st, e = rnd() < 0.5 ? -1 : 1, u = (rnd() * 2 - 1), px = long ? u * hx : e * hx, pz = long ? e * hz : u * hz, an = Math.atan2(long ? e : 0, long ? 0 : e); s.leaf(px, (t + 1) * H - 1, pz, an + (rnd() - 0.5), 0.35, 12 + rnd() * 10, 7 + rnd() * 5, 12 + rnd() * 26, '#274526', i % 4 ? '#557a38' : '#7d8a40'); } // creepers over the ledges
  for (let i = 0; i < 9; i++) { const e = i % 2 ? 1 : -1, t = i % 3, hz = D / 2 - edge - t * st, u = (rnd() * 1.5 - 0.75) * (L / 2 - 60) + (i % 2 ? 34 : -34); s.blob(u, (t + 1) * H + 3, e * (hz - 10), 13 + rnd() * 8, 8 + rnd() * 5, 10, LEAF[i % 3], { rough: 0.3, under: 0.35, tip: lit(SUN[i % 3], 0.6) }); } // bushes on the terraces
  const [tree] = jungleTree(0, 0, 0.62, rnd); tree.x = -a * 0.75; tree.y = topY + 34; tree.z = -b * 0.5; tree.x += X; tree.z += Z; // a tree grows out of the roof, its roots run down the wall
  for (let i = 0; i < 4; i++) { const u = -a * 0.75 + (i - 1.5) * 8; s.tube([[u * 0.95, topY + 44, -b + 4, 2.4], [u, topY + 34, -b - 6.5, 2.2], [u + 3 - i * 3, topY + 12, -b - 3, 1.8], [u - 6 + i * 6, topY - 1, -b - 7, 1.2]], 4, '#5a5040', '#4b3d2b'); }
  return [s.part(X, 0, Z), tree];
};
export const plane = (X, Z, L, D) => { // crashed cargo plane, nose towards -x: snapped behind the wing, belly in the mud
  const rnd = seeded(91), s = new Shape(rnd, 0.06), R = Math.min(D * 0.29, L * 0.1), n = 12, skin = '#9ba19d', dull = '#7f8683', red = '#8a3327', rust = '#6b452e', h0 = R * 0.72, hurt = (c) => { const q = rnd(); return q < 0.08 ? mix(c, rust, 0.6) : q < 0.3 ? mix(c, dull, 0.7) : c; };
  const paint = (j) => { const a = ((j + 0.5) / n) * 6.283, up = Math.cos(a); return hurt(up > 0.75 ? '#8d9892' : up > 0.2 ? skin : up > -0.4 ? red : up > -0.8 ? skin : '#6a6a5c'); }, U = [0, 1, 0], V = [0, 0, 1], ring = (x, y, z, r, o = {}) => ({ x, y, z, a: r, b: r, c: paint, U, V, ...o }), jag = Array.from({ length: n }, () => (rnd() - 0.3) * R * 0.5), nose = -L / 2 + 3, brk = L * 0.12;
  const glass = (j) => (j < 2 || j > 9 ? '#10181b' : paint(j)); const front = [ring(nose, h0 * 0.5, 0, R * 0.2), ring(nose + R * 0.16, h0 * 0.54, 0, R * 0.44), ring(nose + R * 0.55, h0 * 0.62, 0, R * 0.68), ring(nose + R * 0.95, h0 * 0.7, 0, R * 0.78, { c: glass }), ring(nose + R * 1.25, h0 * 0.9, 0, R * 0.95), ring(nose + R * 1.7, h0 * 0.98, 0, R)]; for (let i = 1; i <= 4; i++) front.push(ring(nose + R * 1.7 + (brk - nose - R * 1.7) * (i / 4), h0 + i * 0.8, 0, R, i === 4 ? { w: (j) => jag[j] } : {})); s.loft(front, n, { axis: 'x', cap: 'a', turn: 0 });
  const inside = [ring(brk - R * 1.2, h0 + 2, 0, R * 0.93), ring(brk, h0 + 3, 0, R * 0.95, { w: (j) => jag[j] })]; // seen through the break
  const hollow = (rs) => { const q = new Shape(rnd, 0.05); q.loft(rs.map((r) => ({ ...r, c: '#1b1d1b', e: '#31342f' })), n, { axis: 'x', cap: 'a', turn: 0 }); for (let i = 0; i < q.p.length; i += 9) for (let j = 0; j < 3; j++) { [q.p[i + 3 + j], q.p[i + 6 + j]] = [q.p[i + 6 + j], q.p[i + 3 + j]]; } for (let i = 0; i < q.n.length; i++) q.n[i] *= -1; s.p.push(...q.p); s.n.push(...q.n); s.c.push(...q.c); }; hollow(inside);
  for (let j = 0; j < n; j += 2) { const a = (j / n) * 6.283; spike(s, [brk - 4 + jag[j], h0 + 3 + Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97], [brk + 8 + rnd() * 9, h0 + 3 + Math.cos(a) * R * 1.06, Math.sin(a) * R * 1.06], 1.2, '#5a5f5c', '#8a8f8a'); } // torn ribs
  for (const e of [-1, 1]) { for (let i = 0; i < 7; i++) { const x = nose + R * 2.3 + i * ((brk - nose - R * 3) / 6), a = 1.12; s.box(8, 8.5, 1.4, x, h0 + 2 + Math.cos(a) * R * 0.985, e * Math.sin(a) * R * 0.985, i === 3 ? '#0a0b0b' : '#1a2022', { rot: [e * (a - 1.571), 0, 0] }); } } // windows
  for (const j of [-2, -1, 0, 1, 2]) { const a = (j / n) * 6.283, P = (x, y, r, w) => [x, y + Math.cos(a) * r, Math.sin(a) * r, w]; s.tube([P(nose + R * 0.93, h0 * 0.7, R * 0.79, 1), P(nose + R * 1.27, h0 * 0.9, R * 0.96, 1)], 4, dull); } // cockpit glass
  // tail section, skewed and sunk
  const c = Math.cos(-0.16), sn = Math.sin(-0.16), x0 = brk + R * 0.55, tl = L / 2 - 6 - x0; s.map = (p) => [x0 + p[0] * c - p[2] * sn, p[1], p[0] * sn + p[2] * c + D * 0.05];
  const tail = [ring(0, h0 * 0.8, 0, R * 0.97, { w: (j) => -jag[(j + 5) % n] * 0.8 }), ring(tl * 0.4, h0 * 0.95, 0, R * 0.8), ring(tl * 0.8, h0 * 1.25, 0, R * 0.46), ring(tl, h0 * 1.4, 0, R * 0.16)]; s.loft(tail, n, { axis: 'x', cap: 'b', turn: 0 });
  { const f = (r) => ({ ...r, a: r.a * 0.95, b: r.b * 0.95 }); const q = new Shape(rnd, 0.05); q.map = s.map; q.loft([{ ...f(tail[0]), c: '#31342f', e: '#141614' }, { ...f(tail[1]), c: '#141614' }], n, { axis: 'x', cap: 'b', turn: 0 }); for (let i = 0; i < q.p.length; i += 9) for (let j = 0; j < 3; j++) [q.p[i + 3 + j], q.p[i + 6 + j]] = [q.p[i + 6 + j], q.p[i + 3 + j]]; s.p.push(...q.p); s.n.push(...q.n.map((v) => -v)); s.c.push(...q.c); }
  const fin = (P, th, col) => { const A = P.map((p) => [p[0], p[1], p[2] + th]), B = P.map((p) => [p[0], p[1], p[2] - th]), m = [P.reduce((t, p) => t + p[0], 0) / 4, P.reduce((t, p) => t + p[1], 0) / 4, P[0][2]]; s.quad(A[0], A[1], A[2], A[3], col, col, lit(col, 1.1), lit(col, 1.1), m); s.quad(B[0], B[1], B[2], B[3], col, col, lit(col, 1.1), lit(col, 1.1), m); for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; s.quad(A[i], A[k], B[k], B[i], lit(col, 0.8), undefined, undefined, undefined, m); } };
  const ty = h0 * 1.4; fin([[tl * 0.5, ty + R * 0.3, 0], [tl * 0.99, ty, 0], [tl * 1.0, ty + R * 1.25, 0], [tl * 0.8, ty + R * 1.3, 0]], 2, red); fin([[tl * 0.66, ty + R * 0.62, 2.2], [tl * 0.96, ty + R * 0.5, 2.2], [tl * 0.97, ty + R * 0.75, 2.2], [tl * 0.73, ty + R * 0.86, 2.2]], 0.3, '#c2bfae');
  s.box(tl * 0.3, 2.6, R * 1.5, tl * 0.84, ty + 2, -R * 0.75, skin, { rot: [-0.12, 0, 0], top: 0.9 }); s.box(tl * 0.3, 2.6, R * 0.8, tl * 0.84, ty - 2, R * 0.42, skin, { rot: [0.5, 0, 0], top: 0.9 });
  s.map = ID; // what's left of the wings
  const wing = (z, len, x, tip, roll, col) => { const e = Math.sign(z), w = R * 1.9, P = (u, v, o) => [x + u * w + v * len * 0.12, h0 * 0.85 + o - v * len * roll, z + e * v * len], prof = [[-0.5, 0], [-0.2, 4.4], [0.25, 3.4], [0.5, 0], [0.2, -2.6], [-0.3, -3]]; for (let k = 0; k < 3; k++) { const a = k / 3, b = (k + 1) / 3; prof.forEach((p, i) => { const q = prof[(i + 1) % 6], r = (v) => (v === 1 ? 1 - tip * (0.5 + 0.5 * Math.sin(i * 2.4)) : v), ka = 1 - a * 0.25, kb = 1 - b * 0.25; s.quad(P(p[0] * ka, r(a), p[1]), P(q[0] * ka, r(a), q[1]), P(q[0] * kb, r(b), q[1]), P(p[0] * kb, r(b), p[1]), hurt(col), undefined, undefined, undefined, P(0, (a + b) / 2, 0)); }); } prof.forEach((p, i) => { const q = prof[(i + 1) % 6], g = (v) => 1 - tip * (0.5 + 0.5 * Math.sin(i * 2.4)); s.tri(P(0, 0.9, 0), P(p[0] * 0.75, g(), p[1]), P(q[0] * 0.75, g(), q[1]), '#1d1f1d', undefined, undefined, P(0, 0.5, 0)); }); };
  const wx = -L * 0.1, room = D / 2 - R * 0.86; wing(R * 0.88, room - 3, wx, 0.25, 0.32, skin); wing(-R * 0.88, room - 3, wx + 4, 0.35, 0.05, skin);
  for (const e of [-1, 1]) { const z = e * (R * 0.9 + room * 0.5), y = h0 * 0.8 - (e > 0 ? room * 0.16 : 2), x = wx - R * 0.75; s.loft([{ x: x - R * 0.35, y, z, a: 5, c: '#3c403f' }, { x: x - R * 0.2, y, z, a: R * 0.2, b: R * 0.2, c: dull }, { x: x + R * 0.4, y, z, a: R * 0.24, b: R * 0.24, c: hurt(skin) }, { x: x + R * 0.9, y, z, a: R * 0.12, b: R * 0.12, c: dull }], 8, { axis: 'x', cap: 'ab' }); s.blob(x - R * 0.38, y, z, 3.4, 3, 3, '#2a2c2b', { detail: 0, rough: 0 }); for (let i = 0; i < 3; i++) { const a = i * 2.09 + e, q = R * 0.5; s.tube([[x - R * 0.36, y, z, 1.6], [x - R * 0.36 + (i ? 1 : 5), y + Math.cos(a) * q * 0.6, z + Math.sin(a) * q * 0.6, 1.9], [x - R * 0.36 + 7 + i * 3, y + Math.cos(a) * q, z + Math.sin(a) * q, 0]], 4, '#2b2d2c', '#8a7a3a'); } } // engines, bent propellers
  // ploughed-up mud, wreckage, first plants
  const mud = '#3a2f21', ring2 = Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * 6.283, k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.72; return [Math.cos(a) * k, Math.sin(a) * k, rnd()]; });
  ring2.forEach((p, i) => { const q = ring2[(i + 1) % 26], O = (v) => [Math.max(-1, Math.min(1, v[0])) * L * 0.495, -1, Math.max(-1, Math.min(1, v[1])) * D * 0.495], M = (v) => [v[0] * L * 0.43, 7 + v[2] * 11 + (v[0] < -0.6 ? 9 : 0), v[1] * D * 0.36], I = (v) => [v[0] * L * 0.3, 5 + v[2] * 5, v[1] * D * 0.16], g = (v) => mix(mud, '#3d4a26', v[2] * 0.7), a = g(p), b = g(q), lo = [0, -60, 0]; s.quad(O(p), O(q), M(q), M(p), lit(a, 0.5), lit(b, 0.5), b, a, lo); s.quad(M(p), M(q), I(q), I(p), b, a, lit(a, 0.6), lit(b, 0.6), lo); });
  for (let i = 0; i < 16; i++) { const x = (rnd() - 0.5) * L * 0.84, e = rnd() < 0.5 ? -1 : 1, z = e * D * (0.31 + rnd() * 0.12); s.box(5 + rnd() * 17, 1.4 + rnd() * 3, 5 + rnd() * 12, x, 11 + rnd() * 5, z, [skin, dull, rust, '#4b5148'][i % 4], { rot: [rnd() - 0.5, rnd() * 3, (rnd() - 0.5) * 1.2] }); }
  s.box(20, 16, 16, brk + R * 0.25, 16, D * 0.33, '#6e5a38', { rot: [0.2, 0.5, 0.1] }); s.box(15, 13, 14, brk + R * 0.7, 14, -D * 0.34, '#596040', { rot: [0, -0.4, 0.2] }); // cargo
  for (let i = 0; i < 46; i++) { const a = rnd() * 6.283; s.leaf(Math.cos(a) * L * 0.42, 6 + rnd() * 5, Math.sin(a) * D * 0.38, a + rnd() - 0.5, 0.9 + rnd() * 0.3, 15 + rnd() * 14, 6, 12, '#1f3f22', SUN[i % 3]); }
  for (let i = 0; i < 26; i++) { const x = nose + R * 1.4 + rnd() * (brk - nose - R * 2), e = i % 3 ? 1 : -1, a = rnd() * 0.8; s.leaf(x, h0 + 2 + Math.cos(a) * R, e * Math.sin(a) * R, e * 1.571 + rnd() - 0.5, 0.1, 14 + rnd() * 9, 7, 9 + rnd() * 16, '#274526', '#557a38'); } // creepers on the hull
  return [s.part(X, 0, Z)];
};
