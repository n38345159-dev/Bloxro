// Draws the 3D world: blocks, sky, lamps, sparks. Used by games and by Studio.
// Blocks with the same shape and material are drawn together in one go, so big worlds stay fast.
import * as THREE from 'three';
import { GEO, partMaterial, U } from './materials.js';
import { Sky } from './sky.js';
import { Sparks } from './fx.js';
import { Buddy, npcLook } from './buddy.js';
export { Buddy };

const rad = THREE.MathUtils.degToRad, M = new THREE.Matrix4(), SZ = new THREE.Vector3(), C = new THREE.Color(), Q = new THREE.Quaternion(), T = new THREE.Vector3();
// words that are very close to the camera stop growing, so they never fill the screen. far = names of players also stay readable from far away
function fitText(_r, _s, cam) { const e = this.matrixWorld.elements, c = cam.matrixWorld.elements, d = Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]), k = d < 15 ? d / 15 : this.far && d > 45 ? Math.min(2.4, d / 45) : 1; if (k !== 1) for (let i = 0; i < 12; i++) e[i] *= k; }
export function textSprite(text, { color = '#fff', size = 1, bg = null, far = false } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '900 60px Nunito, system-ui, sans-serif'; g.font = font; const w = Math.min(1200, g.measureText(text).width + 60); c.width = w; c.height = 104;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(3, 3, w - 6, 98, 34); g.fill(); } else { g.lineWidth = 13; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,18,46,.92)'; g.strokeText(text, w / 2, 54, w - 40); }
  g.fillStyle = color; g.fillText(text, w / 2, 54, w - 40); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, toneMapped: false })); s.scale.set(w / 104 * 1.3 * size, 1.3 * size, 1); s.renderOrder = 10; s.far = far; s.onBeforeRender = fitText; return s;
}
export const freeSprite = s => { s.removeFromParent(); s.material.map.dispose(); s.material.dispose(); };
let halo; const haloTex = () => { if (halo) return halo; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 0.9], [0.1, 0.6], [0.2, 0.36], [0.35, 0.17], [0.5, 0.075], [0.7, 0.02], [0.9, 0.002], [1, 0]].forEach(([o, a]) => q.addColorStop(o, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); halo = new THREE.CanvasTexture(c); return halo; };

// all blocks of one shape and material
class Batch {
  constructor(world, geo, mat, shadow) { Object.assign(this, { world, geo, mat, shadow }); this.list = []; this.make(16); }
  make(cap) {
    const old = this.mesh, m = this.mesh = new THREE.InstancedMesh(this.geo, this.mat, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.cap = cap;
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); old.removeFromParent(); old.dispose(); }
    m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true; m.count = this.list.length; this.world.group.add(m);
  }
  add(e) { if (this.list.length === this.cap) this.make(this.cap * 2); e.batch = this; e.slot = this.list.length; this.list.push(e); this.mesh.count = this.list.length; this.mesh.visible = true; this.write(e); }
  drop(e) { const last = this.list.pop(); if (last !== e) { this.list[e.slot] = last; last.slot = e.slot; this.write(last); } e.batch = null; this.mesh.count = this.list.length; this.mesh.visible = this.list.length > 0; }
  write(e) { const m = this.mesh; M.compose(e.mesh.position, e.mesh.quaternion, e.mesh.scale).toArray(m.instanceMatrix.array, e.slot * 16); C.set(e.p.color).toArray(m.instanceColor.array, e.slot * 3); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  dispose() { this.mesh.removeFromParent(); this.mesh.dispose(); }
}

export class World {
  constructor(scene, { editing = false } = {}) {
    this.scene = scene; this.editing = editing; this.parts = new Map(); this.group = new THREE.Group(); scene.add(this.group); this.sky = new Sky(scene); this.sparks = new Sparks(scene);
    this.batches = new Map(); this.mats = new Map(); this.streams = new Set(); this.lights = new Set(); this.npcs = new Set(); this.lamps = []; this.q = 1; this.ray = new THREE.Raycaster(); this.t = 0;
  }
  setQuality(q, renderer) {
    const cheap = q === 0, swap = cheap !== this.cheap; this.q = q; this.cheap = cheap; this.sky.setQuality(q, renderer); this.sparks.amount = [0.4, 0.8, 1][q]; for (const l of this.lamps) l.removeFromParent(); this.lamps = [];
    if (swap) { for (const e of this.parts.values()) this.undraw(e); for (const b of this.batches.values()) b.dispose(); for (const m of this.mats.values()) m.dispose(); this.batches.clear(); this.mats.clear(); for (const e of this.parts.values()) this.draw(e); }
  }
  setSky(name) { this.sky.set(name); }
  setWeather(name) { this.sky.rain.set(name); }
  add(p) {
    this.remove(p.id); const mesh = new THREE.Object3D(), e = { p: { fx: 'none', light: 0, ...p }, mesh, label: null }; mesh.userData.id = p.id;
    this.parts.set(p.id, e); this.apply(e, null, true); return e;
  }
  remove(id) { const e = this.parts.get(id); if (!e) return; this.parts.delete(id); this.undraw(e); if (e.label) freeSprite(e.label); this.streams.delete(e); this.unlight(e); }
  clear() { for (const id of [...this.parts.keys()]) this.remove(id); this.sparks.clear(); }
  // Change some fields of a part. With smooth=true, position/rotation glide there.
  update(id, f, smooth = false) { const e = this.parts.get(id); if (!e) return; Object.assign(e.p, f); this.apply(e, f, !smooth); }
  apply(e, f, snap) {
    const { p, mesh } = e, all = !f, ch = k => all || k in f;
    if (ch('pos') || ch('rot')) { e.q ||= new THREE.Quaternion(); e.q.setFromEuler(new THREE.Euler(...p.rot.map(rad))); if (snap) { mesh.position.fromArray(p.pos); mesh.rotation.set(...p.rot.map(rad)); e.moving = false; } else e.moving = true; }
    if (ch('size')) { mesh.scale.fromArray(p.size); e.r = Math.hypot(...p.size) / 2; }
    if (ch('label')) { if (e.label) freeSprite(e.label); e.label = p.label ? textSprite(p.label, { size: 1.5 }) : null; if (e.label) this.group.add(e.label); }
    if (ch('fx') || ch('hidden')) { if (p.fx && p.fx !== 'none' && !p.hidden) this.streams.add(e); else this.streams.delete(e); }
    if (ch('light') || ch('hidden') || ch('color')) { this.unlight(e); if (p.light > 0 && !p.hidden) { const s = e.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: p.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 })); s.scale.setScalar(Math.max(...p.size) + p.light * 0.42); s.renderOrder = 7; this.group.add(s); this.lights.add(e); this.lampAt = 0; } }
    if (all || ['shape', 'material', 'opacity', 'hidden', 'color', 'look'].some(k => k in f)) this.draw(e); else this.write(e);
    if (e.label) e.label.visible = !p.hidden;
  }
  unlight(e) { if (e.halo) { e.halo.removeFromParent(); e.halo.material.dispose(); e.halo = null; } this.lights.delete(e); }
  // put the part where it gets drawn: together with others like it, or alone if you can see through it
  draw(e) {
    const { p } = e, shape0 = p.shape, shape = GEO[p.shape] ? p.shape : 'box', kind = shape === 'spawn' ? 'spawn' : p.material, tinted = !!GEO[shape].attributes.color; let op = p.opacity * (kind === 'glass' ? 0.4 : kind === 'water' ? 0.82 : 1); if (this.editing) op = Math.max(op, 0.15);
    if (p.hidden || op <= 0) return this.undraw(e); if (shape0 === 'npc') return this.drawNpc(e); const key = shape + '|' + kind, opts = { cheap: this.cheap, tinted };
    if (op > 0.995) {
      if (e.batch?.key !== key) { this.undraw(e); let b = this.batches.get(key); if (!b) { const mk = kind + tinted; if (!this.mats.has(mk)) this.mats.set(mk, partMaterial(kind, opts)); b = new Batch(this, GEO[shape], this.mats.get(mk), kind !== 'lava'); b.key = key; this.batches.set(key, b); } b.add(e); }
    } else {
      if (e.solo?.key !== key) { this.undraw(e); const m = e.solo = new THREE.Mesh(GEO[shape], partMaterial(kind, { ...opts, clear: true })); m.key = key; m.receiveShadow = true; this.group.add(m); }
      const m = e.solo.material; m.opacity = op; m.color.set(p.color); m.depthWrite = op > 0.6 && kind !== 'water'; e.solo.castShadow = op > 0.6 && kind !== 'water';
    }
    this.write(e);
  }
  // a character that isn't a player
  drawNpc(e) {
    const look = npcLook(e.p), k = JSON.stringify(look); if (e.npc?.key !== k) { this.undraw(e); const b = e.npc = new Buddy(look, null, this.cheap); b.key = k; b.creepy = e.p.look === 'zombie'; this.group.add(b.root); this.npcs.add(e); e.was = e.mesh.position.clone(); } this.write(e);
  }
  undraw(e) { if (e.npc) { e.npc.dispose(); e.npc = null; this.npcs.delete(e); } e.batch?.drop(e); if (e.solo) { e.solo.removeFromParent(); e.solo.material.dispose(); e.solo = null; } }
  // the part moved: tell the graphics card, and bring its label along
  write(e) {
    const { mesh } = e; e.batch?.write(e); if (e.solo) { e.solo.position.copy(mesh.position); e.solo.quaternion.copy(mesh.quaternion); e.solo.scale.copy(mesh.scale); }
    if (e.npc) { const r = e.npc.root; r.scale.setScalar(mesh.scale.y / 5); r.quaternion.copy(mesh.quaternion).multiply(FLIP); r.position.set(0, -mesh.scale.y / 2, 0).applyQuaternion(mesh.quaternion).add(mesh.position); }
    if (e.halo) e.halo.position.copy(mesh.position); if (e.label) e.label.position.copy(mesh.position).y += this.tall(e) + 1.4;
  }
  // half its height, the way it is turned now
  tall(e) { const m = M.makeRotationFromQuaternion(e.mesh.quaternion).elements, s = e.p.size; return (Math.abs(m[1]) * s[0] + Math.abs(m[5]) * s[1] + Math.abs(m[9]) * s[2]) / 2; }
  // dt seconds went by. at = what the camera is looking at
  frame(dt, camera, at) {
    U.uTime.value += dt; const k = 1 - Math.exp(-dt * 24);
    for (const e of this.parts.values()) if (e.moving) {
      T.fromArray(e.p.pos); const m = e.mesh; if (m.position.distanceToSquared(T) > 900) m.position.copy(T); else m.position.lerp(T, k); m.quaternion.slerp(e.q, k);
      if (m.position.distanceToSquared(T) < 1e-6 && m.quaternion.angleTo(e.q) < 1e-3) { m.position.copy(T); m.quaternion.copy(e.q); e.moving = false; } this.write(e);
    }
    for (const e of this.npcs) { const m = e.mesh.position, v = Math.hypot(m.x - e.was.x, m.z - e.was.z) / (dt || 1), up = (m.y - e.was.y) / (dt || 1); e.was.copy(m); e.go = (e.go || 0) + (v - (e.go || 0)) * Math.min(1, dt * 8); if (m.distanceToSquared(camera.position) < 40000) e.npc.animate(dt, e.go > 1 ? 1 : Math.abs(up) > 6 ? 2 : 0, { pace: Math.min(1.6, e.go / 12), fall: up }); }
    for (const e of this.streams) if (e.mesh.position.distanceToSquared(camera.position) < 14400) this.sparks.stream(e, dt);
    if (this.lights.size && this.q) this.shine(dt, at);
    if (this.sky.rain.kind && (this.roofAt = (this.roofAt || 0) - dt) < 0) { this.roofAt = 0.3; this.covered = !!this.cast(camera.position, UP, { max: 60, skip: e => !e.p.solid }); }
    this.sparks.frame(); this.sky.frame(dt, at, camera, this.covered);
  }
  // only the closest lamps really light things up
  shine(dt, at) {
    if (!this.lamps.length) for (let i = 0; i < [0, 2, 4][this.q]; i++) { const l = new THREE.PointLight('#fff', 0, 10); this.scene.add(l); this.lamps.push(l); }
    if ((this.lampAt = (this.lampAt || 0) - dt) < 0) { this.lampAt = 0.25; this.near = [...this.lights].sort((a, b) => a.mesh.position.distanceToSquared(at) - b.mesh.position.distanceToSquared(at)).slice(0, this.lamps.length); }
    this.lamps.forEach((l, i) => { const e = this.near[i]; l.intensity = 0; if (!e?.halo) return; l.position.copy(e.mesh.position).y += this.tall(e) * 0.4; l.color.set(e.p.color); l.distance = e.p.light * 1.5; l.intensity = e.p.light ** 2 * 0.42; });
  }
  burst(kind, pos, color, k) { this.sparks.burst(kind, pos, color, k); }
  // What does a line from o going toward d hit first? Exact for every shape.
  cast(o, d, { max = 1e9, skip } = {}) {
    let best = null, far = max;
    for (const e of this.parts.values()) {
      if (e.p.hidden && !this.editing || skip?.(e)) continue; const c = e.mesh.position, x = c.x - o.x, y = c.y - o.y, z = c.z - o.z, along = x * d.x + y * d.y + z * d.z;
      if (along < -e.r || along - e.r > far || x * x + y * y + z * z - along * along > e.r * e.r) continue;
      Q.copy(e.mesh.quaternion).conjugate(); const s = e.mesh.scale, O = SZ.set(-x, -y, -z).applyQuaternion(Q).divide(s), D = T.copy(d).applyQuaternion(Q).divide(s), h = through(e.p.shape, O, D);
      if (h && h.t < far) { far = h.t; best = { e, id: e.p.id, distance: h.t, normal: new THREE.Vector3(...h.n).divide(s).applyQuaternion(e.mesh.quaternion).normalize() }; }
    }
    if (best) best.point = new THREE.Vector3().copy(d).multiplyScalar(best.distance).add(o); return best;
  }
  castFrom(camera, x, y, opts) { this.ray.setFromCamera(new THREE.Vector2(x, y), camera); return this.cast(this.ray.ray.origin, this.ray.ray.direction, opts); }
  dispose() { this.clear(); this.sky.dispose(); this.sparks.dispose(); for (const b of this.batches.values()) b.dispose(); for (const m of this.mats.values()) m.dispose(); }
}
const UP = new THREE.Vector3(0, 1, 0), FLIP = new THREE.Quaternion(0, 1, 0, 0); // characters look the other way
// flat sides of each shape: [normal, how far out]
const SIDES = [[[1, 0, 0], 0.5], [[-1, 0, 0], 0.5], [[0, 1, 0], 0.5], [[0, -1, 0], 0.5], [[0, 0, 1], 0.5], [[0, 0, -1], 0.5]], RAMP = [SIDES[0], SIDES[1], SIDES[3], SIDES[5], [[0, 1, 1], 0]], CAPS = [SIDES[2], SIDES[3]];
function through(shape, o, d) {
  let a = -1e9, b = 1e9, n = null;
  const flat = l => { for (const [m, k] of l) { const v = m[0] * d.x + m[1] * d.y + m[2] * d.z, u = k - (m[0] * o.x + m[1] * o.y + m[2] * o.z); if (Math.abs(v) < 1e-9) { if (u < 0) return false; } else if (v < 0) { if (u / v > a) { a = u / v; n = m; } } else b = Math.min(b, u / v); if (a > b) return false; } return true; };
  const round = (A, B, c, at) => { const q = B * B - A * c; if (q < 0) return false; if (A < 1e-12) return c <= 0; const r = Math.sqrt(q), t = (-B - r) / A; if (t > a) { a = t; n = at(t); } b = Math.min(b, (-B + r) / A); return a <= b; };
  if (shape === 'ball') { if (!round(d.dot(d), o.dot(d), o.dot(o) - 0.25, t => [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t])) return null; }
  else if (shape === 'cylinder') { if (!flat(CAPS) || !round(d.x * d.x + d.z * d.z, o.x * d.x + o.z * d.z, o.x * o.x + o.z * o.z - 0.25, t => [o.x + d.x * t, 0, o.z + d.z * t])) return null; }
  else if (!flat(shape === 'wedge' ? RAMP : SIDES)) return null;
  return a > 1e-4 && n ? { t: a, n } : null;
}
