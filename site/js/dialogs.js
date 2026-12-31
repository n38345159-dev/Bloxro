// Studio's pop-ups: your games, saving, settings, help and publishing.
import { saveable } from '../shared/room.js';
import { TEMPLATES } from '../shared/templates.js';
import { $, el, load, keep } from './dom.js';
import { icon } from './icons.js';
import { settingsPanel } from './settings.js';
import { dropSaves, peekSaves, ME } from './saves.js';
import { play } from './sound.js';
import { STATIC, api, getName, setName, toast } from './me.js';

const TIP = { baseplate: 'Start with an empty world', obby: 'Jump over lava to the finish', factory: 'Earn, buy machines, get rich', coins: 'Collect before time runs out', zombies: 'Stay alive at night', fling: 'Bonk friends off pancakes', arena: 'Swords, blasters and targets', shop: 'Click, buy, get faster', hangout: 'A party island' };
const ago = t => { const m = (Date.now() - t) / 60000; return m < 2 ? 'just now' : m < 60 ? `${Math.round(m)} minutes ago` : m < 1440 ? `${Math.round(m / 60)} hour${m < 90 ? '' : 's'} ago` : `${Math.round(m / 1440)} day${m < 2160 ? '' : 's'} ago`; };
export function makeDialogs(app) {
  for (const d of document.querySelectorAll('dialog')) { for (const b of d.querySelectorAll('.shut')) b.onclick = () => d.close(); let out = false; d.addEventListener('pointerdown', e => { const r = d.getBoundingClientRect(); out = e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); }); d.addEventListener('click', e => { if (out && e.target === d) d.close(); }); } // a tap outside closes it
  // ---------- ask for a name ----------
  const ask = (title, start = '', max = 24) => new Promise(ok => { const d = $('askDlg'), i = $('askI'); $('askT').textContent = title; i.value = start; i.maxLength = max; d.returnValue = ''; d.showModal(); i.select(); d.onclose = () => ok(d.returnValue === 'ok' ? i.value.trim() : ''); });
  // ---------- my games ----------
  for (const [id, t] of Object.entries(TEMPLATES)) { const b = el('button', 'pick', $('templates')), i = el('img', '', b); i.src = `img/${id}.jpg`; i.alt = ''; i.loading = 'lazy'; i.onerror = () => { i.onerror = null; i.src = 'img/blank.svg'; }; el('b', '', b, t.title); el('small', '', b, TIP[id] || ''); b.onclick = () => { app.openGame(t.make()); $('openDlg').close(); }; }
  function games() {
    app.save(true); const L = $('projects'), all = Object.entries(load('projects', {})).sort((a, b) => b[1].updated - a[1].updated); L.replaceChildren(); $('mineT').hidden = !all.length;
    if (all.length > 1) $('newT').before($('mineT'), L); else $('templates').after($('mineT'), L); // your own games come first once you have some
    for (const [id, p] of all) {
      const now = id === app.project?.id, r = el('div', 'proj', L), b = el('button', 'pick', r), i = el('img', '', b); i.alt = ''; i.src = p.pic || 'img/blank.svg'; el('b', '', b, p.game.name); el('small', '', b, now ? 'Open now' : `Changed ${ago(p.updated)}`); if (now) b.classList.add('on'); b.onclick = () => { if (!now) app.openGame(p.game, p); $('openDlg').close(); };
      const more = el('div', 'mini', r); const mk = (ic, words, f) => { const q = el('button', '', more); q.append(icon(ic)); q.title = words; q.setAttribute('aria-label', `${words} ${p.game.name}`); q.onclick = f; }; mk('copy', 'Copy', () => { app.openGame({ ...p.game, name: (p.game.name + ' copy').slice(0, 50) }); $('openDlg').close(); }); if (!now) mk('trash', 'Delete', () => { if (!confirm(`Delete "${p.game.name}" from this computer?`)) return; const a = load('projects', {}); delete a[id]; keep('projects', a); dropSaves('test', id); r.remove(); });
    }
    $('openDlg').showModal();
  }
  $('saveFile').onclick = () => { const { game } = app, a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(game)], { type: 'application/json' })); a.download = (game.name.replace(/[^\w -]/g, '').trim() || 'game') + '.bloxro'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('loadFile').onclick = () => $('file').click(); $('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const g = JSON.parse(await f.text()); if (!Array.isArray(g.parts)) throw 0; app.openGame(g); $('openDlg').close(); } catch { toast("That file isn't a Bloxro game."); } };
  // ---------- saving: what the game remembers about its players ----------
  const WORDS = { stat: ['trophy', 'Their score'], checkpoint: ['star', 'Where they got to'], tools: ['wand', 'The tools they have'], var: ['people', 'Shared by everyone'] };
  function saving() {
    const g = app.game, L = $('saveList'); L.replaceChildren(); const list = saveable(g);
    for (const k of list) { const [kind, name] = [k.split(':')[0], k.slice(k.indexOf(':') + 1)], [ic, words] = WORDS[kind], l = el('label', 'remember', L), i = el('input', 'switch', l); i.type = 'checkbox'; i.checked = g.save.includes(k); l.prepend(icon(ic)); const t = el('span', '', null); el('b', '', t, kind === 'stat' || kind === 'var' ? name : kind === 'tools' ? 'Tools' : 'Checkpoint'); el('small', '', t, words); i.before(t); i.onchange = () => { g.save = i.checked ? [...g.save, k] : g.save.filter(x => x !== k); app.commit(); note(); app.showProps(); }; }
    const note = () => { const own = g.data.length ? ` Your code also saves: ${g.data.join(', ')}.` : ''; $('saveNote').textContent = (g.save.length ? 'Players keep these when they leave and come back later.' : 'Nothing is remembered yet: everyone starts from zero each time.') + own; }; note(); const s = peekSaves('test', app.project.id); $('saveWipe').hidden = !s.players.size && !Object.keys(s.shared.v).length && !Object.keys(s.shared.d).length; if (!$('saveDlg').open) $('saveDlg').showModal();
  }
  $('saveNew').onclick = async () => { const n = await ask('Name your score (like Coins)'); if (n && !app.game.stats.includes(n)) { app.game.stats.push(n); app.game.save.push('stat:' + n); app.commit(); app.refreshBlocks(); } saving(); };
  $('saveWipe').onclick = () => { dropSaves('test', app.project.id); toast('Your test save is gone. Play starts fresh!'); $('saveWipe').hidden = true; };
  $('saveAll').onclick = () => { app.game.save = saveable(app.game); app.commit(); app.showProps(); saving(); };
  // ---------- settings and help ----------
  const settings = () => { settingsPanel($('setBox'), { test: () => play('coin') }); $('setDlg').showModal(); }, help = () => $('helpDlg').showModal();
  // ---------- publish ----------
  function publish() { app.stop(); if (STATIC) $('pubWhere').textContent = 'It will show up in your Games list in this browser. To share it, use Games > Save to a file, or publish from the Bloxro Studio app.'; $('pubForm').hidden = false; $('pubDone').hidden = true; $('pubName').value = app.game.name; $('pubDesc').value = app.game.desc; $('pubBy').value = getName(); $('pubPic').src = app.ed.picture(); $('pubDlg').showModal(); }
  $('pubForm').onsubmit = async e => {
    e.preventDefault(); const b = e.submitter, { game, project } = app; b.disabled = true; game.name = $('pubName').value; game.desc = $('pubDesc').value; setName($('pubBy').value.trim() || getName()); $('gname').value = game.name; app.commit();
    try { const r = await api('games', 'POST', { id: project.published, author: getName(), game, thumb: $('pubPic').src }); project.published = r.id; app.save(); const u = new URL('play.html?id=' + r.id, location.href).href; $('link').href = u; $('link').textContent = u; $('pubForm').hidden = true; $('pubDone').hidden = false; } catch (err) { toast(err.message); } finally { b.disabled = false; }
  };
  $('openLink').onclick = () => $('link').click(); $('copyLink').onclick = async () => { try { await navigator.clipboard.writeText($('link').href); toast('Copied! Send it to your friends.'); } catch { getSelection().selectAllChildren($('link')); } };
  return { ask, games, saving, settings, help, publish };
}
