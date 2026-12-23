// The old wagon everyone protects. The same model stands on the map and stars in the film between two levels. Nose towards +x, 120 x 40 on the map.
import * as THREE from '../lib/three.min.js';
import { box, cyl, model, solidMat } from './models.js';
import { playerModel } from './people.js';
const PAINT = '#5f7f7c', FADED = '#728f88', RUST = '#7a4224', RUST2 = '#94552c', DARK = '#1c1f20', SEAT = '#5b3d2a';
const at = (g, x, y, z, color, ry = 0, rz = 0) => ({ g, x, y, z, color, ry, rz });
const round = (r, w, n = 14) => new THREE.CylinderGeometry(r, r, w, n).rotateX(Math.PI / 2); // a disc standing up, axle along z
const slope = (w, h, d, x, y, z, color, rz) => box(w, h, d, x, y, z, color, 0, rz);

function bodyParts() {
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, p = [
    box(112, 5, 34, 0, 11, 0, DARK), box(56, 14, 40, -6, 19, 0, PAINT), // sills, doors. The tail comes later
    box(8, 13, 40, 53, 19, 0, PAINT), box(30, 12, 3, 36, 20, 18.5, PAINT), box(30, 12, 3, 36, 20, -18.5, PAINT), box(28, 3, 34, 37, 14, 0, '#2a2622'), // nose, wings, floor of the engine bay
    box(56, 3, 41, -8, 27, 0, FADED), box(4, 9, 38, 21, 28, 0, DARK), // belt line, dashboard
    box(68, 3, 38, -22, 48, 0, FADED), box(66, 1.5, 34, -22, 50, 0, RUST2), // roof
    slope(3, 23, 3, 16, 38, 18, PAINT, 0.5), slope(3, 23, 3, 16, 38, -18, PAINT, 0.5), // windscreen posts
    box(116, 3, 38, 0, 12, 0, '#8b8d88'), box(3, 6, 40, 58, 14, 0, '#9c9e98'), box(3, 6, 40, -57.5, 14, 0, '#6d6a64'), // bumpers
    box(1.5, 7, 22, 57.2, 21.5, 0, DARK), ...[-2.4, 0, 2.4].map((y) => box(1.7, 0.8, 22, 57.4, 21.5 + y, 0, '#a5a79f')), // grille
    box(18, 4, 34, 3, 24, 0, SEAT), slope(4, 17, 15, -6, 32, 9, SEAT, 0.15), slope(4, 17, 15, -6, 32, -9, SEAT, 0.15), box(16, 4, 34, -26, 24, 0, SEAT), slope(4, 15, 34, -35, 31, 0, SEAT, 0.15), // seats
    at(new THREE.TorusGeometry(5, 0.8, 5, 12).rotateY(Math.PI / 2).rotateZ(0.4), 15, 32, -9, DARK),
  ];
  for (const e of [-1, 1]) {
    for (const x of [-10, -34, -54]) p.push(box(3, 20, 3, x, 38, e * 18, PAINT)); // posts
    p.push(box(70, 4, 1.5, -20, 20, e * 20.4, RUST2), box(6, 1.5, 2, -4, 25, e * 20.6, '#b9bab2'), box(6, 1.5, 2, -28, 25, e * 20.6, '#b9bab2'), box(0.8, 13, 1, -10, 19, e * 20.1, DARK), box(0.8, 13, 1, 17, 19, e * 20.1, DARK), box(3, 4, 6, 18, 31, e * 23, DARK)); // trim, handles, door gaps, mirrors
    for (const x of [35, -36]) p.push(at(round(13.5, 3, 12), x, 13.5, e * 19.2, DARK), at(new THREE.TorusGeometry(13.6, 1.4, 5, 10, Math.PI), x, 13.5, e * 20.6, RUST)); // wheel arches
    p.push(box(1, 5, 6, -57.4, 22, e * 15.5, '#8d1f17'), at(round(4.6, 2, 10).rotateY(Math.PI / 2), 57, 21.5, e * 15, '#8a8c86'));
    for (let i = 0; i < 17; i++) { const x = -54 + rnd() * 108, y = 13 + rnd() * rnd() * 13; if (Math.abs(x - 35) < 15 || Math.abs(x + 36) < 15) continue; p.push(box(3 + rnd() * 10, 1.5 + rnd() * 5, 0.6, x, y, e * 20.2, rnd() < 0.5 ? RUST : RUST2)); } // rust
  }
  for (let i = 0; i < 9; i++) p.push(box(4 + rnd() * 9, 0.6, 3 + rnd() * 9, -50 + rnd() * 56, 49.8, -14 + rnd() * 28, rnd() < 0.5 ? RUST : '#5b3018'));
  // roof rack with everything they own
  for (const e of [-1, 1]) p.push(box(54, 1.5, 1.5, -24, 55, e * 16, DARK), ...[-48, -24, 0].map((x) => box(1.5, 5, 1.5, x, 53, e * 16, DARK)));
  p.push(box(20, 9, 22, -14, 55.5, 0, '#6a4a2c'), box(1, 9.4, 22.4, -9, 55.6, 0, '#c4a05a'), box(1, 9.4, 22.4, -19, 55.6, 0, '#c4a05a'), at(new THREE.CylinderGeometry(4.5, 4.5, 26, 8).rotateX(Math.PI / 2), -31, 55.5, 0, '#4c5a3a'), at(new THREE.CylinderGeometry(4, 4, 24, 8).rotateX(Math.PI / 2), -40, 55, 0, '#7a3b30'));
  return p;
}
const wheelGeo = model([at(round(10, 7), 0, 0, 0, '#151617'), at(round(5.5, 7.6, 10), 0, 0, 0, '#8b8d88'), at(round(2, 8.4, 6), 0, 0, 0, RUST), box(1.2, 10, 7.8, 0, 0, 0, '#5d5f5b'), box(10, 1.2, 7.8, 0, 0, 0, '#5d5f5b')]);
const HUBS = [[35, 17], [35, -17], [-36, 17], [-36, -17]];
const bricks = model(HUBS.flatMap(([x, z]) => [0, 1, 2].map((i) => box(i % 2 ? 9 : 12, 3, i % 2 ? 12 : 9, x > 0 ? x - 16 : x + 16, 1.5 + i * 3, z * 0.75, i % 2 ? '#8d4a36' : '#7a4030'))));
const seats = [[-3, 9], [-3, -9], [-30, 9], [-30, -9], [2, 8, 1], [2, -8, 1], [-47, 8, 1], [-47, -8, 1]]; // up to four inside, the rest on the roof

export function makeCar() {
  const g = new THREE.Group(), put = (geo, x = 0, y = 0, z = 0, to = g) => { const m = new THREE.Mesh(geo, solidMat); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); to.add(m); return m; };
  const shell = new THREE.Group(); g.add(shell); // everything on springs
  put(model(bodyParts()), 0, 0, 0, shell);
  const hood = put(model([box(33, 2.5, 38, 16.5, 0, 0, FADED), box(24, 0.7, 12, 15, 1.5, 4, RUST), box(9, 0.8, 9, 27, 1.5, -12, RUST2)]), 22, 27.5, 0, shell);
  const wheels = HUBS.map(([x, z]) => put(wheelGeo, x, 10, z)), stand = put(bricks);
  const jack = put(model([box(12, 2, 9, 0, 1, 0, '#8f2b1e'), slope(3, 11, 3, 0, 6, 0, '#3a3d3e', 0.4), slope(3, 11, 3, 0, 6, 0, '#3a3d3e', -0.4)]), 24, 0, 17);
  const engine = put(model([box(18, 8, 15, 34, 19, 0, '#4a4d4c'), box(15, 3, 6, 34, 24, 0, '#6d2a1e'), cyl(4, 4, 3, 38, 25, 0, DARK, 10)]), 0, 0, 0, shell);
  const bits = { // what you see appear when a part is fitted
    battery: put(model([box(8, 7, 7, 28, 20, 12, '#20262b'), box(1.5, 1.5, 1.5, 26, 24, 12, '#c23b2a'), box(1.5, 1.5, 1.5, 30, 24, 12, '#c9cbc6')]), 0, 0, 0, shell),
    fuel: put(model([box(12, 14, 6, -49, 57.5, 9, '#a8321f'), box(6, 2, 2, -49, 65.5, 9, '#7d2417'), box(12.4, 1.5, 6.4, -49, 58, 9, '#7d2417')]), 0, 0, 0, shell),
    starter: put(model([at(new THREE.CylinderGeometry(3, 3, 11, 8).rotateZ(Math.PI / 2), 34, 19, -11, '#b9bab2')]), 0, 0, 0, shell),
    belt: put(model([at(new THREE.TorusGeometry(4.5, 0.9, 4, 12).rotateY(Math.PI / 2), 44, 21, 0, '#0c0d0d')]), 0, 0, 0, shell),
    radiator: put(model([box(3, 11, 26, 48, 20, 0, '#30363a'), box(3.4, 1.5, 26.4, 48, 26, 0, '#9c9e98')]), 0, 0, 0, shell),
    gearbox: put(model([box(12, 8, 10, 22, 11, 0, '#8b8d88')]), 0, 0, 0, shell),
  };
  const lampMat = new THREE.MeshBasicMaterial({ color: '#55564f' }), lamps = [15, -15].map((z) => { const m = new THREE.Mesh(round(3.8, 1.2, 10).rotateY(Math.PI / 2), lampMat); m.position.set(58.3, 21.5, z); shell.add(m); return m; });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 4, 8), new THREE.MeshBasicMaterial({ color: '#ffd08a' })); lantern.position.set(8, 53, 12); shell.add(lantern); put(model([box(4.5, 1, 4.5, 8, 50.6, 12, DARK), box(4.5, 1, 4.5, 8, 55.4, 12, DARK)]), 0, 0, 0, shell);
  // The tail: closed in the film. In the game it's open, with Pack a Punch in it: a press between two pillars, over a bed where your gun lies
  const tail = put(model([box(20, 14, 40, -46, 21, 0, PAINT), box(20, 3, 41, -46, 27, 0, FADED), box(2, 5, 13, -56.8, 20, 0, '#d8d3bd')]), 0, 0, 0, shell), trunk = new THREE.Group(); shell.add(trunk); trunk.visible = false;
  const IRON = '#3d4145', STEEL = '#8b8d88', BRASS = '#b08a45', glow = new THREE.MeshBasicMaterial({ color: '#a04dff' }), lit = (geo, to = trunk) => { const m = new THREE.Mesh(geo, glow); to.add(m); return m; };
  put(model([box(20, 2, 40, -46, 14.5, 0, DARK), box(1.5, 32, 35, -36.6, 30, 0, '#24232a'), // floor, back wall
    ...[-1, 1].flatMap((e) => [box(20, 14, 4, -46, 21, e * 18, PAINT), box(20, 3, 4.5, -46, 27, e * 18.2, FADED), box(4, 28, 4, -44, 30, e * 12.5, IRON), box(5, 2, 5, -44, 23.5, e * 12.5, BRASS), box(5, 2, 5, -44, 37, e * 12.5, BRASS), slope(20.5, 0.8, 0.8, -62.5, 21.5, e * 16.6, STEEL, 0.8)]), // sides, pillars, chains of the tailgate
    box(15, 1.8, 35, -65, 13.2, 0, FADED), box(13, 0.5, 31, -65, 14.3, 0, '#2b2a30'), ...[-10, 0, 10].map((z) => box(12, 0.6, 1.2, -65, 14.7, z, STEEL)), // tailgate
    box(13, 6, 27, -46, 18.5, 0, IRON), box(14, 1.2, 28, -46, 21.8, 0, STEEL), ...[-9, 9].map((z) => box(9, 2.2, 2, -47, 23, z, BRASS)), ...[-10, -5, 5, 10].map((z) => box(0.6, 1.4, 1.4, -52.7, 18.5, z, BRASS)), // bed, rests for the gun, bolts
    box(13, 5, 31, -45, 44, 0, IRON), box(0.8, 1.2, 31, -51.8, 42.2, 0, BRASS), ...[-6, 6].map((z) => cyl(1.3, 1.3, 9, -45, 39, z, STEEL, 8))]), 0, 0, 0, trunk); // the head it hangs from, two pistons
  const press = put(model([box(9, 4, 20, 0, 0, 0, STEEL), box(9.4, 1, 20.4, 0, 1.6, 0, BRASS), box(7, 1.2, 17, 0, -2.4, 0, IRON), ...[-6, 6].map((z) => cyl(0.9, 0.9, 8, 0, 5, z, '#c9cbc6', 8))]), -46, 36, 0, trunk);
  const cogs = [-1, 1].map((e) => { const m = put(model([at(round(3.4, 1.4, 9).rotateY(Math.PI / 2), 0, 0, 0, BRASS), at(round(1.2, 2, 6).rotateY(Math.PI / 2), 0, 0, 0, IRON), ...[0, 1, 2, 3].map((i) => at(new THREE.BoxGeometry(1.3, 8.6, 1.3).rotateX((i * Math.PI) / 4), 0, 0, 0, BRASS))]), -52.5, 44, e * 10, trunk); return m; });
  for (const z of [-8, -4, 0, 4, 8]) lit(cyl(0.7, 0.7, 17, -38.2, 31, z, '#fff', 8).g).position.set(-38.2, 31, z); lit(new THREE.BoxGeometry(0.6, 1.2, 9)).position.set(-52.7, 18.5, 0); for (const e of [-1, 1]) lit(new THREE.BoxGeometry(0.7, 17, 0.7)).position.set(-56, 37, e * 16.2); // tubes behind it, a slot, strips beside the opening
  const board = document.createElement('canvas'); board.width = 512; board.height = 96; const pen = board.getContext('2d'), sign = new THREE.CanvasTexture(board); sign.colorSpace = THREE.SRGBColorSpace; sign.anisotropy = 4;
  const paint = () => { pen.shadowBlur = 0; pen.fillStyle = '#17121f'; pen.fillRect(0, 0, 512, 96); pen.font = "700 66px 'Barlow Condensed', sans-serif"; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.shadowColor = '#a04dff'; pen.shadowBlur = 16; pen.fillStyle = '#d9b3ff'; for (let i = 0; i < 2; i++) pen.fillText('PACK A PUNCH', 256, 51, 470); sign.needsUpdate = true; }; paint(); document.fonts?.ready.then(paint);
  put(model([box(1.6, 7.6, 37, -57, 53.4, 0, BRASS), ...[-13, 13].map((z) => box(3, 1.5, 1.5, -55, 51, z, IRON))]), 0, 0, 0, trunk); const words = new THREE.MeshBasicMaterial({ map: sign }), face = new THREE.Mesh(new THREE.PlaneGeometry(35, 6.4).rotateY(-Math.PI / 2), words); face.position.set(-57.9, 53.4, 0); trunk.add(face);
  const work = put(new THREE.BufferGeometry(), 0, 0, 0, trunk); work.visible = false; work.rotation.y = Math.PI / 2; let since = 0;
  const crew = new THREE.Group(); shell.add(crew);
  return {
    g, shell, wheels, lamps, open: 1, key: '',
    // parts = the level's part list, done = which ones are fitted
    set(parts, done) {
      const missing = (id) => parts.some((p, i) => p.id === id && !done[i]); this.ready = done.every(Boolean); this.steams = missing('radiator'); this.power = !missing('battery');
      for (const k in bits) bits[k].visible = !missing(k); wheels.forEach((w, i) => { w.visible = !missing('tyres') && !(i === 0 && missing('wheel')); });
      stand.visible = missing('tyres'); jack.visible = missing('wheel'); this.sag = missing('tyres') ? -1 : missing('wheel') ? 0.4 : 0; lampMat.color.set(this.power && this.ready ? '#fff3c4' : this.power ? '#a89c74' : '#55564f');
    },
    seat(colors) { // who's in the car
      const key = colors.join(); if (key === this.key) return; this.key = key; for (const m of crew.children) m.geometry.dispose(); crew.clear();
      colors.slice(0, 8).forEach((c, i) => { const [x, z, up] = seats[i]; const k = up ? 0.95 : 0.72; put(playerModel(c), x, (up ? 51 : 24) - 16 * k, z, crew).scale.setScalar(k); });
    },
    // gun = { geo, k } while one is in there, mats = how it looks before and after. It slides in, gets hit a few times and comes out again
    punch(now, gun, mats) {
      tail.visible = false; trunk.visible = true; if (!gun) since = 0; else since = since || now; const t = gun ? (now - since) / 1000 : 0, ease = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
      const end = window.S.PUNCH.time, hits = gun && t > 0.7 && t < end - 0.6, beat = ((t - 0.4) % 0.5) / 0.5, down = hits ? (beat < 0.15 ? 1 - beat / 0.3 : beat < 0.75 ? 0.5 * (1 - ease((beat - 0.15) / 0.6)) : ease((beat - 0.75) / 0.25)) : 0; press.position.y = 36 - down * 7.5;
      const k = gun ? 0.75 + down * 0.6 : 0.55 + Math.sin(now / 500) * 0.12; glow.color.setRGB(0.5 * k, 0.16 * k, k); words.color.setScalar(gun ? 1 : 0.85); cogs.forEach((c, i) => { c.rotation.x = (i ? -now : now) / (gun ? 90 : 900); });
      work.visible = !!gun; if (gun) { const out = 1 - ease(t / 0.6) + ease((t - end + 0.5) / 0.5); work.geometry = gun.geo; work.material = mats[t > end / 2 ? 1 : 0]; work.scale.setScalar(gun.k * 0.56); work.position.set(-46.5 - out * 18, 26.5 + Math.sin(out * 3) * 2, 0); }
    },
    // idle = engine on, open = bonnet up
    update(dt, now, idle, open) {
      this.open += ((open ? 1 : 0) - this.open) * Math.min(1, dt * 4); hood.rotation.z = this.open * 0.95;
      shell.position.y = (this.sag || 0) + (idle ? Math.sin(now / 24) * 0.25 : 0); shell.rotation.z = this.sag === 0.4 ? -0.015 : 0;
    },
  };
}

// Puffs of smoke and steam: low-poly balls that swell up and shrink away
export class Smoke {
  constructor(scene, n = 120) { this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.32, depthWrite: false }), n); this.m.frustumCulled = false; this.n = n; this.list = []; this.t = new THREE.Object3D(); this.c = new THREE.Color(); for (let i = 0; i < n; i++) this.m.setColorAt(i, this.c); this.m.count = 0; scene.add(this.m); }
  puff(x, y, z, o = {}) { const { color = '#d5dad8', size = 9, up = 34, vx = 0, vz = 0, life = 1.8 } = o; if (this.list.length >= this.n) this.list.shift(); this.list.push({ x, y, z, vx: vx + (Math.random() - 0.5) * 10, vz: vz + (Math.random() - 0.5) * 10, up: up * (0.7 + Math.random() * 0.6), size: size * (0.7 + Math.random() * 0.6), life, t: 0, color, spin: Math.random() * 6 }); }
  draw(dt, windX = 0) {
    this.list = this.list.filter((p) => (p.t += dt / p.life) < 1);
    this.list.forEach((p, i) => { p.x += (p.vx + windX) * dt; p.y += p.up * dt; p.z += p.vz * dt; const s = p.size * (0.35 + p.t * 1.5) * Math.min(1, (1 - p.t) * 2.5); this.t.position.set(p.x, p.y, p.z); this.t.rotation.set(p.spin, p.spin + p.t, 0); this.t.scale.setScalar(Math.max(0.01, s)); this.t.updateMatrix(); this.m.setMatrixAt(i, this.t.matrix); this.m.setColorAt(i, this.c.set(p.color)); });
    this.m.count = this.list.length; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
  }
}
