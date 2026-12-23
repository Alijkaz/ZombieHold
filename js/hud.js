// HUD drawing: icons, the hold-to-open build wheel, the compass and score popups. What is shown and when is decided in client.js.
const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" fill="currentColor" aria-hidden="true">${inner}</svg>`;
const path = (d, more = '') => `<path d="${d}" ${more}/>`, line = (d, w = 3) => path(d, `fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
// same order as GUNS, 120 x 40, pointing right
export const GUN_ICONS = [
  path('M27 7h3V4.500h5V7h50V5h3v2h3v2.500h2V13h-2v3H27zM31 9v5h1.800V9zM34.600 9v5h1.800V9zM38.200 9v5h1.800V9zM56 8.800V12h13V8.800zM29 17.500h50V22H67v2c0 4-2.500 6.500-6.500 6.500H51L48 39H31l5.500-14.500L29 21zM53.500 22l-1.700 5.500h8.200c2.500 0 4-1.300 4-3.500v-2h-4l-1.500 3.500h-1.800L58 22z', 'fill-rule="evenodd"'),
  path('M30 11h12V7h10v4h30v3h16v4H82v5H68l3 16h-9l-3-16h-9l-3 11h-8l3-11H30zM8 11h20v3H13v12H8z'),
  path('M40 9h72v4H40zM50 15h50v4H50zM66 14h22v8H66zM30 9h22v12H42l-4 4h-6l-2-3L7 33 4 22l24-8z'),
  path('M38 11V8h-2V3h24v5h-3v3h28v3h27v4h-8v3h-3v-3H86v4H62l5 14h-9l-6-14h-4l-4 12h-8l4-12h-6L8 28V14l26-3zM42 8v3h12V8z', 'fill-rule="evenodd"'),
  path('M22 11h5V4h22v7h5v2h56v3H54v2h56v3H54v2h56v3H54v3H42v9H26v-9h-4v-4h-6l-2 12H6l3-22h13zM31 8v3h14V8z', 'fill-rule="evenodd"') + path('M66 11h5v17h-5zM98 11h5v17h-5z'),
  path('M32 8.5L27 4l3-2 6 5h26v1h24l4-4h2v11H68l-2 2v5H46l-4 5 1 6-3 5H28l-2-3 5-14-1-5zM45 9.5v11h16v-11z', 'fill-rule="evenodd"') + path('M66 16.5h20l4-3H66zM47 7.5h12V12H47zM46 13h14v4H46zM47 18h12v5H47z') + line('M46 23v2.5a3 3 0 0 0 3 3h6a4 4 0 0 0 4-4V23', 2),
  path('M31 6h3V3.5h5V6h43V3h4v3h5l3 3v8h-3v4H61v1.5h-5L52 37H33l5.5-15L31 19zM34 9v6h1.8V9zM37.6 9v6h1.8V9zM41.2 9v6H43V9zM59 6v3.5h33V8.2H60.5V6zM46 14.8v1.5h43v-1.5z', 'fill-rule="evenodd"') + line('M55 29.5h13V21', 2.4),
  path('M43 10V8h1V4h5v4h1v2h38V4h5v5h3v4h16v3H94v4H71l1 4 6 12-8 3-6-12-1-7h-4l2 14h-9l-3-14h-5L8 28 5 27V13l38-2zM45.5 5.5v1.5h2V5.5zM89.5 5.5v2h2v-2zM73 14v1.5h20V14z', 'fill-rule="evenodd"'),
  path('M21 9h44V3h16v6h5v2H21zM18 12.5h73l2 2h11v4H93l-1 5-1 9-5 4H75l-6-6-3-8-2 1-1 13H51L36 33H22l-4-2zM68 5.5V8h10V5.5zM42 29l9 3 1-8h-5zM76 23l1 5 3 3h4l1-8z', 'fill-rule="evenodd"'),
  path('M39 12l3-3h20V6h4v3h20l3 4h12V6h4v7h11v3H86v3H68l2 6 9 9-6 6-10-10-4-11h-7l3 14h-8l-5-14h-3L7 27 4 14zM66 10.8v1.7h19v-1.7z', 'fill-rule="evenodd"'),
  path('M36 12V4l2-2h6l2 2h18l5 8h23l4-9h3l4 9h12v3h-22v3H70l3 15-10 2-3-15h-7l3 14h-8l-5-14h-7l-3-2h-9l-2 9H6V13h30zM46 7v5h17l-3-5zM98.5 6.5L96 12h5zM74 11v8h1.5v-8zM78 11v8h1.5v-8zM82 11v8h1.5v-8zM86 11v8h1.5v-8z', 'fill-rule="evenodd"'),
  path('M42 10V8h1V2h17v6h1v2h27V7h5v4h22v5H93v2H75v1h-5v16H56V20h-4l3 14h-8l-5-14h-4l-10 2-5 6H6V11l4-2h20v1zM45.5 4v2h12V4zM74 12.5V15h4v-2.5zM80.5 12.5V15h4v-2.5zM33 11v7h1.5v-7zM56 24.5V26h14v-1.5zM56 29v1.5h14V29z', 'fill-rule="evenodd"'),
  path('M26 2h12l3 1.5h7V1h5v2.5h7L64 1h8v9h-8l-4-2.5h-2V12h13v2h36v-2h9v6h-9v-1H76v5H62v4H52v-4h-6l1 13h-8l-5-13-8 1-3 5H4V13l6-2h14l4 2h16V7.5h-3L38 9H26z'),
  path('M8 10h26l1-6h5l1 6h42l1-6h4l1 6h2v3h20v5H91v3h-6l4 14h-9l-4-10a10.5 10.5 0 1 1-19-5h-5l2 13h-9l-4-13H30L16 31H8zM66.5 19.5a7 7 0 1 0 .1 0zM66.5 24a2.5 2.5 0 1 1-.1 0zM50 13v3h12v-3z', 'fill-rule="evenodd"'),
  path('M7 11h30V8h2V5h4v3h18l2 2h5l2-5h12v3H72l-1 2h23V5h4v5h20v4H95v3l5 18h-4l-5-17-1 0-5 17h-4l5-17v-1H72v3h-3v17H50V20h-2l2 14h-8l-5-14h-5L18 30H7zM53 23v2h13v-2zM75 11.5V13h16v-1.5z', 'fill-rule="evenodd"'),
].map((d, i) => (window.S.GUNS[i].hand ? svg(120, 40, d).replace('0 0 120', '25 0 70') : svg(120, 40, d)));
// 40 x 40, same order as DROPS
export const DROP_ICONS = [
  path('M5 17h30v18H5zM9 14V8l2.500-5L14 8v6zM17.500 14V8L20 3l2.500 5v6zM26 14V8l2.500-5L31 8v6zM10 23v3h20v-3z', 'fill-rule="evenodd"'),
  path('M20 2a16 16 0 1 0 .1 0zM20 15l-4.500-8a13 13 0 0 1 9 0zM23 18h9.500a13 13 0 0 1-4.500 8.500zM17 18H7.500a13 13 0 0 0 4.500 8.500zM20 16.500a2 2 0 1 1-.1 0z', 'fill-rule="evenodd"'),
  path('M20 3C10 3 5 9 5 17c0 5 2 8 6 10v6h4v-4h3v4h4v-4h3v4h4v-6c4-2 6-5 6-10C35 9 30 3 20 3zM13 14a4 4 0 1 1-.1 0zM27 14a4 4 0 1 1-.1 0zM20 21l2.500 4h-5z', 'fill-rule="evenodd"'),
  `<text x="20" y="31" text-anchor="middle" font-size="31" font-weight="700">2x</text>`,
  path('M6 6h20l8 6-3 5-6-4h-3v23h-7V13H6z'),
  path('M4 20L20 4h15v15L19 35zM28 8.500a3 3 0 1 0 .1 0z', 'fill-rule="evenodd"'),
].map((d) => svg(40, 40, d));
// 40 x 40
export const NADE_ICON = svg(40, 40, path('M17 6h8v4h5l4 9-3 1-3-6h-3v1a11.5 11.5 0 1 1-8 0z') + line('M15 9.5a3.5 3.5 0 1 1-1-5', 2));
export const BUILD_ICONS = {
  wall: path('M4 27h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM19 27h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H19a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM9 17h10a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM24 17h8a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2z') + line('M10 14l5-9M18 14l5-9M26 14l5-9'),
  gun: path('M6 9h19v2h13v3H25v3h13v3H25v3h-6v5h6l5 9H8l5-9h2v-5H6z'),
  cannon: path('M5 17L31 5l5 10-13 7a9 9 0 1 1-15 1zM15 24a4 4 0 1 0 .1 0z', 'fill-rule="evenodd"') + line('M22 30l12 6'),
  up: path('M20 3l14 13h-8v8H14v-8H6zM14 27h12v3.500H14zM14 33.500h12V37H14z'),
  fix: path('M7 6h19l7 6-7 3H7zM14 17h7l1 20h-9z'),
  take: path('M20 3l10 11h-6v13h-8V14h-6zM5 24h5v8h20v-8h5v13H5z'),
};
export const PART_ICONS = {
  battery: path('M5 12h4V8h7v4h8V8h7v4h4v22H5zM10 19v3h8v-3zM26 16v3h-3v3h3v3h3v-3h3v-3h-3v-3z', 'fill-rule="evenodd"'),
  fuel: path('M12 4h13l8 8v24H7V9h5zM15 7v4h9l-3-4z', 'fill-rule="evenodd"') + '<path d="M13 17l14 14M27 17L13 31" stroke="#222923" stroke-width="3"/>',
  tyres: path('M20 3a17 17 0 1 0 .1 0zM20 11a9 9 0 1 1-.1 0zM20 15a5 5 0 1 0 .1 0z', 'fill-rule="evenodd"'),
  starter: path('M4 13h20v16H4zM26 16h5v3h7v4h-7v3h-5zM8 8h12v3H8z'),
  belt: line('M11 11a8 8 0 0 0 0 16c6 0 10 6 17 6a7 7 0 0 0 0-14c-7 0-10-8-17-8z', 4) + path('M11 16a3 3 0 1 0 .1 0zM28 23a3 3 0 1 0 .1 0z'),
  radiator: path('M5 7h30v4H5zM5 31h30v4H5zM7 12h3v18H7zM12.5 12h3v18h-3zM18.5 12h3v18h-3zM24.5 12h3v18h-3zM30 12h3v18h-3z'),
  gearbox: line('M9 8v24M20 8v24M31 8v12H9', 4) + path('M9 4a4 4 0 1 0 .1 0zM20 4a4 4 0 1 0 .1 0zM31 4a4 4 0 1 0 .1 0zM9 28a4 4 0 1 0 .1 0zM20 28a4 4 0 1 0 .1 0z'),
};
PART_ICONS.wheel = PART_ICONS.tyres; for (const k in PART_ICONS) PART_ICONS[k] = svg(40, 40, PART_ICONS[k]);
for (const k in BUILD_ICONS) BUILD_ICONS[k] = svg(40, 40, BUILD_ICONS[k]);

// A wheel: open(title, items, current) with items = [{ name, note, info, icon, none }], move(dx, dy) with the mouse, close() returns the index or -1
export class Wheel {
  constructor(el) { this.hint = 'Move the mouse to choose'; this.el = el; this.items = null; }
  get isOpen() { return !!this.items; }
  open(title, items, current) {
    this.items = items; this.title = title; this.x = this.y = 0; this.pick = -1; this.at = performance.now(); const n = items.length, half = Math.PI / n, gap = 0.025, p = (r, a) => `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    const ring = items.map((_, i) => { const m = -Math.PI / 2 + i * 2 * half, a = m - half + gap, b = m + half - gap; return `<path class="seg" d="M${p(84, a)}L${p(190, a)}A190 190 0 0 1 ${p(190, b)}L${p(84, b)}A84 84 0 0 0 ${p(84, a)}Z"/>`; }).join('');
    this.el.innerHTML = `<svg class="ring" viewBox="-200 -200 400 400"><circle class="hub" r="81"/>${ring}<path class="tip" d="M0 -78l7 10h-14z"/></svg><div class="mid"><b></b><span></span></div>`;
    items.forEach((it, i) => { const a = -Math.PI / 2 + i * 2 * half, d = document.createElement('div'); d.className = 'opt' + (it.none ? ' none' : '') + (i === current ? ' cur' : ''); d.style.left = 50 + Math.cos(a) * 34.25 + '%'; d.style.top = 50 + Math.sin(a) * 34.25 + '%'; d.innerHTML = it.icon; const s = document.createElement('b'); s.textContent = it.note; d.append(s); this.el.append(d); });
    this.segs = [...this.el.querySelectorAll('.seg')]; this.tip = this.el.querySelector('.tip'); this.segs.forEach((s, i) => s.classList.toggle('none', !!items[i].none)); this.show(current); this.el.hidden = false;
  }
  show(i) { const it = this.items[i], [b, s] = this.el.querySelector('.mid').children; b.textContent = it ? it.name : this.title; s.textContent = it ? it.info : this.hint; }
  move(dx, dy) {
    this.x += dx; this.y += dy; const d = Math.hypot(this.x, this.y); if (d > 90) { this.x *= 90 / d; this.y *= 90 / d; } if (d < 22) return;
    const a = Math.atan2(this.y, this.x), n = this.items.length, i = ((Math.round(((a + Math.PI / 2) / (2 * Math.PI)) * n) % n) + n) % n; this.tip.style.display = 'block'; this.tip.setAttribute('transform', `rotate(${(a * 180) / Math.PI + 90})`);
    if (i !== this.pick) { this.pick = i; this.segs.forEach((s, j) => s.classList.toggle('on', j === i)); this.show(i); }
  }
  close() { this.el.hidden = true; this.items = null; return this.pick; }
}

// marks = [{ a: map angle, c: colour, t: text }]
export function drawCompass(g, look, marks) {
  const w = g.canvas.width, h = g.canvas.height, mid = w / 2, span = 1.15, at = (a) => (Math.atan2(Math.sin(a - look), Math.cos(a - look)) / span) * mid; g.clearRect(0, 0, w, h); g.textAlign = 'center';
  for (let d = 0; d < 360; d += 15) { // map angle 0 = east, clockwise; the compass counts from north
    const x = at(((d - 90) * Math.PI) / 180); if (Math.abs(x) > mid) continue; g.globalAlpha = Math.min(1, (1 - Math.abs(x) / mid) * 2.5); g.fillStyle = '#fff';
    const s = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[d]; g.font = `700 ${s && s.length === 1 ? 30 : 22}px "Barlow Condensed",sans-serif`; g.fillRect(mid + x - 1, 0, 2, s ? 12 : 8); g.fillText(s || d, mid + x, 38);
  }
  const used = []; // the last marks matter most: labels that would overlap one of them are left out
  for (const m of [...marks].reverse()) { const x = Math.max(-mid + 34, Math.min(mid - 34, at(m.a))); g.globalAlpha = 1; g.fillStyle = m.c; g.beginPath(); g.moveTo(mid + x, 44); g.lineTo(mid + x + 8, 55); g.lineTo(mid + x - 8, 55); g.fill(); g.font = '700 22px "Barlow Condensed",sans-serif'; if (!used.some((u) => Math.abs(u - x) < 56)) g.fillText(m.t, mid + x, 75); used.push(x); }
  g.globalAlpha = 1; g.fillStyle = '#ffb52e'; g.fillRect(mid - 1.5, 0, 3, 14);
}
