// The buddy maker: tabs with little pictures of how you would look.
import { FACES, HATS, HAIRS, SHIRTS, BACKS, EMOTES, cleanAvatar } from '../shared/room.js';
import { $, el } from './dom.js';
import { randomAvatar } from './me.js';

const PAINT = ['#ffffff', '#c9cfdd', '#8d93a5', '#4b5066', '#2b2d42', '#7a4f2c', '#b87b45', '#ff4757', '#ff7a3d', '#ffb800', '#ffe14d', '#ff5fa2', '#c48bff', '#7a4dff', '#2f5bff', '#2f9bff', '#22d3ee', '#18b663', '#6fdc4f', '#0f6b4a'], SKIN = ['#ffe0c4', '#f6d7b8', '#ffcc88', '#e0ac69', '#c68642', '#8d5a3b', '#5c3a21', '#7be07b', '#5ab0ff', '#c48bff', '#ff9ac2', '#ffd23f', '#ff7a5c', '#c9d3e2'], HAIR = ['#2b1d14', '#5a3a22', '#a8672f', '#e8b04a', '#ffe9a8', '#d9432f', '#8d93a5', '#ffffff', '#ff5fa2', '#7a4dff', '#2f9bff', '#22c98a'];
// tab: [what you can pick, its choices, which picture], then its colors
const TABS = { Skin: [null, ['skin', '', SKIN]], Face: [['face', FACES, 'head']], Hair: [['hair', HAIRS, 'head'], ['hairColor', 'Hair color', HAIR]], Hat: [['hat', HATS, 'head'], ['hatColor', 'Hat color', PAINT]], Clothes: [['top', SHIRTS, 'body'], ['shirt', 'Shirt color', PAINT], ['pants', 'Pants color', PAINT]], Back: [['back', BACKS, 'back'], ['backColor', 'Color', PAINT]] };
const NAMES = { none: 'nothing', tophat: 'top hat', wow: 'surprised' };
export function makeMaker(lobby, a, changed) {
  let tab = 'Face', run = 0; const body = $('mbody'), tabs = $('mtabs');
  const set = f => { Object.assign(a, cleanAvatar({ ...a, ...f })); lobby?.dress(a); changed(); };
  for (const t of Object.keys(TABS)) { const b = el('button', '', tabs, t); b.setAttribute('role', 'tab'); b.onclick = () => { tab = t; draw(); body.scrollTop = 0; }; }
  // the pictures come one by one, so the page never waits for them
  async function fill(k, view, tiles, me) { for (const [o, img] of tiles) { const u = await lobby.snap(cleanAvatar({ ...a, ...(view === 'back' ? { hair: 'none' } : {}), [k]: o }), view); if (me !== run) return; img.src = u; } }
  function draw() {
    const me = ++run, [opts, ...paints] = TABS[tab]; body.replaceChildren(); for (const b of tabs.children) b.setAttribute('aria-selected', b.textContent === tab);
    if (opts) { const [k, list, view] = opts, box = el('div', 'opts', body), tiles = list.map(o => { const b = el('button', '', box), i = el('img', '', b); i.alt = ''; el('span', '', b, NAMES[o] || o); b.setAttribute('aria-pressed', a[k] === o); b.onclick = () => { set({ [k]: o }); for (const c of box.children) c.setAttribute('aria-pressed', c === b); }; return [o, i]; }); if (lobby) fill(k, view, tiles, me); else for (const [, i] of tiles) i.remove(); }
    for (const [k, words, list] of paints) {
      const p = el('div', opts ? 'paint' : 'paint big', body); if (words) el('b', '', p, words); const row = el('div', '', p), mark = () => [...row.children].forEach(c => c.setAttribute('aria-pressed', c.dataset.c === a[k])), done = () => { if (opts && lobby) { const t = [...body.querySelectorAll('.opts button')].map((b, i) => [opts[1][i], b.firstChild]); fill(opts[0], opts[2], t, ++run); } };
      for (const c of list) { const b = el('button', '', row); b.dataset.c = c; b.style.background = c; b.setAttribute('aria-label', `${words || tab} ${c}`); b.onclick = () => { set({ [k]: c }); mark(); done(); }; }
      const l = el('label', 'own', row), i = el('input', '', l); l.title = 'Any color'; i.type = 'color'; i.value = a[k]; i.setAttribute('aria-label', `${words || tab}, any color`); i.oninput = () => { set({ [k]: i.value }); mark(); }; i.onchange = done; mark();
    }
  }
  for (const e of EMOTES) el('button', '', $('moves'), e).onclick = () => lobby?.emote(e);
  $('dice').onclick = () => { set(randomAvatar()); lobby?.emote('spin'); draw(); };
  return { draw };
}
