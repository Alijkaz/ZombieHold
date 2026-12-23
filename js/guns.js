// What the guns and your own hands look like. Gun space: +x forward, +y up, +z right, barrel on the x axis.
// One set of models for everything: in your hands (gun.js), on the walls, in the shop and in other players' hands (view.js).
import * as THREE from '../lib/three.min.js';
import { model, Shape, seeded, lit } from './models.js';
export const BRASS = '#d9a93a';
const BLACK = '#1d2022', STEEL = '#3a4146', GREY = '#5d676d', BARE = '#8c969b', RUBBER = '#141516', WOOD = '#7d4a26', DARKWOOD = '#4c2b15', TAN = '#8b7850', OLIVE = '#4f5a37', RED = '#a62a1e', WHITE = '#e8e6da';
const GLOW = [0.5, 2.2, 0.5], REDDOT = [4, 0.25, 0.15]; // brighter than white: still visible at night
export const gunMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#4a4f52', shininess: 28 }); // metal catches the light
// Pack a Punch: glowing violet veins crawling over the metal
export const punchTime = { value: 0 };
export const punchMat = new THREE.MeshPhongMaterial({ vertexColors: true, color: '#8d7fb5', specular: '#b79aff', shininess: 60 });
punchMat.onBeforeCompile = (s) => {
  s.uniforms.uT = punchTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float uT;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float vein = abs(sin(vP.x * 0.55 + sin(vP.y * 1.3 + uT) * 1.7 + vP.z * 0.6) + sin(vP.y * 1.1 - vP.z * 0.9 + vP.x * 0.3 - uT * 0.7));
    totalEmissiveRadiance += vec3(0.55, 0.12, 1.0) * (smoothstep(0.3, 0.02, vein) * 1.3 + 0.06);`);
};

const make = (seed, f) => { const s = new Shape(seeded(seed), 0.04); f(s); return s.part(); };
const both = (f) => { f(-1); f(1); };
const loop = (s, x, y, r, t, c, n = 10) => s.tube(Array.from({ length: n + 1 }, (_, i) => [x, y + Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * r, t]), 4, c); // ring you look through
const guard = (s, x0, x1, y, drop, c) => { s.tube([[x0, y, 0, 0.3], [x0 + 0.3, y - drop * 0.8, 0, 0.3], [x0 + 1.2, y - drop, 0, 0.3], [x1 - 1, y - drop, 0, 0.3], [x1, y - drop * 0.6, 0, 0.3], [x1 + 0.1, y, 0, 0.3]], 4, c); s.tube([[(x0 + x1) / 2, y, 0, 0.35], [(x0 + x1) / 2 + 0.5, y - drop * 0.4, 0, 0.3], [(x0 + x1) / 2 + 0.2, y - drop * 0.8, 0, 0.2]], 4, BARE, BARE, 'b'); };
const pin = (s, x, y, z, r = 0.32, c = BARE) => both((k) => s.box(r * 2, r * 2, 0.15, x, y, k * z, c, { rot: [0, 0, 0.78] }));
const rail = (s, x0, x1, y, w, c) => { s.box(x1 - x0, 0.45, w * 0.75, (x0 + x1) / 2, y, 0, c); for (let x = x0 + 0.4; x < x1; x += 1.15) s.box(0.62, 0.5, w, x, y + 0.4, 0, c, { top: [0.9, 0.8] }); };
const shell = (s, x, y, z, r, len, rot) => { const c = Math.cos(rot || 0), n = Math.sin(rot || 0), at = (d) => [x + c * d, y + n * d, z]; s.tube([[...at(-len / 2), r * 1.12], [...at(-len * 0.2), r * 1.12]], 7, BRASS, BRASS, 'ab'); s.tube([[...at(-len * 0.2), r], [...at(len / 2), r]], 7, RED, RED, 'b'); };
const round = (s, x, y, z, len, r) => { s.tube([[x - len / 2, y, z, r], [x + len * 0.15, y, z, r], [x + len * 0.22, y, z, r * 0.7]], 5, BRASS, BRASS, 'a'); s.tube([[x + len * 0.22, y, z, r * 0.65], [x + len / 2, y, z, 0]], 5, '#b0663a'); };

// mag/slide/spin move on their own. left = where the left hand rests, sight = height of the sights, m = muzzle, slim = how far the left hand closes, hold = magazine position for the hand
export const GUNS = [
  { // pistol
    body: make(1, (s) => {
      s.plate([[-2.6, -0.1], [-4, -0.7], [-3.7, -1.3], [-2.4, -2.1], [-4.1, -9], [-0.2, -9.6], [1.6, -3.4], [2.4, -2.3], [8, -2.3], [8.4, -1.9], [12.6, -1.9], [12.9, -0.1]], 2.2, STEEL);
      both((k) => { s.plate([[-2.1, -2.9], [-3.5, -8.4], [-0.6, -8.9], [1, -3.4]], 0.5, WOOD, { z: k * 1.2, bevel: 0.18 }); for (let i = 0; i < 4; i++) s.box(2.6, 0.14, 0.1, -0.8 - i * 0.3, -4.2 - i * 1.15, k * 1.47, DARKWOOD, { rot: [0, 0, -0.25] }); });
      pin(s, -0.6, -3.6, 1.5); pin(s, -2, -8, 1.5); pin(s, 3.6, -1.3, 1.12, 0.28); guard(s, 2, 6.4, -2.2, 2.7, STEEL);
      s.box(2.6, 0.5, 0.35, 0.6, -0.8, -1.25, BARE); s.box(1.2, 0.8, 0.4, -2, -0.7, -1.25, GREY); s.box(0.9, 0.9, 0.35, 1.8, -2.9, -1.2, GREY); // slide stop, safety, magazine release
      s.box(1.1, 1.9, 0.7, -3, 1, 0, GREY, { rot: [0, 0, 0.5], top: 0.8 }); for (let x = 8.8; x < 12.5; x += 1.1) s.box(0.6, 0.35, 1.8, x, -2, 0, BLACK); // hammer, rail for a lamp
    }),
    slide: make(2, (s) => {
      s.plate([[-2.6, -0.1], [-2.5, 1.9], [-1.9, 2.4], [12.9, 2.4], [13.7, 1.7], [13.7, -0.1]], 2.5, GREY, { bevel: 0.4 });
      both((k) => { for (let i = 0; i < 6; i++) s.box(0.28, 1.9, 0.12, -1.9 + i * 0.62, 1, k * 1.25, BLACK, { rot: [0, 0, 0.12] }); for (let i = 0; i < 4; i++) s.box(0.28, 1.5, 0.12, 10.2 + i * 0.62, 1, k * 1.25, BLACK, { rot: [0, 0, 0.12] }); s.box(3.6, 0.5, 0.06, 6.6, 0.9, k * 1.26, BARE); });
      s.box(3.6, 0.9, 1.7, 5.4, 2.05, 0.5, BARE); s.box(3.9, 0.1, 0.25, 5.4, 2.46, -0.4, BLACK); s.rod([[13.5, 0.95, BLACK], [13.9, 0.95], [13.92, 0.8, BARE], [14.3, 0.8]], 1, 0, 10, 0.5); s.rod([[13.6, 0.4, BARE], [13.9, 0.4]], -0.45, 0, 6);
      s.plate([[12, 2.3], [12.3, 3.2], [12.8, 3.2], [13.1, 2.3]], 0.5, BLACK, { bevel: 0.08 }); s.box(0.1, 0.3, 0.3, 12.25, 2.95, 0, GLOW); // front sight
      s.box(1.3, 0.4, 2.2, -1.3, 2.5, 0, BLACK); both((k) => { s.box(1.1, 0.75, 0.6, -1.3, 2.87, k * 0.78, BLACK, { top: [0.8, 1] }); s.box(0.1, 0.28, 0.28, -1.86, 2.88, k * 0.76, GLOW); });
    }),
    mag: make(3, (s) => { s.plate([[-0.9, -2.4], [-2.8, -9.3], [-0.2, -9.8], [1, -3]], 1.6, BARE, { bevel: 0.15 }); s.plate([[-4.3, -9.1], [-4.4, -10.1], [0.3, -10.7], [0.3, -9.7]], 2.4, BLACK); round(s, 0.2, -2.3, 0, 2.6, 0.45); }),
    left: [0.2, -7.4, -0.5], hold: [-1, -10, 0], m: 14, sight: 3.2,
  },
  { // smg
    body: make(4, (s) => {
      s.plate([[-3.4, -1.9], [-3.4, 1.4], [-2.4, 2.2], [11, 2.2], [11.4, 1.6], [11.4, -1.9]], 2.9, STEEL, { bevel: 0.5 }); both((k) => { s.box(12, 0.3, 0.2, 4, 0.1, k * 1.48, GREY); s.box(5, 0.24, 0.12, 0.5, -1, k * 1.48, BLACK); });
      s.box(3.8, 1.2, 0.2, 6, 1, 1.42, BLACK); s.box(3, 0.8, 0.25, 5.8, 1, 1.45, BARE); // ejection port with the bolt behind it
      s.plate([[-3.6, -1.7], [5, -1.7], [5, -2.9], [1.8, -3.1], [0.6, -9.2], [-3.2, -8.8], [-2.4, -3.6], [-3.9, -2.7]], 2.5, BLACK); both((k) => { for (let i = 0; i < 6; i++) s.box(2.6, 0.3, 0.1, -0.6 - i * 0.14, -4 - i * 0.75, k * 1.27, '#2f3336', { rot: [0, 0, 0.1] }); }); guard(s, 1.4, 5, -2.8, 2, BLACK);
      s.box(1.5, 0.4, 0.3, -0.6, -2.3, -1.35, BARE, { rot: [0, 0, 0.5] }); s.box(0.3, 0.3, 0.1, 0.6, -2.1, -1.3, REDDOT); s.box(0.3, 0.3, 0.1, -0.2, -3, -1.3, WHITE); pin(s, 4.2, -2.2, 1.3); pin(s, -3, -2.2, 1.3);
      s.plate([[5.3, -1.6], [5.6, -4.2], [9.4, -4.6], [9.8, -1.6]], 2.6, STEEL); // magazine well
      s.plate([[11, -1.5], [11, 1.7], [12, 2], [18.6, 1.5], [19, 0.6], [18.8, -2.4], [17.6, -3], [12, -2.8]], 3.5, BLACK, { bevel: 0.6 }); both((k) => { for (let i = 0; i < 4; i++) s.box(1, 0.7, 0.2, 12.8 + i * 1.6, 0.6, k * 1.72, '#070808'); for (let i = 0; i < 5; i++) s.box(0.35, 1.5, 0.15, 12.4 + i * 1.25, -1.5, k * 1.74, '#30353a'); });
      s.rod([[18.8, 1.1, STEEL], [19.6, 1.1], [19.7, 0.8], [21.4, 0.8], [21.5, 1.15, BLACK], [22, 1.15], [22.1, 0.95], [22.5, 0.95], [22.6, 1.15], [24, 1.05]], 0.3, 0, 10, 0.5); both((k) => s.box(1, 0.3, 0.2, 23.2, 0.3, k * 1.05, RUBBER));
      s.rod([[11, 0.65, GREY], [17, 0.65], [17.3, 0.4]], 2, 0, 8); s.box(1.4, 1.6, 1, 16.4, 1.9, 0, STEEL, { top: 0.6 }); loop(s, 16.4, 3.5, 1.05, 0.2, STEEL); s.box(0.25, 1.1, 0.22, 16.4, 3.05, 0, BLACK); s.box(0.12, 0.2, 0.22, 16.27, 3.5, 0, GLOW); // hooded front sight
      s.box(2.4, 0.8, 1.6, -0.6, 2.4, 0, BLACK, { top: 0.8 }); loop(s, -0.6, 3.6, 0.85, 0.22, BLACK); both((k) => s.rod([[-1, 0.4, GREY], [-0.2, 0.4]], 2.7, k * 1, 6));
      both((k) => { s.tube([[-3, 0.4, k * 1.1, 0.4], [-13, 0.1, k * 1.1, 0.4]], 5, GREY); s.box(1.6, 1.4, 0.6, -3.8, 0.4, k * 1.2, BLACK); }); s.box(1, 3.4, 2.4, -3.5, 0, 0, BLACK); // folding stock
      s.plate([[-12.4, 1.4], [-13.8, 1.6], [-14.2, -5.6], [-13, -6], [-12.2, -2]], 2.7, RUBBER, { bevel: 0.4 }); for (let i = 0; i < 5; i++) s.box(0.2, 0.3, 2.3, -14.05 - i * 0.05, 0.5 - i * 1.2, 0, '#2b2e30');
      s.tube([[-3.6, -1.6, -1.2, 0.3], [-6, -4.6, -1.6, 0.3], [-10, -4.4, -1.5, 0.3], [-13, -3, -1.3, 0.3]], 4, '#5b5237'); // sling
    }),
    slide: make(5, (s) => { s.rod([[3.6, 0.4, BARE], [4.4, 0.4]], 0.9, 1.6, 6); s.plate([[3.3, 0.4], [3.3, 1.4], [4.7, 1.5], [4.7, 0.3]], 1.2, BARE, { z: 2.1 }); }),
    mag: make(6, (s) => { s.plate([[5.9, -2], [6.1, -5.6], [6.9, -9], [8.2, -12], [11.2, -11], [10, -8], [9.3, -5], [9.2, -2]], 1.8, GREY, { bevel: 0.3 }); both((k) => { for (let i = 0; i < 3; i++) s.box(2.6, 0.2, 0.1, 7.9 + i * 0.75, -5.6 - i * 1.9, k * 0.92, STEEL, { rot: [0, 0, 0.15 + i * 0.1] }); }); s.plate([[7.6, -11.6], [7.8, -12.6], [11.7, -11.3], [11.3, -10.5]], 2.3, BLACK); }),
    left: [14.2, -4.1, 0], hold: [8, -11, 0], m: 24, sight: 3.6,
  },
  { // shotgun
    body: make(7, (s) => {
      s.plate([[-3.2, -2], [-3, 0.8], [-1.4, 2], [8.4, 2], [9, 1.4], [9, -2.6], [3, -2.8], [0, -2.4]], 3.1, STEEL, { bevel: 0.45 }); s.box(4.6, 1.5, 0.2, 4.4, 0.6, 1.5, BLACK); s.box(3.6, 1.1, 0.25, 4.2, 0.6, 1.53, BARE); s.box(5, 0.3, 1.8, 4.4, -2.75, 0, BLACK); pin(s, 1, -1.5, 1.55); pin(s, 6.6, -1.7, 1.55);
      s.rod([[8.6, 1.5, STEEL], [10, 1.5], [10.1, 1.15, GREY], [34, 1.1], [34.1, 1.3, STEEL], [35, 1.3]], 0.9, 0, 12, 0.85); s.box(24.4, 0.3, 0.7, 21.6, 2.25, 0, STEEL); for (let x = 11; x < 33; x += 2.4) s.box(0.5, 0.5, 0.5, x, 2, 0, STEEL); // barrel with a rib
      s.rod([[8.6, 1.05, STEEL], [27, 1.05], [27.1, 1.25, GREY], [27.8, 1.25], [27.9, 1.05], [28.4, 1.25], [29.2, 0.9]], -1.6, 0, 10); s.plate([[25, 2], [25, -2.7], [26, -2.9], [26.4, -2.7], [26.4, 2]], 1.1, STEEL, { bevel: 0.15 }); both((k) => s.box(1.4, 1.2, 0.4, 25.7, -0.4, k * 0.8, GREY));
      s.rod([[33.6, 0.3, BRASS], [33.9, 0.4], [34.2, 0.3]], 2.75, 0, 7); s.box(0.9, 0.8, 2, -1.4, 2.1, 0, BLACK, { top: [0.7, 1] });
      s.plate([[-2, 1], [-4.4, 0.4], [-7, -1], [-15.4, -1.4], [-16, -8], [-8.6, -4.9], [-5.6, -4.8], [-4.2, -7], [-1.8, -7], [-0.4, -2.2]], 2.6, WOOD, { bevel: 0.7, edge: lit(WOOD, 1.25) }); s.plate([[-15.3, -1.2], [-16.9, -1], [-17.4, -8.2], [-15.9, -8.2]], 2.7, RUBBER, { bevel: 0.3 });
      both((k) => { for (let i = 0; i < 4; i++) s.box(5.6 - i, 0.1, 0.08, -11 + i * 0.4, -2.4 - i * 1.05, k * 1.31, DARKWOOD, { rot: [0, 0, 0.06 + i * 0.07] }); for (let i = 0; i < 4; i++) s.box(1.8, 0.14, 0.1, -2.7 - i * 0.15, -3.4 - i * 0.8, k * 1.31, DARKWOOD, { rot: [0, 0, -0.3] }); }); guard(s, 0, 4.2, -2.5, 2.4, STEEL);
      s.box(7.6, 1.2, 0.3, 3.4, -0.4, -1.65, BLACK); for (let i = 0; i < 5; i++) shell(s, 0.6 + i * 1.45, -0.2, -2.25, 0.6, 3.2, 1.571); // spare shells on the side
      s.tube([[-13, -6.6, 0, 0.3], [-10, -8.4, -0.4, 0.3], [-4, -9.2, -0.6, 0.3]], 4, '#5b4326');
    }),
    slide: make(8, (s) => { const st = [[13.4, 1.5, DARKWOOD]]; for (let i = 0; i < 7; i++) st.push([13.6 + i * 1.25, 2, WOOD], [14.3 + i * 1.25, 2], [14.4 + i * 1.25, 1.7, DARKWOOD], [14.7 + i * 1.25, 1.7]); st.push([22.5, 1.5]); s.rod(st, -1.6, 0, 10); both((k) => s.box(6, 0.4, 0.3, 10.8, -1.2, k * 1.05, BARE)); }),
    mag: make(9, (s) => shell(s, 0, 0, 0, 0.95, 4.4)), left: [18, -4.4, 0], hold: [4, -3, 0], m: 35, sight: 3.2,
  },
  { // rifle
    body: make(10, (s) => {
      s.plate([[-3.6, -0.4], [-3.8, 1.2], [-3, 2], [10.6, 2], [11, 1.4], [11, -0.4]], 2.8, STEEL, { bevel: 0.45 }); s.plate([[-4, -0.3], [-4, -1.4], [-2.4, -2.4], [4.6, -2.4], [5, -4.2], [9.6, -4.6], [10, -2], [11, -1.6], [11, -0.3]], 2.6, BLACK, { bevel: 0.3 });
      s.box(4, 1.2, 0.15, 6.4, 0.7, 1.42, '#0a0b0c'); s.box(3.4, 0.8, 0.2, 6.2, 0.75, 1.42, BARE); s.box(4, 0.2, 0.9, 6.4, -0.2, 1.7, STEEL, { rot: [0.5, 0, 0] }); s.rod([[-1.6, 0.6, STEEL], [0.8, 0.6], [1, 0.4]], 0.9, 1.4, 7); // ejection port, forward assist
      pin(s, 9.8, -1.2, 1.32); pin(s, -2.6, -1.2, 1.32); pin(s, 1.4, -1.5, 1.32, 0.25); s.box(1.7, 0.4, 0.3, -0.8, -1.3, -1.42, BARE, { rot: [0, 0, 0.4] }); s.box(0.8, 1.5, 0.35, 4.6, -1, -1.42, GREY); s.box(2.6, 0.12, 0.06, 7.4, -2.6, -1.33, WHITE); s.box(1.6, 0.12, 0.06, 6.9, -3, -1.33, WHITE);
      s.plate([[-2.6, -2.1], [1, -2.1], [0, -4.4], [-1.2, -9.2], [-4.6, -8.6], [-2.9, -4.4]], 2.4, TAN, { bevel: 0.5 }); both((k) => { for (let i = 0; i < 5; i++) s.box(2.2, 0.28, 0.1, -1.7 - i * 0.28, -4.3 - i * 0.85, k * 1.22, lit(TAN, 0.6), { rot: [0, 0, 0.1] }); }); guard(s, 0.6, 4.6, -2.3, 2.1, BLACK);
      s.loft([{ x: 10.8, a: 2, b: 1.8, c: STEEL }, { x: 11.4, a: 2, b: 1.8, c: TAN }, { x: 24.2, a: 1.9, b: 1.7, c: BLACK }, { x: 24.8, a: 1.6, b: 1.4, c: BLACK }], 8, { axis: 'x', cap: 'ab' }); // handguard with slots
      both((k) => { for (let i = 0; i < 6; i++) { s.box(1.3, 0.55, 0.2, 12.8 + i * 2, 0.2, k * 1.63, '#0c0d0d'); s.box(1.3, 0.4, 0.3, 12.8 + i * 2, 1.35, k * 1.15, '#0c0d0d', { rot: [k * -0.78, 0, 0] }); } }); s.box(3, 1.2, 1.4, 21.6, -0.2, -2.1, BLACK); s.rod([[22.6, 0.75, BLACK], [24.2, 0.85]], -0.2, -2.3, 8, 0.6); s.tube([[20.2, -0.2, -2.4, 0.18], [16, -0.9, -2, 0.18], [13.4, -1.4, -1.6, 0.18]], 4, RUBBER); // torch and its cable
      s.rod([[24.6, 0.85, STEEL], [27, 0.85], [27.1, 1.15], [28.2, 1.15], [28.3, 0.75, GREY], [31, 0.75], [31.1, 1.2, BLACK], [32, 1.2], [32.1, 0.9], [32.5, 0.9], [32.6, 1.2], [33.4, 1.2], [33.5, 0.9], [33.9, 0.9], [34, 1.2], [35, 1.1]], 0.4, 0, 10, 0.55); s.plate([[27, 1], [27.3, 2.8], [28, 2.8], [28.4, 1]], 0.6, BLACK, { bevel: 0.12 });
      rail(s, -3.4, 24.4, 2.1, 1.7, BLACK);
      s.rod([[-11, 0.95, BLACK], [-4, 0.95]], 0.3, 0, 9); for (let i = 0; i < 4; i++) s.box(0.5, 0.4, 0.5, -5 - i * 0.9, -0.7, 0, GREY); s.box(0.9, 0.6, 3.4, -3.7, 1.7, 0, GREY); // buffer tube, charging handle
      s.plate([[-6.6, 1.6], [-14.6, 1.7], [-15.2, 1.2], [-15, -5.2], [-13.4, -5.4], [-11.6, -2.4], [-7, -1.4]], 2.5, TAN, { bevel: 0.55 }); s.plate([[-14.8, 1.6], [-15.9, 1.4], [-15.8, -5.6], [-14.7, -5.4]], 2.6, RUBBER); both((k) => { s.box(4.6, 0.5, 0.1, -10.6, 0.2, k * 1.27, lit(TAN, 0.55)); s.box(1.5, 1.5, 0.1, -13, -2, k * 1.27, lit(TAN, 0.55)); });
      // holographic sight
      s.plate([[0.8, 2.7], [1.2, 3.7], [7, 3.7], [7.4, 2.7]], 2.8, BLACK, { bevel: 0.2 }); s.box(1.2, 0.9, 0.6, 3, 3.2, -1.6, GREY); both((k) => s.plate([[3, 3.6], [2.6, 6.6], [3.2, 7.3], [6, 7.3], [6.6, 6.8], [6.4, 3.6]], 0.45, BLACK, { z: k * 1.75, bevel: 0.12 })); s.box(3.2, 0.4, 3.7, 4.6, 7.2, 0, BLACK, { top: [0.9, 0.9] }); s.box(3, 0.3, 3.3, 4.8, 3.8, 0, STEEL); s.box(0.05, 0.13, 0.13, 6, 5.4, 0, REDDOT); both((k) => s.box(0.6, 0.6, 0.2, 1.1, 3.2, k * 0.6, GREY));
    }),
    slide: make(11, (s) => { s.rod([[1.8, 0.35, BARE], [2.4, 0.35]], 0.8, 1.6, 6); s.plate([[1.2, 0.3], [1.2, 1.3], [2.8, 1.4], [2.8, 0.2]], 1.2, BARE, { z: 2 }); }),
    mag: make(12, (s) => { s.plate([[5.4, -2.6], [5.7, -6], [6.7, -9.4], [8.1, -12.2], [11.8, -10.8], [10.4, -8.2], [9.5, -5.4], [9.3, -2.6]], 1.9, GREY, { bevel: 0.3 }); both((k) => { for (let i = 0; i < 2; i++) s.tube([[6.7 + i * 1.4, -4.6, k * 0.95, 0.16], [7.4 + i * 1.3, -7.6, k * 0.95, 0.16], [8.8 + i * 1.2, -10.6 + i * 0.3, k * 0.95, 0.16]], 4, STEEL); }); s.plate([[7.6, -11.7], [7.9, -12.9], [12.3, -11.3], [11.9, -10.3]], 2.4, TAN); s.plate([[6.4, -7], [6.8, -8.4], [10.3, -7.3], [9.9, -6.2]], 2.15, OLIVE, { bevel: 0.1 }); round(s, 7.4, -2.4, 0, 3.4, 0.45); }),
    left: [18, -3, 0], hold: [8.5, -11, 0], m: 35, sight: 5.4,
  },
  { // minigun
    body: make(13, (s) => {
      s.rod([[-6.4, 2.2, BLACK], [-5.8, 2.8], [-4.4, 2.8], [-4.3, 3.4, STEEL], [-0.4, 3.4], [-0.3, 3.9, GREY], [0.7, 3.9], [0.8, 3.4, STEEL], [6.6, 3.4], [6.7, 4, GREY], [8, 4], [8.1, 3.5, BLACK], [10.6, 3.5], [10.7, 3.9, STEEL], [12, 3.7]], 0, 0, 14);
      for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; s.box(0.5, 0.7, 0.7, 8.2, Math.cos(a) * 3.6, Math.sin(a) * 3.6, BARE, { rot: [a, 0, 0] }); s.box(2.8, 0.35, 0.5, 2.6, Math.cos(a) * 3.42, Math.sin(a) * 3.42, BLACK, { rot: [a, 0, 0] }); } // bolts, cooling slots
      s.rod([[-5, 1.4, BLACK], [-4.4, 1.7, OLIVE], [3, 1.7], [3.1, 1.9, GREY], [4, 1.9], [4.2, 1.2]], 1.6, 4.2, 10); for (let i = 0; i < 5; i++) s.rod([[-3.6 + i * 1.3, 1.85, lit(OLIVE, 0.7)], [-3.2 + i * 1.3, 1.85]], 1.6, 4.2, 10); // motor
      s.tube([[-5, 1.6, 4, 0.35], [-7.4, 0.4, 3, 0.35], [-6.8, -2.6, 1.6, 0.35], [-4.6, -3.6, 0.6, 0.35]], 5, RED); s.tube([[-5, 2.2, 3.8, 0.3], [-7.8, 2, 1.6, 0.3], [-6.4, 0.8, 0, 0.3]], 5, RUBBER);
      s.plate([[-5.4, -2.6], [-1.6, -2.8], [-2.4, -9], [-6, -8.6]], 2.4, BLACK, { bevel: 0.5 }); both((k) => { for (let i = 0; i < 4; i++) s.box(2.4, 0.3, 0.1, -3.7 - i * 0.1, -4.6 - i, k * 1.22, '#33383b'); }); guard(s, -1.6, 1.8, -3.2, 2.6, BLACK);
      for (const x of [-1.6, 8.4]) { s.plate([[x - 0.8, 3], [x - 0.5, 7.4], [x + 0.5, 7.4], [x + 0.8, 3]], 1.3, STEEL); } s.rod([[-2.4, 0.6, BLACK], [-0.6, 0.6], [-0.5, 0.85, RUBBER], [7.2, 0.85], [7.3, 0.6, BLACK], [9.2, 0.6]], 7.1, 0, 8); // carrying handle
      s.plate([[-0.6, 1.6], [-0.6, -2.6], [5, -2.6], [5, 1.6]], 2.2, GREY, { z: -3.8, bevel: 0.35 }); s.box(3, 1.2, 0.1, 2.2, 0.7, -4.95, '#d8a51f'); for (let i = 0; i < 3; i++) s.box(0.4, 1.2, 0.12, 1.2 + i, 0.7, -4.97, BLACK, { rot: [0, 0, 0.5] }); // feeder with a warning plate
    }),
    spin: make(14, (s) => {
      for (let i = 0; i < 6; i++) { const a = i * 1.0472, y = Math.cos(a) * 2.3, z = Math.sin(a) * 2.3; s.rod([[11.6, 0.85, STEEL], [14, 0.85], [14.1, 0.68, i % 2 ? GREY : BARE], [34.4, 0.66], [34.5, 0.85, BLACK], [36.6, 0.85]], y, z, 7, 0.42); }
      s.rod([[11.6, 0.9, BLACK], [35, 0.9]], 0, 0, 6); for (const [x, r] of [[13, 3.5], [22, 3.35], [32.6, 3.35]]) { s.rod([[x, r - 0.3, STEEL], [x + 0.2, r], [x + 1.1, r], [x + 1.3, r - 0.3]], 0, 0, 14); for (let i = 0; i < 6; i++) { const a = i * 1.0472 + 0.52; s.box(0.7, 0.5, 0.6, x + 0.65, Math.cos(a) * r, Math.sin(a) * r, BARE, { rot: [a, 0, 0] }); } }
    }),
    mag: make(15, (s) => {
      s.plate([[-2.6, -3.2], [-2.6, -10.4], [6.8, -10.4], [6.8, -3.2]], 5.6, OLIVE, { z: -6.2, bevel: 0.35 }); s.box(9.9, 0.9, 6.1, 2.1, -3, -6.2, lit(OLIVE, 0.8)); s.box(0.8, 1.4, 1.6, 7, -3.8, -6.2, BARE); for (const y of [-5.2, -8.6]) s.box(9.6, 0.3, 5.8, 2.1, y, -6.2, lit(OLIVE, 0.75)); s.box(4.6, 1.5, 0.1, 2.1, -6.9, -9.05, '#d8c36a'); s.box(3.6, 0.3, 0.12, 2.1, -6.9, -9.07, BLACK);
      for (let i = 0; i < 8; i++) { const t = i / 7, y = -2.4 + Math.sin(t * 2.6) * 2.4 + t * 0.6, z = -7.4 + t * 2.8; round(s, 2.2, y, z, 4.2, 0.4); s.box(0.7, 0.25, 0.7, 1.4, y + 0.4, z, BLACK); } // belt
    }),
    left: [3.4, 5, 0], slim: 0.42, hold: [2, -10, -6], m: 37, sight: 8,
  },
];
export const gunGeometry = (i) => { const g = GUNS[i]; return model([g.body, g.slide, g.spin, i === 2 ? null : g.mag].filter(Boolean).map((p) => ({ ...p, g: p.g.clone() }))); }; // the whole gun in one piece
// The gun as another player holds it: the grip in the right fist at (12, 23.4, 8.2)
const HELD = [0.72, 0.68, 0.68, 0.68, 0.8];
export const heldGun = (i) => { const k = HELD[i]; return gunGeometry(i).scale(k, k, k).translate(12 + k * 1.5, 23.4 + k * 5.2, 8.2); };

// ---------- your own hands: fingerless gloves ----------
const GLOVE = '#2e2b27', PAD = '#45413a', SKIN = '#c98f66', NAIL = '#e0b594', CLOTH = '#ffffff'; // the cloth gets your own colour in gun.js
const digit = (s, a, b, c, d, r) => { s.tube([[...a, r * 1.1], [...b, r * 1.08]], 6, GLOVE, GLOVE, 'a'); s.tube([[...b, r * 1.18], [b[0] + (c[0] - b[0]) * 0.18, b[1] + (c[1] - b[1]) * 0.18, b[2] + (c[2] - b[2]) * 0.18, r * 1.14]], 6, PAD, PAD, 'ab'); s.tube([[...b, r], [...c, r * 0.95], [...d, r * 0.72]], 6, SKIN, SKIN, 'b'); };
export const rightHand = () => make(20, (s) => {
  s.blob(-1.4, -4.9, 1.9, 2.6, 2.9, 1.2, GLOVE, { rough: 0.04 }); s.blob(-3.5, -4.4, 0.5, 1.5, 2.6, 1.9, GLOVE, { rough: 0.04 }); s.box(2.6, 2.2, 0.4, -1.6, -4.6, 3, PAD, { top: 0.8 });
  for (let i = 0; i < 3; i++) digit(s, [0.2 - i * 0.25, -4.7 - i * 1.4, 2.2], [2.3 - i * 0.3, -4.8 - i * 1.4, 1.5], [2.4 - i * 0.3, -4.9 - i * 1.4, -1.1], [0.3 - i * 0.3, -4.9 - i * 1.4, -1.9], 0.78 - i * 0.05);
  digit(s, [0, -3.1, 2.1], [2.2, -2.9, 2], [3.9, -3.3, 1.2], [4.3, -3.5, -0.2], 0.68); digit(s, [-3.6, -3, 1], [-3.4, -2.2, -1.3], [-1.6, -2.3, -2.1], [0.7, -2.8, -2.1], 0.78); s.box(0.7, 0.1, 0.6, 0.4, -2.2, -2.2, NAIL);
  s.tube([[-3.2, -5, 0.9, 2.1], [-5.4, -5.9, 1.1, 2]], 8, GLOVE); s.tube([[-5, -5.7, 1.1, 2.25], [-6, -6.1, 1.2, 2.25]], 8, PAD, PAD, 'ab');
});
export const leftHand = () => make(21, (s) => { // palm up, under the gun
  s.blob(0, -0.5, 0, 2.6, 1.1, 2.3, GLOVE, { rough: 0.04 }); for (let i = 0; i < 4; i++) digit(s, [1.9 - i * 1.25, -0.4, 1.4], [2 - i * 1.3, 0.5, 2.6], [2 - i * 1.3, 2, 2.7], [1.9 - i * 1.25, 3.1, 1.9], 0.66 - (i === 3 ? 0.08 : 0));
  digit(s, [-1.5, -0.4, -1.6], [-0.9, 0.6, -2.6], [0.4, 1.9, -2.7], [2, 2.8, -2.3], 0.74); s.box(1.8, 0.4, 2.2, 0, -1.6, 0, PAD); s.tube([[-0.6, -0.8, -0.5, 2], [-2, -2.2, -1.8, 1.9]], 8, GLOVE, GLOVE, 'b');
});
export const rightSleeve = () => make(22, (s) => { s.tube([[-5.6, -5.9, 1.2, 2.5], [-6.6, -6.3, 1.3, 2.75], [-6.8, -6.4, 1.3, 2.5], [-9.6, -7.4, 1.6, 3], [-11, -8, 1.7, 2.75], [-15, -9.4, 2, 3.3], [-17, -10.1, 2.1, 3.05], [-28, -14, 3, 4]], 9, CLOTH, lit(CLOTH, 0.8), 'a'); });
export const leftSleeve = () => { // one unit long, hand at x = -0.5: gun.js stretches it from the left hand to the elbow
  const s = new Shape(seeded(23), 0.05), w = lit(CLOTH, 1), r = (x, a, c = w) => ({ x, a, b: a, c });
  s.loft([r(-0.5, 1.8, PAD), r(-0.42, 1.8, PAD), r(-0.36, 1.9, PAD), r(-0.355, 2.15, PAD), r(-0.29, 2.15, lit(w, 0.45)), r(-0.285, 1.9, lit(w, 0.45)), r(-0.22, 1.95, w), r(-0.215, 2.7, w), r(-0.17, 2.75, lit(w, 0.7)), r(-0.165, 2.5), r(-0.02, 2.95, lit(w, 0.8)), r(0, 2.7), r(0.18, 3.1, lit(w, 0.8)), r(0.2, 2.9), r(0.5, 3.6)], 9, { axis: 'x', cap: 'a' });
  return s.part();
};
