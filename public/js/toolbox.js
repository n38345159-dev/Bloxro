// Studio's toolbox: ready-made things. Tap one to add it, or drag it into the world.
import { PREFABS } from '../shared/kit.js';
import { $, el, load, keep } from './dom.js';
import { icon } from './icons.js';

const CATS = [['', 'All'], ['shape', 'Shapes'], ['code', 'With code'], ['thing', 'Things'], ['tool', 'Tools'], ['mine', 'My stuff']];
export const stuff = () => load('stuff', []);
export function makeToolbox(app) {
  let cat = ''; const find = $('find'), cats = $('cats'), box = $('tiles');
  for (const [k, t] of CATS) el('button', '', cats, t).onclick = () => { cat = k; find.value = ''; draw(); box.scrollTop = 0; };
  find.oninput = () => { cat = ''; draw(); };
  function tile(item, parent) {
    const b = el('button', 'tile', parent), i = el('img', '', b); i.alt = ''; i.draggable = false; i.loading = 'lazy'; i.src = item.pic || `img/kit/${item.key}.webp`; i.onerror = () => i.replaceWith(icon('cube')); el('span', '', b, item.label); b.title = item.label;
    if (item.cat === 'code' || item.cat === 'tool' || item.code) { const c = icon('blocks', 'has'); b.append(c); }
    if (item.cat === 'mine') { const x = el('i', 'del', b); x.append(icon('close')); x.title = 'Throw away'; x.onpointerdown = e => e.stopPropagation(); x.onclick = e => { e.stopPropagation(); if (confirm(`Throw away "${item.label}"?`)) { keep('stuff', stuff().filter(s => s.at !== item.at)); draw(); } }; }
    let dragged = false; b.onclick = () => { if (!dragged) app.addItem(item); };
    // with a mouse you can drag it to where you want it
    b.onpointerdown = e => {
      dragged = false; if (e.pointerType !== 'mouse' || e.button) return; const x = e.clientX, y = e.clientY; let ghost;
      const move = m => { if (!dragged) { if (Math.hypot(m.clientX - x, m.clientY - y) < 7) return; dragged = true; ghost = i.cloneNode(); ghost.className = 'ghost'; document.body.append(ghost); } const inside = app.carry(item, m); ghost.hidden = inside; ghost.style.translate = `${m.clientX - 45}px ${m.clientY - 34}px`; };
      const up = m => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); ghost?.remove(); if (dragged) app.carryEnd(m.type === 'pointerup' && m); }; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    };
  }
  function draw() {
    [...cats.children].forEach((b, i) => b.setAttribute('aria-pressed', !find.value && CATS[i][0] === cat)); box.replaceChildren(); const q = find.value.trim().toLowerCase(), mine = stuff().map(s => ({ ...s, label: s.name, cat: 'mine', make: () => s.parts, code: JSON.stringify(s.parts).includes('"blocks"') })), all = [...PREFABS, ...mine];
    if (q) { const got = all.filter(f => `${f.label} ${f.words || ''} ${f.cat}`.toLowerCase().includes(q)); const g = el('div', 'grid', box); for (const f of got) tile(f, g); if (!got.length) el('p', '', box, `Nothing called "${q}". Build it yourself and save it to My stuff!`); return; }
    for (const [k, t] of CATS.slice(1)) { if (cat && cat !== k) continue; const l = all.filter(f => f.cat === k); if (!l.length && k !== cat) continue; if (!cat) el('h4', '', box, t); const g = el('div', 'grid', box); for (const f of l) tile(f, g); if (!l.length) el('p', '', box, 'Nothing here yet. Pick something you built, open the ⋯ menu and choose "Save to My stuff". Then you can use it in all your games!'); }
  }
  draw(); return { draw, show: k => { cat = k; find.value = ''; draw(); } };
}
