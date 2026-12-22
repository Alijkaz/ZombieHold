// The 3D scene. Purely visual: the game itself is 2D and lives on the server.
// Map (x, y) in px becomes world (x, height, z = y). Everything is built from boxes and cylinders, merged into
// one vertex-coloured mesh per model and drawn with instancing, so hundreds of zombies stay cheap.
import * as THREE from '../lib/three.min.js';
const S = window.S, { T, W, H, CORE, PLAYER, BUILDS, ZOMBIES } = S;
const COLORS = ['#4fc3ff', '#ffb52e', '#ff7ac8', '#9dff6a', '#c69bff', '#ff8552', '#5affd6', '#fff27a'];
const MAX_Z = 260, CX = (W * T) / 2, CY = (H * T) / 2;

// ---------- model helpers ----------
const box = (w, h, d, x, y, z, color, ry = 0, rz = 0) => ({ g: new THREE.BoxGeometry(w, h, d), x, y, z, color, ry, rz });
const cyl = (r0, r1, h, x, y, z, color, n = 10, rz = 0) => ({ g: new THREE.CylinderGeometry(r0, r1, h, n), x, y, z, color, ry: 0, rz });
const ball = (r, x, y, z, color) => ({ g: new THREE.IcosahedronGeometry(r, 1), x, y, z, color, ry: 0, rz: 0 });
function model(parts) {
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
const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });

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
  box(9, 18, 16, 1, 25, 0, ZCLOTH[t], 0, -0.15), box(9.5, 5, 7, 2, 21, 4, '#5a1712', 0, -0.15), box(11, 11, 11, 5, 40, 0, ZSKIN[t], 0, -0.1),
  box(1, 2.5, 2.5, 11, 41, -3, '#ff2a1a'), box(1, 2.5, 2.5, 11, 41, 3, '#ff2a1a'), box(1, 2, 6, 10.6, 36.5, 0, '#2a0d0b'),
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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const mat = new THREE.Matrix4(), rootM = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(), col = new THREE.Color();
const compose = (x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(v.set(x, y, z), q.setFromEuler(eu.set(rx, ry, rz)), sc.set(sx, sy, sz));

export class View {
  static color(id) { return COLORS[id % COLORS.length]; }

  constructor(canvas) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.ratio = Math.min(1.5, devicePixelRatio || 1); this.slow = 0; this.zoom = 1; this.shake = 0; this.night = 0; this.pxPerUnit = 1;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#1a2226'); this.scene.fog = new THREE.Fog('#1a2226', 1100, 2300);
    this.cam = new THREE.PerspectiveCamera(40, 1, 50, 4000); this.cam.rotation.set(-1.02, 0, 0); this.cam.updateMatrixWorld(); // fixed angle, so billboards can share one rotation
    this.sky = new THREE.HemisphereLight('#c4d8e6', '#4a4a35', 1.6); this.sun = new THREE.DirectionalLight('#ffe2b0', 2.6);
    const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -900; sh.camera.right = sh.camera.top = 900; sh.camera.near = 100; sh.camera.far = 2600; sh.bias = -0.0006; sh.normalBias = 1.5; this.sun.castShadow = true;
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.flash = new THREE.PointLight('#ffc861', 0, 260, 1); this.blast = new THREE.PointLight('#ff8a35', 0, 420, 1); this.glow = new THREE.PointLight('#4fc3ff', 1, 340, 1); this.glow.position.set(CORE.x, 70, CORE.y);
    this.scene.add(this.flash, this.blast, this.glow);
    this.buildMap(); this.buildDynamic(); this.clear();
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
    const parts = []; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (S.map[y * W + x] !== 1) continue; const X = (x + 0.5) * T, Y = (y + 0.5) * T;
      parts.push(box(T, 36 + rnd() * 3, T, X, 18, Y, rnd() < 0.5 ? '#7d868b' : '#747d82'), box(T, 4, T, X, 39, Y, '#929ba0'));
    }
    for (const [x, y, w, h] of S.HOUSES) {
      const X = (x + w / 2) * T, Y = (y + h / 2) * T, L = w * T, D = h * T, half = D / 2 + 8, a = Math.atan2(34, half), len = Math.hypot(34, half);
      parts.push(box(L, 56, D, X, 28, Y, '#a08e78'), box(L + 3, 8, D + 3, X, 4, Y, '#5a5148'));
      for (let i = 0; i < w - 1; i += 2) for (const e of [-1, 1]) parts.push(box(22, 20, 2, X - L / 2 + 40 + i * T, 32, Y + (e * D) / 2, i === 2 && e > 0 ? '#4b3324' : '#20282e'), box(26, 3, 4, X - L / 2 + 40 + i * T, 21, Y + (e * D) / 2, '#d5cbb8'));
      for (const e of [-1, 1]) { const g = new THREE.BoxGeometry(L + 16, 5, len + 2).rotateX(e * a); parts.push({ g, x: X, y: 56 + 17, z: Y + (e * half) / 2, color: e > 0 ? '#7a4538' : '#6b3b30', ry: 0, rz: 0 }); }
      const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 28)]), { depth: L - 2, bevelEnabled: false }).translate(0, 0, 1 - L / 2).rotateY(Math.PI / 2); // triangle walls under the roof
      parts.push({ g: gable, x: X, y: 56, z: Y, color: '#8d7c68', ry: 0, rz: 0 }, box(18, 40, 18, X + L / 4, 88, Y - D / 5, '#5d4a42'));
    }
    const tree = (X, Y, k) => parts.push(cyl(4 * k, 6 * k, 34 * k, X, 17 * k, Y, '#5a4028', 6), { g: new THREE.ConeGeometry(25 * k, 40 * k, 7), x: X, y: 44 * k, z: Y, color: '#33552c', ry: rnd() * 3, rz: 0 }, { g: new THREE.ConeGeometry(18 * k, 34 * k, 7), x: X, y: 66 * k, z: Y, color: '#406a36', ry: rnd() * 3, rz: 0 });
    for (const [x, y] of S.TREES) tree((x + 0.5) * T, (y + 0.5) * T, 1);
    for (let i = 0; i < 260; i++) { // forest outside the walls, clear of the roads
      const X = -700 + rnd() * (W * T + 1400), Y = -700 + rnd() * (H * T + 1400);
      if ((X > -50 && X < W * T + 50 && Y > -50 && Y < H * T + 50) || Math.abs(X - CX) < 130 || Math.abs(Y - CY) < 130) continue; tree(X, Y, 1 + rnd() * 0.8);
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
    this.zm = [0, 1, 2].map((t) => ({ body: this.inst(zBody(t), MAX_Z, solidMat, true, true), arm: this.inst(zArm(t), MAX_Z * 2, solidMat, true, true), leg: this.inst(zLeg(t), MAX_Z * 2) }));
    this.bm = { wall: this.inst(wallModel(), 1500), base: this.inst(baseModel(), 600), gun: this.inst(gunHead(), 600), cannon: this.inst(cannonHead(), 600) };
    const bar = new THREE.PlaneGeometry(1, 1); // hp bars, drawn over everything
    const barMat = () => new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true, fog: false });
    this.barBg = this.inst(bar, 1200, barMat(), false); this.barBg.material.color.set('#0b0d0c'); this.barBg.material.opacity = 0.7; this.barBg.renderOrder = 10;
    this.barFg = this.inst(bar, 1200, barMat(), false, true); this.barFg.renderOrder = 11;
    const glowMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
    this.tracerM = this.inst(new THREE.BoxGeometry(1, 1, 1), 300, glowMat('#ffe28a', 0.9), false);
    this.boomM = this.inst(new THREE.IcosahedronGeometry(1, 2), 40, glowMat('#ff8a35', 0.7), false);
    this.gibM = this.inst(new THREE.BoxGeometry(1, 1, 1), 400, new THREE.MeshLambertMaterial(), false, true);
    this.bloodM = this.inst(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), 240, new THREE.MeshLambertMaterial({ color: '#5a1410', transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false); this.bloodM.receiveShadow = true;
    // build preview
    const line = (o) => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: o, depthWrite: false });
    this.reach = this.add(new THREE.RingGeometry(0.992, 1, 72).rotateX(-Math.PI / 2), line(0.3), false); this.range = this.add(new THREE.RingGeometry(0.985, 1, 64).rotateX(-Math.PI / 2), line(0.6), false);
    this.pad = this.add(new THREE.BoxGeometry(T, 2, T), line(0.55), false);
    const gm = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.6 });
    this.ghosts = { wall: [this.add(this.bm.wall.geometry, gm, false)], gun: [this.add(this.bm.base.geometry, gm, false), this.add(this.bm.gun.geometry, gm, false)], cannon: [this.add(this.bm.base.geometry, gm, false), this.add(this.bm.cannon.geometry, gm, false)] };
    this.guns = S.GUNS.map((_, i) => gunModel(i)); this.players = new Map(); this.zs = new Map();
  }

  clear() { // new connection: forget everything that belonged to the old game
    for (const p of this.players.values()) this.dropPlayer(p); this.players.clear(); this.zs.clear();
    this.aim = new Map(); this.tracers = []; this.booms = []; this.gibs = []; this.blood = []; this.bloodAt = 0;
  }
  dropPlayer(p) { this.scene.remove(p.g); p.label.material.map.dispose(); p.label.material.dispose(); p.body.geometry.dispose(); }

  // ---------- events ----------
  shot(src, x, y, x2, y2) {
    const id = +src.slice(1), turret = src[0] === 'b', a = Math.atan2(y2 - y, x2 - x), y0 = turret ? 32 : 26 + ((this.players.get(id) || {}).hop || 0), off = turret ? 14 : 8;
    if (turret) this.aim.set(id, { a, kick: 1 }); else { const p = this.players.get(id); if (p) p.kick = 1; }
    const sx = x + Math.cos(a) * off - (turret ? 0 : Math.sin(a) * 8), sy = y + Math.sin(a) * off + (turret ? 0 : Math.cos(a) * 8); // from the muzzle
    this.tracers.push({ x: sx, y: sy, x2, y2, h: y0, life: 0.07 }); if (this.tracers.length > 300) this.tracers.shift();
    this.flash.position.set(sx, 45, sy); this.flash.intensity = 60;
  }
  boom(x, y, r) { this.booms.push({ x, y, r, life: 0.35 }); this.blast.position.set(x, 50, y); this.blast.intensity = 160; this.spray(x, y, 10, '#5a5046', 220); }
  die(x, y, type) {
    const k = ZOMBIES[type].r / 14; this.spray(x, y, type === 2 ? 16 : 7, '#7a1a14', 130 * k); this.spray(x, y, 3, ZSKIN[type], 110 * k);
    this.blood[this.bloodAt] = compose(x, 0.6, y, 0, Math.random() * 6, 0, 14 * k + Math.random() * 10, 1, 11 * k + Math.random() * 8); this.bloodAt = (this.bloodAt + 1) % 240; this.bloodDirty = true;
  }
  spray(x, y, n, color, speed) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = speed * (0.3 + Math.random() * 0.7); this.gibs.push({ x, y, h: 24, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vh: 80 + Math.random() * 160, s: 3 + Math.random() * 5, c: color, life: 0.9 + Math.random() * 0.5 }); }
    if (this.gibs.length > 400) this.gibs.splice(0, this.gibs.length - 400);
  }

  // ---------- picking ----------
  pick(mx, my, height) {
    v.set((mx / innerWidth) * 2 - 1, 1 - (my / innerHeight) * 2, 0.5).unproject(this.cam); const o = this.cam.position, k = (height - o.y) / (v.y - o.y);
    return { x: o.x + (v.x - o.x) * k, y: o.z + (v.z - o.z) * k };
  }

  // ---------- per frame ----------
  draw(s) {
    const { dt, now } = s, w = innerWidth, h = innerHeight, t = now / 1000;
    if (this.w !== w || this.h !== h || this.setRatio !== this.ratio) { this.w = w; this.h = h; this.setRatio = this.ratio; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    // slow machine? lower the resolution first, then drop shadows
    if (!document.hidden && dt < 0.19) this.slow = Math.max(0, this.slow + (dt > 0.028 ? dt : -dt)); if (this.slow > 2.5) { this.slow = 0; if (this.ratio > 0.8) this.ratio = Math.max(0.75, this.ratio * 0.75); else this.sun.castShadow = false; }

    // see at least ~1250 x 800 map px, so nobody gets an advantage from a small window
    const tan = Math.tan((this.cam.fov * Math.PI) / 360), dist = this.zoom * Math.max(700 / (2 * tan), 1250 / (2 * tan * this.cam.aspect)); this.pxPerUnit = h / (2 * tan * dist);
    this.shake = Math.max(0, this.shake - dt); const k = this.shake * 26, jx = (Math.random() - 0.5) * k, jy = (Math.random() - 0.5) * k;
    this.cam.position.set(s.x + jx, dist * Math.sin(1.02), s.y + dist * Math.cos(1.02) + jy); this.cam.updateMatrixWorld();
    this.scene.fog.near = dist * 1.25; this.scene.fog.far = dist * 2.6;
    this.night += ((s.wave ? 1 : 0) - this.night) * Math.min(1, dt * 0.7); const n = this.night; // it gets darker while a wave is on
    this.sky.intensity = 1.7 - n * 0.6; this.sun.intensity = 2.6 - n * 1.3; this.sun.color.set('#ffe2b0').lerp(col.set('#9fb8ff'), n); this.glow.intensity = 6 + n * 14 + Math.sin(t * 5) * 2;
    const gx = Math.round(s.x / 8) * 8, gy = Math.round(s.y / 8) * 8; this.sun.position.set(gx - 520, 1000, gy + 260); this.sun.target.position.set(gx, 0, gy); // snapped so shadow edges don't crawl
    this.flash.intensity *= Math.exp(-dt * 28); this.blast.intensity *= Math.exp(-dt * 10);
    this.ring.position.set(CORE.x, 62 + Math.sin(t * 2) * 12, CORE.y);

    this.bars = 0; this.drawZombies(s); this.drawPlayers(s); this.drawBuilds(s); this.drawFx(dt); this.drawGhost(s);
    for (const m of [this.barBg, this.barFg]) { m.count = this.bars; m.instanceMatrix.needsUpdate = true; } this.barFg.instanceColor.needsUpdate = true;
    this.r.render(this.scene, this.cam);
  }
  bar(x, y, hgt, w, f, color) {
    if (this.bars >= 1200) return; f = Math.max(0, Math.min(1, f)); const i = this.bars++;
    this.barBg.setMatrixAt(i, mat.compose(v.set(x, hgt, y), this.cam.quaternion, sc.set(w + 2, 6, 1))); this.barFg.setMatrixAt(i, mat.compose(v.set(x - (w * (1 - f)) / 2, hgt, y), this.cam.quaternion, sc.set(w * f || 0.001, 4, 1))); this.barFg.setColorAt(i, col.set(color));
  }

  drawZombies({ zombies, dt, now }) {
    const n = [0, 0, 0], t = now / 1000, seen = new Set();
    for (const z of zombies) {
      const m = this.zm[z.type], i = n[z.type]; if (i >= MAX_Z) continue; n[z.type]++; seen.add(z.id);
      let st = this.zs.get(z.id); if (!st) this.zs.set(z.id, (st = { a: Math.atan2(CORE.y - z.y, CORE.x - z.x), hp: z.hp, hit: 0, walk: z.id, born: 0 }));
      if (z.hp < st.hp) st.hit = 1; st.hp = z.hp; st.hit = Math.max(0, st.hit - dt * 7); st.born = Math.min(1, st.born + dt * 3);
      const speed = Math.hypot(z.dx, z.dy), moving = speed > 0.8;
      if (moving) { const d = Math.atan2(z.dy, z.dx) - st.a; st.a += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 8); }
      st.walk += dt * (moving ? 3 + speed * 1.1 : 0);
      const k = (ZOMBIES[z.type].r / 14) * (z.type === 2 ? 1.2 : 1) * st.born, sw = Math.sin(st.walk), bite = moving ? 0 : Math.sin(t * 9 + z.id) * 0.5;
      rootM.compose(v.set(z.x, 0, z.y), q.setFromEuler(eu.set(sw * 0.07, -st.a, moving ? 0 : -0.12 + bite * 0.12, 'YXZ')), sc.set(k, k, k * (z.type === 2 ? 1.2 : 1))); eu.order = 'XYZ';
      m.body.setMatrixAt(i, rootM);
      for (const e of [0, 1]) {
        const side = e ? 1 : -1;
        m.arm.setMatrixAt(i * 2 + e, compose(3, 30, side * 9, 0, 0, 0.12 + sw * side * 0.15 + bite).premultiply(rootM)); m.leg.setMatrixAt(i * 2 + e, compose(0, 16.5, side * 4.5, 0, 0, moving ? sw * side * 0.6 : 0).premultiply(rootM));
      }
      const f = 1 + st.hit * 3; col.setRGB(f, f, f); m.body.setColorAt(i, col); m.arm.setColorAt(i * 2, col); m.arm.setColorAt(i * 2 + 1, col);
      if (z.hp < 100) this.bar(z.x, z.y, 58 * k, z.type === 2 ? 44 : 28, z.hp / 100, '#ff4a38');
    }
    this.zm.forEach((m, i) => { m.body.count = n[i]; m.arm.count = m.leg.count = n[i] * 2; for (const x of [m.body, m.arm, m.leg]) x.instanceMatrix.needsUpdate = true; m.body.instanceColor.needsUpdate = m.arm.instanceColor.needsUpdate = true; });
    if (this.zs.size > seen.size + 50) for (const id of this.zs.keys()) if (!seen.has(id)) this.zs.delete(id);
  }

  makePlayer(p) {
    const g = new THREE.Group(), part = (geo) => { const m = new THREE.Mesh(geo, solidMat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const o = { g, body: part(playerModel(View.color(p.id))), gun: part(this.guns[0]), legs: [part(playerLeg), part(playerLeg)], x: p.x, y: p.y, walk: 0, hop: 0, kick: 0, fall: 0 };
    o.legs[0].position.set(0, 16.5, -4.5); o.legs[1].position.set(0, 16.5, 4.5);
    const c = document.createElement('canvas'); c.width = 256; c.height = 48; const x = c.getContext('2d'); x.font = '700 30px system-ui'; x.textAlign = 'center'; x.lineWidth = 7; x.strokeStyle = 'rgba(0,0,0,.8)'; x.fillStyle = '#fff'; x.strokeText(p.name, 128, 34); x.fillText(p.name, 128, 34);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; o.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false })); o.label.scale.set(112, 21, 1); o.label.position.y = 74; o.label.renderOrder = 12; g.add(o.label);
    this.scene.add(g); this.players.set(p.id, o); return o;
  }
  drawPlayers({ players, builds, dt }) {
    const seen = new Set();
    for (const p of players) {
      const o = this.players.get(p.id) || this.makePlayer(p); seen.add(p.id);
      const moved = Math.hypot(p.x - o.x, p.y - o.y), dir = Math.atan2(p.y - o.y, p.x - o.x); o.x = p.x; o.y = p.y; if (moved > 0.3 && moved < 60) { o.walk += moved * 0.085; o.go = 1; } else o.go = Math.max(0, (o.go || 0) - dt * 8);
      const b = builds.get(Math.floor(p.y / T) * W + Math.floor(p.x / T)), low = b && b.k === 'wall' && !p.dead ? 18 : 0; o.hop += (low - o.hop) * Math.min(1, dt * 14); // step up onto barricades
      o.fall += ((p.dead ? 1 : 0) - o.fall) * Math.min(1, dt * 9); o.kick = Math.max(0, o.kick - dt * 12);
      o.g.position.set(p.x, o.hop + o.fall * 7 + Math.abs(Math.sin(o.walk)) * 1.5 * o.go, p.y); o.g.rotation.set(0, -p.a, o.fall * 1.5, 'YXZ');
      o.gun.geometry = this.guns[p.gun]; o.gun.position.x = -o.kick * 4;
      const sw = Math.sin(o.walk) * 0.7 * o.go, back = Math.cos(dir - p.a) < -0.2 ? -1 : 1; o.legs[0].rotation.z = sw * back; o.legs[1].rotation.z = -sw * back;
      o.label.visible = !p.dead; if (!p.dead) this.bar(p.x, p.y, 62 + o.hop, 36, p.hp / PLAYER.hp, '#7dff6a');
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

  drawFx(dt) {
    this.tracers = this.tracers.filter((e) => (e.life -= dt) > 0); let i = 0;
    for (const e of this.tracers) { const L = Math.hypot(e.x2 - e.x, e.y2 - e.y), f = e.life / 0.07; this.tracerM.setMatrixAt(i++, compose((e.x + e.x2) / 2, e.h, (e.y + e.y2) / 2, 0, -Math.atan2(e.y2 - e.y, e.x2 - e.x), 0, Math.max(1, L), 2.4 * f, 2.4 * f)); }
    this.tracerM.count = i; this.tracerM.instanceMatrix.needsUpdate = true;
    this.booms = this.booms.filter((e) => (e.life -= dt) > 0).slice(-40); i = 0;
    for (const e of this.booms) { const f = e.life / 0.35, r = e.r * (1 - f * f) * Math.min(1, f * 3); this.boomM.setMatrixAt(i++, compose(e.x, 12, e.y, 0, 0, 0, r, r * 0.7, r)); }
    this.boomM.count = i; this.boomM.instanceMatrix.needsUpdate = true;
    this.gibs = this.gibs.filter((e) => (e.life -= dt) > 0); i = 0;
    for (const e of this.gibs) {
      e.vh -= 620 * dt; e.h += e.vh * dt; if (e.h < e.s / 2) { e.h = e.s / 2; e.vh *= -0.3; e.vx *= 0.5; e.vy *= 0.5; } e.x += e.vx * dt; e.y += e.vy * dt;
      this.gibM.setMatrixAt(i, compose(e.x, e.h, e.y, e.life * 9, e.life * 7, 0, e.s * Math.min(1, e.life * 4))); this.gibM.setColorAt(i++, col.set(e.c));
    }
    this.gibM.count = i; this.gibM.instanceMatrix.needsUpdate = this.gibM.instanceColor.needsUpdate = true;
    if (this.bloodDirty || this.bloodM.count !== this.blood.length) { this.bloodDirty = false; this.blood.forEach((m, j) => this.bloodM.setMatrixAt(j, m)); this.bloodM.count = this.blood.length; this.bloodM.instanceMatrix.needsUpdate = true; }
  }

  drawGhost({ ghost: g, x, y }) {
    for (const k in this.ghosts) for (const m of this.ghosts[k]) { m.visible = !!g && g.k === k; if (m.visible) m.position.set(g.x, 0, g.y); }
    this.reach.visible = this.pad.visible = !!g; this.range.visible = !!g && g.range > 0; if (!g) return;
    this.reach.position.set(x, 1.5, y); this.reach.scale.set(g.reach, 1, g.reach); this.range.position.set(g.x, 1.8, g.y); this.range.scale.set(g.range || 1, 1, g.range || 1);
    this.pad.position.set(g.x, 1, g.y); this.pad.material.color.set(g.ok ? '#6dff5a' : '#ff3b28');
  }
}
