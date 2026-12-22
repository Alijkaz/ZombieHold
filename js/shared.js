// Balance numbers, map and movement. Loaded by BOTH the server (require) and the browser (window.S),
// so client-side prediction always matches what the server does.
(function (root, make) { if (typeof module === 'object') module.exports = make(); else root.S = make(); })(this, function () {
  'use strict';
  const T = 40, W = 60, H = 40;            // tile size (px), map size (tiles)
  const VOICE = 750;                       // how far voice chat carries (map px)
  const DT = 1 / 30;                       // one simulation / input step
  const PLAYER = { r: 14, speed: 190, hp: 100, respawn: 6, cash: 200, buildRange: 260, eye: 42, step: 18, run: 1.5, crouch: 0.5, crouchEye: 26 }; // run/crouch = speed multipliers, eye = camera height, step = how much higher you stand on a barricade
  // up = take-off speed, air = how hard you can steer in the air, max = bunny hop speed limit, grip = how fast the ground takes hold
  const JUMP = { up: 215, gravity: 620, air: 40, max: 460, grip: 0.45 };
  const CORE = { x: 30 * T, y: 20 * T, r: 42, hp: 1000, tiles: [[29, 19], [30, 19], [29, 20], [30, 20]] };

  // The shopkeeper is only there between waves. tiles = the stall, solid while it stands and never built on; range = how close you must be to buy.
  // refund = share of the price you get back, stack = most you can carry of one building, nades = same for one throwable
  const SHOP = { x: 32 * T, y: 16.5 * T, range: 120, refund: 0.7, stack: 99, nades: 10, tiles: [[31, 16], [32, 16]] };
  const shopTile = (tx, ty) => SHOP.tiles.some(([x, y]) => x === tx && y === ty);

  // key = number key. rate = shots/s, spread = radians (0 = goes exactly where you aim), pierce = extra zombies a bullet goes through
  const GUNS = [
    { name: 'Pistol', info: 'Always with you', cost: 0, dmg: 22, rate: 4, mag: 12, reload: 1.0, range: 1000, spread: 0, pellets: 1, pierce: 0 },
    { name: 'SMG', info: 'Fast and cheap', cost: 450, dmg: 15, rate: 11, mag: 35, reload: 1.4, range: 850, spread: 0, pellets: 1, pierce: 0 },
    { name: 'Shotgun', info: '8 pellets, deadly up close', cost: 700, dmg: 17, rate: 1.4, mag: 6, reload: 1.8, range: 480, spread: 0.085, pellets: 8, pierce: 1 },
    { name: 'Rifle', info: 'Long range, goes through 2 zombies', cost: 1400, dmg: 36, rate: 8, mag: 30, reload: 1.6, range: 1400, spread: 0, pellets: 1, pierce: 2 },
    { name: 'Minigun', info: '150 rounds, 20 shots a second', cost: 3500, dmg: 28, rate: 20, mag: 150, reload: 3.2, range: 1000, spread: 0, pellets: 1, pierce: 1 },
  ];
  // Things you throw. start = how many you begin with, gain = extra per cleared wave (up to max); the rest you buy.
  // fuse in s (hit = breaks on impact instead), dmg at the centre (edge = 35%), time = how long the effect lasts in s
  const NADES = [
    { name: 'Grenade', info: 'Bounces, then explodes', cost: 75, start: 2, gain: 1, max: 4, fuse: 1.9, dmg: 200, radius: 140 },
    { name: 'Molotov', info: 'Sets the ground on fire for 7 s', cost: 100, start: 1, gain: 0, max: 4, fuse: 6, hit: true, radius: 85, time: 7, burn: 30, after: 2.5 }, // burn = damage/s, after = keeps burning this long outside the fire
    { name: 'Freeze', info: 'Stops zombies for 4.5 s, brutes 2 s', cost: 125, start: 0, gain: 0, max: 4, fuse: 1.4, dmg: 15, radius: 150, time: 4.5, brute: 2 }, // brute = seconds for brutes
    { name: 'Decoy', info: 'Lures zombies, then explodes', cost: 125, start: 0, gain: 0, max: 4, fuse: 8, dmg: 120, radius: 110, lure: 420 }, // lure = how far zombies hear it
  ];
  const THROW = { speed: 520, wait: 0.7, wall: 95 }; // wall = height of the walls, higher throws clear them
  // How hard the waves are: 2 = twice as many zombies, arriving twice as fast. Each kill pays 1/DIFFICULTY of its
  // cash below, so a wave is worth the same money however hard it is.
  const DIFFICULTY = 2;
  // solid = blocks players (zombies are always blocked, and chew through)
  const BUILDS = {
    wall: { name: 'Barricade', info: 'Holds zombies up, you can walk over it', bulk: 5, key: 'Q', cost: 25, hp: 250, solid: false },
    gun: { name: 'Turret', info: 'Shoots the nearest zombie', key: 'E', cost: 200, hp: 200, solid: true, range: 230, dmg: 11, rate: 4 },
    cannon: { name: 'Cannon', info: 'Slow, hits whole groups', key: 'F', cost: 550, hp: 250, solid: true, range: 300, dmg: 70, rate: 0.6, splash: 75 },
  };
  // Damage stays until someone repairs it by hand, for free. rate = hp/s during a wave, calm = times faster between waves
  const FIX = { range: 130, rate: 30, calm: 4 };
  // h = height. Hits above HEAD * h are headshots
  const HEAD = 0.74, HEADSHOT = 2;
  // dmg = per hit on the generator and buildings, bite = per hit on a player (one hit a second each): alone they hurt, a horde kills you in a second
  // hunt = chance that one goes for the nearest turret or cannon instead of the generator
  const ZOMBIES = [
    { name: 'walker', r: 14, h: 46, hp: 60, speed: 55, dmg: 10, bite: 30, cash: 10, hunt: 0.25 },
    { name: 'runner', r: 12, h: 40, hp: 40, speed: 115, dmg: 8, bite: 25, cash: 12, hunt: 0.25 },
    { name: 'brute', r: 18, h: 71, hp: 350, speed: 38, dmg: 35, bite: 80, cash: 50, hunt: 0.5 },
  ];

  // ---- map: [x, y, w, h] in tiles ----
  const HOUSES = [[12, 8, 8, 5], [40, 8, 8, 5], [12, 27, 8, 5], [40, 27, 8, 5]];
  const WALLS = [
    [22, 15, 3, 1], [22, 16, 1, 2], [35, 15, 3, 1], [37, 16, 1, 2], [22, 24, 3, 1], [22, 22, 1, 2], [35, 24, 3, 1], [37, 22, 1, 2],
    [27, 7, 6, 1], [27, 32, 6, 1], [9, 18, 1, 4], [50, 18, 1, 4],
  ];
  const TREES = [[5, 5], [7, 12], [24, 4], [36, 5], [53, 6], [55, 13], [4, 30], [8, 35], [23, 36], [37, 35], [52, 34], [55, 27], [16, 16], [43, 16], [16, 23], [44, 23], [25, 11], [34, 11], [25, 28], [34, 29]];
  const GATES = [ // zombies come from all of these, every wave
    { name: 'NORTH', x: 28, y: 0, w: 4, h: 1 }, { name: 'SOUTH', x: 28, y: H - 1, w: 4, h: 1 },
    { name: 'WEST', x: 0, y: 18, w: 1, h: 4 }, { name: 'EAST', x: W - 1, y: 18, w: 1, h: 4 },
  ];
  const map = new Uint8Array(W * H); // 0 ground, 1 wall, 2 house, 3 tree, 4 core
  const fill = (x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) map[j * W + i] = v; };
  fill(0, 0, W, 1, 1); fill(0, H - 1, W, 1, 1); fill(0, 0, 1, H, 1); fill(W - 1, 0, 1, H, 1);
  for (const g of GATES) fill(g.x, g.y, g.w, g.h, 0);
  for (const r of HOUSES) fill(...r, 2);
  for (const r of WALLS) fill(...r, 1);
  for (const [x, y] of TREES) map[y * W + x] = 3;
  for (const [x, y] of CORE.tiles) map[y * W + x] = 4;

  const mapSolid = (tx, ty) => tx < 0 || ty < 0 || tx >= W || ty >= H || map[ty * W + tx] !== 0;
  const nearGate = (tx, ty) => GATES.some((g) => tx > g.x - 5 && tx < g.x + g.w + 4 && ty > g.y - 5 && ty < g.y + g.h + 4);
  const canBuild = (tx, ty) => !mapSolid(tx, ty) && !nearGate(tx, ty) && !shopTile(tx, ty);

  // push a circle out of every solid tile it overlaps
  function collide(o, r, solid) {
    for (let pass = 0; pass < 2; pass++) {
      const x0 = Math.floor((o.x - r) / T), x1 = Math.floor((o.x + r) / T), y0 = Math.floor((o.y - r) / T), y1 = Math.floor((o.y + r) / T);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (!solid(tx, ty)) continue;
        const L = tx * T, U = ty * T, cx = Math.max(L, Math.min(o.x, L + T)), cy = Math.max(U, Math.min(o.y, U + T));
        const dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy);
        if (d >= r) continue;
        if (d > 0) { o.x = cx + (dx / d) * r; o.y = cy + (dy / d) * r; continue; }
        const l = o.x - L, ri = L + T - o.x, u = o.y - U, dn = U + T - o.y, m = Math.min(l, ri, u, dn); // centre inside the tile
        if (m === l) o.x = L - r; else if (m === ri) o.x = L + T + r; else if (m === u) o.y = U - r; else o.y = U + T + r;
      }
    }
    o.x = Math.max(r, Math.min(W * T - r, o.x)); o.y = Math.max(r, Math.min(H * T - r, o.y));
  }
  // One movement step. p = { x, y, z, vx, vy, vz }, z = feet height.
  // keys bitmask: 1 forward, 2 back, 4 left, 8 right, 16 run (forward only), 32 crouch, 64 jump; relative to the look
  // direction `a`. On the ground you reach walking speed almost at once. In the air you keep your momentum, and steering
  // sideways while turning the same way adds a little speed (Quake-style air strafing). Jumping again on landing skips
  // the ground friction, so chained hops keep that speed: bunny hopping. Holding jump hops automatically.
  // world = { solid(tx, ty), floor(tx, ty) } where floor is the standing height of a tile
  function movePlayer(p, keys, a, world) {
    const floor = () => world.floor(Math.floor(p.x / T), Math.floor(p.y / T));
    let f = (keys & 1 ? 1 : 0) - (keys & 2 ? 1 : 0), r = (keys & 8 ? 1 : 0) - (keys & 4 ? 1 : 0);
    if (f && r) { f *= Math.SQRT1_2; r *= Math.SQRT1_2; }
    const c = Math.cos(a), s = Math.sin(a), wx = f * c - r * s, wy = f * s + r * c;
    let ground = p.vz <= 0 && p.z <= floor() + 0.01;
    if (ground && keys & 64) { p.vz = JUMP.up; ground = false; }
    if (ground) {
      const v = PLAYER.speed * (keys & 32 ? PLAYER.crouch : keys & 16 && f > 0 ? PLAYER.run : 1);
      p.vx += (wx * v - p.vx) * JUMP.grip; p.vy += (wy * v - p.vy) * JUMP.grip;
    } else if (f || r) {
      const add = JUMP.air - (p.vx * wx + p.vy * wy); // only up to a small speed in the wanted direction
      if (add > 0) { p.vx += wx * add; p.vy += wy * add; }
      const v = Math.hypot(p.vx, p.vy); if (v > JUMP.max) { p.vx *= JUMP.max / v; p.vy *= JUMP.max / v; }
    }
    const x = p.x, y = p.y, dx = p.vx * DT, dy = p.vy * DT;
    p.x += dx; p.y += dy; collide(p, PLAYER.r, world.solid);
    if (Math.abs(p.x - x - dx) + Math.abs(p.y - y - dy) > 1e-6) { // slid along something: lose the speed that went into it
      p.vx = (p.x - x) / DT; p.vy = (p.y - y) / DT; const v = Math.hypot(p.vx, p.vy); if (v > JUMP.max) { p.vx *= JUMP.max / v; p.vy *= JUMP.max / v; }
    }
    if (!ground) { p.vz -= JUMP.gravity * DT; p.z += p.vz * DT; }
    if (ground || p.z <= floor()) { p.z = floor(); p.vz = 0; }
  }
  return { T, W, H, DT, VOICE, PLAYER, JUMP, CORE, SHOP, shopTile, DIFFICULTY, NADES, THROW, HEAD, HEADSHOT, FIX, GUNS, BUILDS, ZOMBIES, HOUSES, WALLS, TREES, GATES, map, mapSolid, canBuild, collide, movePlayer };
});
