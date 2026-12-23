// One Room = one running game. The server owns everything: movement, bullets, zombies, money.
'use strict';
const S = require('./js/shared.js');
const { T, W, H, DT, PLAYER, CORE, SHOP, FIX, MODES, NADE, THROW, JUMP, GUNS, TUNE, PUNCH, BOX, BUILDS, ZOMBIES, RISE, DROP, DROPS, CRAWL, BURST, LEVELS } = S;
const PREP = 45, OVER = 10, MAX_ALIVE = 220, WAIT = 12; // WAIT = how long the car waits for the rest once half the players are in
const r1 = (v) => Math.round(v * 10) / 10;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// distance along a ray until a map wall. The car and the boxes only block players' shots, never turrets: h(d) = height of the shot, it can pass over
function rayWall(L, x, y, dx, dy, max, h) {
  for (let d = 0; d < max; d += 8) {
    const tx = Math.floor((x + dx * d) / T), ty = Math.floor((y + dy * d) / T);
    if (L.solid(tx, ty) && (!L.low(tx, ty) || (h && h(d) < L.low(tx, ty)))) return d;
  }
  return max;
}
const tall = (z) => ZOMBIES[z.type].h * (z.up > 0 ? 1 - z.up / RISE : z.crawl ? CRAWL.h : 1); // how far a zombie sticks out of the ground right now
const canSee = (L, a, b) => { const d = dist(a, b) || 1; return rayWall(L, a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d) >= d; };

class Room {
  constructor(name, mode = 'normal') { this.name = name; this.mode = MODES[mode]; this.players = new Map(); this.away = new Map(); this.nextId = 1; this.tick = 0; this.time = 0; this.reset(); }

  // ---- the story: a level is won by fitting every car part and driving off ----
  reset() { // a new game, from the start
    this.wave = 1; this.saved = null; this.events = []; for (const p of this.everyone) p.fresh = true;
    this.enter(0); this.timer = PREP;
  }
  enter(lv) { // everyone starts a level at the car, with nothing built and no parts fitted
    this.lv = lv; this.level = LEVELS[lv]; this.phase = 'prep'; this.timer = PREP + 15; this.shop = Math.floor(Math.random() * this.level.shops.length); this.core = CORE.hp; this.leaving = 0;
    this.parts = this.level.parts.map(() => ({ paid: 0, done: false })); this.zombies = []; this.drops = []; this.bonus = { insta: 0, double: 0, sale: 0 }; this.dropped = 0; this.nades = []; this.queue = []; this.spawnCd = 0; this.boxes = this.level.boxes.map(() => ({ state: 3, gun: 0, t: 0, by: 0 })); this.home = Math.floor(Math.random() * this.boxes.length); this.boxes[this.home].state = 0; this.spins = 0;
    this.builds = new Map(); this.buildsDirty = true; this.flow = new Int32Array(W * H); this.huntFlow = new Int32Array(W * H); this.reflow();
    for (const p of this.everyone) { if (p.fresh) this.freshPlayer(p); else this.spawnPlayer(p); p.ready = p.aboard = false; p.reload = 0; }
  }
  drive() { // the film starts. What you built and still stands goes in the boot
    for (const b of this.builds.values()) { const p = this.everyone.find((q) => q.id === b.owner); if (p) { p.stock[b.k] = Math.min(SHOP.stack, p.stock[b.k] + 1); p.cash += this.worth(b); } }
    this.builds.clear(); this.reflow(); this.phase = 'drive'; this.timer = this.level.drive; this.nades = []; for (const p of this.players.values()) { p.ready = false; p.reload = 0; }
  }
  arrive() {
    if (this.lv === LEVELS.length - 1) { this.reset(); return; } // that was the last one: a new game
    this.enter(this.lv + 1); this.save();
  }
  save() { this.saved = { lv: this.lv, wave: this.wave, gear: new Map(this.everyone.map((p) => [p.id, structuredClone({ cash: p.cash, guns: p.guns, ammo: p.ammo, spare: p.spare, nades: p.nades, stock: p.stock, ups: p.ups, punched: p.punched })])) }; }
  retry() { // the car was wrecked: start this level again with what you had when you got here
    const s = this.saved; if (!s) { this.reset(); return; }
    this.wave = s.wave; this.enter(s.lv); for (const p of this.everyone) { const g = s.gear.get(p.id); p.pack = 0; if (g) Object.assign(p, structuredClone(g)); else this.freshPlayer(p); if (!p.guns[p.gun]) p.gun = 0; }
  }
  get still() { return this.phase === 'over' || this.phase === 'drive'; } // nothing to shoot, build or buy
  get carReady() { return this.parts.every((q) => q.done); }
  pay(p, i, all) { // everyone chips in for the same parts
    if (!this.atShop(p) || !Number.isInteger(i) || !this.parts[i] || this.parts[i].done) return;
    const q = this.parts[i], sum = Math.min(p.cash, S.partCost(this.level.parts[i], this.players.size) - q.paid, all ? 1e9 : 50); if (sum > 0) { p.cash -= sum; q.paid += sum; } this.checkParts();
  }
  checkParts() {
    if (!this.players.size) return; // everyone's connection dropped: prices don't change
    this.parts.forEach((q, i) => {
      const d = this.level.parts[i]; if (q.done || q.paid < S.partCost(d, this.players.size)) return; q.done = true;
      this.events.push(['fit']); this.say(this.carReady ? `${d.name} fitted. The car runs! Get in between waves` : `${d.name} fitted, ${this.parts.filter((o) => !o.done).length} to go`);
    });
  }
  get host() { let h; for (const p of this.players.values()) if (!h || p.id < h.id) h = p; return h; } // whoever has been here longest: first the creator, then the next in line
  get everyone() { return [...this.players.values(), ...this.away.values()]; } // also those whose connection dropped
  skip(p) { // the host starts the wave without waiting for the others
    if (this.phase !== 'prep' || p !== this.host || this.leaving > 0) return; // when the car is about to leave there is no wave to start
    this.say(`${p.name} started the wave`); this.startWave();
  }
  board(p) { if (this.phase === 'prep' && this.carReady && !p.dead && (p.aboard || S.carDist(p) <= CORE.reach + 30)) p.aboard = !p.aboard; }
  stepLeaving() { // everyone in: go. Half of them in: the rest gets a few seconds
    const all = [...this.players.values()]; for (const p of all) if (p.aboard && S.carDist(p) > CORE.reach + 60) p.aboard = false;
    const n = all.filter((p) => p.aboard).length; if (!n || n * 2 < all.length) { this.leaving = 0; return false; }
    this.leaving = this.leaving ? this.leaving - DT : WAIT; if (n === all.length || this.leaving <= 0) this.drive(); return true;
  }

  freshPlayer(p) {
    p.cash = PLAYER.cash + (this.wave - 1) * 100; p.kills = 0; p.ready = p.aboard = p.fresh = false;
    p.ups = GUNS.map(() => 0); p.punched = GUNS.map(() => false); p.pack = 0; p.guns = GUNS.map((g, i) => i === 0); p.ammo = GUNS.map((g) => g.mag); p.spare = GUNS.map((g) => g.spare); p.nades = NADE.start; p.stock = Object.fromEntries(Object.keys(BUILDS).map((k) => [k, 0])); p.nadeCd = 0; p.gun = 0; p.reload = 0; p.cd = 0;
    this.spawnPlayer(p);
  }
  spawnPlayer(p) { const a = Math.random() * 6.28; p.x = CORE.x + Math.cos(a) * 85; p.y = CORE.y + Math.sin(a) * 85; p.z = p.vx = p.vy = p.vz = 0; p.hp = PLAYER.hp; p.dead = 0; p.hurt = 0; p.safe = PLAYER.safe; S.collide(p, PLAYER.r, this.solidP); }
  wall = (tx, ty) => this.level.solid(tx, ty) || this.level.shopTile(this.shop, tx, ty); // the map and the shop's stall
  solidP = (tx, ty) => { if (this.wall(tx, ty)) return true; const b = this.builds.get(ty * W + tx); return !!b && BUILDS[b.k].solid; };

  world = S.makeWorld(() => this.level, this.wall, (tx, ty) => this.builds.get(ty * W + tx)); // you can stand on buildings and on the car

  join(name, send) {
    const p = { id: this.nextId++, name, send, a: 0, v: 0, rt: 0, fire: false, inputs: [], budget: 5, seq: 0 };
    this.freshPlayer(p); this.players.set(p.id, p); this.buildsDirty = true;
    this.say(`${name} joined`); return p;
  }
  leave(p) { this.players.delete(p.id); this.away.delete(p.id); this.say(`${p.name} left`); this.checkParts(); } // fewer players: parts get cheaper
  drop(p) { // connection lost: out of the game, but their cash, guns and place are kept for when they return
    this.players.delete(p.id); this.away.set(p.id, p); p.ready = p.aboard = p.fire = false; p.inputs = []; this.say(`${p.name} lost the connection`); this.checkParts();
  }
  back(p, send) { // also used when the new connection arrives before the old one is known to be dead
    p.send = send; p.inputs = []; p.seq = 0; p.budget = 5; p.fire = false; this.buildsDirty = true; if (!this.away.delete(p.id)) return;
    if ((p.dead && this.phase === 'prep') || this.solidP(Math.floor(p.x / S.T), Math.floor(p.y / S.T))) this.spawnPlayer(p); // the wave ended, or something was built where they stood
    this.players.set(p.id, p); this.say(`${p.name} is back`);
  }
  say(m) { this.events.push(['msg', m]); }

  // ---- messages from a client (already parsed, NOT trusted) ----
  message(p, m) {
    if (m.t === 'i') { // movement/aim input, one per client step
      if (!Number.isInteger(m.s) || !Number.isInteger(m.k) || !Number.isFinite(m.a) || !Number.isFinite(m.v) || !Number.isFinite(m.rt)) return;
      p.inputs.push(m); if (p.inputs.length > 20) p.inputs.shift();
    } else if (m.t === 'gun') { // switch to a gun you own
      if (!Number.isInteger(m.i) || !p.guns[m.i] || p.dead || p.pack) return;
      if (p.gun !== m.i) { p.gun = m.i; p.reload = 0; p.cd = 0.2; }
    } else if (m.t === 'reload') { if (!p.dead && !p.reload && !p.pack && p.ammo[p.gun] < this.gun(p).mag) this.startReload(p); }
    else if (m.t === 'ready') { if (this.phase === 'prep' || this.phase === 'drive') p.ready = !p.ready; }
    else if (m.t === 'skip') this.skip(p);
    else if (m.t === 'nade') this.throwNade(p, m.a, m.v);
    else if (m.t === 'help') { if (this.time - (p.helped ?? -1e9) > 2000) { p.helped = this.time; this.events.push(['help', p.id]); } } // works while down too
    else if (m.t === 'build') this.build(p, m.k, m.x, m.y);
    else if (m.t === 'take') this.take(p, m.x, m.y);
    else if (m.t === 'up') this.upgrade(p, m.x, m.y);
    else if (m.t === 'tune') this.tune(p, m.i);
    else if (m.t === 'punch') this.punch(p);
    else if (m.t === 'box') this.useBox(p);
    else if (m.t === 'ammo') this.buyAmmo(p, m.i);
    else if (m.t === 'chat') this.chat(p, m.m);
    else if (m.t === 'fix') { if (Number.isInteger(m.x) && Number.isInteger(m.y) && m.x >= 0 && m.x < W) { p.fix = m.y * W + m.x; p.fixAt = this.time; } } // sent again and again while the button is held
    else if (m.t === 'buy') this.buy(p, m.c, m.k, m.n);
    else if (m.t === 'sell') this.sell(p, m.k);
    else if (m.t === 'pay') this.pay(p, m.i, !!m.all);
    else if (m.t === 'wall') this.buyGun(p);
    else if (m.t === 'board') this.board(p);
  }
  chat(p, m) { // five in a row, then one every 1.5 s
    if (typeof m !== 'string') return; const text = [...m.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim()].slice(0, 120).join(''); if (!text) return;
    p.chats = Math.min(5, (p.chats ?? 5) + (this.time - (p.chatAt ?? this.time)) / 1500); p.chatAt = this.time; if (p.chats < 1) return; p.chats--;
    this.events.push(['chat', p.id, p.name, text]);
  }
  // ---- the shop: only between waves, and only next to the shopkeeper ----
  atShop(p) { return this.phase === 'prep' && !p.dead && dist(p, this.level.shops[this.shop]) <= SHOP.range + 30; } // a little slack for lag
  buy(p, c, k, n) { // c = 'nade' or 'build', k = which one, n = how many (stops when the money or the space runs out)
    if (!this.atShop(p)) return;
    const max = Number.isInteger(n) ? Math.min(n, 10) : 1;
    if (c === 'nade') { for (let i = max; i > 0 && p.cash >= NADE.cost && p.nades < NADE.carry; i--) { p.cash -= NADE.cost; p.nades++; } return; }
    if (c !== 'build' || typeof k !== 'string' || !Object.hasOwn(BUILDS, k)) return;
    for (let i = max; i > 0 && p.cash >= BUILDS[k].cost && p.stock[k] < SHOP.stack; i--) { p.cash -= BUILDS[k].cost; p.stock[k]++; }
  }
  sell(p, k) { // buildings you carry
    if (!this.atShop(p) || typeof k !== 'string' || !Object.hasOwn(BUILDS, k) || p.stock[k] < 1) return;
    p.stock[k]--; p.cash += Math.round(BUILDS[k].cost * SHOP.refund);
  }
  gun(p, i = p.gun) { return S.gunOf(i, p.ups[i], p.punched[i]); } // the numbers of a player's gun, upgrades included
  tune(p, i) { // upgrade a gun you own. The extra room comes filled
    if (!this.atShop(p) || !Number.isInteger(i) || !p.guns[i]) return; const cost = TUNE.cost[i][p.ups[i]]; if (!cost || p.cash < cost) return;
    const was = this.gun(p, i); p.cash -= cost; p.ups[i]++; const g = this.gun(p, i); p.ammo[i] += g.mag - was.mag; p.spare[i] += g.spare - was.spare; this.events.push(['buy', p.id]);
  }
  punch(p) { // the gun in your hands goes into the trunk of the car, and comes out better and loaded
    if (p.dead || this.still || p.pack || p.punched[p.gun] || p.cash < PUNCH.cost || !S.atTrunk(p)) return;
    p.cash -= PUNCH.cost; p.pack = PUNCH.time; p.reload = 0; this.events.push(['punch', p.id, 0]);
  }
  // ---- mystery boxes: 0 = closed, 1 = the guns go by, 2 = offers one to whoever paid, 3 = dark, the box is elsewhere, 4 = a bear came out: the money is gone, and it moves ----
  useBox(p) {
    const i = p.dead || p.pack || this.still ? -1 : this.level.boxAt(p), b = this.boxes[i]; if (!b) return;
    if (b.state === 0) {
      const bag = GUNS.map((g, k) => (p.guns[k] ? 0 : g.box || BOX.wall)); let n = Math.random() * bag.reduce((x, y) => x + y, 0), cost = this.bonus.sale ? DROP.sale : BOX.cost; if (!n || p.cash < cost) return;
      p.cash -= cost; Object.assign(b, { state: 1, gun: bag.findIndex((w) => (n -= w) < 0), t: BOX.spin, by: p.id }); this.spins++; this.events.push(['box', i, 1]);
    } else if (b.state === 2 && (b.by === p.id || !this.players.has(b.by))) {
      const k = b.gun; p.guns[k] = true; const g = this.gun(p, k); p.ammo[k] = g.mag; p.spare[k] = g.spare; p.gun = k; p.reload = 0; p.cd = 0.2; b.state = 0; this.events.push(['box', i, 3, p.id]);
    }
  }
  stepBoxes() {
    this.boxes.forEach((b, i) => {
      if (i !== this.home && this.bonus.sale && b.state === 3) b.state = 0; else if (i !== this.home && !this.bonus.sale && !b.state) b.state = 3; // a fire sale opens them all
      if (!b.state || b.state === 3 || (b.t -= DT) > 0) return;
      if (b.state === 1 && !this.bonus.sale && i === this.home && this.spins > BOX.stay && Math.random() < BOX.move) { b.state = 4; b.t = BOX.away; }
      else if (b.state === 1) { b.state = 2; b.t = BOX.hold; }
      else if (b.state === 4) { b.state = 3; this.spins = 0; const to = this.home = (i + 1 + Math.floor(Math.random() * (this.boxes.length - 1))) % this.boxes.length; this.boxes[to].state = 0; this.events.push(['box', to, 5]); return; }
      else b.state = 0;
      this.events.push(['box', i, b.state]);
    });
  }
  // ---- drops ----
  drop(z, kind) { // a zombie leaves something behind
    if (this.level.solid(Math.floor(z.x / T), Math.floor(z.y / T))) return;
    if (!kind) { if (!this.bag?.length) this.bag = DROPS.map((d) => [Math.random(), d.id]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); kind = this.bag.pop(); if (kind === 'fix' && !this.builds.size) kind = 'ammo'; this.dropped++; }
    this.drops.push({ id: this.nextId++, k: DROPS.findIndex((d) => d.id === kind), x: z.x, y: z.y, t: DROP.life }); this.events.push(['drop', Math.round(z.x), Math.round(z.y)]);
  }
  stepDrops() {
    for (const k in this.bonus) if (this.bonus[k] && !(this.bonus[k] = Math.max(0, this.bonus[k] - DT))) this.events.push(['ended', k]);
    this.drops = this.drops.filter((d) => {
      const p = [...this.players.values()].find((q) => !q.dead && Math.hypot(q.x - d.x, q.y - d.y) < DROP.reach); if (p) this.takeDrop(DROPS[d.k], p); return !p && (d.t -= DT) > 0;
    });
  }
  takeDrop({ id, name }, by) {
    this.events.push(['take', id, by.id]); this.say(`${by.name} found ${name}`); if (id in this.bonus) { this.bonus[id] = DROP.time; return; }
    if (id === 'ammo') for (const p of this.players.values()) { p.guns.forEach((own, i) => { if (own) p.spare[i] = Math.max(p.spare[i], this.gun(p, i).spare); }); p.nades = Math.max(p.nades, NADE.max); }
    if (id === 'fix') { for (const b of this.builds.values()) b.hp = S.buildHp(b.k, b.n); this.buildsDirty = true; }
    if (id === 'nuke') {
      for (const z of this.zombies) if (z.hp > 0) { z.hp = 0; this.events.push(['die', Math.round(z.x), Math.round(z.y), z.type, z.id, Math.round(Math.atan2(z.y - by.y, z.x - by.x) * 100) / 100, 3, 0]); if (BURST[z.type]) this.events.push(['pop', Math.round(z.x), Math.round(z.y), z.type]); } // the ones that burst do no harm now
      for (const p of this.players.values()) p.cash += Math.round(DROP.nuke * S.pay(this.wave) * (this.bonus.double ? 2 : 1));
    }
  }
  buyAmmo(p, i) { // at the shop, for any gun you own
    if (!this.atShop(p) || !Number.isInteger(i) || !p.guns[i]) return; const g = this.gun(p, i); if (!g.spare || p.spare[i] >= g.spare || p.cash < g.refill) return;
    p.cash -= g.refill; p.spare[i] = g.spare; this.events.push(['buy', p.id]);
  }
  stepPunch(p) {
    if (!p.pack) return; p.pack = Math.max(0, p.pack - DT); if (p.pack) return;
    const i = p.gun; p.punched[i] = true; const g = this.gun(p); p.ammo[i] = g.mag; p.spare[i] = g.spare; this.events.push(['punch', p.id, 1]); this.say(`${p.name} got the ${g.name}`);
  }
  // ---- guns hang on walls. If you have the gun already you buy bullets for it ----
  buyGun(p) {
    const i = p.dead || p.pack || this.still ? -1 : this.level.gunAt(p); if (i < 0) return; const k = this.level.guns[i].gun, g = this.gun(p, k);
    if (!p.guns[k]) { if (p.cash < g.cost) return; p.cash -= g.cost; p.guns[k] = true; p.ammo[k] = g.mag; p.spare[k] = g.spare; p.gun = k; p.reload = 0; p.cd = 0.2; }
    else if (p.spare[k] < g.spare && p.cash >= g.refill) { p.cash -= g.refill; p.spare[k] = g.spare; } else return;
    this.events.push(['buy', p.id]);
  }
  startReload(p) { const g = this.gun(p); if (!g.spare || p.spare[p.gun] > 0) p.reload = g.reload; }
  endReload(p) { const g = this.gun(p), n = g.spare ? Math.min(g.mag - p.ammo[p.gun], p.spare[p.gun]) : g.mag - p.ammo[p.gun]; p.reload = 0; p.ammo[p.gun] += n; if (g.spare) p.spare[p.gun] -= n; }
  throwNade(p, a, v) {
    if (p.dead || p.nadeCd > 0 || this.still || !Number.isFinite(a) || !Number.isFinite(v)) return;
    if (p.nades < 1) return; p.nades--;
    p.nadeCd = THROW.wait; p.cd = Math.max(p.cd, 0.35);
    const up = Math.max(-1.4, Math.min(1.4, v + 0.16)), h = Math.cos(up) * THROW.speed; // thrown a little above where you look
    this.nades.push({ id: this.nextId++, owner: p.id, fuse: NADE.fuse, x: p.x, y: p.y, z: p.z + (p.low ? PLAYER.crouchEye : PLAYER.eye) - 4, vx: Math.cos(a) * h + p.vx * 0.6, vy: Math.sin(a) * h + p.vy * 0.6, vz: Math.sin(up) * THROW.speed });
    this.events.push(['throw', p.id]);
  }
  stepNades() {
    const wall = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1 && this.level.map[y * W + x] === 1;
    for (const n of this.nades) {
      const z0 = n.z, solid = (x, y) => this.level.solid(x, y) && !(z0 > THROW.wall && wall(x, y)) && !(this.level.low(x, y) && z0 > this.level.low(x, y)); // high throws clear the inner walls, the car and the boxes
      n.fuse -= DT; n.vz -= JUMP.gravity * DT; n.z += n.vz * DT; let hard = 0;
      for (let k = 0; k < 4; k++) { // small steps, so it can't skip into a corner
        const ox = n.x, oy = n.y, x = ox + (n.vx * DT) / 4, y = oy + (n.vy * DT) / 4; n.x = x; n.y = y; S.collide(n, 5, solid);
        if (solid(Math.floor(n.x / T), Math.floor(n.y / T))) { n.x = ox; n.y = oy; n.vx *= -0.5; n.vy *= -0.5; continue; }
        const dx = n.x - x, dy = n.y - y, m = Math.hypot(dx, dy); if (m < 0.01) continue;
        const nx = dx / m, ny = dy / m, into = n.vx * nx + n.vy * ny; if (into < 0) { n.vx -= 1.5 * into * nx; n.vy -= 1.5 * into * ny; hard = Math.max(hard, -into); } // off the walls
      }
      const floor = z0 > THROW.wall && wall(Math.floor(n.x / T), Math.floor(n.y / T)) ? THROW.wall + 2 : this.level.low(Math.floor(n.x / T), Math.floor(n.y / T)) + 3; // can land on top of a wall
      if (n.z < floor) { n.z = floor; hard = Math.max(hard, -n.vz); n.vz = n.vz < -60 ? n.vz * -0.42 : 0; n.vx *= 0.72; n.vy *= 0.72; } // off the ground
      if (hard > 90) this.events.push(['bounce', Math.round(n.x), Math.round(n.y), Math.round(n.z)]);
      if (n.fuse > 0) continue;
      this.events.push(['burst', Math.round(n.x), Math.round(n.y)]);
      for (const z of this.zombies) {
        const q = dist(n, z); if (z.hp <= 0 || q >= NADE.radius + z.r || (n.z < 90 && !canSee(this.level, n, z))) continue;
        this.hurtZombie(z, NADE.dmg * (1 - 0.65 * Math.min(1, q / NADE.radius)), n.owner, Math.atan2(z.y - n.y, z.x - n.x), 5 - (3 * q) / (NADE.radius + z.r), false, true);
      }
    }
    this.nades = this.nades.filter((n) => n.fuse > 0);
  }
  build(p, k, tx, ty) {
    if (p.dead || this.still || typeof k !== 'string' || !Object.hasOwn(BUILDS, k) || !Number.isInteger(tx) || !Number.isInteger(ty) || !this.level.canBuild(tx, ty)) return;
    const d = BUILDS[k], i = ty * W + tx, c = { x: (tx + 0.5) * T, y: (ty + 0.5) * T };
    if (this.builds.has(i) || p.stock[k] < 1 || dist(p, c) > PLAYER.buildRange) return;
    const on = (o, r) => Math.abs(o.x - c.x) < T / 2 + r && Math.abs(o.y - c.y) < T / 2 + r;
    if (this.zombies.some((z) => on(z, z.r - 2))) return;
    if (d.solid) for (const q of this.players.values()) if (!q.dead && on(q, PLAYER.r - 2)) return;
    p.stock[k]--;
    this.builds.set(i, { i, k, n: 0, x: c.x, y: c.y, hp: d.hp, owner: p.id, cd: d.rate ? 1 / d.rate : 0 }); // loads first, so moving a cannon around doesn't make it shoot faster
    this.reflow();
  }
  take(p, tx, ty) { // back into the inventory. Not when damaged, or you could repair things by picking them up
    if (p.dead || this.still || !Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || tx >= W) return;
    const b = this.builds.get(ty * W + tx); if (!b || dist(p, b) > PLAYER.buildRange) return;
    if (b.owner !== p.id && this.players.has(b.owner)) return; // someone else's
    if (b.hp < S.buildHp(b.k, b.n) || p.stock[b.k] >= SHOP.stack) return;
    p.stock[b.k]++; p.cash += this.worth(b);
    this.builds.delete(b.i); this.reflow();
  }

  worth(b) { let sum = 0; for (let n = 0; n < b.n; n++) sum += S.upCost(b.k, n); return Math.round(sum * SHOP.refund); } // what you get back for its upgrades
  upgrade(p, tx, ty) { // where it stands, during waves too, and anyone's
    if (p.dead || this.still || !Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || tx >= W) return;
    const b = this.builds.get(ty * W + tx); if (!b || dist(p, b) > PLAYER.buildRange) return;
    const cost = S.upCost(b.k, b.n); if (!cost || p.cash < cost) return;
    p.cash -= cost; b.hp += S.buildHp(b.k, b.n + 1) - S.buildHp(b.k, b.n); b.n++; this.buildsDirty = true; this.events.push(['up', b.x, b.y, p.id]);
  }

  // Two maps: the way to the car, and the way to the nearest turret or cannon (for hunters).
  reflow() {
    this.buildsDirty = true;
    const guns = [...this.builds.values()].filter((b) => BUILDS[b.k].range).map((b) => b.i); this.hasGuns = guns.length > 0;
    this.fillFlow(this.flow, CORE.tiles.map(([x, y]) => y * W + x)); if (this.hasGuns) this.fillFlow(this.huntFlow, guns);
  }
  // Cost to the closest of the target tiles, for every tile. Buildings are passable at a high cost: zombies take a reasonable detour,
  // but if you wall everything off they go straight for the barricade and chew through.
  fillFlow(f, targets) {
    f.fill(1e9); const buckets = [];
    const put = (i, c) => { if (c < f[i]) { f[i] = c; (buckets[c] = buckets[c] || []).push(i); } };
    for (const i of targets) put(i, 0);
    for (let c = 0; c < buckets.length; c++) for (const i of buckets[c] || []) {
      if (f[i] !== c) continue;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = (y + dy) * W + x + dx;
        if ((!dx && !dy) || !this.stepOk(x, y, dx, dy)) continue;
        put(j, c + (dx && dy ? 14 : 10) + (this.builds.has(j) ? 120 : 0) + (this.level.wet[j] ? 7 : 0));
      }
    }
  }
  stepOk(x, y, dx, dy) {
    if (this.wall(x + dx, y + dy)) return false;
    if (!dx || !dy) return true;
    const blocked = (a, b) => this.wall(a, b) || this.builds.has(b * W + a); // no squeezing past corners
    return !blocked(x + dx, y) && !blocked(x, y + dy) && !this.builds.has((y + dy) * W + x + dx) && !this.builds.has(y * W + x);
  }

  // ---- waves ----
  startWave() {
    const w = this.wave, circus = S.clowns(w), n = Math.round((circus ? S.CLOWNS : 1) * this.mode.horde * (6 + 4 * w) * S.crowd(this.players.size) * this.level.more), [runner, brute, bloater] = this.level.mix(w);
    this.phase = 'wave'; this.dropped = 0; this.spawnCd = 0; this.queue = [];
    for (let i = 0; i < n; i++) { const r = Math.random(); this.queue.push(circus ? 4 : r < brute ? 2 : r < brute + bloater ? 3 : r < bloater + Math.max(brute, runner) ? 1 : 0); }
    if (w % 5 === 0 && !circus) for (let i = 0; i < (this.mode.horde * w) / 5; i++) this.queue.push(2);
    this.say(circus ? `Wave ${w}: clowns! Shoot them before they reach you` : `Wave ${w}`); if (circus) this.events.push(['clowns']);
  }
  risePoint() { // somewhere around a gate, where nobody can build. Not in water, and not right under a player
    const G = this.level.gates, g = G[(Math.random() * G.length) | 0];
    for (let k = 0; k < 20; k++) {
      const x = g.x - 3 + Math.random() * (g.w + 6), y = g.y - 3 + Math.random() * (g.h + 6), tx = Math.floor(x), ty = Math.floor(y), at = { x: x * T, y: y * T };
      if (!this.wall(tx, ty) && !this.builds.has(ty * W + tx) && !this.level.isWet(tx, ty) && this.flow[ty * W + tx] < 1e9 && ![...this.players.values()].some((p) => !p.dead && dist(p, at) < 90)) return at;
    }
    return { x: (g.x + 0.5 + Math.random() * (g.w - 1)) * T, y: (g.y + 0.5 + Math.random() * (g.h - 1)) * T };
  }
  spawnZombie(type) {
    const d = ZOMBIES[type], z = { id: this.nextId++, type, r: d.r, ...this.risePoint(), up: RISE, cd: 0.5, hunt: Math.random() < d.hunt, speed: d.speed * (0.85 + Math.random() * 0.3) };
    z.hp = z.max = d.hp * this.mode.hp * 1.12 ** (this.wave - 1); S.collide(z, z.r, this.wall); this.zombies.push(z); this.events.push(['rise', Math.round(z.x), Math.round(z.y), type]);
  }

  step() {
    this.tick++; this.time += DT * 1000;
    for (const p of this.players.values()) this.stepPlayer(p);
    this.stepNades(); this.stepBoxes(); this.stepDrops();
    if (this.phase === 'prep') {
      this.timer -= DT;
      const all = [...this.players.values()];
      if (this.carReady && this.stepLeaving()) { /* no new wave while people are getting in */ }
      else if (this.timer <= 0 || (all.length && all.every((p) => p.ready))) this.startWave();
    } else if (this.phase === 'wave') {
      this.spawnCd = Math.max(this.spawnCd, -DT) - DT;
      while (this.queue.length && this.spawnCd <= 0 && this.zombies.length < MAX_ALIVE) {
        this.spawnZombie(this.queue.shift());
        this.spawnCd += Math.max(0.15, 1 - this.wave * 0.05) / (1 + 0.4 * (this.players.size - 1)) / this.mode.horde;
      }
      this.stepZombies(); this.stepTurrets();
      this.zombies = this.zombies.filter((z) => z.hp > 0);
      if (this.core <= 0) { this.core = 0; this.phase = 'over'; this.timer = OVER; }
      else if (!this.queue.length && !this.zombies.length) this.endWave();
    } else {
      this.timer -= DT; const all = [...this.players.values()];
      if (this.phase === 'over') { if (this.timer <= 0) this.retry(); }
      else if (this.timer <= 0 || (all.length && all.every((p) => p.ready))) this.arrive(); // T skips the film
    }
    if (this.tick % 2 === 0) this.snapshot();
  }
  endWave() {
    const shops = this.level.shops; this.shop = (this.shop + 1 + Math.floor(Math.random() * (shops.length - 1))) % shops.length; // never the same gate twice in a row
    const bonus = Math.round(((75 + 25 * this.wave) * S.pay(this.wave)) / 5) * 5;
    this.say(`Wave ${this.wave} cleared: +$${bonus}. The shop is at the ${shops[this.shop].gate} ${this.level.way}`);
    for (const p of this.players.values()) { p.cash += bonus; p.nades = Math.max(p.nades, Math.min(NADE.max, p.nades + NADE.gain)); p.ready = false; if (p.dead) this.spawnPlayer(p); p.hp = PLAYER.hp; }
    const at = shops[this.shop]; for (const p of this.players.values()) if (Math.abs(p.x - at.x) < S.T + PLAYER.r && Math.abs(p.y - at.y) < S.T / 2 + PLAYER.r) p.y = at.y + Math.sin(at.face) * (S.T / 2 + PLAYER.r + 2); // the stall landed on them: put them in front of it
    this.core = Math.min(CORE.hp, this.core + 100);
    this.reflow(); // the stall moved
    this.wave++; this.phase = 'prep'; this.timer = PREP;
  }

  repair(p) {
    const b = this.time - (p.fixAt ?? -1e9) < 250 && !this.still && this.builds.get(p.fix), max = b && S.buildHp(b.k, b.n);
    if (!b || b.hp >= max || dist(p, b) > FIX.range) return false;
    b.hp = Math.min(max, b.hp + FIX.rate * (this.phase === 'prep' ? FIX.calm : 1) * DT); this.buildsDirty = true; return true;
  }
  stepPlayer(p) {
    // inputs are replayed one by one; the budget stops speed hacks but absorbs network bursts
    p.budget = Math.min(12, p.budget + 1);
    let fire = p.fire;
    while (p.inputs.length && p.budget >= 1) {
      const m = p.inputs.shift(); p.budget--; p.seq = m.s; p.a = m.a; p.v = Math.max(-1.5, Math.min(1.5, m.v)); p.rt = m.rt; p.low = !!(m.k & 32); p.fire = !!m.f; fire = fire || p.fire; p.seen = this.time;
      if (!p.dead) S.movePlayer(p, m.f ? m.k & ~16 : m.k, m.a, this.world);
    }
    if (this.time - (p.seen || 0) > 500) p.fire = fire = false; // tab hidden / lagging out: stop shooting
    this.stepPunch(p); if (p.dead) { p.dead -= DT; if (p.dead <= 0) this.spawnPlayer(p); return; }
    p.safe = Math.max(0, p.safe - DT); p.hurt += DT; if (p.hurt > 5) p.hp = Math.min(PLAYER.hp, p.hp + 8 * DT);
    if (this.repair(p) || p.pack) fire = false; // hands full
    p.cd -= DT; p.nadeCd = Math.max(0, p.nadeCd - DT);
    const g = this.gun(p);
    if (p.reload) { p.reload -= DT; if (p.reload <= 0) { this.endReload(p); } return; }
    if (this.still || !fire) { p.cd = Math.max(p.cd, 0); return; }
    if (p.cd > 0) return;
    if (p.ammo[p.gun] <= 0) { this.startReload(p); p.cd = 0; return; }
    p.cd += 1 / g.rate; p.ammo[p.gun]--; // += keeps odd fire rates accurate on a 30 Hz tick
    const eye = (p.low ? PLAYER.crouchEye : PLAYER.eye) + p.z;
    let best = null; // one hit marker per trigger pull, however many pellets land
    for (let i = 0; i < g.pellets; i++) {
      const t = Math.random() * 6.28, r = Math.sqrt(Math.random()) * g.spread * (p.low ? 0.5 : 1); // round spread cone
      const h = this.shoot(p, p.a + Math.cos(t) * r, g, p.id, 'p' + p.id, { v: p.v + Math.sin(t) * r, eye, rt: p.rt });
      if (h && (!best || h[4] + h[5] > best[4] + best[5])) best = h;
    }
    if (best) this.events.push(best);
    if (p.ammo[p.gun] <= 0) this.startReload(p);
  }
  // Where a zombie was at server time t: players aim at what they see, which is a little in the past.
  zombieAt(z, t) {
    const h = z.hist; if (!h || !h.length || t >= this.time) return z;
    for (let i = h.length - 1; i > 0; i--) if (h[i - 1][0] <= t) { const a = h[i - 1], b = h[i], q = Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)); return { x: a[1] + (b[1] - a[1]) * q, y: a[2] + (b[2] - a[2]) * q }; }
    return { x: h[0][1], y: h[0][2] };
  }
  // aim = { v: pitch, eye: height, rt: time the shooter was seeing } for players; turrets shoot flat and always hit.
  // Returns a hit event for the first zombie hit, or null.
  shoot(from, a, g, owner, src, aim) {
    const dx = Math.cos(a), dy = Math.sin(a), slope = aim ? Math.tan(aim.v) : 0, h0 = aim ? aim.eye : 32;
    let end = rayWall(this.level, from.x, from.y, dx, dy, g.range, aim && ((d) => h0 + slope * d)); if (slope < 0) end = Math.min(end, h0 / -slope); // stops in the ground
    const hits = [];
    for (const z of this.zombies) {
      if (z.hp <= 0 || (!aim && z.up > RISE / 2)) continue;
      const at = aim ? this.zombieAt(z, Math.max(this.time - 450, aim.rt)) : z, rx = at.x - from.x, ry = at.y - from.y, along = rx * dx + ry * dy, off = Math.abs(rx * dy - ry * dx), r = z.r + (aim ? 0 : 4);
      if (along < 0 || along > end + z.r || off >= r) continue;
      const top = tall(z); let head = false, legs = false;
      if (aim) { // does the bullet pass through the body between entering and leaving its circle?
        const half = Math.sqrt(r * r - off * off), y0 = h0 + slope * Math.max(0, along - half), y1 = h0 + slope * (along + half);
        if (Math.min(y0, y1) > top + 1 || Math.max(y0, y1) < 0) continue;
        const y = h0 + slope * along; head = y > top * (z.crawl ? 0.6 : S.HEAD); legs = !z.crawl && y < top * CRAWL.knee; // a crawler carries its head low
      }
      hits.push([along, z, head, legs, top]);
    }
    hits.sort((p, q) => p[0] - q[0]);
    let left = (g.pierce || 0) + 1, first = null;
    for (const [d, z, head, legs, top] of hits) {
      this.events.push(['hurt', z.id, Math.round(from.x + dx * d), Math.round(from.y + dy * d), Math.round(Math.min(top, h0 + slope * d)), Math.round(a * 100) / 100, head ? 1 : 0, g.push]); // for the body's reaction
      this.hurtZombie(z, g.dmg * (head ? S.HEADSHOT : 1), owner, a, g.push, head, legs);
      if (!first && aim) first = ['hit', owner, Math.round(from.x + dx * d), Math.round(from.y + dy * d), head ? 1 : 0, z.hp <= 0 ? 2 : 0, Math.round(h0 + slope * d)];
      if (--left === 0) { end = d; break; }
    }
    this.events.push(['shot', src, Math.round(from.x), Math.round(from.y), Math.round(from.x + dx * end), Math.round(from.y + dy * end), Math.round(aim ? h0 + slope * end : 26)]);
    return first;
  }
  hurtZombie(z, dmg, owner, a, push, head, legs) { // a = direction the blow came in, push = its force: decide how the body falls
    if (z.hp <= 0) return; const p = this.players.get(owner);
    z.hp -= p && this.bonus.insta ? Infinity : dmg; if (z.hp > 0) { this.cripple(z, legs); return; }
    this.events.push(['die', Math.round(z.x), Math.round(z.y), z.type, z.id, Math.round(a * 100) / 100, push, head ? 1 : 0]);
    if (p) { p.cash += Math.round((ZOMBIES[z.type].cash * S.pay(this.wave) * (this.bonus.double ? 2 : 1)) / this.mode.horde); p.kills++; if (this.dropped < DROP.max && Math.random() < DROP.chance) this.drop(z); }
    if (BURST[z.type]) this.burst(z, owner);
    if (S.clowns(this.wave) && !this.queue.length && this.dropped < 99 && this.zombies.every((o) => o.hp <= 0)) { this.dropped = 99; this.drop(z, 'ammo'); } // the last clown always leaves Max Ammo
  }
  cripple(z, legs) { // badly hurt: now and then one loses its legs and crawls on. One roll, and one more the first time the legs are hit
    if (z.crawl || z.up > 0 || z.hp >= z.max * CRAWL.below || (legs ? z.triedLegs : z.tried)) return;
    if (legs) z.triedLegs = true; else z.tried = true; if (Math.random() >= (legs ? CRAWL.legs : ZOMBIES[z.type].fall)) return;
    z.crawl = true; z.down = CRAWL.down; this.events.push(['fell', Math.round(z.x), Math.round(z.y), z.type, z.id]);
  }
  burst(z, owner) { // a bloater or clown goes off: everything near it gets hurt, zombies too
    const B = BURST[z.type]; this.events.push(['pop', Math.round(z.x), Math.round(z.y), z.type]);
    const hit = (o, r) => { const q = dist(z, o) - r; return q < B.radius && canSee(this.level, z, o) ? 1 - 0.65 * Math.max(0, q / B.radius) : 0; };
    for (const p of this.players.values()) { const k = hit(p, 0); if (k) this.hurtPlayer(p, B.player * k); }
    for (const b of [...this.builds.values()]) { const k = hit(b, 0); if (k) this.hurtBuild(b, B.build * k); }
    if (S.carDist(z) < B.radius) { this.core -= B.core; this.events.push(['core']); }
    for (const o of this.zombies) { const k = o !== z && o.hp > 0 ? hit(o, o.r) : 0; if (k) this.hurtZombie(o, B.zombie * k, owner, Math.atan2(o.y - z.y, o.x - z.x), 3); }
  }
  hurtBuild(b, dmg) {
    b.hp -= dmg; this.buildsDirty = true; if (b.hp > 0 || !this.builds.delete(b.i)) return; this.reflow();
    const gun = BUILDS[b.k].range; this.events.push(['boom', b.x, b.y, gun ? 50 : 24]); if (gun) this.say(`${BUILDS[b.k].name} destroyed!`);
  }
  hurtPlayer(p, dmg) {
    if (p.dead || p.safe > 0) return;
    p.hp -= dmg; p.hurt = 0; if (p.hp > 0) return;
    p.hp = 0; p.dead = PLAYER.respawn; p.reload = 0; p.z = this.world.floor(Math.floor(p.x / T), Math.floor(p.y / T)); p.vx = p.vy = p.vz = 0; this.say(`${p.name} went down`);
  }

  stepZombies() {
    const zs = this.zombies, solid = (x, y) => this.wall(x, y) || this.builds.has(y * W + x);
    for (const z of zs) {
      if (z.hp <= 0) continue;
      if (z.up > 0) { z.up -= DT; continue; } // still digging itself out
      if (z.down > 0) { z.down -= DT; continue; } // just went down
      z.cd -= DT;
      const def = ZOMBIES[z.type], bite = () => { if (z.cd > 0) return false; z.cd = 1; return true; };
      const boom = () => this.hurtZombie(z, Infinity, 0, 0, 0); let target = null, best = def.sees || 130; // players that get close pull aggro
      for (const p of this.players.values()) { const d = dist(p, z); if (!p.dead && !(z.crawl && p.z > 20) && d < best && (!p.low || d < 70) && canSee(this.level, z, p)) { best = d; target = p; } }
      if (target && best < z.r + PLAYER.r + (target.z > 20 ? 20 : 5)) { if (def.rush) { boom(); continue; } if (bite() && !target.safe) { this.hurtPlayer(target, def.bite * this.mode.hit); this.events.push(['bite', target.id, Math.round(z.x), Math.round(z.y)]); } continue; } // up on the car or a turret they grab your legs
      const dc = S.carDist(z), hunting = z.hunt && this.hasGuns, flow = hunting ? this.huntFlow : this.flow; // no turrets (left)? back to the car
      if (!hunting && dc < z.r + 8) { if (def.rush) boom(); else if (bite()) { this.core -= def.dmg * this.mode.hit; this.events.push(['core']); } continue; }
      let { x: gx, y: gy } = S.nearCar(z.x, z.y);
      if (target) { gx = target.x; gy = target.y; }
      else if (hunting || dc > 45) {
        const x = Math.floor(z.x / T), y = Math.floor(z.y / T); let low = 1e9;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || !this.stepOk(x, y, dx, dy)) continue;
          const c = flow[(y + dy) * W + x + dx] + (dx && dy ? 14 : 10); // flow already includes the cost of a building on that tile
          if (c < low) { low = c; gx = (x + dx + 0.5) * T; gy = (y + dy + 0.5) * T; }
        }
      }
      const d = Math.hypot(gx - z.x, gy - z.y) || 1, ux = (gx - z.x) / d, uy = (gy - z.y) / d;
      const b = this.builds.get(Math.floor((z.y + uy * (z.r + 5)) / T) * W + Math.floor((z.x + ux * (z.r + 5)) / T));
      if (b) {
        if (def.rush) boom(); else if (bite()) this.hurtBuild(b, def.dmg * this.mode.hit);
        continue;
      }
      const v = z.speed * (z.crawl ? CRAWL.speed : 1) * (this.level.isWet(Math.floor(z.x / T), Math.floor(z.y / T)) ? S.WADE : 1) * DT; z.x += ux * v; z.y += uy * v;
    }
    for (let i = 0; i < zs.length; i++) for (let j = i + 1; j < zs.length; j++) { // keep them from stacking
      const a = zs[i], b = zs[j]; if (a.up > 0 || b.up > 0) continue; const dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.9;
      if (Math.abs(dx) > m || Math.abs(dy) > m) continue;
      const d = Math.hypot(dx, dy) || 0.01; if (d >= m) continue;
      const k = ((m - d) / d) * 0.25; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
    }
    for (const z of zs) { S.collide(z, z.r, solid); (z.hist = z.hist || []).push([this.time, z.x, z.y]); if (z.hist.length > 16) z.hist.shift(); }
  }
  stepTurrets() {
    for (const b of this.builds.values()) {
      const d = S.buildOf(b.k, b.n); if (!d.range) continue;
      b.cd -= DT; if (b.cd > 0) continue;
      let t = null, best = d.range;
      for (const z of this.zombies) { if (z.hp <= 0 || z.up > RISE / 2) continue; const q = dist(b, z); if (q < best && canSee(this.level, b, z)) { best = q; t = z; } }
      if (!t) { b.cd = 0.1; continue; }
      b.cd += 1 / d.rate;
      if (!d.splash) { this.shoot(b, Math.atan2(t.y - b.y, t.x - b.x), d, b.owner, 'b' + b.i); continue; }
      const x = t.x, y = t.y;
      for (const z of this.zombies) { const q = Math.hypot(z.x - x, z.y - y); if (q < d.splash) this.hurtZombie(z, d.dmg * (1 - (0.5 * q) / d.splash), b.owner, Math.atan2(z.y - b.y, z.x - b.x), 3); }
      this.events.push(['shot', 'b' + b.i, b.x, b.y, Math.round(x), Math.round(y)], ['boom', Math.round(x), Math.round(y), d.splash]);
    }
  }

  // Shared part is stringified once; each player gets a small private part on top.
  snapshot() {
    const s = {
      t: 's', time: Math.round(this.time), ph: this.phase, lv: this.lv, sh: this.shop, w: this.wave, tm: Math.max(0, Math.ceil(this.timer)), core: Math.max(0, Math.ceil(this.core)), pt: this.parts.map((q, i) => [q.paid, S.partCost(this.level.parts[i], this.players.size), q.done ? 1 : 0]), go: Math.ceil(this.leaving), host: this.host?.id, left: this.queue.length + this.zombies.length,
      z: this.zombies.map((z) => [z.id, z.type, Math.round(z.x), Math.round(z.y), Math.round((z.hp / z.max) * 100), z.up > 0 ? -Math.ceil((z.up / RISE) * 100) : z.crawl ? 1 : 0]), // last one: 1 = crawls, below 0 = % still to go out of the ground
      p: [...this.players.values()].map((p) => [p.id, p.name, r1(p.x), r1(p.y), Math.round(p.a * 100) / 100, Math.ceil(p.hp), p.gun, Math.ceil(p.dead), p.cash, p.kills, p.ready ? 1 : 0, p.low ? 1 : 0, p.reload ? 1 : 0, Math.round(p.z), p.aboard ? 1 : 0, Math.ceil(p.safe), p.punched[p.gun] ? 1 : 0, p.pack ? 1 : 0]),
      d: this.drops.map((d) => [d.id, d.k, Math.round(d.x), Math.round(d.y), Math.ceil(d.t)]), fx: Object.values(this.bonus).map(Math.ceil),
      bx: this.boxes.map((b) => [b.state, b.state === 2 ? b.gun : -1, r1(b.t), b.by]),
      n: this.nades.map((n) => [n.id, Math.round(n.x), Math.round(n.y), Math.round(n.z)]),
      e: this.events,
    };
    if (this.buildsDirty) s.b = [...this.builds.values()].map((b) => [b.i, b.k, Math.ceil(b.hp), b.owner, b.n]);
    this.buildsDirty = false; this.events = [];
    const head = JSON.stringify(s).slice(0, -1);
    for (const p of this.players.values()) p.send(`${head},"me":${JSON.stringify({ s: p.seq, x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, ammo: p.ammo[p.gun], spare: p.spare, rl: r1(p.reload), guns: p.guns, nades: p.nades, stock: p.stock, ups: p.ups, punched: p.punched, pack: r1(p.pack) })}}`);
  }
}
module.exports = { Room };
