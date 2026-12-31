// Little flying things: sparks, smoke, hearts, coins. The graphics card moves them, so thousands are fine.
import * as THREE from 'three';
import { U } from './materials.js';

const MAX = 2400, R = Math.random, sgn = () => R() * 2 - 1, any = a => a[Math.floor(R() * a.length)];
// pictures in one 4x4 sheet
const DOT = 0, STAR = 1, SPARK = 2, HEART = 3, PUFF = 4, SQUARE = 5, RING = 6, FLAME = 7, COIN = 8, DROP = 9, NOTE = 10, SHARD = 11, WAVE = 12;
let sheet;
function pictures() {
  if (sheet) return sheet; const n = 96, c = document.createElement('canvas'); c.width = c.height = n * 4; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff';
  const at = (i, f) => { g.save(); g.translate((i % 4 + 0.5) * n, (Math.floor(i / 4) + 0.5) * n); g.scale(n / 2 - 5, n / 2 - 5); g.beginPath(); f(); g.restore(); }, glow = (...s) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); s.forEach(([o, a, v = 255]) => q.addColorStop(o, `rgba(${v},${v},${v},${a})`)); g.fillStyle = q; };
  at(DOT, () => { glow([0, 1], [0.15, 0.84], [0.3, 0.6], [0.45, 0.36], [0.6, 0.18], [0.75, 0.07], [0.9, 0.012], [1, 0]); g.arc(0, 0, 1, 0, 7); g.fill(); });
  at(STAR, () => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.45 : 0.98, a = i / 10 * 6.283 - 1.571; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.lineJoin = 'round'; g.fill(); });
  at(SPARK, () => { glow([0, 1], [0.2, 0.9], [1, 0]); for (let i = 0; i < 8; i++) { const r = i % 2 ? 0.14 : 1, a = i / 8 * 6.283; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); });
  at(HEART, () => { g.moveTo(0, 0.92); g.bezierCurveTo(-1.35, 0, -0.75, -1.15, 0, -0.42); g.bezierCurveTo(0.75, -1.15, 1.35, 0, 0, 0.92); g.fill(); });
  at(PUFF, () => { for (const [x, y, r] of [[0, 0, 0.72], [-0.44, 0.1, 0.52], [0.44, 0.06, 0.54], [0.14, -0.44, 0.52], [-0.2, 0.44, 0.52], [0.3, 0.38, 0.5], [-0.3, -0.34, 0.5]]) { g.beginPath(); g.save(); g.translate(x, y); g.scale(r, r); glow([0, 0.62], [0.35, 0.5], [0.7, 0.2], [1, 0]); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } });
  at(SQUARE, () => { g.fillRect(-0.7, -0.5, 1.4, 1); });
  at(RING, () => { g.lineWidth = 0.12; g.arc(0, 0, 0.85, 0, 7); g.stroke(); g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 0.9; g.beginPath(); g.ellipse(-0.35, -0.4, 0.2, 0.11, -0.8, 0, 7); g.fill(); });
  at(FLAME, () => { glow([0, 1], [0.5, 0.85], [1, 0]); g.moveTo(0, -1); g.bezierCurveTo(0.25, -0.35, 0.8, -0.05, 0.62, 0.5); g.bezierCurveTo(0.45, 1.05, -0.45, 1.05, -0.62, 0.5); g.bezierCurveTo(-0.8, 0, -0.2, -0.3, 0, -1); g.fill(); });
  at(COIN, () => { g.arc(0, 0, 0.9, 0, 7); g.fill(); g.lineWidth = 0.13; g.strokeStyle = 'rgb(150,150,150)'; g.beginPath(); g.arc(0, 0, 0.64, 0, 7); g.stroke(); });
  at(DROP, () => { g.moveTo(0, -0.95); g.bezierCurveTo(0.2, -0.3, 0.6, 0.1, 0.6, 0.4); g.arc(0, 0.4, 0.6, 0, Math.PI); g.bezierCurveTo(-0.6, 0.1, -0.2, -0.3, 0, -0.95); g.fill(); });
  at(NOTE, () => { g.ellipse(-0.3, 0.6, 0.36, 0.26, -0.4, 0, 7); g.fill(); g.fillRect(-0.02, -0.85, 0.13, 1.45); g.beginPath(); g.moveTo(0.05, -0.85); g.quadraticCurveTo(0.7, -0.5, 0.5, 0.1); g.quadraticCurveTo(0.5, -0.3, 0.05, -0.4); g.fill(); });
  at(SHARD, () => { g.moveTo(-0.5, 0.7); g.lineTo(0.1, -0.9); g.lineTo(0.6, 0.5); g.fill(); });
  at(WAVE, () => { for (let i = 0; i < 9; i++) { g.globalAlpha = 0.1; g.lineWidth = 0.03 + i * 0.035; g.beginPath(); g.arc(0, 0, 0.8, 0, 7); g.stroke(); } });
  sheet = new THREE.CanvasTexture(c); sheet.premultiplyAlpha = true; sheet.anisotropy = 4; return sheet;
}
export class Sparks {
  constructor(scene) {
    const g = this.geo = new THREE.InstancedBufferGeometry(), attr = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = [attr('aPos', 4), attr('aVel', 4), attr('aCol', 4), attr('aInfo', 4), attr('aMore', 4)]; this.i = 0; this.amount = 1; this.a[3].array.fill(-99);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, map: { value: pictures() } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aPos, aVel, aCol, aInfo, aMore; uniform float uTime; varying vec2 vU; varying vec4 vC; varying float vAdd;
      void main() { float t = uTime - aInfo.x, k = t / aInfo.y; if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float dr = aMore.y; vec3 p = aPos.xyz + aVel.xyz * (dr > 0. ? (1. - exp(-dr * t)) / dr : t); p.y -= .5 * aMore.x * t * t; float s = aInfo.z * mix(1., aMore.w, k) * smoothstep(0., .08, k), r = aPos.w + aVel.w * t; vec2 q = position.xy * s; q = vec2(q.x * cos(r) - q.y * sin(r), q.x * sin(r) + q.y * cos(r)); if (aMore.z > 0.) q.x *= cos(t * aMore.z + aPos.w);
        vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += q; gl_Position = projectionMatrix * mv; vU = (vec2(mod(aInfo.w, 4.), 3. - floor(aInfo.w / 4.)) + position.xy * .5 + .5) * .25; vC = vec4(aCol.rgb, 1. - smoothstep(.55, 1., k)); vAdd = aCol.w; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec4 vC; varying float vAdd; void main() { vec4 m = texture2D(map, vU); float a = m.a * vC.a; if (a < .01) discard; gl_FragColor = vec4(vC.rgb * m.rgb / max(m.a, .001), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - vAdd)); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  // one particle. add = how much it glows (0 to 1); flip = flutter like paper or spin like a coin
  put(pos, vel, { c = '#fff', bright = 1, add = 0, life = 1, size = 0.4, pic = DOT, g = 0, drag = 0, spin = 0, flip = 0, grow = 1, turn = R() * 6.283, delay = 0 }) {
    const i = this.i = (this.i + 1) % MAX, [P, V, C, I, M] = this.a; col.set(c); P.array.set([...pos, turn], i * 4); V.array.set([...vel, spin], i * 4); C.array.set([col.r * bright, col.g * bright, col.b * bright, add], i * 4); I.array.set([U.uTime.value + delay, life, size, pic], i * 4); M.array.set([g, drag, flip, grow], i * 4); this.fresh = true;
  }
  many(n, f) { n = n * this.amount; n = Math.floor(n) + (R() < n % 1 ? 1 : 0); for (let i = 0; i < n; i++) f(i, n); }
  clear() { for (let i = 0; i < MAX; i++) this.a[3].array[i * 4] = -99; this.fresh = true; }
  frame() { if (this.fresh) { for (const a of this.a) a.needsUpdate = true; this.fresh = false; } }
  // a puff of something. k = size
  burst(kind, [x, y, z], c = '#ffd23f', k = 1) {
    const at = (s = 0.3) => [x + sgn() * s * k, y + sgn() * s * k, z + sgn() * s * k], out = (v, up = 0) => { const a = R() * 6.283, u = sgn(), r = Math.sqrt(1 - u * u), q = v * (0.5 + R() * 0.5) * k; return [Math.cos(a) * r * q, u * q + up * k, Math.sin(a) * r * q]; }, B = {
      stars: () => { this.many(16, () => this.put(at(), out(13, 4), { c: any(['#ffe14d', '#fff6b0', c]), bright: 1.5, add: 0.35, life: 0.6 + R() * 0.5, size: (0.28 + R() * 0.3) * k, pic: STAR, g: 16, drag: 2, spin: sgn() * 8 })); this.put([x, y, z], [0, 0, 0], { c: '#fff3b0', add: 1, life: 0.25, size: 1.6 * k, grow: 1.6 }); },
      confetti: () => this.many(46, () => this.put(at(), out(12, 13), { c: any(['#ff4757', '#ffd23f', '#18b663', '#2f7bff', '#ff5fa2', '#7a4dff', '#22d3ee']), life: 1.6 + R() * 1.3, size: 0.2 * k, pic: SQUARE, g: 13, drag: 1.4, spin: sgn() * 7, flip: 5 + R() * 9 })),
      smoke: () => this.many(12, () => this.put(at(0.6), out(4, 2.4), { c: any(['#f2f4fb', '#d5dae8', '#c3c9da']), life: 0.8 + R() * 0.7, size: (0.7 + R() * 0.5) * k, pic: PUFF, g: -1, drag: 2.2, spin: sgn() * 1.4, grow: 2.2 })),
      hearts: () => this.many(12, () => this.put(at(0.7), out(4, 5), { c: any(['#ff4f7e', '#ff86a8', '#ff2f5e']), bright: 1.2, life: 1 + R() * 0.7, size: (0.3 + R() * 0.25) * k, pic: HEART, g: -1.5, drag: 1.6, turn: sgn() * 0.4, spin: sgn() * 0.6 })),
      boom: () => { this.put([x, y, z], [0, 0, 0], { c: '#ffe0a0', bright: 1.7, add: 1, life: 0.3, size: 3.4 * k, grow: 1.7 }); this.put([x, y, z], [0, 0, 0], { c: '#ffc46b', bright: 1.4, add: 0.8, life: 0.45, size: 1.4 * k, pic: WAVE, grow: 5 }); this.many(26, () => this.put(at(), out(24, 6), { c: any(['#ffb52e', '#ff7a1f', '#fff0a0']), bright: 2.6, add: 0.9, life: 0.4 + R() * 0.5, size: 0.3 * k, pic: SPARK, g: 26, drag: 1.4 })); this.many(16, () => this.put(at(0.9), out(7, 3), { c: any(['#4a4658', '#6b6478', '#ff9a4d']), life: 0.9 + R() * 0.8, size: (1 + R()) * k, pic: PUFF, g: -2, drag: 2, spin: sgn(), grow: 2 })); },
      splash: () => { this.many(26, () => this.put(at(0.5), [sgn() * 6 * k, (8 + R() * 10) * k, sgn() * 6 * k], { c: any(['#9fdcff', '#5ab8ff', '#e8f7ff']), bright: 1.2, life: 0.7 + R() * 0.4, size: (0.14 + R() * 0.16) * k, pic: DROP, g: 34, turn: 0 })); this.put([x, y, z], [0, 1, 0], { c: '#e8f7ff', life: 0.5, size: 0.8 * k, pic: WAVE, grow: 4 }); },
      coins: () => this.many(12, () => this.put(at(), out(6, 13), { c: any(['#ffd23f', '#ffb800', '#ffe98a']), bright: 1.35, add: 0.15, life: 0.9 + R() * 0.4, size: 0.32 * k, pic: COIN, g: 34, flip: 9 + R() * 8, turn: 0 })),
      magic: () => { this.many(30, i => { const a = i * 0.7, r = 1.5 * k; this.put([x + Math.cos(a) * r, y - 1 * k + R() * k, z + Math.sin(a) * r], [Math.cos(a + 1.6) * 5 * k, (2 + R() * 6) * k, Math.sin(a + 1.6) * 5 * k], { c: any(['#c48bff', '#7ef0ff', '#ff9df0', c]), bright: 1.8, add: 0.9, life: 0.6 + R() * 0.8, size: (0.16 + R() * 0.24) * k, pic: SPARK, drag: 1.5, spin: 3, delay: R() * 0.2 }); }); },
      dust: () => this.many(5, () => this.put([x + sgn() * 0.7 * k, y + 0.2, z + sgn() * 0.7 * k], [sgn() * 4 * k, 0.8 + R() * 1.6, sgn() * 4 * k], { c, life: 0.35 + R() * 0.35, size: (0.3 + R() * 0.25) * k, pic: PUFF, drag: 3, spin: sgn() * 2, grow: 2 })),
      twinkle: () => this.many(9, () => this.put(at(1), out(4, 2), { c, bright: 2, add: 0.9, life: 0.4 + R() * 0.4, size: (0.16 + R() * 0.24) * k, pic: SPARK, drag: 2, spin: 4 })),
      bonk: () => { this.put([x, y, z], [0, 0, 0], { c: '#fff', bright: 1.6, add: 0.7, life: 0.22, size: 1.5 * k, grow: 1.8 }); this.put([x, y, z], [0, 0, 0], { c: '#ffe14d', life: 0.3, size: 0.6 * k, pic: WAVE, grow: 4 }); this.many(9, () => this.put(at(), out(15, 3), { c: any(['#ffe14d', '#fff', '#ff9a3d']), bright: 1.4, life: 0.35 + R() * 0.3, size: 0.34 * k, pic: any([STAR, SHARD]), drag: 2.5, spin: sgn() * 9 })); },
      notes: () => this.many(3, () => this.put(at(1), [sgn() * 1.5, 2.5 + R() * 1.5, sgn() * 1.5], { c: any(['#ff5fa2', '#7a4dff', '#22d3ee', '#ffd23f']), life: 1 + R() * 0.5, size: 0.42, pic: NOTE, turn: sgn() * 0.3, spin: sgn() * 0.8 })),
    }; (B[kind] || B.stars)();
  }
  // things that keep coming out of a block. e = the block, dt = time since the last frame
  stream(e, dt) {
    const { p, mesh } = e, s = p.size, area = Math.min(5, Math.max(0.6, Math.sqrt(s[0] * s[2]) / 3)), v = tmp, up = kind => { v.set(sgn() * s[0] / 2, kind === 'top' ? s[1] / 2 : sgn() * s[1] / 2, sgn() * s[2] / 2); if (kind === 'skin') { const i = Math.floor(R() * 3); v.setComponent(i, (R() < 0.5 ? -1 : 1) * (s[i] / 2 + 0.15)); } if (p.shape === 'ball') v.setLength(s[0] / 2 + 0.15); return v.applyQuaternion(mesh.quaternion).add(mesh.position).toArray(); };
    ({
      sparkles: () => this.many(7 * area * dt, () => this.put(up('skin'), [0, 0.7, 0], { c: any(['#ffffff', '#fff3a0', p.color]), bright: 2, add: 0.9, life: 0.5 + R() * 0.6, size: 0.18 + R() * 0.3, pic: SPARK, spin: 2 })),
      fire: () => { this.many(26 * area * dt, () => this.put(up('top'), [sgn() * 0.9, 3.5 + R() * 3, sgn() * 0.9], { c: any(['#ff6a1f', '#ffa32e', '#ff3b1f', '#ffd65c']), bright: 1.9, add: 0.75, life: 0.45 + R() * 0.45, size: 0.5 + R() * 0.55, pic: FLAME, turn: sgn() * 0.35, spin: sgn(), grow: 0.25, g: -4 })); this.many(3 * area * dt, () => this.put(up('top'), [sgn() * 2, 6 + R() * 4, sgn() * 2], { c: '#ffb52e', bright: 2.6, add: 1, life: 1 + R(), size: 0.09, g: -1 })); },
      smoke: () => this.many(8 * area * dt, () => this.put(up('top'), [0.6 + sgn() * 0.5, 2.4 + R(), sgn() * 0.5], { c: any(['#8d90a1', '#a9adbd', '#6e7182']), life: 1.8 + R() * 1.2, size: 0.6 + R() * 0.4, pic: PUFF, spin: sgn() * 0.7, grow: 3 })),
      hearts: () => this.many(4 * area * dt, () => this.put(up('skin'), [sgn() * 0.8, 2.2 + R(), sgn() * 0.8], { c: any(['#ff4f7e', '#ff86a8', '#ff2f5e']), bright: 1.15, life: 1.1 + R() * 0.6, size: 0.24 + R() * 0.22, pic: HEART, turn: sgn() * 0.35, spin: sgn() * 0.5 })),
      bubbles: () => this.many(6 * area * dt, () => this.put(up('top'), [sgn() * 0.8, 1.8 + R() * 1.6, sgn() * 0.8], { c: any(['#ffffff', '#bfeaff', '#ffd8f4']), bright: 1.1, life: 1.6 + R() * 1.4, size: 0.16 + R() * 0.34, pic: RING, turn: 0 })),
      magic: () => this.many(16 * area * dt, () => { const a = U.uTime.value * 3 + R() * 1.2 + (R() < 0.5 ? 3.14 : 0), r = Math.max(s[0], s[2]) / 2 + 0.7; v.set(Math.cos(a) * r, sgn() * s[1] / 2, Math.sin(a) * r).add(mesh.position); this.put(v.toArray(), [0, 1.6 + R(), 0], { c: any(['#c48bff', '#7ef0ff', '#ff9df0']), bright: 1.9, add: 0.95, life: 0.6 + R() * 0.7, size: 0.14 + R() * 0.24, pic: SPARK, spin: 3 }); }),
    })[p.fx]?.();
  }
  dispose() { this.geo.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
const col = new THREE.Color(), tmp = new THREE.Vector3();
