// Helpers to build low-poly models: a list of coloured parts (boxes, cylinders, free shapes) merged into one mesh.
import * as THREE from '../lib/three.min.js';
export const box = (w, h, d, x, y, z, color, ry = 0, rz = 0) => ({ g: new THREE.BoxGeometry(w, h, d), x, y, z, color, ry, rz });
export const cyl = (r0, r1, h, x, y, z, color, n = 10, rz = 0) => ({ g: new THREE.CylinderGeometry(r0, r1, h, n), x, y, z, color, ry: 0, rz });
export const ball = (r, x, y, z, color) => ({ g: new THREE.IcosahedronGeometry(r, 1), x, y, z, color, ry: 0, rz: 0 });
export function model(parts) { // a part's own corner colours, if it has any, are multiplied by its color
  const gs = parts.map((p) => (p.g.index ? p.g.toNonIndexed() : p.g)), n = gs.reduce((s, g) => s + g.attributes.position.count, 0) * 3;
  const pos = new Float32Array(n), nor = new Float32Array(n), col = new Float32Array(n), m = new THREE.Matrix4(), e = new THREE.Euler(), c = new THREE.Color(); let o = 0;
  parts.forEach((p, i) => {
    const g = gs[i]; m.makeRotationFromEuler(e.set(0, p.ry || 0, p.rz || 0)).setPosition(p.x, p.y, p.z); g.applyMatrix4(m); c.set(p.color ?? '#ffffff');
    const own = g.attributes.color?.array, len = g.attributes.position.count * 3, rgb = [c.r, c.g, c.b];
    pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o);
    for (let j = 0; j < len; j++) col[o + j] = rgb[j % 3] * (own ? own[j] : 1);
    o += len;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
export const solidMat = new THREE.MeshLambertMaterial({ vertexColors: true });

// ---------- free shapes ----------
// Colours here are [r, g, b] in linear light; above 1 is allowed and looks as if it glows in the dark.
const seen = new Map();
export const hex = (s) => { if (typeof s !== 'string') return s; let c = seen.get(s); if (!c) { const k = new THREE.Color(s); seen.set(s, (c = [k.r, k.g, k.b])); } return c; };
export const lit = (c, k) => hex(c).map((v) => v * k); // brighter or darker
export const mix = (a, b, t) => { a = hex(a); b = hex(b); return a.map((v, i) => v + (b[i] - v) * t); };
export const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const TAU = Math.PI * 2, ID = (p) => p, BOX = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]; // faces: -x +x -y +y -z +z
const AXES = { x: [[0, 1, 0], [0, 0, 1]], y: [[1, 0, 0], [0, 0, 1]], z: [[1, 0, 0], [0, 1, 0]] };

// Collects flat-shaded triangles. Each face gets a slightly different brightness (jitter), so nothing looks like plastic.
export class Shape {
  constructor(rnd = seeded(1), jitter = 0.06) { this.p = []; this.n = []; this.c = []; this.rnd = rnd; this.jitter = jitter; this.map = ID; }
  get tris() { return this.p.length / 9; }
  // corners counter-clockwise seen from outside, or in any order with a point `inside`
  tri(a, b, c, ca, cb = ca, cc = ca, inside, k = this.dim(), up) {
    let n = cross(sub(b, a), sub(c, a));
    if (inside && dot(n, sub([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], inside)) < 0) { [b, c, cb, cc] = [c, b, cc, cb]; }
    a = this.map(a); b = this.map(b); c = this.map(c); n = up || unit(cross(sub(b, a), sub(c, a)));
    this.p.push(...a, ...b, ...c); this.n.push(...n, ...n, ...n);
    for (const q of [ca, cb, cc]) { const v = hex(q); this.c.push(v[0] * k, v[1] * k, v[2] * k); }
  }
  dim() { return 1 + (this.rnd() - 0.5) * 2 * this.jitter; }
  quad(a, b, c, d, ca, cb = ca, cc = cb, cd = ca, inside) { const k = this.dim(); this.tri(a, b, c, ca, cb, cc, inside, k); this.tri(a, c, d, ca, cc, cd, inside, k); }

  // A box with its middle at (x, y, z). rot = [rx, ry, rz], top = how wide the upper end is compared to the lower one, skip = faces nobody sees, e.g. '-y'
  box(w, h, d, x, y, z, color, { rot, top = 1, skip = '' } = {}) {
    const [tx, tz] = Array.isArray(top) ? top : [top, top], m = rot && new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)), v = new THREE.Vector3(), q = [];
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { v.set((i * w) / 2 * (j > 0 ? tx : 1), (j * h) / 2, (k * d) / 2 * (j > 0 ? tz : 1)); if (m) v.applyMatrix4(m); q.push([v.x + x, v.y + y, v.z + z]); }
    const names = ['-x', '+x', '-y', '+y', '-z', '+z'], one = this.dim(), old = this.jitter; this.jitter = old / 2;
    BOX.forEach((f, i) => { if (!skip.includes(names[i])) this.quad(...f.map((j) => q[j]), lit(color, one)); }); this.jitter = old;
  }

  // Skin over a row of rings. ring = { x, y, z, a, b, c, e, w }: a, b = radii (axis y: along x and z; axis x: along y and z),
  // c = colour of the band up to the next ring, e = its colour at the far end, either may be a function of the side; w = pushes a corner along the axis (torn edges)
  loft(rings, n, { axis = 'y', cap = '', turn = 0.5, shape } = {}) {
    const [U, V] = AXES[axis] || axis, W = cross(V, U).map((v) => (axis === 'y' ? v : -v)); // W points along the axis
    const pts = rings.map((r, i) => Array.from({ length: n }, (_, j) => {
      const t = ((j + turn) / n) * TAU, k = shape ? shape(t, i) : 1, [u, v] = [r.U || U, r.V || V], c = Math.cos(t) * r.a * k, s = Math.sin(t) * (r.b ?? r.a) * k, w = r.w ? r.w(j) : 0;
      return [0, 1, 2].map((q) => [r.x || 0, r.y || 0, r.z || 0][q] + u[q] * c + v[q] * s + W[q] * w);
    }));
    const at = (c, j) => (typeof c === 'function' ? c(j) : c), mid = (i) => [rings[i].x || 0, rings[i].y || 0, rings[i].z || 0];
    for (let i = 0; i + 1 < rings.length; i++) {
      const A = mid(i), B = mid(i + 1), inside = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
      for (let j = 0; j < n; j++) { const k = (j + 1) % n, c = at(rings[i].c, j); if (!c) continue; const e = at(rings[i].e, j) || c; this.quad(pts[i][j], pts[i][k], pts[i + 1][k], pts[i + 1][j], c, c, e, e, inside); }
    }
    for (const [name, i, o] of [['a', 0, 1], ['b', rings.length - 1, rings.length - 2]]) if (cap.includes(name)) { const c = at(rings[i].k || rings[i].c || rings[o].c, 0), m = mid(i); for (let j = 0; j < n; j++) this.tri(m, pts[i][j], pts[i][(j + 1) % n], c, c, c, mid(o)); }
    return pts;
  }
  // A side view [x, y] cut out of a slab w thick, middle at z, with bevelled edges in a lighter, worn colour
  plate(pts, w, color, { z = 0, bevel = 0.25, edge = lit(color, 1.5) } = {}) {
    const N = pts.length, area = pts.reduce((t, p, i) => { const q = pts[(i + 1) % N]; return t + p[0] * q[1] - q[0] * p[1]; }, 0); if (area < 0) pts = [...pts].reverse();
    const left = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(p[1] - q[1]) / l, (q[0] - p[0]) / l]; }, h = w / 2, b = Math.min(bevel, h);
    const small = pts.map((p, i) => { const m = left(pts[(i + N - 1) % N], p), n = left(p, pts[(i + 1) % N]), k = b / Math.max(0.35, 1 + m[0] * n[0] + m[1] * n[1]); return [p[0] + (m[0] + n[0]) * k, p[1] + (m[1] + n[1]) * k]; });
    const at = (p, d) => [p[0], p[1], z + d], one = this.dim();
    for (let [i, j, k] of THREE.ShapeUtils.triangulateShape(small.map((p) => new THREE.Vector2(...p)), [])) {
      const [A, B, C] = [small[i], small[j], small[k]]; if ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0) [j, k] = [k, j];
      this.tri(at(small[i], h), at(small[j], h), at(small[k], h), color, color, color, undefined, one); this.tri(at(small[i], -h), at(small[k], -h), at(small[j], -h), color, color, color, undefined, one);
    }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, p = pts[i], q = pts[j], P = small[i], Q = small[j]; this.quad(at(p, b - h), at(q, b - h), at(q, h - b), at(p, h - b), color); this.quad(at(p, h - b), at(q, h - b), at(Q, h), at(P, h), edge); this.quad(at(P, -h), at(Q, -h), at(q, b - h), at(p, b - h), edge); }
  }
  // Turned on a lathe along x: steps = [x, radius, colour]. hole = radius of the bore at the far end
  rod(steps, y = 0, z = 0, n = 10, hole = 0) {
    const r = steps.map(([x, a, c], i) => ({ x, y, z, a: Math.max(a, 0.01), b: Math.max(a, 0.01), c: c || steps.slice(0, i).reverse().find((q) => q[2])?.[2] || steps[0][2] })), l = r[r.length - 1];
    for (let i = 1; i < r.length; i++) if (r[i].x <= r[i - 1].x) r[i].x = r[i - 1].x + 0.02;
    if (hole) r.push({ ...l, x: l.x + 0.03, a: hole, b: hole, k: '#050505' }); this.loft(r, n, { axis: 'x', cap: 'ab' });
  }
  // a bent tube through points [x, y, z, radius]; colour goes from c to e. Radius 0 at the end makes a tip
  tube(points, n, c, e = c, cap = '') {
    let U; const N = points.length, rings = points.map((p, i) => {
      const t = unit(sub(points[Math.min(N - 1, i + 1)], points[Math.max(0, i - 1)])); if (!U) U = unit(cross(t, Math.abs(t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])); const V = unit(cross(t, U)); U = unit(cross(V, t));
      return { x: p[0], y: p[1], z: p[2], a: p[3], U, V, c: mix(c, e, i / (N - 1)), e: mix(c, e, Math.min(1, (i + 1) / (N - 1))) };
    });
    const tip = rings[N - 1].a === 0 ? rings.pop() : null, pts = this.loft(rings, n, { cap });
    if (tip) { const l = rings[rings.length - 1], q = pts[pts.length - 1]; for (let j = 0; j < n; j++) this.tri(q[j], q[(j + 1) % n], [tip.x, tip.y, tip.z], l.c, l.c, hex(e), [l.x, l.y, l.z]); }
  }
  // a lumpy ball: rough = how uneven, under = brightness at the bottom, detail 0 = 20 faces, 1 = 80, out = only the half facing that way
  blob(x, y, z, rx, ry, rz, color, { rough = 0.15, detail = 1, under = 1, tip, out } = {}) {
    const g = new THREE.IcosahedronGeometry(1, detail).attributes.position.array, bump = new Map(), P = [];
    for (let i = 0; i < g.length; i += 3) { const key = [g[i], g[i + 1], g[i + 2]].map((v) => Math.round(v * 500)).join(); if (!bump.has(key)) bump.set(key, 1 + (this.rnd() - 0.5) * 2 * rough); const k = bump.get(key); P.push([x + g[i] * rx * k, y + g[i + 1] * ry * k, z + g[i + 2] * rz * k]); }
    const shade = (p) => { const f = Math.max(0, Math.min(1, (p[1] - y + ry) / (2 * ry))), c = tip ? mix(color, tip, f * f) : hex(color); return lit(c, under + (1 - under) * f); };
    for (let i = 0; i < P.length; i += 3) if (!out || dot(out, unit(cross(sub(P[i + 1], P[i]), sub(P[i + 2], P[i])))) > -0.25) this.tri(P[i], P[i + 1], P[i + 2], shade(P[i]), shade(P[i + 1]), shade(P[i + 2]));
  }
  // A leaf seen from both sides, lit as if it faced the sky. a = heading, up = steepness at the base, drop = how much the tip hangs, parts = 1 (a kite) or 2
  leaf(x, y, z, a, up, len, wide, drop, c, e = c, parts = 1) {
    const cs = Math.cos(a), sn = Math.sin(a), at = (f, side) => { const r = len * f * Math.cos(up), h = len * f * Math.sin(up) - drop * f * f; return [x + cs * r - sn * side, y + h, z + sn * r + cs * side]; };
    const up1 = unit([cs * 0.35, 1, sn * 0.35]), w = wide / 2, k = this.dim(), two = (p, q, r, cp, cq, cr) => { this.tri(p, q, r, cp, cq, cr, undefined, k, up1); this.tri(p, r, q, lit(cp, 0.72), lit(cr, 0.72), lit(cq, 0.72), undefined, k, up1); };
    if (parts === 1) { const L = at(0.45, w), R = at(0.45, -w), m = mix(c, e, 0.5); two(at(0, 0), L, R, c, m, m); two(L, at(1, 0), R, m, e, m); return; }
    const L = at(0.35, w), R = at(0.35, -w), L2 = at(0.72, w * 0.75), R2 = at(0.72, -w * 0.75), m = mix(c, e, 0.4), m2 = mix(c, e, 0.75);
    two(at(0, 0), L, R, c, m, m); two(L, L2, R2, m, m2, m2); two(L, R2, R, m, m2, m); two(L2, at(1, 0), R2, m2, e, m2);
  }
  shade(f, from = 0) { for (let i = from; i < this.p.length; i += 3) { const k = f(this.p[i], this.p[i + 1], this.p[i + 2]); this.c[i] *= k; this.c[i + 1] *= k; this.c[i + 2] *= k; } return this; } // bake light and dirt into the corners
  part(x = 0, y = 0, z = 0) {
    const g = new THREE.BufferGeometry(), f = (a) => new THREE.Float32BufferAttribute(a, 3);
    g.setAttribute('position', f(this.p)); g.setAttribute('normal', f(this.n)); g.setAttribute('color', f(this.c)); return { g, x, y, z, ry: 0, rz: 0 };
  }
}
