// What things are made of: every texture here is painted with math, so there are no image files to load.
// A texture is two small pictures: colour + shininess, and bumps + "keep this colour" (mortar, daisies, rivets).
import * as THREE from 'three';

const S = 256, TAU = Math.PI * 2;
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t, clamp = v => Math.min(1, Math.max(0, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// smooth random numbers that repeat perfectly from tile to tile
function noise(nx, ny, seed) {
  const r = rng(seed), a = Float32Array.from({ length: nx * ny }, r);
  return (x, y) => {
    x *= nx; y *= ny; const x0 = Math.floor(x), y0 = Math.floor(y); let u = x - x0, v = y - y0; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const g = (i, j) => a[(((j % ny) + ny) % ny) * nx + (((i % nx) + nx) % nx)];
    return mix(mix(g(x0, y0), g(x0 + 1, y0), u), mix(g(x0, y0 + 1), g(x0 + 1, y0 + 1), u), v);
  };
}
export const fbm = (nx, ny, oct, seed) => { const l = Array.from({ length: oct }, (_, i) => noise(nx << i, ny << i, seed + i * 7)); return (x, y) => { let s = 0, a = 0.5, t = 0; for (const f of l) { s += f(x, y) * a; t += a; a *= 0.5; } return s / t; }; };
// pebbles: distance to the edge between two cells, and which cell it is
function cells(n, seed) {
  const r = rng(seed), p = Array.from({ length: n * n }, () => [r(), r(), r()]);
  return (x, y) => {
    x *= n; y *= n; const cx = Math.floor(x), cy = Math.floor(y); let a = 9, b = 9, id = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = p[((cy + j + n) % n) * n + ((cx + i + n) % n)], d = Math.hypot(cx + i + q[0] - x, cy + j + q[1] - y); if (d < a) { b = a; a = d; id = q[2]; } else if (d < b) b = d; }
    return [b - a, id, a];
  };
}
// each painter gives, for a spot x,y (0 to 1): [height, red, green, blue, roughness, keep this colour]
const PAINT = {
  plastic() { const n = fbm(8, 8, 3, 4); return (x, y) => { const e = Math.min(x, y, 1 - x, 1 - y), g = 1 - step(0.004, 0.014, e), c = 1 - g * 0.13; return [1 - g * 0.6, c, c, c, 0.4 + n(x, y) * 0.12 + g * 0.3, 0]; }; },
  grass() {
    const b = fbm(64, 24, 2, 11), c = fbm(4, 4, 4, 12), f = cells(9, 15);
    return (x, y) => {
      const h = b(x, y), k = c(x, y), [, id, d] = f(x, y), fl = id > 0.93 && d < 0.13 ? 1 : 0, v = 0.6 + h * 0.62;
      if (fl) return [1, ...(d < 0.05 ? [1, 0.8, 0.15] : id > 0.965 ? [1, 0.98, 0.95] : [1, 0.75, 0.9]), 0.8, 1];
      return [h, v * mix(0.8, 1.12, k), v * mix(0.92, 1.05, k), v * mix(0.85, 0.75, k), 0.95, 0];
    };
  },
  wood() {
    const g = fbm(3, 48, 3, 21), w = fbm(3, 4, 2, 22), r = Array.from({ length: 4 }, rng(9));
    return (x, y) => {
      const p = Math.floor(y * 4), fy = y * 4 - p, off = r[p], cut = Math.abs(((x + off) % 1) - 0.5), e = Math.min(fy, 1 - fy), groove = 1 - step(0.012, 0.05, Math.min(e, cut * 4));
      const n = g(x + off, y + w(x, y) * 0.05), v = mix(0.74, 1.06, n) * mix(0.86, 1.05, r[p]) * (1 - groove * 0.5);
      const nail = Math.hypot((cut - 0.02) * 4, (Math.abs(fy - 0.5) - 0.3)) < 0.03;
      return nail ? [0.7, 0.32, 0.3, 0.3, 0.45, 1] : [n * 0.35 + 0.65 - groove * 0.65, v, v * 0.96, v * 0.9, 0.72, 0];
    };
  },
  brick() {
    const n = fbm(24, 24, 3, 31), r = Array.from({ length: 32 }, rng(5));
    return (x, y) => {
      const row = Math.floor(y * 8), sx = x * 4 + (row % 2) * 0.5, c = ((Math.floor(sx) % 4) + 4) % 4, fx = sx - Math.floor(sx), fy = y * 8 - row, k = n(x, y);
      const e = Math.min(Math.min(fx, 1 - fx) * 2, Math.min(fy, 1 - fy)), m = 1 - step(0.05, 0.13, e + (k - 0.5) * 0.05), v = mix(0.72, 1.06, r[row * 4 + c]) * mix(0.88, 1.06, k);
      return m > 0.5 ? [0.1 + k * 0.1, 0.78 * mix(0.85, 1.05, k), 0.75 * mix(0.85, 1.05, k), 0.7 * mix(0.85, 1.05, k), 0.97, 1] : [1 - m + k * 0.12, v, v * 0.98, v * 0.96, 0.86, 0];
    };
  },
  ice() { const c = cells(4, 41), n = fbm(6, 6, 4, 42); return (x, y) => { const k = n(x, y), [e] = c(x + (k - 0.5) * 0.12, y + (k - 0.5) * 0.12), cr = 1 - step(0.0, 0.035, e), v = mix(0.86, 1.12, k); return [0.7 + k * 0.3 - cr * 0.25, v, v, v * 1.02, 0.1 + k * 0.16 + cr * 0.3, cr * 0.5]; }; },
  metal() { // smooth, very finely brushed, with thin lines between the plates
    const g = noise(3, 256, 51), n = fbm(3, 3, 3, 52);
    return (x, y) => { const s = g(x, y), k = n(x, y), gr = 1 - step(0.002, 0.007, Math.min(x, y, 1 - x, 1 - y)), v = mix(0.985, 1.01, s) * mix(0.97, 1.03, k) * (1 - gr * 0.22); return [0.5 + s * 0.003 - gr * 0.16, v, v, v, 0.21 + s * 0.05 + k * 0.08 + gr * 0.3, 0]; };
  },
  stone() { const c = cells(6, 61), n = fbm(16, 16, 4, 62); return (x, y) => { const k = n(x, y), [e, id] = c(x + (k - 0.5) * 0.05, y + (k - 0.5) * 0.05), h = step(0.02, 0.24, e), v = mix(0.68, 1.04, id) * mix(0.8, 1.1, k) * mix(0.45, 1, h); return [h * 0.85 + k * 0.25, v, v, v * 1.01, 0.9, 0]; }; },
  tiles() {
    const n = fbm(5, 5, 4, 71);
    return (x, y) => { const a = Math.floor(x * 2), b = Math.floor(y * 2), fx = x * 2 - a, fy = y * 2 - b, e = Math.min(fx, 1 - fx, fy, 1 - fy), g = 1 - step(0.012, 0.03, e), k = n(x, y), v = ((a + b) % 2 ? 0.8 : 1) * mix(0.93, 1.05, k); return g > 0.5 ? [0, 0.72, 0.71, 0.7, 0.9, 1] : [1 - g, v, v, v, 0.13 + k * 0.1, 0]; };
  },
  sand() { const n = fbm(5, 5, 3, 81), f = noise(128, 128, 82); return (x, y) => { const k = n(x, y), r = Math.sin((y * 9 + k * 2.6) * TAU) * 0.5 + 0.5, v = mix(0.86, 1.05, r * 0.6 + k * 0.4) * mix(0.92, 1.07, f(x, y)); return [r * 0.55 + f(x, y) * 0.2, v, v * 0.985, v * 0.95, 0.95, 0]; }; },
  snow() { const n = fbm(4, 4, 4, 91), f = noise(128, 128, 92); return (x, y) => { const k = n(x, y), s = f(x, y), v = mix(0.88, 1.03, k); return [k * 0.9 + s * 0.08, v * 0.985, v * 0.995, Math.min(1, v * 1.03), s > 0.93 ? 0.25 : 0.85, 0]; }; },
  cloth() { return (x, y) => { const u = x * 32, v = y * 32, o = (Math.floor(u) + Math.floor(v)) % 2, a = Math.sin((u % 1) * Math.PI), b = Math.sin((v % 1) * Math.PI), h = o ? a * mix(0.7, 1, b) : b * mix(0.7, 1, a), c = mix(0.76, 1.04, h); return [h, c, c, c, 1, 0]; }; },
  water() { const n = fbm(5, 5, 4, 101), c = cells(5, 102); return (x, y) => { const k = n(x, y), [e] = c(x + (k - 0.5) * 0.2, y + (k - 0.5) * 0.2), l = (1 - step(0, 0.14, e)) * 0.32, v = mix(0.82, 1.02, k) + l; return [k * 0.8 + l * 0.5, v, v, v, 0.12, 0]; }; },
  lava() { const n = fbm(5, 5, 4, 111), c = cells(5, 112); return (x, y) => { const k = n(x, y), [e] = c(x + (k - 0.5) * 0.22, y + (k - 0.5) * 0.22), cr = step(0.05, 0.3, e + (k - 0.5) * 0.3); return [cr, ...(cr > 0.02 ? [0.2 + k * 0.1, 0.09 + k * 0.05, 0.07] : [1, 1, 1]), 0.95, cr]; }; },
};
// how big the pattern is (in blocks), how bumpy, how shiny, how metallic. lines = thin lines between plates, which round things don't get
const KINDS = {
  plastic: { tile: 4, bump: 0.5, lines: 1 }, neon: { flat: 0.6 }, glass: { flat: 0.05 }, wood: { tile: 8, bump: 1.4 }, grass: { tile: 9, bump: 1.6, macro: 1 }, brick: { tile: 8, bump: 1.9 }, ice: { tile: 11, bump: 0.7 },
  metal: { tile: 8, bump: 1, metal: 0.8, lines: 1 }, stone: { tile: 11, bump: 2.6, macro: 0.6 }, tiles: { tile: 8, bump: 1 }, sand: { tile: 9, bump: 1.1, macro: 0.7 }, snow: { tile: 12, bump: 1.6, macro: 0.4 }, cloth: { tile: 3, bump: 1 },
  water: { tile: 15, bump: 1.2, flow: 1 }, lava: { tile: 14, bump: 2.2, flow: 0.35 },
};
const texes = {}; let sharp = 8;
function pictures(kind) {
  if (texes[kind]) return texes[kind];
  const paint = PAINT[kind]?.(), n = paint ? S : 1, c = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4), h = new Float32Array(n * n), by = v => Math.round(clamp(v) * 255);
  if (!paint) { c.set([255, 255, 255, by(KINDS[kind]?.flat ?? 0.5)]); b.set([128, 128, 128, 0]); }
  else {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, q = paint(x / n, y / n); h[i] = q[0]; c.set([by(q[1]), by(q[2]), by(q[3]), by(q[4])], i * 4); b[i * 4 + 2] = by(q[0]); b[i * 4 + 3] = by(q[5]); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = h[y * n + (x + n - 1) % n] - h[y * n + (x + 1) % n], dy = h[((y + n - 1) % n) * n + x] - h[((y + 1) % n) * n + x], l = Math.hypot(dx, dy, 0.45); b[i * 4] = by(dx / l * 0.5 + 0.5); b[i * 4 + 1] = by(dy / l * 0.5 + 0.5); }
  }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = n > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = n > 1; t.anisotropy = sharp; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return (texes[kind] = [tex(c, true), tex(b)]);
}
// how clear the ground stays far away. This costs a lot, so slow computers get less of it
export function setSharp(q) { const a = [1, 4, 8][q]; if (a === sharp) return; sharp = a; for (const t of Object.values(texes).flat()) { t.anisotropy = a; t.needsUpdate = true; } }
// little pictures of each material for Studio's menu
export function swatch(kind, color, size = 40) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), d = g.createImageData(size, size), paint = PAINT[kind]?.(), k = new THREE.Color(color), rgb = [k.r, k.g, k.b].map(v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)), z = kind === 'cloth' ? 0.35 : 0.5;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const q = paint ? paint(x / size * z, y / size * z) : [0.5, 1, 1, 1, 0.5, 0], light = kind === 'neon' ? 1.25 - Math.hypot(x / size - 0.5, y / size - 0.5) * 0.5 : kind === 'glass' ? ((x + y) % size < size * 0.35 ? 1.5 : 1.1) : 1.08 - y / size * 0.14;
    for (let i = 0; i < 3; i++) d.data[(y * size + x) * 4 + i] = 255 * clamp(mix(rgb[i] * q[i + 1], q[i + 1], q[5]) * light); d.data[(y * size + x) * 4 + 3] = kind === 'glass' ? 170 : 255;
  }
  g.putImageData(d, 0, 0); return c;
}

// ---------- shapes ----------
const geo = (pos, nor, uv, idx, flag, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('flag', new THREE.Float32BufferAttribute(flag || new Float32Array(pos.length / 3), 1)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (idx) g.setIndex(idx); return g; };
// A box whose corners all sit at the same point until the shader pulls them apart, so edges stay equally round at any size.
function softBox() {
  const pos = [], nor = [], uv = [], idx = [], at = {}, key = (c, n) => c.join() + '|' + n;
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const u of [-1, 1]) for (const v of [-1, 1]) { const c = [0, 0, 0], n = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = u; c[(a + 2) % 3] = v; n[a] = s; at[key(c, a)] = pos.length / 3; pos.push(...c.map(q => q / 2)); nor.push(...n); uv.push(u / 2 + 0.5, v / 2 + 0.5); }
  const P = i => { const p = new THREE.Vector3().fromArray(pos, i * 3).multiplyScalar(2), n = new THREE.Vector3().fromArray(nor, i * 3); return p.multiplyScalar(0.8).addScaledVector(n, 0.2); };
  const tri = (a, b, c) => { const A = P(a), n = P(b).sub(A).cross(P(c).sub(A)); idx.push(a, ...(n.dot(A) > 0 ? [b, c] : [c, b])); }, quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const id = (c, a) => at[key(c, a)], c3 = (a, s, b, u, d, v) => { const c = [0, 0, 0]; c[a] = s; c[b] = u; c[d] = v; return c; };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, d = (a + 2) % 3; for (const s of [-1, 1]) quad(id(c3(a, s, b, -1, d, -1), a), id(c3(a, s, b, 1, d, -1), a), id(c3(a, s, b, 1, d, 1), a), id(c3(a, s, b, -1, d, 1), a));
    for (const s of [-1, 1]) for (const u of [-1, 1]) quad(id(c3(a, s, b, u, d, -1), a), id(c3(a, s, b, u, d, 1), a), id(c3(a, s, b, u, d, 1), b), id(c3(a, s, b, u, d, -1), b)); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id([x, y, z], 0), id([x, y, z], 1), id([x, y, z], 2));
  return geo(pos, nor, uv, idx, new Float32Array(pos.length / 3).fill(1));
}
function softCylinder(n = 36) {
  const pos = [], nor = [], uv = [], idx = [], flag = [], V = (p, q, u, v, f) => { pos.push(...p); nor.push(...q); uv.push(u, v); flag.push(f); return pos.length / 3 - 1; };
  for (const y of [-1, 1]) { const mid = V([0, y / 2, 0], [0, y, 0], 0.5, 0.5, 2); for (let i = 0; i <= n; i++) { const a = i / n * TAU, x = Math.cos(a), z = Math.sin(a), c = V([x / 2, y / 2, z / 2], [0, y, 0], i / n, 0.5, 2); V([x / 2, y / 2, z / 2], [x, 0, z], i / n, y / 2 + 0.5, 2); if (i) { const p = c - 2; idx.push(...(y > 0 ? [mid, c, p] : [mid, p, c]), ...(y > 0 ? [p, c, c + 1, p, c + 1, p + 1] : [p, c + 1, c, p, p + 1, c + 1])); } } }
  const row = 1 + (n + 1) * 2; for (let i = 0; i < n; i++) { const a = 1 + i * 2 + 1, b = a + 2; idx.push(a, a + row, b, b, a + row, b + row); }
  return geo(pos, nor, uv, idx, flag);
}
function wedge() { // the slope goes up toward -Z
  const pos = [], nor = [], uv = [], face = (n, ...p) => { for (let i = 2; i < p.length; i++) for (const q of [p[0], p[i - 1], p[i]]) { pos.push(...q); nor.push(...n); uv.push(q[0] + 0.5, q[1] + 0.5); } }, k = Math.SQRT1_2, h = 0.5;
  const A = [-h, -h, h], B = [h, -h, h], C = [h, -h, -h], D = [-h, -h, -h], E = [-h, h, -h], G = [h, h, -h];
  face([0, k, k], A, B, G, E); face([0, -1, 0], D, C, B, A); face([0, 0, -1], C, D, E, G); face([-1, 0, 0], A, E, D); face([1, 0, 0], B, C, G); return geo(pos, nor, uv);
}
// tools: little lathe and box pieces, squashed into 1x1x1 like every other shape. Shade 1 = the part's own colour.
function model(list) {
  const pos = [], nor = [], uv = [], col = [];
  for (const [g0, x, y, z, shade, tilt = 0, roll = 0] of list) { const g = g0.rotateX(tilt).rotateZ(roll).translate(x, y, z), f = g.index ? g.toNonIndexed() : g, a = f.attributes; pos.push(...a.position.array); nor.push(...a.normal.array); uv.push(...a.uv.array); for (let i = 0; i < a.position.count; i++) col.push(...(Array.isArray(shade) ? shade : [shade, shade, shade])); }
  return geo(pos, nor, uv, null, null, col);
}
const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), cy = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n), GOLD = [1, 0.72, 0.12], DARK = [0.07, 0.06, 0.1], LEATHER = [0.3, 0.13, 0.06];
const blade = (w, h, d, tip) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - tip); s.lineTo(0, h / 2); s.lineTo(-w / 2, h / 2 - tip); return new THREE.ExtrudeGeometry(s, { depth: d * 0.3, bevelEnabled: true, bevelThickness: d * 0.35, bevelSize: w * 0.22, bevelOffset: -w * 0.22, bevelSegments: 1 }).translate(0, 0, -d * 0.15); };
export const GEO = {
  box: softBox(), ball: new THREE.SphereGeometry(0.5, 28, 18), cylinder: softCylinder(), wedge: wedge(),
  sword: model([[blade(0.52, 0.74, 0.6, 0.14), 0, 0.13, 0, 1], [bx(0.12, 0.5, 0.8), 0, 0.06, 0, 0.7], [bx(1, 0.055, 0.9), 0, -0.26, 0, GOLD], [bx(0.18, 0.09, 1), 0.41, -0.235, 0, GOLD], [bx(0.18, 0.09, 1), -0.41, -0.235, 0, GOLD], [cy(0.15, 0.15, 0.17, 10), 0, -0.37, 0, LEATHER], [new THREE.SphereGeometry(0.5, 10, 8).scale(0.44, 0.09, 0.7), 0, -0.462, 0, [0.9, 0.1, 0.25]]]),
  pan: model([[cy(0.5, 0.42, 1, 28).rotateX(Math.PI / 2).scale(1, 0.54, 0.62), 0, 0.23, 0, 1], [cy(0.42, 0.42, 0.1, 28).rotateX(Math.PI / 2).scale(1, 0.54, 1), 0, 0.23, 0.3, 0.55], [bx(0.13, 0.3, 0.4), 0, -0.14, 0, 0.5], [cy(0.085, 0.1, 0.27, 12).scale(1, 1, 3), 0, -0.36, 0, LEATHER]]),
  blaster: model([[bx(0.74, 0.4, 0.62), 0, 0.2, 0.14, 1], [cy(0.32, 0.26, 0.34, 14).rotateX(Math.PI / 2), 0, 0.2, -0.33, 0.35], [cy(0.17, 0.17, 0.04, 14).rotateX(Math.PI / 2), 0, 0.2, -0.485, [0.2, 0.95, 1]], [bx(0.9, 0.12, 0.3), 0, 0.2, 0.12, [0.95, 0.95, 1]], [bx(0.3, 0.1, 0.36), 0, 0.45, 0.08, 0.35], [bx(0.5, 0.52, 0.18), 0, -0.22, 0.27, DARK, -0.2], [cy(0.34, 0.34, 0.06, 14).rotateX(Math.PI / 2), 0, 0.2, 0.02, 0.45]]),
};
GEO.spawn = GEO.box; for (const [k, g] of Object.entries(GEO)) if (!g.attributes.flag) g.setAttribute('flag', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(k === 'ball' ? -1 : 0), 1));

// ---------- the shader ----------
export const U = { uTime: { value: 0 }, uGlow: { value: 0.65 } }; // shared by every material
let faceTex; // the smiley on spawn pads
const spawnFace = () => {
  if (faceTex) return faceTex; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#ff8f3d'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(20, 20, 216, 216, 54); g.fill(); g.strokeStyle = '#fff6c9'; g.lineWidth = 7; g.stroke();
  g.fillStyle = g.strokeStyle = '#1d1b3a'; g.lineCap = 'round'; for (const x of [96, 160]) { g.beginPath(); g.ellipse(x, 104, 13, 22, 0, 0, 7); g.fill(); } g.fillStyle = '#fff'; for (const x of [100, 164]) { g.beginPath(); g.arc(x, 97, 5, 0, 7); g.fill(); }
  g.lineWidth = 15; g.beginPath(); g.arc(128, 124, 52, 0.4, 2.74); g.stroke(); g.fillStyle = '#ff7f9c'; for (const x of [62, 194]) { g.beginPath(); g.ellipse(x, 142, 14, 9, 0, 0, 7); g.fill(); }
  faceTex = new THREE.CanvasTexture(c); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 8; return faceTex;
};
const VERT = `varying vec3 vP; varying vec3 vNo; varying vec3 vF; varying float vR; attribute float flag; uniform float uTile;`;
const BEGIN = `
  mat4 PM = modelMatrix;
  #ifdef USE_INSTANCING
    PM = modelMatrix * instanceMatrix;
  #endif
  vec3 SZ = max(vec3(length(PM[0].xyz), length(PM[1].xyz), length(PM[2].xyz)), vec3(1e-4));
  float bv = flag > .5 ? min(.11, min(SZ.x, min(SZ.y, SZ.z)) * .16) : 0.;
  vec3 transformed = bv > 0. ? (position * (SZ - 2. * bv) + objectNormal * bv) / SZ : position;
  vP = (transformed + .5) * SZ; vNo = objectNormal / SZ; vF = vec3(flag > 1.5 ? uv.x * max(1., floor(1.57 * (SZ.x + SZ.z) / uTile + .5)) : -1., position.xz); vR = (flag > 1.5 || flag < -.5) && max(SZ.x, SZ.z) < uTile * 4. ? 1. : 0.;`;
const FRAG = `varying vec3 vP; varying vec3 vNo; varying vec3 vF; varying float vR; uniform sampler2D tC; uniform sampler2D tN; uniform float uTile; uniform float uBump; uniform float uMacro; uniform float uTime; uniform float uGlow; uniform float uFlow;
#ifdef FACE
uniform sampler2D tF;
#endif
vec2 pUV, pX, pY; vec4 cc, cn;`;
const COLOR = `
  { vec3 an = abs(vNo); an.y *= 1.02; vec3 dX = dFdx(vP) / uTile, dY = dFdy(vP) / uTile, q = vP / uTile; float top = max(an.x, an.z);
    if (an.y >= top) { pUV = q.xz; pX = dX.xz; pY = dY.xz; }
    else if (vF.x >= 0.) { pUV = vec2(vF.x, q.y); pX = vec2(dFdx(vF.x), dX.y); pY = vec2(dFdy(vF.x), dY.y); }
    else if (an.x > an.z) { pUV = q.zy; pX = dX.zy; pY = dY.zy; } else { pUV = q.xy; pX = dX.xy; pY = dY.xy; }
  #ifdef LINES
    if (vR > .5) pUV = abs(mod(pUV, 2.) - 1.) * .94 + .03;
  #endif
  #ifdef FLOW
    vec2 o = uTime * uFlow * vec2(.035, .022); vec4 a = textureGrad(tC, pUV + o, pX, pY), b = textureGrad(tC, pUV * 1.37 - o.yx + .37, pX * 1.37, pY * 1.37), c = textureGrad(tN, pUV + o, pX, pY), d = textureGrad(tN, pUV * 1.37 - o.yx + .37, pX * 1.37, pY * 1.37);
    #ifdef LAVA
      cc = c.w < d.w ? a : b; cn = c.w < d.w ? c : d;
    #else
      cc = (a + b) * .5; cn = (c + d) * .5;
    #endif
  #else
    cc = textureGrad(tC, pUV, pX, pY); cn = textureGrad(tN, pUV, pX, pY);
  #endif
    if (uMacro > 0.) { float m = textureGrad(tN, pUV * .093 + .21, pX * .093, pY * .093).z; cc.rgb *= mix(1., .72 + m * .56, uMacro); }
    diffuseColor.rgb = mix(diffuseColor.rgb * cc.rgb, cc.rgb, cn.w);
  #ifdef FACE
    if (an.y >= top && vNo.y > 0.) diffuseColor.rgb = texture2D(tF, vec2(vF.y + .5, .5 - vF.z)).rgb;
  #endif
  }`;
const NORMAL = `
  { vec2 k = (cn.xy * 2. - 1.) * uBump; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), a = cross(q1, normal), b = cross(normal, q0), T = a * pX.x + b * pY.x, B = a * pX.y + b * pY.y; float d = max(dot(T, T), dot(B, B)); if (d > 0.) normal = normalize(normal + (T * k.x + B * k.y) * inversesqrt(d)); }`;
const GLOW = `
  #ifdef NEON
    totalEmissiveRadiance += diffuseColor.rgb * uGlow; diffuseColor.rgb *= .55;
  #endif
  #ifdef LAVA
    totalEmissiveRadiance += diffuseColor.rgb * (1. - smoothstep(0., .6, cn.w)) * uGlow * (1.1 + .25 * sin(uTime * 1.3 + pUV.x * 5. + pUV.y * 4.));
  #endif`;
// cheap = the simple version for slow computers and phones
export function partMaterial(kind, { cheap = false, clear = false, tinted = false } = {}) {
  const k = KINDS[kind] || KINDS.plastic, face = kind === 'spawn', m = cheap ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1, metalness: k.metal || 0, envMapIntensity: k.metal ? 1.6 : 0.9 });
  m.defines ||= {}; if (kind === 'neon') m.defines.NEON = ''; if (k.flow) m.defines.FLOW = ''; if (kind === 'lava') m.defines.LAVA = ''; if (face) m.defines.FACE = ''; if (k.metal && !cheap) m.defines.METAL = ''; if (k.lines) m.defines.LINES = '';
  m.transparent = clear; m.vertexColors = tinted; m.dithering = true;
  const [c, n] = pictures(face ? 'plastic' : kind), u = { tC: { value: c }, tN: { value: n }, uTile: { value: k.tile || 4 }, uBump: { value: (k.bump || 0) * (cheap ? 0.7 : 1) }, uMacro: { value: k.macro || 0 }, uFlow: { value: k.flow || 0 }, ...U, ...(face ? { tF: { value: spawnFace() } } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <begin_vertex>', BEGIN);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * cc.a, .04, 1.);').replace('#include <normal_fragment_maps>', NORMAL).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + GLOW)
      // shiny things mirror how bright the sky is more than its color, so gold stays gold under a blue sky. Soft bands of light glide over them when they turn
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined(METAL) && defined(RE_IndirectSpecular)\nradiance = mix(radiance, vec3(dot(radiance, vec3(.3, .59, .11))), .8); vec3 rw = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix); radiance *= .95 + .75 * smoothstep(-.1, .95, sin(rw.y * 7. + rw.x * 4.5 + rw.z * 2.));\n#endif')
      .replace('#include <opaque_fragment>', '#ifndef OPAQUE\n{ float fr = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.); diffuseColor.a = clamp(mix(diffuseColor.a, 1., fr * .55) + dot(reflectedLight.directSpecular, vec3(.33)), 0., 1.); }\n#endif\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'blx' + (cheap ? 'c' : '');
  return m;
}
