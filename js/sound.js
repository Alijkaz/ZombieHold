// All game audio. Recordings live in sounds/ (see sounds/CREDITS.md). Each sound below picks a random take and a slightly
// random pitch, so repeats don't sound like a machine. Sounds with a position are placed in 3D around your head.
// v = volume, r = pitch, vary = random pitch range, echo = how much goes to the outdoor echo, gap = minimum ms between two plays,
// far = how well it carries (1 = normal, higher = heard from further away)
const T = {
  pistol: { f: ['pistol'], v: 0.75, echo: 0.35, far: 2.5 }, smg: { f: ['smg'], v: 0.6, echo: 0.4, far: 2.5, vary: 0.05 }, shotgun: { f: ['shotgun'], v: 0.95, echo: 0.5, far: 3 },
  rifle: { f: ['rifle'], v: 0.75, echo: 0.35, far: 3 }, minigun: { f: ['minigun'], v: 0.6, echo: 0.25, far: 3, vary: 0.05 }, turret: { f: ['smg'], v: 0.4, r: 0.82, echo: 0.3, far: 1.6, gap: 40 }, cannon: { f: ['cannon'], v: 0.8, echo: 0.5, far: 3 },
  blast: { f: ['boom'], v: 1.1, r: 1.12, echo: 0.55, far: 4 }, toss: { f: ['grass2', 'grass3'], v: 0.5, r: 1.7 }, pin: { f: ['shell'], v: 0.9, r: 1.35 }, bounce: { f: ['casing1', 'casing2'], v: 1.3, r: 0.5, vary: 0.12, gap: 60 },
  boom: { f: ['boom'], v: 0.9, echo: 0.4, far: 3, gap: 60 },
  pistol_out: { f: ['pistol_out'], v: 0.4 }, pistol_in: { f: ['pistol_in'], v: 0.5 }, pistol_rack: { f: ['pistol_rack'], v: 0.55 }, smg_out: { f: ['smg_out'], v: 1 }, smg_in: { f: ['smg_in'], v: 0.55 }, smg_rack: { f: ['smg_rack'], v: 0.55 },
  rifle_out: { f: ['rifle_out'], v: 0.5 }, rifle_in: { f: ['rifle_in'], v: 0.55 }, rifle_rack: { f: ['rifle_rack'], v: 0.5 }, minigun_out: { f: ['smg_out', 'metal'], v: 0.5, r: 0.75 }, minigun_in: { f: ['rifle_in'], v: 0.65, r: 0.7 },
  // the guns from the mystery box, then what their reloads sound like
  magnum: { f: ['magnum'], v: 0.95, echo: 0.5, far: 3 }, deagle: { f: ['deagle'], v: 0.95, echo: 0.4, far: 3 }, mp5: { f: ['mp5'], v: 0.65, r: 1.05, echo: 0.35, far: 2.5, vary: 0.05 }, p90: { f: ['p90'], v: 0.65, r: 1.2, echo: 0.25, far: 2.5, vary: 0.05 },
  ak: { f: ['ak'], v: 0.95, r: 0.95, echo: 0.4, far: 3 }, m4: { f: ['m4'], v: 0.8, r: 1.06, echo: 0.3, far: 3 }, scar: { f: ['scar'], v: 0.72, r: 0.88, echo: 0.4, far: 3 }, awp: { f: ['awp'], v: 1.15, echo: 0.8, far: 4.5, vary: 0.02 },
  aa12: { f: ['aa12'], v: 0.95, r: 0.95, echo: 0.45, far: 3 }, m249: { f: ['m249'], v: 0.85, r: 0.92, echo: 0.3, far: 3, vary: 0.05 },
  magnum_out: { f: ['magnum_out'], v: 0.5 }, magnum_in: { f: ['magnum_in'], v: 0.9 }, magnum_rack: { f: ['magnum_rack'], v: 0.4 }, deagle_out: { f: ['pistol_out'], v: 0.5, r: 0.85 }, deagle_in: { f: ['pistol_in'], v: 0.6, r: 0.85 }, deagle_rack: { f: ['pistol_rack'], v: 0.65, r: 0.82 },
  mp5_out: { f: ['smg_out'], v: 1, r: 1.1 }, mp5_in: { f: ['smg_in'], v: 0.55, r: 1.1 }, mp5_rack: { f: ['smg_rack'], v: 0.5, r: 1.12 }, p90_out: { f: ['rifle_out'], v: 0.45, r: 1.3 }, p90_in: { f: ['smg_in'], v: 0.5, r: 1.25 }, p90_rack: { f: ['smg_rack'], v: 0.45, r: 1.3 },
  ak_out: { f: ['ak_out'], v: 0.4 }, ak_in: { f: ['ak_in'], v: 0.38 }, ak_rack: { f: ['ak_rack'], v: 0.4 }, m4_out: { f: ['rifle_out'], v: 0.5, r: 1.1 }, m4_in: { f: ['rifle_in'], v: 0.55, r: 1.1 }, m4_rack: { f: ['rifle_rack'], v: 0.5, r: 1.1 },
  scar_out: { f: ['rifle_out'], v: 0.55, r: 0.85 }, scar_in: { f: ['rifle_in'], v: 0.65, r: 0.85 }, scar_rack: { f: ['ak_rack'], v: 0.42, r: 0.88 }, awp_out: { f: ['rifle_out'], v: 0.5, r: 0.8 }, awp_in: { f: ['rifle_in'], v: 0.6, r: 0.78 }, awp_rack: { f: ['bolt'], v: 0.7 },
  aa12_out: { f: ['smg_out'], v: 1, r: 0.75 }, aa12_in: { f: ['ak_in'], v: 0.42, r: 0.78 }, aa12_rack: { f: ['aa12_rack'], v: 0.6 }, m249_out: { f: ['belt_out'], v: 0.6 }, m249_in: { f: ['belt_in'], v: 0.7 }, m249_rack: { f: ['belt_rack'], v: 0.75 },
  box_open: { f: ['box_open'], v: 0.6, vary: 0.02, echo: 0.15, far: 1.5 }, box: { f: ['box'], v: 0.32, vary: 0, echo: 0.2, far: 1.5 }, box_done: { f: ['box_done'], v: 0.4, vary: 0, echo: 0.3, far: 1.5 }, box_close: { f: ['box_close'], v: 0.75, echo: 0.1, far: 1.5 },
  // power-ups: one appears, someone takes it, its time is up, and the announcer
  drop: { f: ['drop'], v: 0.45, vary: 0, echo: 0.25, far: 1.8, gap: 80 }, take: { f: ['take'], v: 0.45, vary: 0, echo: 0.2, gap: 80 }, drop_end: { f: ['drop_end'], v: 0.35, vary: 0, echo: 0.2, gap: 80 }, nuke: { f: ['nuke'], v: 1.2, vary: 0, echo: 0.5, far: 6, gap: 500 },
  say_ammo: { f: ['say_ammo'], v: 0.75, vary: 0, echo: 0.12 }, say_nuke: { f: ['say_nuke'], v: 0.75, vary: 0, echo: 0.12 }, say_insta: { f: ['say_insta'], v: 0.75, vary: 0, echo: 0.12 }, say_double: { f: ['say_double'], v: 0.75, vary: 0, echo: 0.12 }, say_fix: { f: ['say_fix'], v: 0.75, vary: 0, echo: 0.12 }, say_sale: { f: ['say_sale'], v: 0.75, vary: 0, echo: 0.12 },
  shell: { f: ['shell'], v: 1.1, vary: 0.08 }, pump: { f: ['pump'], v: 0.85 }, casing: { f: ['casing1', 'casing2', 'casing3'], v: 0.5, vary: 0.1, gap: 90, minor: true }, hull: { f: ['hull'], v: 0.45, minor: true },
  groan: { f: ['groan1', 'groan2', 'groan3', 'groan4', 'groan5', 'groan6'], v: 0.55, vary: 0.12, echo: 0.12 }, growl: { f: ['growl', 'groan5'], v: 0.75, vary: 0.1, echo: 0.1, gap: 900 },
  clown: { f: ['clown1', 'clown2', 'clown3', 'clown4'], v: 0.5, vary: 0.12, echo: 0.2, gap: 180 }, honk: { f: ['honk'], v: 0.55, vary: 0.08, echo: 0.2, gap: 50, far: 1.5 }, clowns: { f: ['clowns'], v: 0.45, vary: 0, echo: 0.3, gap: 3000 },
  laugh: { f: ['laugh'], v: 0.9, vary: 0, echo: 0.45, gap: 3000 },
  dig: { f: ['grass1', 'grass3', 'fall1'], v: 0.9, r: 0.55, vary: 0.15, gap: 120, far: 1.6 },
  zhurt: { f: ['zhurt1', 'zhurt2'], v: 0.45, vary: 0.12, gap: 160 }, zdie: { f: ['zdie1', 'zdie2', 'zhurt1'], v: 0.6, vary: 0.12, gap: 70, echo: 0.1 }, chomp: { f: ['chomp'], v: 0.7, vary: 0.08, gap: 80 },
  flesh: { f: ['flesh1', 'flesh2'], v: 0.5, vary: 0.12, gap: 35, far: 1.5 }, skull: { f: ['skull'], v: 1.6, vary: 0.08, gap: 50, far: 1.6 }, fall: { f: ['fall1', 'fall2'], v: 0.4, vary: 0.1, gap: 90 },
  help: { f: ['help'], v: 1, echo: 0.35, far: 6, vary: 0.02 }, hurt: { f: ['hurt1', 'hurt2', 'hurt3'], v: 0.55, vary: 0.05, gap: 300 }, down: { f: ['down'], v: 0.75, far: 2 },
  road: { f: ['road1', 'road2', 'road3', 'road4', 'road5', 'road6'], v: 0.55, vary: 0.08 }, grass: { f: ['grass1', 'grass2', 'grass3', 'grass4'], v: 0.42, vary: 0.08 }, land: { f: ['land'], v: 0.45, vary: 0.06 },
  hammer: { f: ['hammer'], v: 0.6 }, metal: { f: ['metal'], v: 0.55, vary: 0.05 }, wood: { f: ['wood1', 'wood2'], v: 0.55, vary: 0.12, gap: 90 }, core: { f: ['metal'], v: 0.6, r: 0.6, vary: 0.08, gap: 110, echo: 0.2, far: 3 },
  bang: { f: ['cannon'], v: 0.8, r: 1.25, echo: 0.4 }, crash: { f: ['fall1', 'fall2'], v: 1.1, r: 0.8, gap: 90 }, dry: { f: ['shell'], v: 0.8, r: 1.7, gap: 180 },
  cash: { f: ['cash'], v: 0.4, vary: 0 }, chat: { f: ['casing2'], v: 0.4, r: 1.4, vary: 0, gap: 1200 }, siren: { f: ['siren'], v: 0.3, vary: 0, echo: 0.3 },
};
const LOOPS = { night: 9.1 }; // loop length in seconds; the files hold it twice

export class Sound {
  constructor() { this.ac = null; this.buf = {}; this.last = {}; this.live = 0; this.muted = false; this.volume = 0.8; this.step = 0; this.beat = 0; this.nextGroan = 0; }

  start() { // needs a click first (browsers block sound otherwise)
    if (this.ac) { this.ac.resume(); return; } try { this.ac = new AudioContext({ latencyHint: 'interactive' }); } catch (e) { return; }
    const c = this.ac; this.out = c.createGain(); this.squash = c.createDynamicsCompressor(); this.squash.threshold.value = -16; this.squash.ratio.value = 5; this.squash.attack.value = 0.002; this.squash.release.value = 0.18;
    // the compressor adds its own make-up gain, so trim it, then round off whatever still sticks out: never distorts, however big the fight
    const trim = c.createGain(), soft = c.createWaveShaper(), curve = new Float32Array(2049); trim.gain.value = 0.55; for (let i = 0; i < 2049; i++) curve[i] = 0.95 * Math.tanh((i / 1024 - 1) * 1.25); soft.curve = curve;
    // game sounds -> game (steps back while someone talks) -> out (the switch and the main volume). Everything you can hear goes through out, voices too
    this.game = c.createGain(); this.out.gain.value = this.loud; this.squash.connect(trim).connect(soft).connect(this.game).connect(this.out).connect(c.destination);
    // outdoor echo: a noise tail that gets darker as it fades, plus two slaps off the walls
    const n = c.sampleRate * 1.8, ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.55 * (1 - t) ** 2 + 0.03); d[i] = lp * (1 - t) ** 3 * 0.5; } for (const [t, a] of [[0.11 + ch * 0.02, 0.5], [0.23 - ch * 0.03, 0.3]]) for (let i = 0; i < 300; i++) d[Math.floor(t * c.sampleRate) + i] += (Math.random() * 2 - 1) * a * (1 - i / 300); }
    this.echo = c.createConvolver(); this.echo.buffer = ir; const wet = c.createGain(); wet.gain.value = 0.8; this.echo.connect(wet).connect(this.squash);
    this.ready = Promise.all([...new Set([...Object.values(T).flatMap((t) => t.f), ...Object.keys(LOOPS)])].map((f) => this.load(f))).then(() => this.ambience());
  }
  async load(f) {
    try {
      const b = await this.ac.decodeAudioData(await (await fetch(`sounds/${f}.mp3`)).arrayBuffer()), d = b.getChannelData(0); let i = 0;
      if (!LOOPS[f]) while (i < d.length && Math.abs(d[i]) < 0.012) i++; // skip the silence some decoders leave at the start, so shots stay tight
      this.buf[f] = { b, at: Math.max(0, i / b.sampleRate - 0.002) };
    } catch (e) { console.warn('sound failed to load:', f, e); }
  }
  get loud() { return this.muted ? 0 : this.volume; }
  setLevel() { if (this.out) this.out.gain.setTargetAtTime(this.loud, this.ac.currentTime, 0.03); }
  duck(k) { if (this.game && k !== (this.ducked || 1)) { this.ducked = k; this.game.gain.setTargetAtTime(k, this.ac.currentTime, 0.08); } }
  mute() { this.muted = !this.muted; this.setLevel(); }
  setVolume(v) { this.volume = v; this.setLevel(); }

  ambience() {
    const c = this.ac, loop = (f, node) => { const o = this.buf[f]; if (!o) return; const s = c.createBufferSource(); s.buffer = o.b; s.loop = true; s.loopStart = 0.2; s.loopEnd = 0.2 + LOOPS[f]; s.connect(node); s.start(0, 0.2); };
    this.nightG = c.createGain(); this.nightG.gain.value = 0.04; this.nightG.connect(this.squash); loop('night', this.nightG);
// the car's engine: two rough tones and some rattle, higher and louder as it revs
    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const hiss = (type, freq, node) => { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; s.connect(f).connect(node); s.start(); return f; };
    this.engG = c.createGain(); this.engG.gain.value = 0; this.engF = c.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.connect(this.engG).connect(this.squash); this.engO = [['sawtooth', 1], ['square', 0.502]].map(([type, k]) => { const o = c.createOscillator(); o.type = type; o.connect(this.engF); o.start(); return [o, k]; }); hiss('lowpass', 160, this.engG);
    this.rainG = c.createGain(); this.rainG.gain.value = 0; this.rainG.connect(this.squash); hiss('highpass', 2600, this.rainG); hiss('bandpass', 700, this.rainG);
  }
  engine(v, revs) { if (!this.engG) return; const t = this.ac.currentTime; this.engG.gain.setTargetAtTime(v, t, 0.08); this.engF.frequency.setTargetAtTime(170 + revs * 520, t, 0.08); for (const [o, k] of this.engO) o.frequency.setTargetAtTime((34 + revs * 72) * k, t, 0.07); } // v = volume, revs = 0..1
  rain(v) { if (this.rainG) this.rainG.gain.setTargetAtTime(v * 0.008, this.ac.currentTime, 0.6); }
  panner(far) { const p = this.ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 70; p.rolloffFactor = 1.4 / far; return p; }

  // o: x, y, h (position; leave out for "in my hands"), v, r, delay, key (separate gap counter)
  play(name, o = {}) {
    const t = T[name], c = this.ac; if (!c || !t || c.state !== 'running') return; // also while muted, so turning the sound on lands in the middle of things
    const now = performance.now(), key = name + (o.key ?? ''); if (now - (this.last[key] ?? -1e9) < (t.gap || 0) || this.live > (o.x === undefined && !t.minor ? 110 : 48)) return; // in a crowd, drop distant detail but never my own gun
    const pos = o.x !== undefined, d = pos ? Math.hypot(o.x - this.x, o.y - this.y) : 0; if (!(d <= 700 * Math.max(1, t.far || 1))) return; this.last[key] = now;
    const pick = this.buf[t.f[(Math.random() * t.f.length) | 0]]; if (!pick) return;
    const s = c.createBufferSource(), g = c.createGain(), at = c.currentTime + (o.delay || 0), vary = t.vary ?? 0.035; s.buffer = pick.b; s.playbackRate.value = (t.r || 1) * (o.r || 1) * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = t.v * (o.v ?? 1);
    let tail = g; s.connect(g);
    if (pos) {
      const f = c.createBiquadFilter(), p = this.panner(t.far || 1); f.type = 'lowpass'; f.frequency.value = Math.max(700, 18000 * Math.exp(-d / (420 * Math.max(1, (t.far || 1) * 0.6)))); // far away = muffled
      p.positionX.value = o.x; p.positionY.value = o.h ?? 30; p.positionZ.value = o.y; g.connect(f).connect(p); tail = p;
    }
    tail.connect(this.squash); if (t.echo) { const e = c.createGain(); e.gain.value = t.echo; tail.connect(e).connect(this.echo); }
    this.live++; s.onended = () => { this.live--; }; s.start(at, pick.at);
  }
  thump(t, v) { const c = this.ac, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(75, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17); o.connect(g).connect(this.squash); o.start(t); o.stop(t + 0.18); }
  tick(kill, head) { // hit marker
    const c = this.ac; if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(head ? 1900 : kill ? 1100 : 1400, t); if (kill) o.frequency.exponentialRampToValueAtTime(head ? 2600 : 700, t + 0.08);
    g.gain.setValueAtTime(kill || head ? 0.12 : 0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09); o.connect(g).connect(this.squash); o.start(t); o.stop(t + 0.1);
  }

  // every frame. s = scene from client.js, me = { speed, air, hp, dead }
  frame(s, me) {
    const c = this.ac; this.x = s.x; this.y = s.y; if (!c || c.state !== 'running') return;
    const L = c.listener, set = (k, v) => { if (L[k]) L[k].value = v; }, fx = Math.cos(s.a), fy = Math.sin(s.a);
    if (L.positionX) { set('positionX', s.x); set('positionY', s.eye); set('positionZ', s.y); set('forwardX', fx); set('forwardY', 0); set('forwardZ', fy); set('upX', 0); set('upY', 1); set('upZ', 0); } else { L.setPosition(s.x, s.eye, s.y); L.setOrientation(fx, 0, fy, 0, 1, 0); }
    if (this.nightG) { this.engine(s.running ? 0.22 / (1 + Math.hypot(s.x - s.core.x, s.y - s.core.y) / 130) : 0, 0); this.rain(s.level.theme === 'jungle' ? 1 : 0); this.nightG.gain.setTargetAtTime(s.wave ? 0.072 : 0.04, c.currentTime, 1.5); }
    if (!me.dead && !me.air) { this.step += me.speed * s.dt; if (this.step > (me.speed > 230 ? 92 : 62)) { this.step = 0; this.foot(s.x, s.y, s.low ? 0.3 : me.speed > 230 ? 1.25 : 0.9, false, s.level); } }
    for (const p of s.players) { // teammates
      if (p.me) continue; const o = (this.mates = this.mates || new Map()).get(p.id) || { x: p.x, y: p.y, d: 0 }; const m = Math.hypot(p.x - o.x, p.y - o.y); if (m < 60 && !p.dead && !p.air) o.d += m; o.x = p.x; o.y = p.y; if (o.d > 66) { o.d = 0; this.foot(p.x, p.y, p.low ? 0.4 : 1.4, true, s.level); } this.mates.set(p.id, o);
    }
    const now = performance.now();
    if (now > this.nextGroan && s.zombies.length) { // the closer they are, the more you hear them
      const near = s.zombies.filter((z) => Math.hypot(z.x - s.x, z.y - s.y) < 620); this.nextGroan = now + (260 + Math.random() * 900) / (1 + near.length / 25) / (near.some((z) => z.type === 4) ? 2.5 : 1);
      if (near.length) { const z = near[(Math.random() * near.length) | 0], close = Math.hypot(z.x - s.x, z.y - s.y) < 170; this.play(z.type === 4 ? 'clown' : close && Math.random() < 0.5 ? 'growl' : 'groan', { x: z.x, y: z.y, h: 40, r: [1, 1.22, 0.68, 0.82, 1][z.type], v: z.type === 2 ? 1.4 : 1 }); }
    }
    if (me.hp < 35 && !me.dead && now > this.beat) { this.beat = now + 620 + me.hp * 12; this.thump(c.currentTime, 0.7); this.thump(c.currentTime + 0.17, 0.45); } // heartbeat when nearly dead
  }
  foot(x, y, v, pos, level) { // tarmac and planks, or grass
    if (level) this.level = level; const at = this.level || level; this.play(at && at.hard(x / 40, y / 40) ? 'road' : 'grass', pos ? { x, y, h: 2, v } : { v });
  }
}
export const GUN_SOUND = ['pistol', 'smg', 'shotgun', 'rifle', 'minigun', 'magnum', 'deagle', 'mp5', 'p90', 'ak', 'm4', 'scar', 'awp', 'aa12', 'm249'];
