import { View } from './view.js';
import { Sound, GUN_SOUND } from './sound.js';
import { Voice } from './voice.js';
import { Wheel, GUN_ICONS, DROP_ICONS, NADE_ICON, BUILD_ICONS, PART_ICONS, drawCompass } from './hud.js';
import { Touch, TOUCH_ICONS } from './touch.js';
import { STORY, lineAt } from './story.js';
const S = window.S;
const { T, W, H, DT, PLAYER, CORE, SHOP, LEVELS, FIX, GUNS, TUNE, PUNCH, BOX, DROP, DROPS, gunOf, BUILDS, buildHp, upCost, NADE, THROW } = S;
const $ = (id) => document.getElementById(id), cv = $('c');
let view = null;
try { view = new View(cv, matchMedia('(pointer: coarse)').matches); } catch (e) { console.error(e); $('err').textContent = 'Could not start 3D graphics. Turn on hardware acceleration (WebGL) in your browser and reload.'; $('new').disabled = true; }
const DELAY = 130; // others are drawn this many ms in the past, so there are always two snapshots to blend

let lv = 0, level = LEVELS[0], filmAt = 0, arrivedAt = -1e9; // the place we're in, when the film and when this place began
const shopNow = () => level.shops[cur.sh];
let ws = null, myId = 0, snaps = [], cur = null, offset = null;
let me = null, prev = null, seq = 0, pending = [], priv = null;       // my predicted position + inputs the server hasn't confirmed
let builds = new Map(), mode = null, feed = [], acc = 0, last = performance.now();
const keys = {}, mouse = { down: false, clicked: false, aim: false };
const look = { a: -Math.PI / 2, v: 0 };                              // yaw (same angle the server uses) and pitch
let eye = PLAYER.eye, gunCd = 0, ammoShown = 0, hpWas = 100, pain = 0, mark = 0, bite = 0, biteAt = null, sens = 1, shopping = false, soft = false, pausedAt = 0; // shopping = the shop menu is open, soft = playing while the browser hasn't given us the mouse (yet)
let typing = false; // the chat field is open
const locked = () => !shopping && (document.pointerLockElement === cv || soft || !!window.ZH.free);
const note = (m) => { feed.push({ m, at: performance.now() }); if (feed.length > 6) feed.shift(); };
const world = S.makeWorld(() => level, (x, y) => level.solid(x, y) || (!!cur && level.shopTile(cur.sh, x, y)), (x, y) => builds.get(y * W + x));
const snd = new Sound(), helps = new Map(); // helps = who shouted when, for the radar
const send = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };

const voice = new Voice(snd, (b) => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 30000) ws.send(b); }, (m) => feed.push({ m: touch.on ? m.replace('hold V', 'hold the talk button').replace('Esc menu', 'settings') : m, at: performance.now() }));

// ---------- network ----------
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
$('name').value = store.get('zh-name') || '';
const link = (id) => { const u = new URL(location.href); u.search = id ? '?server=' + id : ''; history.replaceState(null, '', u); }; // the address bar is the invite link
let laugh = false, partsKey = '', leaving = false, listed = [], target = null, invited = new URLSearchParams(location.search).get('server'), listKey = '';
// A lost connection keeps your place for a minute (HOLD in server.js). The key proves it's you, and survives a reload of this tab
let spot = null, retryUntil = 0, heardAt = 0; try { spot = JSON.parse(sessionStorage.getItem('zh-spot')); } catch (e) {}
const keep = (v) => { spot = v; try { if (v) sessionStorage.setItem('zh-spot', JSON.stringify(v)); else sessionStorage.removeItem('zh-spot'); } catch (e) {} };
function rejoin() { if (!ws && spot && performance.now() < retryUntil && !document.hidden) connect({ t: 'join', id: spot.id, key: spot.key }); }
function needName() { $('err').textContent = 'Enter your name first.'; $('name').focus(); }
function connect(hello) { // hello = join or create message
  if (!view) return; if (!hello.key) { retryUntil = 0; if (ws && !me) { ws.onclose = null; ws.close(); ws = null; } } if (ws) return;
  const name = $('name').value.trim(); if (!name && !hello.key) { needName(); return; } store.set('zh-name', name); $('err').textContent = hello.key ? 'Reconnecting...' : 'Connecting...'; leaving = false;
  const url = new URL('ws', location.href); url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'; url.search = ''; url.hash = '';
  const sock = (ws = new WebSocket(url)); heardAt = performance.now();
  ws.onopen = () => send({ ...hello, name }); laugh = !hello.key;
  ws.binaryType = 'arraybuffer'; ws.onmessage = (ev) => { if (ws !== sock) return; heardAt = performance.now(); if (typeof ev.data === 'string') onMessage(JSON.parse(ev.data)); else voice.receive(ev.data); };
  ws.onclose = (ev) => {
    if (ws !== sock) return; const was = !!me; touch.reset(); awake(false); closeChat(); $('chatlog').textContent = '';
    voice.stop(); voice.clear(); if (document.pointerLockElement) document.exitPointerLock(); $('pause').hidden = $('shop').hidden = true; shopping = soft = false; closeWheel(true); cashWas = null; squad.clear(); $('squad').textContent = ''; ws = null; cur = me = prev = priv = null; snaps = []; pending = []; builds.clear(); mode = null; offset = null; snd.engine(0, 0); snd.rain(0); $('story').hidden = true; $('fade').style.opacity = 0; document.body.classList.remove('film', 'playing'); if (view) { view.clear(); goTo(0); }
    $('menu').hidden = false; $('hud').hidden = true;
    if (leaving || ev.code === 4000 || ev.code === 4001) { if (hello.key && !leaving && ev.code === 4000 && spot) invited = spot.id; keep(null); retryUntil = 0; } else if (was && spot) retryUntil = performance.now() + 58000;
    const again = spot && performance.now() < retryUntil; $('err').textContent = leaving ? '' : ev.reason || (again ? 'Connection lost. Reconnecting...' : 'Connection lost. If your server is still listed, you can rejoin it.'); if (leaving) link('');
    if (again) setTimeout(rejoin, was ? 300 : 2000); else refresh();
  };
  if (!hello.key || snd.ac) snd.start(); if (!hello.key) { goFull(); lock(); }
}
// Phones freeze a page in the background and its connection dies without a word: notice that, and come back
const hangUp = () => { const s = ws; if (s) { s.onclose({ code: 1006, reason: '' }); s.onclose = null; s.close(); } };
setInterval(() => { if (ws && !document.hidden && performance.now() - heardAt > 6000) hangUp(); else rejoin(); }, 2000);
let hiddenAt = 0; document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = performance.now(); if (touch.on && snd.ac) snd.ac.suspend(); return; }
  if (snd.ac) snd.ac.resume(); if (ws && me) { awake(true); if (hiddenAt) heardAt = Math.max(heardAt, performance.now() - 4000); } if (spot && !ws) { retryUntil = Math.max(retryUntil, performance.now() + 5000); rejoin(); } // allow a few tries even if the minute went by while frozen
});
addEventListener('pointerup', () => { if (snd.ac && snd.ac.state !== 'running') snd.ac.resume(); }); // after a phone call the sound needs a touch to return
let lamp = null; async function awake(on) { // keep a phone's screen on while playing
  if (!on || !touch.on) { if (lamp) lamp.release().catch(() => {}); lamp = null; return; }
  try { if (!lamp || lamp.released) lamp = await navigator.wakeLock.request('screen'); } catch (e) {}
}

// ---------- server list ----------
async function refresh() {
  if (ws || document.hidden || (spot && performance.now() < retryUntil)) return;
  try { listed = await (await fetch('servers')).json(); } catch (e) { $('servers').innerHTML = '<p>Can\'t reach the game. Trying again...</p>'; listKey = ''; return; }
  if (invited) { const s = listed.find((x) => x.id === invited); invited = null; if (s) ask(s); else { $('err').textContent = 'The server in your link is no longer running.'; link(''); } }
  listed.sort((a, b) => (a.players >= a.max) - (b.players >= b.max) || b.players - a.players || a.name.localeCompare(b.name));
  const key = JSON.stringify(listed); if (key === listKey) return; listKey = key; // unchanged: keep focus and scroll
  const box = $('servers'), focus = document.activeElement && document.activeElement.dataset.id; box.textContent = '';
  if (!listed.length) { const p = document.createElement('p'); p.textContent = 'No servers running. Create one and invite your friends.'; box.append(p); }
  for (const s of listed) {
    const b = document.createElement('button'), make = (tag, to, t, c) => { const e = document.createElement(tag); if (t) e.textContent = t; if (c) e.className = c; to.append(e); return e; }; b.type = 'button'; b.className = 'lrow'; b.dataset.id = s.id; b.disabled = s.players >= s.max;
    const what = make('span', b); make('b', what, s.name); make('small', what, `${s.mode}, wave ${s.wave}${s.locked ? ', private' : ''}`); if (s.locked) b.insertAdjacentHTML('beforeend', '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2.500 0h5V7a2.500 2.500 0 0 0-5 0z"/></svg>');
    const many = make('span', b, `${s.players}/${s.max}${b.disabled ? ' full' : ' players'}`, 'val'), pips = make('span', many, '', 'pips'); for (let i = 0; i < s.max; i++) make('i', pips, '', i < s.players ? 'on' : '');
    b.onclick = () => (s.locked || !$('name').value.trim() ? ask(s) : connect({ t: 'join', id: s.id })); box.append(b); if (focus === s.id) b.focus();
  }
}
function ask(s) { target = s; $('entername').textContent = s.name; $('askname').hidden = !!$('name').value.trim(); $('myname').value = ''; $('myname').required = !$('askname').hidden; $('askpin').hidden = !s.locked; $('pin').required = s.locked; $('pin').value = ''; $('enter').showModal(); }
$('enter').querySelector('form').onsubmit = () => { if (!$('askname').hidden) $('name').value = $('myname').value; connect({ t: 'join', id: target.id, pin: $('pin').value }); };
const isPrivate = () => $('create').querySelector('[name=vis]:checked').value === 'private';
for (const r of $('create').querySelectorAll('[name=vis]')) r.onchange = () => { $('newpin').hidden = !isPrivate(); $('setpin').required = isPrivate(); if (isPrivate()) $('setpin').focus(); };
for (const [k, d] of Object.entries(S.MODES)) { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'mode'; i.value = k; i.onchange = () => { $('modeinfo').textContent = d.info; }; l.append(i, d.name); $('modes').append(l); }
const pickedMode = () => $('create').querySelector('[name=mode]:checked').value;
const setPicked = (k) => { const i = $('create').querySelector(`[name=mode][value=${k}]`); i.checked = true; i.onchange(); }; setPicked(Object.hasOwn(S.MODES, store.get('zh-mode') || '') ? store.get('zh-mode') : 'normal');
$('name').oninput = () => { if ($('err').textContent === 'Enter your name first.') $('err').textContent = ''; };
$('new').onclick = () => { if (!$('name').value.trim()) { needName(); return; } $('title').value = `${$('name').value.trim()}'s server`; $('create').showModal(); $('title').select(); };
$('create').querySelector('form').onsubmit = () => { store.set('zh-mode', pickedMode()); connect({ t: 'create', title: $('title').value, mode: pickedMode(), pin: isPrivate() ? $('setpin').value : '' }); };
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
for (const i of document.querySelectorAll('.pinbox')) i.oninput = () => { i.value = i.value.replace(/\D/g, ''); };
$('leave').onclick = () => { leaving = true; keep(null); send({ t: 'bye' }); if (ws) ws.close(); };
document.addEventListener('visibilitychange', () => refresh());
setInterval(refresh, 3000);

function goTo(i) { if (lv !== i) { lv = i; level = LEVELS[i]; drawMap(); listParts(); } view.setLevel(i); partsKey = ''; }
function onMessage(m) {
  if (m.t === 'hi') {
    if (laugh && snd.ready) snd.ready.then(() => { if (ws) snd.play('laugh'); }); laugh = false; // welcome to the game. Not when only the connection came back
    myId = m.id; keep({ id: m.server, key: m.key }); retryUntil = 0; awake(true); if (touch.on && snd.ac) soft = true; for (const d of document.querySelectorAll('dialog[open]')) d.close(); $('menu').hidden = true; $('hud').hidden = false; document.body.classList.add('playing'); page(null); pausedAt = performance.now(); $('err').textContent = ''; document.activeElement.blur(); $('pause').hidden = locked(); voice.resume();
    link(m.server); $('info').textContent = `Server: ${m.title}, ${m.mode}` + (m.pin ? `, PIN ${m.pin}` : '') + '.'; invite = { title: 'ZombieHold', text: `Join my ZombieHold server "${m.title}"` + (m.pin ? `, PIN ${m.pin}` : '') };
    return;
  }
  if (m.t !== 's') return;
  const now = performance.now(), o = now - m.time;
  offset = offset === null || Math.abs(o - offset) > 1000 ? o : Math.min(o, offset + 0.3); // follow the fastest packets
  const was0 = cur; if (!cur || m.lv !== lv || (cur.ph === 'drive' && m.ph === 'prep')) { snaps = []; goTo(m.lv); arrivedAt = now; if (m.ph === 'prep') look.a = Math.atan2(CORE.y - m.me.y, CORE.x - m.me.x); } // somewhere new
  if (m.ph === 'drive' && (!was0 || was0.ph !== 'drive')) { filmAt = now - Math.max(0, level.drive - m.tm) * 1000; view.film.start(level, lv === LEVELS.length - 1); closeWheel(true); closeChat(); mode = null; }
  const fitted = m.pt.map((q) => !!q[2]).join(); if (fitted !== partsKey) { partsKey = fitted; view.setParts(m.pt.map((q) => !!q[2])); }
  m.zm = new Map(m.z.map((z) => [z[0], z])); m.pm = new Map(m.p.map((p) => [p[0], p])); m.nm = new Map(m.n.map((n) => [n[0], n]));
  snaps.push(m); if (snaps.length > 30) snaps.shift();
  cur = m; priv = m.me;
  if (m.b) {
    const old = builds; builds = new Map(m.b.map(([i, k, hp, o, n]) => [i, { k, hp, o, n }]));
    if (snaps.length > 1) { // hear things being built, picked up and chewed on
      const at = (i) => ({ x: ((i % W) + 0.5) * T, y: (Math.floor(i / W) + 0.5) * T, h: 15 });
      for (const [i, b] of builds) { const o = old.get(i); if (!o) snd.play(b.k === 'wall' ? 'hammer' : 'metal', at(i)); else if (b.hp > o.hp) { if (now - (hammered.get(i) ?? -1e9) > 330) { hammered.set(i, now); snd.play('hammer', at(i)); } } else if (b.hp < o.hp) snd.play(b.k === 'wall' ? 'wood' : 'metal', { ...at(i), key: i }); }
      for (const [i, b] of old) if (!builds.has(i) && b.hp > buildHp(b.k, b.n) * 0.4) snd.play('metal', { ...at(i), r: 0.8 });
    }
  }
  if (snaps.length > 1) {
    const was = snaps[snaps.length - 2]; if (was.ph !== m.ph) { if (m.ph === 'wave') snd.play('siren'); else if (m.ph === 'prep' && was.ph === 'wave') snd.play('cash'); else if (m.ph === 'over') { snd.play('boom'); snd.play('laugh', { delay: 0.7 }); } }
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
  if (k === 'chat') addChat(e[1], e[2], e[3]);
  else if (k === 'msg') { feed.push({ m: e[1], at: performance.now() }); if (feed.length > 6) feed.shift(); }
  else if (k === 'shot') {
    const own = e[1] === 'p' + myId; view.shot(e[1], e[2], e[3], e[4], e[5], e[6], own);
    if (!own) { // my own shots already sounded when I pulled the trigger
      const at = { x: e[2], y: e[3], h: 40, key: e[1] }; // one bang per shooter, not one per shotgun pellet
      if (e[1][0] === 'b') { const b = builds.get(+e[1].slice(1)); snd.play(b && b.k === 'cannon' ? 'cannon' : 'turret', at); }
      else { const p = cur && cur.pm.get(+e[1].slice(1)); if (p && performance.now() - (heard.get(p[0]) ?? 0) > 35) { heard.set(p[0], performance.now()); snd.play(GUN_SOUND[p[6]], at); } }
    }
  } else if (k === 'boom') { view.boom(e[1], e[2], e[3]); snd.play(e[3] < 40 ? 'wood' : 'boom', { x: e[1], y: e[2] }); }
  else if (k === 'burst') { view.boom(e[1], e[2], NADE.radius); snd.play('blast', { x: e[1], y: e[2], h: 8 }); }
  else if (k === 'bounce') snd.play('bounce', { x: e[1], y: e[2], h: e[3] });
  else if (k === 'throw') { if (e[1] !== myId) { const p = cur.pm.get(e[1]); if (p) snd.play('toss', { x: p[2], y: p[3], h: 40 }); } }
  else if (k === 'hurt') view.hurt(...e.slice(1));
  else if (k === 'die') { view.die(...e.slice(1)); if (e[3] === 4) return; const r = [1, 1.2, 0.7, 0.85][e[3]]; snd.play('zdie', { x: e[1], y: e[2], r }); snd.play('fall', { x: e[1], y: e[2], h: 2, r: e[3] === 2 ? 0.75 : 1, delay: 0.38 }); }
  else if (k === 'rise') { view.rise(...e.slice(1)); snd.play('dig', { x: e[1], y: e[2], h: 2 }); }
  else if (k === 'fell') { view.fell(...e.slice(1)); const at = { x: e[1], y: e[2], h: 4, r: e[3] === 2 ? 0.75 : 1 }; snd.play('zhurt', at); snd.play('fall', { ...at, delay: 0.3 }); }
  else if (k === 'up') { const at = { x: e[1], y: e[2], h: 15 }; snd.play('hammer', at); snd.play('metal', { ...at, delay: 0.12, v: 0.7 }); }
  else if (k === 'box') {
    const b = level.boxes[e[1]], at = { x: b.x, y: b.y, h: 26 }; if (e[2] === 1) { snd.play('box_open', at); snd.play('box', { ...at, delay: 0.3 }); } else if (e[2] === 2) snd.play('box_done', at); else if (e[2] === 4) snd.play('laugh', { ...at, r: 1.5 }); else snd.play('box_close', at); if (e[2] === 5) note('The mystery box moved'); if (e[2] === 3) snd.play('rifle_rack', e[3] === myId ? {} : at);
  }
  else if (k === 'punch') { const at = { x: CORE.x - CORE.w / 2, y: CORE.y, h: 30 }; if (e[2]) { snd.play('rifle_rack', at); snd.play('cannon', { ...at, v: 0.35, r: 1.6 }); view.punched(); } else { snd.play('rifle_out', at); for (let i = 0; i < 6; i++) snd.play(i % 2 ? 'hammer' : 'metal', { ...at, delay: 0.4 + i * 0.5, r: 0.8 + i * 0.07, key: 'pp' + i }); } }
  else if (k === 'help') { const p = cur.pm.get(e[1]); if (p) { view.help(e[1]); helps.set(e[1], performance.now()); snd.play('help', { ...(e[1] === myId ? {} : { x: p[2], y: p[3], h: 44 }), r: [0.84, 0.96, 0.78, 1.05, 0.9][e[1] % 5], key: e[1] }); if (e[1] !== myId) feed.push({ m: `${p[1]} needs help!`, at: performance.now() }); } }
  else if (k === 'drop') snd.play('drop', { x: e[1], y: e[2], h: 25 });
  else if (k === 'take') { const d = DROPS.find((q) => q.id === e[1]); snd.play('take'); snd.play('say_' + e[1], { delay: e[1] === 'nuke' ? 1.5 : 0.35 }); if (e[1] === 'nuke') { snd.play('nuke'); view.nuke(); $('flash').style.animation = 'none'; void $('flash').offsetWidth; $('flash').style.animation = 'flash 1.6s both'; } text($('got').firstChild, d.name); text($('got').lastChild, d.info); $('got').hidden = false; $('got').style.animation = 'none'; void $('got').offsetWidth; $('got').style.animation = ''; }
  else if (k === 'ended') snd.play('drop_end');
  else if (k === 'clowns') snd.play('clowns', { delay: 0.6 });
  else if (k === 'pop') { view.pop(...e.slice(1)); snd.play('blast', { x: e[1], y: e[2], h: 20, v: 0.5, r: 1.35 }); if (e[3] === 4) snd.play('honk', { x: e[1], y: e[2], h: 30, delay: 0.05 }); else snd.play('chomp', { x: e[1], y: e[2], r: 0.6 }); }
  else if (k === 'fit') { snd.play('metal', { x: CORE.x, y: CORE.y, v: 1.5 }); snd.play('hammer', { delay: 0.25 }); }
  else if (k === 'buy') { const p = cur.pm.get(e[1]); snd.play('rifle_rack', e[1] === myId ? {} : p ? { x: p[2], y: p[3] } : {}); if (e[1] === myId) snd.play('cash'); }
  else if (k === 'core') { view.quake(CORE.x, CORE.y, 0.3); snd.play('core', CORE); }
  else if (k === 'hit') {
    const at = { x: e[2], y: e[3], h: e[6] }; snd.play(e[4] ? 'skull' : 'flesh', at); if (!e[5]) snd.play('zhurt', at);
    if (e[1] === myId) { mark = 1; $('mark').style.setProperty('--c', e[5] ? '#ff4a38' : e[4] ? '#ffd84a' : '#fff'); snd.tick(e[5] > 0, e[4] > 0); }
  } else if (k === 'bite') { snd.play('chomp', { x: e[2], y: e[3], h: 38 }); if (e[1] === myId) { bite = 1; biteAt = [e[2], e[3]]; snd.play('hurt'); } }
}

// ---------- sound ----------
if (view) view.gun.sound = (k) => { // the gun animation tells us when parts move
  const g = view.gun.gun; if (k === 'shell') snd.play('shell'); else if (GUNS[g].pump) snd.play('pump'); else snd.play(`${GUN_SOUND[g]}_${k}`);
};

// ---------- input ----------
const MODES = { KeyX: 'take', KeyZ: 'fix', KeyF: 'up' };
// hold Q: a wheel of what you carry. A quick tap skips the wheel
const wheel = new Wheel($('wheel')); let lastBuild = 'wall';
const BUILD_LIST = [...Object.keys(BUILDS), 'up', 'fix', 'take'];
function openWheel() {
  const p = cur.pm.get(myId); if (!locked() || !p || p[7] || wheel.isOpen) return; mouse.down = mouse.clicked = mouse.aim = false;
  wheel.open('Build', BUILD_LIST.map((k) => { const d = BUILDS[k]; return d ? { name: d.name, info: priv.stock[k] ? d.info : 'Buy it at the shop between waves', icon: BUILD_ICONS[k], note: 'x' + priv.stock[k], none: !priv.stock[k] } : k === 'up' ? { name: 'Upgrade', info: 'Makes a barricade, turret or cannon stronger', icon: BUILD_ICONS.up, note: 'Upgrade' } : k === 'fix' ? { name: 'Repair', info: 'Hold click on a damaged building', icon: BUILD_ICONS.fix, note: 'Repair' } : { name: 'Pick up', info: 'Take an undamaged building back', icon: BUILD_ICONS.take, note: 'Pick up' }; }), BUILD_LIST.indexOf(mode));
}
function closeWheel(cancel) {
  if (!wheel.isOpen) return; const quick = performance.now() - wheel.at < (touch.on ? 350 : 220), i = wheel.close(); if (cancel || !me) return;
  if (i >= 0) { if (mode !== BUILD_LIST[i]) setMode(BUILD_LIST[i]); }
  else if (quick) { if (mode) { mode = null; hud(); } else setMode(quickBuild()); }
}
const setMode = (m) => {
  if (BUILDS[m] && !priv.stock[m]) { note(`You have no ${BUILDS[m].name.toLowerCase()}. The shop sells them between waves`); hud(); return; }
  mode = mode === m ? null : m; if (BUILDS[mode]) lastBuild = mode; hud();
};
addEventListener('keydown', (e) => {
  if (typing) { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); closeChat(); } else if (e.key === 'Tab' || (e.key === 'Enter' && e.repeat)) e.preventDefault(); return; } // the rest is for the text field
  if (!me || e.metaKey || e.altKey) return; if (cur.ph === 'drive' && !['Escape', 'KeyT', 'KeyM', 'KeyV'].includes(e.code) && $('pause').hidden) return;
  if (shopping) { if (e.code === 'KeyB' || e.code === 'Escape') { if (!e.repeat) closeShop(); return; } if (!['KeyT', 'KeyN', 'KeyH', 'KeyM', 'KeyV'].includes(e.code)) return; }
  if (!$('pause').hidden) { if (e.code === 'Escape' && !e.repeat && performance.now() - pausedAt > 200) { resume(); } return; }
  if (e.code === 'Escape') { if (!e.repeat) pause(); return; }
  if (soft && !e.repeat) lock();
  if (e.ctrlKey || e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow')) e.preventDefault(); // Ctrl is crouch: no save / bookmark / find dialogs
  keys[e.code] = true; if (e.repeat) return;
  if (e.code === 'KeyQ') openWheel();
  else if (MODES[e.code]) setMode(MODES[e.code]);
  else if (/^Digit[1-9]$/.test(e.code)) { const i = GUNS.findIndex((g, k) => priv.guns[k] && priv.guns.slice(0, k + 1).filter(Boolean).length === +e.code[5]); if (i >= 0) pickGun(i); } // 1 = my first gun, 2 = my second...
  else if (e.code === 'KeyR') send({ t: 'reload' });
  else if (e.code === 'KeyT') send({ t: 'ready' });
  else if (e.code === 'KeyN') { if (cur.ph === 'prep') { if (cur.host === myId) send({ t: 'skip' }); else note('Only the host can start the wave early'); hud(); } }
  else if (e.code === 'KeyH') send({ t: 'help' });
  else if (e.code === 'KeyG') toss();
  else if (e.code === 'KeyB') openShop();
  else if (e.code === 'KeyE') use();
  else if (e.code === 'KeyV') voice.press(true);
  else if (e.code === 'KeyM') flipSound();
  else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); openChat(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'KeyQ') closeWheel(); if (e.code === 'KeyV') voice.press(false); });
addEventListener('blur', () => { closeChat(); closeWheel(true); if (soft) pause(); for (const k in keys) keys[k] = false; mouse.down = mouse.aim = false; voice.key = false; touch.reset(); });
// Ctrl+W closes the tab and pages can't block it, so at least make the browser ask first
addEventListener('beforeunload', (e) => { if (ws && me) { e.preventDefault(); e.returnValue = ''; } });

// mouse look
sens = +store.get('zh-sens') || 1; $('sens').value = sens; snd.volume = +(store.get('zh-vol') ?? 0.8); $('vol').value = snd.volume; $('vol').oninput = (e) => { snd.setVolume(+e.target.value); store.set('zh-vol', e.target.value); };
voice.mode = store.get('zh-mic') || 'ptt'; $('mic').value = voice.mode; $('mic').onchange = (e) => { store.set('zh-mic', e.target.value); voice.setMode(e.target.value); };
voice.volume = +(store.get('zh-voice') ?? 1); $('voice').value = voice.volume; $('voice').oninput = (e) => { voice.setVolume(+e.target.value); store.set('zh-voice', e.target.value); };
$('sens').oninput = (e) => { sens = +e.target.value; store.set('zh-sens', sens); };
function lock() { if (touch.on) return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
// Back to the game. After Esc, Chrome only hands the mouse back about a second later and only after a click or key press. Until then we
// play on without the lock (soft) and ask again on every click and key.
function resume() { soft = true; $('pause').hidden = true; document.activeElement.blur(); snd.start(); goFull(); lock(); }
function pause() {
  if (!me || !$('pause').hidden) return; closeChat(); soft = false; mode = null; closeWheel(true); touch.reset(); mouse.down = mouse.clicked = mouse.aim = false; pausedAt = performance.now(); page(null); $('pause').hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
// Settings and Controls open on top of the home screen or the pause menu
const SHEETS = ['settings', 'controls']; let opener = null;
function page(id) { for (const k of SHEETS) $(k).hidden = k !== id; $('menu').inert = $('pause').inert = !!id; if (id) { opener = document.activeElement; $(id).querySelector('.done').focus({ preventScroll: true }); } else if (opener) { opener.focus({ preventScroll: true }); opener = null; } }
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => page(b.dataset.open);
for (const k of SHEETS) { $(k).querySelector('.done').onclick = () => page(null); $(k).onclick = (e) => { if (e.target === $(k)) page(null); }; }
addEventListener('keydown', (e) => { if (e.code === 'Escape' && SHEETS.some((k) => !$(k).hidden)) { e.preventDefault(); e.stopImmediatePropagation(); page(null); } }, true);
const showSound = () => $('sound').setAttribute('aria-checked', !snd.muted);
function flipSound() { snd.mute(); store.set('zh-muted', snd.muted ? 1 : 0); showSound(); }
snd.muted = store.get('zh-muted') === '1'; showSound(); $('sound').onclick = flipSound;
const setFov = (v) => { v = Math.max(50, Math.min(95, +v || 62)); $('fov').value = v; $('fovnum').textContent = v + '°'; if (view) view.baseFov = v; }; setFov(store.get('zh-fov')); $('fov').oninput = (e) => { setFov(e.target.value); store.set('zh-fov', e.target.value); };
$('defaults').onclick = () => { if (snd.muted) flipSound(); for (const [id, v] of [['sens', 1], ['fov', 62], ['hudsize', 1], ['vol', 0.8], ['voice', 1], ['mic', 'ptt']]) { const e = $(id); e.value = v; e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input')); } };
$('resume').onclick = resume; cv.onclick = () => { if (!touch.on && me && document.pointerLockElement !== cv && !shopping) lock(); };
const hudSize = (v) => $('hud').style.setProperty('--size', v); $('hudsize').value = store.get('zh-hud') || 1; hudSize($('hudsize').value); $('hudsize').oninput = (e) => { hudSize(e.target.value); store.set('zh-hud', e.target.value); };
$('full').onclick = async () => { // in fullscreen Chrome can also hand us Ctrl+W (needs https or localhost)
  try { await document.documentElement.requestFullscreen(); if (navigator.keyboard && navigator.keyboard.lock) await navigator.keyboard.lock(['Escape', 'ControlLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA', 'KeyQ', 'KeyE', 'KeyF', 'KeyR']); } catch (e) {}
  resume();
};
// Chrome refuses to lock again for about a second after Esc: try once more by itself
let relock = 0; document.addEventListener('pointerlockerror', () => { if (me && performance.now() - relock > 4000) { relock = performance.now(); setTimeout(lock, 1100); } });
document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === cv; if (on) { soft = false; $('pause').hidden = true; } else { mouse.down = mouse.clicked = mouse.aim = false; closeWheel(true); if (typing) { closeChat(); soft = true; } if (!shopping && !soft) pause(); } }); // Esc while typing also takes the mouse away: play on, it comes back with the next key or click
addEventListener('mousemove', (e) => {
  if (touch.on || !(document.pointerLockElement === cv || (soft && !shopping)) || Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; // some browsers send a huge jump now and then
  if (wheel.isOpen) { wheel.move(e.movementX, e.movementY); return; }
  const k = 0.0022 * sens * (view.fov / view.baseFov); look.a += e.movementX * k; look.v = Math.max(-1.45, Math.min(1.45, look.v - e.movementY * k));
});
addEventListener('mousedown', (e) => {
  if (typing) { if (e.target !== $('say')) closeChat(); return; }
  if (touch.on || !me || !locked()) return; if (soft) lock();
  if (wheel.isOpen) { closeWheel(e.button !== 0); return; }
  if (e.button === 0) { mouse.down = mouse.clicked = true; lastTile = -1; } else if (e.button === 2) { if (mode) { mode = null; hud(); } else mouse.aim = true; }
});
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; else if (e.button === 2) mouse.aim = false; });
function nextGun(d) { // next / previous gun I own
  if (!me || typing || !locked() || !priv) return; const n = GUNS.length; let i = cur.pm.get(myId)[6];
  for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (priv.guns[i]) { pickGun(i); return; } }
}
addEventListener('wheel', (e) => nextGun(e.deltaY > 0 ? 1 : -1), { passive: true });
addEventListener('contextmenu', (e) => e.preventDefault());
let tossed = 0;
function toss() {
  const p = cur.pm.get(myId), now = performance.now(); if (!locked() || !p || p[7] || cur.ph === 'over' || cur.ph === 'drive' || now - tossed < THROW.wait * 1000) return;
  if (!priv.nades) { note('You have no grenades left. The shop sells them between waves'); hud(); return; } tossed = now; mode = null; send({ t: 'nade', a: look.a, v: look.v }); view.gun.toss(); snd.play('pin'); hud(); snd.play('toss', { delay: 0.12 });
}
// ---------- chat ----------
let hinted = false; // said once how to chat, when there is someone to talk to
function openChat() { // let go of everything first, so you don't keep walking
  if (typing || !me || !locked() || cur.ph === 'drive') return; typing = true; closeWheel(true); touch.reset(); for (const k in keys) keys[k] = false; mouse.down = mouse.clicked = mouse.aim = false; voice.press(false);
  document.body.classList.add('typing'); $('chatform').hidden = false; $('say').value = ''; $('say').focus({ preventScroll: true });
}
function closeChat() { if (!typing) return; typing = false; document.body.classList.remove('typing'); $('say').blur(); $('chatform').hidden = true; }
$('chatform').onsubmit = (e) => { e.preventDefault(); const m = $('say').value.trim(); if (m) send({ t: 'chat', m }); closeChat(); };
$('say').onblur = closeChat; $('tchat').onclick = openChat; // a real click: phones only show the keyboard after one
addEventListener('pointerdown', (e) => { if (typing && e.pointerType !== 'mouse' && e.target !== $('say')) closeChat(); }, true);
function addChat(id, name, m) {
  const d = document.createElement('div'), b = document.createElement('b'), log = $('chatlog'); b.textContent = name + ': '; b.style.color = View.color(id); d.append(b, m); log.append(d); if (log.children.length > 8) log.firstChild.remove();
  setTimeout(() => d.classList.add('old'), 10000); if (id !== myId) snd.play('chat');
}
// ---------- touch ----------
let steady = store.get('zh-steady') !== '0', drag = 1, invite = {}; // drag = looking slows down while a zombie is under the crosshair
$('steady').checked = steady; $('steady').onchange = (e) => { steady = e.target.checked; store.set('zh-steady', steady ? 1 : 0); };
const touch = new Touch($('pad'), $('stick'), {
  look: (dx, dy) => { if (!me || !locked() || wheel.isOpen) return; const k = 0.006 * sens * drag * (view.fov / view.baseFov); look.a += dx * k; look.v = Math.max(-1.45, Math.min(1.45, look.v - dy * k * 0.8)); },
  mode: (on) => { mouse.down = mouse.clicked = mouse.aim = false; wheel.hint = on ? 'Slide to choose' : 'Move the mouse to choose'; $('senslabel').textContent = on ? 'Look speed' : 'Mouse speed'; $('mic').options[0].textContent = on ? 'Hold the button to talk' : 'Hold V to talk'; if (gear) for (const g of gear) g.icon = null; hud(); },
});
for (const e of document.querySelectorAll('#touch [data-icon]')) e.innerHTML = TOUCH_ICONS[e.dataset.icon];
const playing = () => me && locked() && cur.ph !== 'drive';
touch.hold($('tfire'), () => { if (!playing()) return null; mouse.down = mouse.clicked = true; lastTile = -1; return { up: () => { mouse.down = false; } }; });
touch.hold($('tjump'), () => { touch.jump = true; touch.crouch = false; return { up: () => { touch.jump = false; } }; });
touch.tap($('tcrouch'), () => { if (playing()) touch.crouch = !touch.crouch; });
touch.tap($('taim'), () => { if (!playing()) return; if (mode) { mode = null; hud(); } else mouse.aim = !mouse.aim; });
touch.tap($('treload'), () => { if (playing()) send({ t: 'reload' }); });
touch.tap($('tmenu'), () => pause());
touch.tap($('tboard'), () => { keys.Tab = !keys.Tab; hud(); });
touch.tap($('thelp'), () => send({ t: 'help' }));
touch.hold($('ttalk'), () => { voice.press(true); return { move() {}, up: () => voice.press(false) }; });
touch.tap($('tready'), () => send({ t: 'ready' }));
touch.tap($('tstart'), () => send({ t: 'skip' }));
touch.tap($('skip'), () => { if (cur && cur.ph === 'drive') send({ t: 'ready' }); });
touch.tap($('weapon'), () => nextGun(1));
touch.tap($('prompt'), () => { if (!playing()) return; const k = $('pkey').textContent; if (k === 'B') openShop(); else if (k === 'E') use(); else if (k === 'R') send({ t: 'reload' }); else pickGun(0); });
// called every frame: the buttons show what they will do now
let fireIcon = null; const press = (id, on) => isOn($(id), 'lit', on);
function touchHud(scene) {
  const f = mode ? BUILD_ICONS[mode] : TOUCH_ICONS.fire; if (fireIcon !== f) { fireIcon = f; $('tfire').innerHTML = f; $('taim').innerHTML = mode ? TOUCH_ICONS.cancel : TOUCH_ICONS.aim; }
  press('taim', mouse.aim && !mode); press('tcrouch', touch.crouch); press('tboard', keys.Tab); press('ttalk', voice.live);
  const p = cur.pm.get(myId), prep = cur.ph === 'prep', n = cur.p.length; $('tready').hidden = !prep; $('tstart').hidden = !(prep && cur.host === myId && n > 1 && !cur.go); if (prep && p) { text($('tready'), n > 1 ? `Ready ${cur.p.filter((q) => q[10]).length}/${n}` : 'Start wave'); press('tready', !!p[10]); }
  drag = 1; if (!steady || mode || cur.ph !== 'wave') return;
  for (const z of scene.zombies) {
    const d = Math.hypot(z.x - me.x, z.y - me.y), t = S.ZOMBIES[z.type], up = eye + Math.tan(look.v) * d; if (d > 900 || d < 1 || up < -8 || up > t.h + 12) continue;
    if (Math.abs(mixAngle(0, Math.atan2(z.y - me.y, z.x - me.x) - look.a, 1)) > (t.r + 8) / d) continue;
    let clear = true; for (let q = 20; q < d && clear; q += 20) clear = !level.solid(Math.floor((me.x + Math.cos(look.a) * q) / T), Math.floor((me.y + Math.sin(look.a) * q) / T)); if (clear) { drag = 0.55; return; }
  }
}
async function goFull() { // needs a tap. iPhones can't do this for a web page: there "Add to Home Screen" gives the full screen
  if (!touch.on || !document.documentElement.requestFullscreen) return;
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch (e) {}
}
$('invite').onclick = async () => { // phones have a share sheet, computers get the link copied
  const o = { ...invite, url: location.href }, say = (t) => { $('invite').querySelector('.val').textContent = t; }; if (touch.on && navigator.share) { try { await navigator.share(o); } catch (e) {} return; }
  try { await navigator.clipboard.writeText(`${o.text}: ${o.url}`); say('Link copied'); } catch (e) { say('Copy the address bar'); } setTimeout(() => say(''), 2500);
};
$('full').hidden = !document.documentElement.requestFullscreen;
$('tip').hidden = !(/iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone);

function pickGun(i) { if (GUNS[i] && !priv.guns[i]) { note(`You don't have the ${GUNS[i].name}. It hangs on a wall somewhere`); hud(); } else if (GUNS[i]) { if (priv.pack) return; mode = null; gunsAt = performance.now(); send({ t: 'gun', i }); hud(); } }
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
const damaged = (b) => b.hp < buildHp(b.k, b.n), myGun = (i) => gunOf(i, priv.ups[i], priv.punched[i]); // the numbers of my gun, upgrades included

const viewTime = () => performance.now() - offset - DELAY; // server time of what's on screen
function step() { // one fixed 30 Hz input step: predict locally, tell the server
  const on = locked() && cur.ph !== 'drive', mine = cur.pm.get(myId), alive = mine && !mine[7], fire = on && !mode && !wheel.isOpen && (mouse.down || mouse.clicked) ? 1 : 0;
  let k = !on ? 0 : (keys.KeyW || keys.ArrowUp ? 1 : 0) | (keys.KeyS || keys.ArrowDown ? 2 : 0) | (keys.KeyA || keys.ArrowLeft ? 4 : 0) | (keys.KeyD || keys.ArrowRight ? 8 : 0) | touch.keys;
  if (on && (keys.ControlLeft || keys.ControlRight || keys.KeyC || touch.crouch)) k |= 32; else if ((keys.ShiftLeft || keys.ShiftRight || touch.run) && k & 1 && !(k & 2) && !fire && !mouse.aim) k |= 16;
  if (on && (keys.Space || touch.jump)) k |= 64;
  const i = { t: 'i', s: ++seq, k, a: look.a, v: look.v, f: fire, rt: Math.round(viewTime()) };
  if (on && alive && mode && (mouse.down || mouse.clicked)) { // hold and sweep to place a row
    const [x, y] = aimTile();
    if (mode === 'fix') { if (seq % 3 === 0 || mouse.clicked) send({ t: 'fix', x, y }); } // hold to keep repairing
    else if (y * W + x !== lastTile) { lastTile = y * W + x; send(mode === 'take' || mode === 'up' ? { t: mode, x, y } : { t: 'build', k: mode, x, y }); }
  }
  // kick and bang right away instead of waiting for the server
  gunCd = Math.max(gunCd - DT, fire ? -DT : 0);
  if (fire && alive && gunCd <= 0 && ammoShown > 0 && !priv.rl && !priv.pack && cur.ph !== 'over') {
    const g = myGun(mine[6]); gunCd += 1 / g.rate; ammoShown--; view.fire(mine[6]); snd.play(GUN_SOUND[mine[6]]); if (g.pellets > 1) snd.play('hull', { delay: g.pump ? 0.75 : 0.45 }); else if (!g.keeps) snd.play('casing', { delay: (g.bolt ? 1 : 0.45) + Math.random() * 0.15 }); if (g.spread) look.v = Math.min(1.45, look.v + 0.03); // only the shotgun kicks your aim up
  }
  if (fire && alive && mouse.clicked && !priv.ammo && !priv.rl) snd.play('dry'); // empty, and no bullets left to load
  mouse.clicked = false; prev = { ...me }; stance = k;
  if (alive) { const fall = me.vz; S.movePlayer(me, k, look.a, world); if (fall < -120 && me.vz === 0) { land = 1; snd.play('land'); } else if (fall === 0 && me.vz > 100) snd.foot(me.x, me.y, 1.2, false, level); pending.push(i); if (pending.length > 60) pending.shift(); } else pending = [];
  send(i);
}
const heard = new Map(); // last shot heard per teammate
let stance = 0, land = 0, stand = PLAYER.eye, feet = 0; // land = landing dip, stand = eye height above the feet, feet = smoothed foot height

// ---------- HUD ----------
const slot = (to, key, icon) => { const d = document.createElement('div'); d.innerHTML = `${key ? `<kbd>${key}</kbd>` : ''}${icon}<b></b>`; to.append(d); return d; };
const gunSlots = GUNS.map((g, i) => { const d = slot($('guns'), i + 1, GUN_ICONS[i]); d.lastChild.textContent = g.name; return d; });
// two slots: Q places this building, G throws a grenade
var gear = ['Q', 'G'].map((k) => slot($('gear'), k, '<i></i>')); // on a phone these two are buttons
touch.hold(gear[0], () => { if (!playing()) return null; openWheel(); return { move: (dx, dy) => { if (wheel.isOpen) wheel.move(dx, dy); }, up: (cancelled) => closeWheel(cancelled) }; });
touch.tap(gear[1], () => { if (playing()) toss(); });
function setGear(i, icon, n) { const d = gear[i], at = d.children[1]; if (d.icon !== icon) { d.icon = icon; at.innerHTML = icon; } text(d.lastChild, n); isOn(d, 'none', !n); }
const quickBuild = () => (priv.stock[lastBuild] ? lastBuild : Object.keys(BUILDS).find((k) => priv.stock[k]) || lastBuild);
const isOn = (el, c, on) => { if (el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); };
let cashWas = null, gain = 0, gainAt = -1e9, gunShown = -1; const squad = new Map(); // squad = one row per teammate
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };

// ---------- shop ----------
const atShop = () => !!cur && cur.ph === 'prep' && !!me && Math.hypot(me.x - shopNow().x, me.y - shopNow().y) <= SHOP.range;
function openShop() {
  if (shopping || !locked()) return;
  if (!atShop()) { note(cur.ph === 'prep' ? `The shopkeeper is at the ${shopNow().gate} ${level.way}` : 'The shop opens when the wave is over'); hud(); return; }
  shopping = true; soft = false; mode = null; closeWheel(true); touch.reset(); mouse.down = mouse.clicked = mouse.aim = false; $('shop').hidden = false; if (document.pointerLockElement) document.exitPointerLock(); hud(); $('shopbox').focus();
}
function closeShop() {
  if (!shopping) return; shopping = false; $('shop').hidden = true; if (window.ZH.free) return;
  resume();
}
$('shopdone').onclick = closeShop; $('shop').onclick = (e) => { if (e.target === $('shop')) closeShop(); };
// ---------- things you use with E: guns on walls, the car ----------
const near = () => { // what E does right here
  if (!me || !cur || !priv || cur.ph === 'over' || cur.ph === 'drive' || cur.pm.get(myId)[7]) return null; const p = cur.pm.get(myId), i = level.gunAt(me);
  if (i >= 0) { const k = level.guns[i].gun, g = myGun(k), own = priv.guns[k], cost = own ? g.refill : g.cost, full = own && priv.spare[k] >= g.spare; return { t: 'wall', ok: !full && p[8] >= cost, say: full ? `${g.name} ammo is full` : `${g.name}${own ? ' ammo' : ''}, $${cost}${p[8] < cost ? ` ($${cost - p[8]} short)` : ''}` }; }
  const j = level.boxAt(me);
  if (j >= 0) {
    const [state, gun, , by] = cur.bx[j], cost = cur.fx[2] ? DROP.sale : BOX.cost, short = cost - p[8];
    if (state === 0) return priv.guns.every(Boolean) ? { t: 'box', ok: false, say: 'You have every gun there is' } : { t: 'box', ok: short <= 0, say: `Mystery box, $${cost}${short > 0 ? ` ($${short} short)` : ''}` };
    if (state === 1) return { t: 'box', ok: false, say: 'What will it be?' }; if (state === 3) return { t: 'box', ok: false, say: 'Empty. Look for the box that glows' }; if (state === 4) return { t: 'box', ok: false, say: 'Bad luck. The box is leaving' };
    return by === myId || !cur.pm.has(by) ? { t: 'box', ok: true, say: `Take the ${GUNS[gun].name}` } : { t: 'box', ok: false, say: `This one is for ${cur.pm.get(by)[1]}` };
  }
  if (S.atTrunk(me) && !priv.pack && !priv.punched[p[6]]) { const short = PUNCH.cost - p[8]; return { t: 'punch', ok: short <= 0, say: `Pack a Punch: ${GUNS[p[6]].name}, $${PUNCH.cost}${short > 0 ? ` ($${short} short)` : ''}` }; }
  if (cur.ph === 'prep' && S.carDist(me) <= CORE.reach && cur.pt.every((q) => q[2])) { const n = cur.p.filter((q) => q[14]).length; return { t: 'board', ok: true, say: p[14] ? `Get out again. ${n}/${cur.p.length} are in` + (cur.go ? `, leaving in ${cur.go}s` : '') : cur.p.length > 1 ? `Get in and leave (${n}/${cur.p.length} are in)` : 'Get in and leave' }; }
  return null;
};
function use() { const n = locked() && near(); if (n) { if (n.ok) send({ t: n.t }); else { snd.play('dry'); note(n.say); hud(); } } }
// One card per thing. state gives { n: how many you carry, full: can't hold more }
const goods = [];
function addGoods(title, items) {
  const box = document.createElement('section'), make = (tag, c, to, t = '') => { const e = document.createElement(tag); if (c) e.className = c; e.textContent = t; to.append(e); return e; }; $('goods').append(box); make('h3', '', box, title);
  for (const { d, icon, buy, sell, state } of items) {
    const card = make('div', 'card', box), top = make('div', 'name', card); make('b', '', top, d.name); const have = make('span', '', top), stage = make('div', 'stage', card); stage.innerHTML = icon;
    make('p', '', card, d.info);
    const acts = make('div', 'acts', card), btn = (label, to, t, click) => { const b = make('button', '', to, t); b.type = 'button'; b.setAttribute('aria-label', `${label} ${d.name}`); b.onclick = click; return b; };
    const buys = [1, ...(d.bulk ? [d.bulk] : [])].map((n) => ({ n, cost: d.cost * n, b: btn(n > 1 ? `Buy ${n}` : 'Buy', acts, '', () => buy(n)) }));
    goods.push({ d, card, have, state, buys, back: sell && btn('Sell', stage, `Sell $${Math.round(d.cost * SHOP.refund)}`, sell) });
  }
}
// Car parts: everyone pays towards the same ones, bit by bit or at once
const parts = [], partBox = document.createElement('section'); $('goods').append(partBox);
function listParts() {
  partBox.textContent = ''; parts.length = 0; const h = document.createElement('h3'); h.textContent = 'Car parts'; partBox.append(h);
  level.parts.forEach((d, i) => {
    const card = document.createElement('div'); card.className = 'card part'; card.innerHTML = `<div class="name"><b></b><span></span></div><div class="stage">${PART_ICONS[d.id]}</div><p></p><div class="bar"><i></i></div><div class="acts"><button type="button"></button><button type="button"></button></div>`; partBox.append(card);
    const [b1, b2] = card.querySelectorAll('button'); card.querySelector('b').textContent = d.name; card.querySelector('p').textContent = d.info; b1.onclick = () => send({ t: 'pay', i }); b2.onclick = () => send({ t: 'pay', i, all: true }); b1.setAttribute('aria-label', `Pay $50 towards the ${d.name}`);
    parts.push({ card, have: card.querySelector('span'), bar: card.querySelector('.bar i'), b1, b2 });
  });
  $('goal').lastElementChild.innerHTML = level.parts.map((d) => `<li><span>${d.name}</span><b></b></li>`).join('');
}
listParts();
addGoods('Supplies', [...Object.keys(BUILDS).map((k) => ({ d: BUILDS[k], icon: BUILD_ICONS[k], buy: (n) => send({ t: 'buy', c: 'build', k, n }), sell: () => send({ t: 'sell', k }), state: () => ({ n: priv.stock[k], full: priv.stock[k] >= SHOP.stack }) })),
  { d: NADE, icon: NADE_ICON, buy: (n) => send({ t: 'buy', c: 'nade', n }), state: () => ({ n: priv.nades, full: priv.nades >= NADE.carry }) }]);
// Upgrades for the guns you own: one card per gun, in steps
const tunes = GUNS.map(() => null), tuneBox = document.createElement('section'); tuneBox.innerHTML = '<h3>Gun upgrades</h3>'; $('goods').append(tuneBox);
GUNS.forEach((d, i) => {
  const card = document.createElement('div'); card.className = 'card tune'; card.innerHTML = `<div class="name"><b>${d.name}</b><span></span></div><div class="stage">${GUN_ICONS[i]}</div><p></p><div class="steps">${'<i></i>'.repeat(TUNE.cost[i].length)}</div><div class="acts"><button type="button"></button><button type="button"></button></div>`; tuneBox.append(card);
  const [b, ammo] = card.querySelectorAll('button'); b.setAttribute('aria-label', `Upgrade ${d.name}`); b.onclick = () => send({ t: 'tune', i }); ammo.setAttribute('aria-label', `Ammo for the ${d.name}`); ammo.onclick = () => send({ t: 'ammo', i }); ammo.hidden = !d.spare; tunes[i] = { card, have: card.querySelector('span'), info: card.querySelector('p'), steps: [...card.querySelectorAll('.steps i')], b, ammo };
});
function shopHud(cash) {
  text($('shopcash'), '$' + cash); text($('shoptime'), `${cur.tm}s`); isOn($('shoptime'), 'soon', cur.tm <= 10); // zombies come out of the gate next to you
  parts.forEach((x, i) => {
    const [paid, cost, done] = cur.pt[i], left = Math.max(0, cost - paid); isOn(x.card, 'owned', done); text(x.have, done ? 'Fitted' : `$${paid} of $${cost}`); x.bar.style.width = (done ? 1 : paid / cost) * 100 + '%';
    text(x.b1, 'Pay $50'); x.b1.hidden = done || left <= 50; x.b1.disabled = cash < 50; text(x.b2, done ? 'On the car' : `Pay $${left}`); x.b2.disabled = done || cash < left; isOn(x.b2, 'short', !done && cash < left);
  });
  tunes.forEach((x, i) => {
    const n = priv.ups[i], cost = TUNE.cost[i][n], a = gunOf(i, n, priv.punched[i]), z = cost && gunOf(i, n + 1, priv.punched[i]); x.card.hidden = !priv.guns[i]; if (x.card.hidden) return; isOn(x.card, 'owned', !cost); text(x.have, cost ? '' : 'Best'); x.steps.forEach((s, k) => isOn(s, 'on', k < n));
    text(x.info, z ? `Damage ${Math.round(a.dmg)} to ${Math.round(z.dmg)}, magazine ${a.mag} to ${z.mag}, reloads faster` : `Damage ${Math.round(a.dmg)}, magazine ${a.mag}`); text(x.b, !cost ? 'Fully upgraded' : `Upgrade $${cost}`); x.b.disabled = !cost || cash < cost; isOn(x.b, 'short', !!cost && cash < cost);
    const full = priv.spare[i] >= a.spare; text(x.ammo, full ? 'Ammo full' : `Ammo $${a.refill}`); x.ammo.disabled = full || cash < a.refill; isOn(x.ammo, 'short', !full && cash < a.refill);
  });
  for (const g of goods) {
    const s = g.state(); text(g.have, `You have ${s.n}`);
    for (const x of g.buys) { x.b.disabled = s.full || cash < x.cost; text(x.b, s.full ? 'Full' : x.n > 1 ? `${x.n} for $${x.cost}` : cash < x.cost && g.buys.length < 2 ? `$${x.cost - cash} short` : `$${x.cost}`); isOn(x.b, 'short', !s.full && cash < x.cost); }
    if (g.back) g.back.hidden = !s.n;
  }
}

function hud() {
  if (!cur || !priv) return; const p = cur.pm.get(myId); if (!p) return;
  if (BUILDS[mode] && !priv.stock[mode]) mode = null; // placed the last one
  if (shopping) shopHud(p[8]); 
  ammoShown = priv.ammo; if (p[5] < hpWas) pain = 1; hpWas = p[5];
  const now = performance.now(), prep = cur.ph === 'prep', ready = cur.p.filter((q) => q[10]).length, g = myGun(p[6]), dead = !!p[7], skip = cur.host === myId && cur.p.length > 1 && !cur.go ? '. Press N to start now' : ''; // alone, T does the same
  [2, 3, 5].forEach((k, i) => { const d = fxs[i]; d.hidden = !cur.fx[i]; text(d.lastChild, cur.fx[i]); isOn(d, 'low', cur.fx[i] <= 5); });
  // match
  text($('wave'), cur.ph === 'over' ? 'The car is wrecked' : `Wave ${cur.w}`);
  text($('sub'), prep ? `Starts in ${cur.tm}s` : cur.ph === 'wave' ? `${cur.left} left` : `${lv ? 'Back to the jungle' : 'New game'} in ${cur.tm}s`);
  $('core').style.width = (cur.core / CORE.hp) * 100 + '%'; isOn($('core'), 'low', cur.core < CORE.hp * 0.35);
  text($('big'), cur.ph === 'over' ? (lv ? 'You start again from where you broke down' : `You held until wave ${cur.w}`) : dead ? `Back in ${p[7]}` : '');
  // me and my squad
  text($('myname2'), p[1] + (voice.live ? ' 🔊' : '') + (prep && p[10] ? ' ✓' : '')); $('myname2').style.color = View.color(myId); text($('cash'), '$' + p[8]); text($('hpnum'), p[5]); $('hp').firstChild.style.width = p[5] + '%'; isOn($('hp'), 'low', p[5] < 35); isOn($('hp'), 'safe', p[15] && cur.ph === 'wave');
  for (const q of cur.p) {
    if (q[0] === myId) continue; let r = squad.get(q[0]); if (!r) { r = document.createElement('div'); r.innerHTML = '<span></span><i class="bar"><i></i></i>'; r.firstChild.style.color = View.color(q[0]); $('squad').append(r); squad.set(q[0], r); }
    text(r.firstChild, q[1] + (voice.isTalking(q[0]) ? ' 🔊' : '') + (q[7] ? ' (down)' : prep && q[10] ? ' ✓' : '')); r.lastChild.firstChild.style.width = q[5] + '%'; isOn(r, 'down', q[7]);
  }
  for (const [id, r] of squad) if (!cur.pm.has(id)) { r.remove(); squad.delete(id); }
  if (keys.Tab) { const t = $('board').tBodies[0]; t.textContent = ''; for (const q of [...cur.p].sort((a, b) => b[9] - a[9])) { const r = t.insertRow(); for (const v of [q[1] + (q[0] === cur.host ? ' (host)' : ''), q[9], '$' + q[8], q[7] ? 'Down' : q[5], prep ? (q[10] ? 'Ready' : 'Not ready') : GUNS[q[6]].name]) r.insertCell().textContent = v; r.cells[0].style.color = View.color(q[0]); } }
  // weapon and equipment
  if (gunShown !== p[6]) { if (gunShown >= 0) gunsAt = now; gunShown = p[6]; $('gunicon').innerHTML = GUN_ICONS[p[6]]; }
  text($('gunname'), g.name + (priv.ups[p[6]] ? ' ' + '★'.repeat(priv.ups[p[6]]) : '')); text($('ammo'), priv.ammo); text($('mag'), g.spare ? priv.spare[p[6]] : '∞'); isOn($('mag'), 'low', g.spare && !priv.spare[p[6]]); isOn($('ammo'), 'low', priv.ammo <= g.mag * 0.25); $('load').style.width = (priv.rl ? 1 - priv.rl / g.reload : priv.ammo / g.mag) * 100 + '%'; isOn($('weapon'), 'loading', priv.rl > 0); isOn($('weapon'), 'punched', priv.punched[p[6]]);
  isOn($('guns'), 'show', now - gunsAt < 2200); let nth = 0; gunSlots.forEach((d, i) => { d.hidden = !priv.guns[i]; if (priv.guns[i]) { nth++; text(d.firstChild, nth > 9 ? '' : String(nth)); } isOn(d, 'on', i === p[6]); });
  const qb = quickBuild(); setGear(0, BUILD_ICONS[qb], priv.stock[qb]); isOn(gear[0], 'on', !!mode); setGear(1, NADE_ICON, priv.nades);
  // hints
  const low = !dead && !mode && !priv.rl && priv.ammo <= g.mag * 0.25, more = !g.spare || priv.spare[p[6]] > 0, e = near(); let hint = null;
  if (priv.pack) hint = ['…', 'Punching your gun']; else if (atShop()) hint = ['B', 'Open shop']; else if (e) hint = ['E', e.say]; else if (low && more) hint = ['R', 'Reload']; else if (low && !priv.ammo) hint = ['1', GUNS[p[6]].box ? 'No ammo. The shop sells more' : `No ammo. Buy more where the ${GUNS[p[6]].name} hangs, or at the shop`];
  $('prompt').hidden = shopping || wheel.isOpen || !hint; if (hint) { text($('pkey'), hint[0]); text($('ptext'), hint[1]); isOn($('prompt'), 'no', e && hint[0] === 'E' && !e.ok); }
  // what we're here for
  const allFit = cur.pt.every((q) => q[2]); text($('goal').firstElementChild, allFit ? (prep ? 'Get in the car' : 'Clear the wave, then get in the car') : 'Fix the car');
  [...$('goal').lastElementChild.children].forEach((li, i) => { const [paid, cost, done] = cur.pt[i]; isOn(li, 'done', done); text(li.lastChild, done ? '✓' : paid ? `$${paid} of $${cost}` : `$${cost}`); });
  const tm = touch.on, safe = p[15] && cur.ph === 'wave' && !dead ? `Nothing can hurt you for ${p[15]}s` : '', aimed = mode === 'up' && !dead ? builds.get(aimTile()[1] * W + aimTile()[0]) : null, price = aimed && upCost(aimed.k, aimed.n);
  const upSay = mode !== 'up' ? '' : !aimed ? 'Aim at a barricade, turret or cannon to make it stronger' : !price ? `This ${BUILDS[aimed.k].name.toLowerCase()} is as strong as it gets` : `${BUILDS[aimed.k].name}, upgrade ${aimed.n + 1} of ${BUILDS[aimed.k].ups.length}: $${price}${p[8] < price ? `, $${price - p[8]} short` : ''}`;
  if (mode === 'up') text($('help'), upSay + (tm ? '' : '. Right click to cancel')); else if (safe && !mode) text($('help'), safe); else if (tm) text($('help'), mode === 'fix' ? 'Hold the button on a damaged building close to you' : mode === 'take' ? 'Pick up an undamaged building' : mode ? `${BUILDS[mode].name}: ${priv.stock[mode]} left` : prep && allFit ? 'The car is ready. Get in, or start the next wave' : prep ? `The shop is at the ${shopNow().gate} ${level.way}` : '');
  else text($('help'), mode === 'fix' ? 'Hold click on a damaged building close to you. Right click to cancel' : mode === 'take' ? 'Click an undamaged building to pick it up. Right click to cancel' : mode ? `${BUILDS[mode].name}: click to place, ${priv.stock[mode]} left. Right click to cancel` : prep && allFit ? `The car is ready. Get in, or press T for the next wave (${ready}/${cur.p.length})${skip}` : prep ? `The shop is at the ${shopNow().gate} ${level.way} until the wave starts. Press T when ready (${ready}/${cur.p.length})${skip}` : '');
  // money earned pops up next to the crosshair, adding up while you keep killing
  if (cashWas !== null && p[8] > cashWas && !prep) { gain = now - gainAt < 1200 ? gain + p[8] - cashWas : p[8] - cashWas; gainAt = now; text($('gain'), '+$' + gain); } cashWas = p[8]; isOn($('gain'), 'show', now - gainAt < 1200 && !wheel.isOpen);
  if (!hinted && cur.p.length > 1) { hinted = true; if (!tm) note('Press Enter to chat'); }
  feed = feed.filter((f) => now - f.at < 7000); text($('feed'), (tm ? feed.slice(-3) : feed).map((f) => f.m).join('\n'));
}

$('got').onanimationend = () => { $('got').hidden = true; };
const fxs = [2, 3, 5].map((k) => { const d = document.createElement('div'); d.innerHTML = DROP_ICONS[k] + '<b></b>'; d.title = DROPS[k].name; $('fx').append(d); return d; }); // the bonuses that run now
// ---------- radar: whatever way I look is up ----------
const compass = $('compass').getContext('2d'), radar = $('radar').getContext('2d'), rmap = document.createElement('canvas');
function drawMap() {
  rmap.width = W * 8; rmap.height = H * 8; const g = rmap.getContext('2d'), jungle = level.theme === 'jungle'; g.fillStyle = jungle ? '#1d2a1c' : '#26301f'; g.fillRect(0, 0, W * 8, H * 8); g.fillStyle = '#3b3a36'; for (const [x, y, w, h] of level.roads) g.fillRect(x * 8, y * 8, w * 8, h * 8);
  g.lineCap = g.lineJoin = 'round'; for (const [l, w, c] of [...level.trails.map((l) => [l, level.trailWidth, '#4a3f2c']), ...(level.river ? [[level.river, level.riverWidth, '#2f5a68']] : [])]) { g.strokeStyle = c; g.lineWidth = w * 8; g.beginPath(); for (const [x, y] of l) g.lineTo(x * 8, y * 8); g.stroke(); }
  g.fillStyle = '#7a6443'; for (const [x, y, w, h] of level.bridges) g.fillRect(x * 8, y * 8, w * 8, h * 8);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = level.map[y * W + x]; if (v) { g.fillStyle = ['', '#8b959a', '#7a4a3c', '#3f6a35', '#ffd08a', '#2c4d29', '#5e4c38'][v]; g.fillRect(x * 8, y * 8, 8, 8); } }
}
drawMap();
function drawRadar(s) {
  const c = radar, R = 180, k = R / 700; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#141a14'; c.fillRect(0, 0, 360, 360); c.save();
  c.translate(R, R); c.rotate(-look.a - Math.PI / 2); c.scale(k, k); c.translate(-s.x, -s.y); c.drawImage(rmap, 0, 0, W * T, H * T);
  c.fillStyle = '#ffb52e'; for (const i of builds.keys()) c.fillRect((i % W) * T + 5, Math.floor(i / W) * T + 5, 30, 30);
  const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  for (const z of s.zombies) dot(z.x, z.y, z.type === 2 ? 26 : 16, z.type === 4 ? '#ff5fd0' : '#ff3b28'); for (const p of s.players) if (!p.me && !p.dead) dot(p.x, p.y, 20, View.color(p.id));
  for (const d of cur.d) if (d[4] > 6 || s.now % 500 < 300) { dot(d[2], d[3], 30, '#0b2a12'); dot(d[2], d[3], 22, '#5dff7a'); }
  for (let i = 0; i < 4; i++) if (cur.bx[i][0] !== 3) { const b = level.boxes[i]; const dx = b.x - s.x, dy = b.y - s.y, f = Math.min(1, 620 / (Math.hypot(dx, dy) || 1)); dot(s.x + dx * f, s.y + dy * f, 34, '#170b26'); dot(s.x + dx * f, s.y + dy * f, 25, '#b07cff'); } // the mystery box that works now, kept on the edge when far away
  for (const p of s.players) { const t = (s.now - (helps.get(p.id) ?? -1e9)) / 3000; if (t < 1 && !p.me) { c.strokeStyle = `rgba(255,216,74,${1 - t})`; c.lineWidth = 14; c.beginPath(); c.arc(p.x, p.y, 30 + ((t * 3) % 1) * 130, 0, 7); c.stroke(); } } // someone called for help
  if (cur.ph === 'prep') { const dx = shopNow().x - s.x, dy = shopNow().y - s.y, f = Math.min(1, 620 / (Math.hypot(dx, dy) || 1)); dot(s.x + dx * f, s.y + dy * f, 44, '#1b1204'); dot(s.x + dx * f, s.y + dy * f, 32, '#ffb52e'); } // the shop, kept on the edge when far away
  c.restore();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(R, R - 14); c.lineTo(R + 10, R + 10); c.lineTo(R, R + 5); c.lineTo(R - 10, R + 10); c.fill();
  const to = (x, y, col, t) => ({ a: Math.atan2(y - s.y, x - s.x), c: col, t }), marks = [to(CORE.x, CORE.y, '#ffd08a', 'CAR')]; if (cur.ph === 'prep') marks.push(to(shopNow().x, shopNow().y, '#ffb52e', 'SHOP'));
  for (const p of s.players) if (!p.me && s.now - (helps.get(p.id) ?? -1e9) < 3000) marks.push(to(p.x, p.y, '#ff4a38', 'HELP')); drawCompass(compass, look.a, marks);
}

// ---------- frame ----------
const mixAngle = (a, b, q) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * q;
let told = '';
function tell(scene, now) { // the film, and the words of the story
  const film = !!me && !!cur && cur.ph === 'drive', t = (now - (film ? filmAt : arrivedAt)) / 1000, story = STORY[lv], line = !me ? '' : film ? lineAt(story.film, t) : t < 9 && cur.ph === 'prep' ? story.intro : '';
  document.body.classList.toggle('film', film); $('fade').style.opacity = !me ? 0 : film ? Math.max(1 - t / 0.9, (t - level.drive + 1.6) / 1.4) : 1 - t / 1.6; const key = (film ? '' : level.name) + line; $('skip').hidden = !film; if (film) { const r = cur.p.filter((q) => q[10]).length; text($('skip'), `${touch.on ? 'Tap' : 'T'} to skip${cur.p.length > 1 ? ` (${r}/${cur.p.length})` : ''}`); }
  if (told !== key) { told = key; $('story').hidden = !line; $('story').firstElementChild.textContent = film ? '' : level.name; $('story').lastElementChild.textContent = line; $('story').style.animation = 'none'; void $('story').offsetWidth; $('story').style.animation = ''; }
  if (!film) return; const f = view.film; scene.film = { t, colors: cur.p.map((p) => View.color(p[0])) }; const revs = f.v / 640; f.sound = (k) => snd.play(k === 'bang' ? 'bang' : 'crash'); snd.engine(t < 0.7 || t > level.drive - 1.5 || (!f.final && t > 13.6) ? 0 : 0.4, t < 1.4 ? 0.25 : 0.2 + revs * 0.75 + Math.sin(t * 2) * 0.02); snd.rain(f.final ? 1 - revs * 0.6 : Math.min(1, Math.max(0, (t - 8) / 4)));
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(0.2, (now - last) / 1000)); last = now;
  if (me && cur) { acc += dt; while (acc >= DT) { acc -= DT; step(); } }
  const scene = { now, dt, x: CORE.x, y: CORE.y, a: now / 9000, v: -0.25, eye: 150, menu: !me, wave: !!cur && cur.ph === 'wave', level, shop: cur ? shopNow() : null, open: !!cur && cur.ph === 'prep', zombies: [], players: [], nades: [], builds, ghost: null };
  if (me && cur) {
    const f = acc / DT; scene.x = prev.x + (me.x - prev.x) * f; scene.y = prev.y + (me.y - prev.y) * f; scene.a = look.a; scene.v = look.v;
    // blend the two snapshots around render time
    const rt = viewTime(); let A = snaps[0], B = A; for (const s of snaps) { if (s.time <= rt) { A = s; B = s; } else { B = s; break; } }
    const q = B.time > A.time ? Math.max(0, Math.min(1, (rt - A.time) / (B.time - A.time))) : 0;
    for (const a of A.z) { const b = B.zm.get(a[0]); if (b) scene.zombies.push({ id: a[0], type: a[1], x: a[2] + (b[2] - a[2]) * q, y: a[3] + (b[3] - a[3]) * q, dx: b[2] - a[2], dy: b[3] - a[3], hp: b[4], up: 1 + (Math.min(0, a[5]) + (Math.min(0, b[5]) - Math.min(0, a[5])) * q) / 100, crawl: b[5] === 1 }); }
    for (const b of B.n) { const a = A.nm.get(b[0]) || b; scene.nades.push({ id: b[0], x: a[1] + (b[1] - a[1]) * q, y: a[2] + (b[2] - a[2]) * q, z: a[3] + (b[3] - a[3]) * q }); }
    for (const b of B.p) {
      if (b[0] === myId) continue; const a = A.pm.get(b[0]) || b, k = Math.hypot(b[2] - a[2], b[3] - a[3]) > 100 ? 1 : q;
      scene.players.push({ id: b[0], name: b[1], x: a[2] + (b[2] - a[2]) * k, y: a[3] + (b[3] - a[3]) * k, z: a[13] + (b[13] - a[13]) * k, a: mixAngle(a[4], b[4], q), hp: b[5], gun: b[6], dead: b[7], low: b[11], reloading: b[12], air: a[13] !== b[13], punched: !!b[16] });
    }
    const mine = cur.pm.get(myId);
    if (mine) {
      const z = prev.z + (me.z - prev.z) * f, air = me.vz !== 0; land = Math.max(0, land - dt * 5);
      stand += ((mine[7] ? 9 : stance & 32 ? PLAYER.crouchEye : PLAYER.eye) - stand) * Math.min(1, dt * 14); feet += (z - feet) * Math.min(1, dt * (air ? 45 : 16)); // steps are smoothed, jumps follow closely
      eye = stand + feet; scene.air = air; scene.vz = me.vz; scene.land = land; scene.eye = eye; scene.players.push({ id: myId, me: true, x: scene.x, y: scene.y });
      scene.gun = mine[7] ? -1 : mine[6]; scene.low = !!(stance & 32); scene.reloading = priv.rl > 0; scene.left = priv.rl; scene.total = myGun(mine[6]).reload; scene.missing = Math.min(myGun(mine[6]).mag - priv.ammo, GUNS[mine[6]].spare ? priv.spare[mine[6]] : 99); scene.aim = mouse.aim && !mode; scene.run = !!(stance & 16); scene.moving = !!(stance & 15) && !air; scene.building = !!mode || priv.pack > 0; scene.punched = priv.punched[mine[6]];
      if (mode && !mine[7]) {
        const [tx, ty] = aimTile(), x = (tx + 0.5) * T, y = (ty + 0.5) * T, d = BUILDS[mode], has = builds.has(ty * W + tx);
        scene.ghost = { k: mode, x, y, range: d ? d.range || 0 : 0, ok: Math.hypot(x - me.x, y - me.y) <= (mode === 'fix' ? FIX.range : PLAYER.buildRange) && (d ? level.canBuild(tx, ty) && !has && priv.stock[mode] > 0 : has && (mode === 'up' ? upCost(builds.get(ty * W + tx).k, builds.get(ty * W + tx).n) <= mine[8] : damaged(builds.get(ty * W + tx)) === (mode === 'fix'))) };
      }
      const g = GUNS[mine[6]]; $('cross').style.setProperty('--gap', Math.round(4 + (Math.tan(g.spread * (stance & 32 ? 0.5 : 1)) / Math.tan((view.fov * Math.PI) / 360)) * innerHeight / 2) + 'px'); $('cross').hidden = !!mine[7] || wheel.isOpen;
    }
    scene.drops = cur.d; scene.boxes = cur.bx.map(([state, gun, left]) => ({ state, gun, left })); const inside = cur.p.find((q) => q[17]); scene.packing = inside && { gun: inside[6] }; scene.core = CORE; scene.carHp = cur.core; scene.running = cur.pt.every((q) => q[2]) && cur.ph !== 'drive'; scene.aboard = cur.p.filter((q) => q[14]).map((q) => View.color(q[0]));
    snd.frame(scene, { speed: Math.hypot(me.vx, me.vy), air: me.vz !== 0, hp: mine ? mine[5] : 100, dead: !mine || !!mine[7] }); voice.frame(scene.players); for (const p of scene.players) p.talking = voice.isTalking(p.id); $('talk').hidden = !voice.live; drawRadar(scene); if (touch.on) touchHud(scene);
    mark = Math.max(0, mark - dt * 5); pain = Math.max(0, pain - dt * 2); bite = Math.max(0, bite - dt * 1.2);
    $('board').hidden = !keys.Tab; $('mark').style.opacity = mark; $('pain').style.opacity = Math.max(pain * 0.7, mine && mine[5] < 35 ? 0.45 : 0);
    $('bite').style.opacity = bite; if (bite > 0) $('bite').style.transform = `rotate(${Math.atan2(biteAt[1] - me.y, biteAt[0] - me.x) - look.a}rad)`;
  }
  tell(scene, now); view.draw(scene);
}
window.ZH = { view, snd, voice, look, free: false, get me() { return me; }, get cur() { return cur; }, get shopping() { return shopping; }, get myId() { return myId; }, get builds() { return builds; }, get eye() { return eye; }, get offset() { return offset; }, get level() { return level; } }; // for poking around in the console; free = play without mouse lock (tests)
if (view) requestAnimationFrame(frame);
if (spot) { invited = null; retryUntil = performance.now() + 5000; rejoin(); } else refresh(); // the page was reloaded in the middle of a game
