// One Room = one running game. The server owns everything: movement, bullets, zombies, money.
'use strict';
const S = require('./js/shared.js');
const { T, W, H, DT, PLAYER, CORE, DIFFICULTY, GUNS, BUILDS, ZOMBIES, GATES } = S;
const PREP = 25, OVER = 10, MAX_ALIVE = 220;
const r1 = (v) => Math.round(v * 10) / 10;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// distance along a ray until a map wall (the core doesn't block shots)
function rayWall(x, y, dx, dy, max) {
  for (let d = 0; d < max; d += 8) {
    const tx = Math.floor((x + dx * d) / T), ty = Math.floor((y + dy * d) / T);
    if (S.mapSolid(tx, ty) && S.map[ty * W + tx] !== 4) return d;
  }
  return max;
}
const canSee = (a, b) => { const d = dist(a, b) || 1; return rayWall(a.x, a.y, (b.x - a.x) / d, (b.y - a.y) / d, d) >= d; };

class Room {
  constructor(name) { this.name = name; this.players = new Map(); this.nextId = 1; this.tick = 0; this.time = 0; this.reset(); }

  reset() {
    this.phase = 'prep'; this.wave = 1; this.timer = PREP; this.core = CORE.hp;
    this.zombies = []; this.queue = []; this.spawnCd = 0;
    this.builds = new Map(); this.buildsDirty = true; this.events = [];
    this.flow = new Int32Array(W * H); this.reflow();
    for (const p of this.players.values()) this.freshPlayer(p);
  }
  freshPlayer(p) {
    p.cash = PLAYER.cash + (this.wave - 1) * 100; p.kills = 0; p.ready = false;
    p.guns = GUNS.map((g, i) => i === 0); p.ammo = GUNS.map((g) => g.mag); p.gun = 0; p.reload = 0; p.cd = 0;
    this.spawnPlayer(p);
  }
  spawnPlayer(p) { const a = Math.random() * 6.28; p.x = CORE.x + Math.cos(a) * 85; p.y = CORE.y + Math.sin(a) * 85; p.hp = PLAYER.hp; p.dead = 0; p.hurt = 0; S.collide(p, PLAYER.r, this.solidP); }
  solidP = (tx, ty) => { if (S.mapSolid(tx, ty)) return true; const b = this.builds.get(ty * W + tx); return !!b && BUILDS[b.k].solid; };

  join(name, send) {
    const p = { id: this.nextId++, name, send, a: 0, fire: false, inputs: [], budget: 5, seq: 0 };
    this.freshPlayer(p); this.players.set(p.id, p); this.buildsDirty = true;
    this.say(`${name} joined`); return p;
  }
  leave(p) { this.players.delete(p.id); this.say(`${p.name} left`); }
  say(m) { this.events.push(['msg', m]); }

  // ---- messages from a client (already parsed, NOT trusted) ----
  message(p, m) {
    if (m.t === 'i') { // movement/aim input, one per client step
      if (!Number.isInteger(m.s) || !Number.isInteger(m.k) || !Number.isFinite(m.a)) return;
      p.inputs.push(m); if (p.inputs.length > 20) p.inputs.shift();
    } else if (m.t === 'gun') { // switch, or buy if not owned
      const g = GUNS[m.i]; if (!g || p.dead) return;
      if (!p.guns[m.i]) { if (p.cash < g.cost) return; p.cash -= g.cost; p.guns[m.i] = true; }
      if (p.gun !== m.i) { p.gun = m.i; p.reload = 0; p.cd = 0.2; }
    } else if (m.t === 'reload') { if (!p.dead && !p.reload && p.ammo[p.gun] < GUNS[p.gun].mag) p.reload = GUNS[p.gun].reload; }
    else if (m.t === 'ready') { if (this.phase === 'prep') p.ready = !p.ready; }
    else if (m.t === 'build') this.build(p, m.k, m.x, m.y);
    else if (m.t === 'sell') this.sell(p, m.x, m.y);
  }
  build(p, k, tx, ty) {
    if (p.dead || this.phase === 'over' || !Object.hasOwn(BUILDS, k) || !Number.isInteger(tx) || !Number.isInteger(ty) || !S.canBuild(tx, ty)) return;
    const d = BUILDS[k], i = ty * W + tx, c = { x: (tx + 0.5) * T, y: (ty + 0.5) * T };
    if (this.builds.has(i) || p.cash < d.cost || dist(p, c) > PLAYER.buildRange) return;
    const on = (o, r) => Math.abs(o.x - c.x) < T / 2 + r && Math.abs(o.y - c.y) < T / 2 + r;
    if (this.zombies.some((z) => on(z, z.r - 2))) return;
    if (d.solid) for (const q of this.players.values()) if (!q.dead && on(q, PLAYER.r - 2)) return;
    p.cash -= d.cost;
    this.builds.set(i, { i, k, x: c.x, y: c.y, hp: d.hp, owner: p.id, cd: 0 });
    this.reflow();
  }
  sell(p, tx, ty) {
    if (p.dead || !Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || tx >= W) return;
    const b = this.builds.get(ty * W + tx); if (!b || dist(p, b) > PLAYER.buildRange) return;
    if (b.owner !== p.id && this.players.has(b.owner)) return; // someone else's
    p.cash += Math.round(BUILDS[b.k].cost * 0.7 * (b.hp / BUILDS[b.k].hp));
    this.builds.delete(b.i); this.reflow();
  }

  // Cost-to-core for every tile. Buildings are passable at a high cost: zombies take a reasonable detour,
  // but if you wall everything off they go straight for the barricade and chew through.
  reflow() {
    this.buildsDirty = true;
    const f = this.flow.fill(1e9), buckets = [];
    const put = (i, c) => { if (c < f[i]) { f[i] = c; (buckets[c] = buckets[c] || []).push(i); } };
    for (const [x, y] of CORE.tiles) put(y * W + x, 0);
    for (let c = 0; c < buckets.length; c++) for (const i of buckets[c] || []) {
      if (f[i] !== c) continue;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const j = (y + dy) * W + x + dx;
        if ((!dx && !dy) || !this.stepOk(x, y, dx, dy)) continue;
        put(j, c + (dx && dy ? 14 : 10) + (this.builds.has(j) ? 120 : 0));
      }
    }
  }
  stepOk(x, y, dx, dy) {
    if (S.mapSolid(x + dx, y + dy)) return false;
    if (!dx || !dy) return true;
    const blocked = (a, b) => S.mapSolid(a, b) || this.builds.has(b * W + a); // no squeezing past corners
    return !blocked(x + dx, y) && !blocked(x, y + dy) && !this.builds.has((y + dy) * W + x + dx) && !this.builds.has(y * W + x);
  }

  // ---- waves ----
  openGates() { const w = this.wave; return w < 3 ? [(w - 1) % 4] : w < 6 ? [w % 4, (w + 1) % 4] : w < 10 ? [0, 1, 2, 3].filter((g) => g !== w % 4) : [0, 1, 2, 3]; }
  startWave() {
    const w = this.wave, n = Math.round(DIFFICULTY * (6 + 4 * w) * (1 + 0.6 * (this.players.size - 1)));
    this.phase = 'wave'; this.spawnCd = 0; this.queue = [];
    for (let i = 0; i < n; i++) { const r = Math.random(); this.queue.push(w >= 5 && r < 0.05 + w * 0.006 ? 2 : w >= 3 && r < 0.35 ? 1 : 0); }
    if (w % 5 === 0) for (let i = 0; i < (DIFFICULTY * w) / 5; i++) this.queue.push(2);
    this.say(`Wave ${w}`);
  }
  spawnZombie(type) {
    const d = ZOMBIES[type], open = this.openGates(), g = GATES[open[(Math.random() * open.length) | 0]];
    const z = { id: this.nextId++, type, r: d.r, x: (g.x + 0.5 + Math.random() * (g.w - 1)) * T, y: (g.y + 0.5 + Math.random() * (g.h - 1)) * T, cd: 0.5, speed: d.speed * (0.85 + Math.random() * 0.3) };
    z.hp = z.max = d.hp * 1.12 ** (this.wave - 1); this.zombies.push(z);
  }

  step() {
    this.tick++; this.time += DT * 1000;
    for (const p of this.players.values()) this.stepPlayer(p);
    if (this.phase === 'prep') {
      this.timer -= DT;
      const all = [...this.players.values()];
      if (this.timer <= 0 || (all.length && all.every((p) => p.ready))) this.startWave();
    } else if (this.phase === 'wave') {
      this.spawnCd = Math.max(this.spawnCd, -DT) - DT;
      while (this.queue.length && this.spawnCd <= 0 && this.zombies.length < MAX_ALIVE) {
        this.spawnZombie(this.queue.shift());
        this.spawnCd += Math.max(0.15, 1 - this.wave * 0.05) / (1 + 0.4 * (this.players.size - 1)) / DIFFICULTY;
      }
      this.stepZombies(); this.stepTurrets();
      this.zombies = this.zombies.filter((z) => z.hp > 0);
      if (this.core <= 0) { this.core = 0; this.phase = 'over'; this.timer = OVER; }
      else if (!this.queue.length && !this.zombies.length) this.endWave();
    } else { this.timer -= DT; if (this.timer <= 0) this.reset(); }
    if (this.tick % 2 === 0) this.snapshot();
  }
  endWave() {
    const bonus = 75 + 25 * this.wave;
    this.say(`Wave ${this.wave} cleared: +$${bonus}, buildings repaired`);
    for (const p of this.players.values()) { p.cash += bonus; p.ready = false; if (p.dead) this.spawnPlayer(p); p.hp = PLAYER.hp; }
    for (const b of this.builds.values()) b.hp = BUILDS[b.k].hp;
    this.core = Math.min(CORE.hp, this.core + 100);
    this.buildsDirty = true; this.wave++; this.phase = 'prep'; this.timer = PREP;
  }

  stepPlayer(p) {
    // inputs are replayed one by one; the budget stops speed hacks but absorbs network bursts
    p.budget = Math.min(12, p.budget + 1);
    let fire = p.fire;
    while (p.inputs.length && p.budget >= 1) {
      const m = p.inputs.shift(); p.budget--; p.seq = m.s; p.a = m.a; p.fire = !!m.f; fire = fire || p.fire; p.seen = this.time;
      if (!p.dead) S.movePlayer(p, m.k, this.solidP);
    }
    if (this.time - (p.seen || 0) > 500) p.fire = fire = false; // tab hidden / lagging out: stop shooting
    if (p.dead) { p.dead -= DT; if (p.dead <= 0) this.spawnPlayer(p); return; }
    p.hurt += DT; if (p.hurt > 5) p.hp = Math.min(PLAYER.hp, p.hp + 8 * DT);
    p.cd -= DT;
    const g = GUNS[p.gun];
    if (p.reload) { p.reload -= DT; if (p.reload <= 0) { p.reload = 0; p.ammo[p.gun] = g.mag; } return; }
    if (this.phase === 'over' || !fire) { p.cd = Math.max(p.cd, 0); return; }
    if (p.cd > 0) return;
    if (p.ammo[p.gun] <= 0) { p.reload = g.reload; return; }
    p.cd += 1 / g.rate; p.ammo[p.gun]--; // += keeps odd fire rates accurate on a 30 Hz tick
    for (let i = 0; i < g.pellets; i++) this.shoot(p, p.a + (Math.random() * 2 - 1) * g.spread, g, p.id, 'p' + p.id);
    if (p.ammo[p.gun] <= 0) p.reload = g.reload;
  }
  shoot(from, a, g, owner, src) {
    const dx = Math.cos(a), dy = Math.sin(a); let end = rayWall(from.x, from.y, dx, dy, g.range);
    const hits = [];
    for (const z of this.zombies) {
      if (z.hp <= 0) continue;
      const rx = z.x - from.x, ry = z.y - from.y, along = rx * dx + ry * dy;
      if (along > -z.r && along < end + z.r && Math.abs(rx * dy - ry * dx) < z.r + 4) hits.push([along, z]); // +4 = forgiving, hides lag
    }
    hits.sort((p, q) => p[0] - q[0]);
    let left = (g.pierce || 0) + 1;
    for (const [d, z] of hits) { this.hurtZombie(z, g.dmg, owner); if (--left === 0) { end = Math.max(0, d); break; } }
    this.events.push(['shot', src, Math.round(from.x + dx * 18), Math.round(from.y + dy * 18), Math.round(from.x + dx * end), Math.round(from.y + dy * end)]);
  }
  hurtZombie(z, dmg, owner) {
    if (z.hp <= 0) return;
    z.hp -= dmg; if (z.hp > 0) return;
    this.events.push(['die', Math.round(z.x), Math.round(z.y), z.type]);
    const p = this.players.get(owner); if (p) { p.cash += Math.round(ZOMBIES[z.type].cash / DIFFICULTY); p.kills++; }
  }
  hurtPlayer(p, dmg) {
    if (p.dead) return;
    p.hp -= dmg; p.hurt = 0; if (p.hp > 0) return;
    p.hp = 0; p.dead = PLAYER.respawn; p.reload = 0; this.say(`${p.name} went down`);
  }

  stepZombies() {
    const zs = this.zombies, solid = (x, y) => S.mapSolid(x, y) || this.builds.has(y * W + x);
    for (const z of zs) {
      if (z.hp <= 0) continue;
      z.cd -= DT;
      const def = ZOMBIES[z.type], bite = () => { if (z.cd > 0) return false; z.cd = 1; return true; };
      let target = null, best = 130; // players that get close pull aggro
      for (const p of this.players.values()) { const d = dist(p, z); if (!p.dead && d < best && canSee(z, p)) { best = d; target = p; } }
      if (target && best < z.r + PLAYER.r + 5) { if (bite()) this.hurtPlayer(target, def.dmg); continue; }
      const dc = dist(z, CORE);
      if (dc < CORE.r + z.r + 8) { if (bite()) { this.core -= def.dmg; this.events.push(['core']); } continue; }
      let gx = CORE.x, gy = CORE.y;
      if (target) { gx = target.x; gy = target.y; }
      else if (dc > 90) {
        const x = Math.floor(z.x / T), y = Math.floor(z.y / T); let low = 1e9;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || !this.stepOk(x, y, dx, dy)) continue;
          const c = this.flow[(y + dy) * W + x + dx] + (dx && dy ? 14 : 10); // flow already includes the cost of a building on that tile
          if (c < low) { low = c; gx = (x + dx + 0.5) * T; gy = (y + dy + 0.5) * T; }
        }
      }
      const d = Math.hypot(gx - z.x, gy - z.y) || 1, ux = (gx - z.x) / d, uy = (gy - z.y) / d;
      const b = this.builds.get(Math.floor((z.y + uy * (z.r + 5)) / T) * W + Math.floor((z.x + ux * (z.r + 5)) / T));
      if (b) {
        if (bite()) { b.hp -= def.dmg; this.buildsDirty = true; if (b.hp <= 0) { this.builds.delete(b.i); this.reflow(); this.events.push(['boom', b.x, b.y, 24]); } }
        continue;
      }
      z.x += ux * z.speed * DT; z.y += uy * z.speed * DT;
    }
    for (let i = 0; i < zs.length; i++) for (let j = i + 1; j < zs.length; j++) { // keep them from stacking
      const a = zs[i], b = zs[j], dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.9;
      if (Math.abs(dx) > m || Math.abs(dy) > m) continue;
      const d = Math.hypot(dx, dy) || 0.01; if (d >= m) continue;
      const k = ((m - d) / d) * 0.25; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k;
    }
    for (const z of zs) S.collide(z, z.r, solid);
  }
  stepTurrets() {
    for (const b of this.builds.values()) {
      const d = BUILDS[b.k]; if (!d.range) continue;
      b.cd -= DT; if (b.cd > 0) continue;
      let t = null, best = d.range;
      for (const z of this.zombies) { if (z.hp <= 0) continue; const q = dist(b, z); if (q < best && canSee(b, z)) { best = q; t = z; } }
      if (!t) { b.cd = 0.1; continue; }
      b.cd += 1 / d.rate;
      if (!d.splash) { this.shoot(b, Math.atan2(t.y - b.y, t.x - b.x), d, b.owner, 'b' + b.i); continue; }
      const x = t.x, y = t.y;
      for (const z of this.zombies) { const q = Math.hypot(z.x - x, z.y - y); if (q < d.splash) this.hurtZombie(z, d.dmg * (1 - (0.5 * q) / d.splash), b.owner); }
      this.events.push(['shot', 'b' + b.i, b.x, b.y, Math.round(x), Math.round(y)], ['boom', Math.round(x), Math.round(y), d.splash]);
    }
  }

  // Shared part is stringified once; each player gets a small private part on top.
  snapshot() {
    const s = {
      t: 's', time: Math.round(this.time), ph: this.phase, w: this.wave, tm: Math.ceil(this.timer), core: Math.ceil(this.core), left: this.queue.length + this.zombies.length, g: this.openGates(),
      z: this.zombies.map((z) => [z.id, z.type, Math.round(z.x), Math.round(z.y), Math.round((z.hp / z.max) * 100)]),
      p: [...this.players.values()].map((p) => [p.id, p.name, r1(p.x), r1(p.y), Math.round(p.a * 100) / 100, Math.ceil(p.hp), p.gun, Math.ceil(p.dead), p.cash, p.kills, p.ready ? 1 : 0]),
      e: this.events,
    };
    if (this.buildsDirty) s.b = [...this.builds.values()].map((b) => [b.i, b.k, Math.ceil(b.hp), b.owner]);
    this.buildsDirty = false; this.events = [];
    const head = JSON.stringify(s).slice(0, -1);
    for (const p of this.players.values()) p.send(`${head},"me":${JSON.stringify({ s: p.seq, x: p.x, y: p.y, ammo: p.ammo[p.gun], rl: r1(p.reload), guns: p.guns })}}`);
  }
}
module.exports = { Room };
