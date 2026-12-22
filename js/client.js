import { View } from './view.js';
import { Sound, GUN_SOUND } from './sound.js';
import { Voice } from './voice.js';
const S = window.S;
const { T, W, H, DT, PLAYER, CORE, GUNS, BUILDS, NADES, THROW } = S;
const $ = (id) => document.getElementById(id), cv = $('c');
let view = null;
try { view = new View(cv); } catch (e) { console.error(e); $('err').textContent = 'Could not start 3D graphics. Turn on hardware acceleration (WebGL) in your browser and reload.'; $('new').disabled = true; }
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
const snd = new Sound(), helps = new Map(); // helps = who shouted when, for the radar
const send = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };

const voice = new Voice(snd, (b) => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 30000) ws.send(b); }, (m) => feed.push({ m, at: performance.now() }));

// ---------- network ----------
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
$('name').value = store.get('zh-name') || '';
const link = (id) => { const u = new URL(location.href); u.search = id ? '?server=' + id : ''; history.replaceState(null, '', u); }; // the address bar is the invite link
let leaving = false, listed = [], target = null, invited = new URLSearchParams(location.search).get('server'), listKey = '';
function connect(hello) { // hello = join or create message
  if (ws || !view) return;
  const name = $('name').value.trim() || 'Survivor'; store.set('zh-name', name); $('err').textContent = 'Connecting...'; leaving = false;
  const url = new URL('ws', location.href); url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; url.search = ''; url.hash = '';
  ws = new WebSocket(url);
  ws.onopen = () => send({ ...hello, name });
  ws.binaryType = 'arraybuffer'; ws.onmessage = (ev) => { if (typeof ev.data === 'string') onMessage(JSON.parse(ev.data)); else voice.receive(ev.data); };
  ws.onclose = (ev) => {
    voice.stop(); voice.clear(); if (document.pointerLockElement) document.exitPointerLock(); $('pause').hidden = true; ws = null; cur = me = prev = priv = null; snaps = []; pending = []; builds.clear(); mode = null; offset = null; if (view) view.clear();
    $('menu').hidden = false; $('hud').hidden = true;
    $('err').textContent = leaving ? '' : ev.code === 4000 ? ev.reason : 'Connection lost. If your server is still listed, you can rejoin it.'; if (leaving) link('');
    refresh();
  };
  snd.start(); lock();
}

// ---------- server list ----------
async function refresh() {
  if (ws || document.hidden) return;
  try { listed = await (await fetch('servers')).json(); } catch (e) { $('servers').innerHTML = '<p>Can\'t reach the game. Trying again...</p>'; listKey = ''; return; }
  if (invited) { const s = listed.find((x) => x.id === invited); invited = null; if (s) ask(s); else { $('err').textContent = 'The server in your link is no longer running.'; link(''); } }
  listed.sort((a, b) => (a.players >= a.max) - (b.players >= b.max) || b.players - a.players || a.name.localeCompare(b.name));
  const key = JSON.stringify(listed); if (key === listKey) return; listKey = key; // unchanged: keep focus and scroll
  const box = $('servers'), focus = document.activeElement && document.activeElement.dataset.id; box.textContent = '';
  if (!listed.length) { const p = document.createElement('p'); p.textContent = 'No servers running. Create one and invite your friends.'; box.append(p); }
  for (const s of listed) {
    const b = document.createElement('button'), cell = (tag, t, c) => { const e = document.createElement(tag); e.textContent = t; if (c) e.className = c; b.append(e); }; b.type = 'button'; b.dataset.id = s.id; b.disabled = s.players >= s.max;
    cell('b', s.name); cell('span', s.locked ? 'Private' : 'Public', s.locked ? 'pin' : ''); cell('span', `${s.players}/${s.max} players`); cell('span', 'Wave ' + s.wave);
    b.onclick = () => (s.locked ? ask(s) : connect({ t: 'join', id: s.id })); box.append(b); if (focus === s.id) b.focus();
  }
}
function ask(s) { target = s; $('entername').textContent = s.name; $('askname').hidden = !!$('name').value.trim(); $('myname').value = ''; $('askpin').hidden = !s.locked; $('pin').required = s.locked; $('pin').value = ''; $('enter').showModal(); }
$('enter').querySelector('form').onsubmit = () => { if (!$('askname').hidden) $('name').value = $('myname').value; connect({ t: 'join', id: target.id, pin: $('pin').value }); };
const isPrivate = () => $('create').querySelector('[name=vis]:checked').value === 'private';
for (const r of $('create').querySelectorAll('[name=vis]')) r.onchange = () => { $('newpin').hidden = !isPrivate(); $('setpin').required = isPrivate(); if (isPrivate()) $('setpin').focus(); };
$('new').onclick = () => { $('title').value = `${$('name').value.trim() || 'Survivor'}'s server`; $('create').showModal(); $('title').select(); };
$('create').querySelector('form').onsubmit = () => connect({ t: 'create', title: $('title').value, pin: isPrivate() ? $('setpin').value : '' });
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
for (const i of document.querySelectorAll('.pinbox')) i.oninput = () => { i.value = i.value.replace(/\D/g, ''); };
$('leave').onclick = () => { leaving = true; if (ws) ws.close(); };
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, 3000);

function onMessage(m) {
  if (m.t === 'hi') {
    myId = m.id; $('menu').hidden = true; $('hud').hidden = false; $('err').textContent = ''; document.activeElement.blur(); $('pause').hidden = locked(); voice.resume();
    link(m.server); $('info').textContent = `Server: ${m.title}` + (m.pin ? `, PIN ${m.pin}` : '') + '. Copy the address bar to invite friends.';
    return;
  }
  if (m.t !== 's') return;
  const now = performance.now(), o = now - m.time;
  offset = offset === null || Math.abs(o - offset) > 1000 ? o : Math.min(o, offset + 0.3); // follow the fastest packets
  m.zm = new Map(m.z.map((z) => [z[0], z])); m.pm = new Map(m.p.map((p) => [p[0], p])); m.nm = new Map(m.n.map((n) => [n[0], n]));
  snaps.push(m); if (snaps.length > 30) snaps.shift();
  cur = m; priv = m.me;
  if (m.b) {
    const old = builds; builds = new Map(m.b.map(([i, k, hp, o]) => [i, { k, hp, o }]));
    if (snaps.length > 1) { // hear things being built, sold and chewed on
      const at = (i) => ({ x: ((i % W) + 0.5) * T, y: (Math.floor(i / W) + 0.5) * T, h: 15 });
      for (const [i, b] of builds) { const o = old.get(i); if (!o) snd.play(b.k === 'wall' ? 'hammer' : 'metal', at(i)); else if (b.hp < o.hp) snd.play(b.k === 'wall' ? 'wood' : 'metal', { ...at(i), key: i }); }
      for (const [i, b] of old) if (!builds.has(i) && b.hp > BUILDS[b.k].hp * 0.4) snd.play('metal', { ...at(i), r: 0.8 });
    }
  }
  if (snaps.length > 1) {
    const was = snaps[snaps.length - 2]; if (was.ph !== m.ph) { if (m.ph === 'wave') snd.play('siren'); else if (m.ph === 'prep' && was.ph === 'wave') snd.play('cash'); else if (m.ph === 'over') snd.play('boom'); }
    for (const p of m.p) { const q = was.pm.get(p[0]); if (q && p[7] && !q[7]) snd.play('down', p[0] === myId ? {} : { x: p[2], y: p[3], key: p[0] }); }
    if (was.me.guns.some((g, i) => !g && m.me.guns[i])) snd.play('cash');
  }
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
    if (!own) { // my own shots already sounded when I pulled the trigger
      const at = { x: e[2], y: e[3], h: 40, key: e[1] }; // one bang per shooter, not one per shotgun pellet
      if (e[1][0] === 'b') { const b = builds.get(+e[1].slice(1)); snd.play(b && b.k === 'cannon' ? 'cannon' : 'turret', at); }
      else { const p = cur && cur.pm.get(+e[1].slice(1)); if (p && performance.now() - (heard.get(p[0]) ?? 0) > 35) { heard.set(p[0], performance.now()); snd.play(GUN_SOUND[p[6]], at); } }
    }
  } else if (k === 'boom') { view.boom(e[1], e[2], e[3]); snd.play(e[3] < 40 ? 'wood' : 'boom', { x: e[1], y: e[2] }); }
  else if (k === 'burst') { const at = { x: e[2], y: e[3], h: 8 }; view.burst(e[1], e[2], e[3]); if (e[1] === 1) { snd.play('glass', at); snd.play('ignite', { ...at, delay: 0.05 }); } else if (e[1] === 2) { snd.play('ice', at); snd.play('glass', { ...at, r: 1.35, v: 0.5, delay: 0.03 }); } else snd.play('blast', { ...at, v: e[1] === 3 ? 0.8 : 1, r: e[1] === 3 ? 1.15 : 1 }); }
  else if (k === 'bounce') snd.play('bounce', { x: e[1], y: e[2], h: e[3] });
  else if (k === 'throw') { if (e[1] !== myId) { const p = cur.pm.get(e[1]); if (p) snd.play('toss', { x: p[2], y: p[3], h: 40 }); } }
  else if (k === 'die') { view.die(e[1], e[2], e[3], e[4]); const r = [1, 1.2, 0.7][e[3]]; snd.play('zdie', { x: e[1], y: e[2], r }); snd.play('fall', { x: e[1], y: e[2], h: 2, r: e[3] === 2 ? 0.75 : 1, delay: 0.38 }); }
  else if (k === 'help') { const p = cur.pm.get(e[1]); if (p) { view.help(e[1]); helps.set(e[1], performance.now()); snd.play('help', { ...(e[1] === myId ? {} : { x: p[2], y: p[3], h: 44 }), r: [0.84, 0.96, 0.78, 1.05, 0.9][e[1] % 5], key: e[1] }); if (e[1] !== myId) feed.push({ m: `${p[1]} needs help!`, at: performance.now() }); } }
  else if (k === 'core') { view.quake(CORE.x, CORE.y, 0.3); snd.play('core', CORE); }
  else if (k === 'hit') {
    view.puff(e[2], e[3], e[6]); const at = { x: e[2], y: e[3], h: e[6] }; snd.play(e[4] ? 'skull' : 'flesh', at); if (!e[5]) snd.play('zhurt', at);
    if (e[1] === myId) { mark = 1; $('mark').style.setProperty('--c', e[5] ? '#ff4a38' : e[4] ? '#ffd84a' : '#fff'); snd.tick(e[5] > 0, e[4] > 0); }
  } else if (k === 'bite') { snd.play('chomp', { x: e[2], y: e[3], h: 38 }); if (e[1] === myId) { bite = 1; biteAt = [e[2], e[3]]; snd.play('hurt'); } }
}

// ---------- sound ----------
if (view) view.gun.sound = (k) => { // the gun animation tells us when parts move
  const g = view.gun.gun; if (k === 'shell') snd.play('shell'); else if (g === 2) snd.play('pump'); else snd.play(`${GUN_SOUND[g]}_${k}`);
};

// ---------- input ----------
const MODES = { KeyQ: 'wall', KeyE: 'gun', KeyF: 'cannon', KeyX: 'sell' };
const setMode = (m) => { mode = mode === m ? null : m; hud(); };
addEventListener('keydown', (e) => {
  if (!me || e.metaKey || e.altKey) return;
  if (e.ctrlKey || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault(); // Ctrl is crouch: no save / bookmark / find dialogs
  keys[e.code] = true; if (e.repeat) return;
  if (MODES[e.code]) setMode(MODES[e.code]);
  else if (/^Digit[1-9]$/.test(e.code)) { const i = +e.code[5] - 1; if (i < GUNS.length) pickGun(i); else pickNade(i - GUNS.length); }
  else if (e.code === 'KeyR') send({ t: 'reload' });
  else if (e.code === 'KeyG') send({ t: 'ready' });
  else if (e.code === 'KeyH') send({ t: 'help' });
  else if (e.code === 'KeyT') toss();
  else if (e.code === 'KeyV') voice.press(true);
  else if (e.code === 'KeyM') snd.mute();
  else if (e.code === 'Escape') { mode = null; hud(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'KeyV') voice.press(false); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = mouse.aim = false; voice.key = false; });
// Ctrl+W closes the tab and pages can't block it, so at least make the browser ask first
addEventListener('beforeunload', (e) => { if (ws && me) { e.preventDefault(); e.returnValue = ''; } });

// mouse look
sens = +store.get('zh-sens') || 1; $('sens').value = sens; snd.volume = +(store.get('zh-vol') ?? 0.8); $('vol').value = snd.volume; $('vol').oninput = (e) => { snd.setVolume(+e.target.value); store.set('zh-vol', e.target.value); };
voice.mode = store.get('zh-mic') || 'ptt'; $('mic').value = voice.mode; $('mic').onchange = (e) => { store.set('zh-mic', e.target.value); voice.setMode(e.target.value); };
voice.volume = +(store.get('zh-voice') ?? 1); $('voice').value = voice.volume; $('voice').oninput = (e) => { voice.setVolume(+e.target.value); store.set('zh-voice', e.target.value); };
$('sens').oninput = (e) => { sens = +e.target.value; store.set('zh-sens', sens); };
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
let tossed = 0, nade = 0; // nade = which throwable T throws
const pickNade = (i) => { if (NADES[i]) { nade = i; hud(); } };
function toss() {
  const p = cur.pm.get(myId), now = performance.now(); if (!locked() || !p || p[7] || cur.ph === 'over' || now - tossed < THROW.wait * 1000) return;
  if (!priv.nades[nade] && p[8] < NADES[nade].cost) return; tossed = now; mode = null; send({ t: 'nade', a: look.a, v: look.v, i: nade }); view.gun.toss(nade); if (nade !== 1) snd.play('pin'); hud(); snd.play('toss', { delay: 0.12 });
}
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
    const g = GUNS[mine[6]]; gunCd += 1 / g.rate; ammoShown--; view.fire(mine[6]); snd.play(GUN_SOUND[mine[6]]); if (mine[6] === 2) snd.play('hull', { delay: 0.75 }); else snd.play('casing', { delay: 0.45 + Math.random() * 0.15 }); if (g.spread) look.v = Math.min(1.45, look.v + 0.03); // only the shotgun kicks your aim up
  }
  mouse.clicked = false; prev = { ...me }; stance = k;
  if (alive) { const fall = me.vz; S.movePlayer(me, k, look.a, world); if (fall < -120 && me.vz === 0) { land = 1; snd.play('land'); } else if (fall === 0 && me.vz > 100) snd.foot(me.x, me.y, 1.2, false); pending.push(i); if (pending.length > 60) pending.shift(); } else pending = [];
  send(i);
}
const beeps = new Map(); // last beep per decoy
const heard = new Map(); // last shot heard per teammate
let stance = 0, land = 0, stand = PLAYER.eye, feet = 0; // land = landing dip, stand = eye height above the feet, feet = smoothed foot height

// ---------- HUD ----------
const buttons = [];
function addButton(key, name, cost, click, state) { const b = document.createElement('button'); b.tabIndex = -1; b.onclick = click; b.innerHTML = `<kbd>${key}</kbd>${name}<small></small>`; $('bars').append(b); buttons.push({ b, cost, state, sm: b.lastChild }); }
GUNS.forEach((g, i) => addButton(i + 1, g.name, g.cost, () => pickGun(i), (p) => ({ on: !mode && p[6] === i, owned: priv.guns[i] })));
{ const d = document.createElement('div'); d.className = 'gap'; $('bars').append(d); }
for (const k in BUILDS) addButton(BUILDS[k].key, BUILDS[k].name, BUILDS[k].cost, () => setMode(k), () => ({ on: mode === k }));
addButton('X', 'Sell', 0, () => setMode('sell'), () => ({ on: mode === 'sell', note: '70% back' }));
{ const d = document.createElement('div'); d.className = 'gap'; $('bars').append(d); }
NADES.forEach((n, i) => addButton(i + 1 + GUNS.length, n.name, n.cost, () => pickNade(i), () => ({ on: nade === i, owned: priv.nades[i] > 0, note: priv.nades[i] > 0 ? 'x' + priv.nades[i] : '' })));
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
  text($('help'), mode === 'sell' ? 'Look at a building and click to sell it. Right click to cancel' : mode ? 'Look at the ground and click to place. Right click to cancel' : prep ? 'Q, E, F to build, 1-5 to buy guns, 6-9 to pick what T throws. Press G when ready' : '');
  for (const x of buttons) { const s = x.state(p); x.b.className = (s.on ? 'on' : '') + (!s.owned && p[8] < x.cost ? ' poor' : ''); text(x.sm, s.note || (s.owned ? 'owned' : '$' + x.cost)); }
  const t = $('team'); t.textContent = '';
  for (const q of cur.p) { const r = t.insertRow(); for (const v of [q[1] + (prep && q[10] ? ' ✓' : '') + (voice.isTalking(q[0]) || (q[0] === myId && voice.live) ? ' 🔊' : ''), q[7] ? 'down' : q[5] + ' hp', '$' + q[8], q[9] + ' kills']) r.insertCell().textContent = v; r.cells[0].style.color = View.color(q[0]); }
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
  const scene = { now, dt, x: CORE.x, y: CORE.y, a: now / 9000, v: -0.25, eye: 150, menu: !me, wave: !!cur && cur.ph === 'wave', zombies: [], players: [], nades: [], fires: [], builds, ghost: null };
  if (me && cur) {
    const f = acc / DT; scene.x = prev.x + (me.x - prev.x) * f; scene.y = prev.y + (me.y - prev.y) * f; scene.a = look.a; scene.v = look.v;
    // blend the two snapshots around render time
    const rt = viewTime(); let A = snaps[0], B = A; for (const s of snaps) { if (s.time <= rt) { A = s; B = s; } else { B = s; break; } }
    const q = B.time > A.time ? Math.max(0, Math.min(1, (rt - A.time) / (B.time - A.time))) : 0;
    for (const a of A.z) { const b = B.zm.get(a[0]); if (b) scene.zombies.push({ id: a[0], type: a[1], x: a[2] + (b[2] - a[2]) * q, y: a[3] + (b[3] - a[3]) * q, dx: b[2] - a[2], dy: b[3] - a[3], hp: b[4], st: b[5] }); }
    for (const f of cur.f) scene.fires.push({ id: f[0], x: f[1], y: f[2], left: f[3] });
    for (const b of B.n) { const a = A.nm.get(b[0]) || b; scene.nades.push({ id: b[0], k: b[4], x: a[1] + (b[1] - a[1]) * q, y: a[2] + (b[2] - a[2]) * q, z: a[3] + (b[3] - a[3]) * q }); }
    for (const b of B.p) {
      if (b[0] === myId) continue; const a = A.pm.get(b[0]) || b, k = Math.hypot(b[2] - a[2], b[3] - a[3]) > 100 ? 1 : q;
      scene.players.push({ id: b[0], name: b[1], x: a[2] + (b[2] - a[2]) * k, y: a[3] + (b[3] - a[3]) * k, z: a[13] + (b[13] - a[13]) * k, a: mixAngle(a[4], b[4], q), hp: b[5], gun: b[6], dead: b[7], low: b[11], reloading: b[12] });
    }
    for (const n of scene.nades) if (n.k === 3 && now - (beeps.get(n.id) ?? -1e9) > 420) { beeps.set(n.id, now); snd.beep(n.x, n.y, 1); } if (beeps.size > 50) beeps.clear();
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
    scene.core = CORE; snd.frame(scene, { speed: Math.hypot(me.vx, me.vy), air: me.vz !== 0, hp: mine ? mine[5] : 100, dead: !mine || !!mine[7] }); voice.frame(scene.players); for (const p of scene.players) p.talking = voice.isTalking(p.id); $('talk').hidden = !voice.live; drawRadar(scene);
    mark = Math.max(0, mark - dt * 5); pain = Math.max(0, pain - dt * 2); bite = Math.max(0, bite - dt * 1.2);
    $('mark').style.opacity = mark; $('pain').style.opacity = Math.max(pain * 0.7, mine && mine[5] < 35 ? 0.45 : 0);
    $('bite').style.opacity = bite; if (bite > 0) $('bite').style.transform = `rotate(${Math.atan2(biteAt[1] - me.y, biteAt[0] - me.x) - look.a}rad)`;
  }
  view.draw(scene);
}
window.ZH = { view, snd, voice, look, free: false, get me() { return me; }, get cur() { return cur; }, get myId() { return myId; }, get builds() { return builds; }, get eye() { return eye; }, get offset() { return offset; } }; // for poking around in the console; free = play without mouse lock (tests)
if (view) requestAnimationFrame(frame);
refresh();
