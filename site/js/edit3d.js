// Studio's 3D view: look around, pick things, and move, turn or stretch them.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { World } from './world.js';
import { Stage } from './gfx.js';
import { GEO } from './materials.js';
import { cleanGame } from '../shared/room.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), r2 = v => Math.round(v * 100) / 100, UP = V(0, 1, 0), DOWN = V(0, -1, 0), ONE = V(1, 1, 1), AX = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], M = new THREE.Matrix4(), P = V(), Q = new THREE.Quaternion(), S = V(), EU = new THREE.Euler();
const FLAT = new Set(['box', 'ball', 'cylinder', 'wedge', 'spawn']), COLORS = ['#ff4757', '#3ddc84', '#2f9bff'];
// how far a part reaches from its middle, the way it is turned
const half = e => { const m = M.makeRotationFromQuaternion(e.mesh.quaternion).elements, s = e.mesh.scale; return V(...[0, 1, 2].map(i => (Math.abs(m[i]) * s.x + Math.abs(m[i + 4]) * s.y + Math.abs(m[i + 8]) * s.z) / 2)); };
// the same for parts that aren't in the world yet
export const boxOf = parts => bounds(parts.map(p => ({ mesh: { position: V(...p.pos), quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(...p.rot.map(THREE.MathUtils.degToRad))), scale: V(...p.size) } })));
export const bounds = list => { const b = new THREE.Box3(); for (const e of list) { const h = half(e); b.expandByPoint(P.copy(e.mesh.position).add(h)); b.expandByPoint(P.copy(e.mesh.position).sub(h)); } return b; };

// a grid that fades out in the distance
const floorGrid = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { eye: { value: V() } }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: 'varying vec3 w; uniform vec3 eye; float grid(float s){ vec2 q = w.xz / s, g = abs(fract(q - .5) - .5) / fwidth(q); return 1. - min(min(g.x, g.y), 1.); } void main(){ float a = (grid(4.) * .2 + grid(20.) * .3) * exp(-distance(w.xz, eye.xz) * .008); if (a < .004) discard; gl_FragColor = vec4(1., 1., 1., a); }' })); m.position.y = 0.03; m.renderOrder = 2; m.frustumCulled = false; return m; };

export class Editor {
  // on = what to tell Studio: pick(id, how), done(), menu(x, y, hit), get(id) -> the part being edited
  constructor(box, on) {
    this.box = box; this.on = on; this.ids = new Set(); this.mode = 'move'; this.snap = 0.5; this.enabled = true; this.keys = new Set(); this.fingers = new Set(); this.slid = 0; this.touch = matchMedia('(pointer: coarse)').matches;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000); this.camera.position.set(28, 26, 38); this.world = new World(this.scene, { editing: true });
    this.stage = new Stage(box, { onLevel: q => this.stage && this.world.setQuality(q, this.stage.renderer) }); this.world.setQuality(this.stage.q, this.stage.renderer); const c = this.canvas = this.stage.canvas;
    const o = this.orbit = new OrbitControls(this.camera, c); o.target.set(0, 0, -12); o.maxPolarAngle = 3; o.enableDamping = true; o.dampingFactor = 0.16; o.zoomToCursor = !this.touch; o.minDistance = 2; o.maxDistance = 900;
    const g = this.giz = new TransformControls(this.camera, c); this.pivot = new THREE.Object3D(); this.scene.add(this.pivot, this.gizmo = g.getHelper()); g.setSize(this.touch ? 1.35 : 0.95); g.showXY = g.showYZ = g.showXZ = false;
    for (const set of [this.gizmo.gizmo, this.gizmo.picker, ...this.gizmo.children.flatMap(q => [q.gizmo, q.picker])]) for (const m of Object.values(set || {})) for (const h of [...m.children]) if (['XYZ', 'XYZE', 'E'].includes(h.name)) m.remove(h); // only the simple arrows and rings: the middle drags over the ground
    g.addEventListener('dragging-changed', e => { o.enabled = !e.value; if (e.value) this.grab(); else { this.from = null; this.on.done(); this.attach(); } }); g.addEventListener('objectChange', () => { if (this.from) { this.pivot.updateMatrix(); this.transform(M.multiplyMatrices(this.pivot.matrix, this.from.inv).clone()); } });
    this.scene.add(this.grid = floorGrid(), this.marks = new THREE.Group(), this.grips = new THREE.Group()); this.pool = []; this.lines = []; this.edge = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)); this.makeGrips(); this.setSnap(0.5);
    box.addEventListener('pointerdown', e => this.down(e), true); addEventListener('pointermove', e => this.move(e)); addEventListener('pointerup', e => this.up(e)); addEventListener('pointercancel', e => this.up(e, true)); c.addEventListener('contextmenu', e => e.preventDefault()); c.addEventListener('pointerleave', () => { this.hoverAt = null; this.hover = null; });
    addEventListener('blur', () => this.keys.clear()); this.last = performance.now();
    new ResizeObserver(() => { const w = box.clientWidth, h = box.clientHeight; this.seen = w > 0 && h > 0; if (!this.seen) return; this.stage.size(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }).observe(box);
    this.stage.renderer.setAnimationLoop(() => this.frame());
  }
  // ---------- what is picked ----------
  get list() { return [...this.ids].map(id => this.world.parts.get(id)).filter(Boolean); }
  select(ids) { this.ids = new Set(ids); this.hover = null; this.attach(); }
  setMode(m) { this.mode = m; this.attach(); }
  setSnap(v) { this.snap = v; this.giz.setTranslationSnap(v || null); this.giz.setRotationSnap(v ? Math.PI / 12 : null); }
  // put the arrows (or rings, or pull handles) on what is picked
  attach() {
    const l = this.list; this.giz.detach(); this.grips.visible = false; if (!l.length || !this.enabled) return; if (this.mode === 'size') { this.grips.visible = true; return this.placeGrips(); }
    const one = l.length === 1, turn = this.mode === 'turn', p = this.pivot; p.scale.copy(ONE); p.quaternion.identity(); if (one) { p.position.copy(l[0].mesh.position); if (turn) p.quaternion.copy(l[0].mesh.quaternion); } else bounds(l).getCenter(p.position);
    p.updateMatrixWorld(); this.giz.setMode(turn ? 'rotate' : 'translate'); this.giz.setSpace(turn && one ? 'local' : 'world'); this.giz.attach(p);
  }
  // ---------- changing things ----------
  put(e, f) { const p = this.on.get(e.p.id); if (!p) return; Object.assign(p, f); this.world.update(e.p.id, f); }
  grab() { this.pivot.updateMatrix(); this.from = { inv: this.pivot.matrix.clone().invert(), all: this.list.map(e => ({ e, m: new THREE.Matrix4().compose(e.mesh.position, e.mesh.quaternion, ONE) })) }; }
  // move and turn everything picked by D, starting from where it was grabbed
  transform(D, all = this.from.all) { for (const { e, m } of all) { M.multiplyMatrices(D, m).decompose(P, Q, S); EU.setFromQuaternion(Q); this.put(e, { pos: P.toArray().map(r2), rot: [EU.x, EU.y, EU.z].map(v => r2(THREE.MathUtils.radToDeg(v))) }); } }
  shift(dx, dy, dz) { for (const e of this.list) this.put(e, { pos: [e.p.pos[0] + dx, e.p.pos[1] + dy, e.p.pos[2] + dz].map(r2) }); this.attach(); }
  // arrow keys: toward where the camera looks, along the grid
  nudge(right, up, fwd) { const s = this.snap || 0.1, d = this.camera.getWorldDirection(V()); d.y = 0; if (Math.abs(d.x) > Math.abs(d.z)) d.set(Math.sign(d.x), 0, 0); else d.set(0, 0, Math.sign(d.z) || -1); this.shift((d.x * fwd - d.z * right) * s, up * s, (d.z * fwd + d.x * right) * s); }
  quarter() { const l = this.list; if (!l.length) return; const c = bounds(l).getCenter(V()), D = new THREE.Matrix4().makeTranslation(c).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); this.grab(); this.transform(D); this.from = null; this.attach(); }
  // let it fall until it stands on something
  drop() {
    const l = this.list; if (!l.length) return; const b = bounds(l), skip = e => this.ids.has(e.p.id), w = [0.02, 0.5, 0.98]; let y = null;
    for (const i of w) for (const k of w) { const h = this.world.cast(V(b.min.x + (b.max.x - b.min.x) * i, b.min.y + 0.6, b.min.z + (b.max.z - b.min.z) * k), DOWN, { max: 2000, skip }); if (h && (y === null || h.point.y > y)) y = h.point.y; } this.shift(0, (y ?? 0) - b.min.y, 0);
  }
  // ---------- pull handles (Size) ----------
  makeGrips() {
    const ball = new THREE.SphereGeometry(1, 18, 12), mk = (color, data) => { const g = new THREE.Group(); for (const [s, c, o] of [[1.28, '#ffffff', 30], [1, color, 31]]) { const m = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, toneMapped: false, fog: false })); m.scale.setScalar(s); m.renderOrder = o; g.add(m); } Object.assign(g.userData, data); this.grips.add(g); };
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) mk(COLORS[i], { i, s }); for (const x of [1, -1]) for (const z of [1, -1]) mk('#ffb800', { x, z });
  }
  placeGrips() {
    const l = this.list; if (!l.length) return; const one = l.length === 1 ? l[0] : null, b = one ? null : bounds(l);
    for (const g of this.grips.children) {
      const { i, s, x, z } = g.userData; g.visible = !!one === (i !== undefined); if (!g.visible) continue; const k = v => this.camera.position.distanceTo(v) * (this.touch ? 0.026 : 0.014);
      if (one) { const d = P.copy(AX[i]).applyQuaternion(one.mesh.quaternion).multiplyScalar(s); g.position.copy(one.mesh.position).addScaledVector(d, one.mesh.scale.getComponent(i) / 2); g.position.addScaledVector(d, k(g.position) * 1.7); } else g.position.set(x > 0 ? b.max.x : b.min.x, b.max.y, z > 0 ? b.max.z : b.min.z);
      g.scale.setScalar(k(g.position));
    }
  }
  gripAt(x, y) { if (!this.grips.visible) return null; const ray = this.ray(x, y); let best = null, far = 1e9; for (const g of this.grips.children) if (g.visible && ray.distanceToPoint(g.position) < g.scale.x * (this.touch ? 2.1 : 1.6)) { const d = ray.origin.distanceTo(g.position); if (d < far) { far = d; best = g; } } return best; }
  startPull(g, x, y) {
    const l = this.list, u = g.userData, one = l.length === 1; let d, o, anchor; if (one) { d = AX[u.i].clone().applyQuaternion(l[0].mesh.quaternion).multiplyScalar(u.s); o = g.position.clone(); } else { const b = bounds(l); anchor = V(u.x > 0 ? b.min.x : b.max.x, b.min.y, u.z > 0 ? b.min.z : b.max.z); d = g.position.clone().sub(anchor); o = g.position.clone(); }
    const p = { u, one, d, len: d.length(), o, anchor, from: l.map(e => ({ e, pos: V(...e.p.pos), size: [...e.p.size], light: e.p.light || 0 })) }; d.normalize(); p.t = this.along(p, x, y); return p;
  }
  // how far along the handle's line the mouse is
  along(p, x, y) { const r = this.ray(x, y), w = p.o.clone().sub(r.origin), b = p.d.dot(r.direction), den = 1 - b * b; return den < 1e-3 ? null : (b * r.direction.dot(w) - p.d.dot(w)) / den; }
  pullTo(x, y) {
    const p = this.pull, t = this.along(p, x, y); if (t === null || p.t === null) return; const far = Math.max(-1e3, Math.min(1e3, t - p.t));
    if (p.one) {
      const { e, pos, size } = p.from[0], { i } = p.u, sh = e.p.shape, s0 = size[i]; if (Math.abs(far) < 0.02) return this.put(e, { size: [...size], pos: pos.toArray().map(r2) });
      const s = r2(Math.min(2000, Math.max(this.snap || 0.1, this.snap ? Math.round((s0 + far) / this.snap) * this.snap : s0 + far))), out = [...size]; if (sh === 'ball' && size[0] === size[1] && size[1] === size[2]) out.fill(s); else if (sh === 'npc') size.forEach((v, j) => { out[j] = r2(v * s / s0); }); else { out[i] = s; if (sh === 'cylinder' && i !== 1 && size[0] === size[2]) out[0] = out[2] = s; }
      return this.put(e, { size: out, pos: pos.clone().addScaledVector(p.d, (s - s0) / 2).toArray().map(r2) });
    }
    let k = Math.max(0.05, (p.len + far) / p.len); if (this.snap) k = Math.max(0.1, Math.round(k * 20) / 20); for (const { e, pos, size, light } of p.from) this.put(e, { size: size.map(v => Math.max(0.1, r2(v * k))), pos: pos.clone().sub(p.anchor).multiplyScalar(k).add(p.anchor).toArray().map(r2), ...(light ? { light: Math.min(60, r2(light * k)) } : {}) });
  }
  // ---------- dragging things over the ground ----------
  startDrag(x, y, hit, origin) {
    const l = this.list, b = bounds(l), mid = b.getCenter(V()), size = b.getSize(V()), skip = e => this.ids.has(e.p.id), in1 = Math.min(3, size.y / 2), under = hit && this.world.cast(V(mid.x, b.min.y + in1, mid.z), DOWN, { max: in1 + 1.6, skip }), h = hit && this.world.castFrom(this.camera, x, y, { max: 600, skip });
    const base = origin || V(mid.x, under ? under.point.y : b.min.y, mid.z); // rocks stay a bit in the ground, coins keep hovering
    const d = this.d = { from: l.map(e => [e, V(...e.p.pos)]), base, half: size.multiplyScalar(0.5), air: !!hit && (!under || !h || h.distance > hit.distance + 60), y: hit ? hit.point.y : 0, off: V() }; if (hit) d.off.copy(d.air ? hit.point : h.point).sub(base); return d;
  }
  dragTo(x, y) {
    const d = this.d, g = v => (this.snap ? Math.round(v / this.snap) * this.snap : v), h = d.air ? null : this.world.castFrom(this.camera, x, y, { max: 600, skip: e => this.ids.has(e.p.id) || (['ball', 'npc'].includes(e.p.shape) && Math.max(...e.p.size) < 14) }), to = V(); // not up into trees or onto people's heads
    if (h) { const n = h.normal, p = h.point; to.set(g(p.x - d.off.x), p.y, g(p.z - d.off.z)); if (n.y < -0.5) to.y -= d.half.y * 2; else if (n.y < 0.5) { const a = Math.abs(n.x) > Math.abs(n.z) ? 'x' : 'z'; to[a] = p[a] + Math.sign(n[a]) * d.half[a]; to.y = g(p.y - d.half.y); } } else {
      const r = this.ray(x, y), t = (d.y - r.origin.y) / r.direction.y; if (!(t > 0) || t > 900) return; const p = r.at(t, V()); to.set(g(p.x - d.off.x), d.base.y, g(p.z - d.off.z));
    }
    to.sub(d.base); for (const [e, p] of d.from) this.put(e, { pos: p.clone().add(to).toArray().map(r2) }); if (this.giz.object) this.pivot.position.copy(this.list.length === 1 ? this.list[0].mesh.position : bounds(this.list).getCenter(P));
  }
  // where a new thing should go when it is added with a tap: on the ground in the middle of the view, next to what is already there
  spot(size) {
    const small = e => Math.max(e.p.size[0], e.p.size[2]) < 14, h = this.world.castFrom(this.camera, 0, 0, { max: 220, skip: small }), t = h?.point || this.orbit.target, g = v => Math.round(v * 2) / 2, y = t.y, step = Math.max(size.x, size.z) + 1, boxes = [...this.world.parts.values()].filter(small).map(e => bounds([e]));
    for (let r = 0; r < 5; r++) for (let i = -r; i <= r; i++) for (let k = -r; k <= r; k++) { if (Math.max(Math.abs(i), Math.abs(k)) !== r) continue; const x = g(t.x + i * step), z = g(t.z + k * step), b = new THREE.Box3(V(x - size.x / 2 + 0.05, y + 0.05, z - size.z / 2 + 0.05), V(x + size.x / 2 - 0.05, y + size.y, z + size.z / 2 - 0.05)); if (!boxes.some(q => q.intersectsBox(b))) return V(x, y, z); } return V(g(t.x), y, g(t.z));
  }
  // ---------- mouse and fingers ----------
  ndc(x, y) { const r = this.canvas.getBoundingClientRect(); return [(x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2]; }
  inside(x, y) { const r = this.canvas.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; }
  ray(x, y) { this.world.ray.setFromCamera(new THREE.Vector2(x, y), this.camera); return this.world.ray.ray; }
  hitAt(cx, cy) { return this.world.castFrom(this.camera, ...this.ndc(cx, cy)); }
  down(e) {
    if (e.target !== this.canvas || !this.enabled) return; const a = document.activeElement; if (a && a !== document.body) a.blur(); this.on.tap?.(); this.fingers.add(e.pointerId); this.hover = this.hoverAt = null; if (this.fingers.size > 1) { this.multi = true; if (!this.d) this.hold = null; return; }
    this.at = [e.clientX, e.clientY]; this.slid = 0; this.multi = this.onGiz = false; this.fly = null; if (e.button !== 0) return; const [x, y] = this.ndc(e.clientX, e.clientY);
    if (this.giz.object) { this.giz.pointerHover({ x, y, button: 0 }); if (this.giz.axis) { this.onGiz = true; return; } } const g = this.gripAt(x, y); if (g) { this.pull = this.startPull(g, x, y); this.orbit.enabled = false; return; }
    const h = this.world.castFrom(this.camera, x, y); if (e.shiftKey) { this.lasso = document.createElement('div'); this.lasso.className = 'lasso'; this.orbit.enabled = false; return; }
    if (h && this.ids.has(h.id) && bounds(this.list).getSize(S).setY(0).length() < 90) { this.hold = { x, y, h }; this.orbit.enableRotate = false; } // grabbed something that is picked: it moves, not the camera
  }
  move(e) {
    if (!this.fingers.has(e.pointerId)) { if (e.pointerType === 'mouse' && !this.fingers.size && this.enabled) this.hoverAt = e.target === this.canvas ? [e.clientX, e.clientY] : null; return; }
    this.slid = Math.max(this.slid, Math.hypot(e.clientX - this.at[0], e.clientY - this.at[1])); const [x, y] = this.ndc(e.clientX, e.clientY); if (this.pull) return this.pullTo(x, y); if (this.slid < 6) return;
    if (this.lasso) { if (!this.lasso.isConnected) this.box.append(this.lasso); const r = this.box.getBoundingClientRect(), [a, b] = this.at; Object.assign(this.lasso.style, { left: Math.min(a, e.clientX) - r.left + 'px', top: Math.min(b, e.clientY) - r.top + 'px', width: Math.abs(e.clientX - a) + 'px', height: Math.abs(e.clientY - b) + 'px' }); return; }
    if (this.hold) { if (!this.d) { this.startDrag(this.hold.x, this.hold.y, this.hold.h); this.orbit.enabled = false; } this.dragTo(x, y); }
  }
  up(e, lost) {
    if (!this.fingers.delete(e.pointerId)) return; const tap = !lost && this.slid < 6 && !this.multi && !this.pull, how = { add: e.shiftKey || e.ctrlKey || e.metaKey, alone: e.altKey }, l = this.lasso;
    if (this.d) { this.d = null; this.attach(); this.on.done(); } else if (this.pull) { this.pull = null; this.on.done(); } else if (l?.isConnected) { const [x1, y1] = this.ndc(Math.min(this.at[0], e.clientX), Math.min(this.at[1], e.clientY)), [x2, y2] = this.ndc(Math.max(this.at[0], e.clientX), Math.max(this.at[1], e.clientY)), got = []; for (const q of this.world.parts.values()) { if (Math.max(...q.p.size) > 60) continue; /* not the ground */ P.copy(q.mesh.position).project(this.camera); if (P.z < 1 && P.x > x1 && P.x < x2 && P.y < y1 && P.y > y2) got.push(q.p.id); } this.on.lasso(got); } else if (tap && e.button === 0) { const h = this.hitAt(e.clientX, e.clientY); if (!this.onGiz || (h && this.ids.has(h.id))) this.on.pick(h?.id, how); } else if (tap && e.button === 2) this.on.menu(e.clientX, e.clientY, this.hitAt(e.clientX, e.clientY));
    l?.remove(); this.lasso = this.hold = null; if (!this.fingers.size) { this.orbit.enabled = this.orbit.enableRotate = true; }
  }
  // ---------- camera ----------
  // fly there smoothly. box = what should fit in view
  look(box, close = 1) { const c = box.getCenter(V()), r = Math.max(5, box.getSize(V()).length() * 0.62) * close / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2)) * (this.camera.aspect < 1 ? 1.4 : 1), d = this.camera.position.clone().sub(this.orbit.target).setLength(Math.min(r, 700)); if (d.y < 0.25 * r) d.setY(0.45 * r).setLength(Math.min(r, 700)); this.fly = { a: this.camera.position.clone(), b: c.clone().add(d), c: this.orbit.target.clone(), d: c, t: 0 }; }
  focus() { const l = this.list; if (l.length) this.look(bounds(l)); }
  view(pos, target) { this.fly = null; this.camera.position.set(...pos); this.orbit.target.set(...target); this.orbit.update(); }
  steer(dt) {
    if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + dt * 3.2); const k = 1 - (1 - f.t) ** 3; this.camera.position.lerpVectors(f.a, f.b, k); this.orbit.target.lerpVectors(f.c, f.d, k); if (f.t === 1) this.fly = null; }
    const k = q => (this.keys.has(q) ? 1 : 0), x = k('d') - k('a'), y = k('e') - k('q'), z = k('w') - k('s'); if (!x && !y && !z) { this.speed = 0; return; } this.fly = null; this.speed = Math.min(1, (this.speed || 0) + dt * 3); const f = this.camera.getWorldDirection(V()), r = V().crossVectors(f, UP).normalize(), v = f.multiplyScalar(z).addScaledVector(r, x).addScaledVector(UP, y).setLength(dt * (k('shift') ? 14 : 48) * (0.35 + this.speed)); this.camera.position.add(v); this.orbit.target.add(v);
  }
  // ---------- drawing ----------
  frame() {
    const now = performance.now(), ms = now - this.last, dt = Math.min(0.1, ms / 1000); this.last = now; if (this.paused || !this.seen) return; this.steer(dt); this.orbit.update(); this.world.frame(dt, this.camera, this.orbit.target); if (this.hoverAt && (this.n = (this.n || 0) + 1) % 3 === 0) { const h = this.giz.axis ? null : this.hitAt(...this.hoverAt); this.hover = h && !this.ids.has(h.id) ? this.on.family(h.id) : null; this.canvas.style.cursor = h ? (this.ids.has(h.id) ? 'move' : 'pointer') : ''; }
    this.outline(); if (this.grips.visible) this.placeGrips(); this.grid.position.set(this.orbit.target.x, 0.03, this.orbit.target.z); this.grid.material.uniforms.eye.value.copy(this.orbit.target); this.stage.render(this.scene, this.camera); this.stage.watch(ms);
  }
  // a thick line around what is picked, a thin white one around what the mouse is on
  outline() {
    let n = 0, m = 0; const fat = (e, color, k) => { if (!FLAT.has(e.p.shape)) return; const o = this.pool[n] ||= this.marks.add(new THREE.Mesh(GEO.box, new THREE.MeshBasicMaterial({ side: THREE.BackSide, toneMapped: false, fog: false }))).children.at(-1); n++; o.visible = true; o.geometry = GEO[e.p.shape]; o.material.color.set(color); o.position.copy(e.mesh.position); o.quaternion.copy(e.mesh.quaternion); const t = this.camera.position.distanceTo(o.position) * k; o.scale.copy(e.mesh.scale).addScalar(t); };
    const thin = (pos, q, size, color, a) => { const o = this.lines[m] ||= this.marks.add(new THREE.LineSegments(this.edge, new THREE.LineBasicMaterial({ depthTest: false, transparent: true, toneMapped: false, fog: false }))).children.at(-1); m++; o.visible = true; o.renderOrder = 20; o.position.copy(pos); o.quaternion.copy(q); o.scale.copy(size).multiplyScalar(1.004); o.material.color.set(color); o.material.opacity = a; };
    const l = this.list, b = l.length > 1 && bounds(l); if (l.length <= 80) for (const e of l) { fat(e, '#ffd23f', 0.0075); if (l.length === 1 || !FLAT.has(e.p.shape)) thin(e.mesh.position, e.mesh.quaternion, e.mesh.scale, '#ffe14d', 0.75); } if (b) thin(b.getCenter(P), Q.identity(), b.getSize(S), '#ffe14d', 0.6);
    for (const id of (this.hover || []).slice(0, 60)) { const e = this.world.parts.get(id); if (e) { fat(e, '#ffffff', 0.005); if (!FLAT.has(e.p.shape)) thin(e.mesh.position, e.mesh.quaternion, e.mesh.scale, '#ffffff', 0.8); } } for (; n < this.pool.length; n++) this.pool[n].visible = false; for (; m < this.lines.length; m++) this.lines[m].visible = false;
  }
  // a picture of the game, without the arrows and the grid
  picture(w = 640, h = 360) { const hide = [this.gizmo, this.grid, this.marks, this.grips], was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); const u = this.stage.photo(this.scene, this.camera, w, h); hide.forEach((o, i) => { o.visible = was[i]; }); return u; }
  // a little picture of just these parts
  shot(parts, w = 168, h = 126, bg = '#eaf3fd') {
    const s = new THREE.Scene(), world = new World(s, { editing: true }), cam = new THREE.PerspectiveCamera(28, w / h, 0.1, 3000); world.setQuality(1, this.stage.renderer); world.sky.group.visible = false; for (const p of cleanGame({ parts }).parts) world.add({ ...p, label: '' });
    const b = bounds(world.parts.values()), c = b.getCenter(V()), z = b.getSize(V()), floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 })); floor.position.y = b.min.y; floor.receiveShadow = true; s.add(floor);
    const dir = V(-0.62, 0.5, 0.9).normalize(), side = V().crossVectors(dir, UP).normalize(), top = V().crossVectors(side, dir), far = v => Math.abs(v.x) * z.x / 2 + Math.abs(v.y) * z.y / 2 + Math.abs(v.z) * z.z / 2, tan = Math.tan(THREE.MathUtils.degToRad(14)), dist = Math.max(far(top) / tan, far(side) / tan / cam.aspect) * 1.12 + far(dir);
    cam.position.copy(c).addScaledVector(dir, dist); cam.lookAt(c); cam.updateMatrixWorld(); for (let i = 0; i < 24; i++) world.frame(0.05, cam, c); s.fog = null; s.background = new THREE.Color(bg); const u = this.stage.photo(s, cam, w, h, { plain: true, type: 'image/webp', quality: 0.86 }); world.dispose(); floor.geometry.dispose(); floor.material.dispose(); return u;
  }
}
