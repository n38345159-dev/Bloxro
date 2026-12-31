// The game client: you, your friends, camera, controls and on-screen stuff.
// `net` is {send(msg)}; messages from the room go into client.receive(msg).
import * as THREE from 'three';
import { World, Buddy } from './world.js';
import { Body } from './physics.js';
import { drawGui } from './gui.js';
import { play, volume } from './sound.js';

const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.append(e); return e; };
const KEYS = { ' ': 'space', arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right' };

export class GameClient {
  constructor(box, net, { onLeave } = {}) {
    this.box = box; this.net = net; box.classList.add('game'); box.tabIndex = 0;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    box.append(this.renderer.domElement);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 2000); this.world = new World(this.scene); this.body = new Body(this.world);
    this.players = new Map(); this.keys = new Set(); this.held = new Set(); this.yaw = 0; this.pitch = 0.3; this.zoom = 13; this.face = 0; this.seq = 0; this.stick = { x: 0, y: 0 }; this.muted = new Set(); this.power = { speed: 16, jump: 50 };
    this.stop = new AbortController(); this.hud(onLeave); this.controls();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(box); this.resize();
    this.last = performance.now(); this.renderer.setAnimationLoop(() => this.frame());
  }
  destroy() { this.dead = true; this.renderer.setAnimationLoop(null); this.stop.abort(); this.ro.disconnect(); clearTimeout(this.bigT); for (const p of this.players.values()) p.buddy.dispose(); this.world.clear(); this.renderer.dispose(); this.box.replaceChildren(); this.box.classList.remove('game'); }
  resize() { const w = this.box.clientWidth || 1, h = this.box.clientHeight || 1; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w < h ? 80 : 70; this.camera.updateProjectionMatrix(); }

  hud(onLeave) {
    const h = this.ui = el('div', 'hud', this.box);
    this.gui = Object.fromEntries(['top', 'middle', 'bottom'].map(k => [k, el('div', 'gui gui-' + k, h)]));
    this.screen = el('div', 'screen', h); this.gx = new Map(); this.big = el('div', 'big', h); this.board = el('div', 'board', h);
    const hp = el('div', 'hp', h); this.hpBar = el('i', '', hp); this.hpText = el('b', '', hp, '100');
    const bar = el('div', 'gamebar', h), btn = (t, label, f) => { const b = el('button', '', bar, t); b.title = label; b.setAttribute('aria-label', label); b.onclick = () => { f(b); b.blur(); }; return b; };
    if (onLeave) btn('✕ Leave', 'Leave game', onLeave);
    btn('↻ Reset', 'Go back to spawn', () => this.net.send({ t: 'fell' }));
    btn(volume() ? '🔊' : '🔇', 'Sound on/off', b => { volume(volume() ? 0 : 0.6); b.textContent = volume() ? '🔊' : '🔇'; });
    btn('💬', 'Show/hide chat', () => this.chat.classList.toggle('closed'));
    this.chat = el('div', 'chat', h); this.log = el('div', 'log', this.chat);
    const f = el('form', '', this.chat); this.input = el('input', '', f); this.input.placeholder = 'Press / to chat'; this.input.maxLength = 120; this.input.setAttribute('aria-label', 'Chat');
    f.onsubmit = e => { e.preventDefault(); const text = this.input.value.trim(); if (text) this.net.send({ t: 'chat', text }); this.input.value = ''; this.input.blur(); };
    this.input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') this.input.blur(); }; this.input.onfocus = () => this.letGo();
    h.append(this.screen); // the game's own buttons go above chat
    this.bar = el('div', 'hotbar', h); this.tools = [];
    if (this.box.clientHeight < 400) this.chat.classList.add('closed');
    if (matchMedia('(pointer: coarse)').matches) { this.touchUI(h); this.chat.classList.add('closed'); }
  }
  touchUI(h) {
    const pad = el('div', 'pad', h), nub = el('i', '', pad), jump = el('button', 'jumpbtn', h, '⬆'); jump.setAttribute('aria-label', 'Jump');
    const move = e => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, d = Math.max(1, Math.hypot(x, y)); this.stick = { x: x / d, y: y / d }; nub.style.transform = `translate(${x / d * 34}px,${y / d * 34}px)`; };
    pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); move(e); }; pad.onpointermove = e => { if (pad.hasPointerCapture(e.pointerId)) move(e); };
    pad.onpointerup = pad.onpointercancel = () => { this.stick = { x: 0, y: 0 }; nub.style.transform = ''; };
    jump.onpointerdown = e => { e.preventDefault(); this.press('space'); }; jump.onpointerup = jump.onpointercancel = jump.onpointerleave = () => this.release('space');
  }
  press(k) { if (!this.keys.has(k)) { this.keys.add(k); this.net.send({ t: 'key', k, down: true }); } }
  release(k) { if (this.keys.delete(k)) this.net.send({ t: 'key', k, down: false }); }
  letGo() { for (const k of [...this.keys]) this.release(k); }
  controls() {
    const o = { signal: this.stop.signal }, c = this.renderer.domElement, key = e => KEYS[e.key.toLowerCase()] || e.key.toLowerCase();
    const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    addEventListener('keydown', e => {
      if (typing() || e.ctrlKey || e.metaKey) return; const k = key(e);
      if (k === '/') { e.preventDefault(); this.chat.classList.remove('closed'); return this.input.focus(); }
      if (['space', 'up', 'down', 'left', 'right'].includes(k)) e.preventDefault(); if (/^[1-9]$/.test(k) && !e.repeat && this.tools[k - 1]) this.equip(this.tools[k - 1].id); this.press(k);
    }, o);
    addEventListener('keyup', e => this.release(key(e)), o); addEventListener('blur', () => this.letGo(), o);
    const pts = new Map(); let moved = 0, pinch = 0;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; this.box.focus({ preventScroll: true }); if (typing()) document.activeElement.blur(); }, o);
    c.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.setZoom(this.zoom - (d - pinch) * 0.06); pinch = d; return; }
      this.yaw -= dx * 0.006; this.pitch = Math.min(1.45, Math.max(-1.2, this.pitch + dy * 0.005));
    }, o);
    const up = e => { if (pts.delete(e.pointerId) && moved < 8 && e.type === 'pointerup') this.click(e); }; c.addEventListener('pointerup', up, o); c.addEventListener('pointercancel', up, o);
    c.addEventListener('wheel', e => { e.preventDefault(); this.setZoom(this.zoom * (e.deltaY > 0 ? 1.12 : 0.89)); }, { ...o, passive: false }); c.addEventListener('contextmenu', e => e.preventDefault(), o);
  }
  setZoom(z) { this.zoom = Math.min(60, Math.max(1, z)); }
  click(e) {
    const r = this.renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), this.camera);
    const hits = ray.intersectObjects(this.world.group.children, false).filter(x => x.object.userData.id && x.object.visible), h = hits[0];
    if (this.me?.held && !this.down) this.use(ray.ray, hits); if (h && h.distance < 150) this.net.send({ t: 'click', id: h.object.userData.id });
  }
  equip(id) { this.net.send({ t: 'equip', id: this.me?.held?.id === id ? null : id }); }
  // use the held tool, aiming at whatever was clicked (friends count too)
  use(ray, hits) {
    const chest = this.body.pos.clone(); chest.y += 3; const far = ray.origin.distanceTo(chest); let at = hits.find(x => x.distance > far)?.point || ray.at(150, new THREE.Vector3()), best = ray.origin.distanceTo(at) + 3;
    for (const p of this.players.values()) { if (p === this.me || p.down) continue; const c = p.buddy.root.position.clone(); c.y += 2.8; const d = ray.origin.distanceTo(c); if (d > far && d < best && ray.distanceToPoint(c) < 2) { best = d; at = c; } }
    this.face = Math.atan2(chest.x - at.x, chest.z - at.z); this.net.send({ t: 'use', at: at.toArray().map(v => Math.round(v * 100) / 100) });
  }
  drawTools() {
    this.bar.replaceChildren(); this.ui.classList.toggle('armed', this.tools.length > 0);
    this.tools.forEach((t, i) => { const b = el('button', '', this.bar); el('small', '', b, i + 1); el('i', 'ti ti-' + t.shape, b).style.setProperty('--c', t.color); el('span', '', b, t.name); b.title = t.name; b.setAttribute('aria-pressed', this.me?.held?.id === t.id); b.onclick = () => { this.equip(t.id); b.blur(); }; });
  }
  get me() { return this.players.get(this.id); }
  addPlayer(p) { const q = { ...p, buddy: new Buddy(p.avatar, p.name), stats: new Map(), anim: 0, to: new THREE.Vector3(...p.pos) }; q.buddy.root.position.copy(q.to); q.buddy.hold(q.held); this.scene.add(q.buddy.root); this.players.set(p.id, q); this.drawBoard(); }
  line(name, text, id) {
    const d = el('div', '', this.log); if (name) { const b = el('button', '', d, name + ':'); b.title = 'Click to mute / unmute'; b.onclick = () => { if (id === this.id) return; const m = this.muted.has(id); if (m) this.muted.delete(id); else this.muted.add(id); this.line('', `${name} is ${m ? 'un' : ''}muted.`); }; }
    el('span', name ? '' : 'sys', d, text); while (this.log.children.length > 60) this.log.firstChild.remove(); this.log.scrollTop = 1e6;
  }
  drawBoard() {
    const t = el('table'), h = el('tr', '', t); el('th', '', h, `Players (${this.players.size})`); for (const s of this.statNames || []) el('th', '', h, s);
    const first = this.statNames?.[0];
    for (const p of [...this.players.values()].sort((a, b) => (+b.stats.get(first) || 0) - (+a.stats.get(first) || 0))) { const r = el('tr', p.id === this.id ? 'me' : '', t); el('td', '', r, p.name); for (const s of this.statNames || []) { const v = p.stats.get(s) ?? 0; el('td', '', r, typeof v === 'number' ? Math.round(v * 100) / 100 : v); } }
    this.board.replaceChildren(t);
  }
  receive(m) {
    if (this.dead) return; const p = this.players.get(m.id);
    switch (m.t) {
      case 'welcome':
        this.id = m.id; this.statNames = m.statNames; this.settings = m.settings; this.power = { speed: m.settings.speed, jump: m.settings.jump }; this.body.gravity = 1.7 * m.settings.gravity;
        this.world.setSky(m.settings.sky); for (const g of m.gui) this.setGui(g); for (const q of m.parts) this.world.add(q); for (const q of m.players) this.addPlayer(q); this.line('', 'WASD to move, Space to jump, drag to look around.'); break;
      case 'join': this.addPlayer(m.p); this.line('', `${m.p.name} joined!`); break;
      case 'leave': if (p) { p.buddy.dispose(); this.players.delete(m.id); this.line('', `${p.name} left.`); this.drawBoard(); } break;
      case 'parts': for (const id of m.del) this.world.remove(id); for (const q of m.add) this.world.add(q); for (const id in m.u) this.world.update(id, m.u[id], true); break;
      case 'move': for (const [id, pos, yaw, anim] of m.mv) { const q = this.players.get(id); if (q && id !== this.id) { q.to.fromArray(pos); q.yaw = yaw; q.anim = anim; } } break;
      case 'tp': this.seq = m.seq; this.body.pos.fromArray(m.pos); this.body.vel.set(0, 0, 0); this.body.knock = 0; this.body.ground = null; this.held.clear(); if (m.spawn) { this.down = false; } break;
      case 'hp': if (p) p.hp = m.hp; if (m.id === this.id) { this.hpBar.style.width = m.hp + '%'; this.hpText.textContent = Math.ceil(m.hp); if (m.hp < 100) { this.ui.classList.remove('ouch'); void this.ui.offsetWidth; this.ui.classList.add('ouch'); } } if (p && m.hp === 100) p.down = false; break;
      case 'die': if (p) p.down = true; if (m.id === this.id) { this.down = true; play('ouch'); } break;
      case 'stats': for (const [id, s] of m.s) { const q = this.players.get(id); if (q) q.stats = new Map(s); } this.drawBoard(); break;
      case 'chat': if (!this.muted.has(m.id)) { this.line(m.name, m.text, m.id); p?.buddy.say(m.text); } break;
      case 'say': if (!this.muted.has(m.id)) p?.buddy.say(m.text); break;
      case 'gui': for (const k in this.gui) if (m.at === k || m.at === 'all') { this.gui[k].textContent = m.text; } break;
      case 'gx': if (this.gx.has(m.id)) this.setGui({ id: m.id, ...m.f }); break;
      case 'tools': { const had = this.tools.length; this.tools = m.list; this.drawTools(); if (!had && m.list.length) this.line('', 'Tools: press 1-9 or tap one to hold it, then click to use it.'); break; }
      case 'hold': if (p) { p.held = m.tool; p.buddy.hold(m.tool); if (m.id === this.id) this.drawTools(); } break;
      case 'swing': p?.buddy.swing(); break;
      case 'big': this.showBig(m.text, m.secs); break;
      case 'win': this.showBig(m.id === this.id ? 'YOU WIN!' : `${m.name} wins!`, 3.5); this.confetti(); break;
      case 'launch': if (m.v) { this.body.vel.fromArray(m.v); this.body.knock = 0.7; play('boing'); } else this.body.vel.y = m.n; this.body.grounded = false; this.body.ground = null; this.air = 0.1; break;
      case 'power': Object.assign(this.power, m.speed !== undefined ? { speed: m.speed } : { jump: m.jump }); break;
      case 'sound': play(m.s); break;
    }
  }
  setGui(g) {
    let q = this.gx.get(g.id); if (!q) { q = { g, e: el(g.type === 'button' ? 'button' : 'div', '', this.screen) }; this.gx.set(g.id, q); if (g.type === 'button') q.e.onclick = () => { this.net.send({ t: 'guiclick', id: g.id }); q.e.blur(); }; }
    Object.assign(q.g, g); drawGui(q.e, q.g);
  }
  showBig(text, secs) { this.big.textContent = text; this.big.classList.remove('show'); void this.big.offsetWidth; this.big.classList.add('show'); clearTimeout(this.bigT); this.bigT = setTimeout(() => this.big.classList.remove('show'), secs * 1000); }
  confetti() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; for (let i = 0; i < 70; i++) { const c = el('i', 'confetti', this.ui); c.style.cssText = `left:${Math.random() * 100}%;background:hsl(${Math.random() * 360} 90% 60%);animation-delay:${Math.random()}s;animation-duration:${2 + Math.random() * 2}s`; c.onanimationend = () => c.remove(); } }
  frame() {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    this.world.glide(dt); const me = this.me, b = this.body;
    if (me) {
      const k = q => this.keys.has(q), typing = document.activeElement === this.input;
      if (k('left')) this.yaw += dt * 2.4; if (k('right')) this.yaw -= dt * 2.4;
      const ix = (k('d') ? 1 : 0) - (k('a') ? 1 : 0) + this.stick.x, iz = (k('s') || k('down') ? 1 : 0) - (k('w') || k('up') ? 1 : 0) + this.stick.y, len = Math.max(1, Math.hypot(ix, iz));
      const wish = new THREE.Vector3(ix / len, 0, iz / len).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw).multiplyScalar(this.power.speed);
      const moving = wish.lengthSq() > 1 && !typing;
      if (!this.down) {
        if (b.step(dt, wish, k('space') && this.power.jump)) play('jump');
        if (moving) this.face = Math.atan2(-wish.x, -wish.z);
        for (const id of b.touching) if (!this.held.has(id)) { this.held.add(id); this.net.send({ t: 'touch', id }); }
        for (const id of [...this.held]) if (!b.touching.has(id)) { this.held.delete(id); this.net.send({ t: 'untouch', id }); }
        if (b.pos.y < -60) { this.down = true; this.net.send({ t: 'fell' }); }
      }
      this.air = b.grounded ? 0 : (this.air || 0) + dt; me.anim = this.down ? 3 : this.air > 0.12 ? 2 : moving ? 1 : 0; me.yaw = this.face; me.to.copy(b.pos); me.buddy.root.position.copy(b.pos);
      this.sendT = (this.sendT || 0) + dt; const sig = `${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)},${this.face.toFixed(2)},${me.anim}`;
      if (this.sendT > 0.045 && sig !== this.sig && !this.down) { this.sendT = 0; this.sig = sig; this.net.send({ t: 'pos', pos: b.pos.toArray().map(v => Math.round(v * 100) / 100), yaw: Math.round(this.face * 100) / 100, anim: me.anim, seq: this.seq }); }
    }
    for (const p of this.players.values()) {
      const r = p.buddy.root; if (p !== me) { if (r.position.distanceToSquared(p.to) > 900) r.position.copy(p.to); else r.position.lerp(p.to, 1 - Math.exp(-dt * 14)); }
      const d = Math.atan2(Math.sin(p.yaw - r.rotation.y), Math.cos(p.yaw - r.rotation.y)); r.rotation.y += d * (1 - Math.exp(-dt * 16)); p.buddy.animate(dt, p.down ? 3 : p.anim);
    }
    if (me) {
      const head = b.pos.clone(); head.y += 4.4; const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
      const ray = new THREE.Raycaster(head, dir, 0.1, this.zoom + 0.5), wall = ray.intersectObjects(this.world.group.children, false).find(h => { const e = this.world.parts.get(h.object.userData.id); return e && e.p.solid && !e.p.hidden && e.p.opacity > 0.5 && e.p.material !== 'glass'; });
      const d = wall ? Math.max(0.5, wall.distance - 0.5) : this.zoom; me.buddy.root.visible = d > 2.2;
      this.camera.position.copy(head).addScaledVector(dir, d); this.camera.lookAt(head.addScaledVector(dir, -0.01)); this.world.follow(b.pos);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
