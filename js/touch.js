// Touch controls: a thumbstick on the left, looking by dragging on the right, and buttons. This file only turns fingers into
// numbers and calls; client.js decides what they do. Everything works with several fingers at once.
const R = 56; // how far the stick goes, in px
const icon = (d) => `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const TOUCH_ICONS = {
  fire: icon('<circle cx="20" cy="20" r="11"/><path d="M20 4v9M20 27v9M4 20h9M27 20h9"/>'),
  aim: icon('<path d="M3 20s6-11 17-11 17 11 17 11-6 11-17 11S3 20 3 20z"/><circle cx="20" cy="20" r="4.500"/>'),
  cancel: icon('<path d="M10 10l20 20M30 10L10 30"/>'),
  jump: icon('<path d="M9 20l11-11 11 11M20 10v22"/>'),
  crouch: icon('<path d="M9 16l11 11 11-11M8 34h24"/>'),
  reload: icon('<path d="M32 20a12 12 0 1 1-4-9M29 4v8h-8"/>'),
  menu: icon('<path d="M8 11h24M8 20h24M8 29h24"/>'),
  board: icon('<path d="M8 33V21M20 33V8M32 33V15"/>'),
  help: icon('<path d="M20 7v16M20 32v.5"/>'),
  chat: icon('<path d="M6 8h28v19H18l-8 7v-7H6z"/>'),
  talk: icon('<rect x="15" y="5" width="10" height="18" rx="5"/><path d="M8 19a12 12 0 0 0 24 0M20 31v5"/>'),
};

export class Touch {
  // act = { look(dx, dy), mode(on) }: a finger dragged over the look area, and switching between touch and mouse
  constructor(pad, stick, act) {
    this.stick = stick; this.knob = stick.firstElementChild; this.act = act; this.on = false; this.release = []; this.keys = 0; this.run = this.jump = this.crouch = false;
    let moving = false;
    this.hold(pad, (e) => {
      if (moving || e.clientX > innerWidth * 0.42) return null; // null = this finger looks around
      moving = true; const x = Math.max(R + 6, e.clientX), y = Math.min(innerHeight - R - 6, Math.max(R + 6, e.clientY)); stick.style.left = x + 'px'; stick.style.top = y + 'px'; stick.classList.add('on'); this.steer(e.clientX - x, e.clientY - y);
      return { move: (dx, dy, ev) => this.steer(ev.clientX - x, ev.clientY - y), up: () => { moving = false; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; this.steer(0, 0); } };
    });
    // whatever was used last decides; a laptop with a touchscreen can do both
    addEventListener('pointerdown', (e) => this.set(e.pointerType === 'mouse' ? false : true), true);
    addEventListener('gesturestart', (e) => { if (this.on) e.preventDefault(); }); // no pinch zoom on iPhones
    this.set(matchMedia('(pointer: coarse)').matches);
  }
  set(on) { if (this.on === on) return; this.on = on; document.body.classList.toggle('touch', on); if (!on) this.reset(); this.act.mode(on); }
  steer(dx, dy) { // eight directions, like WASD. All the way forward = run
    const d = Math.hypot(dx, dy), k = d > R ? R / d : 1, s = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); this.knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
    this.keys = d < R * 0.22 ? 0 : { 0: 8, 1: 8 | 2, 2: 2, 3: 2 | 4, 4: 4, '-4': 4, '-3': 4 | 1, '-2': 1, '-1': 1 | 8 }[s]; this.run = d > R * 0.88 && !!(this.keys & 1); this.stick.classList.toggle('run', this.run);
  }
  // Follow one finger from down to up. down(e) returns { move(dx, dy, e), up(cancelled) }; without a move, dragging looks around, so you can aim with the finger that fires
  hold(el, down) {
    const live = new Map();
    el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // no made-up mouse clicks, text selection or zooming
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || live.has(e.pointerId)) return; try { el.setPointerCapture(e.pointerId); } catch (x) {}
      live.set(e.pointerId, { x: e.clientX, y: e.clientY, ...(down(e) || {}) }); el.classList.add('down');
    });
    el.addEventListener('pointermove', (e) => { const f = live.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; if (f.move) f.move(dx, dy, e); else this.act.look(dx, dy); });
    const end = (id, cancelled) => { const f = live.get(id); if (!f) return; live.delete(id); if (!live.size) el.classList.remove('down'); if (f.up) f.up(cancelled); };
    el.addEventListener('pointerup', (e) => end(e.pointerId, false)); el.addEventListener('pointercancel', (e) => end(e.pointerId, true)); el.addEventListener('lostpointercapture', (e) => end(e.pointerId, true));
    this.release.push(() => { for (const id of [...live.keys()]) end(id, true); });
  }
  tap(el, fn) { this.hold(el, () => { fn(); return null; }); } // acts on touching, not on letting go
  reset() { for (const f of this.release) f(); this.keys = 0; this.run = this.jump = this.crouch = false; } // let go of everything
}
