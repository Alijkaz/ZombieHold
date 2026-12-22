// Proximity voice chat. Voice goes through the game server (no peer-to-peer, no outside services): 16 kHz mu-law, 40 ms
// packets, about 16 KB/s while someone talks. The server only forwards it to players within VOICE range; here each
// voice is placed in 3D at the speaker and fades out to silence at that range.
// Packets: to the server [seq, 640 samples], from the server [id low, id high, seq, 640 samples].
const S = window.S, RATE = 16000, BLOCK = 640, DELAY = 0.09;
const enc = (v) => { let s = Math.max(-32635, Math.min(32635, v * 32767)) | 0, sign = 0; if (s < 0) { sign = 0x80; s = -s; } s += 132; let e = 7; for (let m = 0x4000; e > 0 && !(s & m); m >>= 1) e--; return ~(sign | (e << 4) | ((s >> (e + 3)) & 15)) & 255; };
const DEC = new Float32Array(256).map((_, i) => { const u = ~i & 255, e = (u >> 4) & 7, m = ((((u & 15) << 3) + 132) << e) - 132; return (u & 0x80 ? -m : m) / 32768; });

export class Voice {
  constructor(snd, sendBytes, say) { this.snd = snd; this.sendBytes = sendBytes; this.say = say; this.mode = 'ptt'; this.key = false; this.volume = 1; this.seq = 0; this.hold = 0; this.from = new Map(); this.talking = 0; this.on = false; }

  // ---------- talking ----------
  async start() { // asks for the microphone the first time
    if (this.on || this.starting) return; const c = this.snd.ac; if (!c) return;
    if (!window.isSecureContext || !navigator.mediaDevices || !c.audioWorklet) { this.say('Talking needs an https address. You can still hear others.'); return; }
    this.starting = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await c.audioWorklet.addModule('js/mic.js');
      const src = c.createMediaStreamSource(stream), node = new AudioWorkletNode(c, 'mic', { numberOfOutputs: 1 }), mute = c.createGain(); mute.gain.value = 0; src.connect(node).connect(mute).connect(c.destination); // silent, but keeps it running
      node.port.onmessage = (e) => this.block(e.data); stream.getAudioTracks()[0].onended = () => this.stop(); this.stream = stream; this.nodes = [src, node, mute]; this.on = true; this.say(this.mode === 'open' ? 'Microphone on' : 'Microphone ready: hold V to talk');
    } catch (e) { this.say(e.name === 'NotAllowedError' ? 'Microphone blocked. Allow it in the browser to talk.' : 'No microphone found.'); }
    this.starting = false;
  }
  stop() { if (this.stream) for (const t of this.stream.getTracks()) t.stop(); for (const n of this.nodes || []) n.disconnect(); this.stream = null; this.nodes = null; this.on = false; this.talking = 0; }
  async resume() { // after joining: turn the mic back on only if it was already allowed before
    if (this.mode === 'off') return; if (this.mode === 'open') { this.start(); return; }
    try { if ((await navigator.permissions.query({ name: 'microphone' })).state === 'granted') this.start(); } catch (e) {}
  }
  setMode(m) { this.mode = m; if (m === 'off') this.stop(); else if (this.snd.ac) this.start(); }
  press(down) { this.key = down; if (down && this.mode === 'off') this.say('Voice chat is off. Turn it on in the Esc menu.'); else if (down) this.start(); }
  block(x) {
    const now = performance.now(); let open = this.mode === 'ptt' && this.key;
    if (this.mode === 'open') { let e = 0; for (const v of x) e += v * v; if (Math.sqrt(e / x.length) > 0.012) this.hold = now + 450; open = now < this.hold; } // send only while there's a voice, plus a little after
    if (!open) return; this.talking = now;
    const b = new Uint8Array(1 + BLOCK); b[0] = this.seq = (this.seq + 1) & 255; for (let i = 0; i < BLOCK; i++) b[1 + i] = enc(x[i]); this.sendBytes(b);
  }
  isTalking(id) { const s = this.from.get(id); return !!s && performance.now() - s.at < 250; }
  get live() { return performance.now() - this.talking < 200; }

  // ---------- hearing ----------
  receive(data) {
    const c = this.snd.ac, b = new Uint8Array(data); if (!c || c.state !== 'running' || b.length !== 3 + BLOCK) return;
    const id = b[0] | (b[1] << 8); let s = this.from.get(id); if (!s) this.from.set(id, (s = this.speaker(c)));
    s.at = performance.now(); const now = c.currentTime; if (s.next > now + 0.45) return; // too far behind: skip to catch up
    const fresh = s.next < now + 0.01; if (fresh) { s.next = now + DELAY; s.prev = 0; } // small buffer so uneven arrival isn't heard
    const n = Math.round((BLOCK * c.sampleRate) / RATE), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0), k = BLOCK / n;
    for (let i = 0; i < n; i++) { const p = (i + 1) * k - 1, j = Math.floor(p), f = p - j, a = j < 0 ? s.prev : DEC[b[3 + j]], z = DEC[b[3 + Math.min(BLOCK - 1, j + 1)]]; d[i] = a + (z - a) * f; } // continues from the last packet, so no clicks between them
    s.prev = DEC[b[2 + BLOCK]]; if (fresh) for (let i = 0; i < 240; i++) d[i] *= i / 240;
    const node = c.createBufferSource(); node.buffer = buf; node.connect(s.input); node.start(s.next); s.next += n / c.sampleRate;
  }
  speaker(c) {
    if (!this.bus) { this.bus = c.createGain(); this.bus.gain.value = this.volume; const l = c.createDynamicsCompressor(); l.threshold.value = -12; l.ratio.value = 6; this.bus.connect(l).connect(c.destination); }
    const lp = c.createBiquadFilter(), p = c.createPanner(); lp.type = 'lowpass'; lp.frequency.value = 7200; p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.refDistance = 100; p.maxDistance = S.VOICE; p.rolloffFactor = 1;
    lp.connect(p).connect(this.bus); return { input: lp, p, next: 0, prev: 0, at: 0 };
  }
  setVolume(v) { this.volume = v; if (this.bus) this.bus.gain.value = v; }
  frame(players) { // keep every voice at its owner; game sounds step back a little while someone talks
    let any = false;
    for (const q of players) { const s = this.from.get(q.id); if (!s || q.me) continue; s.p.positionX.value = q.x; s.p.positionY.value = 42; s.p.positionZ.value = q.y; any = any || this.isTalking(q.id); }
    for (const [id, s] of this.from) if (performance.now() - s.at > 3000 && !players.some((q) => q.id === id)) { s.p.disconnect(); this.from.delete(id); }
    this.snd.duck(any ? 0.6 : 1);
  }
  clear() { for (const s of this.from.values()) s.p.disconnect(); this.from.clear(); this.key = false; }
}
