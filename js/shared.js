// Balance numbers, map and movement. Loaded by BOTH the server (require) and the browser (window.S),
// so client-side prediction always matches what the server does.
(function (root, make) { if (typeof module === 'object') module.exports = make(); else root.S = make(); })(this, function () {
  'use strict';
  const T = 40, W = 60, H = 40;            // tile size (px), map size (tiles)
  const VOICE = 750;                       // how far voice chat carries (map px)
  const DT = 1 / 30;                       // one simulation / input step
  const PLAYER = { r: 14, speed: 190, hp: 100, respawn: 6, safe: 3, cash: 200, buildRange: 260, eye: 42, step: 18, wade: -9, run: 1.5, crouch: 0.5, crouchEye: 26 }; // run/crouch = speed multipliers, safe = seconds nothing can hurt you after coming back, eye = camera height, step = how much higher you stand on a barricade, wade = how deep you sink into water
  // up = take-off speed, air = how hard you can steer in the air, max = bunny hop speed limit, grip = how fast the ground takes hold
  const JUMP = { up: 215, gravity: 620, air: 40, max: 460, grip: 0.45 };
  // The car everyone protects: three tiles long, nose to the east, at the same spot on every map. w, h = its size on the map
  const CORE = { x: 30.5 * T, y: 20.5 * T, w: 3 * T, h: T, hp: 1000, reach: 110, tiles: [[29, 20], [30, 20], [31, 20]] }; // reach = how close you must be to get in
  const nearCar = (x, y) => ({ x: Math.max(CORE.x - CORE.w / 2, Math.min(CORE.x + CORE.w / 2, x)), y: Math.max(CORE.y - CORE.h / 2, Math.min(CORE.y + CORE.h / 2, y)) }); // the closest point of the car
  const atTrunk = (o) => { const back = CORE.x - CORE.w / 2 - o.x; return back > 0 && back < 100 && Math.abs(o.y - CORE.y) < 45; };
  const carTop = (tx) => (tx * T > CORE.x ? 29 : 52); // you can stand on the bonnet and on the roof
  const carDist = (o) => { const p = nearCar(o.x, o.y); return Math.hypot(p.x - o.x, p.y - o.y); };

  // The shop: open between waves, closed during one, and at another gate after each wave. The ground around the gates can't be built on, so the stall
  // never takes a building spot. In the levels below: x, y = middle of the stall (two tiles wide, solid), face = map angle its front looks to.
  // range = how close you must be to buy, refund = share of the price you get back, stack = most you can carry of one building
  const SHOP = { range: 120, refund: 0.7, stack: 99 };
  // key = number key. rate = shots/s, spread = radians (0 = goes exactly where you aim), pierce = extra zombies a bullet goes through, push = how hard one bullet knocks a body about (looks only)
  // keeps = empty cases stay in until you reload, hand = held in one hand, pump / bolt = worked by hand after each shot, zoom = how much further aiming zooms in
  // spare = bullets you can carry besides the ones in the gun (0 = never runs out), refill = price of filling that up again, at the wall the gun hangs on
  const GUNS = [
    { name: 'Pistol', cost: 0, spare: 0, refill: 0, dmg: 22, rate: 4, mag: 12, reload: 1.0, range: 1000, spread: 0, pellets: 1, pierce: 0, push: 1, hand: true },
    { name: 'SMG', cost: 450, spare: 210, refill: 90, dmg: 15, rate: 11, mag: 35, reload: 1.4, range: 850, spread: 0, pellets: 1, pierce: 0, push: 0.6 },
    { name: 'Shotgun', cost: 700, spare: 36, refill: 110, dmg: 17, rate: 1.4, mag: 6, reload: 1.8, range: 480, spread: 0.085, pellets: 8, pierce: 1, push: 0.6, pump: true },
    { name: 'Rifle', cost: 1400, spare: 180, refill: 200, dmg: 36, rate: 8, mag: 30, reload: 1.6, range: 1400, spread: 0, pellets: 1, pierce: 2, push: 1.3 },
    { name: 'Minigun', cost: 3500, spare: 450, refill: 350, dmg: 28, rate: 20, mag: 150, reload: 3.2, range: 1000, spread: 0, pellets: 1, pierce: 1, push: 0.7 },
    // these only come out of a mystery box. box = how often, compared to the others
    { name: 'Magnum', box: 10, cost: 0, spare: 60, refill: 150, dmg: 115, rate: 2.2, mag: 6, reload: 2.0, range: 1200, spread: 0, pellets: 1, pierce: 2, push: 2, hand: true, keeps: true },
    { name: 'Desert Eagle', box: 10, cost: 0, spare: 70, refill: 150, dmg: 78, rate: 3.6, mag: 7, reload: 1.3, range: 1100, spread: 0, pellets: 1, pierce: 1, push: 1.6, hand: true },
    { name: 'MP5', box: 12, cost: 0, spare: 240, refill: 150, dmg: 21, rate: 13, mag: 30, reload: 1.4, range: 900, spread: 0, pellets: 1, pierce: 0, push: 0.6 },
    { name: 'P90', box: 10, cost: 0, spare: 300, refill: 180, dmg: 18, rate: 16, mag: 50, reload: 1.9, range: 900, spread: 0, pellets: 1, pierce: 0, push: 0.5 },
    { name: 'AK-47', box: 10, cost: 0, spare: 210, refill: 250, dmg: 45, rate: 9, mag: 30, reload: 1.8, range: 1400, spread: 0, pellets: 1, pierce: 2, push: 1.4 },
    { name: 'M4A1', box: 10, cost: 0, spare: 240, refill: 250, dmg: 34, rate: 12, mag: 30, reload: 1.5, range: 1400, spread: 0, pellets: 1, pierce: 1, push: 1.1 },
    { name: 'SCAR-H', box: 8, cost: 0, spare: 160, refill: 280, dmg: 64, rate: 7, mag: 20, reload: 1.7, range: 1500, spread: 0, pellets: 1, pierce: 3, push: 1.6 },
    { name: 'AWP', box: 8, cost: 0, spare: 40, refill: 250, dmg: 420, rate: 0.9, mag: 5, reload: 2.6, range: 2000, spread: 0, pellets: 1, pierce: 7, push: 3, zoom: 2.4, bolt: true },
    { name: 'AA-12', box: 6, cost: 0, spare: 120, refill: 300, dmg: 15, rate: 4.5, mag: 20, reload: 2.4, range: 460, spread: 0.095, pellets: 8, pierce: 1, push: 0.6 },
    { name: 'M249', box: 5, cost: 0, spare: 400, refill: 350, dmg: 36, rate: 13, mag: 100, reload: 4.0, range: 1200, spread: 0, pellets: 1, pierce: 2, push: 0.9 },
  ];
  // Upgrades for guns you own, sold at the shop: the price of each step. Every step adds these shares of the gun's own numbers (reload: takes off)
  const TUNE = { cost: [[150, 300, 550], [250, 500, 900], [350, 650, 1150], [600, 1100, 1800], [1200, 2200, 3400], [350, 650, 1150], [350, 650, 1150], [400, 750, 1300], [400, 750, 1300], [650, 1200, 2000], [650, 1200, 2000], [700, 1300, 2100], [700, 1300, 2100], [800, 1500, 2400], [1000, 1900, 3000]], dmg: 0.25, mag: 0.2, spare: 0.2, reload: 0.1 };
  // Pack a Punch, in the trunk of the car, also during waves: a new name, colour and bigger numbers on top of the upgrades. time = seconds your gun is in there
  const PUNCH = { cost: 2500, time: 3.5, dmg: 2, mag: 1.5, spare: 1.5, names: ['Last Word', 'Buzzkill', 'Dirt Nap', 'Long Goodbye', 'Rainmaker', 'Judge & Jury', 'Sandstorm', 'Night Shift', 'Hornet Nest', 'Red Dawn', 'Freedom', 'Heartbreaker', 'Moonshot', 'Mincer', 'Thunderstruck'] };
  const TUNED = GUNS.map((g, i) => [0, ...TUNE.cost[i]].map((_, n) => ({ ...g, dmg: g.dmg * (1 + TUNE.dmg * n), mag: Math.round(g.mag * (1 + TUNE.mag * n)), spare: Math.round(g.spare * (1 + TUNE.spare * n)), reload: g.reload * (1 - TUNE.reload * n) })));
  const PUNCHED = TUNED.map((all, i) => all.map((g) => ({ ...g, name: PUNCH.names[i], dmg: g.dmg * PUNCH.dmg, mag: Math.round(g.mag * PUNCH.mag), spare: Math.round(g.spare * PUNCH.spare) })));
  const gunOf = (i, n, punched) => (punched ? PUNCHED : TUNED)[i][n || 0]; // gun i after n upgrades
  // Mystery boxes: pay, watch the guns go by for `spin` seconds, then take the one it stops at within `hold` seconds. Only a gun you don't have. wall = how often a gun that also hangs on a wall comes out. top = how high you stand on it
  const BOX = { cost: 950, spin: 4, hold: 12, range: 90, top: 24, wall: 6, stay: 3, move: 0.3, away: 3.5 }; // only one box works at a time: after `stay` spins each one has a `move` chance to send it elsewhere, which takes `away` seconds
  const RACK = 85; // how close you must be to a gun on a wall to buy it. Works during waves too
  // start = how many you begin with, gain = extra per cleared wave (up to max), carry = most you can hold; the rest you buy.
  // fuse in s, dmg at the centre (edge = 35%)
  const NADE = { name: 'Grenade', info: 'Bounces, then blows up a whole group', cost: 75, start: 2, gain: 1, max: 4, carry: 10, fuse: 1.9, dmg: 200, radius: 140 };
  const THROW = { speed: 520, wait: 0.7, wall: 95 }; // wall = height of the walls, higher throws clear them
  // Difficulty, chosen when a server is created. horde: 2 = twice as many zombies, arriving twice as fast. Each kill pays 1/horde of
  // its cash below, so a wave is worth about the same money however hard it is. hp = how much a zombie takes, hit = how hard it hits
  const MODES = {
    easy: { name: 'Easy', info: 'Smaller hordes that hit softly', horde: 1.2, hp: 0.85, hit: 0.65 },
    normal: { name: 'Normal', info: 'The game as it is meant to be', horde: 2, hp: 0.95, hit: 0.95 },
    hard: { name: 'Hard', info: 'Bigger hordes, tougher zombies', horde: 2.7, hp: 1.15, hit: 1.3 },
    impossible: { name: 'Impossible', info: 'Nearly twice the zombies. Good luck', horde: 3.8, hp: 1.35, hit: 1.8 },
  };
  // ups = upgrades for one that stands on the map: the price of each step and the numbers it then has
  // top = how high you stand on it
  // solid = blocks players (zombies are always blocked, and chew through)
  const BUILDS = {
    wall: { name: 'Barricade', info: 'Holds zombies up, you can walk over it', bulk: 5, key: 'Q', cost: 15, hp: 250, solid: false, ups: [{ cost: 20, hp: 425 }, { cost: 25, hp: 650 }, { cost: 30, hp: 950 }] },
    gun: { name: 'Turret', info: 'Shoots the nearest zombie', key: 'E', cost: 200, hp: 200, solid: true, top: 38, range: 230, dmg: 11, rate: 4, push: 0.6,
      ups: [{ cost: 150, hp: 300, range: 255, dmg: 15, rate: 5 }, { cost: 250, hp: 420, range: 280, dmg: 20, rate: 6 }, { cost: 400, hp: 600, range: 310, dmg: 27, rate: 7.5 }] },
    cannon: { name: 'Cannon', info: 'Slow, hits whole groups', key: 'F', cost: 550, hp: 250, solid: true, top: 40, range: 300, dmg: 70, rate: 0.6, splash: 75,
      ups: [{ cost: 350, hp: 375, range: 325, dmg: 105, rate: 0.7, splash: 84 }, { cost: 500, hp: 525, range: 350, dmg: 150, rate: 0.8, splash: 93 }, { cost: 750, hp: 750, range: 380, dmg: 215, rate: 0.95, splash: 104 }] },
  };
  const BUILT = Object.fromEntries(Object.entries(BUILDS).map(([k, d]) => [k, [d, ...d.ups.map((u) => ({ ...d, ...u }))]])), buildOf = (k, n) => BUILT[k][n || 0]; // building k after n upgrades
  const buildHp = (k, n) => buildOf(k, n).hp; // full health of a building after n upgrades
  const upCost = (k, n) => BUILDS[k].ups?.[n || 0]?.cost; // price of its next upgrade, undefined = there is none
  // Damage stays until someone repairs it by hand, for free. rate = hp/s during a wave, calm = times faster between waves
  const FIX = { range: 130, rate: 30, calm: 4 };
  // h = height. Hits above HEAD * h are headshots
  const HEAD = 0.74, HEADSHOT = 2;
  // dmg = per hit on the car and buildings, bite = per hit on a player (one hit a second each): alone they hurt, a horde kills you in a second
  // fall = chance to lose its legs and crawl on, see CRAWL
  // hunt = chance that one goes for the nearest turret or cannon instead of the car
  const ZOMBIES = [
    { name: 'walker', r: 14, h: 46, hp: 60, speed: 55, dmg: 10, bite: 30, cash: 10, fall: 0.05, hunt: 0.25 },
    { name: 'runner', r: 12, h: 40, hp: 40, speed: 115, dmg: 8, bite: 25, cash: 12, fall: 0.05, hunt: 0.25 },
    { name: 'brute', r: 18, h: 71, hp: 350, speed: 38, dmg: 35, bite: 80, cash: 50, fall: 0.03, hunt: 0.5 },
    { name: 'bloater', r: 17, h: 56, hp: 90, speed: 62, dmg: 12, bite: 30, cash: 14, fall: 0.04, hunt: 0.3 },
    { name: 'clown', r: 12, h: 48, hp: 34, speed: 172, dmg: 0, bite: 0, cash: 12, fall: 0, hunt: 0, sees: 520, rush: true }, // sees = from how far it comes for you, rush = blows itself up on the first thing it reaches
  ];

  // Zombies dig themselves out of the ground around the gates. RISE = how long that takes (s): they can be shot, but don't walk or bite yet
  const RISE = 1.8;
  // Drops: now and then a zombie leaves something behind. Whoever walks over it takes it, for everyone. The kinds come in shuffled order, so each one turns up.
  // chance = per kill, max = per wave, life = seconds it lies there, time = seconds a bonus lasts, nuke = money for everyone ($, times the pay of the wave), sale = price of a mystery box
  const DROP = { chance: 0.035, max: 4, life: 28, time: 30, reach: 42, nuke: 60, sale: 10 };
  const DROPS = [
    { id: 'ammo', name: 'Max Ammo', info: 'Every gun is full again' }, { id: 'nuke', name: 'Kaboom', info: 'Every zombie is dead' }, { id: 'insta', name: 'Insta-Kill', info: 'One hit kills', timed: true },
    { id: 'double', name: 'Double Money', info: 'Kills pay twice', timed: true }, { id: 'fix', name: 'Carpenter', info: 'Everything you built is repaired' }, { id: 'sale', name: 'Fire Sale', info: 'Every mystery box works, for $10', timed: true },
  ];
  // Once a zombie's health drops below `below` it may go down (its `fall` chance; `legs` when a grenade or a shot in the legs, under `knee` * h, did it) and crawl. It rolls once for each of the two.
  // h, speed = shares of its own height and speed while crawling, down = seconds it lies still first
  const CRAWL = { below: 0.6, legs: 0.25, knee: 0.36, h: 0.42, speed: 0.45, down: 0.9 };
  // A bloater bursts when it dies: damage at its centre (edge = 35%) to players, buildings, the car and other zombies
  const BURST = { 3: { radius: 95, player: 55, build: 70, core: 25, zombie: 130 }, 4: { radius: 90, player: 42, build: 60, core: 14, zombie: 45 } }; // per type
  const clowns = (wave) => wave % 4 === 0, CLOWNS = 0.5; // every fourth wave there's nothing but clowns, this many compared to a normal wave
  const WADE = 0.55; // how fast you and the zombies get through water

  // ---- levels ----
  // Everything about a place: [x, y, w, h] in tiles, points in tiles. Win one by buying all its car parts and driving off; the last one ends the game.
  // parts = what the car needs here (price for one player, see partCost), drive = length of the film that follows (s), more = extra zombies,
  // mix(wave) = chance of [runner, brute, bloater], guns = guns on walls: x, y = on the wall's surface, face = map angle the wall looks to
  // boxes = mystery boxes, like the shops: x, y = middle (two tiles wide along x), face = where the front looks to
  // map values: 0 ground, 1 wall, 2 building, 3 tree, 4 car, 5 thicket, 6 mystery box
  const S = Math.PI / 2, WEST = Math.PI, N = -Math.PI / 2;
  const LEVELS = [{
    name: 'The crossroads', theme: 'farm', way: 'gate', drive: 17, more: 1,
    mix: (w) => [w >= 3 ? 0.35 : 0, w >= 5 ? 0.05 + w * 0.006 : 0, 0],
    parts: [
      { id: 'battery', name: 'Battery', info: 'Nothing turns on without it', cost: 300 }, { id: 'fuel', name: 'Fuel', info: 'Somebody drained the tank', cost: 350 },
      { id: 'tyres', name: 'Tyres', info: 'It stands on bricks right now', cost: 500 }, { id: 'starter', name: 'Starter motor', info: 'The old one is solid rust', cost: 650 },
    ],
    gates: [{ x: 28, y: 0, w: 4, h: 1 }, { x: 28, y: H - 1, w: 4, h: 1 }, { x: 0, y: 18, w: 1, h: 4 }, { x: W - 1, y: 18, w: 1, h: 4 }], // zombies come from all of these, every wave
    shops: [
      { gate: 'north', x: 26 * T, y: 3.5 * T, face: S }, { gate: 'east', x: 57 * T, y: 16.5 * T, face: S },
      { gate: 'south', x: 34 * T, y: 36.5 * T, face: N }, { gate: 'west', x: 3 * T, y: 16.5 * T, face: S },
    ],
    guns: [{ gun: 1, x: 23.5 * T, y: 25 * T, face: S }, { gun: 2, x: 30 * T, y: 7 * T, face: N }, { gun: 3, x: 30 * T, y: 33 * T, face: S }, { gun: 4, x: 9 * T, y: 20 * T, face: WEST }],
    boxes: [{ x: 14 * T, y: 13.5 * T, face: S }, { x: 46 * T, y: 13.5 * T, face: S }, { x: 14 * T, y: 26.5 * T, face: N }, { x: 46 * T, y: 26.5 * T, face: N }],
    blocks: [[12, 8, 8, 5], [40, 8, 8, 5], [12, 27, 8, 5], [40, 27, 8, 5]].map((r) => ({ kind: 'house', r })),
    walls: [
      [22, 15, 3, 1], [22, 16, 1, 2], [35, 15, 3, 1], [37, 16, 1, 2], [22, 24, 3, 1], [22, 22, 1, 2], [35, 24, 3, 1], [37, 22, 1, 2],
      [27, 7, 6, 1], [27, 32, 6, 1], [9, 18, 1, 4], [50, 18, 1, 4],
    ],
    trees: [[5, 5], [7, 12], [24, 4], [36, 5], [53, 6], [55, 13], [4, 30], [8, 35], [23, 36], [37, 35], [52, 34], [55, 27], [16, 16], [43, 16], [16, 23], [44, 23], [25, 11], [34, 11], [25, 28], [34, 29]],
    roads: [[28, 0, 4, H], [0, 18, W, 4], [23, 16, 14, 8]], trails: [], river: null, bridges: [],
  }, {
    name: 'The jungle', theme: 'jungle', way: 'path', drive: 20, more: 1.25,
    mix: (w) => [0.35, Math.min(0.16, 0.04 + w * 0.006), 0.16],
    parts: [
      { id: 'belt', name: 'Fan belt', info: 'Snapped, that was the bang', cost: 450 }, { id: 'wheel', name: 'Spare wheel', info: 'The front one is in shreds', cost: 600 },
      { id: 'radiator', name: 'Radiator', info: 'Yours has a branch through it', cost: 850 }, { id: 'gearbox', name: 'Gearbox', info: 'First gear only gets you so far', cost: 1300 },
    ],
    gates: [{ x: 9, y: 0, w: 4, h: 1 }, { x: 46, y: 0, w: 4, h: 1 }, { x: W - 1, y: 22, w: 1, h: 4 }, { x: 33, y: H - 1, w: 4, h: 1 }, { x: 0, y: 24, w: 1, h: 4 }],
    shops: [
      { gate: 'north-west', x: 15 * T, y: 3.5 * T, face: S }, { gate: 'north-east', x: 44 * T, y: 3.5 * T, face: S }, { gate: 'east', x: 57 * T, y: 19.5 * T, face: S },
      { gate: 'south', x: 39 * T, y: 36.5 * T, face: N }, { gate: 'west', x: 3 * T, y: 21.5 * T, face: S },
    ],
    guns: [{ gun: 1, x: 25.5 * T, y: 16 * T, face: N }, { gun: 2, x: 38.5 * T, y: 27 * T, face: S }, { gun: 3, x: 39.5 * T, y: 17 * T, face: N }, { gun: 4, x: 8 * T, y: 14 * T, face: WEST }],
    boxes: [{ x: 22 * T, y: 11.5 * T, face: S }, { x: 53 * T, y: 12.5 * T, face: S }, { x: 24 * T, y: 32.5 * T, face: S }, { x: 54 * T, y: 30.5 * T, face: N }],
    blocks: [{ kind: 'temple', r: [18, 5, 8, 6] }, { kind: 'plane', r: [19, 29, 10, 3] }],
    walls: [[24, 16, 3, 1], [24, 17, 1, 1], [38, 17, 3, 1], [40, 18, 1, 2], [24, 24, 1, 2], [24, 26, 3, 1], [37, 26, 3, 1], [39, 24, 1, 2], [8, 12, 1, 4], [9, 15, 2, 1], [52, 31, 4, 1]],
    trees: 70, // scattered at random, but the same way everywhere
    roads: [], trailWidth: 3, riverWidth: 4,
    trails: [[[11, -1], [11, 8], [14, 15], [23, 19.5], [30, 20.5]], [[48, -1], [46, 7], [38, 13], [33, 18], [31, 20.5]], [[61, 24], [52, 23], [40, 22], [31, 20.5]], [[35, 41], [34, 33], [31.5, 26], [30.5, 20.5]], [[-1, 26], [9, 26], [20, 22.5], [30, 20.5]]],
    river: [[40, -2], [41, 6], [44, 14], [50, 21], [47, 30], [50, 42]], bridges: [[47, 21, 6, 4]],
  }].map(makeLevel);

  // squared distance in tiles from a point to a line through several points
  function lineDist2(x, y, line) {
    let best = 1e9;
    for (let i = 1; i < line.length; i++) { const [ax, ay] = line[i - 1], [bx, by] = line[i], dx = bx - ax, dy = by - ay, q = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), ex = ax + dx * q - x, ey = ay + dy * q - y; best = Math.min(best, ex * ex + ey * ey); }
    return best;
  }
  function makeLevel(d) {
    const map = new Uint8Array(W * H), wet = new Uint8Array(W * H), jungle = d.theme === 'jungle';
    const fill = (x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) map[j * W + i] = v; };
    const nearGate = (tx, ty) => d.gates.some((g) => tx > g.x - 5 && tx < g.x + g.w + 4 && ty > g.y - 5 && ty < g.y + g.h + 4);
    let s = 23; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const edge = jungle ? 5 : 1; fill(0, 0, W, 1, edge); fill(0, H - 1, W, 1, edge); fill(0, 0, 1, H, edge); fill(W - 1, 0, 1, H, edge);
    if (jungle) { // the edge grows inwards, one to three tiles deep
      const grow = (x, y) => { if (!nearGate(x, y)) map[y * W + x] = 5; };
      for (let x = 1; x < W - 1; x++) for (const n of [0, 1]) { const deep = Math.floor(rnd() * 3); for (let k = 1; k <= deep; k++) grow(x, n ? H - 1 - k : k); }
      for (let y = 1; y < H - 1; y++) for (const n of [0, 1]) { const deep = Math.floor(rnd() * 3); for (let k = 1; k <= deep; k++) grow(n ? W - 1 - k : k, y); }
    }
    for (const g of d.gates) fill(g.x, g.y, g.w, g.h, 0);
    for (const b of d.blocks) fill(...b.r, 2);
    for (const r of d.walls) fill(...r, 1);
    for (const b of d.boxes) fill(b.x / T - 1, Math.floor(b.y / T), 2, 1, 6);
    if (d.river) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (lineDist2(x + 0.5, y + 0.5, d.river) < (d.riverWidth / 2) ** 2 && !d.bridges.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h)) wet[y * W + x] = 1;
    let trees = d.trees;
    if (typeof trees === 'number') {
      trees = []; const free = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (map[(y + j) * W + x + i]) return false; return !wet[y * W + x] && !nearGate(x, y) && (x - 30) ** 2 + (y - 20) ** 2 > 42 && d.trails.every((l) => lineDist2(x + 0.5, y + 0.5, l) > 5) && d.guns.every((g) => (g.x / T - x) ** 2 + (g.y / T - y) ** 2 > 12); };
      for (let i = 0; i < 4000 && trees.length < d.trees; i++) { const x = 3 + Math.floor(rnd() * (W - 6)), y = 3 + Math.floor(rnd() * (H - 6)); if (free(x, y)) { trees.push([x, y]); map[y * W + x] = 3; } }
    }
    for (const [x, y] of trees) map[y * W + x] = 3;
    for (const [x, y] of CORE.tiles) map[y * W + x] = 4;
    const solid = (tx, ty) => tx < 0 || ty < 0 || tx >= W || ty >= H || map[ty * W + tx] !== 0, isWet = (tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < H && wet[ty * W + tx] === 1;
    return {
      ...d, trees, map, wet, solid, isWet, 
      low: (tx, ty) => { const v = tx >= 0 && ty >= 0 && tx < W && ty < H ? map[ty * W + tx] : 0; return v === 4 ? carTop(tx) : v === 6 ? BOX.top : 0; }, // height of what you can climb and shoot over: the car and the boxes
      canBuild: (tx, ty) => !solid(tx, ty) && !nearGate(tx, ty) && !isWet(tx, ty),
      shopTile: (i, tx, ty) => { const q = d.shops[i]; return ty === Math.floor(q.y / T) && (tx === q.x / T || tx === q.x / T - 1); },
      boxAt: (o) => d.boxes.findIndex((b) => Math.hypot(b.x - o.x, b.y - o.y) < BOX.range && Math.sin(b.face) * (o.y - b.y) > 0), // the box within reach, or -1
      gunAt: (o) => { let best = RACK, i = -1; d.guns.forEach((g, j) => { const q = Math.hypot(g.x - o.x, g.y - o.y); if (q < best && Math.cos(g.face) * (o.x - g.x) + Math.sin(g.face) * (o.y - g.y) > 0) { best = q; i = j; } }); return i; }, // the wall gun within reach, or -1
      hard: (tx, ty) => d.roads.some(([x, y, w, h]) => tx > x && tx < x + w && ty > y && ty < y + h) || d.bridges.some(([x, y, w, h]) => tx > x && tx < x + w && ty > y && ty < y + h), // for footsteps
    };
  }
  const crowd = (players) => 1 + 0.6 * (Math.max(1, players) - 1); // more players: more zombies, and dearer car parts
  const pay = (wave) => 1.1 * (1 + 0.5 * (wave - 1)); // for kills and for clearing a wave: 1.1 = 10% extra on everything, and each wave adds 50% of what the first one pays
  const partCost = (part, players) => Math.round((part.cost * crowd(players)) / 10) * 10;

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
  const LEDGE = 22; // how much higher than your feet something may be to pull yourself up onto it
  // wall(tx, ty) = walls, the car and the stall. buildAt(tx, ty) = the building there, if any
  function makeWorld(level, wall, buildAt) {
    const top = (x, y) => { const b = buildAt(x, y); return b ? BUILDS[b.k].top || PLAYER.step : level().low(x, y) || (level().isWet(x, y) ? PLAYER.wade : 0); };
    return { floor: top, wet: (x, y) => level().isWet(x, y), solid: (x, y, z) => { const b = buildAt(x, y); if (wall(x, y) && !level().low(x, y)) return true; return (level().low(x, y) || (!!b && BUILDS[b.k].solid)) && top(x, y) > z + LEDGE; } };
  }
  // One movement step. p = { x, y, z, vx, vy, vz }, z = feet height.
  // keys bitmask: 1 forward, 2 back, 4 left, 8 right, 16 run (forward only), 32 crouch, 64 jump; relative to the look
  // direction `a`. On the ground you reach walking speed almost at once. In the air you keep your momentum, and steering
  // sideways while turning the same way adds a little speed (Quake-style air strafing). Jumping again on landing skips
  // the ground friction, so chained hops keep that speed: bunny hopping. Holding jump hops automatically.
  // world = { solid(tx, ty, z), floor(tx, ty), wet(tx, ty) }: what stops someone whose feet are at z, and the standing height of a tile
  function movePlayer(p, keys, a, world) {
    const floor = () => world.floor(Math.floor(p.x / T), Math.floor(p.y / T));
    let f = (keys & 1 ? 1 : 0) - (keys & 2 ? 1 : 0), r = (keys & 8 ? 1 : 0) - (keys & 4 ? 1 : 0);
    if (f && r) { f *= Math.SQRT1_2; r *= Math.SQRT1_2; }
    const c = Math.cos(a), s = Math.sin(a), wx = f * c - r * s, wy = f * s + r * c;
    let ground = p.vz <= 0 && p.z <= floor() + 0.01;
    if (ground && keys & 64) { p.vz = JUMP.up; ground = false; }
    if (ground) {
      const v = PLAYER.speed * (world.wet && world.wet(Math.floor(p.x / T), Math.floor(p.y / T)) ? WADE : 1) * (keys & 32 ? PLAYER.crouch : keys & 16 && f > 0 ? PLAYER.run : 1);
      p.vx += (wx * v - p.vx) * JUMP.grip; p.vy += (wy * v - p.vy) * JUMP.grip;
    } else if (f || r) {
      const up = world.floor(Math.floor((p.x + wx * (PLAYER.r + 8)) / T), Math.floor((p.y + wy * (PLAYER.r + 8)) / T)), edge = up > p.z && up <= p.z + LEDGE; // something to climb onto right ahead
      if (edge) p.vz = Math.max(p.vz, 70); // hold on and pull yourself up
      const add = (edge ? 130 : JUMP.air) - (p.vx * wx + p.vy * wy); // only up to a small speed in the wanted direction
      if (add > 0) { p.vx += wx * add; p.vy += wy * add; }
      const v = Math.hypot(p.vx, p.vy); if (v > JUMP.max) { p.vx *= JUMP.max / v; p.vy *= JUMP.max / v; }
    }
    const x = p.x, y = p.y, dx = p.vx * DT, dy = p.vy * DT, fast = Math.hypot(p.vx, p.vy);
    p.x += dx; p.y += dy; collide(p, PLAYER.r, (tx, ty) => world.solid(tx, ty, p.z));
    if (Math.abs(p.x - x - dx) + Math.abs(p.y - y - dy) > 1e-6) { // slid along something: lose the speed that went into it
      p.vx = (p.x - x) / DT; p.vy = (p.y - y) / DT; const v = Math.hypot(p.vx, p.vy); if (v > fast) { p.vx *= fast / v; p.vy *= fast / v; } // being pushed off a ledge gives no speed
    }
    if (!ground) { p.vz -= JUMP.gravity * DT; p.z += p.vz * DT; }
    if (ground || p.z <= floor()) { p.z = floor(); p.vz = 0; }
  }
  return { T, W, H, DT, VOICE, PLAYER, JUMP, CORE, nearCar, carDist, atTrunk, carTop, makeWorld, PUNCH, SHOP, RACK, MODES, NADE, THROW, BOX, HEAD, HEADSHOT, FIX, GUNS, TUNE, gunOf, BUILDS, buildOf, buildHp, upCost, ZOMBIES, RISE, DROP, DROPS, CRAWL, BURST, clowns, CLOWNS, WADE, LEVELS, crowd, pay, partCost, collide, movePlayer };
});
