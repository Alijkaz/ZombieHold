'use strict';
const { T, W, H, DT, PLAYER, CORE, GUNS, BUILDS, ZOMBIES, GATES } = S;
const $ = (id) => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d');
const DELAY = 130; // others are drawn this many ms in the past, so there are always two snapshots to blend
const COLORS = ['#4fc3ff', '#ffb52e', '#ff7ac8', '#9dff6a', '#c69bff', '#ff8552', '#5affd6', '#fff27a'];
const color = (id) => COLORS[id % COLORS.length];

let ws = null, myId = 0, snaps = [], cur = null, offset = null;
let me = null, prev = null, seq = 0, pending = [], priv = null;       // my predicted position + inputs the server hasn't confirmed
let builds = new Map(), mode = null, fx = [], feed = [], shake = 0, acc = 0, last = performance.now();
const aimB = new Map(), zAng = new Map(), keys = {}, mouse = { x: 0, y: 0, down: false, clicked: false }, cam = { x: CORE.x, y: CORE.y, s: 1 };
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
    ws = null; cur = me = prev = priv = null; snaps = []; pending = []; builds.clear(); mode = null; offset = null; fx = [];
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
    fx.push({ k, x: e[2], y: e[3], x2: e[4], y2: e[5], life: 0.08, max: 0.08 });
    if (e[1][0] === 'b') aimB.set(+e[1].slice(1), Math.atan2(e[5] - e[3], e[4] - e[2]));
    noise(0.06, 1800, vol(e[2], e[3]) * (e[1] === 'p' + myId ? 0.2 : 0.08));
  } else if (k === 'boom') { fx.push({ k, x: e[1], y: e[2], r: e[3], life: 0.3, max: 0.3 }); noise(0.35, 350, vol(e[1], e[2]) * 0.5); }
  else if (k === 'die') { fx.unshift({ k, x: e[1], y: e[2], r: ZOMBIES[e[3]].r, life: 8, max: 8 }); }
  else if (k === 'core') { shake = 0.25; noise(0.15, 200, 0.2); }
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
const world = () => ({ x: (mouse.x - innerWidth / 2) / cam.s + cam.x, y: (mouse.y - innerHeight / 2) / cam.s + cam.y });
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
  for (const q of cur.p) { const r = t.insertRow(); for (const v of [q[1] + (prep && q[10] ? ' ✓' : ''), q[7] ? 'down' : q[5] + ' hp', '$' + q[8], q[9] + ' kills']) r.insertCell().textContent = v; r.cells[0].style.color = color(q[0]); }
  const now = performance.now(); feed = feed.filter((f) => now - f.at < 7000);
  $('feed').innerText = feed.map((f) => f.m).join('\n');
}

// ---------- drawing ----------
const ground = document.createElement('canvas'); // static map, drawn once
(function () {
  ground.width = W * T; ground.height = H * T; const g = ground.getContext('2d');
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#4a5a3a'; g.fillRect(0, 0, W * T, H * T);
  for (let i = 0; i < 5000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(20,30,15,.12)' : 'rgba(160,170,100,.09)'; const r = 3 + rnd() * 14; g.fillRect(rnd() * W * T, rnd() * H * T, r, r); }
  g.fillStyle = '#5d584f'; g.fillRect(28 * T, 0, 4 * T, H * T); g.fillRect(0, 18 * T, W * T, 4 * T); g.fillRect(23 * T, 16 * T, 14 * T, 8 * T);
  g.fillStyle = 'rgba(230,215,160,.35)'; for (let y = 10; y < H * T; y += 70) g.fillRect(30 * T - 3, y, 6, 34); for (let x = 10; x < W * T; x += 70) g.fillRect(x, 20 * T - 3, 34, 6);
  g.fillStyle = '#6a655b'; g.fillRect(27 * T, 17 * T, 6 * T, 6 * T);
  for (const [x, y, w, h] of S.HOUSES) {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x * T + 10, y * T + 12, w * T, h * T);
    g.fillStyle = '#5c3b32'; g.fillRect(x * T, y * T, w * T, h * T); g.fillStyle = '#6d463b'; g.fillRect(x * T, y * T, w * T, (h * T) / 2);
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; for (let i = 1; i < h * 2; i++) { g.beginPath(); g.moveTo(x * T, y * T + i * 20); g.lineTo((x + w) * T, y * T + i * 20); g.stroke(); }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = S.map[y * W + x], X = x * T, Y = y * T;
    if (v === 1) { g.fillStyle = '#31363a'; g.fillRect(X, Y, T, T); g.fillStyle = '#7c858a'; g.fillRect(X, Y, T, T - 9); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(X, Y + 14, T, 2); }
    if (v === 3) { g.fillStyle = 'rgba(0,0,0,.3)'; circle(g, X + 26, Y + 28, 24); g.fillStyle = '#2c4a26'; circle(g, X + 20, Y + 20, 25); g.fillStyle = '#3b6131'; circle(g, X + 15, Y + 14, 15); }
  }
})();
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function hpBar(x, y, w, f, col) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x - w / 2, y, w, 5); ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * Math.max(0, f), 5); }
function drawBuild(k, x, y, a) {
  if (k === 'wall') { ctx.fillStyle = '#3f2a19'; ctx.fillRect(x - 19, y - 19, 38, 38); ctx.fillStyle = '#96683d'; for (let i = 0; i < 3; i++) ctx.fillRect(x - 18, y - 17 + i * 12, 36, 9); return; }
  ctx.fillStyle = '#2d3236'; ctx.fillRect(x - 18, y - 18, 36, 36); ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  if (k === 'gun') { ctx.fillStyle = '#15181a'; ctx.fillRect(4, -7, 20, 5); ctx.fillRect(4, 2, 20, 5); ctx.fillStyle = '#7f98a6'; circle(ctx, 0, 0, 12); }
  else { ctx.fillStyle = '#15181a'; ctx.fillRect(2, -7, 26, 14); ctx.fillStyle = '#b5703a'; circle(ctx, 0, 0, 14); }
  ctx.restore();
}
function drawPlayer(x, y, a, id, name, hp, gun) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,.3)'; circle(ctx, 3, 4, 14); ctx.rotate(a);
  ctx.fillStyle = '#17191a'; ctx.fillRect(6, 2, 14 + gun * 3, gun === 4 ? 9 : 5);
  ctx.fillStyle = color(id); circle(ctx, 0, 0, 14); ctx.fillStyle = '#e7b48c'; circle(ctx, 12, 7, 4); ctx.fillStyle = '#2b2320'; circle(ctx, -1, 0, 8); ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = '600 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(name, x, y - 28); hpBar(x, y - 24, 32, hp / PLAYER.hp, '#7dff6a');
}
function drawZombie(id, type, x, y, a, hp, t) {
  const r = ZOMBIES[type].r, w = Math.sin(t * 6 + id) * 3; ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,.3)'; circle(ctx, 3, 4, r); ctx.rotate(a);
  const c = ['#86a35a', '#b7a04a', '#6b7f8f'][type]; ctx.fillStyle = c; ctx.fillRect(r * 0.3, -r * 0.9 + w * 0.5, r * 1.1, 5); ctx.fillRect(r * 0.3, r * 0.9 - 5 - w * 0.5, r * 1.1, 5);
  ctx.fillStyle = ['#4c5a46', '#6d4a33', '#3b3340'][type]; circle(ctx, 0, 0, r); ctx.fillStyle = c; circle(ctx, 2, 0, r * 0.62);
  ctx.fillStyle = '#d22'; circle(ctx, r * 0.45, -3, 2); circle(ctx, r * 0.45, 3, 2); ctx.restore();
  if (hp < 100) hpBar(x, y - r - 9, r * 2, hp / 100, '#e2412f');
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.2, (now - last) / 1000); last = now;
  const dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
  if (me && cur) { acc += dt; while (acc >= DT) { acc -= DT; step(); } }
  const f = acc / DT, mx = me ? prev.x + (me.x - prev.x) * f : CORE.x, my = me ? prev.y + (me.y - prev.y) * f : CORE.y;
  cam.s = Math.max(w / 1400, h / 850); // everyone sees about the same area
  const vw = w / cam.s, vh = h / cam.s, clamp = (v, half, max) => (half * 2 > max ? max / 2 : Math.max(half, Math.min(max - half, v)));
  cam.x = clamp(mx, vw / 2, W * T); cam.y = clamp(my, vh / 2, H * T);
  shake = Math.max(0, shake - dt); const sx = (Math.random() - 0.5) * shake * 20, sy = (Math.random() - 0.5) * shake * 20;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#101411'; ctx.fillRect(0, 0, cv.width, cv.height);
  const z = cam.s * dpr; ctx.setTransform(z, 0, 0, z, (w / 2) * dpr - (cam.x + sx) * z, (h / 2) * dpr - (cam.y + sy) * z);
  ctx.drawImage(ground, 0, 0);

  for (const e of fx) if (e.k === 'die') { ctx.globalAlpha = Math.min(0.6, e.life / 3); ctx.fillStyle = '#5a1712'; circle(ctx, e.x, e.y, e.r); circle(ctx, e.x + e.r, e.y + 5, e.r * 0.4); circle(ctx, e.x - 8, e.y - e.r, e.r * 0.3); } ctx.globalAlpha = 1;
  // generator
  ctx.fillStyle = '#20262a'; ctx.fillRect(CORE.x - 40, CORE.y - 40, 80, 80); ctx.fillStyle = '#d0932b'; ctx.fillRect(CORE.x - 34, CORE.y - 34, 68, 68); ctx.fillStyle = '#20262a'; circle(ctx, CORE.x, CORE.y, 25);
  ctx.fillStyle = `rgba(79,195,255,${0.65 + 0.3 * Math.sin(now / 200)})`; circle(ctx, CORE.x, CORE.y, 17);

  if (cur) {
    for (const [i, b] of builds) { const x = ((i % W) + 0.5) * T, y = (Math.floor(i / W) + 0.5) * T; drawBuild(b.k, x, y, aimB.get(i) || 0); if (b.hp < BUILDS[b.k].hp) hpBar(x, y - 26, 34, b.hp / BUILDS[b.k].hp, '#ffb52e'); }
    // blend the two snapshots around render time
    const rt = now - offset - DELAY; let A = snaps[0], B = A; for (const s of snaps) { if (s.time <= rt) { A = s; B = s; } else { B = s; break; } }
    const q = B.time > A.time ? Math.max(0, Math.min(1, (rt - A.time) / (B.time - A.time))) : 0;
    for (const a of A.z) {
      const b = B.zm.get(a[0]); if (!b) continue; const dx = b[2] - a[2], dy = b[3] - a[3];
      let an = zAng.get(a[0]); if (an === undefined) an = Math.atan2(CORE.y - a[3], CORE.x - a[2]);
      if (Math.hypot(dx, dy) > 1) { const d = Math.atan2(dy, dx) - an; an += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 8); } zAng.set(a[0], an);
      drawZombie(a[0], a[1], a[2] + dx * q, a[3] + dy * q, an, b[4], now / 1000);
    }
    if (zAng.size > 1000) zAng.clear();
    for (const a of A.p) { if (a[0] === myId || a[7]) continue; const b = B.pm.get(a[0]); if (!b) continue; const far = Math.hypot(b[2] - a[2], b[3] - a[3]) > 100 ? 0 : q, d = b[4] - a[4]; drawPlayer(a[2] + (b[2] - a[2]) * far, a[3] + (b[3] - a[3]) * far, a[4] + Math.atan2(Math.sin(d), Math.cos(d)) * q, a[0], a[1], b[5], b[6]); }
    const mine = cur.pm.get(myId), m = world();
    if (mine && !mine[7]) drawPlayer(mx, my, Math.atan2(m.y - my, m.x - mx), myId, mine[1], mine[5], mine[6]);
    // build ghost
    if (mode && mine) {
      const tx = Math.floor(m.x / T), ty = Math.floor(m.y / T), x = (tx + 0.5) * T, y = (ty + 0.5) * T, d = BUILDS[mode], has = builds.has(ty * W + tx);
      const near = Math.hypot(x - mx, y - my) <= PLAYER.buildRange, ok = near && (d ? S.canBuild(tx, ty) && !has && mine[8] >= d.cost : has);
      ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, my, PLAYER.buildRange, 0, 7); ctx.stroke();
      if (d) { ctx.globalAlpha = 0.6; drawBuild(mode, x, y, 0); ctx.globalAlpha = 1; if (d.range) { ctx.beginPath(); ctx.arc(x, y, d.range, 0, 7); ctx.stroke(); } }
      ctx.fillStyle = ok ? 'rgba(125,255,106,.3)' : 'rgba(226,65,47,.4)'; ctx.fillRect(x - 20, y - 20, 40, 40);
    }
  }
  for (const e of fx) {
    e.life -= dt; const k = Math.max(0, e.life / e.max);
    if (e.k === 'shot') { ctx.strokeStyle = `rgba(255,232,150,${k * 0.9})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x2, e.y2); ctx.stroke(); ctx.fillStyle = `rgba(255,220,110,${k})`; circle(ctx, e.x, e.y, 6); }
    else if (e.k === 'boom') { ctx.fillStyle = `rgba(255,150,50,${k * 0.7})`; circle(ctx, e.x, e.y, e.r * (1.1 - k * 0.6)); }
  }
  fx = fx.filter((e) => e.life > 0); if (fx.length > 500) fx.length = 500;

  // screen-edge arrows to the gates zombies use this wave
  if (cur && cur.ph !== 'over') for (const i of cur.g) {
    const g = GATES[i], gx = (g.x + g.w / 2) * T - cam.x, gy = (g.y + g.h / 2) * T - cam.y, k = Math.min(1, (vw / 2 - 50) / (Math.abs(gx) || 1), (vh / 2 - 110) / (Math.abs(gy) || 1));
    ctx.save(); ctx.translate(cam.x + gx * k, cam.y + gy * k); ctx.rotate(Math.atan2(gy, gx)); ctx.fillStyle = `rgba(226,65,47,${0.6 + 0.35 * Math.sin(now / 250)})`; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -16); ctx.lineTo(-12, 16); ctx.fill(); ctx.restore();
  }
}
requestAnimationFrame(frame);
