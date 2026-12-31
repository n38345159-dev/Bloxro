// The Screen tab: design the text, buttons, bars and boxes players see on top of the game.
import { cleanGui } from '../shared/room.js';
import { drawGui } from './gui.js';
import { $, el, newId } from './dom.js';
import { icon } from './icons.js';
import { toast } from './me.js';

const NEW = { text: { name: 'Text', w: 30, h: 10, text: 'Hello!', font: 7 }, button: { name: 'Button', w: 22, h: 11, text: 'Click me!', color: '#18b663' }, bar: { name: 'Bar', w: 30, h: 6, text: '', color: '#ff4757', font: 4 }, box: { name: 'Box', w: 40, h: 40, text: '', color: '#1d1b3a' }, emoji: { name: 'Emoji', type: 'text', w: 12, h: 18, text: '😎', font: 11 } };
const FACE = { text: '🔤', button: '🔘', bar: '📊', box: '⬛', emoji: '😎' };
// a free spot for something new, as close to the middle as possible
const free = (gui, w, h) => { let best = null, far = 1e9; for (let y = 12; y + h <= 94; y += 2) for (let x = 4; x + w <= 96; x += 2) { const d = Math.hypot(x + w / 2 - 50, y + h / 2 - 45); if (d < far && !gui.some(g => g.type !== 'box' && x < g.x + g.w + 1 && x + w + 1 > g.x && y < g.y + g.h + 1 && y + h + 1 > g.y)) { far = d; best = { x, y }; } } return best || { x: 34 + gui.length % 6 * 4, y: 28 + gui.length % 6 * 4 }; };
export function makeScreens(app) {
  let picked = null; const box = $('gedit'), els = new Map(), G = () => app.game.gui.find(g => g.id === picked), gname = (n, not) => { let k = n, i = 2; while (app.game.gui.some(g => g !== not && g.name === k)) k = `${n} ${i++}`; return k; };
  const redo = () => { show(); app.showList(); app.showProps(); };
  for (const [t, d] of Object.entries(NEW)) { const b = el('button', '', $('gtools')); el('b', '', b, FACE[t]); el('span', '', b, d.name); b.onclick = () => { const { gui } = app.game; if (gui.length >= 100) return toast('That is a lot of screen things! 100 is the most.'); const g = cleanGui({ type: t, ...d, id: newId(), name: gname(d.name), ...free(gui, d.w, d.h) }); if (t === 'box') gui.unshift(g); else gui.push(g); picked = g.id; app.commit(); redo(); }; }
  function show() { box.replaceChildren(); els.clear(); if (app.mode !== 'screen') return; for (const g of app.game.gui) { const e = el('div', '', box); els.set(g.id, e); place(g); e.onpointerdown = ev => drag(ev, g, e, false); } }
  function place(g) { const e = els.get(g.id); if (!e) return; drawGui(e, g); e.hidden = false; e.classList.toggle('off', !g.visible); e.classList.toggle('sel', g.id === picked); e.querySelector('u')?.remove(); if (g.id === picked) { const h = el('u', '', e); h.onpointerdown = ev => drag(ev, g, e, true); } }
  function drag(ev, g, e, size) {
    ev.preventDefault(); ev.stopPropagation(); document.activeElement?.blur(); if (picked !== g.id) { const old = G(); picked = g.id; if (old) place(old); place(g); app.showList(); app.showProps(); }
    const r = box.getBoundingClientRect(), s = { ...g }, x0 = ev.clientX, y0 = ev.clientY, q = v => (app.ed.snap ? Math.round(v) : Math.round(v * 10) / 10), lim = (v, a, b) => Math.min(b, Math.max(a, v)), mid = v => (app.ed.snap && Math.abs(v - 50) < 1.6 ? 50 : v);
    const mv = m => { const dx = (m.clientX - x0) / r.width * 100, dy = (m.clientY - y0) / r.height * 100; if (size) { g.w = lim(q(s.w + dx), 2, 100); g.h = lim(q(s.h + dy), 2, 100); } else { g.x = lim(mid(q(s.x + dx) + g.w / 2) - g.w / 2, -g.w / 2, 100 - g.w / 2); g.y = lim(mid(q(s.y + dy) + g.h / 2) - g.h / 2, -g.h / 2, 100 - g.h / 2); } drawGui(e, g); e.hidden = false; e.classList.add('sel'); box.classList.toggle('midx', !size && g.x + g.w / 2 === 50); box.classList.toggle('midy', !size && g.y + g.h / 2 === 50); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); box.classList.remove('midx', 'midy'); place(g); app.commit(); app.showProps(); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  box.onpointerdown = () => { const o = G(); picked = null; if (o) place(o); app.showList(); app.showProps(); };
  function remove() { app.game.gui = app.game.gui.filter(g => g.id !== picked); picked = null; app.commit(); redo(); }
  function list(L) { L.replaceChildren(); if (!app.game.gui.length) el('p', 'tip', L, 'Nothing on the screen yet. Add some text or a button!'); for (const g of [...app.game.gui].reverse()) { const b = el('button', 'item', L); el('i', 'dot', b).style.background = g.type === 'text' ? g.textColor : g.color; el('span', '', b, g.name); b.setAttribute('aria-pressed', g.id === picked); b.onclick = () => { picked = g.id; redo(); }; } }
  // make a button do things: jumps to Code with its "when clicked" block ready
  function code(g) { const { game } = app, text = JSON.stringify([game.script, ...game.parts.map(p => p.script)]); if (!(text.includes('"gu_click"') && text.includes(`"G":"${g.id}"`))) { game.script ||= { blocks: { languageVersion: 0, blocks: [] } }; delete game.script.lua; const bs = game.script.blocks.blocks; bs.push({ type: 'gu_click', id: newId(), fields: { G: g.id }, x: 30, y: bs.reduce((m, b) => Math.max(m, b.y || 0), -270) + 300 }); app.commit(); } app.select([]); app.setMode('code'); }
  function props(P) {
    P.replaceChildren(); const g = G(); if (!g) { el('h3', '', P, 'Your screen'); el('p', 'tip', P, 'Pick something to change it. To make a button do things, go to Code and use "when button clicked" in the Screen blocks.'); return; }
    const row = (t, type, k) => { const l = el('label', 'line', P); el('span', '', l, t); const i = el(type === 'area' ? 'textarea' : 'input', type === 'checkbox' ? 'switch' : '', l); if (type === 'area') i.rows = 2; else i.type = type; if (type === 'checkbox') i.checked = g[k]; else i.value = g[k]; i.oninput = () => { g[k] = type === 'checkbox' ? i.checked : type === 'number' || type === 'range' ? +i.value || 0 : i.value; place(g); if (k !== 'text') app.showList(); }; i.onchange = () => { if (k === 'name') i.value = g.name = gname(g.name.trim().slice(0, 36) || 'Thing', g); if (type === 'number') i.value = g[k] = cleanGui(g)[k]; place(g); app.commit(); app.showList(); }; return i; };
    if (g.type === 'button') { const b = el('button', 'blue', P); b.append(icon('blocks')); el('span', '', b, 'Make it do something'); b.onclick = () => code(g); }
    row('Name', 'text', 'name').maxLength = 36; row('Text', 'area', 'text').maxLength = 200; if (g.type !== 'text') row('Color', 'color', 'color'); row('Text color', 'color', 'textColor'); const f = row('Text size', 'range', 'font'); f.min = 2; f.max = 30; if (g.type === 'bar') row('Filled', 'range', 'value'); row('Showing', 'checkbox', 'visible');
    for (const [t, k] of [['Across %', 'x'], ['Down %', 'y'], ['Wide %', 'w'], ['Tall %', 'h']]) row(t, 'number', k); const b = el('div', 'acts', P), order = d => { const { gui } = app.game, i = gui.indexOf(g); gui.splice(i, 1); if (d) gui.push(g); else gui.unshift(g); app.commit(); show(); app.showList(); };
    for (const [ic, t, fn, cls] of [['copy', 'Copy', () => { const c = { ...g, id: newId(), name: gname(g.name), x: g.x + 3, y: g.y + 3 }; app.game.gui.push(c); picked = c.id; app.commit(); redo(); }], ['next', 'To front', () => order(1)], ['back', 'To back', () => order(0)], ['trash', 'Delete', remove, 'bad']]) { const q = el('button', cls || '', b); q.append(icon(ic)); el('span', '', q, t); q.onclick = fn; }
  }
  return { show, list, props, remove, get picked() { return picked; }, clear: () => { picked = null; } };
}
