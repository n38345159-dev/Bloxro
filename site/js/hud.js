// Everything drawn on top of a game: menu, chat, scores, health, tools, emotes and the game's own buttons.
import { icon, iconBtn } from './icons.js';
import { settingsPanel, settings, onChange } from './settings.js';
import { drawGui } from './gui.js';
import { play } from './sound.js';

const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.append(e); return e; };
const EMOTE = { wave: ['👋', 'Wave'], dance: ['🕺', 'Dance'], cheer: ['🙌', 'Cheer'], sit: ['🧘', 'Sit'], spin: ['🌀', 'Spin'], laugh: ['😂', 'Laugh'] };
const nice = v => (typeof v === 'number' ? (Math.round(v * 100) / 100).toLocaleString('en-US') : String(v));
const touch = () => matchMedia('(pointer: coarse)').matches;

export class Hud {
  constructor(g, { onLeave }) {
    this.g = g; this.onLeave = onLeave; this.gx = new Map(); this.muted = new Set(); this.saves = false; this.best = []; const h = this.root = el('div', 'hud', g.box);
    this.gui = Object.fromEntries(['top', 'middle', 'bottom'].map(k => [k, el('div', 'gui gui-' + k, h)]));
    this.big = el('div', 'big', h); this.board = el('div', 'board', h); const hp = this.hp = el('div', 'hp full', h); this.hpBar = el('i', '', hp); this.hpText = el('b', '', hp, '100');
    this.chat = el('div', 'chat', h); this.log = el('div', 'log', this.chat); const f = el('form', '', this.chat); this.input = el('input', '', f); this.input.placeholder = touch() ? 'Say something' : 'Press / to chat'; this.input.maxLength = 120; this.input.setAttribute('aria-label', 'Chat');
    f.onsubmit = e => { e.preventDefault(); const text = this.input.value.trim(), e2 = text.replace(/^\//, '').toLowerCase(); if (text[0] === '/' && EMOTE[e2]) this.emote(e2); else if (text) g.net.send({ t: 'chat', text }); this.input.value = ''; this.input.blur(); };
    this.input.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') this.input.blur(); }; this.input.onfocus = () => { g.letGo(); this.chat.classList.add('on'); }; this.input.onblur = () => this.chat.classList.remove('on');
    this.screen = el('div', 'screen', h); // the game's own buttons go above chat
    this.hot = el('div', 'hotbar', h); this.pill = el('div', 'pill', h); this.pill.append(icon('save'), el('span', '', null, 'Saved')); this.fps = el('div', 'fps', h); this.fps.hidden = !settings.fps; onChange((k, v) => { if (k === 'fps') this.fps.hidden = !v; }, g.stop.signal);
    if (touch()) this.pad(h);
    const bar = this.bar = el('div', 'gamebar', h); iconBtn('menu', 'Menu (Esc)', bar, () => this.menu()); this.chatBtn = iconBtn('chat', 'Show or hide chat', bar, () => this.showChat()); iconBtn('smile', 'Emotes', bar, () => { this.emotes.hidden = !this.emotes.hidden; });
    this.emotes = el('div', 'emotes', h); this.emotes.hidden = true; for (const [k, [pic, t]] of Object.entries(EMOTE)) { const b = el('button', '', this.emotes); b.type = 'button'; el('i', '', b, pic); el('span', '', b, t); b.onclick = () => { this.emote(k); this.emotes.hidden = true; b.blur(); }; }
    this.sheet = el('div', 'menu', h); this.sheet.hidden = true; this.sheet.onpointerdown = e => { if (e.target === this.sheet) this.menu(false); };
    if (g.box.clientHeight < 400 || touch()) this.showChat(false);
  }
  showChat(on = this.chat.classList.contains('closed')) { this.chat.classList.toggle('closed', !on); if (on) { this.chatBtn.classList.remove('new'); this.log.scrollTop = 1e6; } }
  emote(e) { this.g.net.send({ t: 'emote', e }); }
  pad(h) {
    const { g } = this, pad = el('div', 'pad', h), nub = el('i', '', pad), jump = iconBtn('up', 'Jump', h); jump.className = 'jumpbtn'; jump.replaceChildren(el('b', '', null, 'JUMP')); let id = null;
    const move = e => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, d = Math.max(1, Math.hypot(x, y)); g.stick = { x: x / d, y: y / d }; nub.style.transform = `translate(${x / d * 38}px,${y / d * 38}px)`; }, end = () => { id = null; g.stick = { x: 0, y: 0 }; nub.style.transform = ''; };
    pad.onpointerdown = e => { id = e.pointerId; pad.setPointerCapture(id); move(e); }; pad.onpointermove = e => { if (e.pointerId === id) move(e); }; pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = end;
    jump.onpointerdown = e => { e.preventDefault(); g.press('space'); }; jump.onpointerup = jump.onpointercancel = jump.onpointerleave = () => g.release('space');
  }
  line(name, text, id) {
    const d = el('div', '', this.log); if (name) { const b = el('button', '', d, name); b.title = 'Click to mute or unmute'; b.onclick = () => this.mute(id, name); } el('span', name ? '' : 'sys', d, text);
    while (this.log.children.length > 60) this.log.firstChild.remove(); this.log.scrollTop = 1e6; if (name && this.chat.classList.contains('closed')) this.chatBtn.classList.add('new');
  }
  mute(id, name) { if (id === this.g.id) return; const m = this.muted.has(id); if (m) this.muted.delete(id); else this.muted.add(id); this.line('', `${name} is ${m ? 'not muted anymore' : 'muted'}.`); }
  drawBoard() {
    const { g } = this, names = g.statNames || [], first = names[0], t = el('table'), h = el('tr', '', t), top = el('th', '', h), b = el('button', '', top, `Players (${g.players.size})`); b.append(icon('down')); b.title = 'Show or hide'; b.onclick = () => { this.board.classList.toggle('shut'); b.blur(); };
    for (const s of names) el('th', '', h, s);
    for (const p of [...g.players.values()].sort((a, c) => (+c.stats.get(first) || 0) - (+a.stats.get(first) || 0))) { const r = el('tr', p.id === g.id ? 'me' : '', t); el('td', '', r, p.name); for (const s of names) el('td', '', r, nice(p.stats.get(s) ?? 0)); }
    this.board.replaceChildren(t);
  }
  health(v) {
    const low = v < this.hpWas; this.hpWas = v; this.hpBar.style.width = v + '%'; this.hpText.textContent = Math.ceil(v); this.hp.classList.toggle('low', v < 35); clearTimeout(this.hpT);
    if (v < 100) { this.hp.classList.remove('full'); if (low) { this.root.classList.remove('ouch'); void this.root.offsetWidth; this.root.classList.add('ouch'); } } else this.hpT = setTimeout(() => this.hp.classList.add('full'), 1500);
  }
  drawTools() {
    const { g } = this, held = g.me?.held?.id; this.hot.replaceChildren(); this.root.classList.toggle('armed', g.tools.length > 0);
    g.tools.forEach((t, i) => { const b = el('button', '', this.hot); b.type = 'button'; el('small', '', b, i + 1); el('i', 'ti ti-' + t.shape, b).style.setProperty('--c', t.color); el('span', '', b, t.name); b.title = t.name; b.setAttribute('aria-pressed', held === t.id); b.onclick = () => { g.equip(t.id); b.blur(); }; });
  }
  setGui(v) {
    let q = this.gx.get(v.id); if (!q) { q = { g: v, e: el(v.type === 'button' ? 'button' : 'div', '', this.screen) }; this.gx.set(v.id, q); if (v.type === 'button') q.e.onclick = () => { this.g.net.send({ t: 'guiclick', id: v.id }); q.e.blur(); }; }
    Object.assign(q.g, v); drawGui(q.e, q.g);
  }
  text(at, text) { for (const k in this.gui) if (at === k || at === 'all') this.gui[k].textContent = text; }
  showBig(text, secs) { const b = this.big; b.textContent = text; b.classList.remove('show', 'bye'); void b.offsetWidth; b.classList.add('show'); clearTimeout(this.bigT); this.bigT = setTimeout(() => b.classList.replace('show', 'bye'), secs * 1000); }
  confetti() { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; for (let i = 0; i < 90; i++) { const c = el('i', 'confetti', this.root); c.style.cssText = `left:${Math.random() * 100}%;background:hsl(${Math.random() * 360} 90% 60%);animation-delay:${Math.random()}s;animation-duration:${2 + Math.random() * 2}s`; c.onanimationend = () => c.remove(); } }
  // "Saved": always when a script saved, now and then when the game does it by itself
  saved(loud, text = 'Saved') { const n = Date.now(); this.savedAt = n; if (!loud && n - (this.toldAt || 0) < 40000) return; this.toldAt = n; this.pill.lastChild.textContent = text; this.pill.classList.add('show'); clearTimeout(this.pillT); this.pillT = setTimeout(() => this.pill.classList.remove('show'), 1800); }

  // ---------- the menu ----------
  get open() { return !this.sheet.hidden; }
  menu(on = !this.open, tab = this.tab || 'settings') {
    this.sheet.hidden = !on; this.emotes.hidden = true; if (!on) return void this.g.box.focus({ preventScroll: true }); this.g.letGo();
    const { g } = this, s = this.sheet; s.replaceChildren(); const c = el('div', 'sheet', s), head = el('header', '', c); el('h2', '', head, g.name || 'Menu'); iconBtn('close', 'Close', head, () => this.menu(false));
    const side = el('div', 'side', c), go = iconBtn('play', 'Keep playing', side, () => this.menu(false), 'Keep playing'); go.className = 'go'; iconBtn('reset', 'Go back to the start or your checkpoint', side, () => { g.net.send({ t: 'fell' }); this.menu(false); }, 'Reset');
    if (this.saves) { const w = iconBtn('trash', 'Delete what the game saved for you', side, null, 'Erase my save'); w.onclick = () => { if (!w.sure) { w.sure = true; w.classList.add('red'); w.lastChild.textContent = ' Sure? Tap again'; setTimeout(() => { w.sure = false; w.classList.remove('red'); w.lastChild.textContent = ' Erase my save'; }, 3500); } else { g.net.send({ t: 'wipe' }); this.menu(false); } }; }
    if (this.onLeave) { const b = iconBtn('leave', 'Leave game', side, this.onLeave, 'Leave'); b.className = 'red'; }
    if (this.saves) el('small', '', side, this.savedAt ? 'Your progress is saved.' : 'This game saves your progress.');
    const main = el('div', 'main', c), tabs = el('div', 'tabs', main), page = el('div', 'page', main), show = k => { this.tab = k; for (const b of tabs.children) b.setAttribute('aria-selected', b.k === k); page.replaceChildren(); page.className = 'page'; this[k + 'Page'](page); };
    tabs.setAttribute('role', 'tablist'); for (const [k, i, t] of [['settings', 'gear', 'Settings'], ['players', 'people', 'Players'], ...(this.best.length ? [['best', 'trophy', 'Best ever']] : []), ['help', 'help', 'Controls']]) { const b = iconBtn(i, t, tabs, () => show(k), t); b.k = k; b.setAttribute('role', 'tab'); }
    show(this.best.length || tab !== 'best' ? tab : 'settings'); go.focus({ preventScroll: true });
  }
  settingsPage(p) { settingsPanel(p, { test: () => play('ding') }); }
  playersPage(p) { for (const q of this.g.players.values()) { const r = el('div', 'who', p); el('i', '', r).style.background = q.avatar?.shirt; el('b', '', r, q.name + (q.id === this.g.id ? ' (you)' : '')); if (q.id !== this.g.id) { const b = iconBtn('sound', '', r, () => { this.mute(q.id, q.name); say(); }), say = () => { const m = this.muted.has(q.id); b.replaceChildren(icon(m ? 'mute' : 'sound'), m ? ' Muted' : ' Mute'); b.setAttribute('aria-pressed', m); }; say(); } } }
  bestPage(p) {
    const seg = el('div', 'seg', p); this.bestBox = el('ol', 'best', p); const ask = k => { this.bestOf = k; for (const b of seg.children) b.setAttribute('aria-pressed', b.textContent === k); this.bestBox.replaceChildren(el('small', '', null, 'Loading...')); clearTimeout(this.askT); const wait = Math.max(0, 450 - (Date.now() - (this.askedAt || 0))); this.askT = setTimeout(() => { this.askedAt = Date.now(); this.g.net.send({ t: 'top', stat: k }); }, wait); };
    for (const k of this.best) { const b = el('button', '', seg, k); b.type = 'button'; b.onclick = () => ask(k); } if (this.best.length < 2) seg.hidden = true; ask(this.best.includes(this.bestOf) ? this.bestOf : this.best[0]);
  }
  top({ stat, list }) { if (!this.bestBox || stat !== this.bestOf) return; this.bestBox.replaceChildren(); if (!list.length) el('small', '', this.bestBox, 'Nobody is on the list yet. Be the first!'); for (const [n, v] of list) { const l = el('li', '', this.bestBox); el('b', '', l, n); el('span', '', l, nice(v)); } }
  helpPage(p) {
    const rows = touch() ? [['Left circle', 'Walk'], ['JUMP', 'Jump'], ['Drag the screen', 'Look around'], ['Pinch', 'Zoom in and out'], ['Tap', 'Click things and use your tool']] : [['W A S D', 'Walk'], ['Space', 'Jump'], ['Drag the mouse', 'Look around'], ['← →', 'Turn the camera'], ['Scroll', 'Zoom in and out'], ['Click', 'Click things and use your tool'], ['1 - 9', 'Hold a tool'], ['/', 'Chat'], ['.', 'Emotes'], ['Esc', 'This menu']];
    const t = el('dl', 'keys', p); for (const [k, v] of rows) { const d = el('dt', '', t); if (/ /.test(k) && k.length < 8 && !k.includes('-')) for (const q of k.split(' ')) el('kbd', '', d, q); else el('kbd', '', d, k); el('dd', '', t, v); }
  }
  dispose() { for (const t of [this.bigT, this.hpT, this.pillT, this.askT]) clearTimeout(t); }
}
