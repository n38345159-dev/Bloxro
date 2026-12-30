// The brain of Bloxro. One Room = one running copy of a game.
// It runs in the server (multiplayer) AND inside Studio (the Play button).
// Drag-and-drop scripts are *interpreted* from their block data, never turned
// into real JavaScript, so a game somebody else made can't run code on your PC.

export const TICK = 1 / 30;
export const SHAPES = ['box', 'ball', 'cylinder', 'wedge', 'spawn'];
export const MATERIALS = ['plastic', 'neon', 'glass', 'wood', 'grass', 'brick', 'ice'];
export const SKIES = ['day', 'sunset', 'night', 'space', 'candy'];
export const HATS = ['none', 'cap', 'crown', 'horns', 'cone', 'tophat', 'antenna'];
export const FACES = ['smile', 'cool', 'silly', 'wow', 'sleepy'];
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
    solid: p.solid !== false, anchored: p.anchored !== false, label: str(p.label, 80),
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
  const names = l => (Array.isArray(l) ? l : []).slice(0, 50).map(n => str(n, 24)).filter(Boolean);
  return {
    name: str(g.name, 50).trim() || 'My Game', desc: str(g.desc, 400),
    settings: { sky: pick(s.sky, SKIES), gravity: num(s.gravity, 100, 5, 400), speed: num(s.speed, 16, 0, 100), jump: num(s.jump, 50, 0, 200) },
    vars: names(g.vars), stats: names(g.stats),
    script: g.script && typeof g.script === 'object' ? g.script : null, ...bad(g),
    parts: (Array.isArray(g.parts) ? g.parts : []).slice(0, MAX_PARTS).map(cleanPart)
      .filter(p => !seen.has(p.id) && seen.add(p.id)),
    gui: (Array.isArray(g.gui) ? g.gui : []).slice(0, 100).map(cleanGui).filter(p => !seen.has('g:' + p.id) && seen.add('g:' + p.id)),
  };
}

// What a browser needs to draw a part (no scripts).
const view = ({ script, luaBad, home, vy, touching, clone, ...p }) => p;

export class Room {
  constructor(game, send) {
    this.game = cleanGame(game);
    this.send = send;
    this.players = new Map();
    this.parts = new Map();
    this.threads = [];
    this.vars = new Map(this.game.vars.map(v => [v, 0]));
    this.time = 0; this.nextId = 1; this.clones = 0;
    this.changed = new Map(); this.added = []; this.removed = [];
    this.statsDirty = false;
    this.gui = new Map(this.game.gui.map(x => [x.id, { ...x }])); // what new players see
    for (const p of this.game.parts) this.addPart(p);
    this.fire('ev_start');
  }
  addPart(p) {
    p.touching = new Set(); p.home = { pos: [...p.pos], rot: [...p.rot], size: [...p.size] }; p.vy = 0;
    this.parts.set(p.id, p);
    return p;
  }
  all(msg) { for (const id of this.players.keys()) this.send(id, msg); }

  // ---------- players ----------
  join(id, name, avatar) {
    const p = {
      id, name: cleanName(name), avatar: cleanAvatar(avatar), pos: [0, 5, 0], yaw: 0, anim: 0, hp: 100,
      speed: this.game.settings.speed, jump: this.game.settings.jump, stats: new Map(this.game.stats.map(s => [s, 0])),
      checkpoint: null, keys: new Set(), gui: new Map([...this.gui].map(([k, x]) => [k, { ...x }])), dead: 0, seq: 0, moved: true, chatAt: 0,
    };
    this.players.set(id, p);
    this.send(id, {
      t: 'welcome', id, name: this.game.name, settings: this.game.settings, statNames: this.game.stats, gui: [...p.gui.values()],
      parts: [...this.parts.values()].map(view), players: [...this.players.values()].map(q => this.pview(q)),
    });
    for (const q of this.players.values()) if (q !== p) this.send(q.id, { t: 'join', p: this.pview(p) });
    this.respawn(p);
    this.statsDirty = true;
    this.fire('ev_join', { player: p });
  }
  pview(p) { return { id: p.id, name: p.name, avatar: p.avatar, pos: p.pos, yaw: p.yaw, hp: p.hp }; }
  leave(id) {
    if (!this.players.delete(id)) return;
    for (const part of this.parts.values()) part.touching.delete(id);
    this.threads = this.threads.filter(t => t.ctx.player?.id !== id);
    this.all({ t: 'leave', id }); this.statsDirty = true;
  }
  respawn(p) {
    const spawns = [...this.parts.values()].filter(q => q.shape === 'spawn');
    const s = spawns[Math.floor(Math.random() * spawns.length)];
    const at = p.checkpoint || (s ? [s.pos[0], s.pos[1] + s.size[1] / 2 + 0.2, s.pos[2]] : [0, 6, 0]);
    p.dead = 0; p.hp = 100;
    this.all({ t: 'hp', id: p.id, hp: 100 });
    this.teleport(p, at, true);
  }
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
    } else if (m.t === 'untouch') this.parts.get(m.id)?.touching.delete(id);
    else if (m.t === 'click') {
      const part = this.parts.get(m.id);
      if (part) this.fire('ev_click', { player: p, only: part });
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
        if (['ev_touch', 'ev_click', 'ev_key', 'gu_click'].includes(type) && this.threads.some(t => t.key === key)) continue;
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
    part[field] = value;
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
    this.fall(dt);
    for (const p of this.players.values()) if (p.dead && p.dead <= this.time) this.respawn(p);
    this.flush();
  }
  fall(dt) {
    for (const a of this.parts.values()) {
      if (a.anchored) continue;
      a.vy = Math.max(-150, a.vy - 1.7 * this.game.settings.gravity * dt);
      let y = a.pos[1] + a.vy * dt;
      const bottom = a.pos[1] - a.size[1] / 2;
      for (const b of this.parts.values()) {
        if (b === a || !b.solid || b.hidden) continue;
        if (Math.abs(a.pos[0] - b.pos[0]) >= (a.size[0] + b.size[0]) / 2 || Math.abs(a.pos[2] - b.pos[2]) >= (a.size[2] + b.size[2]) / 2) continue;
        const top = b.pos[1] + b.size[1] / 2;
        if (top <= bottom + 0.3 && y - a.size[1] / 2 < top) { y = top + a.size[1] / 2; a.vy = 0; }
      }
      if (Math.abs(y - a.pos[1]) > 1e-4) this.set(a, 'pos', [a.pos[0], y, a.pos[2]]);
      if (y < -200) this.kill(a);
    }
  }
  kill(part) {
    if (!this.parts.delete(part.id)) return;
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
  // looks
  *lo_color(r, b, c) { if (c.self) r.set(c.self, 'color', color(F(b).COLOR, '#ffffff')); },
  *lo_randcolor(r, b, c) { if (c.self) r.set(c.self, 'color', '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')); },
  *lo_material(r, b, c) { if (c.self) r.set(c.self, 'material', pick(F(b).M, MATERIALS)); },
  *lo_size(r, b, c) { if (c.self) { const k = Math.max(1, r.n(b, 'N', c)) / 100; r.set(c.self, 'size', c.self.home.size.map(v => num(v * k, 1, 0.1, 2000))); } },
  *lo_show(r, b, c) { if (c.self) r.set(c.self, 'hidden', false); },
  *lo_hide(r, b, c) { if (c.self) r.set(c.self, 'hidden', true); },
  *lo_opacity(r, b, c) { if (c.self) r.set(c.self, 'opacity', num(1 - r.n(b, 'N', c) / 100, 1, 0, 1)); },
  *lo_solid(r, b, c) { if (c.self) r.set(c.self, 'solid', F(b).S !== 'ghost'); },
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
    for (const p of r.who(c)) p.checkpoint = [s.pos[0], s.pos[1] + s.size[1] / 2 + 0.2, s.pos[2]];
  },
  *pl_say(r, b, c) { const text = show(r.val(b, 'TEXT', c)).slice(0, 120); for (const p of r.who(c)) r.all({ t: 'say', id: p.id, text }); },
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
    p.clone = true; r.clones++; r.added.push(p);
    r.fire('ev_clone', { player: c.player, only: p });
  },
  *co_delete(r, b, c) { if (c.self) { r.kill(c.self); return 'stop'; } },
  // variables
  *va_set(r, b, c) { r.vars.set(str(F(b).VAR), r.val(b, 'V', c)); },
  *va_change(r, b, c) { const k = str(F(b).VAR); r.vars.set(k, num(num(r.vars.get(k)) + r.n(b, 'V', c), 0, -1e12, 1e12)); },
  *st_set(r, b, c) { for (const p of r.who(c)) p.stats.set(str(F(b).VAR), r.val(b, 'V', c)); r.statsDirty = true; },
  *st_change(r, b, c) {
    const k = str(F(b).VAR);
    for (const p of r.who(c)) p.stats.set(k, num(num(p.stats.get(k)) + r.n(b, 'V', c), 0, -1e12, 1e12));
    r.statsDirty = true;
  },
};
const truthy = v => v === true || (typeof v === 'number' && v !== 0) || (typeof v === 'string' && v !== '' && v !== '0' && v !== 'false');
const one = (r, c) => r.who(c)[0];

const VALUES = {
  num: (r, b) => num(F(b).NUM),
  txt: (r, b) => str(F(b).TEXT),
  op_math(r, b, c) {
    const x = r.n(b, 'A', c), y = r.n(b, 'B', c);
    const v = { '+': x + y, '-': x - y, '*': x * y, '/': y ? x / y : 0, mod: y ? ((x % y) + y) % y : 0 }[F(b).OP];
    return num(v, 0, -1e12, 1e12);
  },
  op_random(r, b, c) {
    const x = r.n(b, 'A', c), y = r.n(b, 'B', c), lo = Math.min(x, y), hi = Math.max(x, y);
    return Number.isInteger(x) && Number.isInteger(y) ? lo + Math.floor(Math.random() * (hi - lo + 1)) : lo + Math.random() * (hi - lo);
  },
  op_bool: (r, b) => F(b).B !== 'false',
  op_round: (r, b, c) => Math.round(r.n(b, 'A', c)),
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
  pl_health: (r, b, c) => one(r, c)?.hp ?? 0,
  se_dist: (r, b, c) => { if (!c.self) return 9999; const { d } = r.nearest(c.self); return Math.min(9999, d); },
  se_touching: (r, b, c) => !!c.self && c.self.touching.size > 0,
  se_key: (r, b, c) => r.who(c).some(p => F(b).KEY === 'any' ? p.keys.size : p.keys.has(F(b).KEY)),
  se_timer: r => Math.floor(r.time * 10) / 10,
  se_count: r => r.players.size,
  va_get: (r, b) => r.vars.get(str(F(b).VAR)) ?? 0,
  st_get: (r, b, c) => one(r, c)?.stats.get(str(F(b).VAR)) ?? 0,
};
export const SUPPORTED = [...Object.keys(STATEMENTS), ...Object.keys(VALUES)];
