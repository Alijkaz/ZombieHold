import { View } from './view.js';
const S = window.S;
const { T, W, DT, PLAYER, CORE, GUNS, BUILDS, GATES } = S;
const $ = (id) => document.getElementById(id), cv = $('c');
let view = null;
try { view = new View(cv); } catch (e) { console.error(e); $('err').textContent = 'Could not start 3D graphics. Turn on hardware acceleration (WebGL) in your browser and reload.'; $('join').querySelector('button').disabled = true; }
const DELAY = 130; // others are drawn this many ms in the past, so there are always two snapshots to blend

let ws = null, myId = 0, snaps = [], cur = null, offset = null;
let me = null, prev = null, seq = 0, pending = [], priv = null;       // my predicted position + inputs the server hasn't confirmed
let builds = new Map(), mode = null, feed = [], acc = 0, last = performance.now();
const keys = {}, mouse = { x: 0, y: 0, down: false, clicked: false };
const solid = (x, y) => { if (S.mapSolid(x, y)) return true; const b = builds.get(y * W + x); return !!b && BUILDS[b.k].solid; };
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
    ws = null; cur = me = prev = priv = null; snaps = []; pending = []; builds.clear(); mode = null; offset = null; if (view) view.clear();
    $('menu').hidden = false; $('hud').hidden = true;
    $('err').textContent = ev.code === 4000 ? 'That room is full.' : 'Connection lost. Press Join to get back in.';
  };
  audio();
};
function onMessage(m) {
  if (m.t === 'hi') {
    myId = m.id; $('menu').hidden = true; $('hud').hidden = false; $('err').textContent = ''; document.activeElement.blur();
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
  const p = { x: m.me.x, y: m.me.y }; for (const i of pending) S.movePlayer(p, i.k, solid);
  if (!me || Math.hypot(p.x - me.x, p.y - me.y) > 100) { me = p; prev = { ...p }; } else { prev.x += p.x - me.x; prev.y += p.y - me.y; me = p; }
  for (const e of m.e) onEvent(e);
  hud();
}
function onEvent(e) {
  const k = e[0];
  if (k === 'msg') { feed.push({ m: e[1], at: performance.now() }); if (feed.length > 6) feed.shift(); }
  else if (k === 'shot') {
    view.shot(e[1], e[2], e[3], e[4], e[5]);
    noise(0.06, 1800, vol(e[2], e[3]) * (e[1] === 'p' + myId ? 0.2 : 0.08));
  } else if (k === 'boom') { view.boom(e[1], e[2], e[3]); noise(0.35, 350, vol(e[1], e[2]) * 0.5); }
  else if (k === 'die') { view.die(e[1], e[2], e[3]); }
  else if (k === 'core') { view.shake = 0.3; noise(0.15, 200, 0.2); }
}

// ---------- sound (just filtered noise for now) ----------
let ac = null, nbuf = null, muted = false, lastNoise = 0;
function audio() {
  if (ac) return; try { ac = new AudioContext(); } catch (e) { return; }
  nbuf = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const vol = (x, y) => (me ? Math.max(0, 1 - Math.hypot(x - me.x, y - me.y) / 900) : 0);
function noise(len, freq, v) {
  if (!ac || muted || v < 0.01 || performance.now() - lastNoise < 12) return; lastNoise = performance.now();
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nbuf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + len);
  s.connect(f).connect(g).connect(ac.destination); s.start(0, Math.random() * 0.1, len);
}

// ---------- input ----------
const MODES = { KeyQ: 'wall', KeyE: 'gun', KeyF: 'cannon', KeyX: 'sell' };
const setMode = (m) => { mode = mode === m ? null : m; hud(); };
addEventListener('keydown', (e) => {
  if (!me || e.ctrlKey || e.metaKey || e.altKey) return;
  keys[e.code] = true; if (e.repeat) return;
  if (MODES[e.code]) setMode(MODES[e.code]);
  else if (/^Digit[1-9]$/.test(e.code)) pickGun(+e.code[5] - 1);
  else if (e.code === 'KeyR') send({ t: 'reload' });
  else if (e.code === 'KeyG') send({ t: 'ready' });
  else if (e.code === 'KeyM') muted = !muted;
  else if (e.code === 'Escape') { mode = null; hud(); }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });
addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
cv.addEventListener('mousedown', (e) => { if (e.button === 0) { mouse.down = mouse.clicked = true; lastTile = -1; } else if (e.button === 2) { mode = null; hud(); } });
addEventListener('mouseup', (e) => { if (e.button === 0) mouse.down = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
function pickGun(i) { if (GUNS[i]) { mode = null; send({ t: 'gun', i }); hud(); } }
addEventListener('wheel', (e) => { view.zoom = Math.max(0.65, Math.min(1.35, view.zoom * (e.deltaY > 0 ? 1.08 : 0.93))); }, { passive: true });
const world = () => view.pick(mouse.x, mouse.y, mode ? 0 : 20); // map point under the cursor: ground when building, gun height when aiming
let lastTile = -1;

function step() { // one fixed 30 Hz input step: predict locally, tell the server
  const k = (keys.KeyW || keys.ArrowUp ? 1 : 0) | (keys.KeyS || keys.ArrowDown ? 2 : 0) | (keys.KeyA || keys.ArrowLeft ? 4 : 0) | (keys.KeyD || keys.ArrowRight ? 8 : 0);
  const m = world(), i = { t: 'i', s: ++seq, k, a: Math.atan2(m.y - me.y, m.x - me.x), f: !mode && (mouse.down || mouse.clicked) ? 1 : 0 };
  if (mode && (mouse.down || mouse.clicked)) { // hold and drag to place a row
    const x = Math.floor(m.x / T), y = Math.floor(m.y / T);
    if (y * W + x !== lastTile) { lastTile = y * W + x; send(mode === 'sell' ? { t: 'sell', x, y } : { t: 'build', k: mode, x, y }); }
  }
  mouse.clicked = false; prev = { ...me };
  const mine = cur.pm.get(myId);
  if (mine && !mine[7]) { S.movePlayer(me, k, solid); pending.push(i); if (pending.length > 60) pending.shift(); } else pending = [];
  send(i);
}

// ---------- HUD ----------
const buttons = [];
function addButton(key, name, cost, click, state) { const b = document.createElement('button'); b.tabIndex = -1; b.onclick = click; b.innerHTML = `<kbd>${key}</kbd>${name}<small></small>`; $('bars').append(b); buttons.push({ b, cost, state, sm: b.lastChild }); }
GUNS.forEach((g, i) => addButton(i + 1, g.name, g.cost, () => pickGun(i), (p) => ({ on: !mode && p[6] === i, owned: priv.guns[i] })));
{ const d = document.createElement('div'); d.className = 'gap'; $('bars').append(d); }
for (const k in BUILDS) addButton(BUILDS[k].key, BUILDS[k].name, BUILDS[k].cost, () => setMode(k), () => ({ on: mode === k }));
addButton('X', 'Sell', 0, () => setMode('sell'), () => ({ on: mode === 'sell', note: '70% back' }));
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
function hud() {
  if (!cur || !priv) return; const p = cur.pm.get(myId); if (!p) return;
  const prep = cur.ph === 'prep', ready = cur.p.filter((q) => q[10]).length;
  text($('wave'), cur.ph === 'over' ? 'Generator destroyed' : `Wave ${cur.w}`);
  text($('sub'), prep ? `Starts in ${cur.tm}s from ${cur.g.map((g) => GATES[g].name).join(', ')} · ready ${ready}/${cur.p.length}` : cur.ph === 'wave' ? `${cur.left} zombies left` : `New game in ${cur.tm}s`);
  $('core').style.width = (cur.core / CORE.hp) * 100 + '%';
  text($('cash'), '$' + p[8]); text($('ammo'), priv.rl ? 'Reloading...' : `${GUNS[p[6]].name}  ${priv.ammo} / ${GUNS[p[6]].mag}`);
  $('hp').firstChild.style.width = p[5] + '%';
  text($('big'), cur.ph === 'over' ? `You held until wave ${cur.w}` : p[7] ? `Back in ${p[7]}` : '');
  text($('help'), mode === 'sell' ? 'Click a building to sell it. Right click to cancel' : mode ? 'Click or drag to place. Right click to cancel' : prep ? 'WASD move, mouse shoot, R reload, M mute. Press G when ready' : '');
  for (const x of buttons) { const s = x.state(p); x.b.className = (s.on ? 'on' : '') + (!s.owned && p[8] < x.cost ? ' poor' : ''); text(x.sm, s.note || (s.owned ? 'owned' : '$' + x.cost)); }
  const t = $('team'); t.textContent = '';
  for (const q of cur.p) { const r = t.insertRow(); for (const v of [q[1] + (prep && q[10] ? ' ✓' : ''), q[7] ? 'down' : q[5] + ' hp', '$' + q[8], q[9] + ' kills']) r.insertCell().textContent = v; r.cells[0].style.color = View.color(q[0]); }
  const now = performance.now(); feed = feed.filter((f) => now - f.at < 7000);
  $('feed').innerText = feed.map((f) => f.m).join('\n');
}

// ---------- frame ----------
const mixAngle = (a, b, q) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * q;
const arrows = GATES.map(() => $('arrows').appendChild(document.createElement('i')));
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.2, (now - last) / 1000); last = now;
  if (me && cur) { acc += dt; while (acc >= DT) { acc -= DT; step(); } }
  const scene = { now, dt, x: CORE.x, y: CORE.y, wave: !!cur && cur.ph === 'wave', zombies: [], players: [], builds, ghost: null };
  if (me && cur) {
    const f = acc / DT; scene.x = prev.x + (me.x - prev.x) * f; scene.y = prev.y + (me.y - prev.y) * f;
    // blend the two snapshots around render time
    const rt = now - offset - DELAY; let A = snaps[0], B = A; for (const s of snaps) { if (s.time <= rt) { A = s; B = s; } else { B = s; break; } }
    const q = B.time > A.time ? Math.max(0, Math.min(1, (rt - A.time) / (B.time - A.time))) : 0;
    for (const a of A.z) { const b = B.zm.get(a[0]); if (b) scene.zombies.push({ id: a[0], type: a[1], x: a[2] + (b[2] - a[2]) * q, y: a[3] + (b[3] - a[3]) * q, dx: b[2] - a[2], dy: b[3] - a[3], hp: b[4] }); }
    for (const b of B.p) {
      if (b[0] === myId) continue; const a = A.pm.get(b[0]) || b, k = Math.hypot(b[2] - a[2], b[3] - a[3]) > 100 ? 1 : q;
      scene.players.push({ id: b[0], name: b[1], x: a[2] + (b[2] - a[2]) * k, y: a[3] + (b[3] - a[3]) * k, a: mixAngle(a[4], b[4], q), hp: b[5], gun: b[6], dead: b[7] });
    }
    const mine = cur.pm.get(myId), m = world();
    if (mine) scene.players.push({ id: myId, me: true, name: mine[1], x: scene.x, y: scene.y, a: Math.atan2(m.y - scene.y, m.x - scene.x), hp: mine[5], gun: mine[6], dead: mine[7] });
    if (mode && mine) {
      const tx = Math.floor(m.x / T), ty = Math.floor(m.y / T), x = (tx + 0.5) * T, y = (ty + 0.5) * T, d = BUILDS[mode], has = builds.has(ty * W + tx);
      scene.ghost = { k: mode, x, y, range: d ? d.range || 0 : 0, reach: PLAYER.buildRange, ok: Math.hypot(x - scene.x, y - scene.y) <= PLAYER.buildRange && (d ? S.canBuild(tx, ty) && !has && mine[8] >= d.cost : has) };
    }
  }
  view.draw(scene);
  GATES.forEach((g, i) => { // screen-edge arrows to the gates zombies use this wave
    const el = arrows[i], on = !!cur && cur.ph !== 'over' && cur.g.includes(i), dx = (g.x + g.w / 2) * T - scene.x, dy = (g.y + g.h / 2) * T - scene.y;
    const w = innerWidth / 2 - 40, h = innerHeight / 2 - 120, k = Math.min(w / (Math.abs(dx) || 1), h / (Math.abs(dy) || 1));
    el.hidden = !on || k > view.pxPerUnit; if (el.hidden) return;
    el.style.opacity = 0.65 + 0.35 * Math.sin(now / 250);
    el.style.transform = `translate(${innerWidth / 2 + dx * k}px,${innerHeight / 2 + dy * k}px) rotate(${Math.atan2(dy, dx)}rad)`;
  });
}
if (view) requestAnimationFrame(frame);
window.ZH = { view, get me() { return me; }, get cur() { return cur; }, get myId() { return myId; }, get builds() { return builds; }, get pending() { return pending; } }; // for poking around in the console
