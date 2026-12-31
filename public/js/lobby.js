// The 3D island on the home page with your buddy on it. It also takes the little pictures for the buddy maker.
import * as THREE from 'three';
import { Stage } from './gfx.js';
import { World, Buddy } from './world.js';
import { calm } from './sky.js';
import { cleanGame, cleanAvatar, EMOTES } from '../shared/room.js';
import { THINGS, part, put, spawn } from '../shared/kit.js';

const hour = new Date().getHours(), SKY = hour < 5 || hour > 20 ? 'night' : hour < 8 ? 'morning' : hour > 17 ? 'sunset' : 'day', dark = SKY === 'night';
const tube = (name, pos, size, color, more) => part(name, pos, size, color, { shape: 'cylinder', ...more }), RAINBOW = ['#ff4757', '#ff9a3d', '#ffd23f', '#3ddc84', '#2f9bff', '#7a4dff'];
const land = (x, y, z, r) => [tube('Grass', [x, y - 1.5, z], [r * 2, 3, r * 2], '#5ecb4f', { material: 'grass' }), tube('Dirt', [x, y - 4, z], [r * 1.7, 2.4, r * 1.7], '#8f6a48', { material: 'stone' }), tube('Dirt', [x, y - 6.4, z], [r * 1.1, 2.6, r * 1.1], '#7a5a3e', { material: 'stone' })];
function island() {
  const at = (k, pos, more) => put(THINGS[k](), pos, more), p = [...land(0, 0, 0, 17), spawn([0, 0.5, 0]), ...at('tree', [11, 0, -8]), ...at('pine', [-11, 0, -9], { scale: 0.95 }), ...at('pine', [-6, 0, -13], { scale: 0.75, turn: 40 }), ...at('mushroom', [12.6, 0, -1.4], { scale: 0.62 }), ...at('mushroom', [11.4, 0, 2.4], { scale: 0.36 }), ...at('flowers', [-9.5, 0, 5.5]), ...at('flowers', [7, 0, 11.8], { turn: 50 }), ...at('rock', [-12.5, 0, 1.5], { scale: 0.7, turn: 30 }), ...at('campfire', [7.6, 0, -3.4], { scale: 0.75 }), ...at('lamp', [-7.4, 0, -4.4], { scale: 0.85 }),
    ...land(-34, 9, -46, 11), ...at('tower', [-35, 9, -47], { scale: 1.1 }), ...at('tree', [-28, 9, -44], { scale: 0.7 }), ...land(38, 14, -58, 12), ...at('house', [38, 14, -58], { turn: -24 }), ...at('palm', [47, 14, -54], { scale: 0.9 }),
    ...[[26, 5, -34, 1.3], [-22, 20, -70, 2.2], [10, 27, -90, 2.8], [58, 24, -80, 2.2], [-58, 16, -60, 2], [-20, -3, -26, 1.1]].flatMap(([x, y, z, s]) => at('cloud', [x, y, z], { scale: s }))];
  for (let i = 0; i < 9; i++) p.push(part('Step', [13 + i * 2.4, 0.6 + i * 1.5, -15 - i * 4.4], [5, 0.9, 3.4], RAINBOW[i % 6], { material: i % 2 ? 'plastic' : 'neon', rot: [0, -16, 0] }));
  for (const [x, y, z] of [[-10.6, 2, 2], [9.6, 2, 6.6], [15.4, 4, -20], [22.6, 8.6, -33]]) p.push(tube('Coin', [x, y, z], [1.9, 0.35, 1.9], '#ffc93c', { rot: [90, 0, 0], material: 'metal', fx: 'sparkles' }));
  return cleanGame({ parts: p }).parts;
}
// friends standing around: how they look, where, which way they face
const PALS = [[{ skin: '#c9d3e2', face: 'robot', hat: 'antenna', shirt: '#7a8cff', top: 'bolt', pants: '#3a3f55' }, 7.2, 3.6, -0.55], [{ skin: '#ff9f4a', face: 'grin', hat: 'ears', hatColor: '#ff9f4a', shirt: '#18b663', top: 'overalls', back: 'tail', backColor: '#ff9f4a' }, -6.4, 1.6, 0.6]];
const V = (x, y, z) => new THREE.Vector3(x, y, z), HOME = [V(1, 6.4, 24), V(0, 4.1, 0)], CLOSE = [V(0, 4.3, 12.4), V(0, 3.3, 0)];

export class Lobby {
  constructor(box, avatar) {
    this.box = box; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900); this.world = new World(this.scene); const s = this.stage = new Stage(box, { onLevel: q => this.level(q) }); this.level(s.q);
    for (const p of island()) this.world.add(p); this.world.setSky(SKY); if (dark) this.world.setWeather('fireflies'); if (SKY !== 'day') { const l = new THREE.PointLight('#ffdcae', dark ? 330 : 120, 34); l.position.set(3.5, 9, 11); this.scene.add(l); } this.coins = [...this.world.parts.values()].filter(e => e.p.name.startsWith('Coin'));
    this.pals = PALS.map(([a, x, z, r]) => { const b = new Buddy(cleanAvatar(a), null, s.q === 0); b.root.position.set(x, 0, z); b.root.rotation.y = Math.PI + r; b.floor(0); this.scene.add(b.root); return b; });
    this.spin = 0; this.turn = 0; this.k = 0; this.close = false; this.shots = []; this.mouse = [0, 0]; this.dress(avatar); this.buddy.emote('wave');
    const c = s.canvas; let hold = null, far = 0; c.style.touchAction = 'pan-y';
    c.onpointerdown = e => { hold = e.clientX; far = 0; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (hold === null) return; far += Math.abs(e.clientX - hold); this.spin += (e.clientX - hold) * 0.012; hold = e.clientX; }; c.onpointercancel = () => { hold = null; }; c.onpointerup = () => { hold = null; if (far < 6) this.emote(EMOTES[Math.floor(Math.random() * EMOTES.length)]); };
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') this.mouse = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5]; });
    new ResizeObserver(() => this.fit()).observe(box); this.fit(); this.seen = true; new IntersectionObserver(l => { this.seen = l.at(-1).isIntersecting; }).observe(box); this.last = performance.now(); s.renderer.setAnimationLoop(() => this.frame());
  }
  level(q) { this.world.setQuality(q, this.stage?.renderer || this.world.renderer); for (const b of [this.buddy, ...(this.pals || [])]) b?.setCheap(q === 0); }
  // where the middle of the picture is, so nothing hides behind the words or the buddy maker
  fit() { const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return; this.stage.size(w, h); this.camera.aspect = w / h; this.wide = w > 760; this.aim(); }
  aim() { const { width: w, height: h } = { width: this.box.clientWidth, height: this.box.clientHeight }, x = this.wide ? w * (w < 1000 ? 0.27 - this.k * 0.05 : 0.17 + this.k * 0.05) : 0, y = this.wide ? 0 : h * (this.k - 1) * 0.17; this.camera.setViewOffset(w, h, -x, -y, w, h); }
  dress(a) { const old = this.buddy, b = this.buddy = new Buddy(a, null, this.stage.q === 0); b.root.position.y = 1; b.floor(1); this.scene.add(b.root); if (old) { b.t = old.t; b.fun = old.fun; b.funT = old.funT; old.dispose(); b.squash = 0.12; } }
  emote(e) { this.buddy.emote(e); }
  zoom(on) { this.close = on; if (!on) this.spin = 0; }
  // a small picture of somebody. what = head, body or back
  snap(a, what, size = 112 * Math.min(2, Math.ceil(devicePixelRatio || 1))) { return new Promise(ok => this.shots.push([a, what, size, ok])); }
  shoot() {
    const job = this.shots.shift(); if (!job) return; const [a, what, size, ok] = job; if (!this.mini) { const m = this.mini = new THREE.Scene(); m.background = new THREE.Color('#eaf3fd'); m.add(new THREE.HemisphereLight('#ffffff', '#b9c0dd', 2.3)); const l = new THREE.DirectionalLight('#fff6e6', 2.3); l.position.set(4, 7, 8); m.add(l); this.lens = new THREE.PerspectiveCamera(24, 1, 0.1, 60); }
    const b = new Buddy(a, null, true), c = this.lens; b.blinkAt = 99; b.animate(0.001, 0); b.root.rotation.y = Math.PI + (what === 'back' ? 2.6 : -0.42); this.mini.add(b.root); const [y, d] = { head: [4.75, 8.4], body: [2.75, 13], back: [3, 13] }[what]; c.position.set(0, y + 0.5, d); c.lookAt(0, y, 0); ok(this.stage.stamp(this.mini, c, size)); b.dispose();
  }
  frame() {
    const now = performance.now(), ms = now - this.last, dt = Math.min(0.1, ms / 1000); this.last = now; if (document.hidden) return; this.shoot(); if (!this.seen) return; const e = 1 - Math.exp(-dt * 6), c = this.camera, t = this.t = (this.t || 0) + dt;
    this.k += ((this.close ? 1 : 0) - this.k) * e; this.turn += (this.spin - this.turn) * (1 - Math.exp(-dt * 14)); this.buddy.root.rotation.y = Math.PI + this.turn; this.buddy.animate(dt, 0); for (const b of this.pals) b.animate(dt, 0);
    if ((this.next = (this.next ?? 5) - dt) < 0) { this.next = 4 + Math.random() * 5; this.pals[Math.random() < 0.5 ? 0 : 1].emote(['wave', 'dance', 'cheer', 'laugh'][Math.floor(Math.random() * 4)]); }
    for (const q of this.coins) { q.mesh.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, t * 2)); this.world.write(q); }
    const sway = calm() ? 0 : 1 - this.k * 0.7, [a, b] = [HOME, CLOSE]; c.position.lerpVectors(a[0], b[0], this.k); c.position.x += (Math.sin(t * 0.23) * 0.9 + this.mouse[0] * 3) * sway; c.position.y += (Math.sin(t * 0.31) * 0.35 - this.mouse[1] * 1.6) * sway; this.look ||= V(0, 0, 0); this.look.lerpVectors(a[1], b[1], this.k); c.lookAt(this.look); this.aim();
    this.world.frame(dt, c, this.look); this.stage.render(this.scene, c); this.stage.watch(ms);
  }
}
