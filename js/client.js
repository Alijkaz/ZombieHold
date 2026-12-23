import { View } from './view.js';
import { Sound, GUN_SOUND } from './sound.js';
import { Voice } from './voice.js';
import { Wheel, GUN_ICONS, NADE_ICONS, BUILD_ICONS, drawCompass } from './hud.js';
const S = window.S;
const { T, W, H, DT, PLAYER, CORE, SHOP, FIX, GUNS, BUILDS, NADES, THROW } = S;
const $ = (id) => document.getElementById(id), cv = $('c');
let view = null;
try { view = new View(cv); } catch (e) { console.error(e); $('err').textContent = 'Could not start 3D graphics. Turn on hardware acceleration (WebGL) in your browser and reload.'; $('new').disabled = true; }
const DELAY = 130; // others are drawn this many ms in the past, so there are always two snapshots to blend

let ws = null, myId = 0, snaps = [], cur = null, offset = null;
let me = null, prev = null, seq = 0, pending = [], priv = null;       // my predicted position + inputs the server hasn't confirmed
let builds = new Map(), mode = null, feed = [], acc = 0, last = performance.now();
const keys = {}, mouse = { down: false, clicked: false, aim: false };
const look = { a: -Math.PI / 2, v: 0 };                              // yaw (same angle the server uses) and pitch
let eye = PLAYER.eye, gunCd = 0, ammoShown = 0, hpWas = 100, pain = 0, mark = 0, bite = 0, biteAt = null, sens = 1, shopping = false, soft = false, pausedAt = 0; // shopping = the shop menu is open, soft = playing while the browser hasn't given us the mouse (yet)
const locked = () => !shopping && (document.pointerLockElement === cv || soft || !!window.ZH.free);
const note = (m) => { feed.push({ m, at: performance.now() }); if (feed.length > 6) feed.shift(); };
const solid = (x, y) => { if (S.mapSolid(x, y) || (cur && cur.ph === 'prep' && S.shopTile(x, y))) return true; const b = builds.get(y * W + x); return !!b && BUILDS[b.k].solid; };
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
    voice.stop(); voice.clear(); if (document.pointerLockElement) document.exitPointerLock(); $('pause').hidden = $('shop').hidden = true; shopping = soft = false; closeWheel(true); cashWas = null; squad.clear(); $('squad').textContent = ''; ws = null; cur = me = prev = priv = null; snaps = []; pending = []; builds.clear(); mode = null; offset = null; if (view) view.clear();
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
    myId = m.id; $('menu').hidden = true; $('hud').hidden = false; page('settings', false); pausedAt = performance.now(); $('err').textContent = ''; document.activeElement.blur(); $('pause').hidden = locked(); voice.resume();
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
    if (snaps.length > 1) { // hear things being built, picked up and chewed on
      const at = (i) => ({ x: ((i % W) + 0.5) * T, y: (Math.floor(i / W) + 0.5) * T, h: 15 });
      for (const [i, b] of builds) { const o = old.get(i); if (!o) snd.play(b.k === 'wall' ? 'hammer' : 'metal', at(i)); else if (b.hp > o.hp) { if (now - (hammered.get(i) ?? -1e9) > 330) { hammered.set(i, now); snd.play('hammer', at(i)); } } else if (b.hp < o.hp) snd.play(b.k === 'wall' ? 'wood' : 'metal', { ...at(i), key: i }); }
      for (const [i, b] of old) if (!builds.has(i) && b.hp > BUILDS[b.k].hp * 0.4) snd.play('metal', { ...at(i), r: 0.8 });
    }
  }
  if (snaps.length > 1) {
    const was = snaps[snaps.length - 2]; if (was.ph !== m.ph) { if (m.ph === 'wave') snd.play('siren'); else if (m.ph === 'prep' && was.ph === 'wave') snd.play('cash'); else if (m.ph === 'over') snd.play('boom'); }
    for (const p of m.p) { const q = was.pm.get(p[0]); if (q && p[7] && !q[7]) snd.play('down', p[0] === myId ? {} : { x: p[2], y: p[3], key: p[0] }); }
    if (was.ph === 'prep' && was.pm.has(myId) && m.pm.get(myId)[8] !== was.pm.get(myId)[8]) snd.play('cash'); // bought or sold something
    if (m.ph !== 'prep') closeShop();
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
const MODES = { KeyX: 'take', KeyZ: 'fix' };
// hold Q or E: a wheel of what you carry. A quick tap skips the wheel
const wheel = new Wheel($('wheel')); let wheelKey = '', lastBuild = 'wall';
const BUILD_LIST = [...Object.keys(BUILDS), 'fix', 'take'];
function openWheel(code) {
  const p = cur.pm.get(myId); if (!locked() || !p || p[7] || wheel.isOpen) return; wheelKey = code; mouse.down = mouse.clicked = mouse.aim = false;
  if (code === 'KeyQ') wheel.open('Build', BUILD_LIST.map((k) => { const d = BUILDS[k]; return d ? { name: d.name, info: priv.stock[k] ? d.info : 'Buy it at the shop between waves', icon: BUILD_ICONS[k], note: 'x' + priv.stock[k], none: !priv.stock[k] } : k === 'fix' ? { name: 'Repair', info: 'Hold click on a damaged building', icon: BUILD_ICONS.fix, note: 'Repair' } : { name: 'Pick up', info: 'Take an undamaged building back', icon: BUILD_ICONS.take, note: 'Pick up' }; }), BUILD_LIST.indexOf(mode));
  else wheel.open('Equipment', NADES.map((d, i) => ({ name: d.name, info: priv.nades[i] ? d.info : 'Buy it at the shop between waves', icon: NADE_ICONS[i], note: 'x' + priv.nades[i], none: !priv.nades[i] })), nade);
}
function closeWheel(cancel) {
  if (!wheel.isOpen) return; const quick = performance.now() - wheel.at < 220, build = wheelKey === 'KeyQ', i = wheel.close(); if (cancel || !me) return;
  if (i >= 0) { if (!build) pickNade(i); else if (mode !== BUILD_LIST[i]) setMode(BUILD_LIST[i]); }
  else if (quick && build) { if (mode) { mode = null; hud(); } else setMode(quickBuild()); }
  else if (quick && nextNade() >= 0) pickNade(nextNade());
}
const setMode = (m) => {
  if (BUILDS[m] && !priv.stock[m]) { note(`You have no ${BUILDS[m].name.toLowerCase()}. The shop sells them between waves`); hud(); return; }
  mode = mode === m ? null : m; if (BUILDS[mode]) lastBuild = mode; hud();
};
addEventListener('keydown', (e) => {
  if (!me || e.metaKey || e.altKey) return;
  if (shopping) { if (e.code === 'KeyB' || e.code === 'Escape') { if (!e.repeat) closeShop(); return; } if (!['KeyT', 'KeyH', 'KeyM', 'KeyV'].includes(e.code)) return; }
  if (!$('pause').hidden) { if (e.code === 'Escape' && !e.repeat && performance.now() - pausedAt > 200) { if ($('settings').hidden) resume(); else page('settings', false); } return; }
  if (e.code === 'Escape') { if (!e.repeat) pause(); return; }
  if (soft && !e.repeat) lock();
  if (e.ctrlKey || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault(); // Ctrl is crouch: no save / bookmark / find dialogs
  keys[e.code] = true; if (e.repeat) return;
  if (e.code === 'KeyQ' || e.code === 'KeyE') openWheel(e.code);
  else if (MODES[e.code]) setMode(MODES[e.code]);
  else if (/^Digit[1-9]$/.test(e.code)) { const i = +e.code[5] - 1; if (i < GUNS.length) pickGun(i); else pickNade(i - GUNS.length); }
  else if (e.code === 'KeyR') send({ t: 'reload' });
  else if (e.code === 'KeyT') send({ t: 'ready' });
  else if (e.code === 'KeyH') send({ t: 'help' });
  else if (e.code === 'KeyG') toss();
  else if (e.code === 'KeyB') openShop();
  else if (e.code === 'KeyV') voice.press(true);
  else if (e.code === 'KeyM') snd.mute();
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === wheelKey) closeWheel(); if (e.code === 'KeyV') voice.press(false); });
addEventListener('blur', () => { closeWheel(true); if (soft) pause(); for (const k in keys) keys[k] = false; mouse.down = mouse.aim = false; voice.key = false; });
// Ctrl+W closes the tab and pages can't block it, so at least make the browser ask first
addEventListener('beforeunload', (e) => { if (ws && me) { e.preventDefault(); e.returnValue = ''; } });

// mouse look
sens = +store.get('zh-sens') || 1; $('sens').value = sens; snd.volume = +(store.get('zh-vol') ?? 0.8); $('vol').value = snd.volume; $('vol').oninput = (e) => { snd.setVolume(+e.target.value); store.set('zh-vol', e.target.value); };
voice.mode = store.get('zh-mic') || 'ptt'; $('mic').value = voice.mode; $('mic').onchange = (e) => { store.set('zh-mic', e.target.value); voice.setMode(e.target.value); };
voice.volume = +(store.get('zh-voice') ?? 1); $('voice').value = voice.volume; $('voice').oninput = (e) => { voice.setVolume(+e.target.value); store.set('zh-voice', e.target.value); };
$('sens').oninput = (e) => { sens = +e.target.value; store.set('zh-sens', sens); };
function lock() { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
// Back to the game. After Esc, Chrome only hands the mouse back about a second later and only after a click or key press. Until then we
// play on without the lock (soft) and ask again on every click and key.
function resume() { soft = true; $('pause').hidden = true; document.activeElement.blur(); lock(); }
function pause() {
  if (!me || !$('pause').hidden) return; soft = false; mode = null; closeWheel(true); mouse.down = mouse.clicked = mouse.aim = false; pausedAt = performance.now(); page('settings', false); $('pause').hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
function page(id, on) { $('settings').hidden = !on; $('pausemain').hidden = on; }
$('opensettings').onclick = () => page('settings', true); $('closesettings').onclick = () => page('settings', false);
$('resume').onclick = resume; cv.onclick = () => { if (me && document.pointerLockElement !== cv && !shopping) lock(); };
const hudSize = (v) => $('hud').style.setProperty('--size', v); $('hudsize').value = store.get('zh-hud') || 1; hudSize($('hudsize').value); $('hudsize').oninput = (e) => { hudSize(e.target.value); store.set('zh-hud', e.target.value); };
$('full').onclick = async () => { // in fullscreen Chrome can also hand us Ctrl+W (needs https or localhost)
  try { await document.documentElement.requestFullscreen(); if (navigator.keyboard && navigator.keyboard.lock) await navigator.keyboard.lock(['Escape', 'ControlLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyQ', 'KeyE', 'KeyF', 'KeyR']); } catch (e) {}
  resume();
};
// Chrome refuses to lock again for about a second after Esc: try once more by itself
let relock = 0; document.addEventListener('pointerlockerror', () => { if (me && performance.now() - relock > 4000) { relock = performance.now(); setTimeout(lock, 1100); } });
document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === cv; if (on) { soft = false; $('pause').hidden = true; } else { mouse.down = mouse.clicked = mouse.aim = false; closeWheel(true); if (!shopping && !soft) pause(); } });
addEventListener('mousemove', (e) => {
  if (!(document.pointerLockElement === cv || (soft && !shopping)) || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // some browsers send a huge jump now and then
  if (wheel.isOpen) { wheel.move(e.movementX, e.movementY); return; }
  const k = 0.0022 * sens * (view.fov / view.baseFov); look.a += e.movementX * k; look.v = Math.max(-1.45, Math.min(1.45, look.v - e.movementY * k));
});
addEventListener('mousedown', (e) => {
  if (!me || !locked()) return; if (soft) lock();
  if (wheel.isOpen) { closeWheel(e.button !== 0); return; }
  if (e.button === 0) { mouse.down = mouse.clicked = true; lastTile = -1; } else if (e.button === 2) { if (mode) { mode = null; hud(); } else mouse.aim = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; else if (e.button === 2) mouse.aim = false; });
addEventListener('wheel', (e) => { // next / previous gun I own
  if (!me || !locked() || !priv) return; const n = GUNS.length, d = e.deltaY > 0 ? 1 : -1; let i = cur.pm.get(myId)[6];
  for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (priv.guns[i]) { pickGun(i); return; } }
}, { passive: true });
addEventListener('contextmenu', (e) => e.preventDefault());
let tossed = 0, nade = 0; // nade = which throwable G throws
const pickNade = (i) => { if (!NADES[i]) return; if (priv.nades[i]) nade = i; else note(`You have no ${NADES[i].name.toLowerCase()}. The shop sells them between waves`); hud(); };
function toss() {
  const p = cur.pm.get(myId), now = performance.now(); if (!locked() || !p || p[7] || cur.ph === 'over' || now - tossed < THROW.wait * 1000) return;
  if (!priv.nades[nade]) { note(`You have no ${NADES[nade].name.toLowerCase()} left`); hud(); return; } tossed = now; mode = null; send({ t: 'nade', a: look.a, v: look.v, i: nade }); view.gun.toss(nade); if (nade !== 1) snd.play('pin'); hud(); snd.play('toss', { delay: 0.12 });
}
function pickGun(i) { if (GUNS[i] && !priv.guns[i]) { note(`You don't own the ${GUNS[i].name.toLowerCase()}. The shop sells it between waves`); hud(); } else if (GUNS[i]) { mode = null; gunsAt = performance.now(); send({ t: 'gun', i }); hud(); } }
let gunsAt = -1e9; // when I last switched: the list of my guns shows for a moment
// ground point under the crosshair, kept within building range
function groundAim() {
  const d = Math.min(PLAYER.buildRange - 30, look.v < -0.02 ? eye / Math.tan(-look.v) : 1e9); return { x: me.x + Math.cos(look.a) * d, y: me.y + Math.sin(look.a) * d };
}
let lastTile = -1; const hammered = new Map(); // last hammer blow heard per building
// the tile a mode works on. Picking up and repairing find the building you look at even when the ground behind it is under the crosshair
function aimTile() {
  const m = groundAim(), x = Math.floor(m.x / T), y = Math.floor(m.y / T); if (BUILDS[mode]) return [x, y];
  const d = Math.hypot(m.x - me.x, m.y - me.y); for (let q = d; q > 0; q -= 8) { const i = Math.floor((me.x + Math.cos(look.a) * q) / T), j = Math.floor((me.y + Math.sin(look.a) * q) / T); if (builds.has(j * W + i)) return [i, j]; }
  return [x, y];
}
const damaged = (b) => b.hp < BUILDS[b.k].hp;

const viewTime = () => performance.now() - offset - DELAY; // server time of what's on screen
function step() { // one fixed 30 Hz input step: predict locally, tell the server
  const on = locked(), mine = cur.pm.get(myId), alive = mine && !mine[7], fire = on && !mode && !wheel.isOpen && (mouse.down || mouse.clicked) ? 1 : 0;
  let k = !on ? 0 : (keys.KeyW || keys.ArrowUp ? 1 : 0) | (keys.KeyS || keys.ArrowDown ? 2 : 0) | (keys.KeyA || keys.ArrowLeft ? 4 : 0) | (keys.KeyD || keys.ArrowRight ? 8 : 0);
  if (on && (keys.ControlLeft || keys.ControlRight || keys.KeyC)) k |= 32; else if ((keys.ShiftLeft || keys.ShiftRight) && k & 1 && !(k & 2) && !fire && !mouse.aim) k |= 16;
  if (on && keys.Space) k |= 64;
  const i = { t: 'i', s: ++seq, k, a: look.a, v: look.v, f: fire, rt: Math.round(viewTime()) };
  if (on && alive && mode && (mouse.down || mouse.clicked)) { // hold and sweep to place a row
    const [x, y] = aimTile();
    if (mode === 'fix') { if (seq % 3 === 0 || mouse.clicked) send({ t: 'fix', x, y }); } // hold to keep repairing
    else if (y * W + x !== lastTile) { lastTile = y * W + x; send(mode === 'take' ? { t: 'take', x, y } : { t: 'build', k: mode, x, y }); }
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
const slot = (to, key, icon) => { const d = document.createElement('div'); d.innerHTML = `${key ? `<kbd>${key}</kbd>` : ''}${icon}<b></b>`; to.append(d); return d; };
const gunSlots = GUNS.map((g, i) => { const d = slot($('guns'), i + 1, GUN_ICONS[i]); d.lastChild.textContent = g.name; return d; });
// three slots for what the keys do right now: Q places this building, G throws this, E switches to that
const gear = ['Q', 'G', 'E'].map((k) => slot($('gear'), k, '<i></i>'));
function setGear(i, icon, n) { const d = gear[i], at = d.children[1]; if (d.icon !== icon) { d.icon = icon; at.innerHTML = icon; } text(d.lastChild, n); isOn(d, 'none', !n); }
const quickBuild = () => (priv.stock[lastBuild] ? lastBuild : Object.keys(BUILDS).find((k) => priv.stock[k]) || lastBuild);
const nextNade = () => { for (let k = 1; k < NADES.length; k++) { const j = (nade + k) % NADES.length; if (priv.nades[j]) return j; } return -1; };
const isOn = (el, c, on) => { if (el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); };
let cashWas = null, gain = 0, gainAt = -1e9, gunShown = -1; const squad = new Map(); // squad = one row per teammate
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };

// ---------- shop ----------
const atShop = () => !!cur && cur.ph === 'prep' && !!me && Math.hypot(me.x - SHOP.x, me.y - SHOP.y) <= SHOP.range;
function openShop() {
  if (shopping || !locked()) return;
  if (!atShop()) { note(cur.ph === 'prep' ? 'Go to the shopkeeper to buy things' : 'The shop opens when the wave is over'); hud(); return; }
  shopping = true; soft = false; mode = null; closeWheel(true); mouse.down = mouse.clicked = mouse.aim = false; $('shop').hidden = false; if (document.pointerLockElement) document.exitPointerLock(); hud(); $('shopbox').focus();
}
function closeShop() {
  if (!shopping) return; shopping = false; $('shop').hidden = true; if (window.ZH.free) return;
  resume();
}
$('shopdone').onclick = closeShop; $('shop').onclick = (e) => { if (e.target === $('shop')) closeShop(); };
const goods = []; // state gives { have: text, full: can't hold more }
function addGoods(title, items) {
  const box = document.createElement('section'), h = document.createElement('h3'); h.textContent = title; box.append(h); $('goods').append(box);
  for (const { d, buy, sell, state } of items) {
    const row = document.createElement('div'), el = (tag, c, t, to = row) => { const e = document.createElement(tag); e.className = c; e.textContent = t; to.append(e); return e; }; row.className = 'item'; box.append(row);
    const label = el('div', 'what', ''); el('b', '', d.name, label); el('span', '', d.info, label); const have = el('span', 'have', ''), acts = el('div', 'acts', '');
    const btn = (t, name, cost, click) => { const b = el('button', cost ? 'buy' : '', t, acts); b.type = 'button'; b.setAttribute('aria-label', `${name} ${d.name}`); b.onclick = click; return { b, t, cost }; };
    const back = sell && btn(`Sell $${Math.round(d.cost * SHOP.refund)}`, 'Sell', 0, sell);
    goods.push({ have, state, back, buys: [btn('Buy $' + d.cost, 'Buy', d.cost, () => buy(1)), ...(d.bulk ? [btn(`${d.bulk} for $${d.cost * d.bulk}`, `Buy ${d.bulk}`, d.cost * d.bulk, () => buy(d.bulk))] : [])] });
  }
}
addGoods('Guns', GUNS.map((d, k) => ({ d, buy: () => send({ t: 'buy', c: 'gun', k }), state: () => ({ have: priv.guns[k] ? 'Owned' : '', full: priv.guns[k] }) })).filter((g) => g.d.cost));
addGoods('Buildings', Object.keys(BUILDS).map((k) => ({ d: BUILDS[k], buy: (n) => send({ t: 'buy', c: 'build', k, n }), sell: () => send({ t: 'sell', k }), state: () => ({ have: `You have ${priv.stock[k]}`, full: priv.stock[k] >= SHOP.stack, none: !priv.stock[k] }) })));
addGoods('Throwables', NADES.map((d, k) => ({ d, buy: (n) => send({ t: 'buy', c: 'nade', k, n }), state: () => ({ have: `You have ${priv.nades[k]}`, full: priv.nades[k] >= SHOP.nades }) })));
function shopHud(cash) {
  text($('shopcash'), '$' + cash); text($('shoptime'), `Next wave in ${cur.tm}s`);
  for (const g of goods) { const s = g.state(); text(g.have, s.have); for (const x of g.buys) x.b.disabled = s.full || cash < x.cost; if (g.back) g.back.b.disabled = s.none; }
}

function hud() {
  if (!cur || !priv) return; const p = cur.pm.get(myId); if (!p) return;
  if (BUILDS[mode] && !priv.stock[mode]) mode = null; // placed the last one
  if (shopping) shopHud(p[8]); $('prompt').hidden = shopping || !atShop();
  ammoShown = priv.ammo; if (p[5] < hpWas) pain = 1; hpWas = p[5];
  const now = performance.now(), prep = cur.ph === 'prep', ready = cur.p.filter((q) => q[10]).length, g = GUNS[p[6]], dead = !!p[7];
  // match
  text($('wave'), cur.ph === 'over' ? 'Generator destroyed' : `Wave ${cur.w}`);
  text($('sub'), prep ? `Starts in ${cur.tm}s` : cur.ph === 'wave' ? `${cur.left} left` : `New game in ${cur.tm}s`);
  $('core').style.width = (cur.core / CORE.hp) * 100 + '%'; isOn($('core'), 'low', cur.core < CORE.hp * 0.35);
  text($('big'), cur.ph === 'over' ? `You held until wave ${cur.w}` : dead ? `Back in ${p[7]}` : '');
  // me and my squad
  text($('myname2'), p[1] + (voice.live ? ' 🔊' : '') + (prep && p[10] ? ' ✓' : '')); $('myname2').style.color = View.color(myId); text($('cash'), '$' + p[8]); text($('hpnum'), p[5]); $('hp').firstChild.style.width = p[5] + '%'; isOn($('hp'), 'low', p[5] < 35);
  for (const q of cur.p) {
    if (q[0] === myId) continue; let r = squad.get(q[0]); if (!r) { r = document.createElement('div'); r.innerHTML = '<span></span><i class="bar"><i></i></i>'; r.firstChild.style.color = View.color(q[0]); $('squad').append(r); squad.set(q[0], r); }
    text(r.firstChild, q[1] + (voice.isTalking(q[0]) ? ' 🔊' : '') + (q[7] ? ' (down)' : prep && q[10] ? ' ✓' : '')); r.lastChild.firstChild.style.width = q[5] + '%'; isOn(r, 'down', q[7]);
  }
  for (const [id, r] of squad) if (!cur.pm.has(id)) { r.remove(); squad.delete(id); }
  if (keys.Tab) { const t = $('board').tBodies[0]; t.textContent = ''; for (const q of [...cur.p].sort((a, b) => b[9] - a[9])) { const r = t.insertRow(); for (const v of [q[1], q[9], '$' + q[8], q[7] ? 'Down' : q[5], prep ? (q[10] ? 'Ready' : 'Not ready') : GUNS[q[6]].name]) r.insertCell().textContent = v; r.cells[0].style.color = View.color(q[0]); } }
  // weapon and equipment
  if (gunShown !== p[6]) { if (gunShown >= 0) gunsAt = now; gunShown = p[6]; $('gunicon').innerHTML = GUN_ICONS[p[6]]; }
  text($('gunname'), g.name); text($('ammo'), priv.ammo); text($('mag'), g.mag); isOn($('ammo'), 'low', priv.ammo <= g.mag * 0.25); $('load').style.width = (priv.rl ? 1 - priv.rl / g.reload : priv.ammo / g.mag) * 100 + '%'; isOn($('weapon'), 'loading', priv.rl > 0);
  isOn($('guns'), 'show', now - gunsAt < 2200); gunSlots.forEach((d, i) => { d.hidden = !priv.guns[i]; isOn(d, 'on', i === p[6]); });
  if (!priv.nades[nade]) { const i = priv.nades.findIndex((n) => n > 0); if (i >= 0) nade = i; } // out of these: take the next kind
  const qb = quickBuild(), nn = nextNade(); setGear(0, BUILD_ICONS[qb], priv.stock[qb]); isOn(gear[0], 'on', !!mode); setGear(1, NADE_ICONS[nade], priv.nades[nade]); gear[2].hidden = nn < 0; if (nn >= 0) setGear(2, NADE_ICONS[nn], priv.nades[nn]);
  // hints
  const low = !dead && !mode && !priv.rl && priv.ammo <= g.mag * 0.25; $('prompt').hidden = shopping || wheel.isOpen || !(atShop() || low); if (atShop()) { text($('pkey'), 'B'); text($('ptext'), 'Open shop'); } else { text($('pkey'), 'R'); text($('ptext'), 'Reload'); }
  text($('help'), mode === 'fix' ? 'Hold click on a damaged building close to you. Right click to cancel' : mode === 'take' ? 'Click an undamaged building to pick it up. Right click to cancel' : mode ? `${BUILDS[mode].name}: click to place, ${priv.stock[mode]} left. Right click to cancel` : prep ? `Buy at the shop now, it closes during the wave. Press T when ready (${ready}/${cur.p.length})` : '');
  // money earned pops up next to the crosshair, adding up while you keep killing
  if (cashWas !== null && p[8] > cashWas && !prep) { gain = now - gainAt < 1200 ? gain + p[8] - cashWas : p[8] - cashWas; gainAt = now; text($('gain'), '+$' + gain); } cashWas = p[8]; isOn($('gain'), 'show', now - gainAt < 1200 && !wheel.isOpen);
  feed = feed.filter((f) => now - f.at < 7000); text($('feed'), feed.map((f) => f.m).join('\n'));
}

// ---------- radar: whatever way I look is up ----------
const compass = $('compass').getContext('2d'), radar = $('radar').getContext('2d'), rmap = document.createElement('canvas');
{ rmap.width = W * 8; rmap.height = H * 8; const g = rmap.getContext('2d'); g.fillStyle = '#26301f'; g.fillRect(0, 0, W * 8, H * 8); g.fillStyle = '#3b3a36'; g.fillRect(28 * 8, 0, 32, H * 8); g.fillRect(0, 18 * 8, W * 8, 32); g.fillRect(23 * 8, 16 * 8, 14 * 8, 64);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = S.map[y * W + x]; if (v) { g.fillStyle = ['', '#8b959a', '#7a4a3c', '#3f6a35', '#4fc3ff'][v]; g.fillRect(x * 8, y * 8, 8, 8); } } }
function drawRadar(s) {
  const c = radar, R = 180, k = R / 700; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#141a14'; c.fillRect(0, 0, 360, 360); c.save();
  c.translate(R, R); c.rotate(-look.a - Math.PI / 2); c.scale(k, k); c.translate(-s.x, -s.y); c.drawImage(rmap, 0, 0, W * T, H * T);
  c.fillStyle = '#ffb52e'; for (const i of builds.keys()) c.fillRect((i % W) * T + 5, Math.floor(i / W) * T + 5, 30, 30);
  const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  for (const z of s.zombies) dot(z.x, z.y, z.type === 2 ? 26 : 16, '#ff3b28'); for (const p of s.players) if (!p.me && !p.dead) dot(p.x, p.y, 20, View.color(p.id));
  for (const p of s.players) { const t = (s.now - (helps.get(p.id) ?? -1e9)) / 3000; if (t < 1 && !p.me) { c.strokeStyle = `rgba(255,216,74,${1 - t})`; c.lineWidth = 14; c.beginPath(); c.arc(p.x, p.y, 30 + ((t * 3) % 1) * 130, 0, 7); c.stroke(); } } // someone called for help
  if (cur.ph === 'prep') { const dx = SHOP.x - s.x, dy = SHOP.y - s.y, f = Math.min(1, 620 / (Math.hypot(dx, dy) || 1)); dot(s.x + dx * f, s.y + dy * f, 44, '#1b1204'); dot(s.x + dx * f, s.y + dy * f, 32, '#ffb52e'); } // the shop, kept on the edge when far away
  c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(R, R - 14); c.lineTo(R + 10, R + 10); c.lineTo(R, R + 5); c.lineTo(R - 10, R + 10); c.fill();
  const to = (x, y, col, t) => ({ a: Math.atan2(y - s.y, x - s.x), c: col, t }), marks = [to(CORE.x, CORE.y, '#4fc3ff', 'GEN')]; if (cur.ph === 'prep') marks.push(to(SHOP.x, SHOP.y, '#ffb52e', 'SHOP'));
  for (const p of s.players) if (!p.me && s.now - (helps.get(p.id) ?? -1e9) < 3000) marks.push(to(p.x, p.y, '#ff4a38', 'HELP')); drawCompass(compass, look.a, marks);
}

// ---------- frame ----------
const mixAngle = (a, b, q) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * q;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.2, (now - last) / 1000); last = now;
  if (me && cur) { acc += dt; while (acc >= DT) { acc -= DT; step(); } }
  const scene = { now, dt, x: CORE.x, y: CORE.y, a: now / 9000, v: -0.25, eye: 150, menu: !me, wave: !!cur && cur.ph === 'wave', shop: !!cur && cur.ph === 'prep', zombies: [], players: [], nades: [], fires: [], builds, ghost: null };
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
        const [tx, ty] = aimTile(), x = (tx + 0.5) * T, y = (ty + 0.5) * T, d = BUILDS[mode], has = builds.has(ty * W + tx);
        scene.ghost = { k: mode, x, y, range: d ? d.range || 0 : 0, ok: Math.hypot(x - me.x, y - me.y) <= (mode === 'fix' ? FIX.range : PLAYER.buildRange) && (d ? S.canBuild(tx, ty) && !has && priv.stock[mode] > 0 : has && damaged(builds.get(ty * W + tx)) === (mode === 'fix')) };
      }
      const g = GUNS[mine[6]]; $('cross').style.setProperty('--gap', Math.round(4 + (Math.tan(g.spread * (stance & 32 ? 0.5 : 1)) / Math.tan((view.fov * Math.PI) / 360)) * innerHeight / 2) + 'px'); $('cross').hidden = !!mine[7] || wheel.isOpen;
    }
    scene.core = CORE; snd.frame(scene, { speed: Math.hypot(me.vx, me.vy), air: me.vz !== 0, hp: mine ? mine[5] : 100, dead: !mine || !!mine[7] }); voice.frame(scene.players); for (const p of scene.players) p.talking = voice.isTalking(p.id); $('talk').hidden = !voice.live; drawRadar(scene);
    mark = Math.max(0, mark - dt * 5); pain = Math.max(0, pain - dt * 2); bite = Math.max(0, bite - dt * 1.2);
    $('board').hidden = !keys.Tab; $('mark').style.opacity = mark; $('pain').style.opacity = Math.max(pain * 0.7, mine && mine[5] < 35 ? 0.45 : 0);
    $('bite').style.opacity = bite; if (bite > 0) $('bite').style.transform = `rotate(${Math.atan2(biteAt[1] - me.y, biteAt[0] - me.x) - look.a}rad)`;
  }
  view.draw(scene);
}
window.ZH = { view, snd, voice, look, free: false, get me() { return me; }, get cur() { return cur; }, get shopping() { return shopping; }, get myId() { return myId; }, get builds() { return builds; }, get eye() { return eye; }, get offset() { return offset; } }; // for poking around in the console; free = play without mouse lock (tests)
if (view) requestAnimationFrame(frame);
refresh();
