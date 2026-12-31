// Buddies: the players. One soft, bendy body made from little shapes, about 5 blocks tall, feet at y=0, looking toward -Z.
import * as THREE from 'three';
import { GEO, partMaterial } from './materials.js';
import { textSprite, freeSprite } from './world.js';

const PI = Math.PI, HEAD = 4.08, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, dark = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
// a box with round corners
export function roundBox(w, h, d, r, k = 3) {
  const n = 2 * k + 1, g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, m = g.attributes.normal, half = [w / 2 - r, h / 2 - r, d / 2 - r], a = new THREE.Vector3(), b = new THREE.Vector3();
  const map = (v, q) => { const i = Math.round((Math.abs(v) + 1) * n / 2), s = clamp((i - k - 1) / k, 0, 1); return Math.sign(v) * (q + r * Math.tan(PI / 4 * s)); };
  for (let i = 0; i < p.count; i++) { a.set(map(p.getX(i), half[0]), map(p.getY(i), half[1]), map(p.getZ(i), half[2])); b.set(clamp(a.x, -half[0], half[0]), clamp(a.y, -half[1], half[1]), clamp(a.z, -half[2], half[2])); a.sub(b).normalize(); m.setXYZ(i, a.x, a.y, a.z); a.multiplyScalar(r).add(b); p.setXYZ(i, a.x, a.y, a.z); }
  return g;
}
const tube = (r, len, bend = 5) => new THREE.CapsuleGeometry(r, len, 5, 14, bend), ball = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 18) => new THREE.ConeGeometry(r, h, n), rod = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n), ring = (r, t) => new THREE.TorusGeometry(r, t, 10, 26);

// ---------- faces and shirts are painted on one wide picture: face, blinking face, shirt front, shirt back ----------
const PIC = 256, WIDE = 1024, TALL = 272;
function face(g, kind, skin, blink) {
  g.fillStyle = skin; g.fillRect(0, 0, PIC, PIC); g.lineCap = g.lineJoin = 'round'; const INK = '#231a2e', L = 84, R = 172, Y = 118;
  const dot = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }, line = (w, f, c = INK) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); f(); g.stroke(); }, arc = (x, y, r, a, b, w = 11, c) => line(w, () => g.arc(x, y, r, a, b), c);
  const eye = (x, w = 17, h = 25) => { dot(x, Y, w, h, INK); dot(x + w * 0.3, Y - h * 0.38, w * 0.4, w * 0.42, '#fff'); dot(x - w * 0.35, Y + h * 0.4, w * 0.2, w * 0.2, '#ffffffaa'); }, shut = x => arc(x, Y - 4, 17, 0.35, PI - 0.35, 9), cheeks = () => { dot(50, 158, 17, 11, '#ff5f7e4d'); dot(206, 158, 17, 11, '#ff5f7e4d'); }, both = f => { f(L); f(R); };
  const grin = (y = 156, w = 34, h = 30) => { g.fillStyle = '#7a1f3d'; g.beginPath(); g.moveTo(128 - w, y); g.quadraticCurveTo(128, y + 8, 128 + w, y); g.quadraticCurveTo(128 + w * 0.8, y + h * 1.4, 128, y + h * 1.4); g.quadraticCurveTo(128 - w * 0.8, y + h * 1.4, 128 - w, y); g.fill(); g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(128 - w, y - 4, w * 2, 14); dot(128, y + h * 1.35, w * 0.55, h * 0.5, '#ff6f8f'); g.restore(); };
  ({
    smile: () => { both(blink ? shut : eye); cheeks(); arc(128, 146, 30, 0.4, PI - 0.4); }, grin: () => { both(blink ? shut : eye); cheeks(); grin(); },
    cool: () => { g.fillStyle = INK; g.beginPath(); g.roundRect(38, 92, 180, 13, 6); g.fill(); for (const x of [44, 136]) { g.fillStyle = INK; g.beginPath(); g.roundRect(x, 94, 76, 50, [8, 8, 26, 26]); g.fill(); line(7, () => { g.moveTo(x + 16, 128); g.lineTo(x + 34, 104); }, '#ffffff66'); } line(11, () => { g.moveTo(104, 182); g.quadraticCurveTo(140, 196, 162, 170); }); },
    silly: () => { if (blink) both(shut); else { eye(L, 20, 28); dot(R, Y, 13, 17, INK); dot(R + 3, Y - 6, 5, 6, '#fff'); } cheeks(); arc(128, 148, 30, 0.2, PI - 0.2); dot(146, 184, 14, 18, '#ff6f8f'); line(4, () => { g.moveTo(146, 176); g.lineTo(146, 190); }, '#d9486c'); },
    wow: () => { both(blink ? shut : x => eye(x, 20, 30)); dot(128, 184, 17, 23, '#7a1f3d'); dot(128, 196, 10, 9, '#ff6f8f'); for (const [x, s] of [[L, -1], [R, 1]]) line(8, () => { g.moveTo(x - 16, 74 + s * 2); g.quadraticCurveTo(x, 64, x + 16, 74 - s * 2); }); },
    sleepy: () => { both(shut); cheeks(); arc(128, 164, 13, 0.2, PI - 0.2, 9); dot(178, 176, 9, 13, '#8fd3ff'); },
    wink: () => { eye(L); arc(R, Y + 8, 17, PI + 0.4, -0.4, 10); cheeks(); line(11, () => { g.moveTo(100, 172); g.quadraticCurveTo(136, 198, 160, 162); }); if (blink) { g.fillStyle = skin; g.fillRect(56, 84, 56, 66); shut(L); } },
    grumpy: () => { both(blink ? shut : x => eye(x, 15, 20)); line(12, () => { g.moveTo(56, 80); g.lineTo(106, 98); }); line(12, () => { g.moveTo(200, 80); g.lineTo(150, 98); }); arc(128, 200, 26, PI + 0.5, -0.5); },
    love: () => { for (const x of [L, R]) { g.save(); g.translate(x, Y); g.scale(blink ? 25 : 27, blink ? 21 : 27); g.fillStyle = '#ff3b66'; g.beginPath(); g.moveTo(0, 0.95); g.bezierCurveTo(-1.35, 0, -0.75, -1.15, 0, -0.42); g.bezierCurveTo(0.75, -1.15, 1.35, 0, 0, 0.95); g.fill(); g.restore(); dot(x - 9, Y - 10, 5, 4, '#ffffffbb'); } cheeks(); grin(158, 28, 26); },
    robot: () => { g.fillStyle = '#12162e'; g.beginPath(); g.roundRect(34, 74, 188, 126, 30); g.fill(); const c = '#5ff5ff'; g.fillStyle = c; for (const x of [L, R]) { g.beginPath(); g.roundRect(x - 15, blink ? Y - 3 : Y - 21, 30, blink ? 7 : 42, 9); g.fill(); } line(8, () => { g.moveTo(96, 170); g.lineTo(112, 180); g.lineTo(128, 170); g.lineTo(144, 180); g.lineTo(160, 170); }, c); },
  }[kind] || (() => {}))();
}
function shirt(g, kind, a, back) {
  const c = a.shirt, p = (f, col = '#fff') => { g.fillStyle = g.strokeStyle = col; g.beginPath(); f(); g.fill(); }; g.fillStyle = c; g.fillRect(0, 0, PIC, PIC);
  const heart = (x, y, s) => p(() => { g.moveTo(x, y + s); g.bezierCurveTo(x - s * 1.4, y, x - s * 0.8, y - s * 1.2, x, y - s * 0.4); g.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.4, y, x, y + s); });
  ({
    stripes: () => { for (let y = 20; y < PIC; y += 62) p(() => g.rect(0, y, PIC, 28)); }, star: () => { if (!back) p(() => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 27 : 62, q = i / 10 * 2 * PI - PI / 2; g.lineTo(128 + Math.cos(q) * r, 122 + Math.sin(q) * r); } g.closePath(); }, '#ffd23f'); }, heart: () => { if (!back) heart(128, 116, 48); },
    bolt: () => { if (!back) p(() => { g.moveTo(150, 34); g.lineTo(78, 138); g.lineTo(122, 138); g.lineTo(104, 214); g.lineTo(182, 104); g.lineTo(136, 104); g.closePath(); }, '#ffd23f'); },
    hoodie: () => { const d = dark(c, 0.62); if (back) p(() => g.ellipse(128, 34, 84, 62, 0, 0, 7), d); else { p(() => g.roundRect(56, 150, 144, 78, 22), d); p(() => g.rect(122, 0, 12, 150), d); for (const x of [98, 158]) { p(() => g.rect(x - 4, 14, 8, 66)); p(() => g.arc(x, 84, 8, 0, 7)); } } },
    overalls: () => { p(() => g.rect(0, 146, PIC, 110), a.pants); if (!back) { p(() => g.roundRect(60, 78, 136, 90, 12), a.pants); p(() => g.roundRect(98, 116, 60, 42, 8), dark(a.pants, 0.6)); } for (const x of [50, 172]) { p(() => g.rect(x, 0, 34, 150), a.pants); if (!back) p(() => g.arc(x + 17, 92, 11, 0, 7), '#ffd23f'); } },
    tuxedo: () => { if (back) return; p(() => { g.moveTo(74, 0); g.lineTo(182, 0); g.lineTo(128, 200); g.closePath(); }); p(() => { g.moveTo(128, 34); g.lineTo(84, 10); g.lineTo(84, 60); g.closePath(); g.moveTo(128, 34); g.lineTo(172, 10); g.lineTo(172, 60); g.closePath(); }, '#e8203f'); for (const y of [86, 122, 158]) p(() => g.arc(128, y, 6, 0, 7), '#231a2e'); },
  }[kind] || (() => {}))();
}
function paint(a) {
  const c = document.createElement('canvas'); c.width = WIDE; c.height = TALL; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, WIDE, TALL);
  const box = (i, f) => { g.save(); g.beginPath(); g.rect(i * PIC, 0, PIC, PIC); g.clip(); g.translate(i * PIC, 0); f(); g.restore(); }; box(0, () => face(g, a.face, a.skin)); box(1, () => face(g, a.face, a.skin, true)); box(2, () => shirt(g, a.top, a)); box(3, () => shirt(g, a.top, a, true));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- body ----------
const BONES = [['hips', null, 0, 1.55], ['chest', 0, 0, 2.15], ['head', 1, 0, 3.28], ['armL', 1, -0.86, 2.98], ['foreL', 3, -0.98, 2.34], ['armR', 1, 0.86, 2.98], ['foreR', 5, 0.98, 2.34], ['legL', 0, -0.36, 1.5], ['shinL', 7, -0.38, 0.88], ['legR', 0, 0.36, 1.5], ['shinR', 9, 0.38, 0.88], ['back', 1, 0, 2.9, 0.46], ['wingL', 1, -0.2, 2.75, 0.5], ['wingR', 1, 0.2, 2.75, 0.5], ['prop', 2, 0, 5.32]];
const B = Object.fromEntries(BONES.map((b, i) => [b[0], i])), COVER = ['cap', 'cone', 'tophat', 'beanie', 'propeller', 'wizard', 'chef'], LOW = ['cap', 'beanie', 'propeller'], WHITE = [0.5, (TALL - PIC) / 2 / TALL];
class Clay { // collects shapes into one mesh
  constructor() { this.d = [[], [], [], [], [], []]; }
  // glow > 1 shines. bend = [bone above, bone below, height of the joint]. pic = [which picture, width, height, centre] for the front and back
  add(g, color, bone, { at = [0, 0, 0], tilt = [0, 0, 0], glow = 1, bend, pic } = {}) {
    if (tilt[0]) g.rotateX(tilt[0]); if (tilt[1]) g.rotateY(tilt[1]); if (tilt[2]) g.rotateZ(tilt[2]); g.translate(...at); const f = g.index ? g.toNonIndexed() : g, p = f.attributes.position, n = f.attributes.normal, c = new THREE.Color(color).multiplyScalar(glow), [P, N, V, K, I, W] = this.d;
    for (let i = 0; i < p.count; i += 3) {
      const nz = (n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)) / 3, side = pic && (nz < -0.4 ? 0 : nz > 0.4 && pic[0] === 2 ? 1 : -1);
      for (let j = i; j < i + 3; j++) {
        const x = p.getX(j), y = p.getY(j); P.push(x, y, p.getZ(j)); N.push(n.getX(j), n.getY(j), n.getZ(j));
        if (pic && side >= 0) { const u = clamp((side ? x : -x) / pic[1] + 0.5, 0.004, 0.996), v = clamp((y - pic[3]) / pic[2] + 0.5, 0.004, 0.996); V.push((pic[0] + side + u) / 4, (TALL - PIC + v * PIC) / TALL); K.push(1, 1, 1); } else { V.push(...WHITE); K.push(c.r, c.g, c.b); }
        if (bend) { const w = smooth(bend[2] + 0.26, bend[2] - 0.26, y); I.push(bend[0], bend[1], 0, 0); W.push(1 - w, w, 0, 0); } else { I.push(bone, 0, 0, 0); W.push(1, 0, 0, 0); }
      }
    }
    return this;
  }
  done() { const g = new THREE.BufferGeometry(), [P, N, V, K, I, W] = this.d; for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', V, 2], ['color', K, 3], ['skinWeight', W, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); return g; }
}
function build(a) {
  const k = new Clay(), H = B.head, hc = a.hatColor, hair = a.hairColor, GOLD = '#ffc21f', top = HEAD + 0.86;
  k.add(roundBox(2.02, 1.72, 1.78, 0.56, 4), a.skin, H, { at: [0, HEAD, 0], pic: [0, 2.02, 1.72, HEAD] });
  for (const s of [-1, 1]) k.add(ball(0.2, 12, 8).scale(0.6, 1, 1), a.skin, H, { at: [s * 1.02, HEAD - 0.1, 0.05] });
  const torso = roundBox(1.42, 1.95, 0.98, 0.4, 3), q = torso.attributes.position; for (let i = 0; i < q.count; i++) { const f = 1 - smooth(-0.2, 0.95, q.getY(i)) * 0.16; q.setX(i, q.getX(i) * f); } k.add(torso, a.shirt, B.chest, { at: [0, 2.36, 0], bend: [B.chest, B.hips, 1.75], pic: [2, 1.42, 1.95, 2.36] });
  k.add(roundBox(1.36, 0.62, 0.94, 0.28, 2), a.pants, B.hips, { at: [0, 1.56, 0] });
  for (const [s, A, F, L, S] of [[-1, B.armL, B.foreL, B.legL, B.shinL], [1, B.armR, B.foreR, B.legR, B.shinR]]) {
    k.add(tube(0.265, 0.82, 8), a.shirt, A, { at: [s * 0.95, 2.6, 0], bend: [A, F, 2.34], tilt: [0, 0, s * 0.1] }); k.add(ball(0.315, 14, 10), a.skin, F, { at: [s * 1.03, 1.86, 0] }); k.add(ball(0.13, 8, 6), a.skin, F, { at: [s * 0.8, 1.93, -0.17] }); k.add(ring(0.27, 0.055).rotateX(PI / 2), dark(a.shirt, 0.72), F, { at: [s * 1.01, 2.08, 0] });
    k.add(tube(0.325, 0.72, 8), a.pants, L, { at: [s * 0.37, 1.02, 0], bend: [L, S, 0.88] }); k.add(roundBox(0.7, 0.44, 1.06, 0.2, 2), '#2b2740', S, { at: [s * 0.39, 0.24, -0.12] }); k.add(roundBox(0.74, 0.15, 1.12, 0.07, 1), '#f6f7ff', S, { at: [s * 0.39, 0.08, -0.12] });
  }
  // hair (tall hair hides under hats, and so does the bit on the forehead under low ones)
  const h = COVER.includes(a.hat) && ['spiky', 'bun', 'mohawk', 'curly'].includes(a.hair) ? 'short' : a.hair, cap = (y = 0.5, z = 0.12, d = 1.9) => k.add(roundBox(2.14, 1.0, d, 0.5, 3), hair, H, { at: [0, HEAD + y, z] });
  if (h !== 'none') {
    if (h !== 'mohawk') { cap(0.52, 0.1); k.add(roundBox(2.12, 1.25, 0.8, 0.38, 2), hair, H, { at: [0, HEAD + 0.12, 0.6] }); if (!LOW.includes(a.hat)) for (const x of [-0.62, 0, 0.6]) k.add(roundBox(0.72, 0.42, 0.34, 0.16, 2), hair, H, { at: [x, HEAD + 0.62, -0.84], tilt: [0, 0, x * 0.35] }); }
    if (h === 'spiky') for (const [x, y, z, t, r] of [[0, 0.5, -0.45, -0.5, 0], [-0.6, 0.42, -0.1, -0.1, 0.5], [0.6, 0.42, -0.1, -0.1, -0.5], [0, 0.55, 0.25, 0.3, 0], [-0.5, 0.3, 0.6, 0.8, 0.4], [0.5, 0.3, 0.6, 0.8, -0.4]]) k.add(cone(0.42, 1.05, 10), hair, H, { at: [x, top + y - 0.1, z], tilt: [t, 0, r] });
    if (h === 'long') { k.add(roundBox(2.2, 2.3, 0.72, 0.34, 2), hair, H, { at: [0, HEAD - 0.42, 0.72] }); for (const s of [-1, 1]) k.add(roundBox(0.38, 1.9, 0.62, 0.18, 2), hair, H, { at: [s * 1.02, HEAD - 0.32, 0.22] }); }
    if (h === 'bun') { k.add(ball(0.52), hair, H, { at: [0, top + 0.38, 0.35] }); k.add(ring(0.4, 0.09).rotateX(PI / 2), hc, H, { at: [0, top + 0.08, 0.35] }); }
    if (h === 'curly') for (let i = 0; i < 16; i++) { const t = i * 2.4, r = Math.sqrt(i / 16) * 1.0; k.add(ball(0.42, 10, 8), hair, H, { at: [Math.cos(t) * r, top + 0.12 - r * r * 0.25, Math.sin(t) * r * 0.86 + 0.08] }); }
    if (h === 'mohawk') for (let i = 0; i < 6; i++) k.add(roundBox(0.34, 0.95 - Math.abs(i - 2) * 0.12, 0.44, 0.14, 2), hair, H, { at: [0, top + 0.18 - i * 0.045 - (i > 3 ? (i - 3) * 0.28 : 0), -0.72 + i * 0.35], tilt: [i * 0.16 - 0.25, 0, 0] });
  }
  const y = top - (['none', 'mohawk'].includes(h) || LOW.includes(a.hat) ? 0.02 : -0.13), put = (g, c, at, tilt, glow) => k.add(g, c, H, { at, tilt, glow });
  ({
    cap: () => { put(roundBox(2.2, 0.98, 1.98, 0.48, 3), hc, [0, y - 0.18, 0.04]); put(roundBox(1.6, 0.14, 1.1, 0.07, 2), dark(hc, 0.78), [0, y - 0.42, -1.18], [-0.1, 0, 0]); put(ball(0.12, 8, 6), '#fff', [0, y + 0.33, 0.04]); },
    crown: () => { put(rod(0.84, 0.76, 0.42, 26), GOLD, [0, y + 0.26, 0], [0, 0, 0], 1.15); for (let i = 0; i < 6; i++) { const t = i / 6 * 2 * PI + 0.52; put(cone(0.2, 0.52, 8), GOLD, [Math.cos(t) * 0.72, y + 0.66, Math.sin(t) * 0.72], [0, 0, 0], 1.15); put(ball(0.11, 8, 6), hc, [Math.cos(t) * 0.74, y + 0.96, Math.sin(t) * 0.74], [0, 0, 0], 1.3); } },
    horns: () => { for (const s of [-1, 1]) { put(cone(0.27, 0.62, 12), hc, [s * 0.68, y + 0.2, -0.1], [0, 0, -s * 0.45]); put(cone(0.17, 0.5, 12), hc, [s * 0.86, y + 0.56, -0.1], [0, 0, s * 0.1]); } },
    cone: () => { put(cone(0.74, 1.7, 22), hc, [0, y + 0.7, 0]); for (const [q, r] of [[0.26, 0.6], [0.76, 0.38]]) put(ring(r, 0.07).rotateX(PI / 2), '#fff', [0, y + q, 0]); put(ball(0.24, 10, 8), '#ffd23f', [0, y + 1.6, 0], [0, 0, 0], 1.3); },
    tophat: () => { put(rod(1.22, 1.22, 0.13, 28), hc, [0, y + 0.02, 0]); put(rod(0.86, 0.76, 1.15, 28), hc, [0, y + 0.6, 0]); put(rod(0.8, 0.79, 0.24, 28), '#e8203f', [0, y + 0.2, 0]); },
    antenna: () => { for (const s of [-1, 1]) { put(rod(0.05, 0.05, 0.85, 8), '#4a4668', [s * 0.46, y + 0.36, 0], [0, 0, -s * 0.3]); put(ball(0.2, 12, 8), hc, [s * 0.6, y + 0.82, 0], [0, 0, 0], 1.7); } },
    beanie: () => { put(roundBox(2.2, 1.08, 1.98, 0.52, 3), hc, [0, y - 0.1, 0.06]); put(roundBox(2.28, 0.4, 2.06, 0.18, 2), dark(hc, 0.75), [0, y - 0.44, 0.06]); put(ball(0.34, 12, 8), '#fff', [0, y + 0.62, 0.06]); },
    ears: () => { for (const s of [-1, 1]) { put(cone(0.42, 0.82, 4), hc, [s * 0.62, y + 0.26, 0.05], [0, 0, -s * 0.2]); put(cone(0.24, 0.5, 4), '#ff9db8', [s * 0.62, y + 0.2, -0.14], [0, 0, -s * 0.2]); } },
    halo: () => put(ring(0.72, 0.1).rotateX(PI / 2), '#ffe98a', [0, y + 0.8, 0], [0.12, 0, 0], 2.6), headphones: () => { put(new THREE.TorusGeometry(1.1, 0.11, 10, 24, PI), hc, [0, HEAD + 0.05, 0]); for (const s of [-1, 1]) { put(rod(0.42, 0.42, 0.34, 20).rotateZ(PI / 2), hc, [s * 1.1, HEAD - 0.06, 0]); put(rod(0.3, 0.3, 0.38, 20).rotateZ(PI / 2), '#2b2740', [s * 1.1, HEAD - 0.06, 0]); } },
    propeller: () => { put(roundBox(2.14, 0.86, 1.92, 0.42, 3), hc, [0, y - 0.18, 0.04]); put(roundBox(1.08, 0.88, 1.94, 0.42, 3), '#ffd23f', [0, y - 0.17, 0.04]); put(rod(0.06, 0.06, 0.4, 8), '#4a4668', [0, y + 0.38, 0]); for (const s of [-1, 1]) k.add(roundBox(0.95, 0.07, 0.26, 0.03, 1), s > 0 ? '#ff4757' : '#2f7bff', B.prop, { at: [s * 0.5, y + 0.6, 0], tilt: [s * 0.35, 0, 0] }); },
    wizard: () => { put(rod(1.42, 1.42, 0.12, 28), hc, [0, y, 0]); put(cone(0.88, 1.5, 22), hc, [0, y + 0.76, 0]); put(cone(0.34, 0.75, 14), hc, [0.17, y + 1.6, 0.1], [0.2, 0, -0.5]); put(rod(0.86, 0.9, 0.2, 28), '#ffd23f', [0, y + 0.16, 0]); for (const [x, q, z] of [[-0.3, 0.72, -0.44], [0.34, 0.5, -0.56], [0.06, 1.1, -0.27]]) put(ball(0.09, 8, 6), '#ffe98a', [x, y + q, z], [0, 0, 0], 2); },
    bow: () => { for (const s of [-1, 1]) put(cone(0.42, 0.75, 14).scale(1, 1, 0.6), hc, [0.5 + s * 0.38, y + 0.16, -0.1], [0, 0, s * PI / 2]); put(ball(0.2, 10, 8), dark(hc, 0.75), [0.5, y + 0.16, -0.12]); },
    chef: () => { put(rod(0.8, 0.74, 0.6, 24), '#fff', [0, y + 0.24, 0]); for (const [x, z] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) put(ball(0.55, 14, 10), '#fff', [x, y + 0.86, z]); put(rod(0.78, 0.77, 0.18, 24), hc, [0, y + 0.06, 0]); },
  }[a.hat] || (() => {}))();
  const c = a.backColor, on = (g, col, at, tilt, bone = B.back, glow) => k.add(g, col, bone, { at, tilt, glow });
  ({
    cape: () => { const g = roundBox(1.75, 2.35, 0.12, 0.06, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (0.8 - p.getY(i) * 0.14)); on(g, c, [0, 1.86, 0.6]); k.add(rod(0.09, 0.09, 1.2, 8).rotateZ(PI / 2), GOLD, B.chest, { at: [0, 3.05, 0.5] }); },
    wings: () => { for (const [s, b] of [[-1, B.wingL], [1, B.wingR]]) [[0.55, 0.55, 1.5, 0.5], [0.95, 0.35, 1.25, 0.95], [0.85, -0.1, 1.0, 1.4]].forEach(([x, q, l, t]) => on(roundBox(0.42, l, 0.14, 0.07, 2), c, [s * x, 2.75 + q, 0.62], [0, 0, -s * t], b)); },
    backpack: () => { on(roundBox(1.15, 1.35, 0.62, 0.24, 2), c, [0, 2.4, 0.78]); on(roundBox(0.8, 0.55, 0.26, 0.12, 2), dark(c, 0.75), [0, 2.12, 1.1]); for (const s of [-1, 1]) k.add(roundBox(0.18, 1.3, 1.06, 0.08, 1), dark(c, 0.7), B.chest, { at: [s * 0.44, 2.52, 0.02] }); },
    jetpack: () => { for (const s of [-1, 1]) { on(tube(0.32, 0.8), c, [s * 0.38, 2.45, 0.8]); on(cone(0.3, 0.42, 14), '#ff4757', [s * 0.38, 3.2, 0.8]); on(rod(0.2, 0.3, 0.26, 14), '#4a4668', [s * 0.38, 1.68, 0.8]); on(cone(0.2, 0.6, 12), '#ffb52e', [s * 0.38, 1.3, 0.8], [PI, 0, 0], B.back, 2.4); } on(roundBox(0.5, 0.5, 0.3, 0.1, 1), '#d9deec', [0, 2.5, 0.7]); },
    tail: () => { let y0 = 1.62, z0 = 0.5; for (let i = 0; i < 7; i++) { on(ball(0.24 + (i > 4 ? 0.1 : i * 0.012), 12, 8), i > 5 ? '#fff' : c, [0, y0, z0]); y0 += i * 0.055; z0 += 0.25 - i * 0.022; } },
  }[a.back] || (() => {}))();
  return k.done();
}

// look-alikes share their shape and picture
const made = new Map();
function share(a) { const k = JSON.stringify(a); let m = made.get(k); if (!m) made.set(k, m = { k, n: 0, pic: paint(a), geo: build(a) }); m.n++; return m; }
function unshare(m) { if (--m.n) return; made.delete(m.k); m.pic.dispose(); m.geo.dispose(); }
// characters that aren't players: the block's colour is their shirt
const LOOK = { friend: { skin: '#ffcc88', face: 'smile', hair: 'short', hairColor: '#7a4a24', pants: '#3b4a7a' }, zombie: { skin: '#7ed35a', face: 'grumpy', hair: 'spiky', hairColor: '#2c3b22', pants: '#4a3b5c' }, robot: { skin: '#c3cede', face: 'robot', hat: 'antenna', hatColor: '#ff4757', pants: '#5b6680' }, king: { skin: '#f6d7b8', face: 'grin', hat: 'crown', hatColor: '#ff4757', hair: 'short', hairColor: '#8a5a33', back: 'cape', backColor: '#c2263d', pants: '#40306b' },
  wizard: { skin: '#f6d7b8', face: 'wink', hat: 'wizard', hatColor: '#5a3fd6', hair: 'long', hairColor: '#e8ecf5', pants: '#3a2f7a' }, chef: { skin: '#8d5a3b', face: 'grin', hat: 'chef', hatColor: '#ff4757', top: 'tuxedo', pants: '#2b2d42' }, cat: { skin: '#ffb35c', face: 'smile', hat: 'ears', hatColor: '#ffb35c', back: 'tail', backColor: '#ffb35c', pants: '#8a5a33' }, devil: { skin: '#ff5a5a', face: 'silly', hat: 'horns', hatColor: '#3a1220', back: 'tail', backColor: '#ff5a5a', pants: '#3a1220' } };
export const npcLook = p => ({ skin: '#ffcc88', pants: '#2b2d42', face: 'smile', hat: 'none', hatColor: '#ff4757', hair: 'none', hairColor: '#5a3a22', top: 'plain', back: 'none', backColor: '#7a4dff', ...LOOK[p.look], shirt: p.color });

let shade; const blob = () => { if (shade) return shade; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(10,8,30,.75)'); q.addColorStop(0.5, 'rgba(10,8,30,.4)'); q.addColorStop(1, 'rgba(10,8,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); shade = new THREE.CanvasTexture(c); return shade; };
const LOOPS = { dance: 1, sit: 1 }, LONG = { wave: 2.2, cheer: 2.4, spin: 1.1, laugh: 2.6 };
export class Buddy {
  constructor(a, name, cheap = false) {
    this.root = new THREE.Group(); this.t = Math.random() * 9; this.step = 0; this.blinkAt = 1 + Math.random() * 3; this.blink = { value: 0 }; this.squash = 0; this.a = a; this.cheap = cheap;
    this.bones = BONES.map(([n, , x, y, z = 0]) => { const b = new THREE.Bone(); b.name = n; b.position.set(x, y, z); return b; }); BONES.forEach(([, up], i) => { if (up === null) return; const p = BONES[up]; this.bones[i].position.sub(new THREE.Vector3(p[2], p[3], p[4] || 0)); this.bones[up].add(this.bones[i]); }); this.b = Object.fromEntries(BONES.map(([n], i) => [n, this.bones[i]])); this.rest = this.b.hips.position.y;
    this.body = share(a); this.pic = this.body.pic; this.mesh = new THREE.SkinnedMesh(this.body.geo, this.skin()); const m = this.mesh; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.add(this.bones[0]); this.root.add(m); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(this.bones));
    this.spot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false })); this.spot.visible = false; this.spot.renderOrder = 1; this.root.add(this.spot);
    if (name) { this.tag = textSprite(name, { size: 0.72, far: true }); this.tag.position.y = 6.15 + (['none', 'headphones', 'ears', 'bow'].includes(a.hat) ? 0 : ['wizard', 'cone', 'tophat', 'chef'].includes(a.hat) ? 1.3 : 0.6); this.root.add(this.tag); }
  }
  skin() {
    const m = this.cheap ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.62, envMapIntensity: 0.8 }); m.map = this.pic; m.vertexColors = true; m.dithering = true;
    m.onBeforeCompile = s => { s.uniforms.uBlink = this.blink; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBlink;').replace('#include <uv_vertex>', '#include <uv_vertex>\nif (vMapUv.x < .25 && vMapUv.y > .06) vMapUv.x += .25 * uBlink;'); }; m.customProgramCacheKey = () => 'buddy'; return m;
  }
  setCheap(c) { if (c === this.cheap) return; this.cheap = c; this.mesh.material.dispose(); this.mesh.material = this.skin(); const t = this.tool; if (t) this.hold(t); }
  // put a tool in the right hand (or take it away with null)
  hold(t) {
    this.tool = t; if (this.item) { this.item.traverse(o => { if (o.isMesh) o.material.dispose(); }); this.item.removeFromParent(); this.item = null; } if (!t) return;
    const g = GEO[t.shape] || GEO.box, tinted = !!g.attributes.color, op = Math.max(0.15, t.opacity) * (t.material === 'glass' ? 0.5 : 1), m = partMaterial(t.material, { cheap: this.cheap, tinted, clear: op < 1 }); m.color.set(t.color); m.opacity = op;
    const mesh = new THREE.Mesh(g, m), k = Math.min(1, 7 / Math.max(...t.size)); mesh.scale.fromArray(t.size).multiplyScalar(k); mesh.rotation.set(...t.rot.map(THREE.MathUtils.degToRad)); mesh.castShadow = true;
    const s = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()); if (t.shape === 'blaster') mesh.position.set(0, s.y * 0.25, -s.z * 0.25); else if (s.y >= s.z) mesh.position.set(0, s.y * 0.38, 0); else mesh.position.set(0, 0, -s.z / 2 + 0.4);
    this.item = new THREE.Group(); this.item.position.set(0.05, -0.5, 0); this.item.rotation.x = -PI / 2 - (s.y > s.z ? 0.35 : 0); this.item.add(mesh); this.b.foreR.add(this.item);
  }
  swing() { this.swingT = 0.3; }
  emote(e) { this.fun = e; this.funT = 0; }
  land(v) { this.squash = Math.min(0.32, v * 0.006); }
  say(text) {
    if (this.bubble) freeSprite(this.bubble); this.bubble = textSprite(text, { color: '#1c1c2b', bg: '#fff', size: 0.95 }); this.bubble.position.y = (this.tag?.position.y || 6) + 1.25; this.root.add(this.bubble); this.bubbleT = 3 + text.length * 0.06; this.talk = Math.min(3, 0.6 + text.length * 0.05);
  }
  // anim: 0 idle, 1 run, 2 jump/fall, 3 dead. pace = how fast the legs go (1 = normal), fall = speed up or down
  animate(dt, anim, { pace = 1, fall = 0, look = 0 } = {}) {
    this.t += dt; const t = this.t, b = this.b, k = 1 - Math.exp(-dt * 15), P = {}, body = this.mesh; if (this.bubble && (this.bubbleT -= dt) < 0) { freeSprite(this.bubble); this.bubble = null; }
    if ((this.blinkAt -= dt) < 0) { this.blink.value = this.blink.value ? 0 : 1; this.blinkAt = this.blink.value ? 0.13 : 1.6 + Math.random() * 3.6; }
    if (this.fun && (anim || (!LOOPS[this.fun] && this.funT > LONG[this.fun]))) this.fun = null; const fun = this.fun; if (fun) this.funT += dt; const f = this.funT;
    let y = 0, turn = 0, tip = 0, lean = 0, roll = 0; const breathe = Math.sin(t * 2.1);
    P.armL = [0, 0, -0.08 - breathe * 0.02]; P.armR = [0, 0, 0.08 + breathe * 0.02]; P.foreL = [0.16, 0, 0]; P.foreR = [0.16, 0, 0]; P.legL = P.legR = P.shinL = P.shinR = [0, 0, 0]; P.head = [breathe * 0.015 + (this.talk > 0 ? Math.sin(t * 17) * 0.06 : 0), clamp(look, -0.8, 0.8) || Math.sin(t * 0.43) * Math.sin(t * 0.17) * 0.45, 0]; P.chest = [0, 0, 0]; this.talk -= dt;
    if (anim === 1) { this.step += dt * 11.5 * Math.min(1.7, Math.sqrt(pace)); const s = Math.sin(this.step), c = Math.cos(this.step); P.legL = [s * 0.95, 0, 0]; P.legR = [-s * 0.95, 0, 0]; P.shinL = [-Math.max(0, -c) * 1.25 - 0.12, 0, 0]; P.shinR = [-Math.max(0, c) * 1.25 - 0.12, 0, 0]; P.armL = [-s * 0.9, 0, -0.14]; P.armR = [s * 0.9, 0, 0.14]; P.foreL = [1.05, 0, 0]; P.foreR = [1.05, 0, 0]; P.chest = [-0.1, s * 0.14, 0]; P.head = [0.05, -s * 0.1, c * 0.03]; y = Math.abs(c) * 0.16; lean = -0.09 * Math.min(1.6, pace); }
    else if (anim === 2) { const w = fall < -30 ? Math.sin(t * 16) * 0.35 : 0; P.armL = [0.2, 0, -2.25 + w]; P.armR = [0.2, 0, 2.25 + w]; P.foreL = [0.3, 0, 0]; P.foreR = [0.3, 0, 0]; if (fall > 0) { P.legL = [0.75, 0, 0]; P.shinL = [-1.25, 0, 0]; P.legR = [-0.2, 0, 0]; P.shinR = [-0.55, 0, 0]; } else { P.legL = [0.45 + w * 0.4, 0, -0.1]; P.shinL = [-0.55, 0, 0]; P.legR = [-0.3 - w * 0.4, 0, 0.1]; P.shinR = [-0.35, 0, 0]; } P.head = [fall > 0 ? 0.18 : -0.2, 0, 0]; }
    else if (anim === 3) { tip = PI / 2; y = -1.05; P.armL = [0.2, 0, -1.5]; P.armR = [0.2, 0, 1.5]; P.legL = [0.1, 0, -0.35]; P.legR = [0.25, 0, 0.35]; }
    else if (fun === 'wave') { P.armR = [0, 0, 2.75]; P.foreR = [0, 0, Math.sin(f * 13) * 0.5]; P.head = [0, 0, -0.14]; }
    else if (fun === 'dance') { const s = Math.sin(f * 7.4), u = Math.sin(f * 14.8), side = Math.floor(f * 7.4 / (PI * 4)) % 2; y = -0.12 + Math.abs(s) * 0.2; roll = s * 0.1; P.legL = [0.3 + s * 0.3, 0, -0.16]; P.legR = [0.3 - s * 0.3, 0, 0.16]; P.shinL = [-0.6 - s * 0.4, 0, 0]; P.shinR = [-0.6 + s * 0.4, 0, 0]; P.head = [u * 0.1, s * 0.25, s * 0.1]; P.chest = [0, s * 0.35, -s * 0.12]; if (side) { P.armL = [0, 0, -2.4 + s * 0.45]; P.armR = [0, 0, 2.4 + s * 0.45]; P.foreL = P.foreR = [0.3, 0, 0]; } else { P.armL = [0.9 + s * 0.8, 0, -0.35]; P.armR = [0.9 - s * 0.8, 0, 0.35]; P.foreL = P.foreR = [1.3, 0, 0]; } }
    else if (fun === 'cheer') { const s = Math.abs(Math.sin(f * 8)); y = s * 0.8; P.armL = [0, 0, -2.7 + s * 0.3]; P.armR = [0, 0, 2.7 - s * 0.3]; P.legL = [s * 0.4, 0, -0.1]; P.legR = [s * 0.4, 0, 0.1]; P.shinL = P.shinR = [-s * 0.9, 0, 0]; P.head = [0.2, 0, 0]; }
    else if (fun === 'sit') { y = -1.12; P.legL = [1.5, 0, -0.16]; P.legR = [1.5, 0, 0.16]; P.shinL = P.shinR = [-0.1, 0, 0]; P.armL = [-0.45, 0, -0.35]; P.armR = [-0.45, 0, 0.35]; lean = 0.08; }
    else if (fun === 'spin') { turn = smooth(0, 1, f / LONG.spin) * PI * 4; y = Math.sin(clamp(f / LONG.spin, 0, 1) * PI) * 1.1; P.armL = [0, 0, -1.5]; P.armR = [0, 0, 1.5]; }
    else if (fun === 'laugh') { const s = Math.sin(f * 20); P.head = [0.34 + s * 0.06, 0, 0]; P.chest = [0.12 + s * 0.04, 0, 0]; P.armL = [0.75, 0, 0.32]; P.armR = [0.75, 0, -0.32]; P.foreL = P.foreR = [1.35, 0, 0]; y = s * 0.03; }
    if (this.creepy && anim < 2) { P.armL = [1.5 + Math.sin(t * 2.3) * 0.12, 0, -0.05]; P.armR = [1.42 + Math.sin(t * 2.7) * 0.12, 0, 0.05]; P.foreL = P.foreR = [0.12, 0, 0]; roll += Math.sin(t * 3.1) * 0.06; }
    let kr = k; if (this.item && anim !== 3 && fun !== 'spin') { const s = this.swingT = Math.max(0, (this.swingT || 0) - dt); P.armR = s > 0.18 ? [2.6, 0, 0.1] : s > 0 ? [0.5, 0, -0.1] : [1.12, 0, 0.05]; P.foreR = s > 0.18 ? [0.7, 0, 0] : s > 0 ? [0.1, 0, 0] : [0.46, 0, 0]; if (s > 0) { P.chest = [0, s > 0.18 ? -0.3 : 0.35, 0]; kr = 1 - Math.exp(-dt * 34); } }
    for (const n in P) { const r = b[n].rotation, q = P[n], e = n === 'armR' || n === 'foreR' ? kr : fun ? 1 - Math.exp(-dt * 22) : k; r.x += (q[0] - r.x) * e; r.y += (q[1] - r.y) * e; r.z += (q[2] - r.z) * e; }
    const h = b.hips; h.position.y += (this.rest + y - h.position.y) * (anim === 1 || fun ? Math.min(1, dt * 30) : k); h.rotation.x += (tip + lean - h.rotation.x) * k; h.rotation.y = turn; h.rotation.z += (roll - h.rotation.z) * k;
    this.squash *= Math.exp(-dt * 9); body.scale.set(1 + this.squash * 0.6, 1 - this.squash, 1 + this.squash * 0.6);
    const wind = anim === 1 ? 0.75 + Math.sin(t * 9) * 0.1 : anim === 2 ? clamp(-fall * 0.03, -0.2, 1.9) : 0.08 + breathe * 0.04, B2 = this.a.back; b.back.rotation.x += ((B2 === 'cape' ? -wind : 0) - b.back.rotation.x) * (1 - Math.exp(-dt * 8)); b.back.rotation.y = B2 === 'tail' ? Math.sin(t * (anim === 1 ? 11 : 4)) * 0.3 : 0; const flap = B2 === 'wings' ? (anim === 2 ? Math.sin(t * 26) * 0.6 : Math.sin(t * 2.6) * 0.14) : 0; b.wingL.rotation.y = -0.25 - flap; b.wingR.rotation.y = 0.25 + flap; b.prop.rotation.y += dt * (anim ? 26 : 5);
  }
  // round shadow on the floor, so you can see where you'll land. d = distance to the floor
  floor(d, alpha = 0.6) { const s = this.spot; s.visible = d < 60 && alpha > 0; if (!s.visible) return; s.position.y = 0.06 - d; s.scale.setScalar(3 / (1 + d * 0.025)); s.material.opacity = alpha / (1 + d * 0.05); }
  dispose() { this.hold(null); if (this.bubble) freeSprite(this.bubble); if (this.tag) freeSprite(this.tag); this.root.removeFromParent(); unshare(this.body); this.mesh.material.dispose(); this.mesh.skeleton.dispose(); this.spot.geometry.dispose(); this.spot.material.dispose(); }
}
