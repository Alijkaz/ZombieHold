// Mystery boxes: old crates with light leaking out of them and a pillar of light above. Pay, and guns flicker by over the open lid until one stays.
// All boxes of a level are drawn together (instancing). Box space: front towards +z, 80 x 40 on the map, 24 high.
import * as THREE from '../lib/three.min.js';
import { Shape, seeded, solidMat } from './models.js';
import { GUNS, gunGeometry } from './guns.js';
const { BOX } = window.S, MAX = 8, SPARKS = 90, LIGHT = '#4df2cf', PALE = '#d9fff2', HINGE = [17.6, -18.5], UP = 45; // UP = how high the gun floats
const WOOD = ['#6b5943', '#5e4c38', '#776449', '#544330'], METAL = '#565c5e', EDGE = '#7f8687', DARK = '#2a2119';
const ease = (t, a = 0, b = 1) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

// ---------- the crate ----------
const planks = (s, n, w, h, d, at) => { for (let i = 0; i < n; i++) s.box(w - (i % 2) * 0.8, h, d, ...at(i), WOOD[(i * 3 + n) % 4]); };
function crate() {
  const s = new Shape(seeded(31), 0.07); s.box(74, 11, 34, 0, 6, 0, DARK); // filled up a bit: nothing of the wall behind it shows inside
  for (const k of [-1, 1]) {
    planks(s, 3, 77, 4.9, 2.2, (i) => [0, 3.2 + i * 5.55, k * 17.8]); s.box(76, 16, 0.4, 0, 9, k * 16.5, DARK); for (let i = 0; i < 3; i++) s.box(2.2, 4.9, 34, k * 37.4, 3.2 + i * 5.55, 0, WOOD[i]); s.box(0.4, 16, 33, k * 36.1, 9, 0, DARK);
    for (const x of [-12.5, 12.5]) { s.box(3.6, 16.6, 1, x, 8.6, k * 19.2, WOOD[3]); for (const y of [3.2, 14.3]) s.box(1, 1, 0.5, x, y, k * 19.8, EDGE, { rot: [0, 0, 0.78] }); } // battens, nails
    for (const z of [-1, 1]) { s.box(6, 17, 1, k * 37, 8.6, z * 19.4, METAL); s.box(1, 17, 6, k * 39.4, 8.6, z * 17, METAL); for (const y of [2.8, 8.6, 14.4]) { s.box(1.3, 1.3, 0.5, k * 36.4, y, z * 19.8, EDGE); s.box(0.5, 1.3, 1.3, k * 39.8, y, z * 16.4, EDGE); } } // corners
    s.tube([[k * 38.4, 13, -8, 0.8], [k * 39.2, 9.4, -5.5, 0.8], [k * 39.2, 8.6, 0, 0.8], [k * 39.2, 9.4, 5.5, 0.8], [k * 38.4, 13, 8, 0.8]], 5, '#a08c5f'); // rope handles
  }
  return s.part().g;
}
function lid() { // turns around its back edge at the origin
  const s = new Shape(seeded(32), 0.07), y = 6.4 - 1.6, z = 18.5;
  planks(s, 4, 77, 2.2, 9.1, (i) => [0, y - 0.2, 4.2 + i * 9.55]); s.box(75, 0.4, 36, 0, y - 1.6, z, '#594128');
  for (const k of [-1, 1]) { s.box(77, 4.2, 1.8, 0, 2.3, z + k * 17.9, WOOD[k + 1]); s.box(1.8, 4.2, 35, k * 37.6, 2.3, z, WOOD[1]); s.box(3.6, 0.7, 37.5, k * 24, y + 1.1, z, WOOD[3]);
    for (const e of [-1, 1]) { s.box(9, 0.6, 9, k * 35.4, y + 1.3, z + e * 15.2, METAL); s.box(9, 6, 0.8, k * 35.4, 3.2, z + e * 19.1, METAL); s.box(0.8, 6, 9, k * 39.5, 3.2, z + e * 15.2, METAL); s.box(1.4, 0.4, 1.4, k * 33.4, y + 1.5, z + e * 13.2, EDGE); s.box(1.4, 0.4, 1.4, k * 37.4, y + 1.5, z + e * 17.2, EDGE); } }
  s.box(9, 5, 1, 0, 1.6, z + 19.2, METAL); s.box(3, 2, 0.4, 0, 1.4, z + 19.8, EDGE); return s.part().g; // latch
}

// ---------- the light ----------
// One picture for everything that glows: a question mark on the left, on the right a stripe with a bright core, and above it one that is soft all over
function glowMap() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256);
  const mark = (w, color, blur) => { g.lineWidth = w; g.strokeStyle = g.fillStyle = color; g.shadowColor = LIGHT; g.shadowBlur = blur; g.lineCap = 'butt'; g.beginPath(); g.arc(128, 92, 40, Math.PI * 1.02, Math.PI * 2.28); g.stroke(); g.beginPath(); g.moveTo(153, 129); g.quadraticCurveTo(128, 143, 128, 172); g.stroke(); g.beginPath(); g.moveTo(128, 185 - w * 0.1); g.lineTo(145, 203); g.lineTo(128, 221); g.lineTo(111, 203); g.fill(); };
  mark(26, LIGHT, 34); mark(26, LIGHT, 14); g.shadowBlur = 0; mark(15, PALE, 5); g.shadowBlur = 0;
  for (let x = 256; x < 512; x++) { const u = Math.abs(x - 383.5) / 124, grey = (f, y) => { f = Math.max(0, f - 0.0005) * 255; g.fillStyle = `rgb(${f},${f},${f})`; g.fillRect(x, y, 1, 128); }; grey(0.45 * Math.exp(-u * u * 7) + 0.55 * Math.exp(-u * u * 90), 128); grey(0.8 * Math.exp(-u * u * 7.4) + 0.2 * Math.exp(-u * u * 40), 0); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
class Glow { // four-cornered pieces of light; a, b, c, d = corners, bottom left first, then around; f, e = brightness below and above
  constructor() { this.p = []; this.u = []; this.c = []; this.col = new THREE.Color(LIGHT); }
  quad(q, uv, f = 1, e = f, tint = true) { const { r, g, b } = this.col; for (const i of [0, 1, 2, 0, 2, 3]) { const k = i < 2 ? f : e; this.p.push(...q[i]); this.u.push(...uv[i]); this.c.push(...(tint ? [r * k, g * k, b * k] : [k, k, k])); } }
  mark(a, b, c, d, f) { this.quad([a, b, c, d], [[0, 0], [0.5, 0], [0.5, 1], [0, 1]], f, f, false); }
  stripe(a, b, c, d, f, e, v = 0.25) { this.quad([a, b, c, d], [[0.51, v], [0.99, v], [0.99, v], [0.51, v]], f, e); } // soft at the left and right side
  sheet(a, b, c, d, f, e) { this.quad([a, b, c, d], [[0.75, 0.25], [0.75, 0.25], [0.75, 0.25], [0.75, 0.25]], f, e); }
  get geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; }
}
function crateGlow() { // question marks on the front, light between the boards
  const g = new Glow(), gap = (n) => 0.55 + 0.45 * Math.sin(n * 2.6); for (const [x, r] of [[0, 9.4], [-24.6, 7.4], [24.6, 7.4]]) g.mark([x - r, 8.6 - r, 19.25], [x + r, 8.6 - r, 19.25], [x + r, 8.6 + r, 19.25], [x - r, 8.6 + r, 19.25], 1);
  for (const y of [5.95, 11.5, 17.3]) { const h = y > 17 ? 3.2 : 1.9, f = y > 17 ? 1 : 0.7; for (const k of [-1, 1]) { for (let i = 0; i < 6; i++) { const [u, w] = [-34 + i * 11.34, -34 + (i + 1) * 11.34], [p, q] = [f * gap(i + y), f * gap(i + 1 + y)]; g.stripe([u, y - h, k * 19.05], [u, y + h, k * 19.05], [w, y + h, k * 19.05], [w, y - h, k * 19.05], p, q); } g.stripe([k * 38.7, y - h, -16], [k * 38.7, y + h, -16], [k * 38.7, y + h, 16], [k * 38.7, y - h, 16], f, f * 0.3); } }
  return g.geo;
}
const lidGlow = () => { const g = new Glow(), y = 6.05, r = 17; g.mark([-r, y, 18.5 + r], [r, y, 18.5 + r], [r, y, 18.5 - r], [-r, y, 18.5 - r], 0.9); for (const z of [8.95, 28.05]) for (const k of [-1, 1]) g.stripe([k * 31, y - 0.1, z - 1.6], [k * 31, y - 0.1, z + 1.6], [k * 16, y - 0.1, z + 1.6], [k * 16, y - 0.1, z - 1.6], 0.5); return g.geo; };
function pourGlow() { // what comes out of an open box: a bright floor, and light that widens and fades on the way up
  const g = new Glow(), y = 12, t = 72, b = 52; g.sheet([-35, y, 15.5], [35, y, 15.5], [35, y, -15.5], [-35, y, -15.5], 0.6, 0.4);
  for (const z of [-11, -3, 13]) g.stripe([-44, y, z], [44, y, z], [b * 1.3, t, z * 1.5], [-b * 1.3, t, z * 1.5], z > 0 ? 0.04 : 0.2, 0, 0.75); for (const x of [-22, 0, 22]) g.stripe([x, y, -20], [x, y, 20], [x * 1.4, t, 30], [x * 1.4, t, -30], 0.13, 0, 0.75); // soft sheets, both ways
  for (const [x, w, l, h] of [[-24, 9, -14, 62], [-9, 14, -5, 84], [8, 10, 4, 74], [25, 12, 15, 66]]) g.stripe([x - w, y, -7], [x + w, y, -7], [x + w * 1.5 + l, h, -10], [x - w * 1.5 + l, h, -10], 0.26, 0); // a few stronger beams behind the gun
  return g.geo;
}
function pillarGlow() { const g = new Glow(), f = (t) => (1 - t) ** 1.6, w = 24; for (let i = 0; i < 8; i++) { const a = (i / 8) ** 1.5, b = ((i + 1) / 8) ** 1.5; g.stripe([-w, 22 + a * 780, 0], [w, 22 + a * 780, 0], [w, 22 + b * 780, 0], [-w, 22 + b * 780, 0], f(a), f(b), 0.75); } return g.geo; }
function sparkGlow() { const g = new Glow(), r = 0.5; g.sheet([-r, 0, 0], [0, -r * 2, 0], [r, 0, 0], [0, r * 2, 0], 1); g.sheet([0, 0, -r], [0, -r * 2, 0], [0, 0, r], [0, r * 2, 0], 1); return g.geo; }

// ---------- the guns ----------
const gunMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: '#0e1413', shininess: 20 }); // like the others, but it brings its own light: never quite dark, and not blinding in the beam of a torch
const own = { value: 0 };
gunMat.onBeforeCompile = (s) => { s.uniforms.uOwn = own; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOwn;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n    totalEmissiveRadiance += vColor.rgb * uOwn + vec3(0.006, 0.018, 0.015);'); };
const shapes = []; // per gun: its geometry, centred, and how big to draw it
export function shape(i) {
  if (shapes[i] || !GUNS[i]) return shapes[i]; const geo = gunGeometry(i), size = new THREE.Vector3(), c = new THREE.Vector3(); geo.computeBoundingBox(); geo.boundingBox.getSize(size); geo.boundingBox.getCenter(c); geo.translate(-c.x, -c.y, -c.z);
  return (shapes[i] = { geo, k: Math.min(47 / size.x, 27 / size.y) });
}
function bear() { // out of luck: an old teddy bear, and the box moves on
  if (shapes.bear) return shapes.bear; const s = new Shape(seeded(9), 0.08), fur = '#8a5f3c', pale = '#c79f72';
  s.box(13, 14, 10, 0, 0, 0, fur, { top: 0.8 }); s.box(8, 9, 1, 0, -0.5, 5, pale); s.box(13, 11, 11, 0, 12.5, 0, fur, { top: 0.85 }); s.box(6, 4.5, 3, 0, 10.6, 6, pale); s.box(2.4, 1.6, 1, 0, 12.2, 7.6, '#1c1512');
  for (const k of [-1, 1]) { s.box(5, 5, 3, k * 6, 18.6, 0, fur); s.box(2.8, 2.8, 0.6, k * 6, 18.6, 1.7, pale); s.box(1.8, 1.8, 0.8, k * 3, 14.6, 5.4, k < 0 ? '#1c1512' : '#b3261e'); s.box(4.6, 11, 5, k * 8.6, 1.5, 1, fur, { rot: [0, 0, k * 0.6] }); s.box(5.6, 5.6, 11, k * 4, -7, 5, fur); s.box(4, 4, 0.6, k * 4, -7, 10.7, pale); }
  return (shapes.bear = { geo: s.part().g, k: 1 });
}
const STEPS = 30, flick = (left) => STEPS * (1 - Math.max(0, left / BOX.spin) ** 2.3); // how many guns have gone by: fast at first, then slower and slower

const m = new THREE.Matrix4(), turn = new THREE.Matrix4(), col = new THREE.Color(), size = new THREE.Vector3();
export class Boxes {
  constructor(scene) {
    const light = new THREE.MeshBasicMaterial({ map: glowMap(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false });
    const inst = (geo, mat, n = MAX) => { const o = new THREE.InstancedMesh(geo, mat, n); o.frustumCulled = false; o.count = 0; if (mat === light) { for (let i = 0; i < n; i++) o.setColorAt(i, col.set('#000')); o.renderOrder = 3; } else o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
    this.crate = inst(crate(), solidMat); this.lid = inst(lid(), solidMat); this.front = inst(crateGlow(), light); this.top = inst(lidGlow(), light); this.pour = inst(pourGlow(), light); this.pillar = inst(pillarGlow(), light); this.sparkM = inst(sparkGlow(), light, SPARKS);
    this.lamp = new THREE.PointLight(LIGHT, 0, 260, 1); this.lampOn = -1; scene.add(this.lamp); this.scene = scene; this.list = []; this.next = 0; this.warm = 0;
    this.sparks = Array.from({ length: SPARKS }, () => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, t: 0, life: 1, s: 1 }));
  }
  set(boxes = []) { // a new level
    for (const o of this.list) this.scene.remove(o.gun); this.known = false; this.lampOn = -1; this.lamp.intensity = 0; for (const p of this.sparks) p.t = 0;
    this.list = boxes.slice(0, MAX).map((b, i) => { const gun = new THREE.Mesh(this.crate.geometry, gunMat), o = { x: b.x, y: b.y, turn: Math.PI / 2 - b.face, gun, i, state: 0, left: 0, open: 0, v: 0, wait: 0, glow: 0, here: 1, size: 0, flash: 0, step: -1, mote: 0 }; gun.visible = false; gun.rotation.y = o.turn; this.scene.add(gun); this.crate.setMatrixAt(i, m.makeRotationY(o.turn).setPosition(b.x, 0, b.y)); return o; });
    this.crate.count = this.lid.count = this.front.count = this.top.count = this.pour.count = this.pillar.count = this.list.length; this.crate.instanceMatrix.needsUpdate = true;
    this.front.instanceMatrix.copy(this.crate.instanceMatrix); this.pour.instanceMatrix.copy(this.crate.instanceMatrix); this.front.instanceMatrix.needsUpdate = this.pour.instanceMatrix.needsUpdate = true;
  }
  spark(o, h, speed, s, life) { const p = this.sparks[this.next], a = Math.random() * 6.28, w = Math.random() * 0.8 + 0.2; this.next = (this.next + 1) % SPARKS; p.x = o.x + (Math.random() - 0.5) * 44; p.y = o.y + (Math.random() - 0.5) * 12; p.h = h + (Math.random() - 0.5) * 10; p.vx = Math.cos(a) * speed * w; p.vy = Math.sin(a) * speed * w; p.vh = 14 + Math.random() * speed; p.life = p.t = life * (0.6 + Math.random() * 0.6); p.s = s * (0.6 + Math.random() * 0.8); }
  burst(o, h, n) { for (let i = 0; i < n; i++) this.spark(o, h, 46, 2.2, 0.7); }

  // boxes = [{ state, gun, left }] from the game, or nothing: then all are closed. State 3 is closed too, but without any light
  draw({ boxes, dt, now }, cam, night) {
    if (!this.list.length) return; const snap = !!boxes && !this.known; this.known = !!boxes; const cx = cam.position.x, cz = cam.position.z;
    if (boxes && now > this.warm) { this.warm = now + 250; for (let i = 0; i < GUNS.length; i++) if (!shapes[i]) { shape(i); break; } } // get the guns ready one by one, so opening a box doesn't stutter
    let lamp = -1, best = 1e9; own.value = 1.3 - night * 0.9; gunMat.color.setScalar(1 - night * 0.6);
    for (const o of this.list) {
      const b = boxes && boxes[o.i], here = b && b.state === 3 ? 0 : 1, state = b && here ? b.state : 0; o.here = snap ? here : o.here + (here - o.here) * Math.min(1, dt * 3);
      if (state !== o.state) { // something happened
        if (!snap && o.gun.visible && !state) { this.burst(o, o.gun.position.y, 16); o.wait = 0.22; } if (!snap && (state === 2 || state === 4)) { this.burst(o, UP, 12); o.flash = 1; o.pop = 1; } if (state === 1) o.step = -1; o.state = state; if (b) o.left = b.left;
      }
      if (b) { o.left -= dt; if (Math.abs(o.left - b.left) > 0.3) o.left = b.left; else o.left += (b.left - o.left) * Math.min(1, dt * 6); } // runs smoothly between two messages
      if (snap) { o.open = state === 1 ? ease(BOX.spin - o.left, 0, 0.5) : state ? 1 : 0; o.v = 0; o.glow = o.open; o.wait = o.flash = 0; o.pop = 0; }
      // the lid is pushed up on a spring, and falls shut
      o.wait = Math.max(0, o.wait - dt); for (let t = Math.min(dt, 0.2); t > 0; t -= 0.01) { const d = Math.min(t, 0.01); if (state || o.wait) o.v += ((1 - o.open) * 130 - o.v * 14) * d; else o.v -= 13 * d; o.open += o.v * d; if (o.open < 0) { o.open = 0; o.v = o.v < -0.6 ? -o.v * 0.22 : 0; } }
      o.glow += ((state ? 1 : 0) - o.glow) * Math.min(1, dt * (state ? 7 : 5)); o.flash *= Math.exp(-dt * 4); o.pop = Math.max(0, (o.pop || 0) - dt * 5);
      this.drawGun(o, b, now, dt); if (state && (o.mote += dt * 9) > 1) { o.mote = 0; this.spark(o, 24, 10, 1.1, 1.6); }

      const away = Math.hypot(cx - o.x, cz - o.y), near = (1 - ease(away, 700, 1700)) * o.here, pulse = 0.85 + Math.sin(now / 700 + o.i * 2) * 0.15 + o.glow * 0.4, shut = 1 - Math.min(1, o.open * 2.5);
      turn.makeRotationY(o.turn); m.makeRotationX(-Math.min(1.05, o.open) * 1.28).setPosition(0, HINGE[0], HINGE[1] + Math.min(1, o.open) * 6.4).premultiply(turn); m.elements[12] += o.x; m.elements[14] += o.y; this.lid.setMatrixAt(o.i, m); this.top.setMatrixAt(o.i, m);
      m.makeRotationY(Math.atan2(cx - o.x, cz - o.y)).setPosition(o.x, 0, o.y); this.pillar.setMatrixAt(o.i, m);
      const say = (mesh, k) => mesh.setColorAt(o.i, col.setRGB(k, k, k)); say(this.front, near * pulse); say(this.top, near * pulse * (0.35 + shut * 0.65)); say(this.pour, Math.min(1, o.open) * near * (o.glow * (0.85 + Math.sin(now / 90 + o.i) * 0.04) + o.flash * 0.6)); say(this.pillar, o.here * (0.25 - night * 0.09 + o.glow * 0.1) * (0.25 + 0.75 * ease(away, 90, 420)));
      const rank = away - (state || o.glow > 0.05 ? 1e5 : 0) + (here ? 0 : 1e6); if (rank < best) { best = rank; lamp = o.i; }
    }
    // one real light for the box that matters most: an open one before a closed one
    const L = this.lamp; if (lamp !== this.lampOn) { L.intensity *= Math.exp(-dt * 14); if (L.intensity < 0.3) { this.lampOn = lamp; const o = this.list[lamp]; L.position.set(o.x + Math.sin(o.turn) * 24, 30, o.y + Math.cos(o.turn) * 24); } }
    else { const o = this.list[lamp]; L.intensity = (4 + o.glow * (9 + Math.sin(now / 60)) + o.flash * 14) * (0.6 + Math.max(night, o.glow) * 0.4) * o.here; L.position.y = 24 + o.glow * 22; }
    this.drawSparks(dt); for (const q of [this.lid, this.top, this.pillar]) q.instanceMatrix.needsUpdate = true; for (const q of [this.front, this.top, this.pour, this.pillar]) q.instanceColor.needsUpdate = true;
  }
  drawGun(o, b, now, dt) { // which gun, how high: all from the time left, so everybody sees the same
    const g = o.gun; let h, pop = o.pop;
    if (o.state === 1) {
      const n = flick(o.left), step = Math.floor(n); if (step !== o.step) { o.step = step; const c = GUNS.length, i = (o.i * 4 + step * (c % 7 ? 7 : 5)) % c; o.shape = shape(i) || o.shape; }
      h = 14 + (UP - 14) * ease(BOX.spin - o.left, 0.1, 1.5); pop = Math.max(0, 1 - (n - step) * 3) * 0.7;
    } else if (o.state === 2) { o.shape = shape(b.gun); h = UP - (UP - 15) * ease(1 - o.left / BOX.hold, 0.15, 1) + Math.sin(now / 420) * 1.3; }
    else if (o.state === 4) { o.shape = bear(); h = UP + 170 * ease(BOX.away - o.left, 1.2, BOX.away); } // hangs there for a moment, then flies off
    o.size = o.state ? 1 : Math.max(0, o.size - dt * 7); g.visible = o.size > 0 && !!o.shape; if (!g.visible) return; // gone: it shrinks away in the sparks
    if (h !== undefined) g.position.set(o.x + Math.sin(o.turn) * 3, h, o.y + Math.cos(o.turn) * 3); g.geometry = o.shape.geo; g.scale.setScalar(o.shape.k * o.size * (1 + pop * 0.09)); g.rotation.y = o.turn + Math.sin(now / 800) * 0.14;
  }
  drawSparks(dt) {
    let n = 0; for (const p of this.sparks) { if (p.t <= 0) continue; p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; p.vh -= 12 * dt; const s = p.s * Math.min(1, p.t * 4, (p.life - p.t) * 12 + 0.2); if (s <= 0) continue; m.makeRotationY(p.t * 5).scale(size.setScalar(s)).setPosition(p.x, p.h, p.y); this.sparkM.setMatrixAt(n, m); this.sparkM.setColorAt(n++, col.setRGB(1.3, 1.3, 1.3)); }
    this.sparkM.count = n; if (n) this.sparkM.instanceMatrix.needsUpdate = this.sparkM.instanceColor.needsUpdate = true;
  }
}
