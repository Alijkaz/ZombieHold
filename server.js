// ZombieHold server: static files, the server list and the games players create (one Room each). Game logic lives in sim.js.
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const net = require('net');
const path = require('path');
const zlib = require('zlib');
const { WebSocketServer } = require('ws');
const { Room } = require('./sim.js');
const { VOICE, MODES } = require('./js/shared.js');

const PORT = +process.env.PORT || 8095;
const MAX_PLAYERS = 8, MAX_ROOMS = 30, HOLD = 60000, KEEP_EMPTY = HOLD; // how long (ms) a lost connection keeps its place in the game, and how long an empty server waits
const PER_IP = { servers: 2, connections: 20 }; // active servers created / open connections (friends in one house share an IP)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const FILES = ['index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'js/shared.js', 'js/client.js', 'js/view.js', 'js/gun.js', 'js/guns.js', 'js/people.js', 'js/hud.js', 'js/story.js', 'js/models.js', 'js/art.js', 'js/car.js', 'js/box.js', 'js/drops.js', 'js/land.js', 'js/drive.js', 'js/sound.js', 'js/voice.js', 'js/mic.js', 'js/touch.js', 'lib/three.min.js', 'fonts/barlow-condensed-600.woff2', 'fonts/barlow-condensed-700.woff2']; // only these are served

const server = http.createServer((req, res) => {
  const rel = req.url.split('?')[0].replace(/^\/+/, '') || 'index.html';
  if (rel === 'servers') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(list())); return; }
  if (!FILES.includes(rel) && !/^sounds\/\w+\.mp3$/.test(rel)) { res.writeHead(404).end('not found'); return; }
  fs.readFile(path.join(__dirname, rel), (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    const head = { 'Content-Type': TYPES[path.extname(rel)], 'Cache-Control': /^(lib|sounds|fonts|icons)\//.test(rel) ? 'max-age=86400' : 'no-cache', Vary: 'Accept-Encoding' };
    if (/\.(mp3|woff2|png)$/.test(rel) || !/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, head).end(data); return; }
    zlib.gzip(data, (e, gz) => { if (e) res.writeHead(500).end(); else res.writeHead(200, { ...head, 'Content-Encoding': 'gzip' }).end(gz); });
  });
});

const rooms = new Map(); // id -> Room, plus: title, pin ('' = public), ip of whoever created it, emptyAt
const list = () => [...rooms.values()].map((r) => ({ id: r.name, name: r.title, players: r.players.size + r.away.size, max: MAX_PLAYERS, wave: r.wave, mode: r.mode.name, locked: !!r.pin }));

// ---------- limits per IP ----------
// Behind a reverse proxy every connection comes from the proxy, which adds the visitor's address at the end of X-Forwarded-For.
// The header is only believed when the connection comes from this machine or a private network. IPv6 users own a whole /64, so that counts as one.
function ipOf(req) {
  const clean = (a) => a.trim().replace(/^::ffff:(?=\d+\.)/i, ''); let ip = clean(req.socket.remoteAddress || '');
  const via = String(req.headers['x-forwarded-for'] || '').split(',').pop(); if (via.trim() && net.isIP(clean(via)) && PRIVATE.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4')) ip = clean(via);
  if (!net.isIPv6(ip)) return ip;
  const [a, b] = ip.split('::'), left = a ? a.split(':') : [], right = b ? b.split(':') : []; if (b !== undefined) while (left.length + right.length < 8) left.push('0');
  return [...left, ...right].slice(0, 4).map((h) => parseInt(h, 16).toString(16)).join(':') + '::/64';
}
const PRIVATE = new net.BlockList(); for (const [a, n] of [['127.0.0.0', 8], ['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16]]) PRIVATE.addSubnet(a, n, 'ipv4'); PRIVATE.addAddress('::1', 'ipv6'); PRIVATE.addSubnet('fc00::', 7, 'ipv6');
// at most n events per ms for each key
function limiter(n, ms) {
  const seen = new Map(), recent = (k) => (seen.get(k) || []).filter((t) => Date.now() - t < ms);
  setInterval(() => { for (const k of seen.keys()) if (!recent(k).length) seen.delete(k); }, 60000).unref();
  return { full: (k) => recent(k).length >= n, add: (k) => { seen.set(k, [...recent(k), Date.now()]); } };
}
const creates = limiter(6, 10 * 60000), wrongPins = limiter(5, 60000), online = new Map(); // online = open connections per IP

// Finds or creates the server someone asked for. Returns a Room, or the reason why not.
function enter(m, ip) {
  if (m.t === 'join') {
    const r = rooms.get(m.id); if (!r) return 'That server is no longer running.';
    if (m.key !== undefined) return returning(r, m.key) ? r : 'You were away for too long. Join again to start fresh.';
    if (r.pin) {
      if (wrongPins.full(ip)) return 'Too many wrong PINs. Wait a minute and try again.';
      if (m.pin !== r.pin) { wrongPins.add(ip); return 'Wrong PIN.'; }
    }
    return r.players.size + r.away.size >= MAX_PLAYERS ? 'That server is full.' : r;
  }
  const pin = m.pin === undefined || m.pin === '' ? '' : m.pin; if (typeof pin !== 'string' || (pin && !/^\d{4}$/.test(pin))) return 'The PIN must be 4 digits.';
  if (creates.full(ip)) return 'You are creating servers too quickly. Try again in a few minutes.';
  const mine = [...rooms.values()].filter((r) => r.ip === ip);
  if (mine.length >= PER_IP.servers) { const old = mine.find((r) => !r.players.size); if (!old) return `You already have ${PER_IP.servers} active servers.`; rooms.delete(old.name); } // replace one nobody is in
  if (rooms.size >= MAX_ROOMS) return 'All server slots are taken. Join one from the list.';
  creates.add(ip); const r = new Room(crypto.randomBytes(5).toString('hex'), typeof m.mode === 'string' && Object.hasOwn(MODES, m.mode) ? m.mode : 'normal'); r.title = str(m.title, 28) || 'ZombieHold server'; r.pin = pin; r.ip = ip; rooms.set(r.name, r); return r;
}
const returning = (r, key) => (typeof key === 'string' ? r.everyone.find((p) => p.key === key) : undefined); // the key is a secret only that player's browser knows
const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) : '');
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 });
// Voice packets are passed on as they are, only to players close enough to hear them.
function voice(room, me, raw) {
  if (raw.length !== 641) return;
  const now = Date.now(); me.talk = Math.min(40, (me.talk ?? 40) + (now - (me.talkAt ?? now)) * 0.03); me.talkAt = now; if (me.talk < 1) return; me.talk--; // 25 packets/s is normal, 30/s is the limit
  let out = null;
  for (const p of room.players.values()) {
    if (p === me || Math.hypot(p.x - me.x, p.y - me.y) > VOICE || p.ws.readyState !== 1 || p.ws.bufferedAmount > 30000) continue; // on a slow line, drop voice before game updates
    if (!out) { out = Buffer.allocUnsafe(raw.length + 2); out.writeUInt16LE(me.id & 65535, 0); raw.copy(out, 2); }
    p.ws.send(out);
  }
}
wss.on('connection', (ws, req) => {
  let room = null, me = null, bye = false; const ip = ipOf(req), open = (online.get(ip) || 0) + 1; online.set(ip, open);
  ws.on('close', () => { const n = online.get(ip) - 1; if (n) online.set(ip, n); else online.delete(ip); });
  if (open > PER_IP.connections) { ws.on('error', () => {}); ws.close(4000, 'Too many connections from your network.'); return; }
  setTimeout(() => { if (!me) ws.terminate(); }, 10000).unref(); // connected but never joined
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', (raw, binary) => {
    if (binary) { if (me && me.ws === ws) voice(room, me, raw); return; }
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (me) { if (me.ws !== ws) return; if (m.t === 'bye') { bye = true; ws.close(); } else room.message(me, m); return; }
    if ((m.t !== 'join' && m.t !== 'create') || ws.readyState !== 1) return;
    const name = str(m.name, 14); if (!name && m.key === undefined) { ws.close(4000, 'Enter your name first.'); return; }
    const got = enter(m, ip); if (typeof got === 'string') { ws.close(4000, got); return; }
    room = got; room.emptyAt = 0;
    // the building list is only sent when it changes, so never drop a snapshot: cut off hopelessly slow clients instead
    const send = (s) => { if (ws.readyState !== 1) return; if (ws.bufferedAmount > 1e6) ws.terminate(); else ws.send(s); };
    if (m.key !== undefined) { // back after a lost connection
      me = returning(room, m.key); const old = me.ws; me.ws = ws; room.back(me, send); if (old.readyState < 2) old.close(4001, 'You are playing in another window.');
    } else { me = room.join(name, send); me.ws = ws; me.key = crypto.randomBytes(16).toString('hex'); }
    ws.send(JSON.stringify({ t: 'hi', id: me.id, key: me.key, server: room.name, title: room.title, mode: room.mode.name, pin: room.pin }));
  });
  ws.on('close', () => { if (!me || me.ws !== ws) return; if (bye) room.leave(me); else { room.drop(me); me.awayAt = Date.now(); } if (!room.players.size) room.emptyAt = Date.now(); });
});
setInterval(() => { for (const r of rooms.values()) for (const p of r.away.values()) if (Date.now() - p.awayAt > HOLD) r.leave(p); }, 1000);
setInterval(() => { for (const r of rooms.values()) if (r.emptyAt && Date.now() - r.emptyAt > KEEP_EMPTY) rooms.delete(r.name); }, 2000);
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);

// fixed 30 Hz loop that catches up after hiccups
const STEP = 1000 / 30; let next = performance.now();
setInterval(() => {
  const now = performance.now(); if (now - next > 250) next = now;
  while (next <= now) { next += STEP; for (const r of rooms.values()) if (r.players.size) try { r.step(); } catch (e) { console.error(`room ${r.name}:`, e); } }
}, 8);

server.listen(PORT, () => console.log(`ZombieHold on http://localhost:${PORT}`));
