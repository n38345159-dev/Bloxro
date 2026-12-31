// The game client: you, your friends, the camera and the controls. What is drawn on top lives in hud.js.
// `net` is {send(msg)}; messages from the room go into client.receive(msg).
import * as THREE from 'three';
import { World, Buddy } from './world.js';
import { Stage } from './gfx.js';
import { Body } from './physics.js';
import { Hud } from './hud.js';
import { calm } from './sky.js';
import { settings } from './settings.js';
import { play } from './sound.js';

const KEYS = { ' ': 'space', arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right' }, UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
const see = e => !e.p.solid || e.p.hidden || e.p.opacity <= 0.5 || e.p.material === 'glass' || e.p.material === 'water', round = v => Math.round(v * 100) / 100, turn = a => Math.atan2(Math.sin(a), Math.cos(a));

export class GameClient {
  constructor(box, net, { onLeave } = {}) {
    this.box = box; this.net = net; box.classList.add('game'); box.tabIndex = 0; this.stop = new AbortController();
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 2000); this.world = new World(this.scene); this.body = new Body(this.world); this.players = new Map();
    this.stage = new Stage(box, { onLevel: q => this.quality(q) }); this.quality(this.stage.q); this.renderer = this.stage.renderer;
    this.keys = new Set(); this.held = new Set(); this.yaw = 0; this.pitch = 0.3; this.zoom = 13; this.near = 13; this.face = 0; this.seq = 0; this.stick = { x: 0, y: 0 }; this.power = { speed: 16, jump: 50 }; this.tools = []; this.eye = new THREE.Vector3(0, 6, 0); this.quake = 0; this.got = new Map();
    this.hud = new Hud(this, { onLeave }); this.controls();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(box); this.resize();
    this.last = performance.now(); this.renderer.setAnimationLoop(() => this.frame());
  }
  destroy() { if (this.dead) return; this.dead = true; this.renderer.setAnimationLoop(null); this.stop.abort(); this.ro.disconnect(); this.hud.dispose(); for (const p of this.players.values()) p.buddy.dispose(); this.world.dispose(); this.stage.dispose(); this.box.replaceChildren(); this.box.classList.remove('game'); }
  resize() { const w = this.box.clientWidth || 1, h = this.box.clientHeight || 1; this.stage.size(w, h); this.camera.aspect = w / h; this.fov = w < h ? 80 : 70; this.camera.fov = this.fov; this.camera.updateProjectionMatrix(); }
  quality(q) { if (!this.stage) return; this.world.setQuality(q, this.stage.renderer); for (const p of this.players.values()) p.buddy.setCheap(q === 0); }
  // get everything ready to draw, so the game doesn't stutter when the loading screen goes away
  async warm() { this.follow(0, true); await this.stage.warm(this.scene, this.camera); }
  get me() { return this.players.get(this.id); }
  get input() { return this.hud.input; }

  // ---------- controls ----------
  press(k) { if (!this.keys.has(k)) { this.keys.add(k); this.net.send({ t: 'key', k, down: true }); } }
  release(k) { if (this.keys.delete(k)) this.net.send({ t: 'key', k, down: false }); }
  letGo() { for (const k of [...this.keys]) this.release(k); this.stick = { x: 0, y: 0 }; }
  controls() {
    const o = { signal: this.stop.signal }, c = this.renderer.domElement, { hud } = this, key = e => KEYS[e.key.toLowerCase()] || e.key.toLowerCase(), typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && !e.repeat && !document.querySelector('dialog[open]') && document.activeElement !== hud.input) { e.preventDefault(); return hud.menu(); }
      if (hud.open || typing() || e.ctrlKey || e.metaKey) return; const k = key(e);
      if (k === '/') { e.preventDefault(); hud.showChat(true); return hud.input.focus(); } if (k === '.' && !e.repeat) hud.emotes.hidden = !hud.emotes.hidden;
      if (['space', 'up', 'down', 'left', 'right'].includes(k)) e.preventDefault(); if (/^[1-9]$/.test(k) && !e.repeat && this.tools[k - 1]) this.equip(this.tools[k - 1].id); this.press(k);
    }, o);
    addEventListener('keyup', e => this.release(key(e)), o); addEventListener('blur', () => this.letGo(), o); document.addEventListener('visibilitychange', () => { if (document.hidden) this.letGo(); }, o);
    const pts = new Map(); let moved = 0, pinch = 0;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; hud.emotes.hidden = true; this.box.focus({ preventScroll: true }); if (typing()) document.activeElement.blur(); }, o);
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1], k = settings.sens / 100; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.setZoom(this.zoom - (d - pinch) * 0.06); pinch = d; return; }
      this.yaw -= dx * 0.006 * k; this.pitch = Math.min(1.45, Math.max(-1.2, this.pitch + dy * 0.005 * k));
    }, o);
    const up = e => { if (pts.delete(e.pointerId) && moved < 8 && e.type === 'pointerup') this.click(e); }; c.addEventListener('pointerup', up, o); c.addEventListener('pointercancel', up, o);
    c.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.zoom * (e.deltaY > 0 ? 1.12 : 0.89)); }, { ...o, passive: false }); c.addEventListener('contextmenu', e => e.preventDefault(), o);
  }
  setZoom(z) { this.zoom = Math.min(60, Math.max(1, z)); }
  click(e) {
    const r = this.renderer.domElement.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, h = this.world.castFrom(this.camera, x, y);
    if (this.me?.held && !this.down) this.use(this.world.ray.ray); if (h && h.distance < 150) this.net.send({ t: 'click', id: h.id });
  }
  equip(id) { this.net.send({ t: 'equip', id: this.me?.held?.id === id ? null : id }); }
  // use the held tool, aiming at whatever was clicked (friends count too)
  use(ray) {
    const chest = this.body.pos.clone(); chest.y += 3; const far = ray.origin.distanceTo(chest), start = ray.at(far, new THREE.Vector3()), h = this.world.cast(start, ray.direction); let at = h?.point || ray.at(150, new THREE.Vector3()), best = ray.origin.distanceTo(at) + 3;
    for (const p of this.players.values()) { if (p === this.me || p.down) continue; const c = p.buddy.root.position.clone(); c.y += 2.8; const d = ray.origin.distanceTo(c); if (d > far && d < best && ray.distanceToPoint(c) < 2) { best = d; at = c; } }
    this.face = Math.atan2(chest.x - at.x, chest.z - at.z); this.net.send({ t: 'use', at: at.toArray().map(round) });
  }

  // ---------- messages from the room ----------
  addPlayer(p) {
    const q = { ...p, buddy: new Buddy(p.avatar, p.name, this.stage.q === 0), stats: new Map(), anim: 0, to: new THREE.Vector3(...p.pos), vy: 0, dust: 0, pace: 1 }; q.buddy.root.position.copy(q.to); q.buddy.root.rotation.y = p.yaw || 0;
    q.buddy.hold(q.held); this.scene.add(q.buddy.root); this.players.set(p.id, q); this.hud.drawBoard();
  }
  receive(m) {
    if (this.dead) return; const { hud, world } = this, p = this.players.get(m.id), mine = m.id === this.id;
    switch (m.t) {
      case 'welcome':
        this.id = m.id; this.name = m.name; this.statNames = m.statNames; this.settings = m.settings; this.power = { speed: m.settings.speed, jump: m.settings.jump }; this.body.gravity = 1.7 * m.settings.gravity; hud.saves = !!m.saves; hud.best = m.best || [];
        world.setSky(m.settings.sky); world.setWeather(m.settings.weather); for (const g of m.gui) hud.setGui(g); for (const q of m.parts) world.add(q); for (const q of m.players) this.addPlayer(q);
        hud.line('', matchMedia('(pointer: coarse)').matches ? 'Use the circle to walk and drag the screen to look around.' : 'WASD to move, Space to jump, drag to look around.'); if (m.saves) hud.line('', 'This game remembers your progress.'); break;
      case 'join': this.addPlayer(m.p); hud.line('', `${m.p.name} joined!`); break;
      case 'leave': if (p) { world.burst('smoke', this.chest(p), '#fff', 0.7); p.buddy.dispose(); this.players.delete(m.id); hud.line('', `${p.name} left.`); hud.drawBoard(); } break;
      case 'parts': this.changes(m); break;
      case 'move': for (const [id, pos, yaw, anim] of m.mv) { const q = this.players.get(id); if (q && id !== this.id) { q.to.fromArray(pos); q.yaw = yaw; q.anim = anim; } } break;
      case 'tp': this.seq = m.seq; this.body.pos.fromArray(m.pos); this.body.vel.set(0, 0, 0); this.body.knock = 0; this.body.ground = null; this.held.clear(); if (m.spawn) { this.down = false; if (this.me) { this.me.down = false; world.burst('twinkle', [m.pos[0], m.pos[1] + 2.5, m.pos[2]], '#fff3b0', 1.8); } } this.eye.fromArray(m.pos); this.eye.y += 4.4; break;
      case 'hp': if (p) p.hp = m.hp; if (mine) hud.health(m.hp); if (p && m.hp === 100) p.down = false; break;
      case 'die': if (p) { p.down = true; world.burst('stars', this.chest(p), '#ffd23f', 0.8); world.burst('smoke', this.chest(p), '#fff', 0.9); } if (mine) { this.down = true; play('ouch'); this.shake(3); } break;
      case 'stats': for (const [id, s] of m.s) { const q = this.players.get(id); if (q) q.stats = new Map(s); } hud.drawBoard(); break;
      case 'chat': if (!hud.muted.has(m.id)) { hud.line(m.name, m.text, m.id); p?.buddy.say(m.text); } break;
      case 'say': if (!hud.muted.has(m.id)) p?.buddy.say(m.text); break;
      case 'gui': hud.text(m.at, m.text); break;
      case 'gx': if (hud.gx.has(m.id)) hud.setGui({ id: m.id, ...m.f }); break;
      case 'tools': { const had = this.tools.length; this.tools = m.list; hud.drawTools(); if (!had && m.list.length) hud.line('', 'Tools: press 1-9 or tap one to hold it, then click to use it.'); break; }
      case 'hold': if (p) { p.held = m.tool; p.buddy.hold(m.tool); if (mine) hud.drawTools(); } break;
      case 'swing': p?.buddy.swing(); break;
      case 'emote': if (p) { p.buddy.emote(m.e); if (m.e === 'dance') world.burst('notes', this.chest(p, 6)); } break;
      case 'big': hud.showBig(m.text, m.secs); break;
      case 'win': hud.showBig(mine ? 'YOU WIN!' : `${m.name} wins!`, 3.5); hud.confetti(); if (p) { world.burst('confetti', this.chest(p, 6), '#ffd23f', 1.3); p.buddy.emote('cheer'); } break;
      case 'launch': if (m.v) { this.body.vel.fromArray(m.v); this.body.knock = 0.7; play('boing'); world.burst('bonk', this.chest(this.me)); this.shake(4); } else { this.body.vel.y = m.n; world.burst('dust', this.body.pos.toArray(), '#ffffff', 1.4); } this.body.grounded = false; this.body.ground = null; this.air = 0.1; break;
      case 'power': Object.assign(this.power, m.speed !== undefined ? { speed: m.speed } : { jump: m.jump }); break;
      case 'sound': play(m.s); break;
      case 'fx': world.burst(m.k, m.pos, m.c, m.k === 'boom' ? 1.6 : 1.1); if (m.k === 'boom') this.shake(Math.max(0, 6 - this.body.pos.distanceTo(tmp.fromArray(m.pos)) / 8)); break;
      case 'sky': if (m.sky) world.setSky(m.sky); if (m.weather) world.setWeather(m.weather); break;
      case 'shake': this.shake(m.n); break;
      case 'saved': hud.saved(m.all); break;
      case 'wiped': hud.savedAt = 0; hud.saved(true, 'Fresh start!'); hud.line('', 'Your save was erased. Fresh start!'); break;
      case 'top': hud.top(m); break;
    }
  }
  chest(p, up = 3) { const v = p === this.me ? this.body.pos : p.buddy.root.position; return [v.x, v.y + up, v.z]; }
  // blocks that came, changed or went. If one you just touched is gone, you picked it up: sparkle!
  changes({ add, u, del }) {
    const now = performance.now(), took = id => { const at = this.got.get(id), e = this.world.parts.get(id); if (at && now - at < 700 && e && !e.p.hidden) { const [x, y, z] = e.mesh.position; this.world.burst('twinkle', [x, y, z], e.p.color, 1.3); this.got.delete(id); } };
    for (const id of del) { took(id); this.world.remove(id); } for (const q of add) this.world.add(q); for (const id in u) { if (u[id].hidden) took(id); this.world.update(id, u[id], true); }
  }
  shake(n) { if (settings.shake && !calm()) this.quake = Math.min(10, Math.max(this.quake, n)); }

  // ---------- every frame ----------
  frame() {
    const now = performance.now(), ms = now - this.last, dt = Math.min(0.1, ms / 1000); this.last = now; if (this.me) this.walk(dt); for (const p of this.players.values()) this.pose(p, dt); this.follow(dt); this.world.frame(dt, this.camera, this.body.pos);
    if (!this.stage.ready) return; this.stage.render(this.scene, this.camera); this.stage.watch(ms); if (settings.fps && this.stage.fps && this.fpsWas !== this.stage.fps) this.hud.fps.textContent = `${this.fpsWas = this.stage.fps} FPS`;
  }
  walk(dt) {
    const me = this.me, b = this.body, k = q => this.keys.has(q), stopped = document.activeElement === this.hud.input || this.hud.open; if (k('left')) this.yaw += dt * 2.4; if (k('right')) this.yaw -= dt * 2.4;
    const ix = (k('d') ? 1 : 0) - (k('a') ? 1 : 0) + this.stick.x, iz = (k('s') || k('down') ? 1 : 0) - (k('w') || k('up') ? 1 : 0) + this.stick.y, len = Math.max(1, Math.hypot(ix, iz)), wish = new THREE.Vector3(ix / len, 0, iz / len).applyAxisAngle(UP, this.yaw).multiplyScalar(stopped ? 0 : this.power.speed), moving = wish.lengthSq() > 1;
    if (!this.down) {
      const fell = b.vel.y; if (b.step(dt, wish, k('space') && !stopped && this.power.jump)) { play('jump'); this.puff(me, 0.8); } else if (this.air > 0.12 && b.grounded && fell < -30) { me.buddy.land(-fell); this.puff(me, Math.min(1.8, -fell / 60)); if (fell < -110) this.shake(2); }
      if (moving) this.face = Math.atan2(-wish.x, -wish.z);
      for (const id of b.touching) if (!this.held.has(id)) { this.held.add(id); this.got.set(id, performance.now()); this.net.send({ t: 'touch', id }); } for (const id of [...this.held]) if (!b.touching.has(id)) { this.held.delete(id); this.net.send({ t: 'untouch', id }); }
      if (this.got.size > 60) this.got.clear(); if (b.pos.y < -60) { this.down = true; this.net.send({ t: 'fell' }); }
    }
    this.air = b.grounded ? 0 : (this.air || 0) + dt; me.anim = this.down ? 3 : this.air > 0.12 ? 2 : moving ? 1 : 0; me.yaw = this.face; me.to.copy(b.pos); me.buddy.root.position.copy(b.pos); me.vy = b.vel.y; me.pace = this.power.speed / 16;
    this.sendT = (this.sendT || 0) + dt; const sig = `${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)},${this.face.toFixed(2)},${me.anim}`;
    if (this.sendT > 0.045 && sig !== this.sig && !this.down) { this.sendT = 0; this.sig = sig; this.net.send({ t: 'pos', pos: b.pos.toArray().map(round), yaw: round(this.face), anim: me.anim, seq: this.seq }); }
  }
  // dust under somebody's feet, in the colour of the floor
  puff(p, k) { const v = p.buddy.root.position, f = p.floor; this.world.burst('dust', [v.x, v.y, v.z], f ? '#' + tint.set(f).lerp(white, 0.45).getHexString() : '#e8ecf8', k); }
  pose(p, dt) {
    const { root } = p.buddy, mine = p === this.me; if (!mine) { const y = root.position.y; if (root.position.distanceToSquared(p.to) > 900) root.position.copy(p.to); else root.position.lerp(p.to, 1 - Math.exp(-dt * 14)); if (dt) p.vy += ((root.position.y - y) / dt - p.vy) * Math.min(1, dt * 14); }
    root.rotation.y += turn((p.yaw || 0) - root.rotation.y) * (1 - Math.exp(-dt * 16)); const anim = p.down ? 3 : p.anim;
    if (!mine && p.was === 2 && anim < 2) this.puff(p, 0.9); p.was = anim; p.buddy.animate(dt, anim, { pace: p.pace, fall: p.vy, look: mine && !anim ? turn(this.yaw - root.rotation.y) * 0.5 : 0 });
    // the floor below: a round shadow, and what colour the dust should be
    if ((p.floorT = (p.floorT || 0) - dt) < 0 || mine) { p.floorT = 0.15; const h = this.world.cast(tmp.copy(root.position).addScaledVector(UP, 1), DOWN, { max: 61, skip: e => !e.p.solid || e.p.hidden }); p.floorY = h ? h.point.y : -1e9; p.floor = h?.e.p.color; }
    p.buddy.floor(Math.max(0, root.position.y - p.floorY), this.stage.q ? 0.32 : 0.6); if (anim === 1 && (p.dust += dt * p.pace) > 0.3 && this.world.sparks.amount > 0.5) { p.dust = 0; this.puff(p, 0.5); }
  }
  // the camera floats behind you, and moves closer when something is in the way
  follow(dt, snap) {
    const me = this.me, b = this.body; if (!me) return; const want = tmp.copy(b.pos); want.y += this.down ? 2.6 : 4.4; const e = this.eye; e.x = want.x; e.z = want.z; e.y += (want.y - e.y) * (snap ? 1 : 1 - Math.exp(-dt * (Math.abs(want.y - e.y) > 4 ? 40 : 16)));
    dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); const wall = this.world.cast(e, dir, { max: this.zoom + 0.7, skip: see }), d = wall ? Math.max(0.5, wall.distance - 0.6) : this.zoom;
    this.near = snap || d < this.near ? d : this.near + (d - this.near) * (1 - Math.exp(-dt * 9)); me.buddy.root.visible = this.near > 2.2; const c = this.camera; c.position.copy(e).addScaledVector(dir, this.near); c.lookAt(look.copy(e).addScaledVector(dir, -0.01));
    if (this.quake > 0.05) { const t = performance.now() / 1000, q = this.quake * 0.02; c.position.x += Math.sin(t * 61) * q * 2; c.position.y += Math.sin(t * 73 + 1) * q * 2; c.rotation.z += Math.sin(t * 57 + 2) * q * 0.25; this.quake *= Math.exp(-dt * 6); }
    const rush = this.fov + Math.min(14, Math.max(0, Math.hypot(b.vel.x, b.vel.z) - 18) * 0.35); if (Math.abs(rush - c.fov) > 0.05) { c.fov += (rush - c.fov) * (1 - Math.exp(-dt * 5)); c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
}
const tmp = new THREE.Vector3(), dir = new THREE.Vector3(), look = new THREE.Vector3(), tint = new THREE.Color(), white = new THREE.Color('#fff');
