// The gun in your hands (its models are in guns.js): firing and reload animations. It lives in its own small scene,
// drawn on top of the world so it never pokes through walls. Gun space: +x forward, +y up, +z right, barrel on the x axis.
import * as THREE from '../lib/three.min.js';
import { box, cyl, ball, model, solidMat } from './models.js';
import { GUNS, BRASS, gunMat, punchMat, rightHand, leftHand, rightSleeve, leftSleeve } from './guns.js';
const L = '#737d83', X = Math.PI / 2;
const FIRE = [ // back = recoil push, up = muzzle climb
  { back: 2.4, up: 0.13 }, { back: 1.2, up: 0.03 }, { back: 5, up: 0.24 }, { back: 1.8, up: 0.045 }, { back: 1, up: 0.02 },
];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ramp = (t, a, b) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); }; // smooth 0 -> 1 between a and b
const pulse = (t, a, b, c, d) => ramp(t, a, b) - ramp(t, c, d);                                // up between a and b, down between c and d
const mix = (a, b, k) => a + (b - a) * k;

export class GunView {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(55, 1, 1, 300);
    this.sky = new THREE.HemisphereLight('#e4edf4', '#6a634c', 2.6); this.sun = new THREE.DirectionalLight('#ffe8c4', 2.6); this.sun.position.set(-4, 6, 4); this.light = new THREE.PointLight('#ffc861', 0, 140, 1);
    this.scene.add(this.sky, this.sun, this.light);
    this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.root.scale.setScalar(0.8); this.scene.add(this.root);
    this.cloth = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#4a5548' }); const mesh = (parts, parent, mat = solidMat) => { const m = new THREE.Mesh(model(parts), mat); parent.add(m); return m; };
    this.guns = GUNS.map((d) => { const g = new THREE.Group(); g.visible = false; this.root.add(g); const o = { d, g, body: mesh([d.body], g, gunMat), mag: mesh([d.mag], g, gunMat) }; if (d.slide) o.slide = mesh([d.slide], g, gunMat); if (d.spin) o.spin = mesh([d.spin], g, gunMat); return o; });
    mesh([rightHand()], this.root); mesh([rightSleeve()], this.root, this.cloth); this.left = mesh([leftHand()], this.root);
    this.arm = mesh([leftSleeve()], this.root, this.cloth); // stretched from the left hand to the elbow every frame
    this.nade = mesh([ball(2.6, 0, 0, 0, '#4d5d33'), cyl(1, 1.2, 1.6, 0, 2.8, 0, L, 8), box(1, 3.6, 1.1, 1.5, 1.7, 0, L, 0, 0.35)], this.root); this.nade.scale.setScalar(0.72); this.nade.visible = false; this.tossT = 1;
    this.fireMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(3, 0), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.root.add(this.fireMesh);
    const shell = new THREE.BoxGeometry(1.6, 0.7, 0.7), sm = new THREE.MeshLambertMaterial({ color: BRASS }); this.shells = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(shell, sm); m.visible = false; this.scene.add(m); return { m, life: 0, v: new THREE.Vector3() }; }); this.shellAt = 0;
    this.gun = 0; this.draw = 0; this.kick = 0; this.lit = 0; this.since = 9; this.ads = this.run = this.busy = this.bob = this.swing = this.sway = this.spinV = this.float = 0; this.re = null; this.sound = () => {};
  }
  dress(color) { this.cloth.color.set(color).lerp(new THREE.Color('#3c3d38'), 0.55); } // sleeves in your own colour, like the others see you
  muzzle() { const k = this.ads; return new THREE.Vector3(mix(7.5, 0, k), mix(-7, -GUNS[this.gun].sight * 0.8, k), -14 - GUNS[this.gun].m * 0.8); } // in camera space
  fire(gun) { this.gun = gun; this.kick = 1; this.lit = 0.04; this.since = 0; this.spinV = 40; if (gun !== 2) this.eject(); }
  toss() { this.tossT = 0; }
  eject() {
    const s = this.shells[this.shellAt++ % this.shells.length]; s.life = 0.6; s.m.visible = true; const p = this.root.localToWorld(new THREE.Vector3(4, 1.5, 2)); s.m.position.copy(p); s.v.set(22 + Math.random() * 16, 26 + Math.random() * 14, 4 + Math.random() * 8);
  }

  // s: gun, dt, a (yaw), aim, run, moving, building, low, reloading, left (seconds of reload left), total, missing (rounds to load)
  render(s, aspect, night) {
    const { dt } = s, ease = (k) => Math.min(1, dt * k), to = (key, on, k) => { this[key] += ((on ? 1 : 0) - this[key]) * ease(k); };
    if (s.gun !== this.gun) { this.gun = s.gun; this.draw = 1; this.re = null; this.since = 9; }
    this.guns.forEach((g, i) => { g.g.visible = i === this.gun; }); const G = this.guns[this.gun]; if (G.punched !== !!s.punched) { G.punched = !!s.punched; for (const m of [G.body, G.mag, G.slide, G.spin]) if (m) m.material = s.punched ? punchMat : gunMat; } this.fireMesh.material.color.set(s.punched ? '#c08aff' : '#ffe08a'); const d = G.d, F = FIRE[this.gun], shotgun = this.gun === 2;
    this.draw *= Math.exp(-dt * 7); this.kick *= Math.exp(-dt * (shotgun ? 8 : 15)); this.lit = Math.max(0, this.lit - dt); const before = this.since; this.since += dt;
    to('ads', s.aim && !s.reloading && !s.run, 14); to('run', s.run && !s.reloading, 9); to('busy', s.building, 10); to('bob', s.moving, 8); if (s.moving) this.swing += dt * (s.run ? 13 : s.low ? 5 : 9);
    const turn = Math.atan2(Math.sin(s.a - (this.pa ?? s.a)), Math.cos(s.a - (this.pa ?? s.a))); this.pa = s.a; this.sway = clamp(this.sway * Math.exp(-dt * 10) + turn * 0.3, -0.12, 0.12);

    // ---- reload: t runs 0..1 over the gun's reload time ----
    if (s.reloading && !this.re) this.re = { t: clamp(1 - s.left / s.total), n: clamp(s.missing, 1, 6), prev: 0 };
    if (this.re) { this.re.prev = this.re.t; this.re.t += dt / s.total; if (!s.reloading || this.re.t >= 1) this.re = null; }
    const t = this.re ? this.re.t : 0, hit = (k) => this.re && this.re.prev < k && t >= k;
    const hand = [...d.left], mag = [0, 0, 0]; let magOn = !shotgun, magTilt = 0, slide = 0, raise = 0, jolt = 0;
    const goto = (p, k) => { for (let i = 0; i < 3; i++) hand[i] = mix(hand[i], p[i], k); };
    if (this.re) {
      raise = pulse(t, 0, 0.12, 0.88, 1);
      if (shotgun) { // one shell at a time, then pump
        const a = 0.1, b = 0.8, u = clamp((t - a) / (b - a), 0, 0.9999) * this.re.n, i = Math.floor(u), k = u - i, inside = t > a && t < b;
        const p = [mix(0, 5, ramp(k, 0.35, 0.95)), mix(-17, -3.4, ramp(k, 0, 0.55)), mix(-6, 0, ramp(k, 0, 0.55))]; magOn = inside; mag.splice(0, 3, ...p);
        goto([p[0] - 1, p[1] - 2.6, p[2]], pulse(t, 0.02, a, b, b + 0.06)); if (inside) jolt = pulse(k, 0.75, 0.85, 0.85, 1);
        for (let j = 1; j <= this.re.n; j++) if (hit(a + ((b - a) * (j - 0.15)) / this.re.n)) this.sound('shell');
        slide = pulse(t, 0.87, 0.91, 0.92, 0.96) * 6; if (hit(0.88)) this.sound('rack');
      } else { // old magazine out, new one in, rack the bolt
        const out = ramp(t, 0.14, 0.32) - ramp(t, 0.42, 0.6); mag[1] = -24 * out; mag[0] = -5 * out; mag[2] = (this.gun === 4 ? -8 : -3) * out; magTilt = -0.5 * out; magOn = !(t > 0.33 && t < 0.41);
        goto([d.hold[0] + mag[0], d.hold[1] + mag[1], d.hold[2] + mag[2]], pulse(t, 0.03, 0.13, 0.61, 0.7)); jolt = pulse(t, 0.57, 0.6, 0.61, 0.68);
        if (d.slide) { goto([3 - 3 * pulse(t, 0.74, 0.79, 0.8, 0.83), 2.4, 2], pulse(t, 0.66, 0.73, 0.83, 0.92)); slide = pulse(t, 0.74, 0.79, 0.8, 0.83) * 4; if (hit(0.75)) this.sound('rack'); } else this.spinV = Math.max(this.spinV, ramp(t, 0.7, 0.8) * 18);
        if (hit(0.15)) this.sound('out'); if (hit(0.58)) this.sound('in');
      }
    } else if (shotgun) { slide = pulse(this.since, 0.22, 0.34, 0.36, 0.5) * 6; if (before < 0.24 && this.since >= 0.24) { this.sound('rack'); this.eject(); } } // pump after each shot
    else slide = clamp(this.kick * 1.4 - 0.3) * (this.gun === 0 ? 4 : 2.6);
    if (shotgun) hand[0] -= slide * (this.re ? ramp(t, 0.8, 0.86) : 1);
    G.mag.visible = magOn; G.mag.position.set(...mag); G.mag.rotation.z = magTilt; if (G.slide) G.slide.position.x = -slide; if (G.spin) { this.spinV *= Math.exp(-dt * 2.5); G.spin.rotation.x += this.spinV * dt; }
    this.tossT = Math.min(1, this.tossT + dt / 0.5); const u = this.tossT, throwing = u < 1; // left hand comes up with a grenade and flings it
    if (throwing) { const back = pulse(u, 0, 0.22, 0.24, 0.42), fling = pulse(u, 0.24, 0.42, 0.6, 1); goto([-6, 3, -13], back); goto([24, 7, -9], fling); }
    this.nade.visible = throwing && u < 0.4; this.nade.position.set(hand[0] + 1, hand[1] + 3, hand[2]);
    this.left.position.set(...hand); this.left.scale.z = d.slim && !this.re ? d.slim : 1; const A = new THREE.Vector3(hand[0] - 1.5, hand[1] - 0.5, hand[2] - 0.8), E = new THREE.Vector3(-9, -23, -15), dir = E.clone().sub(A);
    this.arm.position.copy(A).addScaledVector(dir, 0.5); this.arm.scale.x = dir.length(); this.arm.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.normalize());

    // ---- pose ----
    this.float += ((s.air ? clamp(s.vz / 215, -1, 1) * 1.6 : 0) - this.float) * ease(10); const land = Math.sin(Math.PI * (s.land || 0)); // lags behind jumps, dips on landing
    const b = this.bob * (1 - this.ads * 0.85) * (s.run ? 2 : 1), h = 1 - this.ads, breathe = Math.sin(performance.now() / 900) * 0.18 * h, k = this.kick * mix(1, 0.6, this.ads), big = this.gun === 4 ? 1 : 0;
    this.root.position.set(mix(7.5, 0, this.ads) + Math.cos(this.swing) * 0.8 * b - raise * 1.5, mix(-7 - big * 3, -d.sight * 0.8, this.ads) + breathe - Math.abs(Math.sin(this.swing)) * 0.9 * b - this.draw * 22 - this.busy * 16 - this.run * 2 - land * 2.2 - this.float + raise * 7.5 + jolt * 1.2, -14 + F.back * k + this.run * 2 - raise * 12);
    this.root.rotation.set(raise * -0.12, X + this.sway + this.run * 0.7 + raise * 0.95, F.up * k - this.draw * 0.8 - this.busy * 0.6 - this.run * 0.28 + raise * 0.2 + jolt * 0.06);
    this.fireMesh.visible = this.lit > 0; this.fireMesh.position.set(d.m + 2, 0.5, 0); this.fireMesh.rotation.set(Math.random() * 6, Math.random() * 6, 0); this.fireMesh.scale.setScalar(shotgun ? 1.7 : 0.8 + Math.random() * 0.4); this.light.intensity = this.lit > 0 ? 45 : 0; this.light.position.copy(this.muzzle());
    for (const e of this.shells) { if (e.life <= 0) { e.m.visible = false; continue; } e.life -= dt; e.v.y -= 150 * dt; e.m.position.addScaledVector(e.v, dt); e.m.rotation.x += dt * 14; e.m.rotation.z += dt * 19; }
    this.sky.intensity = 2.6 - night; this.sun.intensity = 2.6 - night * 1.5;
    if (this.cam.aspect !== aspect) { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }
    this.r.clearDepth(); this.r.render(this.scene, this.cam);
  }
}
