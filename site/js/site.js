// The home page: your buddy's island, the games, and everything about each game.
import { $, el, load as recall, keep } from './dom.js';
import { icon, paintIcons } from './icons.js';
import { settingsPanel } from './settings.js';
import { play as noise } from './sound.js';
import { STATIC, api, getName, setName, getAvatar, setAvatar, toast } from './me.js';
paintIcons();
const app = window.bloxroApp, ago = t => { const m = (Date.now() - t) / 60000, n = (v, w) => `${Math.round(v)} ${w}${Math.round(v) === 1 ? '' : 's'} ago`; return m < 2 ? 'just now' : m < 60 ? n(m, 'minute') : m < 1440 ? n(m / 60, 'hour') : n(m / 1440, 'day'); }, num = v => (typeof v === 'number' ? Math.round(v * 100) / 100 : v).toLocaleString();
const link = g => 'play.html?id=' + encodeURIComponent(g.id), fact = (box, ic, words, cls) => { const s = el('span', cls || '', box); s.append(icon(ic)); s.append(' ' + words); return s; }, many = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
let games = [];

// ---------- all the games ----------
const FILTERS = [['All', () => true], ['Remembers you', g => g.saves], ['Liked', g => g.liked], ['My games', g => g.mine]]; let filter = FILTERS[0];
for (const f of FILTERS) { const b = el('button', '', $('filters'), f[0]); b.setAttribute('aria-pressed', f === filter); b.onclick = () => { filter = f; for (const c of $('filters').children) c.setAttribute('aria-pressed', c === b); draw(); }; }
const EMPTY = { Liked: 'Nothing here yet. Press the heart on a game you like!', 'My games': 'Nothing here yet. Make a game in Bloxro Studio and press Publish!' };
function draw() {
  const q = $('search').value.trim().toLowerCase(), list = games.filter(g => filter[1](g) && `${g.name} ${g.author} ${g.desc}`.toLowerCase().includes(q)); $('games').replaceChildren();
  if (!list.length) el('p', '', $('games'), q ? 'No games found. Maybe YOU should make it!' : EMPTY[filter[0]] || 'No games yet.');
  for (const g of list) {
    const c = el('article', 'card', $('games')), p = el('button', 'pic', c), im = el('img', '', p); p.setAttribute('aria-label', `About ${g.name}`); p.onclick = () => open(g); im.src = g.thumb; im.alt = ''; im.loading = 'lazy'; if (g.online) el('span', 'live', p, `${g.online} playing`); if (g.saves) { const s = el('span', 'keeps', p); s.append(icon('save')); s.title = 'Remembers your progress'; }
    const i = el('div', 'info', c); el('h3', '', i, g.name); el('small', '', i, `by ${g.author}`); const f = el('div', 'facts', i); fact(f, g.liked ? 'hearted' : 'heart', num(g.likes), g.liked ? 'love' : ''); fact(f, 'eye', num(g.visits));
    const go = el('a', 'btn go', c); go.append(icon('play')); go.href = link(g); go.title = 'Play'; go.setAttribute('aria-label', 'Play ' + g.name);
  }
}
async function load() {
  try { games = await api('games'); } catch (e) { return toast(e.message); }
  games.sort((a, b) => b.online - a.online || b.likes - a.likes || b.visits - a.visits || b.updated - a.updated); draw(); again(); const h = /^#game=(.+)/.exec(location.hash); if (h && !$('gameDlg').open) { const g = games.find(q => q.id === decodeURIComponent(h[1])); if (g) open(g); }
}

// ---------- the last games you played ----------
let shown = '';
async function again() {
  const l = recall('recent', []).map(([id, at]) => [games.find(g => g.id === id), at]).filter(x => x[0]).slice(0, 4); $('again').hidden = !l.length; const top = l[0]?.[0] || games[0]; if (top) { $('heroGo').href = link(top); $('heroGo').lastElementChild.textContent = l.length ? `Play ${top.name}` : 'Play'; if (!l.length) $('heroGo').href = '#play'; }
  const sig = l.map(x => x[0].id + x[0].thumb).join(); if (sig === shown) return; shown = sig; $('recent').replaceChildren();
  for (const [g, at] of l) {
    const a = el('a', 'again', $('recent')), i = el('img', '', a), t = el('div', '', a); a.href = link(g); i.src = g.thumb; i.alt = ''; el('b', '', t, g.name); const s = el('small', '', t, `Played ${ago(at)}`); a.append(icon('play'));
    if (g.saves) api(`games/${g.id}/save`).then(r => { if (r.scores.length) s.textContent = r.scores.slice(0, 3).map(([k, v]) => `${k} ${num(v)}`).join(' · '); else if (r.at) s.textContent = 'Your progress is saved'; }).catch(() => {});
  }
}

// ---------- one game's page ----------
let now = null; const D = $('gameDlg');
function open(g) {
  now = g; $('gImg').src = g.thumb; $('gName').textContent = g.name; $('gBy').textContent = `by ${g.author}`; $('gDesc').textContent = g.desc || 'Jump in and play!'; buttons(); $('gSide').replaceChildren(); if (g.saves) side(g); if (!D.open) { D.showModal(); if (!location.hash.startsWith('#game=')) history.pushState({ on: 1 }, '', '#game=' + encodeURIComponent(g.id)); } D.scrollTop = 0;
}
function buttons() {
  const g = now, F = $('gFacts'), B = $('gBtns'); F.replaceChildren(); B.replaceChildren(); if (g.online) fact(F, 'people', `${g.online} playing now`); fact(F, 'eye', many(g.visits, 'visit')); fact(F, 'heart', many(g.likes, 'like')); if (g.saves) fact(F, 'save', 'Remembers you');
  const btn = (ic, words, f, cls = '', title) => { const b = el(typeof f === 'string' ? 'a' : 'button', (typeof f === 'string' ? 'btn ' : '') + cls, B); b.append(icon(ic)); if (words) b.append(words); if (title) { b.title = title; b.setAttribute('aria-label', title); } if (typeof f === 'string') b.href = f; else b.onclick = f; return b; };
  btn('play', 'Play', link(g), 'go'); btn(g.liked ? 'hearted' : 'heart', '', async () => { try { Object.assign(g, await api(`games/${g.id}/like`, 'POST')); if (g.liked) noise('pop'); buttons(); draw(); } catch (e) { toast(e.message); } }, g.liked ? 'on' : '', g.liked ? 'Stop liking it' : 'Like it');
  if (!app && (g.starter || g.mine)) btn('wand', g.mine ? 'Change it' : 'Make my own version', 'studio.html?remix=' + encodeURIComponent(g.id));
  if (g.mine) btn('trash', '', async () => { if (!confirm(`Delete "${g.name}" forever? Everybody's saved progress in it goes too.`)) return; try { await api('games/' + g.id, 'DELETE'); D.close(); load(); } catch (e) { toast(e.message); } }, '', 'Delete my game');
}
// your save, and the best players ever
async function side(g) {
  let r; try { r = await api(`games/${g.id}/save`); } catch { return; } if (now !== g) return; const S = $('gSide'); S.replaceChildren(); const panel = (ic, words) => { const p = el('div', 'panel', S), h = el('h3', '', p); h.append(icon(ic), words); return p; };
  const mine = panel('save', 'Your progress'), table = (p, rows) => { const t = el('table', '', p); for (const [a, b] of rows) { const tr = el('tr', '', t), td = el('td', '', tr); if (typeof a === 'string') td.textContent = a; else td.append(...a); el('td', '', tr, b); } return t; };
  if (!r.at) el('small', '', mine, 'Nothing yet. This game saves by itself while you play.'); else { table(mine, r.scores.map(([k, v]) => [k, num(v)])); el('small', '', mine, `Saved ${ago(r.at)}`); const b = el('button', '', mine); b.append(icon('reset'), 'Start over'); b.onclick = async () => { if (!confirm(`Erase your progress in "${g.name}"? You can't undo this.`)) return; try { await api(`games/${g.id}/save`, 'DELETE'); shown = ''; again(); side(g); toast('Erased. You start fresh next time!'); } catch (e) { toast(e.message); } }; }
  if (!r.best.length || STATIC) return; const top = panel('trophy', 'Best players ever'), seg = r.best.length > 1 ? el('div', 'seg', top) : null; let list; const show = i => { list?.remove(); list = table(top, r.best[i][1].slice(0, 5).map(([n, v], k) => { const m = el('span', 'place', null, ['🥇', '🥈', '🥉'][k] || `${k + 1}.`); return [[m, n], num(v)]; })); [...(seg?.children || [])].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }; r.best.forEach(([k], i) => { if (seg) el('button', '', seg, k).onclick = () => show(i); }); show(0);
}
// the back button closes things too
const leave = () => { if (history.state?.on) history.back(); else history.replaceState(null, '', location.pathname + location.search); };
D.addEventListener('close', () => { now = null; if (location.hash.startsWith('#game=')) leave(); }); addEventListener('popstate', () => { if (D.open && !location.hash.startsWith('#game=')) D.close(); });
for (const d of document.querySelectorAll('dialog')) { for (const b of d.querySelectorAll('.shut')) b.onclick = () => d.close(); let out = false; d.addEventListener('pointerdown', e => { const r = d.getBoundingClientRect(); out = e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); }); d.addEventListener('click', e => { if (out && e.target === d) d.close(); }); }
$('gear').onclick = () => { settingsPanel($('setBox'), { test: () => noise('coin') }); $('setDlg').showModal(); };
$('search').oninput = draw; load(); setInterval(() => { if (!document.hidden && !D.open) load(); }, 15000);

// ---------- downloads and friends ----------
if (app) { document.querySelectorAll('.web').forEach(e => { e.hidden = true; }); $('joinForm').hidden = false; $('joinForm').onsubmit = async e => { e.preventDefault(); const r = await app.join($('addr').value); if (r) toast(r); }; $('home').onclick = () => app.join(''); }
if (STATIC) { $('solo').hidden = false; document.querySelector('.online').hidden = $('lan').hidden = true; }
api('info').then(i => { $('ver').textContent = 'v' + i.version; $('dlPlayer').href = i.downloads.player; $('dlStudio').href = i.downloads.studio; const here = !/^(localhost|127\.)/.test(location.hostname); for (const u of here ? [location.origin] : i.lan) el('code', '', $('lan'), u); if (!$('lan').children.length) $('lan').textContent = 'Connect to wifi first, then your address shows up here.'; }).catch(() => {});

// ---------- your buddy ----------
const me = getAvatar(), who = () => { $('whoName').textContent = $('hi').textContent = getName(); }; who(); $('name').value = getName(); $('whoPic').src = recall('face', '') || 'img/icon.svg'; $('name').onchange = e => { if (e.target.value.trim()) setName(e.target.value.trim()); e.target.value = getName(); who(); }; $('name').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
let lobby = null, faceT; try { const { Lobby } = await import('./lobby.js'); lobby = new Lobby($('stage'), me); $('stage').setAttribute('aria-hidden', 'true'); } catch (e) { console.error('No 3D here:', e); }
const face = async () => { if (!lobby) return; const u = await lobby.snap(me, 'head', 96); keep('face', u); $('whoPic').src = u; }; face();
const { makeMaker } = await import('./maker.js'), maker = makeMaker(lobby, me, () => { setAvatar(me); clearTimeout(faceT); faceT = setTimeout(face, 300); });
function making(on) { if ($('maker').hidden === !on) return; $('hero').classList.toggle('making', on); $('maker').hidden = !on; $('hello').hidden = on; lobby?.zoom(on); if (on) { maker.draw(); scrollTo({ top: 0 }); } else if (location.hash === '#buddy') leave(); }
const hash = () => making(location.hash === '#buddy'); $('dress').onclick = $('who').onclick = () => { if (location.hash !== '#buddy') history.pushState({ on: 1 }, '', '#buddy'); making(true); }; $('done').onclick = () => { making(false); lobby?.emote('cheer'); }; addEventListener('popstate', hash); hash();
