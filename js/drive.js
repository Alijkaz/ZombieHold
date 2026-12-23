// The short film between two levels: the wagon on the road. The car stays at 0,0 and the world rolls past; everything beside the road is placed
// by its distance along the way, so nothing has to be stored. Not the last level: the woods turn to jungle and the car dies. Last level: out of the jungle, into the sunrise.
import * as THREE from '../lib/three.min.js';
import { box, model, solidMat } from './models.js';
import * as Art from './art.js';
import { makeCar, Smoke } from './car.js';
import { Rain } from './land.js';
const clamp = (v) => Math.max(0, Math.min(1, v)), ramp = (v, a, b) => { const q = clamp((v - a) / (b - a)); return q * q * (3 - 2 * q); };
const hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const BACK = 800, AHEAD = 1700, TREES = 150, STEP = (BACK + AHEAD) / TREES, ZN = 16, ZGAP = 330;
const m = new THREE.Matrix4(), root = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), col = new THREE.Color();
const put = (x, y, z, rx, ry, rz, s = 1) => m.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc.setScalar(s));

export class Drive {
  constructor(renderer) {
    this.r = renderer; const s = (this.scene = new THREE.Scene()); s.background = new THREE.Color(); s.fog = new THREE.Fog('#8fa3ad', 200, 1600); this.cam = new THREE.PerspectiveCamera(50, 1, 2, 4000);
    this.sky = new THREE.HemisphereLight('#c4d8e6', '#4a4a35', 1.6); this.sun = new THREE.DirectionalLight('#ffe2b0', 2.4); this.sun.position.set(-300, 420, 260); this.sun.castShadow = true;
    const c = this.sun.shadow.camera; c.left = c.bottom = -420; c.right = c.top = 420; c.far = 1400; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 1.5;
    this.head = new THREE.SpotLight('#ffedc0', 0, 900, 0.5, 0.6, 0.8); this.head.position.set(60, 24, 0); this.head.target.position.set(400, 0, 0); s.add(this.sky, this.sun, this.head, this.head.target);
    const flat = (w, h, x, y, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial()); o.position.set(x, y, z); o.receiveShadow = true; s.add(o); return o; };
    this.grass = flat(6000, 6000, 0, -0.6, 0); this.road = flat(6000, 128, 0, 0, 0);
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(190, 40).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe0a0', fog: false })); this.disc.position.set(3400, 170, 0); s.add(this.disc);
    const inst = (geo, n, cast = true) => { const o = new THREE.InstancedMesh(geo, solidMat, n); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; s.add(o); return o; };
    this.pine = inst(model(Art.pine(0, 0, 1, seeded(3))), TREES); this.palm = inst(model(Art.jungleTree(0, 0, 1, seeded(5))), TREES); this.fern = inst(model(Art.fern(0, 0, 1, seeded(9))), TREES * 2, false);
    this.dash = inst(model([box(34, 0.4, 6, 0, 0.2, 0, '#cbbf95')]), 40, false); this.mud = inst(model([box(60, 0.3, 9, 0, 0.1, 0, '#33291b')]), 90, false);
    this.z = [0, 1].map((t) => ({ body: inst(Art.zBody(t), ZN), head: inst(Art.zHead(t), ZN), arm: inst(Art.zArm(t), ZN * 2), leg: inst(Art.zLeg(t), ZN * 2) }));
    this.car = makeCar(); s.add(this.car.g); this.smoke = new Smoke(s, 160); this.rain = new Rain(s); this.sound = () => {};
  }
  start(level, final) { this.level = level; this.final = final; this.d = 0; this.t = 0; this.v = 0; this.smoke.list = []; this.hits = new Map(); this.steam = 0; this.car.set(level.parts, level.parts.map(() => true)); this.car.open = 0; this.bang = false; this.d13 = null; }
  wild(s) { return this.final ? 1 - ramp(s, 4200, 5600) : ramp(s, 2300, 3700); } // how much of a jungle it is at this distance

  // t = seconds into the film, colors = who's in the car
  draw({ t, dt, now, w, h, colors }) {
    const { cam, car, final, scene } = this; dt = Math.min(dt, 0.05); this.t = t;
    const dying = final ? 0 : ramp(t, 9.6, 13.6), cough = dying > 0 && dying < 1 ? 0.72 + 0.28 * Math.sin(t * 17) * Math.sin(t * 5.3) : 1; this.v = 640 * ramp(t, 1.4, 4.6) * (1 - dying) * cough; this.d += this.v * dt; const d = this.d, wild = this.wild(d);
    if (!final && t > 9.6 && !this.bang) { this.bang = true; this.sound('bang'); }
    car.seat(colors); car.update(dt, now, t > 0.7 && dying < 1, false); for (const o of car.wheels) o.rotation.z = -d / 10; const rough = (this.v / 640) * (0.4 + wild); car.shell.position.y += Math.sin(d / 37) * rough * 0.9; car.shell.rotation.z = Math.sin(d / 61) * 0.012 * rough + (t < 4.6 && t > 1.4 ? 0.03 * Math.sin(((t - 1.4) / 3.2) * Math.PI) : 0) - (dying > 0 && dying < 1 ? 0.015 : 0); car.shell.rotation.x = Math.sin(d / 47) * 0.014 * rough;
    // smoke: exhaust when it starts, then the engine
    this.steam += dt; const every = t < 0.7 ? 9 : dying ? 0.035 : t < 4 ? 0.06 : 0.3; if (this.steam > every) { this.steam = 0; if (dying) this.smoke.puff(42, 28, (Math.random() - 0.5) * 24, { color: Math.random() < 0.4 ? '#4a4d4b' : '#cfd6d2', size: 13, up: 60, life: 2 }); else this.smoke.puff(-60, 9, 12, { color: '#6b6e6a', size: 6, up: 14, vx: -40, life: 1.1 }); } this.smoke.draw(dt, -this.v * 0.8);

    // light
    const dawn = final ? ramp(d, 4000, 6500) : 0, dusk = final ? 1 - dawn : ramp(t, 4, 13);
    scene.fog.color.set('#93a5ab').lerp(col.set('#33453c'), dusk).lerp(col.set('#f0a868'), dawn); scene.background.copy(scene.fog.color); scene.fog.near = 260 - 170 * dusk; scene.fog.far = 1650 - 650 * dusk + 700 * dawn;
    this.sky.intensity = 1.8 - dusk * 0.35; this.sun.intensity = 2.6 - dusk * 1.3 + dawn * 0.6; this.sun.color.set('#ffe2b0').lerp(col.set('#8fb0b8'), dusk).lerp(col.set('#ffb066'), dawn); if (dawn > 0.05) this.sun.position.set(420, 260, 160); else this.sun.position.set(-300, 420, 260);
    this.disc.visible = dawn > 0.02; this.disc.material.color.set('#f0a868').lerp(col.set('#fff0c4'), dawn); this.disc.position.y = 60 + dawn * 130; this.head.intensity = dusk * 260 * (dying > 0.2 && Math.sin(t * 31) > 0.3 ? 0.3 : 1) * (dying < 1 ? 1 : 0.5);
    this.grass.material.color.set('#4d6038').lerp(col.set('#2b3a22'), wild).lerp(col.set('#8a7a48'), dawn * 0.6); this.road.material.color.set('#625e57').lerp(col.set('#54452f'), wild);

    // what's beside the road
    const first = Math.ceil((d - BACK) / STEP), n = { pine: 0, palm: 0, fern: 0, dash: 0, mud: 0 }, add = (k, x, y, z, ry, s) => { const o = this[k]; if (n[k] < o.instanceMatrix.count) o.setMatrixAt(n[k]++, put(x, y, z, 0, ry, 0, s)); };
    for (let i = first; i < first + TREES; i++) {
      const s = i * STEP, side = i % 2 ? 1 : -1, wd = this.wild(s), x = s - d, deep = hash(i, 1) ** 1.6; if (hash(i, 7) > (final ? 0.12 + wd : 1)) continue; // the woods thin out at the end
      if (hash(i, 2) < wd) add('palm', x, 0, side * (118 + deep * 520), hash(i, 3) * 6, 1.1 + hash(i, 4) * 0.8); else add('pine', x, 0, side * (108 + deep * 560), hash(i, 3) * 6, 1.6 + hash(i, 4) * 1.3);
      if (hash(i, 5) < 0.25 + wd * 0.75) { add('fern', x + 7, 0, side * (72 + hash(i, 6) * 40), hash(i, 8) * 6, 1 + hash(i, 9)); add('fern', x - 5, 0, -side * (74 + hash(i, 10) * 80), hash(i, 11) * 6, 1 + hash(i, 12)); }
    }
    for (let i = Math.ceil((d - BACK) / 90); i * 90 < d + AHEAD; i++) if (this.wild(i * 90) < 0.35) add('dash', i * 90 - d, 0, 0, 0, 1);
    for (let i = Math.ceil((d - BACK) / 55); i * 55 < d + AHEAD; i++) if (this.wild(i * 55) > hash(i, 20)) add('mud', i * 55 - d, 0, (i % 2 ? 17 : -17) + hash(i, 21) * 5 - 2, 0, 1);
    for (const k in n) { this[k].count = n[k]; this[k].instanceMatrix.needsUpdate = true; }

    // zombies along the way. Some stand on the road
    const zn = [0, 0]; for (let i = Math.max(2, Math.ceil((d - BACK) / ZGAP)); i * ZGAP < d + AHEAD; i++) {
      const s = i * ZGAP + hash(i, 30) * 120, onRoad = i % 4 === 3, k = i % 2, o = this.z[k]; if ((final && dawnAt(s)) || zn[k] >= ZN) continue; let x = s - d, z = onRoad ? (hash(i, 31) - 0.5) * 22 : (hash(i, 31) < 0.6 ? -(72 + hash(i, 32) * 30) : 122 + hash(i, 32) * 30), y = 0, rx = 0, rz = 0;
      if (onRoad && x < 66 && !this.hits.has(i) && this.v > 200) { this.hits.set(i, t); this.sound('hit'); } const hit = this.hits.get(i);
      if (hit !== undefined) { const a = t - hit; x = 66 + a * 260 - (d - this.dAt(i, d)); y = Math.max(4, 14 + 330 * a - 310 * a * a); z += (i % 8 === 3 ? 1 : -1) * a * 120; rz = y > 4 ? a * 9 : 1.5; rx = a * 3; }
      const walk = t * 4 + i, face = Math.atan2(z, -x + 30); root.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, face, rz)), sc.setScalar(1)); const j = zn[k]++;
      o.body.setMatrixAt(j, root); o.head.setMatrixAt(j, put(3, 35, 0, Math.sin(walk) * 0.2, 0, 0).premultiply(root)); for (const f of [0, 1]) { const l = f ? 1 : -1; o.arm.setMatrixAt(j * 2 + f, put(3, 30, l * 9, 0, 0, 0.15 + Math.sin(walk + f) * 0.2).premultiply(root)); o.leg.setMatrixAt(j * 2 + f, put(0, 16.5, l * 4.5, 0, 0, Math.sin(walk) * l * 0.4).premultiply(root)); }
    }
    this.z.forEach((o, k) => { o.body.count = o.head.count = zn[k]; o.arm.count = o.leg.count = zn[k] * 2; for (const p of Object.values(o)) p.instanceMatrix.needsUpdate = true; });
    function dawnAt(s) { return s > 5000; }

    // camera: a few shots, cut together
    const look = (x, y, z, a, b, c, fov) => { cam.position.set(x, y, z); cam.lookAt(a, b, c); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } }; if (cam.aspect !== w / h) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (t < 3.6) look(190 - d, 26, 88, 10, 26, 0, 46); // it pulls away past us
    else if (t < 7.4) { const a = (t - 3.6) / 3.8; look(-215 + a * 25, 92 - a * 12, 74 - a * 44, 120, 26, 0, 52); }
    else if (final && t > 13) { if (this.d13 === null) this.d13 = d; look(-170 - (d - this.d13) * 0.45, 64 + (t - 13) * 9, 34, 300, 62, 0, 42); } // it drives off, we stay behind
    else if (final || t < 9.6) { const a = (t - 7.4) / 5; look(60 - a * 60, 38 + a * 8, 92, 4, 28, 0, 58); } // from the side
    else if (t < 14) { const a = (t - 9.6) / 4.4; look(178 - a * 42, 40 + a * 8, -62 + a * 12, 12, 30, 0, 44); } // smoke from the bonnet
    else { const a = (t - 14) / 3; look(-150 - a * 40, 60 + a * 60, 150 + a * 20, 30, 34, 0, 58); } // alone in the jungle
    this.rain.draw(cam, now, final ? 1 - ramp(d, 3000, 4500) : ramp(t, 8, 12));
    this.r.clear(); this.r.render(scene, cam);
  }
  dAt(i, d) { const k = 'd' + i; if (this.hits.has(k)) return this.hits.get(k); this.hits.set(k, d); return d; } // how far we were when we hit it
}
