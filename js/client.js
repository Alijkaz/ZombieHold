import { View } from './view.js';
const S = window.S;
const { T, W, H, DT, PLAYER, CORE, GUNS, BUILDS } = S;
const $ = (id) => document.getElementById(id), cv = $('c');
let view = null;
try { view = new View(cv); } catch (e) { console.error(e); $('err').textContent = 'Could not start 3D graphics. Turn on hardware acceleration (WebGL) in your browser and reload.'; $('join').querySelector('button').disabled = true; }
const DELAY = 130; // others are drawn this many ms in the past, so there are always two snapshots to blend

let ws = null, myId = 0, snaps = [], cur = null, offset = null;
let me = null, prev = null, seq = 0, pending = [], priv = null;       // my predicted position + inputs the server hasn't confirmed
let builds = new Map(), mode = null, feed = [], acc = 0, last = performance.now();
const keys = {}, mouse = { down: false, clicked: false, aim: false };
const look = { a: -Math.PI / 2, v: 0 };                              // yaw (same angle the server uses) and pitch
let eye = PLAYER.eye, gunCd = 0, ammoShown = 0, hpWas = 100, pain = 0, mark = 0, bite = 0, biteAt = null, sens = 1;
const locked = () => document.pointerLockElement === cv || !!window.ZH.free;
const solid = (x, y) => { if (S.mapSolid(x, y)) return true; const b = builds.get(y * W + x); return !!b && BUILDS[b.k].solid; };
const world = { solid, floor: (x, y) => { const b = builds.get(y * W + x); return b && b.k === 'wall' ? PLAYER.step : 0; } };
const send = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };

// ---------- network ----------
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
$('name').value = store.get('zh-name') || '';
$('room').value = new URLSearchParams(location.search).get('room') || 'main';
$('join').onsubmit = (e) => {
  e.preventDefault(); if (ws) return;
  const name = $('name').value.trim() || 'Survivor', room = $('room').value.trim() || 'main';
  store.set('zh-name', name); $('err').textContent = 'Connecting...';
  const url = new URL('ws', location.href); url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; url.search = '';
  ws = new WebSocket(url);
  ws.onopen = () => send({ t: 'join', name, room });
  ws.onmessage = (ev) => onMessage(JSON.parse(ev.data));
  ws.onclose = (ev) => {
    if (document.pointerLockElement) document.exitPointerLock(); $('pause').hidden = true; ws = null; cur = me = prev = priv = null; snaps = []; pending = []; builds.clear(); mode = null; offset = null; if (view) view.clear();
    $('menu').hidden = false; $('hud').hidden = true;
    $('err').textContent = ev.code === 4000 ? 'That room is full.' : 'Connection lost. Press Join to get back in.';
  };
  audio(); lock();
};
function onMessage(m) {
  if (m.t === 'hi') {
    myId = m.id; $('menu').hidden = true; $('hud').hidden = false; $('err').textContent = ''; document.activeElement.blur(); $('pause').hidden = locked();
    const u = new URL(location.href); u.searchParams.set('room', m.room); history.replaceState(null, '', u); // the address bar is now the invite link
    return;
  }
  if (m.t !== 's') return;
  const now = performance.now(), o = now - m.time;
  offset = offset === null || Math.abs(o - offset) > 1000 ? o : Math.min(o, offset + 0.3); // follow the fastest packets
  m.zm = new Map(m.z.map((z) => [z[0], z])); m.pm = new Map(m.p.map((p) => [p[0], p]));
  snaps.push(m); if (snaps.length > 30) snaps.shift();
  cur = m; priv = m.me;
  if (m.b) builds = new Map(m.b.map(([i, k, hp, o]) => [i, { k, hp, o }]));
  // take the server's position, then replay what it hasn't seen yet
  pending = pending.filter((i) => i.s > m.me.s);
  const p = { x: m.me.x, y: m.me.y, z: m.me.z, vx: m.me.vx, vy: m.me.vy, vz: m.me.vz }; for (const i of pending) S.movePlayer(p, i.k, i.a, world);
  if (!me || Math.hypot(p.x - me.x, p.y - me.y) > 100) { me = p; prev = { ...p }; } else { prev.x += p.x - me.x; prev.y += p.y - me.y; prev.z += p.z - me.z; me = p; }
  for (const e of m.e) onEvent(e);
  hud();
}
function onEvent(e) {
  const k = e[0];
  if (k === 'msg') { feed.push({ m: e[1], at: performance.now() }); if (feed.length > 6) feed.shift(); }
  else if (k === 'shot') {
    const own = e[1] === 'p' + myId; view.shot(e[1], e[2], e[3], e[4], e[5], e[6], own);
    if (!own) noise(0.07, 1800, 0.12, e[2], e[3]); // my own shots already sounded when I pulled the trigger
  } else if (k === 'boom') { view.boom(e[1], e[2], e[3]); noise(0.35, 350, 0.6, e[1], e[2]); }
  else if (k === 'die') { view.die(e[1], e[2], e[3], e[4]); }
  else if (k === 'help') { const p = cur.pm.get(e[1]); if (p) { view.help(e[1]); helps.set(e[1], performance.now()); shout(e[1], p[2], p[3]); if (e[1] !== myId) feed.push({ m: `${p[1]} needs help!`, at: performance.now() }); } }
  else if (k === 'core') { view.shake = 0.3; noise(0.15, 200, 0.4, CORE.x, CORE.y); }
  else if (k === 'hit') {
    view.puff(e[2], e[3], e[6]);
    if (e[1] === myId) { mark = 1; $('mark').style.setProperty('--c', e[5] ? '#ff4a38' : e[4] ? '#ffd84a' : '#fff'); beep(e[4] ? 1500 : 950, 0.05, 0.05); }
  } else if (k === 'bite' && e[1] === myId) { bite = 1; biteAt = [e[2], e[3]]; noise(0.2, 500, 0.4); }
}

// ---------- sound (just filtered noise for now) ----------
let ac = null, nbuf = null, muted = false, lastNoise = 0;
function audio() {
  if (ac) return; try { ac = new AudioContext(); } catch (e) { return; }
  nbuf = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// volume and left/right position of a sound at (x, y); no position = in my head
function place(v, x, y) {
  const p = ac.createStereoPanner(), g = ac.createGain(); let d = 0;
  if (x !== undefined && me) { d = Math.hypot(x - me.x, y - me.y); p.pan.value = 0.85 * Math.sin(Math.atan2(y - me.y, x - me.x) - look.a) * Math.min(1, d / 60); }
  v *= Math.max(0, 1 - d / 1100) ** 1.5; g.connect(p).connect(ac.destination); return { g, v };
}
const CLICKS = { out: [0.05, 2600, 0.25], in: [0.07, 1500, 0.4], rack: [0.09, 3200, 0.3], shell: [0.05, 2000, 0.3] };
if (view) view.gun.sound = (k) => { noise(...CLICKS[k]); if (k === 'rack') setTimeout(() => noise(0.06, 2200, 0.3), 90); };
// "HELP!": a buzzing voice pushed through moving vowel filters, so it comes from where the player is. Each player has their own pitch.
const helps = new Map();
function shout(id, x, y) {
  if (!ac || muted) return; const { g, v } = place(1.6, ...(id === myId ? [] : [x, y])), vol = Math.max(v, 0.25), t = ac.currentTime + 0.02, base = 190 + (id % 5) * 28; // always at least faintly audible
  noise(0.09, 3500, 0.12 * vol, x, y); // H
  const o = ac.createOscillator(), env = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.75, t + 0.16); o.frequency.linearRampToValueAtTime(base * 1.1, t + 0.55);
  env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(vol, t + 0.07); env.gain.setValueAtTime(vol, t + 0.32); env.gain.linearRampToValueAtTime(vol * 0.5, t + 0.46); env.gain.linearRampToValueAtTime(0.0001, t + 0.52);
  for (const [e1, l1, q, a] of [[620, 380, 7, 1], [1950, 900, 10, 0.7], [2700, 2500, 10, 0.35]]) { const f = ac.createBiquadFilter(), k = ac.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(e1, t); f.frequency.setValueAtTime(e1, t + 0.24); f.frequency.linearRampToValueAtTime(l1, t + 0.38); k.gain.value = a; o.connect(f).connect(k).connect(env); } // E, then L
  env.connect(g); o.start(t); o.stop(t + 0.55); setTimeout(() => noise(0.05, 1400, 0.25 * vol, x, y), 600); // P
}
function beep(f, len, v) { if (!ac || muted) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + len); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + len); }
let nextGroan = 0;
function groan(zs) { // a nearby zombie every so often, so you can hear what's behind you
  const now = performance.now(); if (!ac || muted || now < nextGroan) return; nextGroan = now + 350 + Math.random() * 700;
  const near = zs.filter((z) => Math.hypot(z.x - me.x, z.y - me.y) < 420); if (!near.length) return;
  const z = near[(Math.random() * near.length) | 0], { g, v } = place(0.16, z.x, z.y); if (v < 0.005) return;
  const o = ac.createOscillator(), f = ac.createBiquadFilter(), t = ac.currentTime, L = 0.5 + Math.random() * 0.5, b = [75, 105, 48][z.type] * (0.85 + Math.random() * 0.3);
  o.type = 'sawtooth'; o.frequency.setValueAtTime(b, t); o.frequency.linearRampToValueAtTime(b * 1.25, t + L * 0.4); o.frequency.linearRampToValueAtTime(b * 0.7, t + L); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.5;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + L * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + L); o.connect(f).connect(g); o.start(); o.stop(t + L);
}
function noise(len, freq, v, x, y) {
  if (!ac || muted || performance.now() - lastNoise < 12) return; lastNoise = performance.now();
  const at = place(v, x, y), g = at.g; v = at.v; if (v < 0.004) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter();
  s.buffer = nbuf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + len);
  s.connect(f).connect(g); s.start(0, Math.random() * 0.1, len);
}

// ---------- input ----------
const MODES = { KeyQ: 'wall', KeyE: 'gun', KeyF: 'cannon', KeyX: 'sell' };
const setMode = (m) => { mode = mode === m ? null : m; hud(); };
addEventListener('keydown', (e) => {
  if (!me || e.metaKey || e.altKey) return;
  if (e.ctrlKey || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault(); // Ctrl is crouch: no save / bookmark / find dialogs
  keys[e.code] = true; if (e.repeat) return;
  if (MODES[e.code]) setMode(MODES[e.code]);
  else if (/^Digit[1-9]$/.test(e.code)) pickGun(+e.code[5] - 1);
  else if (e.code === 'KeyR') send({ t: 'reload' });
  else if (e.code === 'KeyG') send({ t: 'ready' });
  else if (e.code === 'KeyH') send({ t: 'help' });
  else if (e.code === 'KeyM') muted = !muted;
  else if (e.code === 'Escape') { mode = null; hud(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = mouse.aim = false; });
// Ctrl+W closes the tab and pages can't block it, so at least make the browser ask first
addEventListener('beforeunload', (e) => { if (ws && me) { e.preventDefault(); e.returnValue = ''; } });

// mouse look
sens = +store.get('zh-sens') || 1; $('sens').value = sens; $('sens').oninput = (e) => { sens = +e.target.value; store.set('zh-sens', sens); };
function lock() { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
$('resume').onclick = lock; cv.onclick = () => { if (me && !locked()) lock(); };
$('full').onclick = async () => { // in fullscreen Chrome can also hand us Ctrl+W (needs https or localhost)
  try { await document.documentElement.requestFullscreen(); if (navigator.keyboard && navigator.keyboard.lock) await navigator.keyboard.lock(['ControlLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyQ', 'KeyE', 'KeyF', 'KeyR']); } catch (e) {}
  lock();
};
// Chrome refuses to lock again for about a second after Esc: try once more by itself
let relock = 0; document.addEventListener('pointerlockerror', () => { if (me && performance.now() - relock > 4000) { relock = performance.now(); setTimeout(lock, 1100); } });
document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === cv; $('pause').hidden = on || !me; mouse.down = mouse.clicked = mouse.aim = false; });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== cv || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // some browsers send a huge jump now and then
  const k = 0.0022 * sens * (view.fov / view.baseFov); look.a += e.movementX * k; look.v = Math.max(-1.45, Math.min(1.45, look.v - e.movementY * k));
});
addEventListener('mousedown', (e) => {
  if (!me || !locked()) return;
  if (e.button === 0) { mouse.down = mouse.clicked = true; lastTile = -1; } else if (e.button === 2) { if (mode) { mode = null; hud(); } else mouse.aim = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; else if (e.button === 2) mouse.aim = false; });
addEventListener('wheel', (e) => { // next / previous gun I own
  if (!me || !locked() || !priv) return; const n = GUNS.length, d = e.deltaY > 0 ? 1 : -1; let i = cur.pm.get(myId)[6];
  for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (priv.guns[i]) { pickGun(i); return; } }
}, { passive: true });
addEventListener('contextmenu', (e) => e.preventDefault());
function pickGun(i) { if (GUNS[i]) { mode = null; send({ t: 'gun', i }); hud(); } }
// ground point under the crosshair, kept within building range
function groundAim() {
  const d = Math.min(PLAYER.buildRange - 30, look.v < -0.02 ? eye / Math.tan(-look.v) : 1e9); return { x: me.x + Math.cos(look.a) * d, y: me.y + Math.sin(look.a) * d };
}
let lastTile = -1;

const viewTime = () => performance.now() - offset - DELAY; // server time of what's on screen
function step() { // one fixed 30 Hz input step: predict locally, tell the server
  const on = locked(), mine = cur.pm.get(myId), alive = mine && !mine[7], fire = on && !mode && (mouse.down || mouse.clicked) ? 1 : 0;
  let k = !on ? 0 : (keys.KeyW || keys.ArrowUp ? 1 : 0) | (keys.KeyS || keys.ArrowDown ? 2 : 0) | (keys.KeyA || keys.ArrowLeft ? 4 : 0) | (keys.KeyD || keys.ArrowRight ? 8 : 0);
  if (on && (keys.ControlLeft || keys.ControlRight || keys.KeyC)) k |= 32; else if ((keys.ShiftLeft || keys.ShiftRight) && k & 1 && !(k & 2) && !fire && !mouse.aim) k |= 16;
  if (on && keys.Space) k |= 64;
  const i = { t: 'i', s: ++seq, k, a: look.a, v: look.v, f: fire, rt: Math.round(viewTime()) };
  if (on && alive && mode && (mouse.down || mouse.clicked)) { // hold and sweep to place a row
    const m = groundAim(), x = Math.floor(m.x / T), y = Math.floor(m.y / T);
    if (y * W + x !== lastTile) { lastTile = y * W + x; send(mode === 'sell' ? { t: 'sell', x, y } : { t: 'build', k: mode, x, y }); }
  }
  // kick and bang right away instead of waiting for the server
  gunCd = Math.max(gunCd - DT, fire ? -DT : 0);
  if (fire && alive && gunCd <= 0 && ammoShown > 0 && !priv.rl && cur.ph !== 'over') {
    const g = GUNS[mine[6]]; gunCd += 1 / g.rate; ammoShown--; view.fire(mine[6]); noise([0.1, 0.07, 0.25, 0.12, 0.06][mine[6]], [1700, 2200, 900, 1400, 1900][mine[6]], 0.3); if (g.spread) look.v = Math.min(1.45, look.v + 0.03); // only the shotgun kicks your aim up
  }
  mouse.clicked = false; prev = { ...me }; stance = k;
  if (alive) { const fall = me.vz; S.movePlayer(me, k, look.a, world); if (fall < -120 && me.vz === 0) { land = 1; noise(0.08, 300, 0.25); } pending.push(i); if (pending.length > 60) pending.shift(); } else pending = [];
  send(i);
}
let stance = 0, land = 0, stand = PLAYER.eye, feet = 0; // land = landing dip, stand = eye height above the feet, feet = smoothed foot height

// ---------- HUD ----------
const buttons = [];
function addButton(key, name, cost, click, state) { const b = document.createElement('button'); b.tabIndex = -1; b.onclick = click; b.innerHTML = `<kbd>${key}</kbd>${name}<small></small>`; $('bars').append(b); buttons.push({ b, cost, state, sm: b.lastChild }); }
GUNS.forEach((g, i) => addButton(i + 1, g.name, g.cost, () => pickGun(i), (p) => ({ on: !mode && p[6] === i, owned: priv.guns[i] })));
{ const d = document.createElement('div'); d.className = 'gap'; $('bars').append(d); }
for (const k in BUILDS) addButton(BUILDS[k].key, BUILDS[k].name, BUILDS[k].cost, () => setMode(k), () => ({ on: mode === k }));
addButton('X', 'Sell', 0, () => setMode('sell'), () => ({ on: mode === 'sell', note: '70% back' }));
addButton('H', 'Help!', 0, () => send({ t: 'help' }), () => ({ note: 'shout' }));
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
function hud() {
  if (!cur || !priv) return; const p = cur.pm.get(myId); if (!p) return;
  ammoShown = priv.ammo; if (p[5] < hpWas) pain = 1; hpWas = p[5];
  const prep = cur.ph === 'prep', ready = cur.p.filter((q) => q[10]).length;
  text($('wave'), cur.ph === 'over' ? 'Generator destroyed' : `Wave ${cur.w}`);
  text($('sub'), prep ? `Starts in ${cur.tm}s · ready ${ready}/${cur.p.length}` : cur.ph === 'wave' ? `${cur.left} zombies left` : `New game in ${cur.tm}s`);
  $('core').style.width = (cur.core / CORE.hp) * 100 + '%';
  text($('cash'), '$' + p[8]); text($('ammo'), priv.rl ? 'Reloading...' : `${GUNS[p[6]].name}  ${priv.ammo} / ${GUNS[p[6]].mag}`);
  $('hp').firstChild.style.width = p[5] + '%';
  text($('big'), cur.ph === 'over' ? `You held until wave ${cur.w}` : p[7] ? `Back in ${p[7]}` : '');
  text($('help'), mode === 'sell' ? 'Look at a building and click to sell it. Right click to cancel' : mode ? 'Look at the ground and click to place. Right click to cancel' : prep ? 'Q, E, F to build, 1-5 to buy guns. Press G when ready' : '');
  for (const x of buttons) { const s = x.state(p); x.b.className = (s.on ? 'on' : '') + (!s.owned && p[8] < x.cost ? ' poor' : ''); text(x.sm, s.note || (s.owned ? 'owned' : '$' + x.cost)); }
  const t = $('team'); t.textContent = '';
  for (const q of cur.p) { const r = t.insertRow(); for (const v of [q[1] + (prep && q[10] ? ' ✓' : ''), q[7] ? 'down' : q[5] + ' hp', '$' + q[8], q[9] + ' kills']) r.insertCell().textContent = v; r.cells[0].style.color = View.color(q[0]); }
  const now = performance.now(); feed = feed.filter((f) => now - f.at < 7000);
  $('feed').innerText = feed.map((f) => f.m).join('\n');
}

// ---------- radar: whatever way I look is up ----------
const radar = $('radar').getContext('2d'), rmap = document.createElement('canvas');
{ rmap.width = W * 8; rmap.height = H * 8; const g = rmap.getContext('2d'); g.fillStyle = '#26301f'; g.fillRect(0, 0, W * 8, H * 8); g.fillStyle = '#3b3a36'; g.fillRect(28 * 8, 0, 32, H * 8); g.fillRect(0, 18 * 8, W * 8, 32); g.fillRect(23 * 8, 16 * 8, 14 * 8, 64);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = S.map[y * W + x]; if (v) { g.fillStyle = ['', '#8b959a', '#7a4a3c', '#3f6a35', '#4fc3ff'][v]; g.fillRect(x * 8, y * 8, 8, 8); } } }
function drawRadar(s) {
  const c = radar, R = 180, k = R / 700; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 360, 360); c.save(); c.beginPath(); c.arc(R, R, R, 0, 7); c.clip();
  c.translate(R, R); c.rotate(-look.a - Math.PI / 2); c.scale(k, k); c.translate(-s.x, -s.y); c.drawImage(rmap, 0, 0, W * T, H * T);
  c.fillStyle = '#ffb52e'; for (const i of builds.keys()) c.fillRect((i % W) * T + 5, Math.floor(i / W) * T + 5, 30, 30);
  const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  for (const z of s.zombies) dot(z.x, z.y, z.type === 2 ? 26 : 16, '#ff3b28'); for (const p of s.players) if (!p.me && !p.dead) dot(p.x, p.y, 20, View.color(p.id));
  for (const p of s.players) { const t = (s.now - (helps.get(p.id) ?? -1e9)) / 3000; if (t < 1 && !p.me) { c.strokeStyle = `rgba(255,216,74,${1 - t})`; c.lineWidth = 14; c.beginPath(); c.arc(p.x, p.y, 30 + ((t * 3) % 1) * 130, 0, 7); c.stroke(); } } // someone called for help
  c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(R, R - 13); c.lineTo(R + 9, R + 9); c.lineTo(R - 9, R + 9); c.fill();
}

// ---------- frame ----------
const mixAngle = (a, b, q) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * q;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.2, (now - last) / 1000); last = now;
  if (me && cur) { acc += dt; while (acc >= DT) { acc -= DT; step(); } }
  const scene = { now, dt, x: CORE.x, y: CORE.y, a: now / 9000, v: -0.25, eye: 150, menu: !me, wave: !!cur && cur.ph === 'wave', zombies: [], players: [], builds, ghost: null };
  if (me && cur) {
    const f = acc / DT; scene.x = prev.x + (me.x - prev.x) * f; scene.y = prev.y + (me.y - prev.y) * f; scene.a = look.a; scene.v = look.v;
    // blend the two snapshots around render time
    const rt = viewTime(); let A = snaps[0], B = A; for (const s of snaps) { if (s.time <= rt) { A = s; B = s; } else { B = s; break; } }
    const q = B.time > A.time ? Math.max(0, Math.min(1, (rt - A.time) / (B.time - A.time))) : 0;
    for (const a of A.z) { const b = B.zm.get(a[0]); if (b) scene.zombies.push({ id: a[0], type: a[1], x: a[2] + (b[2] - a[2]) * q, y: a[3] + (b[3] - a[3]) * q, dx: b[2] - a[2], dy: b[3] - a[3], hp: b[4] }); }
    for (const b of B.p) {
      if (b[0] === myId) continue; const a = A.pm.get(b[0]) || b, k = Math.hypot(b[2] - a[2], b[3] - a[3]) > 100 ? 1 : q;
      scene.players.push({ id: b[0], name: b[1], x: a[2] + (b[2] - a[2]) * k, y: a[3] + (b[3] - a[3]) * k, z: a[13] + (b[13] - a[13]) * k, a: mixAngle(a[4], b[4], q), hp: b[5], gun: b[6], dead: b[7], low: b[11], reloading: b[12] });
    }
    const mine = cur.pm.get(myId);
    if (mine) {
      const z = prev.z + (me.z - prev.z) * f, air = me.vz !== 0; land = Math.max(0, land - dt * 5);
      stand += ((mine[7] ? 9 : stance & 32 ? PLAYER.crouchEye : PLAYER.eye) - stand) * Math.min(1, dt * 14); feet += (z - feet) * Math.min(1, dt * (air ? 45 : 16)); // steps are smoothed, jumps follow closely
      eye = stand + feet; scene.air = air; scene.vz = me.vz; scene.land = land; scene.eye = eye; scene.players.push({ id: myId, me: true, x: scene.x, y: scene.y });
      scene.gun = mine[7] ? -1 : mine[6]; scene.low = !!(stance & 32); scene.reloading = priv.rl > 0; scene.left = priv.rl; scene.total = GUNS[mine[6]].reload; scene.missing = GUNS[mine[6]].mag - priv.ammo; scene.aim = mouse.aim && !mode; scene.run = !!(stance & 16); scene.moving = !!(stance & 15) && !air; scene.building = !!mode;
      if (mode && !mine[7]) {
        const m = groundAim(), tx = Math.floor(m.x / T), ty = Math.floor(m.y / T), x = (tx + 0.5) * T, y = (ty + 0.5) * T, d = BUILDS[mode], has = builds.has(ty * W + tx);
        scene.ghost = { k: mode, x, y, range: d ? d.range || 0 : 0, ok: Math.hypot(x - me.x, y - me.y) <= PLAYER.buildRange && (d ? S.canBuild(tx, ty) && !has && mine[8] >= d.cost : has) };
      }
      const g = GUNS[mine[6]]; $('cross').style.setProperty('--gap', Math.round(4 + (Math.tan(g.spread * (stance & 32 ? 0.5 : 1)) / Math.tan((view.fov * Math.PI) / 360)) * innerHeight / 2) + 'px'); $('cross').hidden = !!mine[7];
    }
    groan(scene.zombies); drawRadar(scene);
    mark = Math.max(0, mark - dt * 5); pain = Math.max(0, pain - dt * 2); bite = Math.max(0, bite - dt * 1.2);
    $('mark').style.opacity = mark; $('pain').style.opacity = Math.max(pain * 0.7, mine && mine[5] < 35 ? 0.45 : 0);
    $('bite').style.opacity = bite; if (bite > 0) $('bite').style.transform = `rotate(${Math.atan2(biteAt[1] - me.y, biteAt[0] - me.x) - look.a}rad)`;
  }
  view.draw(scene);
}
window.ZH = { view, look, free: false, get me() { return me; }, get cur() { return cur; }, get myId() { return myId; }, get builds() { return builds; }, get eye() { return eye; }, get offset() { return offset; } }; // for poking around in the console; free = play without mouse lock (tests)
if (view) requestAnimationFrame(frame);
