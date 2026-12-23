// The 3D scene, seen through the player's eyes. Purely visual: the game itself is 2D and lives on the server.
// Map (x, y) in px becomes world (x, height, z = y). Everything is built from boxes and cylinders, merged into
// one vertex-coloured mesh per model and drawn with instancing, so hundreds of zombies stay cheap.
import * as THREE from '../lib/three.min.js';
import { GunView } from './gun.js';
import { box, cyl, ball, model, solidMat } from './models.js';
const S = window.S, { T, W, H, CORE, PLAYER, BUILDS, ZOMBIES } = S;
const COLORS = ['#4fc3ff', '#ffb52e', '#ff7ac8', '#9dff6a', '#c69bff', '#ff8552', '#5affd6', '#fff27a'];
const MAX_Z = 260, CX = (W * T) / 2, CY = (H * T) / 2;

// ---------- models ----------
// all models face +x and stand on y = 0
function gunModel(i) {
  const k = '#1b1e20', L = [12, 16, 24, 28, 28][i];
  const p = [box(L, 4, 3, 10 + L / 2, 26, 8, k), box(4, 7, 3, 12, 22, 8, '#3a3330')];
  if (i === 1) p.push(box(3, 9, 3, 19, 21, 8, k));
  if (i === 2) p.push(box(9, 3, 4, 26, 24, 8, '#7a4b2a'));
  if (i === 3) p.push(box(4, 9, 3, 21, 21, 8, k), box(8, 3, 2, 18, 30, 8, k));
  if (i === 4) p.push(box(16, 9, 9, 16, 24, 8, '#4a5258'), cyl(4, 4, 24, 34, 25, 8, k, 6, Math.PI / 2));
  return model(p);
}
const playerModel = (c) => model([
  box(10, 18, 16, 0, 25, 0, c), box(5, 14, 13, -7, 26, 0, '#3b3f35'), box(12, 3, 17, 0, 17, 0, '#2a2420'),
  ball(7, 0, 41, 0, '#e7b48c'), cyl(7.5, 8, 6, -0.5, 45, 0, c), box(6, 2, 11, 8, 43, 0, c),
  box(15, 5, 5, 8, 28, 9, c), box(16, 5, 5, 8, 27, -6, c, -0.6), box(4, 5, 5, 16, 27, 8, '#e7b48c'),
]);
const playerLeg = model([box(7, 13, 6, 0, -7, 0, '#39404d'), box(10, 4, 7, 1.5, -14.5, 0, '#191714')]);
const ZSKIN = ['#8aa85c', '#c0a548', '#7d93a6'], ZCLOTH = ['#4a5b6b', '#7a3f33', '#40354a'], ZPANTS = ['#3a352e', '#2c3440', '#241f2a'];
const zBody = (t) => model([
  box(9, 18, 16, 1, 25, 0, ZCLOTH[t], 0, -0.15), box(9.5, 5, 7, 2, 21, 4, '#5a1712', 0, -0.15), box(6, 4, 6, 3.5, 34.5, 0, '#5a0f0b'),
]);
const zHead = (t) => model([ // turns around the neck at (3, 35)
  box(11, 11, 11, 2, 5, 0, ZSKIN[t], 0, -0.1),
  box(1, 2.5, 2.5, 8, 6, -3, '#ff2a1a'), box(1, 2.5, 2.5, 8, 6, 3, '#ff2a1a'), box(1, 2, 6, 7.6, 1.5, 0, '#2a0d0b'),
]);
const zArm = (t) => model([box(18, 4.5, 4.5, 9, 0, 0, ZSKIN[t]), box(7, 5.5, 5.5, 3, 0, 0, ZCLOTH[t])]);
const zLeg = (t) => model([box(6, 16, 6, 0, -8, 0, ZPANTS[t]), box(9, 3, 6.5, 1.5, -15, 0, '#1d1a17')]);
const wallModel = () => { // sandbags with spikes: low enough to vault
  const p = []; for (let i = 0; i < 3; i++) p.push(box(12, 9, 34 - (i % 2) * 3, -12 + i * 12, 5, 0, i % 2 ? '#a08a5e' : '#8f7a50'));
  p.push(box(12, 8, 30, -6, 13, 0, '#ab9566'), box(12, 8, 30, 6, 13, 0, '#99855a'));
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) p.push(box(3, 20, 3, s * 17, 10, i * 12, '#5b3b20', 0, -s * 0.5), box(20, 3, 3, i * 12, 10, s * 17, '#5b3b20', 0, 0.35));
  return model(p);
};
const baseModel = () => model([box(38, 6, 38, 0, 3, 0, '#3a4045'), box(28, 12, 28, 0, 11, 0, '#565f66'), cyl(9, 11, 8, 0, 20, 0, '#2b3034')]);
const gunHead = () => model([box(22, 14, 20, -1, 31, 0, '#7f98a6'), box(8, 10, 24, -8, 30, 0, '#4f6470'), box(22, 4, 4, 20, 32, -5, '#15181a'), box(22, 4, 4, 20, 32, 5, '#15181a'), box(4, 3, 8, 7, 39, 0, '#ff5a3a')]);
const cannonHead = () => model([box(24, 17, 24, -3, 32, 0, '#b5703a'), box(8, 12, 28, -8, 31, 0, '#7d4a25'), cyl(6, 7, 30, 21, 34, 0, '#1b1e20', 10, Math.PI / 2), cyl(8, 8, 6, 36, 34, 0, '#1b1e20', 10, Math.PI / 2)]);

// the shop, front towards +z
const stallModel = () => {
  const p = [box(76, 22, 12, 0, 11, 12, '#6b4526'), box(80, 3, 16, 0, 23.5, 12, '#96683c'), box(76, 56, 3, 0, 28, -18, '#5a3b22'), box(70, 2, 7, 0, 22, -13, '#96683c')];
  for (const x of [-37, 37]) for (const z of [-17, 17]) p.push(box(3, 74, 3, x, 37, z, '#4a3320'));
  for (let i = 0; i < 8; i++) { const c = i % 2 ? '#efe6d2' : '#c23b2a', x = -36.75 + i * 10.5; p.push(box(10.5, 3, 46, x, 75, 1, c), box(10.5, 8, 1.5, x, 70, 24, c)); }
  p.push(box(12, 8, 9, -29, 29, 12, '#4d5d33'), box(10, 6, 8, -29, 36, 12, '#5d6d3f'), box(9, 6, 8, 29, 28, 12, '#8f7a50'), box(12, 9, 6, 28, 27.5, -13, '#4d5d33'), box(10, 7, 6, -28, 26.5, -13, '#7d98a6'));
  return model(p);
};
const keeperModel = () => model([
  box(11, 19, 17, 0, 25, 0, '#3f5a6b'), box(1.5, 20, 13, 6, 22, 0, '#d8c9a0'), box(9, 17, 12, 0, 8, 0, '#2f2a26'), ball(7, 0, 41, 0, '#d9a47c'), box(4, 4, 9, 6, 37.5, 0, '#8d8a84'),
  cyl(11, 11, 1.5, 0, 45, 0, '#4a3320', 14), cyl(6, 7, 7, 0, 49, 0, '#5a3f28', 12), box(12, 5, 5, 6, 27, 10, '#3f5a6b', 0, -0.25), box(12, 5, 5, 6, 27, -10, '#3f5a6b', 0, -0.25), box(4, 5, 5, 13, 25, 10, '#d9a47c'), box(4, 5, 5, 13, 25, -10, '#d9a47c'),
]);

// flat ground detail, painted once
function groundTexture() {
  const c = document.createElement('canvas'); c.width = W * T; c.height = H * T; const g = c.getContext('2d');
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#56693f'; g.fillRect(0, 0, W * T, H * T);
  for (let i = 0; i < 6000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(25,38,18,.13)' : 'rgba(170,180,105,.1)'; const r = 3 + rnd() * 14; g.fillRect(rnd() * W * T, rnd() * H * T, r, r); }
  g.fillStyle = '#625e57'; g.fillRect(28 * T, 0, 4 * T, H * T); g.fillRect(0, 18 * T, W * T, 4 * T); g.fillRect(23 * T, 16 * T, 14 * T, 8 * T);
  g.fillStyle = 'rgba(235,220,165,.45)'; for (let y = 10; y < H * T; y += 70) g.fillRect(30 * T - 3, y, 6, 34); for (let x = 10; x < W * T; x += 70) g.fillRect(x, 20 * T - 3, 34, 6);
  g.fillStyle = '#7a756a'; g.fillRect(27 * T, 17 * T, 6 * T, 6 * T); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; for (let i = 0; i <= 6; i++) { g.strokeRect(27 * T, 17 * T, i * T, 6 * T); g.strokeRect(27 * T, 17 * T, 6 * T, i * T); }
  for (let i = 0; i < 1200; i++) { g.fillStyle = 'rgba(0,0,0,.06)'; const r = 4 + rnd() * 18; g.fillRect(28 * T + rnd() * 4 * T - r / 2, rnd() * H * T, r, r); g.fillRect(rnd() * W * T, 18 * T + rnd() * 4 * T - r / 2, r, r); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function grit() { // fine grain so the ground isn't a blur up close
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.55 ? `rgba(0,0,0,${Math.random() * 0.3})` : `rgba(255,255,235,${Math.random() * 0.16})`; const r = 1 + Math.random() * 3; g.fillRect(Math.random() * 256, Math.random() * 256, r, r); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set((W * T) / 110, (H * T) / 110); t.anisotropy = 16; return t;
}

const mat = new THREE.Matrix4(), rootM = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(), col = new THREE.Color();
const s_now = () => performance.now() / 1000;
const nadeModel = model([ball(3.4, 0, 0, 0, '#4d5d33'), cyl(1.3, 1.5, 2, 0, 3.6, 0, '#8a9296', 8), box(1.2, 4.5, 1.4, 1.9, 2.2, 0, '#8a9296', 0, 0.35), box(7.2, 0.7, 7.2, 0, 0, 0, '#3c4928')]);
const XAXIS = new THREE.Vector3(1, 0, 0);
const compose = (x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(v.set(x, y, z), q.setFromEuler(eu.set(rx, ry, rz)), sc.set(sx, sy, sz));

// position, speed, stiffness, damping of the parts of a zombie that swing when it's shot
const SPRINGS = [['lx', 'vx', 150, 13], ['ly', 'vy', 150, 13], ['tw', 'vt', 120, 11], ['nod', 'vn', 210, 13], ['roll', 'vr', 210, 13]];
const blocked = (x, y, a) => [22, 46].some((d) => S.mapSolid(Math.floor((x + Math.cos(a) * d) / T), Math.floor((y + Math.sin(a) * d) / T))); // is there a wall within a body's length?
const axis = new THREE.Vector3(), tiltQ = new THREE.Quaternion();
const tilt = (x, y) => { const d = Math.hypot(x, y); return d < 1e-4 ? tiltQ.identity() : tiltQ.setFromAxisAngle(axis.set(y / d, 0, -x / d), d); }; // lean over towards map direction (x, y), by its length in radians

export class View {
  static color(id) { return COLORS[id % COLORS.length]; }

  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.ratio = Math.min(1.5, devicePixelRatio || 1); this.slow = 0; this.baseFov = this.fov = 62; this.shake = 0; this.night = 0;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#1a2226'); this.scene.fog = new THREE.Fog('#1a2226', 1100, 2300);
    this.cam = new THREE.PerspectiveCamera(62, 1, 2, 4200); this.cam.rotation.order = 'YXZ';
    this.sky = new THREE.HemisphereLight('#c4d8e6', '#4a4a35', 1.6); this.sun = new THREE.DirectionalLight('#ffe2b0', 2.6);
    const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -720; sh.camera.right = sh.camera.top = 720; sh.camera.near = 100; sh.camera.far = 2600; sh.bias = -0.0006; sh.normalBias = 1.5; this.sun.castShadow = true;
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.flash = new THREE.PointLight('#ffc861', 0, 260, 1); this.blast = new THREE.PointLight('#ff8a35', 0, 420, 1); this.glow = new THREE.PointLight('#4fc3ff', 1, 340, 1); this.glow.position.set(CORE.x, 70, CORE.y);
    this.scene.add(this.flash, this.blast, this.glow);
    this.torch = new THREE.SpotLight('#fff1d0', 0, 900, 0.5, 0.7, 0.8); this.scene.add(this.torch, this.torch.target);
    const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(90, 3), new THREE.MeshBasicMaterial({ color: '#f2efdc', fog: false })); this.moon = moon; this.scene.add(moon);
    this.buildMap(); this.buildDynamic(); r.autoClear = false; r.info.autoReset = false; this.gun = new GunView(r); this.clear();
  }
  add(geo, material = solidMat, cast = true) { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; this.scene.add(m); return m; }
  inst(geo, n, material = solidMat, cast = true, tint = false) {
    const m = new THREE.InstancedMesh(geo, material, n); m.castShadow = cast; m.receiveShadow = cast; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (tint) for (let i = 0; i < n; i++) m.setColorAt(i, col.setRGB(1, 1, 1));
    this.scene.add(m); return m;
  }

  buildMap() {
    const outside = this.add(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#3c4a2f' }), false); outside.position.set(CX, -1.5, CY);
    const ground = this.add(new THREE.PlaneGeometry(W * T, H * T).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: groundTexture() }), false); ground.position.set(CX, 0, CY);
    const fine = this.add(new THREE.PlaneGeometry(W * T, H * T).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: grit(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), false); fine.position.set(CX, 0, CY); fine.renderOrder = -1;
    const parts = []; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (S.map[y * W + x] !== 1) continue; const X = (x + 0.5) * T, Y = (y + 0.5) * T;
      parts.push(box(T, 88 + rnd() * 3, T, X, 44, Y, rnd() < 0.5 ? '#7d868b' : '#747d82'), box(T, 6, T, X, 92, Y, '#929ba0'), box(T + 1, 10, T + 1, X, 5, Y, '#596166'));
    }
    for (const [x, y, w, h] of S.HOUSES) {
      const X = (x + w / 2) * T, Y = (y + h / 2) * T, L = w * T, D = h * T, half = D / 2 + 8, a = Math.atan2(50, half), len = Math.hypot(50, half);
      parts.push(box(L, 110, D, X, 55, Y, '#a08e78'), box(L + 3, 8, D + 3, X, 4, Y, '#5a5148'));
      for (let i = 0; i < w - 1; i += 2) for (const e of [-1, 1]) parts.push(box(22, 20, 2, X - L / 2 + 40 + i * T, 32, Y + (e * D) / 2, i === 2 && e > 0 ? '#4b3324' : '#20282e'), box(26, 3, 4, X - L / 2 + 40 + i * T, 21, Y + (e * D) / 2, '#d5cbb8'));
      for (const e of [-1, 1]) { const g = new THREE.BoxGeometry(L + 16, 5, len + 2).rotateX(e * a); parts.push({ g, x: X, y: 110 + 25, z: Y + (e * half) / 2, color: e > 0 ? '#7a4538' : '#6b3b30', ry: 0, rz: 0 }); }
      const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 42)]), { depth: L - 2, bevelEnabled: false }).translate(0, 0, 1 - L / 2).rotateY(Math.PI / 2); // triangle walls under the roof
      parts.push({ g: gable, x: X, y: 110, z: Y, color: '#8d7c68', ry: 0, rz: 0 }, box(18, 60, 18, X + L / 4, 155, Y - D / 5, '#5d4a42'));
    }
    const tree = (X, Y, k) => parts.push(cyl(4 * k, 6 * k, 34 * k, X, 17 * k, Y, '#5a4028', 6), { g: new THREE.ConeGeometry(25 * k, 40 * k, 7), x: X, y: 44 * k, z: Y, color: '#33552c', ry: rnd() * 3, rz: 0 }, { g: new THREE.ConeGeometry(18 * k, 34 * k, 7), x: X, y: 66 * k, z: Y, color: '#406a36', ry: rnd() * 3, rz: 0 });
    for (const [x, y] of S.TREES) { tree((x + 0.5) * T, (y + 0.5) * T, 1.9); parts.push(ball(20, (x + 0.5) * T, 6, (y + 0.5) * T, '#3a5a30')); }
    for (let i = 0; i < 260; i++) { // forest outside the walls, clear of the roads
      const X = -700 + rnd() * (W * T + 1400), Y = -700 + rnd() * (H * T + 1400);
      if ((X > -50 && X < W * T + 50 && Y > -50 && Y < H * T + 50) || Math.abs(X - CX) < 130 || Math.abs(Y - CY) < 130) continue; tree(X, Y, 2 + rnd() * 1.6);
    }
    for (const [w, h, x, y] of [[160, 700, CX, -350], [160, 700, CX, H * T + 350], [700, 160, -350, CY], [700, 160, W * T + 350, CY]]) parts.push(box(w, 1, h, x, -0.9, y, '#625e57')); // roads carry on outside
    this.add(model(parts));
    // generator
    this.add(model([box(84, 10, 84, CORE.x, 5, CORE.y, '#30373c'), box(66, 26, 66, CORE.x, 23, CORE.y, '#d0932b'), box(68, 5, 68, CORE.x, 24, CORE.y, '#23292d'), cyl(24, 28, 8, CORE.x, 40, CORE.y, '#30373c', 16), cyl(20, 20, 5, CORE.x, 82, CORE.y, '#30373c', 16),
      ...[-1, 1].flatMap((a) => [-1, 1].map((b) => box(5, 44, 5, CORE.x + a * 15, 60, CORE.y + b * 15, '#4a5359')))]));
    this.coil = this.add(new THREE.CylinderGeometry(12, 12, 38, 12), new THREE.MeshBasicMaterial({ color: '#7fd6ff' }), false); this.coil.position.set(CORE.x, 62, CORE.y);
    this.ring = this.add(new THREE.TorusGeometry(24, 2.5, 6, 20).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c8efff' }), false);
  }

  buildDynamic() {
    this.zm = [0, 1, 2].map((t) => ({ body: this.inst(zBody(t), MAX_Z, solidMat, true, true), head: this.inst(zHead(t), MAX_Z, solidMat, true, true), arm: this.inst(zArm(t), MAX_Z * 2, solidMat, true, true), leg: this.inst(zLeg(t), MAX_Z * 2) }));
    this.bm = { wall: this.inst(wallModel(), 1500), base: this.inst(baseModel(), 600), gun: this.inst(gunHead(), 600), cannon: this.inst(cannonHead(), 600) };
    const bar = new THREE.PlaneGeometry(1, 1); // hp bars, drawn over everything
    const barMat = () => new THREE.MeshBasicMaterial({ depthWrite: false, transparent: true, fog: false });
    this.barBg = this.inst(bar, 1200, barMat(), false); this.barBg.material.color.set('#0b0d0c'); this.barBg.material.opacity = 0.7; this.barBg.renderOrder = 10;
    this.barFg = this.inst(bar, 1200, barMat(), false, true); this.barFg.renderOrder = 11; this.barFg.material.polygonOffset = true; this.barFg.material.polygonOffsetFactor = -1; this.barFg.material.polygonOffsetUnits = -4;
    const glowMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
    this.tracerM = this.inst(new THREE.BoxGeometry(1, 1, 1), 300, glowMat('#ffe28a', 0.9), false);
    this.boomM = this.inst(new THREE.IcosahedronGeometry(1, 2), 40, glowMat('#ff8a35', 0.7), false);
    this.gibM = this.inst(new THREE.BoxGeometry(1, 1, 1), 400, new THREE.MeshLambertMaterial(), false, true);
    this.bloodM = this.inst(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), 240, new THREE.MeshLambertMaterial({ color: '#5a1410', transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false); this.bloodM.receiveShadow = true;
    this.woundM = this.inst(new THREE.BoxGeometry(1, 1, 1), 1600, new THREE.MeshLambertMaterial({ color: '#6b0d08' }), false);
    // build preview
    const line = (o) => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: o, depthWrite: false });
    this.range = this.add(new THREE.RingGeometry(0.985, 1, 64).rotateX(-Math.PI / 2), line(0.6), false);
    this.pad = this.add(new THREE.BoxGeometry(T, 2, T), line(0.55), false);
    const gm = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.6 });
    this.ghosts = { wall: [this.add(this.bm.wall.geometry, gm, false)], gun: [this.add(this.bm.base.geometry, gm, false), this.add(this.bm.gun.geometry, gm, false)], cannon: [this.add(this.bm.base.geometry, gm, false), this.add(this.bm.cannon.geometry, gm, false)] };
    this.nadeM = this.inst(nadeModel, 60); this.blinkM = this.inst(new THREE.IcosahedronGeometry(1, 1), 60, glowMat('#ff3b28', 0.9), false);
    this.guns = S.GUNS.map((_, i) => gunModel(i)); this.players = new Map(); this.zs = new Map();
    this.shop = new THREE.Group(); this.shop.visible = false; this.shopUp = 0; this.scene.add(this.shop);
    const part = (geo) => { const m = new THREE.Mesh(geo, solidMat); m.castShadow = m.receiveShadow = true; this.shop.add(m); return m; };
    part(stallModel()); this.keeper = part(keeperModel()); this.keeper.position.z = -4; part(this.guns[3]).position.set(-24, 17, -23); part(this.guns[2]).position.set(-22, 28, -23);
    this.staff = 0; const sc = document.createElement('canvas'); sc.width = 384; sc.height = 144; const g = sc.getContext('2d'); g.fillStyle = '#8f1d14'; g.fillRect(0, 0, 384, 144); g.strokeStyle = '#f3ead6'; g.lineWidth = 8; g.strokeRect(12, 12, 360, 120); g.fillStyle = '#f3ead6'; g.font = '900 78px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CLOSED', 192, 76, 330);
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8; const face = new THREE.MeshLambertMaterial({ map: st, emissive: '#ffffff', emissiveMap: st, emissiveIntensity: 0.35 }), edge = new THREE.MeshLambertMaterial({ color: '#5a130d' }); // glows a little: waves are dark
    this.closed = new THREE.Group(); this.closed.position.set(0, 48, 21); this.closed.rotation.z = -0.05; const board = new THREE.Mesh(new THREE.BoxGeometry(48, 18, 1.5), [edge, edge, edge, edge, face, face]); board.castShadow = true; this.closed.add(board, new THREE.Mesh(model([box(0.8, 17, 0.8, -20, 17, 0, '#cbb98f'), box(0.8, 17, 0.8, 20, 17, 0, '#cbb98f')]), solidMat)); this.shop.add(this.closed);
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d'); x.font = '900 72px system-ui'; x.textAlign = 'center'; x.lineWidth = 14; x.lineJoin = 'round'; x.strokeStyle = '#1b1204'; x.fillStyle = '#ffb52e'; x.strokeText('SHOP', 128, 72); x.fillText('SHOP', 128, 72);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; this.shopTag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false })); this.shopTag.renderOrder = 12; this.scene.add(this.shopTag);
  }
  drawShop({ shop, open, x, y, now, dt }) { // the stall moves after each wave. Open: the shopkeeper looks at you. Closed: nobody there, and a sign
    if (this.shopUp === 0) this.shopAt = shop; const at = this.shopAt, here = !!shop && shop === at; this.shopUp = Math.max(0, Math.min(1, this.shopUp + (here ? dt : -dt) * 2.5)); const up = this.shopUp; this.shop.visible = up > 0; this.shopTag.visible = up > 0 && open; if (!up) return;
    this.staff = Math.max(0, Math.min(1, this.staff + (open ? dt : -dt) * 2.5)); this.keeper.visible = this.staff > 0; this.closed.visible = !open;
    this.shop.position.set(at.x, 0, at.y); this.shop.rotation.y = Math.PI / 2 - at.face; this.shop.scale.setScalar(Math.max(0.01, 1 - (1 - up) ** 3));
    const turn = Math.atan2(y - at.y, x - at.x) - at.face, side = Math.atan2(Math.sin(turn), Math.cos(turn)); this.keeper.rotation.y = -Math.PI / 2 - Math.max(-0.9, Math.min(0.9, side)); this.keeper.position.y = Math.sin(now / 600) * 0.6 - 52 * (1 - this.staff) ** 2; // ducks behind the counter
    const away = Math.hypot(x - at.x, y - at.y), k = Math.max(0.45, Math.min(2.5, away / 330)) * up; this.shopTag.material.opacity = Math.max(0, Math.min(1, (away - 170) / 80)); // no need for the sign when you stand in front of it
    this.shopTag.scale.set(80 * k, 30 * k, 1); this.shopTag.position.set(at.x, 84 + 14 * k, at.y);
  }

  clear() { // new connection: forget everything that belonged to the old game
    for (const p of this.players.values()) this.dropPlayer(p); this.players.clear(); this.zs.clear();
    this.aim = new Map(); this.corpses = []; this.tracers = []; this.booms = []; this.gibs = []; this.blood = []; this.bloodAt = 0;
  }
  dropPlayer(p) { this.scene.remove(p.g); p.label.material.map.dispose(); p.label.material.dispose(); p.body.geometry.dispose(); }

  // ---------- events ----------
  shot(src, x, y, x2, y2, h2, own) {
    const id = +src.slice(1), turret = src[0] === 'b', a = Math.atan2(y2 - y, x2 - x), p = this.players.get(id), c = Math.cos(a), n = Math.sin(a);
    let A; // where the tracer starts: my gun's muzzle, a turret barrel, or a teammate's gun
    if (own) { A = this.cam.localToWorld(this.gun.muzzle()); }
    else if (turret) { this.aim.set(id, { a, kick: 1 }); A = new THREE.Vector3(x + c * 28, 32, y + n * 28); }
    else { if (p) p.kick = 1; A = new THREE.Vector3(x + c * 26 - n * 8, 26 + (p ? p.hop : 0), y + n * 26 + c * 8); }
    const B = new THREE.Vector3(x2, h2, y2); if (A.distanceTo(B) > 20) this.tracers.push({ A, B, life: 0.06 }); if (this.tracers.length > 300) this.tracers.shift();
    if (!own) { this.flash.position.set(A.x, A.y + 8, A.z); this.flash.intensity = 60; }
  }
  help(id) { const p = this.players.get(id); if (p) p.help = 3; }
  // A bullet hits a body: it jerks away from the shot, the head snaps, blood leaves on the far side and a wound stays.
  hurt(id, x, y, h, a, head, push) {
    this.jet(x, y, h, a, 2 + Math.round(push * 3), 130 + push * 60); if (head) this.jet(x, y, h, a, 5, 200);
    if (Math.random() < 0.3 + push * 0.2) { const d = 14 + Math.random() * 34; this.splat(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 + Math.random() * 5 * push, a); }
    const st = this.zs.get(id); if (!st) return; const z = ZOMBIES[st.type], k = z.r / 14, rel = a - st.a, soft = 1 / k ** 2; st.hit = 1; // big ones hardly move
    st.vx = Math.max(-9, Math.min(9, st.vx + Math.cos(a) * push * 3.2 * soft)); st.vy = Math.max(-9, Math.min(9, st.vy + Math.sin(a) * push * 3.2 * soft)); st.vt += (Math.random() - 0.5) * push * 7 * soft;
    const snap = push * (head ? 15 : 4) * soft; st.vn = Math.max(-22, Math.min(22, st.vn - Math.cos(rel) * snap)); st.vr = Math.max(-22, Math.min(22, st.vr + Math.sin(rel) * snap));
    const c = -Math.cos(rel), n = -Math.sin(rel), side = (Math.random() - 0.5) * 7; // the side of the body facing the shooter
    st.wounds.push(head ? [2 + c * 5.6 - n * side * 0.6, Math.max(1, Math.min(9, (h * 46) / z.h - 35)), n * 5.6 + c * side * 0.6, 1.6 + Math.random(), 1] : [1 + c * 4.6 - n * side * 0.5, Math.max(18, Math.min(32, (h * 46) / z.h)), n * 8 + c * side, 1.8 + Math.random() * 1.4, 0]); if (st.wounds.length > 9) st.wounds.shift();
  }
  jet(x, y, h, a, n, speed) { // drops thrown along the direction of the shot, a few straight back
    for (let i = 0; i < n; i++) { const b = a + (Math.random() - 0.5) * 0.9 + (Math.random() < 0.2 ? Math.PI : 0), s = speed * (0.35 + Math.random() * 0.8); this.gibs.push({ x, y, h, vx: Math.cos(b) * s, vy: Math.sin(b) * s, vh: 20 + Math.random() * 110, s: 0.9 + Math.random() * 2, c: Math.random() < 0.5 ? '#8a1610' : '#5f0d09', life: 0.5 + Math.random() * 0.4 }); }
    if (this.gibs.length > 400) this.gibs.splice(0, this.gibs.length - 400);
  }
  splat(x, y, r, a) { this.blood[this.bloodAt] = compose(x, 0.6, y, 0, -a, 0, r * (1.2 + Math.random()), 1, r); this.bloodAt = (this.bloodAt + 1) % 240; this.bloodDirty = true; }

  fire(gun) { this.gun.fire(gun); this.flash.position.copy(this.cam.localToWorld(v.set(6, -4, -40))); this.flash.intensity = 60; }
  quake(x, y, s) { this.shake = s; this.shakeAt = { x, y }; }
  boom(x, y, r) {
    if (r > 100) { this.quake(x, y, 0.4); this.spray(x, y, 26, '#4a4238', 330); this.blood[this.bloodAt] = compose(x, 0.5, y, 0, 0, 0, 34, 1, 34); this.bloodAt = (this.bloodAt + 1) % 240; this.bloodDirty = true; } this.booms.push({ x, y, r, life: 0.35 }); this.blast.position.set(x, 50, y); this.blast.intensity = 160; this.spray(x, y, 10, '#5a5046', 220); }
  die(x, y, type, id, a = 0, push = 1, head = 0) { // the body goes down the way the shot pushed it; explosions throw it
    const st = this.zs.get(id) || this.fresh(type, a + Math.PI), soft = 14 / ZOMBIES[type].r, blast = push >= 2, fa = blocked(x, y, a) ? a + Math.PI : a; // no room to fall that way: drop towards the shooter
    this.corpses.push({ id, type, st, x, y, a, fa, h: 0, t: 0, side: Math.random() - 0.5, back: Math.cos(fa - st.a) < 0 ? 1 : -1, v: (blast ? push * 65 : 25 + push * 45) * soft, vh: blast ? push * 62 * soft : 0, spin: blast ? (Math.random() - 0.5) * 8 : 0, nohead: head }); if (this.corpses.length > 60) this.corpses.shift();
    if (head) { const h = ZOMBIES[type].h * 0.86; this.spray(x, y, 7, ZSKIN[type], 120, h); this.spray(x, y, 9, '#7a1a14', 150, h); this.jet(x, y, h, a, 10, 240); }
    const k = ZOMBIES[type].r / 14; this.spray(x, y, type === 2 ? 12 : 5, '#7a1a14', 130 * k); this.spray(x, y, 3, ZSKIN[type], 110 * k);
    this.blood[this.bloodAt] = compose(x, 0.6, y, 0, Math.random() * 6, 0, 14 * k + Math.random() * 10, 1, 11 * k + Math.random() * 8); this.bloodAt = (this.bloodAt + 1) % 240; this.bloodDirty = true;
  }
  fresh(type, a) { return { type, a, hp: 100, hit: 0, walk: Math.random() * 6, born: 0, wounds: [], lx: 0, ly: 0, vx: 0, vy: 0, tw: 0, vt: 0, nod: 0, vn: 0, roll: 0, vr: 0 }; } // l = lean, tw = twist, nod/roll = head, v.. = their speeds
  spray(x, y, n, color, speed, h = 24) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = speed * (0.3 + Math.random() * 0.7); this.gibs.push({ x, y, h, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vh: 80 + Math.random() * 160, s: 1.5 + Math.random() * 4, c: color, life: 0.9 + Math.random() * 0.5 }); }
    if (this.gibs.length > 400) this.gibs.splice(0, this.gibs.length - 400);
  }

  // ---------- per frame ----------
  draw(s) {
    this.r.info.reset();
    const { dt, now } = s, w = innerWidth, h = innerHeight, t = now / 1000;
    if (this.w !== w || this.h !== h || this.setRatio !== this.ratio) { this.w = w; this.h = h; this.setRatio = this.ratio; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    // slow machine? lower the resolution first, then drop shadows
    if (!document.hidden && dt < 0.19) this.slow = Math.max(0, this.slow + (dt > 0.028 ? dt : -dt)); if (this.slow > 2.5) { this.slow = 0; if (this.ratio > 0.8) this.ratio = Math.max(0.75, this.ratio * 0.75); else this.sun.castShadow = false; }

    const fov = s.aim ? 38 : s.run ? this.baseFov + 6 : this.baseFov; if (Math.abs(this.fov - fov) > 0.05) { this.fov += (fov - this.fov) * Math.min(1, dt * 12); this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    this.shake = Math.max(0, this.shake - dt); const near = Math.max(0, 1 - Math.hypot(s.x - (this.shakeAt || CORE).x, s.y - (this.shakeAt || CORE).y) / 700), k = this.shake * near * 0.05; // the generator taking hits shakes the ground nearby
    this.cam.position.set(s.x, s.eye, s.y); if (s.menu) this.cam.position.set(CORE.x - Math.cos(s.a) * 480, 210, CORE.y - Math.sin(s.a) * 480);
    this.cam.rotation.set(s.v + (Math.random() - 0.5) * k, -s.a - Math.PI / 2 + (Math.random() - 0.5) * k, s.gun === -1 ? 0.5 : 0); this.cam.updateMatrixWorld();
    this.night += ((s.wave ? 1 : 0) - this.night) * Math.min(1, dt * 0.7); const n = this.night; // it gets darker while a wave is on
    this.sky.intensity = 1.7 - n * 0.6; this.sun.intensity = 2.6 - n * 1.3; this.sun.color.set('#ffe2b0').lerp(col.set('#9fb8ff'), n); this.glow.intensity = 6 + n * 14 + Math.sin(t * 5) * 2;
    const fx = s.menu ? CORE.x : s.x + Math.cos(s.a) * 420, fy = s.menu ? CORE.y : s.y + Math.sin(s.a) * 420, gx = Math.round(fx / 8) * 8, gy = Math.round(fy / 8) * 8; // shadows cover what's ahead
    this.sun.position.set(gx - 620, 900, gy + 420); this.sun.target.position.set(gx, 0, gy); // snapped so shadow edges don't crawl
    this.scene.fog.color.set('#8fa3ad').lerp(col.set('#1a232c'), n); this.scene.background.copy(this.scene.fog.color); this.scene.fog.near = 500 - n * 250; this.scene.fog.far = 3000 - n * 1300; this.moon.position.set(this.cam.position.x - 1500, 1050, this.cam.position.z - 2600);
    this.torch.intensity = s.menu ? 0 : n * 260; const d = v.set(0, 0, -1).applyQuaternion(this.cam.quaternion); this.torch.position.copy(this.cam.position); this.torch.target.position.copy(this.cam.position).addScaledVector(d, 200); this.torch.target.updateMatrixWorld();
    this.flash.intensity *= Math.exp(-dt * 28); this.blast.intensity *= Math.exp(-dt * 10);
    this.ring.position.set(CORE.x, 62 + Math.sin(t * 2) * 12, CORE.y);

    this.right = v.set(1, 0, 0).applyQuaternion(this.cam.quaternion).clone(); this.bars = 0; this.drawZombies(s); this.drawPlayers(s); this.drawBuilds(s); this.drawNades(s); this.drawFx(dt); this.drawGhost(s); this.drawShop(s);
    for (const m of [this.barBg, this.barFg]) { m.count = this.bars; m.instanceMatrix.needsUpdate = true; } this.barFg.instanceColor.needsUpdate = true;
    this.r.clear(); this.r.render(this.scene, this.cam); if (!s.menu && s.gun >= 0) this.gun.render(s, this.cam.aspect, this.night);
  }
  bar(x, y, hgt, w, f, color) {
    if (this.bars >= 1200) return; f = Math.max(0, Math.min(1, f)); const i = this.bars++, k = this.near(x, y), h = 5 * k; w *= k; // smaller up close, so they don't fill the screen
    this.barBg.setMatrixAt(i, mat.compose(v.set(x, hgt, y), this.cam.quaternion, sc.set(w + 2 * k, h + 2 * k, 1))); this.barFg.setMatrixAt(i, mat.compose(v.set(x, hgt, y).addScaledVector(this.right, (-w * (1 - f)) / 2), this.cam.quaternion, sc.set(w * f || 0.001, h, 1))); this.barFg.setColorAt(i, col.set(color));
  }

  near(x, y) { return Math.max(0.22, Math.min(1.3, Math.hypot(x - this.cam.position.x, y - this.cam.position.z) / 260)); }

  drawZombies({ zombies, dt, now }) {
    const n = [0, 0, 0], t = now / 1000, step = Math.min(dt, 0.04), seen = new Set(), dead = new Set(this.corpses.map((c) => c.id)); this.wounds = 0;
    for (const z of zombies) {
      if (dead.has(z.id)) continue; // already falling
      const m = this.zm[z.type], i = n[z.type]; if (i >= MAX_Z) continue; n[z.type]++; seen.add(z.id);
      let st = this.zs.get(z.id); if (!st) this.zs.set(z.id, (st = this.fresh(z.type, Math.atan2(CORE.y - z.y, CORE.x - z.x))));
      if (z.hp < st.hp) st.hit = 1; st.hp = z.hp; for (const [p, w, stiff, damp] of SPRINGS) { st[w] -= (st[p] * stiff + st[w] * damp) * step; st[p] += st[w] * step; } st.hit = Math.max(0, st.hit - dt * 7); st.born = Math.min(1, st.born + dt * 3);
      const speed = Math.hypot(z.dx, z.dy), moving = speed > 0.8;
      if (moving) { const d = Math.atan2(z.dy, z.dx) - st.a; st.a += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 8); }
      st.walk += dt * (moving ? 3 + speed * 1.1 : 0);
      const k = (ZOMBIES[z.type].r / 14) * (z.type === 2 ? 1.2 : 1) * st.born, sw = Math.sin(st.walk), bite = moving ? 0 : Math.sin(t * 9 + z.id) * 0.5;
      const flail = Math.min(1, Math.hypot(st.lx, st.ly) * 3);
      rootM.compose(v.set(z.x + st.lx * 14, 0, z.y + st.ly * 14), q.setFromEuler(eu.set(sw * 0.07, -st.a + st.tw, moving ? 0 : -0.12 + bite * 0.12, 'YXZ')).premultiply(tilt(st.lx, st.ly)), sc.set(k, k, k * (z.type === 2 ? 1.2 : 1))); eu.order = 'XYZ';
      m.body.setMatrixAt(i, rootM);
      for (const e of [0, 1]) {
        const side = e ? 1 : -1;
        m.arm.setMatrixAt(i * 2 + e, compose(3, 30, side * 9, 0, side * flail * -0.7, 0.12 + sw * side * 0.15 + bite - flail * 0.6).premultiply(rootM)); m.leg.setMatrixAt(i * 2 + e, compose(0, 16.5, side * 4.5, 0, 0, moving ? sw * side * 0.6 : 0).premultiply(rootM));
      }
      const headM = compose(3, 35, 0, st.roll, 0, st.nod).premultiply(rootM); m.head.setMatrixAt(i, headM); this.drawWounds(st, rootM, headM);
      const f = 1 + st.hit * 0.9; col.setRGB(f, f, f); m.body.setColorAt(i, col); m.head.setColorAt(i, col); m.arm.setColorAt(i * 2, col); m.arm.setColorAt(i * 2 + 1, col);
      if (z.hp < 100) this.bar(z.x, z.y, 58 * k, z.type === 2 ? 44 : 28, z.hp / 100, '#ff4a38');
    }
    this.corpses = this.corpses.filter((c) => (c.t += dt) < 3);
    for (const c of this.corpses) { // topple over, lie there, sink away
      const m = this.zm[c.type], i = n[c.type]; if (i >= MAX_Z) continue; n[c.type]++;
      const f = Math.min(1, c.t / 0.42), fall = f * f * 1.5, k = (ZOMBIES[c.type].r / 14) * (c.type === 2 ? 1.2 : 1), flop = Math.min(1, c.t / 0.6), st = c.st;
      if (c.v > 1) { const x = c.x + Math.cos(c.a) * c.v * dt, y = c.y + Math.sin(c.a) * c.v * dt; if (blocked(x, y, c.a) || blocked(x, y, c.fa)) c.v = 0; else { c.x = x; c.y = y; } c.v *= Math.exp(-dt * (c.h > 0 ? 0.6 : 5)); }
      if (c.vh || c.h > 0) { c.vh -= 480 * dt; c.h += c.vh * dt; if (c.h <= 0) { c.h = c.vh = c.spin = 0; } } st.tw += c.spin * dt;
      rootM.compose(v.set(c.x, c.h + 5 * f - Math.max(0, c.t - 2.3) * 22, c.y), q.setFromEuler(eu.set(c.side * f, -st.a + st.tw, 0, 'YXZ')).premultiply(tilt(Math.cos(c.fa) * fall, Math.sin(c.fa) * fall)), sc.set(k, k, k)); eu.order = 'XYZ'; m.body.setMatrixAt(i, rootM);
      const headM = compose(3, 35, 0, c.side * f, 0, st.nod + 0.35 * f * c.back, c.nohead ? 0.001 : 1).premultiply(rootM); m.head.setMatrixAt(i, headM); this.drawWounds(st, rootM, c.nohead ? null : headM);
      for (const e of [0, 1]) { const side = e ? 1 : -1; m.arm.setMatrixAt(i * 2 + e, compose(3, 30, side * 9, 0, side * -0.7 * flop, 0.12 + flop * 1.1 * c.back).premultiply(rootM)); m.leg.setMatrixAt(i * 2 + e, compose(0, 16.5, side * 4.5, side * -0.2 * flop, 0, side * 0.25 * flop).premultiply(rootM)); }
      col.setRGB(1, 1, 1); m.body.setColorAt(i, col); m.head.setColorAt(i, col); m.arm.setColorAt(i * 2, col); m.arm.setColorAt(i * 2 + 1, col);
    }
    this.zm.forEach((m, i) => { m.body.count = m.head.count = n[i]; m.arm.count = m.leg.count = n[i] * 2; for (const x of [m.body, m.head, m.arm, m.leg]) x.instanceMatrix.needsUpdate = true; m.body.instanceColor.needsUpdate = m.head.instanceColor.needsUpdate = m.arm.instanceColor.needsUpdate = true; });
    this.woundM.count = this.wounds; this.woundM.instanceMatrix.needsUpdate = true;
    if (this.zs.size > seen.size + 50) for (const id of this.zs.keys()) if (!seen.has(id)) this.zs.delete(id);
  }

  drawWounds(st, body, head) { for (const [x, y, z, r, onHead] of st.wounds) { if (this.wounds >= 1600) return; if (!onHead || head) this.woundM.setMatrixAt(this.wounds++, compose(x, y, z, 0, 0, 0, r).premultiply(onHead ? head : body)); } }

  makePlayer(p) {
    const g = new THREE.Group(), part = (geo) => { const m = new THREE.Mesh(geo, solidMat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const o = { g, body: part(playerModel(View.color(p.id))), gun: part(this.guns[0]), legs: [part(playerLeg), part(playerLeg)], x: p.x, y: p.y, walk: 0, hop: 0, kick: 0, fall: 0 };
    o.legs[0].position.set(0, 16.5, -4.5); o.legs[1].position.set(0, 16.5, 4.5);
    const c = document.createElement('canvas'); c.width = 256; c.height = 48; const x = c.getContext('2d'); x.font = '700 30px system-ui'; x.textAlign = 'center'; x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.8)'; x.fillStyle = '#fff'; x.strokeText(p.name || '', 128, 34); x.fillText(p.name || '', 128, 34);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; o.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false })); o.label.scale.set(112, 21, 1); o.label.position.y = 74; o.label.renderOrder = 12; g.add(o.label);
    if (!this.helpMat) { const hc = document.createElement('canvas'); hc.width = 256; hc.height = 96; const h = hc.getContext('2d'); h.font = '900 78px system-ui'; h.textAlign = 'center'; h.lineWidth = 14; h.lineJoin = 'round'; h.strokeStyle = '#5a0f08'; h.fillStyle = '#ffd84a'; h.strokeText('HELP!', 128, 76); h.fillText('HELP!', 128, 76); const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace; this.helpMat = new THREE.SpriteMaterial({ map: ht, depthTest: false, transparent: true, fog: false }); }
    if (!this.talkMat) { const tc = document.createElement('canvas'); tc.width = tc.height = 64; const t = tc.getContext('2d'); t.fillStyle = '#7dff6a'; t.strokeStyle = '#7dff6a'; t.lineWidth = 6; t.lineCap = 'round'; t.beginPath(); t.moveTo(6, 24); t.lineTo(16, 24); t.lineTo(30, 10); t.lineTo(30, 54); t.lineTo(16, 40); t.lineTo(6, 40); t.fill(); for (const r of [11, 22]) { t.beginPath(); t.arc(32, 32, r, -0.8, 0.8); t.stroke(); } const tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace; this.talkMat = new THREE.SpriteMaterial({ map: tt, depthTest: false, transparent: true, fog: false }); }
    o.talkTag = new THREE.Sprite(this.talkMat); o.talkTag.renderOrder = 13; o.talkTag.visible = false; g.add(o.talkTag);
    o.helpTag = new THREE.Sprite(this.helpMat); o.helpTag.renderOrder = 13; o.helpTag.visible = false; g.add(o.helpTag);
    this.scene.add(g); this.players.set(p.id, o); return o;
  }
  drawPlayers({ players, dt }) {
    const seen = new Set();
    for (const p of players) {
      const o = this.players.get(p.id) || this.makePlayer(p); seen.add(p.id);
      if (p.me) { o.g.visible = false; continue; }
      const moved = Math.hypot(p.x - o.x, p.y - o.y), dir = Math.atan2(p.y - o.y, p.x - o.x); o.x = p.x; o.y = p.y; if (moved > 0.3 && moved < 60) { o.walk += moved * 0.085; o.go = 1; } else o.go = Math.max(0, (o.go || 0) - dt * 8);
      const air = p.z > 1 && p.z !== PLAYER.step && !p.dead; o.hop = p.dead ? 0 : p.z; if (air) o.go = 0; o.tuck = (o.tuck || 0) + ((air ? 1 : 0) - (o.tuck || 0)) * Math.min(1, dt * 14);
      o.fall += ((p.dead ? 1 : 0) - o.fall) * Math.min(1, dt * 9); o.kick = Math.max(0, o.kick - dt * 12);
      o.g.position.set(p.x, o.hop + o.fall * 7 + Math.abs(Math.sin(o.walk)) * 1.5 * o.go, p.y); o.g.rotation.set(0, -p.a, o.fall * 1.5, 'YXZ'); o.low = (o.low || 0) + ((p.low ? 1 : 0) - (o.low || 0)) * Math.min(1, dt * 12); o.g.scale.y = 1 - o.low * 0.35;
      o.gun.geometry = this.guns[p.gun]; o.re = (o.re || 0) + ((p.reloading ? 1 : 0) - (o.re || 0)) * Math.min(1, dt * 10); const rz = -o.re * (0.75 + Math.sin(s_now() * 9) * 0.12); o.gun.rotation.z = rz; // reloading: muzzle down, hands busy
      o.gun.position.set(12 - (12 * Math.cos(rz) - 24 * Math.sin(rz)) - o.kick * 4, 24 - (12 * Math.sin(rz) + 24 * Math.cos(rz)), 0);
      const sw = Math.sin(o.walk) * 0.7 * o.go, back = Math.cos(dir - p.a) < -0.2 ? -1 : 1; o.legs[0].rotation.z = sw * back + o.tuck * 0.7; o.legs[1].rotation.z = -sw * back - o.tuck * 0.5;
      o.help = Math.max(0, (o.help || 0) - dt); o.helpTag.visible = o.help > 0; const hk = Math.max(0.35, Math.hypot(p.x - this.cam.position.x, p.y - this.cam.position.z) / 330) * (1 + Math.max(0, o.help - 2.7) * 2 + Math.sin(o.help * 14) * 0.05); if (o.help > 0) { o.helpTag.scale.set(80 * hk, (30 * hk) / o.g.scale.y, 1); if (p.dead) o.helpTag.position.set(30, 0, 0); else o.helpTag.position.set(0, (62 + 34 * hk) / o.g.scale.y, 0); } // grows with distance: readable from anywhere
      const lk = this.near(p.x, p.y); o.label.scale.set(90 * lk, (17 * lk) / o.g.scale.y, 1); o.label.position.y = (60 + 14 * lk) / o.g.scale.y; o.label.visible = !p.dead; o.talkTag.visible = !!p.talking; if (p.talking) { const z = 15 * lk * (1 + Math.sin(performance.now() / 90) * 0.08); o.talkTag.scale.set(z, z / o.g.scale.y, 1); if (p.dead) o.talkTag.position.set(20, 0, 0); else o.talkTag.position.set(0, (60 + 28 * lk) / o.g.scale.y, 0); } if (!p.dead) this.bar(p.x, p.y, 62 + o.hop, 36, p.hp / PLAYER.hp, '#7dff6a');
    }
    for (const [id, o] of this.players) if (!seen.has(id)) { this.dropPlayer(o); this.players.delete(id); }
  }

  drawBuilds({ builds, dt }) {
    const n = { wall: 0, base: 0, gun: 0, cannon: 0 }, put = (k, m) => { if (n[k] < this.bm[k].instanceMatrix.count) this.bm[k].setMatrixAt(n[k]++, m); };
    for (const [i, b] of builds) {
      const x = ((i % W) + 0.5) * T, y = (Math.floor(i / W) + 0.5) * T, hp = b.hp / BUILDS[b.k].hp;
      if (b.k === 'wall') put('wall', compose(x, 0, y, 0, (i % 2) * Math.PI / 2, 0, 1, 0.7 + 0.3 * hp, 1));
      else { const a = this.aim.get(i); if (a) a.kick = Math.max(0, a.kick - dt * 10); const an = a ? a.a : Math.atan2(y - CORE.y, x - CORE.x), k = a ? a.kick * 4 : 0; put('base', compose(x, 0, y, 0, 0, 0)); put(b.k, compose(x - Math.cos(an) * k, 0, y - Math.sin(an) * k, 0, -an, 0)); }
      if (hp < 1) this.bar(x, y, b.k === 'wall' ? 32 : 54, 34, hp, '#ffb52e');
    }
    for (const k in n) { this.bm[k].count = n[k]; this.bm[k].instanceMatrix.needsUpdate = true; }
  }

  drawNades({ nades, now }) {
    let n = 0; for (const o of nades) { if (n >= 60) break; this.nadeM.setMatrixAt(n, compose(o.x, o.z, o.y, o.x / 14, o.id, o.y / 14)); this.blinkM.setMatrixAt(n++, compose(o.x, o.z + 4.5, o.y, 0, 0, 0, Math.sin(now / 45) > 0 ? 1.6 : 0.6)); }
    for (const m of [this.nadeM, this.blinkM]) { m.count = n; m.instanceMatrix.needsUpdate = true; }
  }
  drawFx(dt) {
    this.tracers = this.tracers.filter((e) => (e.life -= dt) > 0); let i = 0;
    for (const e of this.tracers) { const f = e.life / 0.06, L = e.A.distanceTo(e.B); this.tracerM.setMatrixAt(i++, new THREE.Matrix4().compose(v.addVectors(e.A, e.B).multiplyScalar(0.5), q.setFromUnitVectors(XAXIS, sc.subVectors(e.B, e.A).normalize()), sc.set(L, 0.9 * f, 0.9 * f))); }
    this.tracerM.count = i; this.tracerM.instanceMatrix.needsUpdate = true;
    this.booms = this.booms.filter((e) => (e.life -= dt) > 0).slice(-40); i = 0;
    for (const e of this.booms) { const f = e.life / 0.35, r = e.r * (1 - f * f) * Math.min(1, f * 3), m = compose(e.x, 12, e.y, 0, 0, 0, r, r * 0.7, r); this.boomM.setMatrixAt(i++, m); }
    this.boomM.count = i; this.boomM.instanceMatrix.needsUpdate = true;
    this.gibs = this.gibs.filter((e) => (e.life -= dt) > 0); i = 0;
    for (const e of this.gibs) {
      e.vh -= 620 * dt; e.h += e.vh * dt; if (e.h < e.s / 2) { e.h = e.s / 2; e.vh *= -0.3; e.vx *= 0.5; e.vy *= 0.5; } e.x += e.vx * dt; e.y += e.vy * dt;
      this.gibM.setMatrixAt(i, compose(e.x, e.h, e.y, e.life * 9, e.life * 7, 0, e.s * Math.min(1, e.life * 4))); this.gibM.setColorAt(i++, col.set(e.c));
    }
    this.gibM.count = i; this.gibM.instanceMatrix.needsUpdate = this.gibM.instanceColor.needsUpdate = true;
    if (this.bloodDirty || this.bloodM.count !== this.blood.length) { this.bloodDirty = false; this.blood.forEach((m, j) => this.bloodM.setMatrixAt(j, m)); this.bloodM.count = this.blood.length; this.bloodM.instanceMatrix.needsUpdate = true; }
  }

  drawGhost({ ghost: g }) {
    for (const k in this.ghosts) for (const m of this.ghosts[k]) { m.visible = !!g && g.k === k; if (m.visible) m.position.set(g.x, 0, g.y); }
    this.pad.visible = !!g; this.range.visible = !!g && g.range > 0; if (!g) return;
    this.range.position.set(g.x, 1.8, g.y); this.range.scale.set(g.range || 1, 1, g.range || 1);
    this.pad.position.set(g.x, 1, g.y); this.pad.material.color.set(g.ok ? '#6dff5a' : '#ff3b28');
  }
}
