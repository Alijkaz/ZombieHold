// The gun in your hands (its models are in guns.js): firing and reload animations. It lives in its own small scene,
// drawn on top of the world so it never pokes through walls. Gun space: +x forward, +y up, +z right, barrel on the x axis.
import * as THREE from '../lib/three.min.js';
import { box, cyl, ball, model, solidMat } from './models.js';
import { GUNS, BRASS, gunMat, punchMat, rightHand, leftHand, rightSleeve, leftSleeve } from './guns.js';
const S = window.S, L = '#737d83', X = Math.PI / 2, KNOB = [-1.9, 3.7, 2.4]; // KNOB = from the grip to the bolt handle, for the right hand
const FIRE = [ // same order as GUNS. back = recoil push, up = muzzle climb, calm = how fast it settles, flash = size of the muzzle flash
  { back: 2.4, up: 0.13 }, { back: 1.2, up: 0.03 }, { back: 5, up: 0.24, calm: 8, flash: 1.7 }, { back: 1.8, up: 0.045 }, { back: 1, up: 0.02 },
  { back: 4, up: 0.34, calm: 8, flash: 1.5 }, { back: 3.4, up: 0.24, calm: 11, flash: 1.3 }, { back: 1, up: 0.025 }, { back: 0.8, up: 0.018 }, { back: 2.2, up: 0.06 },
  { back: 1.5, up: 0.035 }, { back: 2.7, up: 0.075, calm: 13, flash: 1.2 }, { back: 6, up: 0.2, calm: 7, flash: 1.9 }, { back: 3, up: 0.09, calm: 12, flash: 1.6 }, { back: 1.7, up: 0.035, flash: 1.2 },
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
    this.guns = GUNS.map((d) => { const g = new THREE.Group(); g.visible = false; this.root.add(g); const o = { d, g, parts: [], turn: 0 }; for (const k of ['body', 'mag', 'slide', 'spin', 'lid', 'load']) if (d[k]) o.parts.push((o[k] = mesh([d[k]], g, gunMat))); if (o.lid) o.lid.position.set(...d.hinge); return o; });
    this.right = new THREE.Group(); this.root.add(this.right); mesh([rightHand()], this.right); mesh([rightSleeve()], this.right, this.cloth); this.left = mesh([leftHand()], this.root);
    this.arm = mesh([leftSleeve()], this.root, this.cloth); // stretched from the left hand to the elbow every frame
    this.nade = mesh([ball(2.6, 0, 0, 0, '#4d5d33'), cyl(1, 1.2, 1.6, 0, 2.8, 0, L, 8), box(1, 3.6, 1.1, 1.5, 1.7, 0, L, 0, 0.35)], this.root); this.nade.scale.setScalar(0.72); this.nade.visible = false; this.tossT = 1;
    this.fireMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(3, 0), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.root.add(this.fireMesh);
    const shell = new THREE.BoxGeometry(1.6, 0.7, 0.7), sm = new THREE.MeshLambertMaterial({ color: BRASS }); this.shells = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(shell, sm); m.visible = false; this.scene.add(m); return { m, life: 0, v: new THREE.Vector3() }; }); this.shellAt = 0;
    this.scope = new THREE.Group(); this.scope.visible = false; this.scene.add(this.scope); const dark = (g, opacity, x = 0, y = 0) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#030404', transparent: true, opacity, depthTest: false })); m.position.set(x, y, -10); m.renderOrder = 20; this.scope.add(m); };
    dark(new THREE.RingGeometry(4.7, 60, 72), 1); for (const [r, o] of [[4.62, 0.5], [4.5, 0.3], [4.3, 0.2]]) dark(new THREE.RingGeometry(r, 4.72, 72), o); for (const [x, y] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) { dark(new THREE.PlaneGeometry(x ? 4 : 0.022, x ? 0.022 : 4), 0.75, x * 2.7, y * 2.7); if (y < 1) dark(new THREE.PlaneGeometry(x ? 2 : 0.09, x ? 0.09 : 2), 0.9, x * 3.7, y * 3.7); }
    this.gun = 0; this.draw = 0; this.kick = 0; this.lit = 0; this.since = 9; this.ads = this.run = this.busy = this.bob = this.swing = this.sway = this.spinV = this.float = 0; this.re = null; this.sound = () => {};
  }
  dress(color) { this.cloth.color.set(color).lerp(new THREE.Color('#3c3d38'), 0.55); } // sleeves in your own colour, like the others see you
  muzzle() { const k = this.ads; return new THREE.Vector3(mix(7.5, 0, k), mix(-7, -GUNS[this.gun].sight * 0.8, k), -14 - GUNS[this.gun].m * 0.8); } // in camera space
  fire(gun) { this.gun = gun; this.kick = 1; this.lit = 0.04; this.since = 0; this.spinV = 40; const g = S.GUNS[gun]; if (GUNS[gun].revolver) this.guns[gun].turn++; else if (!g.pump && !g.bolt) this.eject(); }
  toss() { this.tossT = 0; }
  eject(drop) { // drop = cases fall out of an open cylinder
    const s = this.shells[this.shellAt++ % this.shells.length]; s.life = 0.6; s.m.visible = true; const p = this.root.localToWorld(drop ? new THREE.Vector3(1.4, -2, -3.4 + Math.random() * 2) : new THREE.Vector3(4, 1.5, 2)); s.m.position.copy(p); if (drop) s.v.set(-6 + Math.random() * 10, -4 + Math.random() * 12, 2 + Math.random() * 8); else s.v.set(22 + Math.random() * 16, 26 + Math.random() * 14, 4 + Math.random() * 8);
  }

  // s: gun, dt, a (yaw), aim, run, moving, building, low, reloading, left (seconds of reload left), total, missing (rounds to load)
  render(s, aspect, night) {
    const { dt } = s, ease = (k) => Math.min(1, dt * k), to = (key, on, k) => { this[key] += ((on ? 1 : 0) - this[key]) * ease(k); };
    if (s.gun !== this.gun) { this.gun = s.gun; this.draw = 1; this.re = null; this.since = 9; }
    this.guns.forEach((g, i) => { g.g.visible = i === this.gun; }); const G = this.guns[this.gun]; if (G.punched !== !!s.punched) { G.punched = !!s.punched; for (const m of G.parts) m.material = s.punched ? punchMat : gunMat; } this.fireMesh.material.color.set(s.punched ? '#c08aff' : '#ffe08a'); const d = G.d, F = FIRE[this.gun], { pump, bolt, hand: pistol } = S.GUNS[this.gun];
    this.draw *= Math.exp(-dt * 7); this.kick *= Math.exp(-dt * (F.calm || 15)); this.lit = Math.max(0, this.lit - dt); const before = this.since; this.since += dt;
    to('ads', s.aim && !s.reloading && !s.run, 14); to('run', s.run && !s.reloading, 9); to('busy', s.building, 10); to('bob', s.moving, 8); if (s.moving) this.swing += dt * (s.run ? 13 : s.low ? 5 : 9);
    const turn = Math.atan2(Math.sin(s.a - (this.pa ?? s.a)), Math.cos(s.a - (this.pa ?? s.a))); this.pa = s.a; this.sway = clamp(this.sway * Math.exp(-dt * 10) + turn * 0.3, -0.12, 0.12);

    // ---- reload: t runs 0..1 over the gun's reload time ----
    if (s.reloading && !this.re) this.re = { t: clamp(1 - s.left / s.total), n: clamp(s.missing, 1, 6), prev: 0 };
    if (this.re) { this.re.prev = this.re.t; this.re.t += dt / s.total; if (!s.reloading || this.re.t >= 1) this.re = null; }
    const t = this.re ? this.re.t : 0, hit = (k) => this.re && this.re.prev < k && t >= k;
    const hand = [...d.left], mag = [0, 0, 0]; let magTilt = 0, magOn = true, loadOn = false, slide = 0, lift = 0, reach = 0, lid = 0, raise = 0, jolt = 0; const load = [0, 0, 0];
    const goto = (p, k) => { for (let i = 0; i < 3; i++) hand[i] = mix(hand[i], p[i], k); };
    const work = (k, was) => { reach = pulse(k, 0, 0.2, 0.85, 1); lift = pulse(k, 0.18, 0.32, 0.7, 0.84); slide = pulse(k, 0.32, 0.48, 0.52, 0.7) * 4.4; if (was < 0.3 && k >= 0.3) this.sound('rack'); }; // the bolt: up, back, forward, down
    if (this.re) {
      raise = pulse(t, 0, 0.12, 0.88, 1);
      if (pump) { // one shell at a time, then pump
        const a = 0.1, b = 0.8, u = clamp((t - a) / (b - a), 0, 0.9999) * this.re.n, i = Math.floor(u), k = u - i, inside = t > a && t < b;
        const p = [mix(0, 5, ramp(k, 0.35, 0.95)), mix(-17, -3.4, ramp(k, 0, 0.55)), mix(-6, 0, ramp(k, 0, 0.55))]; loadOn = inside; load.splice(0, 3, ...p);
        goto([p[0] - 1, p[1] - 2.6, p[2]], pulse(t, 0.02, a, b, b + 0.06)); if (inside) jolt = pulse(k, 0.75, 0.85, 0.85, 1);
        for (let j = 1; j <= this.re.n; j++) if (hit(a + ((b - a) * (j - 0.15)) / this.re.n)) this.sound('shell');
        slide = pulse(t, 0.87, 0.91, 0.92, 0.96) * 6; if (hit(0.88)) this.sound('rack');
      } else if (d.revolver) { // cylinder out, cases drop, speedloader in, cylinder back
        const open = pulse(t, 0.1, 0.18, 0.76, 0.84), c = [d.at[0], d.at[1] - 1.3 * open, -3.4 * open], far = 1 - ramp(t, 0.4, 0.55), near = 1 - ramp(t, 0.55, 0.62); mag.splice(0, 3, 0, -1.3 * open, -3.4 * open); loadOn = t > 0.36 && t < 0.65;
        load.splice(0, 3, c[0] - 5 * near - 5 * far, c[1] - 17 * far, c[2] - 5 * far); goto([c[0] - 1, c[1] - 2.8, c[2]], pulse(t, 0.02, 0.1, 0.25, 0.36)); goto([load[0] - 3.4, load[1] - 2.2, load[2]], pulse(t, 0.3, 0.4, 0.66, 0.74)); goto([c[0], c[1] - 2.8, c[2] - 0.6], pulse(t, 0.68, 0.75, 0.84, 0.94));
        if (hit(0.13)) this.sound('out'); if (hit(0.26)) for (let i = 0; i < this.re.n; i++) this.eject(true); if (hit(0.6)) this.sound('in'); if (hit(0.81)) this.sound('rack'); jolt = pulse(t, 0.22, 0.25, 0.26, 0.32) + pulse(t, 0.8, 0.84, 0.84, 0.92);
      } else { // old magazine out, new one in, rack the bolt
        const out = ramp(t, 0.14, 0.32) - ramp(t, 0.42, 0.6); (d.out || [-5, -24, -3]).forEach((v, i) => { mag[i] = v * out; }); mag[1] += (d.over || 0) * Math.sin(Math.PI * Math.sqrt(out)); magTilt = (d.tilt || -0.5) * out; if (d.lid) lid = pulse(t, 0.03, 0.12, 0.62, 0.69); magOn = !(t > 0.33 && t < 0.41);
        goto([d.hold[0] + mag[0], d.hold[1] + mag[1], d.hold[2] + mag[2]], pulse(t, 0.03, 0.13, 0.61, 0.7)); jolt = pulse(t, 0.57, 0.6, 0.61, 0.68);
        const [rx, ry, rz] = d.rack || [3, 2.4, 2];
        if (bolt) work((t - 0.68) / 0.24, (this.re.prev - 0.68) / 0.24); else if (d.slide) { goto([rx - 3 * pulse(t, 0.74, 0.79, 0.8, 0.83), ry, rz], pulse(t, 0.66, 0.73, 0.83, 0.92)); slide = pulse(t, 0.74, 0.79, 0.8, 0.83) * 4; if (hit(0.75)) this.sound('rack'); } else this.spinV = Math.max(this.spinV, ramp(t, 0.7, 0.8) * 18);
        if (hit(0.15)) this.sound('out'); if (hit(0.58)) this.sound('in');
      }
    } else if (pump) { slide = pulse(this.since, 0.22, 0.34, 0.36, 0.5) * 6; if (before < 0.24 && this.since >= 0.24) { this.sound('rack'); this.eject(); } } // pump after each shot
    else if (bolt) { work((this.since - 0.28) / 0.72, (before - 0.28) / 0.72); if (before < 0.6 && this.since >= 0.6) this.eject(); }
    else if (!d.still) slide = clamp(this.kick * 1.4 - 0.3) * (pistol ? 4 : 2.6);
    if (pump) hand[0] -= slide * (this.re ? ramp(t, 0.8, 0.86) : 1);
    if (G.mag) { const [x, y, z] = d.at || [0, 0, 0]; G.mag.visible = magOn; G.mag.position.set(x + mag[0], y + mag[1], z + mag[2]); G.mag.rotation.z = magTilt; if (d.revolver) G.mag.rotation.x += (G.turn * 1.0472 - G.mag.rotation.x) * ease(25); } if (G.load) { G.load.visible = loadOn; G.load.position.set(...load); }
    if (G.slide) { const [x, y, z] = d.slideAt || [0, 0, 0]; G.slide.position.set(x - slide, y, z); G.slide.rotation.x = -lift * 1.1; } if (G.lid) G.lid.rotation.z = -lid * 1.15; this.right.position.set(KNOB[0] * reach - slide * (bolt ? 1 : 0), (KNOB[1] + lift * 3) * reach, KNOB[2] * reach);
    if (G.spin) { this.spinV *= Math.exp(-dt * 2.5); G.spin.rotation.x += this.spinV * dt; }
    this.tossT = Math.min(1, this.tossT + dt / 0.5); const u = this.tossT, throwing = u < 1; // left hand comes up with a grenade and flings it
    if (throwing) { const back = pulse(u, 0, 0.22, 0.24, 0.42), fling = pulse(u, 0.24, 0.42, 0.6, 1); goto([-6, 3, -13], back); goto([24, 7, -9], fling); }
    this.nade.visible = throwing && u < 0.4; this.nade.position.set(hand[0] + 1, hand[1] + 3, hand[2]);
    this.left.position.set(...hand); this.left.scale.z = d.slim && !this.re ? d.slim : 1; const A = new THREE.Vector3(hand[0] - 1.5, hand[1] - 0.5, hand[2] - 0.8), E = new THREE.Vector3(-9, -23, -15), dir = E.clone().sub(A);
    this.arm.position.copy(A).addScaledVector(dir, 0.5); this.arm.scale.x = dir.length(); this.arm.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.normalize());

    // ---- pose ----
    this.float += ((s.air ? clamp(s.vz / 215, -1, 1) * 1.6 : 0) - this.float) * ease(10); const land = Math.sin(Math.PI * (s.land || 0)); // lags behind jumps, dips on landing
    const b = this.bob * (1 - this.ads * 0.85) * (s.run ? 2 : 1), h = 1 - this.ads, breathe = Math.sin(performance.now() / 900) * 0.18 * h, k = this.kick * mix(1, 0.6, this.ads), low = d.low || 0;
    this.root.position.set(mix(7.5, 0, this.ads) + Math.cos(this.swing) * 0.8 * b - raise * 1.5, mix(-7 - low, -d.sight * 0.8, this.ads) + breathe - Math.abs(Math.sin(this.swing)) * 0.9 * b - this.draw * 22 - this.busy * 16 - this.run * 2 - land * 2.2 - this.float + raise * 7.5 + jolt * 1.2, -14 + F.back * k + this.run * 2 - raise * 12);
    this.root.rotation.set(raise * -0.12, X + this.sway + this.run * 0.7 + raise * 0.95, F.up * k - this.draw * 0.8 - this.busy * 0.6 - this.run * 0.28 + raise * 0.2 + jolt * 0.06);
    this.fireMesh.visible = this.lit > 0; this.fireMesh.position.set(d.m + 2, 0.5, 0); this.fireMesh.rotation.set(Math.random() * 6, Math.random() * 6, 0); this.fireMesh.scale.setScalar((F.flash || 1) * (0.8 + Math.random() * 0.4)); this.light.intensity = this.lit > 0 ? 45 : 0; this.light.position.copy(this.muzzle());
    for (const e of this.shells) { if (e.life <= 0) { e.m.visible = false; continue; } e.life -= dt; e.v.y -= 150 * dt; e.m.position.addScaledVector(e.v, dt); e.m.rotation.x += dt * 14; e.m.rotation.z += dt * 19; }
    const scoped = !!d.scope && this.ads > 0.85; this.root.visible = !scoped; this.scope.visible = scoped; if (scoped) { for (const e of this.shells) e.m.visible = false; this.scope.scale.setScalar(Math.min(1, aspect) * (1 + this.kick * 0.1)); this.scope.position.set(this.sway * 3, this.kick * 0.5, 0); } // through the scope: only its ring and hairs
    this.sky.intensity = 2.6 - night; this.sun.intensity = 2.6 - night * 1.5;
    if (this.cam.aspect !== aspect) { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }
    this.r.clearDepth(); this.r.render(this.scene, this.cam);
  }
}
