// The panel where you change what you picked: colour, material, size, how it acts...
import { MATERIALS, SKIES, WEATHER, EFFECTS, LOOKS } from '../shared/room.js';
import { swatch } from './materials.js';
import { skyColors } from './sky.js';
import { $, el } from './dom.js';
import { icon } from './icons.js';

const PAINTS = ['#ffffff', '#c9d1de', '#8d95a8', '#4a5068', '#1d1b3a', '#7a4f2c', '#b87b45', '#ff4757', '#ff7a3d', '#ffb800', '#ffd23f', '#ffcc88', '#ff5fa2', '#c48bff', '#18b663', '#3ddc84', '#63cf52', '#22d3ee', '#2f9bff', '#2f5bff', '#7a4dff'];
const FX = { none: ['✕', 'No effect'], sparkles: ['✨', 'Sparkles'], fire: ['🔥', 'Fire'], smoke: ['💨', 'Smoke'], hearts: ['💖', 'Hearts'], bubbles: ['🫧', 'Bubbles'], magic: ['🔮', 'Magic'] };
const WHO = { friend: ['🙂', 'Friend'], zombie: ['🧟', 'Zombie'], robot: ['🤖', 'Robot'], king: ['👑', 'King'], wizard: ['🧙', 'Wizard'], chef: ['🧑‍🍳', 'Chef'], cat: ['🐱', 'Cat'], devil: ['😈', 'Devil'] };
const RAIN = { none: ['☀️', 'Clear'], rain: ['🌧️', 'Rain'], snow: ['❄️', 'Snow'], leaves: ['🍂', 'Leaves'], petals: ['🌸', 'Petals'], fireflies: ['✨', 'Fireflies'], embers: ['🌋', 'Embers'] };
const cap = s => s[0].toUpperCase() + s.slice(1), pics = {}, pic = k => (pics[k] ||= swatch(k, { glass: '#7fd4ff', grass: '#5ecb4f', wood: '#b87b45', brick: '#d9694f', ice: '#8ee3ff', metal: '#b9c4d6', stone: '#a7adba', sand: '#f0d596', snow: '#ffffff', water: '#3da5ff', lava: '#ff6a2b', neon: '#ff5fa2', cloth: '#c48bff', tiles: '#e9edf5' }[k] || '#2f9bff', 44).toDataURL());

export function makeProps(app) {
  const P = $('props'), open = { looks: true, act: true, place: !matchMedia('(max-width: 620px)').matches };
  const sect = (title, key) => { const d = el('details', 'sect', P); d.open = open[key]; d.ontoggle = () => { open[key] = d.open; }; el('summary', '', d, title); return el('div', 'inner', d); };
  const row = (box, words) => { const l = el('label', 'line', box); el('span', '', l, words); return l; };
  const input = (box, words, type, v, f, more) => { const i = el('input', type === 'checkbox' ? 'switch' : '', words ? row(box, words) : box); i.type = type; if (type === 'checkbox') i.checked = v; else i.value = v; Object.assign(i, more); i.oninput = () => f(type === 'checkbox' ? i.checked : type === 'number' || type === 'range' ? +i.value || 0 : i.value); i.onchange = app.commit; return i; };
  const slide = (box, words, v, min, max, unit, f) => { const l = row(box, words); l.classList.add('slide'); const i = el('input', '', l), o = el('output', '', l); i.type = 'range'; i.min = min; i.max = max; i.value = v; o.textContent = Math.round(v) + unit; i.oninput = () => { o.textContent = i.value + unit; f(+i.value); }; i.onchange = app.commit; return i; };
  const chips = (box, map, v, f, cls = 'chips') => { const g = el('div', cls, box); for (const [k, [face, words]] of Object.entries(map)) { const b = el('button', '', g, face); b.title = words; b.setAttribute('aria-label', words); b.setAttribute('aria-pressed', k === v); b.onclick = () => { f(k); for (const q of g.children) q.setAttribute('aria-pressed', q === b); app.commit(); }; } return g; };
  const btn = (box, ic, words, f, cls = '') => { const b = el('button', cls, box); b.append(icon(ic)); el('span', '', b, words); b.onclick = f; return b; };

  function draw() {
    const at = P.scrollTop; P.replaceChildren(); const l = app.picked(); if (l.length) things(l); else world(); P.scrollTop = at;
  }
  function world() {
    const g = app.game, s = g.settings; el('h3', '', P, 'Whole game'); btn(P, 'blocks', 'Code the whole game', () => app.setMode('code'), 'blue');
    const k = btn(P, 'save', g.save.length ? 'Saving is on' : 'Set up saving', app.saving, 'savebtn' + (g.save.length ? ' on' : '')); if (g.save.length) el('small', '', k, `${g.save.length} thing${g.save.length > 1 ? 's' : ''}`);
    const look = sect('Sky and weather', 'looks'), skies = el('div', 'skies', look); for (const q of SKIES) { const b = el('button', '', skies), [a, m, c] = skyColors(q); b.style.background = `linear-gradient(${a}, ${m} 62%, ${c} 64%)`; el('span', '', b, cap(q)); b.setAttribute('aria-pressed', q === s.sky); b.onclick = () => { s.sky = q; app.ed.world.setSky(q); app.commit(); for (const x of skies.children) x.setAttribute('aria-pressed', x === b); }; }
    chips(look, Object.fromEntries(WEATHER.map(w => [w, RAIN[w]])), s.weather, v => { s.weather = v; app.ed.world.setWeather(v); });
    const act = sect('How players move', 'act'); for (const [q, words, min, max, unit] of [['speed', 'Walk speed', 4, 60, ''], ['jump', 'Jump power', 0, 150, ''], ['gravity', 'Gravity', 10, 200, '%']]) slide(act, words, s[q], min, max, unit, v => { s[q] = v; });
    el('p', 'tip', P, 'Tap something in the world to change it. Tap it again to pick just one piece.');
  }
  function things(l) {
    const p = l[0], one = l.length === 1, group = !one && p.group && l.every(q => q.group === p.group) && app.game.parts.filter(q => q.group === p.group).length === l.length ? p.group : null, same = k => l.every(q => JSON.stringify(q[k]) === JSON.stringify(p[k])), set = (k, v) => { app.set(l, { [k]: v }); if (k === 'color' || k === 'tool') app.showList(); }, all = f => l.every(f);
    const head = el('div', 'who', P), ni = el('input', '', head); ni.setAttribute('aria-label', 'Name'); ni.maxLength = 36; if (one || group) { ni.value = group || p.name; ni.onchange = () => { ni.value = group ? app.renameGroup(group, ni.value) : app.rename(p, ni.value); }; } else { ni.value = `${l.length} things`; ni.disabled = true; } if (group) el('small', '', head, `${l.length} pieces`);
    const coded = l.find(q => q.script); btn(P, 'blocks', one ? (coded ? 'Change its code' : 'Give it code') : `Code "${(coded || p).name}"`, () => app.setMode('code'), 'blue');
    const look = sect('Looks', 'looks'), paints = el('div', 'paints', look); const paint = c => { set('color', c); for (const b of paints.children) b.setAttribute('aria-pressed', b.dataset.c === c); };
    for (const c of PAINTS) { const b = el('button', '', paints); b.dataset.c = c; b.style.background = c; b.setAttribute('aria-label', 'Colour ' + c); b.setAttribute('aria-pressed', same('color') && p.color === c); b.onclick = () => { paint(c); own.value = c; app.commit(); }; } const wrap = el('label', 'own', paints), own = el('input', '', wrap); own.type = 'color'; own.value = p.color; own.setAttribute('aria-label', 'Pick any colour'); own.oninput = () => paint(own.value); own.onchange = app.commit;
    if (l.some(q => !['spawn', 'npc'].includes(q.shape))) { const g = el('div', 'mats', look); for (const m of MATERIALS) { const b = el('button', '', g); b.style.backgroundImage = `url(${pic(m)})`; el('span', '', b, cap(m)); b.setAttribute('aria-pressed', same('material') && p.material === m); b.onclick = () => { set('material', m); for (const x of g.children) x.setAttribute('aria-pressed', x === b); app.commit(); }; } }
    if (all(q => q.shape === 'npc')) chips(look, WHO, same('look') ? p.look || LOOKS[0] : '', v => set('look', v));
    chips(look, Object.fromEntries(EFFECTS.map(k => [k, FX[k]])), same('fx') ? p.fx : '', v => set('fx', v)); if (!all(q => q.shape === 'npc')) slide(look, 'See-through', 100 - p.opacity * 100, 0, 100, '%', v => set('opacity', 1 - v / 100)); slide(look, 'Lamp', p.light || 0, 0, 60, '', v => set('light', v)); if (one) input(look, 'Sign above', 'text', p.label, v => set('label', v), { maxLength: 80, placeholder: 'words float above it' });
    const act = sect('How it acts', 'act'); if (all(q => q.tool === 'no')) input(act, 'Solid (can stand on it)', 'checkbox', same('solid') && p.solid, v => set('solid', v)); input(act, 'Falls down', 'checkbox', same('anchored') && !p.anchored, v => set('anchored', !v));
    if (one) { const t = el('div', 'line tall', act); el('span', '', t, 'Can players hold it?'); const g = el('div', 'seg', t); for (const [k, words] of [['no', 'No'], ['pickup', 'Pick it up'], ['start', 'Start with it']]) { const b = el('button', '', g, words); b.setAttribute('aria-pressed', p.tool === k); b.onclick = () => { set('tool', k); app.commit(); draw(); }; } }
    const place = sect('Place and size', 'place'); if (one) for (const [k, words] of [['pos', 'Place'], ['size', 'Size'], ['rot', 'Turned']]) { const w = el('div', 'xyz', row(place, words)); p[k].forEach((v, i) => { const n = el('input', '', w); n.type = 'number'; n.step = k === 'rot' ? 15 : 0.5; n.value = v; n.setAttribute('aria-label', `${words} ${'xyz'[i]}`); n.oninput = () => { const a = [...p[k]]; a[i] = k === 'size' ? Math.min(2000, Math.max(0.1, +n.value || 0.1)) : +n.value || 0; app.set(l, { [k]: a }); app.ed.attach(); }; n.onchange = app.commit; }); }
    const b1 = el('div', 'acts', place); btn(b1, 'drop', 'Put on the ground', () => app.act('drop')); btn(b1, 'rotate', 'Quarter turn', () => app.act('quarter'));
    const b2 = el('div', 'acts', P); btn(b2, 'copy', 'Copy', app.dup); if (!one) btn(b2, 'group', group ? 'Take apart' : 'Stick together', group ? app.ungroup : app.group); btn(b2, 'heart', 'Save to My stuff', app.saveStuff); btn(b2, 'trash', 'Delete', app.remove, 'bad');
  }
  return { draw };
}
