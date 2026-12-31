// The brain of Bloxro. One Room = one running copy of a game.
// It runs in the server (multiplayer) AND inside Studio (the Play button).
// Drag-and-drop scripts are *interpreted* from their block data, never turned
// into real JavaScript, so a game somebody else made can't run code on your PC.

import { Saves, newRecord, setIn } from './saves.js';

export const TICK = 1 / 30;
export const SHAPES = ['box', 'ball', 'cylinder', 'wedge', 'spawn', 'sword', 'blaster', 'pan', 'npc'];
export const LOOKS = ['friend', 'zombie', 'robot', 'king', 'wizard', 'chef', 'cat', 'devil']; // who an npc (a character that isn't a player) is
export const TOOL = ['no', 'pickup', 'start']; // not a tool / pick it up in the world / everyone starts with it
export const MATERIALS = ['plastic', 'neon', 'glass', 'wood', 'grass', 'brick', 'ice', 'metal', 'stone', 'tiles', 'sand', 'snow', 'cloth', 'water', 'lava'];
export const SKIES = ['day', 'morning', 'sunset', 'night', 'storm', 'space', 'candy', 'aurora'];
export const WEATHER = ['none', 'rain', 'snow', 'leaves', 'petals', 'fireflies', 'embers'];
export const EFFECTS = ['none', 'sparkles', 'fire', 'smoke', 'hearts', 'bubbles', 'magic']; // stuck to an object
export const BURSTS = ['stars', 'confetti', 'smoke', 'hearts', 'boom', 'splash', 'coins', 'magic']; // one puff
// buddy parts
export const HATS = ['none', 'cap', 'crown', 'horns', 'cone', 'tophat', 'antenna', 'beanie', 'ears', 'halo', 'headphones', 'propeller', 'wizard', 'bow', 'chef'];
export const FACES = ['smile', 'cool', 'silly', 'wow', 'sleepy', 'grin', 'wink', 'grumpy', 'love', 'robot'];
export const HAIRS = ['none', 'short', 'spiky', 'long', 'bun', 'curly', 'mohawk'];
export const SHIRTS = ['plain', 'stripes', 'star', 'heart', 'bolt', 'hoodie', 'overalls', 'tuxedo'];
export const BACKS = ['none', 'cape', 'wings', 'backpack', 'jetpack', 'tail'];
export const EMOTES = ['wave', 'dance', 'cheer', 'sit', 'spin', 'laugh'];
export const GUI_TYPES = ['text', 'button', 'bar', 'box'];
const MAX_PARTS = 2000, MAX_CLONES = 300, MAX_THREADS = 800, MAX_TEXT = 300;

const num = (v, d = 0, lo = -1e5, hi = 1e5) => {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const str = (v, max = MAX_TEXT) => String(v ?? '').slice(0, max);
const vec = (v, d, lo, hi) => [0, 1, 2].map(i => num(Array.isArray(v) ? v[i] : undefined, d[i], lo, hi));
const color = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d);
const pick = (v, list) => (list.includes(v) ? v : list[0]);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const show = v => typeof v === 'number' ? String(Math.round(v * 100) / 100) : str(v);

export function cleanAvatar(a) {
  a = a || {};
  return {
    skin: color(a.skin, '#ffcc88'), shirt: color(a.shirt, '#2f80ff'), pants: color(a.pants, '#2b2d42'),
    face: pick(a.face, FACES), hat: pick(a.hat, HATS), hatColor: color(a.hatColor, '#ff4d5e'),
    hair: pick(a.hair, HAIRS), hairColor: color(a.hairColor, '#5a3a22'), top: pick(a.top, SHIRTS), back: pick(a.back, BACKS), backColor: color(a.backColor, '#7a4dff'),
  };
}
export const cleanName = n => str(n, 20).replace(/[^\p{L}\p{N}_ -]/gu, '').trim() || 'Guest';

// half-typed Lua that doesn't work yet (Studio only)
const bad = o => (typeof o.luaBad === 'string' ? { luaBad: o.luaBad.slice(0, 50000) } : {});
function cleanPart(p, i) {
  p = p || {};
  return {
    id: str(p.id, 40) || 'p' + i, name: str(p.name, 40) || 'Block', shape: pick(p.shape, SHAPES),
    pos: vec(p.pos, [0, 0, 0]), size: vec(p.size, [4, 1, 4], 0.1, 2000), rot: vec(p.rot, [0, 0, 0]),
    color: color(p.color, '#a0a4b0'), material: pick(p.material, MATERIALS), opacity: num(p.opacity, 1, 0, 1),
    solid: p.solid !== false, anchored: p.anchored !== false, tool: pick(p.tool, TOOL), label: str(p.label, 80),
    fx: pick(p.fx, EFFECTS), light: num(p.light, 0, 0, 60), ...(p.shape === 'npc' ? { look: pick(p.look, LOOKS) } : {}), ...(p.group ? { group: str(p.group, 40) } : {}),
    script: p.script && typeof p.script === 'object' ? p.script : null, ...bad(p),
  };
}
export function cleanGui(g, i = 0) {
  g = g || {}; const type = pick(g.type, GUI_TYPES);
  return { id: str(g.id, 40) || 'g' + i, name: str(g.name, 40) || 'Text', type, x: num(g.x, 40, -50, 150), y: num(g.y, 40, -50, 150), w: num(g.w, 20, 1, 200), h: num(g.h, 10, 1, 200),
    text: str(g.text, 200), color: color(g.color, '#2f7bff'), textColor: color(g.textColor, '#ffffff'), font: num(g.font, 5, 1, 40), value: num(g.value, 100, 0, 100), visible: g.visible !== false };
}
export function cleanGame(g) {
  g = g && typeof g === 'object' ? g : {};
  const s = g.settings || {}, seen = new Set();
  const names = l => [...new Set((Array.isArray(l) ? l : []).slice(0, 50).map(n => str(n, 24)).filter(Boolean))];
  const vars = names(g.vars), stats = names(g.stats), canSave = saveable({ vars, stats });
  return {
    name: str(g.name, 50).trim() || 'My Game', desc: str(g.desc, 400),
    settings: { sky: pick(s.sky, SKIES), weather: pick(s.weather, WEATHER), gravity: num(s.gravity, 100, 5, 400), speed: num(s.speed, 16, 0, 100), jump: num(s.jump, 50, 0, 200) },
    vars, stats, data: names(g.data), save: [...new Set(Array.isArray(g.save) ? g.save : [])].filter(k => canSave.includes(k)),
    script: g.script && typeof g.script === 'object' ? g.script : null, ...bad(g),
    parts: (Array.isArray(g.parts) ? g.parts : []).slice(0, MAX_PARTS).map(cleanPart)
      .filter(p => !seen.has(p.id) && seen.add(p.id)),
    gui: (Array.isArray(g.gui) ? g.gui : []).slice(0, 100).map(cleanGui).filter(p => !seen.has('g:' + p.id) && seen.add('g:' + p.id)),
  };
}

// Everything a game can remember by itself: players' scores, checkpoint and tools, and variables everyone shares.
export const saveable = g => [...g.stats.map(s => 'stat:' + s), 'checkpoint', 'tools', ...g.vars.map(v => 'var:' + v)];

// What a browser needs to draw a part (no scripts).
const view = ({ script, luaBad, home, vy, touching, clone, origin, fly, group, ...p }) => p;
const toolView = p => ({ id: p.id, name: p.name, shape: p.shape, size: p.size, rot: p.rot, color: p.color, material: p.material, opacity: p.opacity });
const MAX_TOOLS = 9;

export class Room {
  constructor(game, send, { saves = new Saves() } = {}) {
    this.game = cleanGame(game);
    this.send = send;
    this.saves = saves; this.keep = new Set(this.game.save); this.saveAt = 0;
    this.players = new Map();
    this.parts = new Map();
    this.threads = [];
    this.vars = new Map(this.game.vars.map(v => [v, 0]));
    this.time = 0; this.nextId = 1; this.clones = 0;
    this.changed = new Map(); this.added = []; this.removed = [];
    this.statsDirty = false; this.shots = []; this.toolsDirty = new Set();
    this.gui = new Map(this.game.gui.map(x => [x.id, { ...x }])); // what new players see
    for (const p of this.game.parts) this.addPart(p);
    this.fire('ev_start');
  }
  addPart(p) {
    p.touching = new Set(); p.home = { pos: [...p.pos], rot: [...p.rot], size: [...p.size] }; p.vy = 0;
    if (p.tool !== 'no') p.solid = false;
    if (p.tool === 'start') p.hidden = true; // lives in the backpack, not in the world
    this.parts.set(p.id, p);
    return p;
  }
  // a new object made while the game runs; when there are too many, the oldest one goes
  create(p, own = false) {
    if (this.clones >= MAX_CLONES) for (const q of this.parts.values()) if (q.clone && q !== own) { this.kill(q); break; }
    const n = this.addPart(cleanPart({ ...p, id: 'c' + this.nextId++ })); n.clone = true; this.clones++; this.added.push(n);
    return n;
  }
  // ---------- tools ----------
  give(p, part, hold = false) {
    const t = part && this.parts.get(part.origin || part.id);
    if (!t || t.tool === 'no' || p.tools.includes(t.id) || p.tools.length >= MAX_TOOLS) return false;
    p.tools.push(t.id); this.sendTools(p); if (hold && !p.held) this.hold(p, t.id); if (this.keep.has('tools') && t.tool !== 'start') p.unsaved = true;
    return true;
  }
  take(p, id) { const i = p.tools.indexOf(id); if (i < 0) return; if (p.held === id) this.hold(p, null); p.tools.splice(i, 1); this.sendTools(p); if (this.keep.has('tools')) p.unsaved = true; }
  sendTools(p) { this.send(p.id, { t: 'tools', list: p.tools.map(id => toolView(this.parts.get(id))) }); }
  hold(p, id) {
    p.held = id; this.all({ t: 'hold', id: p.id, tool: id ? toolView(this.parts.get(id)) : null });
    if (id) this.fire('tl_equip', { player: p, only: this.parts.get(id) });
  }
  // which way the player is aiming, as a direction from their hands
  aim(p, flat = false) {
    const d = p.aim ? [p.aim[0] - p.pos[0], flat ? 0 : p.aim[1] - p.pos[1] - 3, p.aim[2] - p.pos[2]] : [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)], l = Math.hypot(...d);
    return l > 0.01 ? d.map(v => v / l) : [-Math.sin(p.yaw), 0, -Math.cos(p.yaw)];
  }
  hitPart(part, player) { if (!part.hidden) this.fire('ev_hit', { player, only: part }); }
  fling(q, dx, dz, n) { const l = Math.hypot(dx, dz) || 1; this.send(q.id, { t: 'launch', v: [dx / l * n, n * 0.55, dz / l * n] }); }
  credit(q, by) { q.hitBy = { by, until: this.time + 8 }; }
  // damage, or with push: send people flying
  swing(p, dmg, reach, push = 0) {
    const dir = this.aim(p, true), near = (dx, dz, d) => d <= reach && (d < 3 || (dx * dir[0] + dz * dir[2]) / (Math.hypot(dx, dz) || 1) > 0.3);
    for (const q of this.players.values()) if (q !== p && !q.dead) { const [x, y, z] = q.pos.map((v, i) => v - p.pos[i]); if (near(x, z, Math.hypot(x, y, z))) { this.credit(q, p); if (push) { this.fling(q, x || dir[0], z || dir[2], push); this.fire('ev_bonk', { player: p }); } else this.hurt(q, dmg); } }
    for (const q of [...this.parts.values()]) if (canHit(q)) {
      const e = ext(q), gap = [0, 1, 2].map(i => { const v = q.pos[i] - p.pos[i] - (i === 1 ? 2.5 : 0); return Math.sign(v) * Math.max(0, Math.abs(v) - e[i] / 2); });
      if (near(q.pos[0] - p.pos[0], q.pos[2] - p.pos[2], Math.hypot(...gap))) this.hitPart(q, p);
    }
  }
  shoot(p, c, dmg) {
    const d = this.aim(p), s = this.create({ name: 'Shot', shape: 'ball', size: [0.9, 0.9, 0.9], color: c, material: 'neon', solid: false, pos: [p.pos[0] + d[0] * 2, p.pos[1] + 3 + d[1] * 2, p.pos[2] + d[2] * 2] });
    s.fly = { d, by: p, dmg, until: this.time + 2.5 }; this.shots.push(s);
  }
  fly(dt) {
    for (const s of this.shots) {
      const { d, by, dmg, until } = s.fly; let gone = this.time > until;
      for (let i = 0; i < 3 && !gone; i++) { // small steps, so fast shots can't skip through things
        s.pos = s.pos.map((v, k) => v + d[k] * 90 * dt / 3);
        for (const q of this.players.values()) if (q !== by && !q.dead && Math.hypot(q.pos[0] - s.pos[0], q.pos[2] - s.pos[2]) < 1.8 && s.pos[1] > q.pos[1] - 0.4 && s.pos[1] < q.pos[1] + 5.4) { this.credit(q, by); this.hurt(q, dmg); gone = true; break; }
        if (!gone) for (const q of this.parts.values()) if (!q.fly && !q.hidden && (q.solid || canHit(q)) && ext(q).every((e, k) => Math.abs(s.pos[k] - q.pos[k]) < e / 2 + 0.4)) { this.hitPart(q, by); gone = true; break; }
      }
      if (gone) this.kill(s); else this.set(s, 'pos', s.pos);
    }
    this.shots = this.shots.filter(s => this.parts.has(s.id));
  }
  all(msg) { for (const id of this.players.keys()) this.send(id, msg); }

  // ---------- saving ----------
  record(p) { return (p.rec ||= newRecord()); }
  // write a player's progress down: the things the game remembers by itself, or (all) everything
  save(p, all = false) {
    const r = this.record(p), want = k => all || this.keep.has(k);
    for (const [k, v] of p.stats) if (want('stat:' + k)) setIn(r.s, k, v);
    if (want('checkpoint')) r.c = p.checkpoint?.name ?? null;
    if (want('tools')) r.t = p.tools.map(id => this.parts.get(id)?.name).filter(Boolean);
    r.n = p.name; r.at = Date.now(); p.unsaved = false; this.saves.put(p.key, r);
    this.send(p.id, { t: 'saved', ...(all ? { all } : {}) });
  }
  // give a player their saved progress back
  load(p, all = false) {
    const r = p.rec; if (!r?.at) return false; const want = k => all || this.keep.has(k);
    for (const k of this.game.stats) if (want('stat:' + k) && k in r.s) p.stats.set(k, r.s[k]);
    if (want('checkpoint') && r.c !== null) { const c = this.game.parts.find(q => q.name === r.c && this.parts.has(q.id)); if (c) p.checkpoint = { name: c.name, id: c.id }; }
    if (want('tools')) for (const n of r.t) this.give(p, this.game.parts.find(q => q.name === n && q.tool !== 'no' && this.parts.has(q.id)));
    this.statsDirty = true; this.fire('sv_loaded', { player: p }); return true;
  }
  // forget a player and let them start over
  wipe(p) {
    p.rec = null; p.unsaved = false; if (p.key) this.saves.drop(p.key);
    for (const k of this.game.stats) p.stats.set(k, 0);
    p.checkpoint = null; for (const id of [...p.tools]) if (this.parts.get(id)?.tool !== 'start') this.take(p, id);
    p.unsaved = false; this.statsDirty = true; if (!p.dead) this.respawn(p);
  }
  saveAll() { for (const p of this.players.values()) if (p.unsaved) this.save(p); }
  changedStat(p, k) { this.statsDirty = true; if (this.keep.has('stat:' + k)) p.unsaved = true; }
  // other saved values: one per player, or one for everybody
  setData(p, k, v) { const r = this.record(p); setIn(r.d, k, v); r.at = Date.now(); r.n = p.name; p.unsaved = true; }
  setShared(k, v) { setIn(this.saves.shared.d, k, v); this.saves.onChange(); }
  // variables everyone shares; the saved ones live in the save file, so every copy of the game sees them
  getVar(k) { return (this.keep.has('var:' + k) ? this.saves.shared.v[k] : this.vars.get(k)) ?? 0; }
  setVar(k, v) { if (this.keep.has('var:' + k)) { setIn(this.saves.shared.v, k, v); this.saves.onChange(); } else this.vars.set(k, v); }

  // ---------- players ----------
  // key = who this is, for saving (nobody else may see it). No key = nothing is kept after they leave.
  join(id, name, avatar, key = null) {
    const p = {
      id, name: cleanName(name), avatar: cleanAvatar(avatar), pos: [0, 5, 0], yaw: 0, anim: 0, hp: 100,
      speed: this.game.settings.speed, jump: this.game.settings.jump, stats: new Map(this.game.stats.map(s => [s, 0])),
      checkpoint: null, keys: new Set(), gui: new Map([...this.gui].map(([k, x]) => [k, { ...x }])), tools: [], held: null, aim: null, usedAt: -1, hitBy: null, dead: 0, seq: 0, moved: true, chatAt: 0, askAt: -1,
      key, rec: this.saves.get(key), unsaved: false,
    };
    this.players.set(id, p);
    this.send(id, {
      t: 'welcome', id, name: this.game.name, settings: this.game.settings, statNames: this.game.stats, gui: [...p.gui.values()],
      parts: [...this.parts.values()].map(view), players: [...this.players.values()].map(q => this.pview(q)),
      saves: this.game.save.length > 0 || this.game.data.length > 0, best: this.game.stats.filter(s => this.keep.has('stat:' + s)),
    });
    for (const q of this.players.values()) if (q !== p) this.send(q.id, { t: 'join', p: this.pview(p) });
    for (const q of this.game.parts) if (q.tool === 'start' && this.parts.has(q.id)) this.give(p, q);
    if (this.keep.size) this.load(p);
    p.unsaved = false; this.respawn(p);
    this.statsDirty = true;
    this.fire('ev_join', { player: p });
  }
  pview(p) { return { id: p.id, name: p.name, avatar: p.avatar, pos: p.pos, yaw: p.yaw, hp: p.hp, held: p.held ? toolView(this.parts.get(p.held)) : null }; }
  leave(id) {
    const gone = this.players.get(id); if (!gone) return;
    if (gone.unsaved) this.save(gone);
    this.players.delete(id);
    for (const part of this.parts.values()) part.touching.delete(id);
    this.threads = this.threads.filter(t => t.ctx.player?.id !== id);
    this.all({ t: 'leave', id }); this.statsDirty = true;
  }
  respawn(p) {
    const spawns = [...this.parts.values()].filter(q => q.shape === 'spawn');
    const s = spawns[Math.floor(Math.random() * spawns.length)];
    const at = this.checkpointOf(p) || (s ? [s.pos[0], s.pos[1] + s.size[1] / 2 + 0.2, s.pos[2]] : [0, 6, 0]);
    p.dead = 0; p.hp = 100; p.hitBy = null;
    this.all({ t: 'hp', id: p.id, hp: 100 });
    this.teleport(p, at, true);
  }
  // where the checkpoint is now (it may have moved, or be gone)
  checkpointOf(p) { const c = p.checkpoint, q = c && this.parts.get(c.id); return q ? [q.pos[0], q.pos[1] + ext(q)[1] / 2 + 0.2, q.pos[2]] : c?.pos; }
  teleport(p, pos, spawn = false) {
    p.pos = [...pos]; p.seq++; p.moved = true;
    for (const part of this.parts.values()) part.touching.delete(p.id);
    this.send(p.id, { t: 'tp', pos: p.pos, seq: p.seq, spawn });
  }
  hurt(p, n) {
    if (p.dead) return;
    p.hp = Math.min(100, Math.max(0, p.hp - n));
    this.all({ t: 'hp', id: p.id, hp: p.hp });
    if (p.hp <= 0) {
      p.dead = this.time + 2;
      this.all({ t: 'die', id: p.id });
      this.fire('ev_died', { player: p });
      const h = p.hitBy; if (h && h.until > this.time && this.players.has(h.by.id)) this.fire('ev_ko', { player: h.by }); // falling off after a bonk counts too
    }
  }
  message(id, m) {
    const p = this.players.get(id);
    if (!p || !m || typeof m !== 'object') return;
    if (m.t === 'pos') {
      if (m.seq !== p.seq || p.dead) return;
      p.pos = vec(m.pos, p.pos); p.yaw = num(m.yaw); p.anim = num(m.anim, 0, 0, 3) | 0; p.moved = true;
    } else if (m.t === 'touch') {
      const part = this.parts.get(m.id);
      if (!part || p.dead || part.touching.has(id)) return;
      part.touching.add(id);
      this.fire('ev_touch', { player: p, only: part });
      if (part.tool !== 'no' && !part.hidden && this.give(p, part, true)) { this.send(id, { t: 'sound', s: 'pop' }); if (part.clone) this.kill(part); }
    } else if (m.t === 'untouch') this.parts.get(m.id)?.touching.delete(id);
    else if (m.t === 'click') {
      const part = this.parts.get(m.id);
      if (part) this.fire('ev_click', { player: p, only: part });
    } else if (m.t === 'equip') {
      if (!p.dead && (m.id === null || p.tools.includes(m.id)) && m.id !== p.held) this.hold(p, m.id);
    } else if (m.t === 'use') {
      if (p.dead || !p.held || this.time - p.usedAt < 0.12) return;
      p.usedAt = this.time; p.aim = vec(m.at, p.pos); this.all({ t: 'swing', id });
      this.fire('tl_use', { player: p, only: this.parts.get(p.held) });
    } else if (m.t === 'guiclick') {
      const x = p.gui.get(m.id);
      if (x?.type === 'button' && x.visible) this.fire('gu_click', { player: p, test: b => b.fields?.G === x.id });
    } else if (m.t === 'key') {
      const k = str(m.k, 12);
      if (!m.down) return void p.keys.delete(k);
      if (p.keys.size < 20) p.keys.add(k);
      this.fire('ev_key', { player: p, test: b => b.fields?.KEY === k || b.fields?.KEY === 'any' });
    } else if (m.t === 'fell') this.hurt(p, 1000);
    else if (m.t === 'chat') {
      const text = str(m.text, 120).trim();
      if (!text || this.time - p.chatAt < 0.7) return;
      p.chatAt = this.time;
      this.all({ t: 'chat', id, name: p.name, text: this.filter ? this.filter(text) : text });
    } else if (m.t === 'emote' || m.t === 'top' || m.t === 'wipe') {
      if (this.time - p.askAt < 0.4) return;
      p.askAt = this.time;
      if (m.t === 'emote') { if (EMOTES.includes(m.e) && !p.dead) this.all({ t: 'emote', id, e: m.e }); }
      else if (m.t === 'wipe') { this.wipe(p); this.send(id, { t: 'wiped' }); }
      else if (this.keep.has('stat:' + m.stat)) { if (p.unsaved) this.save(p); this.send(id, { t: 'top', stat: m.stat, list: this.saves.top(m.stat) }); }
    }
  }

  // ---------- scripts ----------
  fire(type, { player = null, only = null, test = null } = {}) {
    const scan = (script, self) => {
      const tops = script?.blocks?.blocks;
      if (!Array.isArray(tops)) return;
      for (const hat of tops) {
        if (hat?.type !== type || (test && !test(hat))) continue;
        const key = `${hat.id}|${self?.id}|${player?.id}`;
        // spamming a click / touch doesn't stack up copies of the same script
        if (['ev_touch', 'ev_click', 'ev_key', 'gu_click', 'ev_hit', 'tl_use'].includes(type) && this.threads.some(t => t.key === key)) continue;
        if (this.threads.length >= MAX_THREADS) return;
        const ctx = { self, player };
        this.threads.push({ key, ctx, wake: 0, gen: this.run(hat.next?.block, ctx) });
      }
    };
    if (only) return scan(only.script, only);
    scan(this.game.script, null);
    for (const p of [...this.parts.values()]) scan(p.script, p);
  }
  *run(block, ctx) {
    while (block) {
      if (ctx.self && !this.parts.has(ctx.self.id)) return 'stop';
      if (has(STATEMENTS, block.type)) {
        if ((yield* STATEMENTS[block.type](this, block, ctx)) === 'stop') return 'stop';
      }
      block = block.next?.block;
    }
  }
  val(block, name, ctx) {
    const input = block.inputs?.[name], b = input?.block || input?.shadow;
    return b && has(VALUES, b.type) ? VALUES[b.type](this, b, ctx) : 0;
  }
  n(b, name, ctx) { return num(this.val(b, name, ctx)); }
  // Blocks that talk about "the player": whoever started the script, or everybody.
  who(ctx) { return ctx.player ? (this.players.has(ctx.player.id) ? [ctx.player] : []) : [...this.players.values()]; }
  // change an on-screen thing for "the player", or for everybody (and people who join later)
  setGui(b, ctx, fields) {
    const id = b.fields?.G;
    if (!ctx.player && this.gui.has(id)) Object.assign(this.gui.get(id), fields);
    for (const p of this.who(ctx)) {
      const x = p.gui.get(id);
      if (!x || Object.keys(fields).every(k => x[k] === fields[k])) continue;
      Object.assign(x, fields); this.send(p.id, { t: 'gx', id, f: fields });
    }
  }
  set(part, field, value) {
    part[field] = value; if (part.tool !== 'no') this.toolsDirty.add(part.id);
    if (!this.changed.has(part.id)) this.changed.set(part.id, new Set());
    this.changed.get(part.id).add(field);
  }
  nearest(part) {
    let best = null, d = Infinity;
    for (const p of this.players.values()) {
      if (p.dead) continue;
      const q = Math.hypot(p.pos[0] - part.pos[0], p.pos[1] + 2.5 - part.pos[1], p.pos[2] - part.pos[2]);
      if (q < d) { d = q; best = p; }
    }
    return { p: best, d };
  }

  // ---------- the clock ----------
  tick(dt = TICK) {
    this.time += dt;
    for (const t of [...this.threads]) {
      if (t.done || t.wake > this.time + 1e-9) continue;
      try {
        const r = t.gen.next();
        if (r.done) t.done = true; else t.wake = r.value ? this.time + r.value : 0;
      } catch { t.done = true; }
    }
    this.threads = this.threads.filter(t => !t.done);
    this.fall(dt); this.fly(dt);
    for (const p of this.players.values()) if (p.dead && p.dead <= this.time) this.respawn(p);
    if (this.time > this.saveAt) { this.saveAt = this.time + 3; this.saveAll(); }
    this.flush();
  }
  fall(dt) {
    for (const a of this.parts.values()) {
      if (a.anchored) continue;
      a.vy = Math.max(-150, a.vy - 1.7 * this.game.settings.gravity * dt);
      const A = ext(a); let y = a.pos[1] + a.vy * dt;
      const bottom = a.pos[1] - A[1] / 2;
      for (const b of this.parts.values()) {
        if (b === a || !b.solid || b.hidden) continue;
        const Z = ext(b); if (Math.abs(a.pos[0] - b.pos[0]) >= (A[0] + Z[0]) / 2 || Math.abs(a.pos[2] - b.pos[2]) >= (A[2] + Z[2]) / 2) continue;
        const top = b.pos[1] + Z[1] / 2;
        if (top <= bottom + 0.3 && y - A[1] / 2 < top) { y = top + A[1] / 2; a.vy = 0; }
      }
      if (Math.abs(y - a.pos[1]) > 1e-4) this.set(a, 'pos', [a.pos[0], y, a.pos[2]]);
      if (y < -200) this.kill(a);
    }
  }
  kill(part) {
    if (!this.parts.has(part.id)) return;
    if (part.tool !== 'no' && !part.clone) for (const p of this.players.values()) this.take(p, part.id);
    this.parts.delete(part.id);
    if (part.clone) this.clones--;
    this.removed.push(part.id); this.changed.delete(part.id);
  }
  flush() {
    if (this.changed.size || this.added.length || this.removed.length) {
      const u = {};
      for (const [id, fields] of this.changed) {
        const p = this.parts.get(id);
        if (p) u[id] = Object.fromEntries([...fields].map(f => [f, p[f]]));
      }
      this.all({ t: 'parts', add: this.added.filter(p => this.parts.has(p.id)).map(view), u, del: this.removed });
      this.changed = new Map(); this.added = []; this.removed = [];
    }
    if (this.toolsDirty.size) { // a tool changed its looks
      for (const p of this.players.values()) {
        if (p.tools.some(id => this.toolsDirty.has(id))) this.sendTools(p);
        if (this.toolsDirty.has(p.held)) this.all({ t: 'hold', id: p.id, tool: toolView(this.parts.get(p.held)) });
      }
      this.toolsDirty.clear();
    }
    const mv = [];
    for (const p of this.players.values()) if (p.moved) { mv.push([p.id, p.pos, p.yaw, p.anim]); p.moved = false; }
    if (mv.length) this.all({ t: 'move', mv });
    if (this.statsDirty) {
      this.statsDirty = false;
      this.all({ t: 'stats', s: [...this.players.values()].map(p => [p.id, [...p.stats]]) });
    }
  }
}

const F = b => b.fields || {};
// how big a part is along x, y, z after quarter turns (a coin standing on its edge is tall)
const turned = d => Math.abs(Math.abs(d % 180) - 90) < 1;
const ext = p => { let [x, y, z] = p.size; if (turned(p.rot[2])) [x, y] = [y, x]; if (turned(p.rot[1])) [x, z] = [z, x]; if (turned(p.rot[0])) [y, z] = [z, y]; return [x, y, z]; };
const canHit = p => !p.hidden && !!p.script?.blocks?.blocks?.some?.(b => b?.type === 'ev_hit');
const AXIS = { x: 0, y: 1, z: 2 };
const DIRS = { right: [0, 1], left: [0, -1], up: [1, 1], down: [1, -1], back: [2, 1], forward: [2, -1] };
const shift = (r, s, d) => r.set(s, 'pos', s.pos.map((v, i) => num(v + d[i])));

const STATEMENTS = {
  // motion
  *mo_move(r, b, c) {
    if (!c.self) return;
    const [axis, sign] = DIRS[F(b).DIR] || DIRS.up, d = [0, 0, 0];
    d[axis] = sign * r.n(b, 'N', c); shift(r, c.self, d);
  },
  *mo_glide(r, b, c) {
    const s = c.self; if (!s) return;
    const [axis, sign] = DIRS[F(b).DIR] || DIRS.up;
    const total = sign * r.n(b, 'N', c), secs = Math.max(0, r.n(b, 'SECS', c)), start = r.time;
    let done = 0;
    while (done < 1) {
      yield;
      const t = secs ? Math.min(1, (r.time - start) / secs) : 1, d = [0, 0, 0];
      d[axis] = total * (t - done); done = t; shift(r, s, d);
    }
  },
  *mo_goto(r, b, c) { if (c.self) r.set(c.self, 'pos', ['X', 'Y', 'Z'].map(k => r.n(b, k, c))); },
  *mo_home(r, b, c) { if (c.self) { c.self.vy = 0; r.set(c.self, 'pos', [...c.self.home.pos]); r.set(c.self, 'rot', [...c.self.home.rot]); } },
  *mo_spin(r, b, c) {
    if (!c.self) return;
    const rot = [...c.self.rot], i = AXIS[F(b).AXIS] ?? 1;
    rot[i] = (rot[i] + r.n(b, 'N', c)) % 360; r.set(c.self, 'rot', rot);
  },
  *mo_chase(r, b, c) {
    if (!c.self) return;
    const { p } = r.nearest(c.self); if (!p) return;
    const dx = p.pos[0] - c.self.pos[0], dz = p.pos[2] - c.self.pos[2], d = Math.hypot(dx, dz);
    if (d < 0.3) return;
    const step = Math.min(d, r.n(b, 'N', c) * TICK);
    shift(r, c.self, [dx / d * step, 0, dz / d * step]);
    r.set(c.self, 'rot', [0, Math.atan2(dx, dz) * 180 / Math.PI, 0]);
  },
  // world: make new things while the game runs. Inside "create", "me" is the new object.
  *wo_add(r, b, c) {
    const self = r.create({ name: 'New ' + pick(F(b).SHAPE, SHAPES), shape: pick(F(b).SHAPE, SHAPES.filter(s => s !== 'spawn')), size: F(b).SHAPE === 'npc' ? [2.4, 5, 2.4] : [4, 4, 4], color: '#a0a4b0', pos: ['X', 'Y', 'Z'].map(k => r.n(b, k, c)) }, c.self);
    const gen = r.run(b.inputs?.DO?.block, { self, player: c.player }), first = gen.next(); // its own script, so ours carries on
    if (!first.done && r.threads.length < MAX_THREADS) r.threads.push({ key: 'new' + self.id, ctx: { self, player: c.player }, wake: first.value ? r.time + first.value : 0, gen });
  },
  *wo_copy(r, b, c) {
    const s = F(b).P === 'me' ? c.self : r.parts.get(F(b).P) || r.game.parts.find(p => p.id === F(b).P); if (!s) return;
    const p = r.create({ ...view(s), script: s.script, tool: s.tool === 'no' ? 'no' : 'pickup', pos: ['X', 'Y', 'Z'].map(k => r.n(b, k, c)) }, c.self);
    if (p.tool !== 'no') p.origin = s.origin || s.id;
    r.fire('ev_start', { player: c.player, only: p }); r.fire('ev_clone', { player: c.player, only: p });
  },
  *wo_sky(r, b) { r.game.settings.sky = pick(F(b).SKY, SKIES); r.all({ t: 'sky', sky: r.game.settings.sky }); },
  *wo_weather(r, b) { r.game.settings.weather = pick(F(b).W, WEATHER); r.all({ t: 'sky', weather: r.game.settings.weather }); },
  // tools
  *tl_give(r, b, c) { const t = F(b).TOOL === 'me' ? c.self : r.parts.get(F(b).TOOL); for (const p of r.who(c)) r.give(p, t, true); },
  *tl_take(r, b, c) { const id = F(b).TOOL === 'me' ? c.self?.id : F(b).TOOL; for (const p of r.who(c)) r.take(p, id); },
  *tl_swing(r, b, c) { const n = Math.max(0, r.n(b, 'N', c)), reach = num(r.val(b, 'R', c), 8, 0, 100); for (const p of r.who(c)) if (!p.dead) r.swing(p, n, reach); },
  *tl_bonk(r, b, c) { const n = num(r.val(b, 'N', c), 0, 0, 300), reach = num(r.val(b, 'R', c), 8, 0, 100); for (const p of r.who(c)) if (!p.dead && n) r.swing(p, 0, reach, n); },
  *pl_knock(r, b, c) { const s = c.self, n = num(r.val(b, 'N', c), 0, 0, 300); if (s) for (const p of r.who(c)) if (!p.dead) r.fling(p, p.pos[0] - s.pos[0], p.pos[2] - s.pos[2], n); },
  *tl_shoot(r, b, c) { const n = Math.max(0, r.n(b, 'N', c)); for (const p of r.who(c)) if (!p.dead) r.shoot(p, color(F(b).COLOR, '#ffe14d'), n); },
  // looks
  *lo_dims(r, b, c) { if (c.self) { const s = ['X', 'Y', 'Z'].map(k => num(r.val(b, k, c), 1, 0.1, 2000)); c.self.home.size = [...s]; r.set(c.self, 'size', s); } },
  *lo_fall(r, b, c) { if (c.self) { c.self.vy = 0; r.set(c.self, 'anchored', F(b).S !== 'fall'); } },
  *lo_color(r, b, c) { if (c.self) r.set(c.self, 'color', color(F(b).COLOR, '#ffffff')); },
  *lo_randcolor(r, b, c) { if (c.self) r.set(c.self, 'color', '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')); },
  *lo_material(r, b, c) { if (c.self) r.set(c.self, 'material', pick(F(b).M, MATERIALS)); },
  *lo_size(r, b, c) { if (c.self) { const k = Math.max(1, r.n(b, 'N', c)) / 100; r.set(c.self, 'size', c.self.home.size.map(v => num(v * k, 1, 0.1, 2000))); } },
  *lo_show(r, b, c) { if (c.self) r.set(c.self, 'hidden', false); },
  *lo_hide(r, b, c) { if (c.self) r.set(c.self, 'hidden', true); },
  *lo_opacity(r, b, c) { if (c.self) r.set(c.self, 'opacity', num(1 - r.n(b, 'N', c) / 100, 1, 0, 1)); },
  *lo_solid(r, b, c) { if (c.self) r.set(c.self, 'solid', F(b).S !== 'ghost'); },
  *lo_fx(r, b, c) { if (c.self) r.set(c.self, 'fx', pick(F(b).FX, EFFECTS)); },
  *lo_light(r, b, c) { if (c.self) r.set(c.self, 'light', num(r.val(b, 'N', c), 0, 0, 60)); },
  *lo_burst(r, b, c) { if (c.self) r.all({ t: 'fx', k: pick(F(b).FX, BURSTS), pos: c.self.pos, c: c.self.color }); },
  *lo_label(r, b, c) { if (c.self) r.set(c.self, 'label', show(r.val(b, 'TEXT', c)).slice(0, 80)); },
  // screen
  *ui_text(r, b, c) { const text = show(r.val(b, 'TEXT', c)); for (const p of r.who(c)) r.send(p.id, { t: 'gui', at: pick(F(b).AT, ['top', 'middle', 'bottom']), text }); },
  *ui_big(r, b, c) { const text = show(r.val(b, 'TEXT', c)); for (const p of r.who(c)) r.send(p.id, { t: 'big', text, secs: num(r.val(b, 'SECS', c), 2, 0.2, 60) }); },
  *ui_clear(r, b, c) { for (const p of r.who(c)) r.send(p.id, { t: 'gui', at: 'all', text: '' }); },
  *gu_text(r, b, c) { r.setGui(b, c, { text: show(r.val(b, 'TEXT', c)).slice(0, 200) }); },
  *gu_show(r, b, c) { r.setGui(b, c, { visible: true }); },
  *gu_hide(r, b, c) { r.setGui(b, c, { visible: false }); },
  *gu_color(r, b, c) { r.setGui(b, c, { color: color(F(b).COLOR, '#ffffff') }); },
  *gu_bar(r, b, c) { r.setGui(b, c, { value: num(r.val(b, 'N', c), 0, 0, 100) }); },
  *gu_move(r, b, c) { r.setGui(b, c, { x: num(r.val(b, 'X', c), 0, -50, 150), y: num(r.val(b, 'Y', c), 0, -50, 150) }); },
  *ui_win(r, b, c) { for (const p of r.who(c)) r.all({ t: 'win', id: p.id, name: p.name }); },
  // player
  *pl_kill(r, b, c) { for (const p of r.who(c)) r.hurt(p, 1000); },
  *pl_damage(r, b, c) { const n = Math.max(0, r.n(b, 'N', c)); for (const p of r.who(c)) r.hurt(p, n); },
  *pl_heal(r, b, c) { const n = Math.max(0, r.n(b, 'N', c)); for (const p of r.who(c)) r.hurt(p, -n); },
  *pl_tp(r, b, c) {
    const part = F(b).TARGET === 'me' ? c.self : r.parts.get(F(b).TARGET); if (!part) return;
    for (const p of r.who(c)) if (!p.dead) r.teleport(p, [part.pos[0], part.pos[1] + part.size[1] / 2 + 0.2, part.pos[2]]);
  },
  *pl_launch(r, b, c) { const n = r.n(b, 'N', c); for (const p of r.who(c)) r.send(p.id, { t: 'launch', n }); },
  *pl_speed(r, b, c) { for (const p of r.who(c)) { p.speed = num(r.val(b, 'N', c), 16, 0, 200); r.send(p.id, { t: 'power', speed: p.speed }); } },
  *pl_jump(r, b, c) { for (const p of r.who(c)) { p.jump = num(r.val(b, 'N', c), 50, 0, 400); r.send(p.id, { t: 'power', jump: p.jump }); } },
  *pl_checkpoint(r, b, c) {
    const s = c.self; if (!s) return;
    for (const p of r.who(c)) { if (p.checkpoint?.id === s.id) continue; p.checkpoint = { name: s.name, id: s.id, pos: [s.pos[0], s.pos[1] + ext(s)[1] / 2 + 0.2, s.pos[2]] }; if (r.keep.has('checkpoint')) p.unsaved = true; }
  },
  *pl_shake(r, b, c) { const n = num(r.val(b, 'N', c), 5, 0, 10); for (const p of r.who(c)) r.send(p.id, { t: 'shake', n }); },
  *pl_say(r, b, c) { const text = show(r.val(b, 'TEXT', c)).slice(0, 120); for (const p of r.who(c)) r.all({ t: 'say', id: p.id, text }); },
  *pl_emote(r, b, c) { const e = pick(F(b).E, EMOTES); for (const p of r.who(c)) if (!p.dead) r.all({ t: 'emote', id: p.id, e }); },
  *so_play(r, b, c) { for (const p of r.who(c)) r.send(p.id, { t: 'sound', s: str(F(b).S, 12) }); },
  // events + control
  *ev_broadcast(r, b, c) { const m = str(F(b).MSG); r.fire('ev_msg', { player: c.player, test: h => str(F(h).MSG) === m }); yield; },
  *co_wait(r, b, c) { yield Math.max(TICK, r.n(b, 'SECS', c)); },
  *co_repeat(r, b, c) {
    for (let i = Math.round(r.n(b, 'N', c)); i > 0; i--) { if ((yield* r.run(b.inputs?.DO?.block, c)) === 'stop') return 'stop'; yield; }
  },
  *co_forever(r, b, c) { while (true) { if ((yield* r.run(b.inputs?.DO?.block, c)) === 'stop') return 'stop'; yield; } },
  *co_until(r, b, c) { while (!truthy(r.val(b, 'IF', c))) { if ((yield* r.run(b.inputs?.DO?.block, c)) === 'stop') return 'stop'; yield; } },
  *co_waituntil(r, b, c) { while (!truthy(r.val(b, 'IF', c))) yield; },
  *co_if(r, b, c) { if (truthy(r.val(b, 'IF', c))) return yield* r.run(b.inputs?.DO?.block, c); },
  *co_ifelse(r, b, c) { return yield* r.run(b.inputs?.[truthy(r.val(b, 'IF', c)) ? 'DO' : 'ELSE']?.block, c); },
  *co_stop() { return 'stop'; },
  *co_clone(r, b, c) {
    if (!c.self || r.clones >= MAX_CLONES) return;
    const s = c.self, p = r.addPart({ ...view(s), id: 'c' + r.nextId++, pos: [...s.pos], size: [...s.size], rot: [...s.rot], script: s.script });
    if (p.tool !== 'no') { p.origin = s.origin || s.id; p.tool = 'pickup'; p.hidden = false; }
    p.clone = true; r.clones++; r.added.push(p);
    r.fire('ev_clone', { player: c.player, only: p });
  },
  *co_delete(r, b, c) { if (c.self) { r.kill(c.self); return 'stop'; } },
  // variables
  *va_set(r, b, c) { r.setVar(str(F(b).VAR), r.val(b, 'V', c)); },
  *va_change(r, b, c) { const k = str(F(b).VAR); r.setVar(k, big(big(r.getVar(k)) + big(r.val(b, 'V', c)))); },
  *st_set(r, b, c) { const k = str(F(b).VAR); for (const p of r.who(c)) { p.stats.set(k, r.val(b, 'V', c)); r.changedStat(p, k); } },
  *st_change(r, b, c) { const k = str(F(b).VAR); for (const p of r.who(c)) { p.stats.set(k, big(big(p.stats.get(k)) + big(r.val(b, 'V', c)))); r.changedStat(p, k); } },
  // saving
  *sv_save(r, b, c) { for (const p of r.who(c)) r.save(p, true); },
  *sv_load(r, b, c) { for (const p of r.who(c)) r.load(p, true); },
  *sv_wipe(r, b, c) { for (const p of r.who(c)) r.wipe(p); },
  *sv_set(r, b, c) { const k = str(F(b).VAR, 24); for (const p of r.who(c)) r.setData(p, k, r.val(b, 'V', c)); },
  *sv_change(r, b, c) { const k = str(F(b).VAR, 24); for (const p of r.who(c)) r.setData(p, k, big(big(p.rec?.d[k]) + big(r.val(b, 'V', c)))); },
  *sv_gset(r, b, c) { r.setShared(str(F(b).VAR, 24), r.val(b, 'V', c)); },
  *sv_gchange(r, b, c) { const k = str(F(b).VAR, 24); r.setShared(k, big(big(r.saves.shared.d[k]) + big(r.val(b, 'V', c)))); },
};
const big = v => num(v, 0, -1e12, 1e12); // scores can get much larger than positions and sizes
const truthy = v => v === true || (typeof v === 'number' && v !== 0) || (typeof v === 'string' && v !== '' && v !== '0' && v !== 'false');
const one = (r, c) => r.who(c)[0];

const VALUES = {
  num: (r, b) => big(F(b).NUM),
  txt: (r, b) => str(F(b).TEXT),
  op_math(r, b, c) {
    const x = big(r.val(b, 'A', c)), y = big(r.val(b, 'B', c));
    const v = { '+': x + y, '-': x - y, '*': x * y, '/': y ? x / y : 0, mod: y ? ((x % y) + y) % y : 0 }[F(b).OP];
    return num(v, 0, -1e12, 1e12);
  },
  op_random(r, b, c) {
    const x = big(r.val(b, 'A', c)), y = big(r.val(b, 'B', c)), lo = Math.min(x, y), hi = Math.max(x, y);
    return Number.isInteger(x) && Number.isInteger(y) ? lo + Math.floor(Math.random() * (hi - lo + 1)) : lo + Math.random() * (hi - lo);
  },
  op_bool: (r, b) => F(b).B !== 'false',
  op_round: (r, b, c) => Math.round(big(r.val(b, 'A', c))),
  op_join: (r, b, c) => str(show(r.val(b, 'A', c)) + show(r.val(b, 'B', c))),
  op_cmp(r, b, c) {
    let x = r.val(b, 'A', c), y = r.val(b, 'B', c);
    if (x !== '' && y !== '' && !isNaN(x) && !isNaN(y)) { x = +x; y = +y; } else { x = String(x).toLowerCase(); y = String(y).toLowerCase(); }
    return F(b).OP === '<' ? x < y : F(b).OP === '>' ? x > y : x === y;
  },
  op_and: (r, b, c) => truthy(r.val(b, 'A', c)) && truthy(r.val(b, 'B', c)),
  op_or: (r, b, c) => truthy(r.val(b, 'A', c)) || truthy(r.val(b, 'B', c)),
  op_not: (r, b, c) => !truthy(r.val(b, 'A', c)),
  mo_pos: (r, b, c) => c.self ? c.self.pos[AXIS[F(b).AXIS] ?? 1] : 0,
  pl_name: (r, b, c) => one(r, c)?.name ?? '',
  pl_pos: (r, b, c) => one(r, c)?.pos[AXIS[F(b).AXIS] ?? 1] ?? 0,
  tl_aim: (r, b, c) => { const p = one(r, c); return p ? (p.aim || p.pos)[AXIS[F(b).AXIS] ?? 1] : 0; },
  tl_has: (r, b, c) => { const id = F(b).TOOL === 'me' ? c.self?.id : F(b).TOOL; return !!id && r.who(c).some(p => p.held === id); },
  pl_health: (r, b, c) => one(r, c)?.hp ?? 0,
  se_dist: (r, b, c) => { if (!c.self) return 9999; const { d } = r.nearest(c.self); return Math.min(9999, d); },
  se_touching: (r, b, c) => !!c.self && c.self.touching.size > 0,
  se_key: (r, b, c) => r.who(c).some(p => F(b).KEY === 'any' ? p.keys.size : p.keys.has(F(b).KEY)),
  se_timer: r => Math.floor(r.time * 10) / 10,
  se_count: r => r.players.size,
  va_get: (r, b) => r.getVar(str(F(b).VAR)),
  st_get: (r, b, c) => one(r, c)?.stats.get(str(F(b).VAR)) ?? 0,
  sv_get: (r, b, c) => one(r, c)?.rec?.d[str(F(b).VAR, 24)] ?? 0,
  sv_gget: (r, b) => r.saves.shared.d[str(F(b).VAR, 24)] ?? 0,
  sv_has: (r, b, c) => !!one(r, c)?.rec?.at,
};
export const SUPPORTED = [...Object.keys(STATEMENTS), ...Object.keys(VALUES)];
