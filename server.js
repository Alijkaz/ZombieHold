// ZombieHold server: static files + WebSocket rooms. Game logic lives in sim.js.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { WebSocketServer } = require('ws');
const { Room } = require('./sim.js');
const { VOICE } = require('./js/shared.js');

const PORT = +process.env.PORT || 8095;
const MAX_PLAYERS = 8, MAX_ROOMS = 30;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg' };
const FILES = ['index.html', 'js/shared.js', 'js/client.js', 'js/view.js', 'js/gun.js', 'js/models.js', 'js/sound.js', 'js/voice.js', 'js/mic.js', 'lib/three.min.js']; // only these are served

const server = http.createServer((req, res) => {
  const rel = req.url.split('?')[0].replace(/^\/+/, '') || 'index.html';
  if (!FILES.includes(rel) && !/^sounds\/\w+\.mp3$/.test(rel)) { res.writeHead(404).end('not found'); return; }
  fs.readFile(path.join(__dirname, rel), (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    const head = { 'Content-Type': TYPES[path.extname(rel)], 'Cache-Control': /^(lib|sounds)\//.test(rel) ? 'max-age=86400' : 'no-cache', Vary: 'Accept-Encoding' };
    if (rel.endsWith('.mp3') || !/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, head).end(data); return; }
    zlib.gzip(data, (e, gz) => { if (e) res.writeHead(500).end(); else res.writeHead(200, { ...head, 'Content-Encoding': 'gzip' }).end(gz); });
  });
});

const rooms = new Map();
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
wss.on('connection', (ws) => {
  let room = null, me = null;
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', (raw, binary) => {
    if (binary) { if (me) voice(room, me, raw); return; }
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (me) { room.message(me, m); return; }
    if (m.t !== 'join') return;
    const key = str(m.room, 20).toLowerCase() || 'main';
    room = rooms.get(key);
    if (room ? room.players.size >= MAX_PLAYERS : rooms.size >= MAX_ROOMS) { ws.close(4000, 'full'); return; }
    if (!room) rooms.set(key, (room = new Room(key)));
    // the building list is only sent when it changes, so never drop a snapshot: cut off hopelessly slow clients instead
    me = room.join(str(m.name, 14) || 'Survivor', (s) => { if (ws.readyState !== 1) return; if (ws.bufferedAmount > 1e6) ws.terminate(); else ws.send(s); });
    me.ws = ws; ws.send(JSON.stringify({ t: 'hi', id: me.id, room: key }));
  });
  ws.on('close', () => { if (!me) return; room.leave(me); if (!room.players.size) rooms.delete(room.name); }); // empty room = game over
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);

// fixed 30 Hz loop that catches up after hiccups
const STEP = 1000 / 30; let next = performance.now();
setInterval(() => {
  const now = performance.now(); if (now - next > 250) next = now;
  while (next <= now) { next += STEP; for (const r of rooms.values()) try { r.step(); } catch (e) { console.error(`room ${r.name}:`, e); } }
}, 8);

server.listen(PORT, () => console.log(`ZombieHold on http://localhost:${PORT}`));
