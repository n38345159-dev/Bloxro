// Draws the 3D world: parts, sky and characters. Used by the player and by Studio.
import * as THREE from 'three';

const texCache = {};
function texture(kind) {
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (kind === 'plastic') { g.strokeStyle = 'rgba(0,0,0,.07)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); }
  if (kind === 'grass') for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,60,0,.10)' : 'rgba(255,255,160,.16)'; g.fillRect(rnd() * 128, rnd() * 128, 2, 6); }
  if (kind === 'wood') { for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(60,25,0,${0.05 + rnd() * 0.12})`; g.fillRect(0, i * 32, 128, 32); g.fillStyle = 'rgba(40,15,0,.35)'; g.fillRect(0, i * 32, 128, 2); } for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(60,25,0,.12)'; g.fillRect(rnd() * 128, rnd() * 128, 20 + rnd() * 40, 1.5); } }
  if (kind === 'brick') { g.fillStyle = '#d9d2cc'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 4; y++) for (let x = -1; x < 3; x++) { const v = 225 + rnd() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } g.globalCompositeOperation = 'multiply'; g.strokeStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < 4; y++) { g.beginPath(); g.moveTo(0, y * 32); g.lineTo(128, y * 32); g.stroke(); } }
  if (kind === 'ice') for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(80,160,255,.28)'; g.beginPath(); g.moveTo(rnd() * 128, rnd() * 128); g.lineTo(rnd() * 128, rnd() * 128); g.stroke(); }
  if (kind === 'spawn') { // a big smiley face
    g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ff7a3d'; g.lineWidth = 12; g.strokeRect(6, 6, 116, 116);
    g.fillStyle = g.strokeStyle = '#1d1b3a'; g.lineWidth = 9; g.lineCap = 'round';
    for (const x of [46, 82]) { g.beginPath(); g.ellipse(x, 50, 7, 12, 0, 0, 7); g.fill(); }
    g.beginPath(); g.arc(64, 66, 28, 0.35, 2.79); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[kind] = t);
}

function wedgeGeo() {
  // slope goes up toward -Z (away from the player)
  const v = [], uv = [], push = (...p) => p.forEach(([a, b]) => { v.push(...a); uv.push(...b); });
  const A = [-.5, -.5, .5], Bb = [.5, -.5, .5], C = [.5, -.5, -.5], D = [-.5, -.5, -.5], E = [-.5, .5, -.5], G = [.5, .5, -.5];
  const q = (a, b, c, d) => push([a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [a, [0, 0]], [c, [1, 1]], [d, [0, 1]]);
  q(A, Bb, G, E); q(D, C, Bb, A); q(C, D, E, G);
  push([A, [1, 0]], [E, [0, 1]], [D, [0, 0]]); push([Bb, [0, 0]], [C, [1, 0]], [G, [1, 1]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}
const BASE = { box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(0.5, 32, 20), cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 32), wedge: wedgeGeo() };
// tool models: built from little boxes, squashed into 1x1x1 like every other shape. Shade 1 = the part's own color.
function model(list) {
  const pos = [], nor = [], uv = [], col = [];
  for (const [w, h, d, x, y, z, shade, tilt = 0] of list) {
    const g = new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z).toNonIndexed(), a = g.attributes;
    pos.push(...a.position.array); nor.push(...a.normal.array); uv.push(...a.uv.array); for (let i = 0; i < a.position.count; i++) col.push(...(Array.isArray(shade) ? shade : [shade, shade, shade])); g.dispose();
  }
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  return g;
}
BASE.sword = model([[0.45, 0.68, 0.5, 0, 0.1, 0, 1], [0.3, 0.06, 0.3, 0, 0.47, 0, 1], [1, 0.06, 1, 0, -0.26, 0, [0.5, 0.36, 0.08]], [0.5, 0.2, 0.32, 0, -0.38, 0, [0.12, 0.07, 0.04]]]);
BASE.pan = model([[0.8, 0.5, 1, 0, 0.25, 0, 1], [1, 0.32, 0.9, 0, 0.25, 0, 1], [0.7, 0.4, 0.2, 0, 0.25, 0.42, 0.7], [0.18, 0.52, 0.5, 0, -0.24, 0, [0.3, 0.16, 0.07]]]);
BASE.blaster = model([[0.8, 0.5, 0.62, 0, 0.2, 0.12, 1], [0.45, 0.28, 0.4, 0, 0.22, -0.3, 0.25], [1, 0.14, 0.2, 0, 0.3, 0.05, 0.12], [0.55, 0.55, 0.2, 0, -0.22, 0.24, 0.12, -0.2]]);
const kindOf = p => (p.shape === 'spawn' ? 'spawn' : p.material);

function boxUV(mesh, size, stretch) {
  const uv = mesh.geometry.attributes.uv, o = BASE.box.attributes.uv, k = 0.25;
  const dims = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
  for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2]; uv.setXY(i, o.getX(i) * (stretch ? 1 : size[a] * k), o.getY(i) * (stretch ? 1 : size[b] * k)); }
  uv.needsUpdate = true;
}

export function textSprite(text, { color = '#fff', size = 1, bg = null } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '900 44px Nunito, system-ui, sans-serif';
  g.font = font; const w = Math.min(900, g.measureText(text).width + 44); c.width = w; c.height = 76;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(2, 2, w - 4, 72, 22); g.fill(); } else { g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(20,20,40,.85)'; g.strokeText(text, w / 2, 40, w - 30); }
  g.fillStyle = color; g.fillText(text, w / 2, 40, w - 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(w / 76 * 1.3 * size, 1.3 * size, 1); s.raycast = () => {};
  return s;
}
export const freeSprite = s => { s.removeFromParent(); s.material.map.dispose(); s.material.dispose(); };

export class World {
  constructor(scene) {
    this.scene = scene; this.parts = new Map();
    this.group = new THREE.Group(); scene.add(this.group);
    this.hemi = new THREE.HemisphereLight('#fff', '#8b8fa8', 1.6);
    this.sun = new THREE.DirectionalLight('#fff', 2.4); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    Object.assign(this.sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 320 });
    scene.add(this.hemi, this.sun, this.sun.target);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: 'uniform vec3 a; uniform vec3 b; varying vec3 p; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(-.05,.55, normalize(p).y)),1.);\n#include <colorspace_fragment>\n}',
    }));
    this.dome.raycast = () => {}; this.dome.renderOrder = -10; scene.add(this.dome);
    const sp = []; for (let i = 0; i < 1200; i++) { const u = Math.random() * 6.283, y = Math.random(), r = Math.sqrt(1 - y * y); sp.push(Math.cos(u) * r * 800, y * 800, Math.sin(u) * r * 800); }
    this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), new THREE.PointsMaterial({ color: '#fff', size: 2, sizeAttenuation: false, fog: false, depthWrite: false }));
    this.stars.raycast = () => {}; scene.add(this.stars);
    this.setSky('day');
  }
  setSky(name) {
    const [top, low, sun, sunI, hemiI, stars] = {
      day: ['#2f8cff', '#cdefff', '#fff6e0', 2.4, 1.7, 0], sunset: ['#5b4bb5', '#ffb27a', '#ffc08a', 2.4, 1.5, 0], night: ['#070b24', '#26356b', '#a9bcff', 1.3, 1.1, 1],
      space: ['#02010a', '#1a0b33', '#ffffff', 2.2, 1, 1], candy: ['#ff8ad4', '#fff0c9', '#fff', 2.1, 1.9, 0],
    }[name] || [];
    if (!top) return this.setSky('day');
    this.dome.material.uniforms.a.value.set(top); this.dome.material.uniforms.b.value.set(low);
    this.sun.color.set(sun); this.sun.intensity = sunI; this.hemi.intensity = hemiI; this.stars.visible = !!stars;
    this.scene.fog = new THREE.Fog(low, 160, 700);
  }
  follow(pos) { this.sun.target.position.copy(pos); this.sun.position.copy(pos).add(new THREE.Vector3(60, 110, 45)); this.dome.position.copy(pos); this.stars.position.copy(pos); }
  add(p) {
    this.remove(p.id);
    const shape = BASE[p.shape] ? p.shape : 'box';
    const mesh = new THREE.Mesh(shape === 'box' ? BASE.box.clone() : BASE[shape], new THREE.MeshStandardMaterial({ vertexColors: !!BASE[shape].attributes.color }));
    mesh.castShadow = mesh.receiveShadow = true;
    const e = { p: { ...p }, mesh, label: null, box: shape === 'box' };
    mesh.userData.id = p.id; this.parts.set(p.id, e); this.group.add(mesh);
    this.apply(e, null, true);
    return e;
  }
  remove(id) {
    const e = this.parts.get(id); if (!e) return;
    this.parts.delete(id); e.mesh.removeFromParent(); e.mesh.material.dispose(); if (e.box) e.mesh.geometry.dispose(); if (e.label) freeSprite(e.label);
  }
  clear() { for (const id of [...this.parts.keys()]) this.remove(id); }
  // Change some fields of a part. With smooth=true, position/rotation glide there.
  update(id, f, smooth = false) {
    const e = this.parts.get(id); if (!e) return;
    if (f.shape && f.shape !== e.p.shape) { this.add({ ...e.p, ...f }); return; }
    Object.assign(e.p, f); this.apply(e, f, !smooth);
  }
  apply(e, f, snap) {
    const { p, mesh } = e, m = mesh.material, all = !f, ch = k => all || k in f;
    if ((ch('pos') || ch('rot')) && snap) { mesh.position.fromArray(p.pos); mesh.rotation.set(...p.rot.map(THREE.MathUtils.degToRad)); e.moving = false; }
    else if (ch('pos') || ch('rot')) { e.moving = true; e.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...p.rot.map(THREE.MathUtils.degToRad))); }
    if (ch('size')) { mesh.scale.fromArray(p.size); if (e.box) boxUV(mesh, p.size, p.shape === 'spawn'); }
    if (ch('color') || ch('material') || ch('opacity')) {
      const neon = p.material === 'neon', op = p.material === 'glass' ? p.opacity * 0.55 : p.opacity;
      const map = neon && p.shape !== 'spawn' ? null : texture(kindOf(p) === 'glass' ? 'plastic' : kindOf(p));
      if (m.map !== map || m.transparent !== op < 1) { m.map = map; m.transparent = op < 1; m.needsUpdate = true; }
      m.color.set(p.color); m.emissive.set(neon ? p.color : '#000'); m.emissiveIntensity = neon ? 0.65 : 0;
      m.roughness = { glass: 0.1, ice: 0.15, plastic: 0.55 }[p.material] ?? 0.9; m.opacity = op; m.depthWrite = op > 0.3; mesh.castShadow = op > 0.6;
    }
    if (ch('label') || ch('size')) {
      if (ch('label')) { if (e.label) freeSprite(e.label); e.label = p.label ? textSprite(p.label, { size: 1.5 }) : null; if (e.label) this.group.add(e.label); }
      this.place(e);
    }
    if (snap) this.place(e);
    mesh.visible = !p.hidden && (p.opacity > 0 || !!this.editing); if (this.editing && p.opacity < 0.15) m.opacity = 0.15;
    if (e.label) e.label.visible = !p.hidden;
    if (snap || ch('size')) mesh.updateMatrixWorld();
  }
  place(e) { if (e.label) e.label.position.copy(e.mesh.position).y += Math.max(...(e.p.shape === 'box' && !e.p.rot[0] && !e.p.rot[2] ? [e.p.size[1]] : e.p.size)) / 2 + 1.4; }
  glide(dt) {
    const k = 1 - Math.exp(-dt * 24), t = new THREE.Vector3();
    for (const e of this.parts.values()) if (e.moving) {
      t.fromArray(e.p.pos);
      if (e.mesh.position.distanceToSquared(t) > 900) e.mesh.position.copy(t); else e.mesh.position.lerp(t, k);
      e.mesh.quaternion.slerp(e.q, k);
      if (e.mesh.position.distanceToSquared(t) < 1e-6 && e.mesh.quaternion.angleTo(e.q) < 1e-3) { e.mesh.position.copy(t); e.mesh.quaternion.copy(e.q); e.moving = false; }
      e.mesh.updateMatrixWorld(); this.place(e);
    }
  }
}

function faceTexture(face, skin) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = skin; g.fillRect(0, 0, 128, 128); g.fillStyle = g.strokeStyle = '#1c1c2b'; g.lineWidth = 7; g.lineCap = 'round';
  const eye = (x, h = 11) => { g.beginPath(); g.ellipse(x, 52, 7, h, 0, 0, 7); g.fill(); }, arc = (a, b, y = 72, r = 24) => { g.beginPath(); g.arc(64, y, r, a, b); g.stroke(); };
  if (face === 'smile') { eye(42); eye(86); arc(0.3, 2.84); }
  if (face === 'cool') { g.fillRect(18, 40, 92, 8); g.beginPath(); g.roundRect(24, 40, 34, 24, 6); g.roundRect(70, 40, 34, 24, 6); g.fill(); g.beginPath(); g.moveTo(48, 94); g.quadraticCurveTo(70, 102, 86, 86); g.stroke(); }
  if (face === 'silly') { eye(42); eye(86, 5); arc(0.1, 3.04, 74, 22); g.fillStyle = '#ff5f7e'; g.beginPath(); g.ellipse(72, 102, 10, 13, 0, 0, 7); g.fill(); }
  if (face === 'wow') { eye(42, 14); eye(86, 14); g.beginPath(); g.ellipse(64, 94, 11, 15, 0, 0, 7); g.fill(); }
  if (face === 'sleepy') { for (const x of [42, 86]) { g.beginPath(); g.arc(x, 48, 12, 0.3, 2.84); g.stroke(); } g.beginPath(); g.moveTo(54, 94); g.lineTo(76, 94); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// A blocky buddy, 5 studs tall, feet at y=0, looking toward -Z.
export class Buddy {
  constructor(a, name) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.t = Math.random() * 9;
    const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }), skin = mat(a.skin), shirt = mat(a.shirt), pants = mat(a.pants);
    const box = (w, h, d, m, parent, y = 0, x = 0, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; parent.add(q); return q; };
    const limb = (x, y, h, w, m, tip) => { const g = new THREE.Group(); g.position.set(x, y, 0); box(w, h, 0.95, m, g, -h / 2); if (tip) box(w + 0.02, 0.45, 0.97, tip, g, -h + 0.22); this.body.add(g); return g; };
    box(2, 1.8, 1, shirt, this.body, 2.8);
    this.legs = [limb(-0.5, 1.9, 1.9, 0.94, pants, mat('#22222e')), limb(0.5, 1.9, 1.9, 0.94, pants, mat('#22222e'))];
    this.arms = [limb(-1.45, 3.65, 1.85, 0.85, shirt, skin), limb(1.45, 3.65, 1.85, 0.85, shirt, skin)];
    this.head = new THREE.Group(); this.head.position.y = 3.72; this.body.add(this.head);
    const face = new THREE.MeshStandardMaterial({ map: faceTexture(a.face, a.skin), roughness: 0.6 });
    const head = box(1.35, 1.25, 1.25, skin, this.head, 0.64); head.material = [skin, skin, skin, skin, skin, face];
    const hm = mat(a.hatColor), H = this.head, put = (geo, m, x, y, z, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.z = rz; q.castShadow = true; H.add(q); return q; };
    if (a.hat === 'cap') { box(1.45, 0.42, 1.35, hm, H, 1.4); box(1.3, 0.12, 0.8, hm, H, 1.25, 0, -0.95); }
    if (a.hat === 'crown') { box(1.45, 0.3, 1.35, mat('#ffcc22'), H, 1.36); for (const [x, z] of [[-.6, -.55], [0, -.55], [.6, -.55], [-.6, .55], [.6, .55], [0, .55]]) box(0.24, 0.45, 0.24, mat('#ffcc22'), H, 1.7, x, z); box(0.2, 0.2, 0.1, hm, H, 1.37, 0, -0.7); }
    if (a.hat === 'horns') for (const s of [-1, 1]) put(new THREE.ConeGeometry(0.22, 0.8, 12), hm, s * 0.5, 1.55, -0.1, -s * 0.35);
    if (a.hat === 'cone') { put(new THREE.ConeGeometry(0.6, 1.5, 20), hm, 0, 1.95, 0); put(new THREE.SphereGeometry(0.18, 12, 8), mat('#fff'), 0, 2.72, 0); }
    if (a.hat === 'tophat') { put(new THREE.CylinderGeometry(1, 1, 0.12, 24), hm, 0, 1.32, 0); put(new THREE.CylinderGeometry(0.62, 0.62, 1, 24), hm, 0, 1.85, 0); }
    if (a.hat === 'antenna') { put(new THREE.CylinderGeometry(0.05, 0.05, 0.8), mat('#333'), 0, 1.65, 0); put(new THREE.SphereGeometry(0.22, 14, 10), hm, 0, 2.15, 0); }
    if (name) { this.tag = textSprite(name, { size: 0.75 }); this.tag.position.y = 6.6; this.root.add(this.tag); }
    this.root.traverse(o => { if (!o.isSprite) o.raycast = () => {}; });
  }
  // put a tool in the right hand (or take it away with null)
  hold(t) {
    if (this.item) { this.item.traverse(o => { if (o.isMesh) o.material.dispose(); }); this.item.removeFromParent(); this.item = null; } if (!t) return;
    const base = BASE[t.shape] || BASE.box, m = new THREE.MeshStandardMaterial({ color: t.color, vertexColors: !!base.attributes.color, roughness: 0.5, transparent: t.opacity < 1, opacity: Math.max(0.15, t.opacity) });
    if (t.material === 'neon') { m.emissive.set(t.color); m.emissiveIntensity = 0.5; }
    const mesh = new THREE.Mesh(base, m), k = Math.min(1, 7 / Math.max(...t.size)); mesh.scale.fromArray(t.size).multiplyScalar(k); mesh.rotation.set(...t.rot.map(THREE.MathUtils.degToRad)); mesh.castShadow = true; mesh.raycast = () => {};
    const b = new THREE.Box3().setFromObject(mesh), s = b.getSize(new THREE.Vector3());
    if (t.shape === 'blaster') mesh.position.set(0, s.y * 0.25, -s.z * 0.25); else if (s.y >= s.z) mesh.position.set(0, s.y * 0.38, 0); else mesh.position.set(0, 0, -s.z / 2 + 0.4);
    this.item = new THREE.Group(); this.item.position.y = -1.7; this.item.rotation.x = -Math.PI / 2 - (s.y > s.z ? 0.35 : 0); this.item.add(mesh); this.arms[1].add(this.item);
  }
  swing() { this.swingT = 0.28; }
  say(text) {
    if (this.bubble) freeSprite(this.bubble);
    this.bubble = textSprite(text, { color: '#1c1c2b', bg: '#fff', size: 0.95 }); this.bubble.position.y = 7.8; this.root.add(this.bubble); this.bubbleT = 5;
  }
  // anim: 0 idle, 1 run, 2 jump/fall, 3 dead
  animate(dt, anim) {
    this.t += dt; if (this.bubble && (this.bubbleT -= dt) < 0) { freeSprite(this.bubble); this.bubble = null; }
    const s = Math.sin(this.t * 11), k = 1 - Math.exp(-dt * 16), go = (o, x, z = 0) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.z += (z - o.rotation.z) * k; };
    const run = anim === 1 ? 0.95 : 0, breathe = Math.sin(this.t * 2) * 0.04;
    if (anim === 2) { go(this.arms[0], Math.PI * 0.92); go(this.arms[1], Math.PI * 0.92); go(this.legs[0], 0.35); go(this.legs[1], -0.35); }
    else { go(this.arms[0], s * run, -breathe); go(this.arms[1], -s * run, breathe); go(this.legs[0], -s * run); go(this.legs[1], s * run); }
    if (this.item && anim !== 3) { // arm out in front, chop when used
      this.swingT = Math.max(0, (this.swingT || 0) - dt); const to = this.swingT > 0.16 ? 2.5 : this.swingT > 0 ? 0.55 : Math.PI / 2; this.arms[1].rotation.x += (to - this.arms[1].rotation.x) * (1 - Math.exp(-dt * 30)); this.arms[1].rotation.z = 0;
    }
    this.body.rotation.x += ((anim === 3 ? -Math.PI / 2 : 0) - this.body.rotation.x) * k; this.body.position.y = anim === 3 ? 0.5 : 0;
  }
  dispose() {
    this.hold(null); if (this.bubble) freeSprite(this.bubble); if (this.tag) freeSprite(this.tag);
    this.root.removeFromParent();
    this.root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } } });
  }
}
