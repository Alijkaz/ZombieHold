// The 3D scene, seen through the player's eyes. Purely visual: the game itself is 2D and lives on the server.
// Map (x, y) in px becomes world (x, height, z = y). Everything is built from boxes and cylinders, merged into
// one vertex-coloured mesh per model and drawn with instancing, so hundreds of zombies stay cheap.
import * as THREE from '../lib/three.min.js';
import { GunView } from './gun.js';
import { gunGeometry, heldGun, gunMat, punchMat, punchTime } from './guns.js';
import { COLORS, playerModel, playerLeg, keeperBody, keeperHead, stallModel } from './people.js';
import { makeCar, Smoke } from './car.js';
import { Boxes, shape } from './box.js';
import { Drops } from './drops.js';
import { buildLand, dropLand, Rain, THEMES } from './land.js';
import { Drive } from './drive.js';
import { box, cyl, ball, model, solidMat } from './models.js';
import * as Art from './art.js';
const S = window.S, { T, W, H, CORE, PLAYER, ZOMBIES, CRAWL } = S;
const MIX = (a, n) => a[0] + (a[1] - a[0]) * n;
const MAX_Z = 260;

// ---------- models ----------
// all models face +x and stand on y = 0
const wallModel = () => { // sandbags with spikes: low enough to vault
  const p = []; for (let i = 0; i < 3; i++) p.push(box(12, 9, 34 - (i % 2) * 3, -12 + i * 12, 5, 0, i % 2 ? '#a08a5e' : '#8f7a50'));
  p.push(box(12, 8, 30, -6, 13, 0, '#ab9566'), box(12, 8, 30, 6, 13, 0, '#99855a'));
  for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) p.push(box(3, 20, 3, s * 17, 10, i * 12, '#5b3b20', 0, -s * 0.5), box(20, 3, 3, i * 12, 10, s * 17, '#5b3b20', 0, 0.35));
  return model(p);
};
const baseModel = () => model([box(38, 6, 38, 0, 3, 0, '#3a4045'), box(28, 12, 28, 0, 11, 0, '#565f66'), cyl(9, 11, 8, 0, 20, 0, '#2b3034')]);
// n = upgrades: more armour, more and longer barrels, and stripes to count them by
const trim = (n, y, z) => Array.from({ length: n }, (_, i) => [-1, 1].map((e) => box(2.4, 9, 0.8, -7 + i * 5, y, e * z, '#ffc53a', 0, -0.35))).flat();
const gunHead = (n = 0) => model([box(22, 14, 20, -1, 31, 0, ['#7f98a6', '#6d8a78', '#5b6470', '#3a3340'][n]), box(8, 10, 24, -8, 30, 0, '#4f6470'), box(4, 3, 8, 7, 39, 0, n > 2 ? '#c05cff' : '#ff5a3a'), ...trim(n, 31, 12.4),
  ...(n > 1 ? [-6, 6].flatMap((z) => [28.5, 34.5].map((y) => box(24 + n * 2, 3.4, 3.4, 21 + n, y, z, '#15181a'))) : [-5, 5].map((z) => box(22 + n * 6, 4, 4, 20 + n * 3, 32, z, '#15181a'))),
  ...(n ? [-1, 1].map((e) => box(20, 16, 2, 0, 31, e * 11, '#39434a')) : []), ...(n > 1 ? [box(3, 15, 21, 11, 31.5, 0, '#39434a'), cyl(6, 6, 10, -9, 40, 0, '#4d5d33', 10)] : []), ...(n > 2 ? [box(3, 9, 17, 34, 31.5, 0, '#c9973a'), box(6, 7, 26, -13, 32, 0, '#c9973a')] : [])]);
const cannonHead = (n = 0) => { const r = 1 + n * 0.13, L = 30 + n * 4; return model([box(24, 17, 24, -3, 32, 0, ['#b5703a', '#8d6a3c', '#6b5148', '#3a3340'][n]), box(8, 12, 28, -8, 31, 0, '#7d4a25'), cyl(6 * r, 7 * r, L, 6 + L / 2, 34, 0, '#1b1e20', 10, Math.PI / 2), cyl(8 * r, 8 * r, 6, 6 + L, 34, 0, n > 2 ? '#c9973a' : '#1b1e20', 10, Math.PI / 2), ...trim(n, 32, 14.6),
  ...(n ? [-1, 1].map((e) => box(22, 19, 2, -2, 32, e * 13.2, '#39434a')) : []), ...(n > 1 ? [cyl(8 * r, 8 * r, 4, 17, 34, 0, '#565f66', 10, Math.PI / 2), box(4, 20, 27, -14, 33, 0, '#39434a')] : []), ...(n > 2 ? [box(5, 4, 5, -4, 42, 0, '#c05cff'), cyl(8 * r, 8 * r, 3, 25, 34, 0, '#c9973a', 10, Math.PI / 2)] : [])]); };

const mat = new THREE.Matrix4(), rootM = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(), col = new THREE.Color();
const legGeo = playerLeg();
const s_now = () => performance.now() / 1000;
const nadeModel = model([ball(3.4, 0, 0, 0, '#4d5d33'), cyl(1.3, 1.5, 2, 0, 3.6, 0, '#8a9296', 8), box(1.2, 4.5, 1.4, 1.9, 2.2, 0, '#8a9296', 0, 0.35), box(7.2, 0.7, 7.2, 0, 0, 0, '#3c4928')]);
const XAXIS = new THREE.Vector3(1, 0, 0);
const compose = (x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(v.set(x, y, z), q.setFromEuler(eu.set(rx, ry, rz)), sc.set(sx, sy, sz));

// position, speed, stiffness, damping of the parts of a zombie that swing when it's shot
const SPRINGS = [['lx', 'vx', 150, 13], ['ly', 'vy', 150, 13], ['tw', 'vt', 120, 11], ['nod', 'vn', 210, 13], ['roll', 'vr', 210, 13]];
const blocked = (L, x, y, a) => [22, 46].some((d) => L.solid(Math.floor((x + Math.cos(a) * d) / T), Math.floor((y + Math.sin(a) * d) / T))); // is there a wall within a body's length?
const axis = new THREE.Vector3(), tiltQ = new THREE.Quaternion();
const tilt = (x, y) => { const d = Math.hypot(x, y); return d < 1e-4 ? tiltQ.identity() : tiltQ.setFromAxisAngle(axis.set(y / d, 0, -x / d), d); }; // lean over towards map direction (x, y), by its length in radians

// ---------- zombies near the ground: digging themselves out, falling over, crawling ----------
// A pose is a list of numbers, so any two can be mixed: hip forward, hip height, body lean, roll, turn, head pitch (0 = looks straight ahead),
// then per side arm turned outwards and arm pitch (0 = level), both legs' swing, leg spread, flatness of the body. Limbs are posed relative to the ground, not to the body
const mixp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), ease = (t, a = 0, b = 1) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const HIP = 16.5, STAND = [0, HIP, 0, 0, 0, 0, 0, 0.12, 0, 0.12, 0, 0, 0, 1];
const LIE = [4.4, 4, 5.2, 7.2, 4.6], FLAT = [1, 1, 0.9, 0.7, 1]; // per type: height of the hip when lying down, and how flat the belly gets
const shoulder = (hip, lean) => hip + 13.5 * Math.cos(lean) - 3 * Math.sin(lean), reach = (h) => -Math.asin(Math.max(-0.2, Math.min(0.95, (h - 1.5) / 21))); // arm pitch that puts the hand on the ground
const lying = (t, side = 0) => { const h = LIE[t]; return [-7, h, 1.5, side * 0.2, side * 0.3, -0.75, 0.75 + side, reach(shoulder(h, 1.5)), 0.6 - side, reach(shoulder(h, 1.5)), -1.5, -1.5, 0.16, FLAT[t]]; };
const DIG = [[0, -39, 0.6, -0.6], [0.2, -20, 0.85, -0.85], [0.3, -15.5, 0.9, -0.8], [0.5, -4, 0.72, -0.1], [0.58, -3, 0.95, -0.25], [0.77, 6, 0.8, 0.15], [0.9, 13, 0.5, 0.1], [1, HIP, 0, 0]]; // [how far, hip height, lean, head]: heave, rest, heave
function digPose(u, id) { // arms first, clawing at the air; they come down and push the body up; then one leg steps out
  const i = Math.max(1, DIG.findIndex((d) => d[0] >= u)), [a, b] = [DIG[i - 1], DIG[i]], k = ease(u, a[0], b[0]), [, hip, lean, head] = mixp(a, b, k), s = id % 2 ? 1 : -1, still = (1 - u) * Math.min(1, u * 9);
  const down = reach(shoulder(hip, lean)), arm = (e) => { const w = ease(u, e === s ? 0.31 : 0.39, e === s ? 0.45 : 0.52), up = 1.55 + Math.sin(u * 48 + e * 1.7 + id) * 0.32, off = ease(u, 0.78, 0.98); return [0.3 * w * (1 - off), (up + (down - up) * w) * (1 - off) + 0.12 * off]; };
  const step = Math.acos(Math.max(0.4, Math.min(1, hip / HIP))) * ease(u, 0.66, 0.78), drag = -0.4 * ease(u, 0.76, 0.86) * (1 - ease(u, 0.88, 1)), legs = s > 0 ? [step, drag] : [drag, step];
  return [-13 * (1 - ease(u, 0.3, 0.58)), hip, lean, s * 0.3 * (1 - ease(u, 0.25, 0.55)) + Math.sin(u * 26 + id) * 0.09 * still, Math.sin(u * 17 + id) * 0.14 * still, head, ...arm(-1), ...arm(1), ...legs, 0, 1];
}
function crawlPose(t, p, bite, now) { // p = where in the stroke: an arm reaches far ahead, takes hold and pulls the body past its hand, then the other
  const hip = LIE[t], lean = ([1.3, 1.28, 1.34, 1.43, 1.3][t]) - bite * 0.14, down = reach(shoulder(hip, lean)), sw = Math.sin(p);
  const arm = (e) => { const u = (((p / 6.283 + (e > 0 ? 0.5 : 0)) % 1) + 1) % 1, back = ease(u, 0.6, 1), yaw = u < 0.6 ? 0.05 + (u / 0.6) * 1.3 : 1.35 - back * 1.3, lunge = Math.sin(now * 9 + e * 1.4); return [yaw * (1 - bite) + bite * (0.12 - lunge * 0.14), down + (1 - bite) * 0.6 * Math.sin(Math.PI * back) + bite * (0.32 + lunge * 0.4)]; };
  return [-7 + Math.sin(now * 9) * bite * 2.5, hip, lean, sw * 0.17 * (1 - bite), Math.cos(p) * 0.13 * (1 - bite), 0.02 + Math.sin(p * 2) * 0.06 + Math.sin(now * 9) * bite * 0.16, ...arm(-1), ...arm(1), -1.5 + sw * 0.05, -1.5 - sw * 0.05, 0.14 + sw * 0.05, FLAT[t]];
}
function fallPose(t, s) { // s seconds after its legs gave way
  const f = Math.min(1, s / 0.5), e = f * f, P = mixp(STAND, lying(t), e), up = Math.sin(Math.PI * f); P[7] += up * 0.7; P[9] += up * 0.5; P[1] += s > 0.5 ? Math.max(0, Math.sin((s - 0.5) * 16)) * Math.exp((0.5 - s) * 9) * 2 : 0; // a small bounce
  P[10] = P[11] = -Math.acos(Math.max(0.07, Math.min(1, P[1] / HIP))); return P;
}

export class View {
  static color(id) { return COLORS[id % COLORS.length]; }

  constructor(canvas, phone) { // phone = start with lower quality
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.ratio = Math.min(phone ? 1.25 : 1.5, devicePixelRatio || 1); this.slow = 0; this.limit = 0.028; this.pace = 0; this.before = null; this.baseFov = this.fov = 62; this.shake = 0; this.night = 0;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#1a2226'); this.scene.fog = new THREE.Fog('#1a2226', 1100, 2300);
    this.cam = new THREE.PerspectiveCamera(62, 1, 2, 4200); this.cam.rotation.order = 'YXZ';
    this.sky = new THREE.HemisphereLight('#c4d8e6', '#4a4a35', 1.6); this.sun = new THREE.DirectionalLight('#ffe2b0', 2.6);
    const sh = this.sun.shadow; sh.mapSize.setScalar(phone ? 1024 : 2048); sh.camera.left = sh.camera.bottom = -720; sh.camera.right = sh.camera.top = 720; sh.camera.near = 100; sh.camera.far = 2600; sh.bias = -0.0006; sh.normalBias = 1.5; this.sun.castShadow = true;
    this.scene.add(this.sky, this.sun, this.sun.target);
    this.flash = new THREE.PointLight('#ffc861', 0, 260, 1); this.blast = new THREE.PointLight('#ff8a35', 0, 420, 1); this.glow = new THREE.PointLight('#ffb866', 1, 340, 1); this.glow.position.set(CORE.x + 10, 74, CORE.y + 22); // the lantern on the car
    this.scene.add(this.flash, this.blast, this.glow);
    this.torch = new THREE.SpotLight('#fff1d0', 0, 900, 0.5, 0.7, 0.8); this.scene.add(this.torch, this.torch.target);
    const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(90, 3), new THREE.MeshBasicMaterial({ color: '#f2efdc', fog: false })); this.moon = moon; this.scene.add(moon);
    this.punchLight = new THREE.PointLight('#a04dff', 0, 220, 1); this.punchLight.position.set(CORE.x - 68, 34, CORE.y); this.scene.add(this.punchLight); this.car = makeCar(); this.car.g.position.set(CORE.x, 0, CORE.y); this.scene.add(this.car.g); this.smoke = new Smoke(this.scene); this.puffAt = 0; this.rain = new Rain(this.scene); this.boxes = new Boxes(this.scene); this.drops = new Drops(this.scene);
    this.buildDynamic(); this.setLevel(0); this.film = new Drive(r); r.autoClear = false; r.info.autoReset = false; this.gun = new GunView(r); this.clear();
  }
  add(geo, material = solidMat, cast = true) { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; this.scene.add(m); return m; }
  inst(geo, n, material = solidMat, cast = true, tint = false) {
    const m = new THREE.InstancedMesh(geo, material, n); m.castShadow = cast; m.receiveShadow = cast; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (tint) for (let i = 0; i < n; i++) m.setColorAt(i, col.setRGB(1, 1, 1));
    this.scene.add(m); return m;
  }

  setLevel(i) {
    if (this.lv === i) return; this.lv = i; this.level = S.LEVELS[i]; this.theme = THEMES[this.level.theme]; if (this.land) dropLand(this.land); this.land = buildLand(this.level); this.scene.add(this.land); this.clear(); this.shopUp = 0; this.smoke.list = []; this.night = 0;
    this.setParts(this.level.parts.map(() => false)); this.sky.color.set(this.theme.skyColor); this.moon.visible = !this.theme.rain;
    for (const g of this.racks || []) this.scene.remove(g); this.racks = this.level.guns.map((d) => this.makeRack(d)); this.boxes.set(this.level.boxes);
  }
  setParts(done) { this.car.set(this.level.parts, done); }
  makeRack({ gun, x, y, face }) { // a gun on a wall: chalk outline, boards, the gun
    const g = new THREE.Group(), geo = ((this.wallGuns = this.wallGuns || {})[gun] = this.wallGuns[gun] || gunGeometry(gun)); if (!geo.boundingBox) geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new THREE.Vector3()), size = geo.boundingBox.getSize(new THREE.Vector3()), k = 52 / size.x, h = Math.max(20, size.y * k);
    const mesh = (o, m, z, s, deep = s) => { const q = new THREE.Mesh(o, m); q.scale.set(s, s, deep); q.position.set(-c.x * s, -c.y * s, z - c.z * deep); g.add(q); return q; };
    const back = new THREE.Mesh(model([0, 1, 2].map((i) => box(70 - i * 3, h / 3 + 2.6, 1.5, i - 1, (i - 1) * (h / 3 + 3), 0.8, ['#8a6a48', '#9a7853', '#80613f'][i], 0, (i - 1) * 0.02)).concat([-24, 24].map((q) => box(4, h + 14, 1.2, q, 0, 2, '#6b4f34')))), solidMat); back.receiveShadow = back.castShadow = true; g.add(back);
    this.chalk = this.chalk || new THREE.MeshBasicMaterial({ color: '#e9e4cf' }); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = mesh(geo, this.chalk, 2.9, k, 0.01); q.position.x += a * 0.9; q.position.y += b * 0.9; }
    this.rackMat = this.rackMat || new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.05 }); mesh(geo, this.rackMat, 3 + (size.z * k) / 2, k).castShadow = true; g.position.set(x, 46, y); g.rotation.y = Math.PI / 2 - face; this.scene.add(g); return g;
  }
  drawCar({ now, dt, carHp = 1000, aboard, packing }) { // steam from a broken radiator, black smoke when it has taken a beating
    const { car } = this, x = CORE.x, y = CORE.y; car.update(dt, now, car.ready, !car.ready); car.seat(aboard || []); car.punch(now, packing && shape(packing.gun), [gunMat, punchMat]); punchTime.value = now / 700; this.punchLight.intensity = packing ? 30 + Math.random() * 30 : 12 + Math.sin(now / 500) * 3; if (packing && Math.random() < dt * 5) this.spray(x - 62, y, 2, '#c08aff', 120, 32);
    if (now > this.puffAt) { const bad = carHp < 350; this.puffAt = now + (bad ? 90 : 160); if (bad) this.smoke.puff(x + 40, 30, y + (Math.random() - 0.5) * 20, { color: '#26282a', size: 12, up: 55, life: 2.4 }); else if (car.steams) this.smoke.puff(x + 48, 28, y + (Math.random() - 0.5) * 20, { size: 8 }); else if (car.ready) this.smoke.puff(x - 62, 9, y + 12, { color: '#777a76', size: 5, up: 12, vx: -26, life: 1.2 }); }
    this.smoke.draw(dt);
  }

  buildDynamic() {
    this.zm = ZOMBIES.map((_, t) => t).map((t) => ({ body: this.inst(Art.zBody(t), MAX_Z, solidMat, true, true), head: this.inst(Art.zHead(t), MAX_Z, solidMat, true, true), arm: this.inst(Art.zArm(t), MAX_Z * 2, solidMat, true, true), leg: this.inst(Art.zLeg(t), MAX_Z * 2) }));
    this.bm = { wall: this.inst(wallModel(), 1500), wall1: this.inst(Art.barricade(1), 1500), wall2: this.inst(Art.barricade(2), 1500), wall3: this.inst(Art.barricade(3), 1500), base: this.inst(baseModel(), 600), ...Object.fromEntries([0, 1, 2, 3].flatMap((n) => [['gun' + (n || ''), this.inst(gunHead(n), 600)], ['cannon' + (n || ''), this.inst(cannonHead(n), 600)]])) };
    const bar = new THREE.PlaneGeometry(1, 1); // hp bars, drawn over everything
    const barMat = () => new THREE.MeshBasicMaterial({ depthWrite: false, transparent: true, fog: false });
    this.barBg = this.inst(bar, 1200, barMat(), false); this.barBg.material.color.set('#0b0d0c'); this.barBg.material.opacity = 0.7; this.barBg.renderOrder = 10;
    this.barFg = this.inst(bar, 1200, barMat(), false, true); this.barFg.renderOrder = 11; this.barFg.material.polygonOffset = true; this.barFg.material.polygonOffsetFactor = -1; this.barFg.material.polygonOffsetUnits = -4;
    const glowMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
    this.tracerM = this.inst(new THREE.BoxGeometry(1, 1, 1), 300, glowMat('#ffffff', 0.9), false, true);
    this.boomM = this.inst(new THREE.IcosahedronGeometry(1, 2), 40, glowMat('#ffffff', 0.7), false, true);
    this.gibM = this.inst(new THREE.BoxGeometry(1, 1, 1), 600, new THREE.MeshLambertMaterial(), false, true); this.holeM = [false, true].map((hard) => { const m = this.inst(Art.hole(hard), 160, solidMat, false); m.receiveShadow = true; return m; });
    this.bloodM = this.inst(new THREE.CircleGeometry(1, 9).rotateX(-Math.PI / 2), 240, new THREE.MeshLambertMaterial({ color: '#5a1410', transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false); this.bloodM.receiveShadow = true;
    this.woundM = this.inst(new THREE.BoxGeometry(1, 1, 1), 1600, new THREE.MeshLambertMaterial({ color: '#6b0d08' }), false);
    // build preview
    const line = (o) => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: o, depthWrite: false });
    this.range = this.add(new THREE.RingGeometry(0.985, 1, 64).rotateX(-Math.PI / 2), line(0.6), false);
    this.pad = this.add(new THREE.BoxGeometry(T, 2, T), line(0.55), false);
    const gm = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.6 });
    this.ghosts = { wall: [this.add(this.bm.wall.geometry, gm, false)], gun: [this.add(this.bm.base.geometry, gm, false), this.add(this.bm.gun.geometry, gm, false)], cannon: [this.add(this.bm.base.geometry, gm, false), this.add(this.bm.cannon.geometry, gm, false)] };
    this.nadeM = this.inst(nadeModel, 60); this.blinkM = this.inst(new THREE.IcosahedronGeometry(1, 1), 60, glowMat('#ff3b28', 0.9), false);
    this.guns = S.GUNS.map((_, i) => heldGun(i)); this.players = new Map(); this.zs = new Map();
    this.shop = new THREE.Group(); this.shop.visible = false; this.shopUp = 0; this.scene.add(this.shop);
    const part = (geo) => { const m = new THREE.Mesh(geo, solidMat); m.castShadow = m.receiveShadow = true; this.shop.add(m); return m; };
    part(stallModel()); this.keeper = new THREE.Group(); this.keeper.position.z = -4; this.shop.add(this.keeper); this.keeper.add(part(keeperBody())); this.keeperHead = part(keeperHead()); this.keeper.add(this.keeperHead);
    for (const [i, x, y] of [[3, -21, 46], [2, -21, 34]]) { const m = part(gunGeometry(i)); m.material = gunMat; m.scale.setScalar(0.62); m.position.set(x, y, -14.4); }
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
    const turn = Math.atan2(y - at.y, x - at.x) - at.face, side = Math.atan2(Math.sin(turn), Math.cos(turn)); const lean = Math.max(-0.25, Math.min(0.25, side)); this.keeper.rotation.y = -Math.PI / 2 - lean; this.keeperHead.rotation.set(0, lean - Math.max(-1.1, Math.min(1.1, side)), Math.sin(now / 900) * 0.03 - 0.04, 'YXZ'); this.keeper.position.y = Math.sin(now / 600) * 0.6 - 52 * (1 - this.staff) ** 2; // ducks behind the counter
    const away = Math.hypot(x - at.x, y - at.y), k = Math.max(0.45, Math.min(2.5, away / 330)) * up; this.shopTag.material.opacity = Math.max(0, Math.min(1, (away - 170) / 80)); // no need for the sign when you stand in front of it
    this.shopTag.scale.set(80 * k, 30 * k, 1); this.shopTag.position.set(at.x, 84 + 14 * k, at.y);
  }

  clear() { // new connection: forget everything that belonged to the old game
    for (const p of this.players.values()) this.dropPlayer(p); this.players.clear(); this.zs.clear();
    this.aim = new Map(); this.corpses = []; this.tracers = []; this.booms = []; this.gibs = []; this.holes = []; this.blood = []; this.bloodAt = 0;
  }
  dropPlayer(p) { this.scene.remove(p.g); p.label.material.map.dispose(); p.label.material.dispose(); p.long.dispose(); p.short.dispose(); }

  // ---------- events ----------
  shot(src, x, y, x2, y2, h2, own) {
    const id = +src.slice(1), turret = src[0] === 'b', a = Math.atan2(y2 - y, x2 - x), p = this.players.get(id), c = Math.cos(a), n = Math.sin(a);
    let A; // where the tracer starts: my gun's muzzle, a turret barrel, or a teammate's gun
    if (own) { A = this.gun.muzzle(); const k = Math.tan((this.fov * Math.PI) / 360) / Math.tan((this.gun.cam.fov * Math.PI) / 360); A.x *= k; A.y *= k; this.cam.localToWorld(A); } // the gun is drawn with its own lens: same spot on the screen
    else if (turret) { this.aim.set(id, { a, kick: 1 }); A = new THREE.Vector3(x + c * 28, 32, y + n * 28); }
    else { if (p) p.kick = 1; A = new THREE.Vector3(x + c * 34 - n * 8, 27 + (p ? p.hop : 0), y + n * 34 + c * 8); }
    const B = new THREE.Vector3(x2, h2, y2); if (A.distanceTo(B) > 20) this.tracers.push({ A, B, life: 0.06, c: (own ? this.gun.guns[this.gun.gun].punched : !turret && p && p.punched) ? '#b45cff' : '#ffe28a' }); if (this.tracers.length > 300) this.tracers.shift();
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
    if (st.pose) h = (z.h * (19 + Math.random() * 13)) / 46; // lying or half buried: anywhere on the body
    const c = st.crawl ? -1 : -Math.cos(rel), n = -Math.sin(rel), side = (Math.random() - 0.5) * 7; // the side of the body facing the shooter
    if (st.pose && head) h = z.h * (0.82 + Math.random() * 0.14); st.wounds.push(head ? [2 + (st.crawl ? 1 : c) * 5.6 - n * side * 0.6, Math.max(1, Math.min(9, (h * 46) / z.h - 35)), n * 5.6 + c * side * 0.6, 1.6 + Math.random(), 1] : [1 + c * 4.6 - n * side * 0.5, Math.max(18, Math.min(32, (h * 46) / z.h)), n * 8 + c * side, 1.8 + Math.random() * 1.4, 0]); if (st.wounds.length > 9) st.wounds.shift();
  }
  jet(x, y, h, a, n, speed) { // drops thrown along the direction of the shot, a few straight back
    for (let i = 0; i < n; i++) { const b = a + (Math.random() - 0.5) * 0.9 + (Math.random() < 0.2 ? Math.PI : 0), s = speed * (0.35 + Math.random() * 0.8); this.gibs.push({ x, y, h, vx: Math.cos(b) * s, vy: Math.sin(b) * s, vh: 20 + Math.random() * 110, s: 0.9 + Math.random() * 2, c: Math.random() < 0.5 ? '#8a1610' : '#5f0d09', life: 0.5 + Math.random() * 0.4 }); }
    if (this.gibs.length > 600) this.gibs.splice(0, this.gibs.length - 600);
  }
  soil(x, y) { const hard = this.theme === THEMES.farm && this.level.hard(Math.floor(x / T), Math.floor(y / T)); return { hard, colors: hard ? ['#4b4136', '#5f5b54', '#3a3129'] : ['#4d3b26', '#3a2c1b', '#5e4a30'] }; }
  rise(x, y, type) { // the ground breaks open; drawZombies does the rest
    const k = ZOMBIES[type].r / 14, { colors } = this.soil(x, y); for (const c of colors) this.spray(x, y, 5, c, 75 * k, 2, 0.6); this.smoke.puff(x, 3, y, { color: '#6b5a45', size: 11 * k, up: 12, life: 1.2 });
  }
  fell(x, y, type, id) { // its legs are gone
    const k = ZOMBIES[type].r / 14, st = this.zs.get(id); this.spray(x, y, 7, '#7a1a14', 110 * k, 10 * k); this.splat(x, y, 9 * k, Math.random() * 6); if (st) { if (st.down === undefined) st.down = 0; this.splat(x + Math.cos(st.a) * 9, y + Math.sin(st.a) * 9, 6 * k, st.a); }
  }
  splat(x, y, r, a) { this.blood[this.bloodAt] = compose(x, 0.6, y, 0, -a, 0, r * (1.2 + Math.random()), 1, r); this.bloodAt = (this.bloodAt + 1) % 240; this.bloodDirty = true; }

  fire(gun) { this.gun.fire(gun); this.flash.position.copy(this.cam.localToWorld(v.set(6, -4, -40))); this.flash.intensity = 60; }
  quake(x, y, s) { this.shake = s; this.shakeAt = { x, y }; }
  boom(x, y, r) {
    if (r > 100) { this.quake(x, y, 0.4); this.spray(x, y, 26, '#4a4238', 330); this.blood[this.bloodAt] = compose(x, 0.5, y, 0, 0, 0, 34, 1, 34); this.bloodAt = (this.bloodAt + 1) % 240; this.bloodDirty = true; } this.booms.push({ x, y, r, life: 0.35, c: '#ff8a35' }); this.blast.position.set(x, 50, y); this.blast.intensity = 160; this.spray(x, y, 10, '#5a5046', 220); }
  nuke() { this.quake(this.cam.position.x, this.cam.position.z, 1.4); }
  pop(x, y, type) { // a bloater bursts, or a clown: confetti and what's left of it
    this.quake(x, y, 0.25);
    if (type === 4) {
      this.booms.push({ x, y, r: S.BURST[4].radius, life: 0.35, c: '#ff8a35' }); this.blast.position.set(x, 50, y); this.blast.intensity = 140; this.spray(x, y, 12, '#7a1a14', 240, 26);
      for (const c of ['#ff4fa8', '#ffd23e', '#3ec9ff', '#7be04a', '#b46cff']) { this.spray(x, y, 9, c, 280, 34, 0.7); this.smoke.puff(x + (Math.random() - 0.5) * 50, 20, y + (Math.random() - 0.5) * 50, { color: c, size: 15, up: 30, life: 1.1 }); }
      return;
    }
    this.booms.push({ x, y, r: S.BURST[3].radius, life: 0.35, c: '#9fc92e' }); for (const [n, c, v] of [[26, '#a9c234', 300], [16, '#6d7d22', 240], [14, '#7a1a14', 260]]) this.spray(x, y, n, c, v, 26);
    for (let i = 0; i < 9; i++) this.smoke.puff(x + (Math.random() - 0.5) * 60, 16, y + (Math.random() - 0.5) * 60, { color: '#a7bd4a', size: 22, up: 18, life: 1.6 });
  }
  die(x, y, type, id, a = 0, push = 1, head = 0) { // the body goes down the way the shot pushed it; explosions throw it
    const st = this.zs.get(id) || this.fresh(type, a + Math.PI), soft = 14 / ZOMBIES[type].r, blast = push >= 2, fa = blocked(this.level, x, y, a) ? a + Math.PI : a; // no room to fall that way: drop towards the shooter
    if (type === 4) { this.corpses.push({ id, gone: true, t: 0 }); return; } // nothing left, see pop
    const low = st.pose; if (low && !blast) push *= 0.3; // already on (or in) the ground: it slumps
    this.corpses.push({ id, type, st, low, x, y, a, fa, h: 0, t: 0, side: Math.random() - 0.5, back: Math.cos(fa - st.a) < 0 ? 1 : -1, v: (blast ? push * 65 : low ? push * 45 : 25 + push * 45) * soft * (low && !st.crawl && !blast ? 0 : 1), vh: blast ? push * 62 * soft : 0, spin: blast ? (Math.random() - 0.5) * 8 : 0, nohead: head }); if (this.corpses.length > 60) this.corpses.shift();
    if (head) { const h = low ? Math.max(6, st.top || 0) * 0.8 : ZOMBIES[type].h * 0.86; this.spray(x, y, 7, Art.ZSKIN[type], 120, h); this.spray(x, y, 9, '#7a1a14', 150, h); this.jet(x, y, h, a, 10, 240); }
    const k = ZOMBIES[type].r / 14; this.spray(x, y, type === 2 ? 12 : 5, '#7a1a14', 130 * k); this.spray(x, y, 3, Art.ZSKIN[type], 110 * k);
    this.blood[this.bloodAt] = compose(x, 0.6, y, 0, Math.random() * 6, 0, 14 * k + Math.random() * 10, 1, 11 * k + Math.random() * 8); this.bloodAt = (this.bloodAt + 1) % 240; this.bloodDirty = true;
  }
  fresh(type, a) { return { type, a, hp: 100, hit: 0, walk: Math.random() * 6, born: 0, still: 0, wounds: [], lx: 0, ly: 0, vx: 0, vy: 0, tw: 0, vt: 0, nod: 0, vn: 0, roll: 0, vr: 0 }; } // l = lean, tw = twist, nod/roll = head, v.. = their speeds
  spray(x, y, n, color, speed, h = 24, size = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = speed * (0.3 + Math.random() * 0.7); this.gibs.push({ x, y, h, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vh: 80 + Math.random() * 160, s: (1.5 + Math.random() * 4) * size, c: color, life: 0.9 + Math.random() * 0.5 }); }
    if (this.gibs.length > 600) this.gibs.splice(0, this.gibs.length - 600);
  }

  // ---------- per frame ----------
  draw(s) {
    this.r.info.reset();
    const { dt, now } = s, w = innerWidth, h = innerHeight, t = now / 1000;
    if (this.w !== w || this.h !== h || this.setRatio !== this.ratio) { this.w = w; this.h = h; this.setRatio = this.ratio; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    // slow machine? lower the resolution first, then drop shadows
    if (!document.hidden && dt < 0.19) { this.slow = Math.max(0, this.slow + (dt > this.limit ? dt : -dt)); this.pace += (dt - this.pace) * 0.03; }
    if (this.slow > 2.5) {
      this.slow = 0; const b = this.before; this.before = { pace: this.pace, ratio: this.ratio };
      // steady 30 fps and lowering didn't help: the phone caps it (battery saver). Undo that, and only act again when it gets slower than this
      if (b && Math.abs(this.pace - 1 / 30) < 0.002 && this.pace > b.pace * 0.94) { this.ratio = b.ratio; this.limit = 0.04; this.before = null; }
      else if (this.ratio > 0.8) this.ratio = Math.max(0.75, this.ratio * 0.75); else this.sun.castShadow = false;
    }

    if (s.film) { this.film.draw({ ...s.film, dt, now, w, h }); return; }
    const base = s.menu ? 62 : this.baseFov, fov = s.aim ? (base * 38) / 62 / (S.GUNS[s.gun]?.zoom || 1) : s.run ? base + 6 : base; this.torch.angle = Math.min(0.75, (0.5 * base) / 62); if (Math.abs(this.fov - fov) > 0.05) { this.fov += (fov - this.fov) * Math.min(1, dt * 12); this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    this.shake = Math.max(0, this.shake - dt); const near = Math.max(0, 1 - Math.hypot(s.x - (this.shakeAt || CORE).x, s.y - (this.shakeAt || CORE).y) / 700), k = this.shake * near * 0.05; // the car taking hits shakes the ground nearby
    this.cam.position.set(s.x, s.eye, s.y); if (s.menu) this.cam.position.set(CORE.x - Math.cos(s.a) * 480, 210, CORE.y - Math.sin(s.a) * 480);
    this.cam.rotation.set(s.v + (Math.random() - 0.5) * k, -s.a - Math.PI / 2 + (Math.random() - 0.5) * k, s.gun === -1 ? 0.5 : 0); this.cam.updateMatrixWorld();
    this.night += ((s.wave ? 1 : 0) - this.night) * Math.min(1, dt * 0.7); const n = this.night; // it gets darker while a wave is on
    const th = this.theme; this.sky.intensity = MIX(th.sky, n); this.sun.intensity = MIX(th.sun, n); this.sun.color.set(th.sunColor[0]).lerp(col.set(th.sunColor[1]), n); this.glow.intensity = 6 + n * 14 + Math.sin(t * 5) * 2;
    const fx = s.menu ? CORE.x : s.x + Math.cos(s.a) * 420, fy = s.menu ? CORE.y : s.y + Math.sin(s.a) * 420, gx = Math.round(fx / 8) * 8, gy = Math.round(fy / 8) * 8; // shadows cover what's ahead
    this.sun.position.set(gx - 620, 900, gy + 420); this.sun.target.position.set(gx, 0, gy); // snapped so shadow edges don't crawl
    this.scene.fog.color.set(th.fog[0]).lerp(col.set(th.fog[1]), n); this.scene.background.copy(this.scene.fog.color); this.scene.fog.near = MIX(th.near, n); this.scene.fog.far = MIX(th.far, n); this.moon.position.set(this.cam.position.x - 1500, 1050, this.cam.position.z - 2600);
    this.torch.intensity = s.menu ? 0 : n * th.torch; const d = v.set(0, 0, -1).applyQuaternion(this.cam.quaternion); this.torch.position.copy(this.cam.position); this.torch.target.position.copy(this.cam.position).addScaledVector(d, 200); this.torch.target.updateMatrixWorld();
    this.flash.intensity *= Math.exp(-dt * 28); this.blast.intensity *= Math.exp(-dt * 10);
    this.drawCar(s); this.boxes.draw(s, this.cam, n); this.drops.draw(s); this.rain.draw(this.cam, now, th.rain);

    this.right = v.set(1, 0, 0).applyQuaternion(this.cam.quaternion).clone(); this.bars = 0; this.drawZombies(s); this.drawPlayers(s); this.drawBuilds(s); this.drawNades(s); this.drawFx(dt); this.drawGhost(s); this.drawShop(s);
    for (const m of [this.barBg, this.barFg]) { m.count = this.bars; m.instanceMatrix.needsUpdate = true; } this.barFg.instanceColor.needsUpdate = true;
    this.r.clear(); this.r.render(this.scene, this.cam); if (!s.menu && s.gun >= 0) this.gun.render(s, this.cam.aspect, this.night);
  }
  bar(x, y, hgt, w, f, color) {
    if (this.bars >= 1200) return; f = Math.max(0, Math.min(1, f)); const i = this.bars++, k = this.near(x, y), h = 5 * k; w *= k; // smaller up close, so they don't fill the screen
    this.barBg.setMatrixAt(i, mat.compose(v.set(x, hgt, y), this.cam.quaternion, sc.set(w + 2 * k, h + 2 * k, 1))); this.barFg.setMatrixAt(i, mat.compose(v.set(x, hgt, y).addScaledVector(this.right, (-w * (1 - f)) / 2), this.cam.quaternion, sc.set(w * f || 0.001, h, 1))); this.barFg.setColorAt(i, col.set(color));
  }

  near(x, y) { return Math.max(0.22, Math.min(1.3, Math.hypot(x - this.cam.position.x, y - this.cam.position.z) / 260)); }

  dip(x, y) { return this.level.isWet(Math.floor(x / T), Math.floor(y / T)) ? PLAYER.wade : 0; } // in the river

  drawZombies({ zombies, dt, now }) {
    const n = this.zm.map(() => 0), t = now / 1000, step = Math.min(dt, 0.04), seen = new Set(), dead = new Set(this.corpses.map((c) => c.id)); this.wounds = 0; this.lastRisers = this.risers; this.risers = 0;
    for (const z of zombies) {
      if (dead.has(z.id)) continue; // already falling
      const m = this.zm[z.type], i = n[z.type]; if (i >= MAX_Z) continue; n[z.type]++; seen.add(z.id);
      let st = this.zs.get(z.id); if (!st) this.zs.set(z.id, (st = this.fresh(z.type, Math.atan2(CORE.y - z.y, CORE.x - z.x))));
      if (z.hp < st.hp) st.hit = 1; st.hp = z.hp; for (const [p, w, stiff, damp] of SPRINGS) { st[w] -= (st[p] * stiff + st[w] * damp) * step; st[p] += st[w] * step; } st.hit = Math.max(0, st.hit - dt * 7); st.born = Math.min(1, st.born + dt * 3); const rising = z.up < 1, k0 = (ZOMBIES[z.type].r / 14) * (z.type === 2 ? 1.2 : 1);
      const went = Math.hypot(z.x - (st.x ?? z.x), z.y - (st.y ?? z.y)); st.x = z.x; st.y = z.y;
      const speed = Math.hypot(z.dx, z.dy), moving = !rising && speed > (z.crawl ? 0.1 : 0.8);
      if (moving) { const d = Math.atan2(z.dy, z.dx) - st.a; st.a += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * (z.crawl ? 3 : 8)); }
      if (rising || z.crawl || st.down !== undefined) { this.drawLow(m, i, z, st, k0, { dt, now, went, rising }); continue; } st.pose = null; st.stood = true; st.still += ((moving ? 0 : 1) - st.still) * Math.min(1, dt * 9);
      st.walk += dt * (moving ? 3 + speed * 1.1 : 0);
      const k = k0 * st.born, sw = Math.sin(st.walk), bite = st.still * Math.sin(t * 9 + z.id) * 0.5;
      const flail = Math.min(1, Math.hypot(st.lx, st.ly) * 3);
      rootM.compose(v.set(z.x + st.lx * 14, this.dip(z.x, z.y), z.y + st.ly * 14), q.setFromEuler(eu.set(sw * 0.07, -st.a + st.tw, st.still * -0.12 + bite * 0.12, 'YXZ')).premultiply(tilt(st.lx, st.ly)), sc.set(k, k, k * (z.type === 2 ? 1.2 : 1))); eu.order = 'XYZ';
      m.body.setMatrixAt(i, rootM);
      for (const e of [0, 1]) {
        const side = e ? 1 : -1;
        m.arm.setMatrixAt(i * 2 + e, compose(3, 30, side * 9, 0, side * flail * -0.7, (z.type === 4 ? 0.85 + Math.sin(t * 15 + z.id + side * 1.3) * 0.65 : 0.12) + sw * side * 0.15 + bite - flail * 0.6).premultiply(rootM)); m.leg.setMatrixAt(i * 2 + e, compose(0, 16.5, side * 4.5, 0, 0, sw * side * 0.6 * (1 - st.still)).premultiply(rootM));
      }
      const headM = compose(3, 35, 0, st.roll, 0, st.nod).premultiply(rootM); m.head.setMatrixAt(i, headM); this.drawWounds(st, rootM, headM);
      this.tint(m, i, 1 + st.hit * 0.9);
      if (z.hp < 100) this.bar(z.x, z.y, 58 * k, z.type === 2 ? 44 : 28, z.hp / 100, '#ff4a38');
    }
    this.corpses = this.corpses.filter((c) => (c.t += dt) < 3);
    for (const c of this.corpses) { // topple over, lie there, sink away
      if (c.gone) continue; const m = this.zm[c.type], i = n[c.type]; if (i >= MAX_Z) continue; n[c.type]++;
      const f = Math.min(1, c.t / 0.42), fall = f * f * 1.5, k = (ZOMBIES[c.type].r / 14) * (c.type === 2 ? 1.2 : 1), flop = Math.min(1, c.t / 0.6), st = c.st;
      if (c.v > 1) { const x = c.x + Math.cos(c.a) * c.v * dt, y = c.y + Math.sin(c.a) * c.v * dt; if (blocked(this.level, x, y, c.a) || blocked(this.level, x, y, c.fa)) c.v = 0; else { c.x = x; c.y = y; } c.v *= Math.exp(-dt * (c.h > 0 ? 0.6 : 5)); }
      if (c.vh || c.h > 0) { c.vh -= 480 * dt; c.h += c.vh * dt; if (c.h <= 0) { c.h = c.vh = c.spin = 0; } } st.tw += c.spin * dt;
      if (c.low) { // it was crawling or not even out yet: goes limp where it is, down to the hole it came from
        if (!c.end) { const hip = c.low[1], out = st.crawl || c.vh > 0; c.end = lying(c.type, c.side * 0.7); if (!out) { c.end[0] = 0; c.end[1] = hip < -8 ? hip - 14 : Math.max(1.5, Math.min(LIE[c.type], hip - 3)); if (hip < -8) { c.end[2] = 0.9; c.end[7] = c.end[9] = 0.5; } else { c.end[2] = Math.acos(Math.max(0.07, Math.min(0.75, (6.5 - c.end[1]) / 13.5))); c.end[7] = c.end[9] = reach(shoulder(c.end[1], c.end[2])); } } }
        this.pose(m, i, c.x, c.y, c.h - Math.max(0, c.t - 2.3) * 22, k, st, mixp(c.low, c.end, ease(c.t, 0, 0.35)), c.nohead); this.tint(m, i, 1); continue;
      }
      rootM.compose(v.set(c.x, c.h + 5 * f - Math.max(0, c.t - 2.3) * 22, c.y), q.setFromEuler(eu.set(c.side * f, -st.a + st.tw, 0, 'YXZ')).premultiply(tilt(Math.cos(c.fa) * fall, Math.sin(c.fa) * fall)), sc.set(k, k, k)); eu.order = 'XYZ'; m.body.setMatrixAt(i, rootM);
      const headM = compose(3, 35, 0, c.side * f, 0, st.nod + 0.35 * f * c.back, c.nohead ? 0.001 : 1).premultiply(rootM); m.head.setMatrixAt(i, headM); this.drawWounds(st, rootM, c.nohead ? null : headM);
      for (const e of [0, 1]) { const side = e ? 1 : -1; m.arm.setMatrixAt(i * 2 + e, compose(3, 30, side * 9, 0, side * -0.7 * flop, 0.12 + flop * 1.1 * c.back).premultiply(rootM)); m.leg.setMatrixAt(i * 2 + e, compose(0, 16.5, side * 4.5, side * -0.2 * flop, 0, side * 0.25 * flop).premultiply(rootM)); }
      this.tint(m, i, 1);
    }
    this.zm.forEach((m, i) => { m.body.count = m.head.count = n[i]; m.arm.count = m.leg.count = n[i] * 2; for (const x of [m.body, m.head, m.arm, m.leg]) x.instanceMatrix.needsUpdate = true; m.body.instanceColor.needsUpdate = m.head.instanceColor.needsUpdate = m.arm.instanceColor.needsUpdate = true; });
    this.drawHoles(dt); this.woundM.count = this.wounds; this.woundM.instanceMatrix.needsUpdate = true;
    if (this.zs.size > seen.size + 50) for (const id of this.zs.keys()) if (!seen.has(id)) this.zs.delete(id);
  }

  tint(m, i, f) { col.setRGB(f, f, f); m.body.setColorAt(i, col); m.head.setColorAt(i, col); m.arm.setColorAt(i * 2, col); m.arm.setColorAt(i * 2 + 1, col); }
  // One zombie in a pose (see STAND). Bullets still knock it about, but less than when it stands
  pose(m, i, x, y, h, k, st, P, nohead) {
    const [fwd, hip, lean, roll, turn, head, , , , , , , spread, flat] = P, a = -st.a + st.tw * 0.5, c = Math.cos(a), n = -Math.sin(a), kz = k * (st.type === 2 ? 1.2 : 1), low = 1 - 0.6 * ease(lean, 0, 0.8);
    rootM.compose(v.set(x + c * fwd * k + st.lx * 12 * low, h + hip * k, y + n * fwd * k + st.ly * 12 * low), q.setFromEuler(eu.set(roll, a + turn, -lean, 'YXZ')).premultiply(tilt(st.lx * low, st.ly * low)), sc.set(k * flat, k, kz * (2 - flat) ** 0.5)).multiply(mat.makeTranslation(0, -HIP, 0)); m.body.setMatrixAt(i, rootM);
    const limb = (jx, jy, jz, rx, ry, rz, s = 1) => { const at = v.set(jx, jy, jz).applyMatrix4(rootM); return new THREE.Matrix4().compose(at, q.setFromEuler(eu.set(rx, a + ry, rz, 'YXZ')), sc.set(k * s, k * s, kz * s)); };
    for (const [e, side] of [[0, -1], [1, 1]]) { const flail = Math.min(1, Math.hypot(st.lx, st.ly) * 2); m.arm.setMatrixAt(i * 2 + e, limb(3, 30, side * 9, 0, turn - side * (P[6 + e * 2] + flail * 0.4), P[7 + e * 2] + flail * 0.2)); m.leg.setMatrixAt(i * 2 + e, limb(0, HIP, side * 4.5, 0, turn * -0.5 + side * spread, P[10 + e]).multiply(mat.makeRotationY(-side * spread * 3))); }
    const headM = limb(3, 35, 0, st.roll * 0.6 + roll * 0.5, turn * 0.3, head + st.nod * 0.5, nohead ? 0.001 : 1); eu.order = 'XYZ'; m.head.setMatrixAt(i, headM); this.drawWounds(st, rootM, nohead ? null : headM); return v.set(1.8, 11, 0).applyMatrix4(headM).y; // how high its head is
  }
  drawLow(m, i, z, st, k, { dt, now, went, rising }) { // digging itself out, or on its belly
    const u = z.up; let P, bar = 0; st.born = 1; st.walk = rising ? 0 : st.walk;
    if (rising) {
      P = digPose(u, z.id); this.risers++; if (!st.hole) { const { hard, colors } = this.soil(z.x, z.y); st.hole = { x: z.x, y: z.y, k: k * (0.95 + Math.random() * 0.15), hard, turn: Math.random() * 6, colors, grow: 0 }; this.holes.push(st.hole); if (this.holes.length > 160) this.holes.shift(); }
      const o = st.hole; o.t = 0; o.grow = Math.max(o.grow, ease(u, 0, 0.4)); if (u > 0.02 && u < 0.85 && Math.random() < dt * 14 * Math.min(1, 14 / (this.lastRisers || 1))) { const b = Math.random() * 6.28; this.spray(z.x + Math.cos(b) * 9 * k, z.y + Math.sin(b) * 9 * k, 2, o.colors[Math.floor(Math.random() * 3)], 55 * k, 3, 0.5); }
    } else {
      if (st.down === undefined) st.down = st.stood ? 0 : 9; st.crawl = true; st.down += dt; const moving = went > 0 || st.idle < 0.15; st.idle = went > 0 ? 0 : (st.idle || 0) + dt; st.crept = (st.crept ?? z.id * 2) + Math.min(went, 12) * (0.224 / k); // the hand on the ground stays where it is
      st.still += ((moving || st.down < CRAWL.down + 0.1 ? 0 : 1) - st.still) * Math.min(1, dt * 8); const go = ease(st.down, CRAWL.down - 0.25, CRAWL.down + 0.25); P = go < 1 ? fallPose(z.type, st.down) : null; if (go > 0) { const C = crawlPose(z.type, st.crept, st.still, now / 1000 + z.id); P = P ? mixp(P, C, go) : C; }
    }
    st.pose = P; const dip = this.dip(z.x, z.y) * (rising ? 1 : 0.4), top = (st.top = this.pose(m, i, z.x, z.y, dip, k, st, P)); this.tint(m, i, 1 + st.hit * 0.9); bar = rising ? top + 12 * k : dip + Math.max(23 * k, Math.min(58 * k, top + 7 * k));
    if (z.hp < 100 && (!rising || u > 0.45)) this.bar(z.x, z.y, bar, z.type === 2 ? 44 : 28, z.hp / 100, '#ff4a38');
  }
  drawHoles(dt) { // they stay a while, then settle
    const n = [0, 0]; this.holes = this.holes.filter((o) => (o.t += dt) < 10);
    for (const o of this.holes) { const e = +o.hard, gone = ease(o.t, 6.5, 10), s = o.k * (0.45 + 0.55 * o.grow); this.holeM[e].setMatrixAt(n[e]++, compose(o.x, gone * -4.5 * o.k, o.y, 0, o.turn, 0, s, s * (0.2 + 0.8 * o.grow), s)); }
    this.holeM.forEach((m, e) => { m.count = n[e]; m.instanceMatrix.needsUpdate = true; });
  }

  drawWounds(st, body, head) { for (const [x, y, z, r, onHead] of st.wounds) { if (this.wounds >= 1600) return; if (!onHead || head) this.woundM.setMatrixAt(this.wounds++, compose(x, y, z, 0, 0, 0, r).premultiply(onHead ? head : body)); } }

  punched() { this.spray(CORE.x - 66, CORE.y, 24, '#c08aff', 200, 34); this.booms.push({ x: CORE.x - 70, y: CORE.y, r: 40, life: 0.35, c: '#a04dff' }); }
  makePlayer(p) {
    const g = new THREE.Group(), part = (geo) => { const m = new THREE.Mesh(geo, solidMat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const o = { g, long: playerModel(View.color(p.id)), short: playerModel(View.color(p.id), true), body: part(legGeo), gun: part(this.guns[0]), legs: [part(legGeo), part(legGeo)], x: p.x, y: p.y, walk: 0, hop: 0, kick: 0, fall: 0 };
    o.gun.material = gunMat; o.legs[0].position.set(0, 16.5, -4.5); o.legs[1].position.set(0, 16.5, 4.5);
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
      if (p.me) { if (this.myLook !== p.id) { this.myLook = p.id; this.gun.dress(View.color(p.id)); } o.g.visible = false; continue; }
      const moved = Math.hypot(p.x - o.x, p.y - o.y), dir = Math.atan2(p.y - o.y, p.x - o.x); o.x = p.x; o.y = p.y; if (moved > 0.3 && moved < 60) { o.walk += moved * 0.085; o.go = 1; } else o.go = Math.max(0, (o.go || 0) - dt * 8);
      const air = p.air && !p.dead; o.hop = p.dead ? 0 : p.z; if (air) o.go = 0; o.tuck = (o.tuck || 0) + ((air ? 1 : 0) - (o.tuck || 0)) * Math.min(1, dt * 14);
      o.fall += ((p.dead ? 1 : 0) - o.fall) * Math.min(1, dt * 9); o.kick = Math.max(0, o.kick - dt * 12);
      o.g.position.set(p.x, o.hop + o.fall * 7 + Math.abs(Math.sin(o.walk)) * 1.5 * o.go, p.y); o.g.rotation.set(0, -p.a, o.fall * 1.5, 'YXZ'); o.low = (o.low || 0) + ((p.low ? 1 : 0) - (o.low || 0)) * Math.min(1, dt * 12); o.g.scale.y = 1 - o.low * 0.35;
      o.gun.geometry = this.guns[p.gun]; o.gun.material = p.punched ? punchMat : gunMat; o.punched = p.punched; o.body.geometry = S.GUNS[p.gun].hand ? o.short : o.long; o.re = (o.re || 0) + ((p.reloading ? 1 : 0) - (o.re || 0)) * Math.min(1, dt * 10); const rz = -o.re * (0.75 + Math.sin(s_now() * 9) * 0.12); o.gun.rotation.z = rz; // reloading: muzzle down, hands busy
      o.gun.position.set(12 - (12 * Math.cos(rz) - 24 * Math.sin(rz)) - o.kick * 4, 24 - (12 * Math.sin(rz) + 24 * Math.cos(rz)), 0);
      const sw = Math.sin(o.walk) * 0.7 * o.go, back = Math.cos(dir - p.a) < -0.2 ? -1 : 1; o.legs[0].rotation.z = sw * back + o.tuck * 0.7; o.legs[1].rotation.z = -sw * back - o.tuck * 0.5;
      o.help = Math.max(0, (o.help || 0) - dt); o.helpTag.visible = o.help > 0; const hk = Math.max(0.35, Math.hypot(p.x - this.cam.position.x, p.y - this.cam.position.z) / 330) * (1 + Math.max(0, o.help - 2.7) * 2 + Math.sin(o.help * 14) * 0.05); if (o.help > 0) { o.helpTag.scale.set(80 * hk, (30 * hk) / o.g.scale.y, 1); if (p.dead) o.helpTag.position.set(30, 0, 0); else o.helpTag.position.set(0, (62 + 34 * hk) / o.g.scale.y, 0); } // grows with distance: readable from anywhere
      const lk = this.near(p.x, p.y); o.label.scale.set(90 * lk, (17 * lk) / o.g.scale.y, 1); o.label.position.y = (60 + 14 * lk) / o.g.scale.y; o.label.visible = !p.dead; o.talkTag.visible = !!p.talking; if (p.talking) { const z = 15 * lk * (1 + Math.sin(performance.now() / 90) * 0.08); o.talkTag.scale.set(z, z / o.g.scale.y, 1); if (p.dead) o.talkTag.position.set(20, 0, 0); else o.talkTag.position.set(0, (60 + 28 * lk) / o.g.scale.y, 0); } if (!p.dead) this.bar(p.x, p.y, 62 + o.hop, 36, p.hp / PLAYER.hp, '#7dff6a');
    }
    for (const [id, o] of this.players) if (!seen.has(id)) { this.dropPlayer(o); this.players.delete(id); }
  }

  drawBuilds({ builds, dt }) {
    const n = Object.fromEntries(Object.keys(this.bm).map((k) => [k, 0])), put = (k, m) => { if (n[k] < this.bm[k].instanceMatrix.count) this.bm[k].setMatrixAt(n[k]++, m); };
    for (const [i, b] of builds) {
      const x = ((i % W) + 0.5) * T, y = (Math.floor(i / W) + 0.5) * T, up = b.n || 0, hp = b.hp / S.buildHp(b.k, up);
      if (b.k === 'wall') { const low = 0.7 + up * 0.06; put(up ? 'wall' + up : 'wall', compose(x, 0, y, 0, (i % 2) * Math.PI / 2, 0, 1, low + (1 - low) * hp, 1)); }
      else { const a = this.aim.get(i); if (a) a.kick = Math.max(0, a.kick - dt * 10); const an = a ? a.a : Math.atan2(y - CORE.y, x - CORE.x), k = a ? a.kick * 4 : 0; put('base', compose(x, 0, y, 0, 0, 0)); put(b.k + (up || ''), compose(x - Math.cos(an) * k, 0, y - Math.sin(an) * k, 0, -an, 0)); }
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
    for (const e of this.tracers) { const f = e.life / 0.06, L = e.A.distanceTo(e.B); this.tracerM.setColorAt(i, col.set(e.c)); this.tracerM.setMatrixAt(i++, new THREE.Matrix4().compose(v.addVectors(e.A, e.B).multiplyScalar(0.5), q.setFromUnitVectors(XAXIS, sc.subVectors(e.B, e.A).normalize()), sc.set(L, 0.9 * f, 0.9 * f))); }
    this.tracerM.count = i; this.tracerM.instanceMatrix.needsUpdate = this.tracerM.instanceColor.needsUpdate = true;
    this.booms = this.booms.filter((e) => (e.life -= dt) > 0).slice(-40); i = 0;
    for (const e of this.booms) { const f = e.life / 0.35, r = e.r * (1 - f * f) * Math.min(1, f * 3), m = compose(e.x, 12, e.y, 0, 0, 0, r, r * 0.7, r); this.boomM.setColorAt(i, col.set(e.c)); this.boomM.setMatrixAt(i++, m); } this.boomM.instanceColor.needsUpdate = true;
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
