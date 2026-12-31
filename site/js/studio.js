// Bloxro Studio: build in 3D, snap code together, press Play, publish.
// This file holds the game being made and ties the pieces together (the 3D view, toolbox, panels, code, pop-ups).
import { Editor, boxOf } from './edit3d.js';
import { GameClient } from './client.js';
import { Room, cleanGame } from '../shared/room.js';
import { TEMPLATES, PREFABS } from '../shared/templates.js';
import { api, getName, getAvatar, toast } from './me.js';
import { $, el, newId, load, keep, popMenu, closeMenu } from './dom.js';
import { icon, paintIcons } from './icons.js';
import { openSaves, ME } from './saves.js';
import { toLua } from './lua.js';
import { makeToolbox, stuff } from './toolbox.js';
import { makeProps } from './props.js';
import { makeScreens } from './screens.js';
import { makeLua } from './luapad.js';
import { makeDialogs } from './dialogs.js';

const Blockly = window.Blockly;
// the colour picker plugin is built for <script> tags that provide require()
const mod = { exports: {} };
new Function('module', 'exports', 'require', await (await fetch('vendor/field-colour/index.js')).text())(mod, mod.exports, () => Blockly);
window.FieldColour = mod.exports.FieldColour;
const { env, setup, toolbox, varFlyout, saveFlyout, findBlocks, theme, LISTS, DEFS } = await import('./blocks.js');
paintIcons();

const small = matchMedia('(max-width: 860px), (max-height: 520px)').matches, r2 = v => Math.round(v * 100) / 100;
let project = null, game = null, mode = 'build', test = null, past = [], future = [], sel = new Set(), prime = null, loading = false;
const part = id => game.parts.find(p => p.id === id), picked = () => game.parts.filter(p => sel.has(p.id)), owner = () => part(prime) || game, family = id => { const g = part(id)?.group; return g ? game.parts.filter(p => p.group === g).map(p => p.id) : [id]; };
const unique = (name, used = new Set(game.parts.map(p => p.name))) => { const base = name.replace(/ \d+$/, ''); let n = name, i = 2; while (used.has(n)) n = `${base} ${i++}`; return n; }, groups = () => new Set(game.parts.map(p => p.group).filter(Boolean));

// ---------- picking ----------
function select(ids, first) {
  lua.apply(); ids = (Array.isArray(ids) ? ids : [ids]).filter(id => part(id)); sel = new Set(ids); const l = picked(); prime = sel.has(first) && (l.length === 1 || part(first).script) ? first : (l.find(p => p.script) || l[0])?.id || null;
  ed.select(sel); showList(); showProps(); showCode(); selbar();
}
// tapping a thing picks all of it; tapping it again picks just that piece
function pick(id, { add, alone } = {}) {
  if (!id) return add || select([]); const all = alone ? [id] : family(id), same = all.length === sel.size && all.every(q => sel.has(q)); if (small && mode === 'build') panel('props');
  if (add) { const on = all.every(q => sel.has(q)), next = new Set(sel); for (const q of all) if (on) next.delete(q); else next.add(q); return select([...next], id); } select(same && all.length > 1 ? [id] : all, id);
}
const ed = new Editor($('edit'), {
  get: part, pick, family, done: () => { commit(); showProps(); }, tap: closeMenu, lasso: ids => select([...new Set([...sel, ...ids.flatMap(family)])]),
  menu: (x, y, h) => { if (h && !sel.has(h.id)) pick(h.id); popMenu(x, y, h ? things(h) : ground(h), icon); },
});

// ---------- adding, copying, removing ----------
// what scripts need the game to have: scores, variables and saved things
function needs(list) { const out = { stats: new Set(), vars: new Set(), data: new Set() }; const walk = o => { if (!o || typeof o !== 'object') return; const k = { st: 'stats', va: 'vars', sv: 'data' }[String(o.type).slice(0, 2)]; if (k && o.fields?.VAR) out[k].add(o.fields.VAR); Object.values(o).forEach(walk); }; list.forEach(p => walk(p.script)); return { stats: [...out.stats], vars: [...out.vars], data: [...out.data] }; }
// new ids, names nobody has yet, and scripts that still point at each other
function fresh(list) {
  const ids = new Map(list.map(p => [p.id, newId()])), out = cleanGame({ parts: JSON.parse(JSON.stringify(list).replace(/"((?:[^"\\]|\\.)*)"/g, (m, id) => (ids.has(id) ? `"${ids.get(id)}"` : m))) }).parts, used = new Set(game.parts.map(p => p.name)), g = groups(), now = new Map();
  for (const p of out) { p.name = unique(p.name, used); used.add(p.name); if (p.group) { if (!now.has(p.group)) { const n = unique(p.group, g); g.add(n); now.set(p.group, n); } p.group = now.get(p.group); } } return out;
}
function insert(parts) { game.parts.push(...parts); for (const p of parts) ed.world.add(p); select(parts.map(p => p.id)); }
const room4 = n => game.parts.length + n <= 2000 || void toast('A game can have 2000 blocks at most. Delete some first!');
// ready-made things made of many pieces stick together
const build = item => { const l = item.make(); if (item.label && l.length > 1 && !item.apart) for (const p of l) p.group ||= item.label; return l; };
const want = item => { for (const k of ['stats', 'vars', 'data']) for (const n of item[k] || []) if (!game[k].includes(n)) game[k].push(n); }, middle = b => [(b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2];
function addItem(item, at) {
  const list = build(item); if (!room4(list.length)) return; const parts = fresh(list), b = boxOf(parts), [cx, , cz] = middle(b), to = at || ed.spot({ x: b.max.x - b.min.x, y: Math.max(0.5, b.max.y), z: b.max.z - b.min.z }), g = v => (ed.snap ? Math.round(v / ed.snap) * ed.snap : v);
  for (const p of parts) p.pos = [p.pos[0] + g(to.x) - cx, p.pos[1] + to.y + (item.lift || 0), p.pos[2] + g(to.z) - cz].map(r2); want(item); insert(parts); commit();
}
let held = null; // dragged in from the toolbox
function carry(item, m) {
  const inside = ed.inside(m.clientX, m.clientY); if (inside && !held) { const list = build(item); if (!room4(list.length)) return true; held = fresh(list); const [cx, , cz] = middle(boxOf(held)); want(item); insert(held); ed.startDrag(0, 0, null, new ed.pivot.position.constructor(cx, -(item.lift || 0), cz)); }
  if (inside && held) ed.dragTo(...ed.ndc(m.clientX, m.clientY)); return inside;
}
function carryEnd(m) { if (!held) return; ed.d = null; if (m && ed.inside(m.clientX, m.clientY)) { held = null; ed.attach(); commit(); showProps(); } else { held = null; remove(true); } }
function remove(quiet) { if (!sel.size) return; for (const id of sel) ed.world.remove(id); game.parts = game.parts.filter(p => !sel.has(p.id)); select([]); if (quiet !== true) commit(); else now = JSON.stringify(game); }
// the picked parts, measured from the ground right under them
const loose = l => { const b = boxOf(l), [cx, , cz] = middle(b); return structuredClone(l).map(p => ({ ...p, pos: [p.pos[0] - cx, p.pos[1] - b.min.y, p.pos[2] - cz].map(r2) })); };
function copy() { const l = picked(); if (l.length && keep('clip', { parts: loose(l), ...needs(l) })) toast(l.length > 1 ? `Copied ${l.length} pieces` : `Copied ${l[0].name}`); }
function paste(at) { const c = load('clip', null); if (!c?.parts?.length) return toast('Nothing copied yet. Pick something and press Copy.'); addItem({ ...c, make: () => c.parts }, at || (ed.hoverAt && ed.hitAt(...ed.hoverAt)?.point)); }
function dup() { const l = picked(); if (!l.length || !room4(l.length)) return; const b = boxOf(l), dx = ed.snap ? Math.ceil((b.max.x - b.min.x) / ed.snap) * ed.snap : b.max.x - b.min.x, c = fresh(l); for (const p of c) p.pos = [r2(p.pos[0] + dx), p.pos[1], p.pos[2]]; insert(c); commit(); }
function group() { const l = picked(); if (l.length < 2) return; set(l, { group: unique('Group', groups()) }); commit(); select([...sel]); } function ungroup() { for (const p of picked()) delete p.group; commit(); select([...sel]); }
function set(l, f) { for (const p of l) { Object.assign(p, f); ed.world.update(p.id, f); } }
function rename(p, v) { const used = new Set(game.parts.filter(q => q !== p).map(q => q.name)); p.name = unique(v.trim().slice(0, 36) || 'Block', used); commit(); showList(); return p.name; }
function renameGroup(old, v) { const g = groups(); g.delete(old); const n = unique(v.trim().slice(0, 36) || 'Group', g); for (const p of game.parts) if (p.group === old) p.group = n; commit(); select([...sel]); return n; }
const act = k => { if (!sel.size) return; ed[k](); commit(); showProps(); };
async function saveStuff() { const l = picked(); if (!l.length) return; const n = await dlg.ask('Name it', (l.length > 1 && l[0].group || l[0].name).replace(/ \d+$/, ''), 30); if (!n) return; const parts = loose(l), all = stuff(); all.unshift({ at: Date.now(), name: n, parts, pic: ed.shot(parts), ...needs(l) }); if (!keep('stuff', all.slice(0, 60))) return toast('Out of save space! Throw away something in My stuff first.'); tools.show('mine'); if (small) panel('tools'); toast(`"${n}" is in My stuff now. Use it in any game!`); }
// right-click and "..." menus
const things = h => [['copy', 'Copy', copy, 'Ctrl+C'], ['paste', 'Paste', () => paste(h?.point), 'Ctrl+V'], ['plus', 'Copy right here', dup, 'Ctrl+D'], ['trash', 'Delete', remove, 'Del'], null, ...(sel.size > 1 ? [picked().every(p => p.group && p.group === picked()[0].group) ? ['group', 'Take apart', ungroup, 'Ctrl+U'] : ['group', 'Stick together', group, 'Ctrl+G']] : []), ['drop', 'Put on the ground', () => act('drop'), 'End'], ['rotate', 'Quarter turn', () => act('quarter'), 'R'], ['eye', 'Look at it', () => ed.focus(), 'F'], null, ['blocks', 'Code', () => setMode('code')], ['heart', 'Save to My stuff', saveStuff]];
const ground = h => [['paste', 'Paste', () => paste(h?.point), 'Ctrl+V'], ['cube', 'Pick everything', () => select(game.parts.map(p => p.id)), 'Ctrl+A'], ['home', 'See the whole game', seeAll]];
function seeAll() { const l = [...ed.world.parts.values()].filter(e => Math.max(...e.p.size) < 200); if (l.length) ed.look(boxOf(l.map(e => e.p)), 0.8); }
function selbar() { const n = sel.size && mode === 'build' && !test; $('selbar').hidden = !n; $('hint').hidden = !!n; }
for (const [ic, words, f] of [['copy', 'Copy right here (Ctrl+D)', dup], ['drop', 'Put on the ground (End)', () => act('drop')], ['rotate', 'Quarter turn (R)', () => act('quarter')], ['eye', 'Look at it (F)', () => ed.focus()], ['trash', 'Delete (Del)', remove]]) { const b = el('button', '', $('selbar')); b.append(icon(ic)); b.title = words; b.setAttribute('aria-label', words); b.onclick = () => { f(); b.blur(); }; }
{ const b = el('button', '', $('selbar')); b.append(icon('more')); b.title = 'More'; b.setAttribute('aria-label', 'More'); b.onclick = () => { const r = b.getBoundingClientRect(); popMenu(r.left, r.top - 380, things(), icon); }; }

// ---------- the list of everything in the game ----------
let listSig = ''; const openGroups = new Set(), rows = new Map();
function showList() {
  const L = $('list'); if (mode === 'screen') { listSig = ''; return screens.list(L); } const q = $('listfind').value.trim().toLowerCase(); for (const p of picked()) if (p.group && family(p.id).some(id => !sel.has(id))) openGroups.add(p.group);
  const sig = JSON.stringify([q, [...openGroups], !!game.script, game.parts.map(p => [p.id, p.name, p.color, p.group, !!p.script, p.shape, p.tool])]);
  if (sig !== listSig) {
    listSig = sig; L.replaceChildren(); rows.clear(); const row = (key, name, mark, code, ids) => { const b = el('button', 'item', L); b.append(mark); el('span', '', b, name); if (code) b.append(icon('blocks', 'has')); b.onclick = e => { const add = e.ctrlKey || e.metaKey || e.shiftKey; if (!add) return select(ids, ids[0]); const on = ids.every(i => sel.has(i)); select(on ? [...sel].filter(i => !ids.includes(i)) : [...sel, ...ids], ids[0]); }; b.ondblclick = () => ed.focus(); rows.set(key, [b, ids]); return b; };
    const dot = p => { if (p.shape === 'npc') return icon('person', 'mark'); if (p.tool !== 'no') return icon('wand', 'mark'); const i = el('i', 'dot ' + p.shape); i.style.background = p.color; return i; }; if (!q) row('game', 'Whole game', icon('world', 'mark'), game.script, []); const seen = new Set();
    for (const p of game.parts) {
      const hit = !q || `${p.name} ${p.group || ''}`.toLowerCase().includes(q); if (!hit) continue; if (!p.group) { row(p.id, p.name, dot(p), p.script, [p.id]); continue; } if (seen.has(p.group)) continue; seen.add(p.group); const all = game.parts.filter(o => o.group === p.group), open = openGroups.has(p.group), b = row('g:' + p.group, p.group, icon(open ? 'down' : 'next', 'mark fold'), all.some(o => o.script), all.map(o => o.id));
      el('small', '', b, String(all.length)); b.querySelector('.fold').onclick = e => { e.stopPropagation(); if (open) openGroups.delete(p.group); else openGroups.add(p.group); showList(); }; if (open) for (const o of all) row(o.id, o.name, dot(o), o.script, [o.id]).classList.add('in');
    }
    if (!rows.size) el('p', 'tip', L, 'Nothing with that name.');
  }
  let on; for (const [key, [b, ids]] of rows) { const y = key === 'game' ? !sel.size : ids.length > 0 && ids.every(i => sel.has(i)); b.setAttribute('aria-pressed', y); if (y && !on && key !== 'game') on = b; } on?.scrollIntoView({ block: 'nearest' });
}
$('listfind').oninput = showList;
const showProps = () => (mode === 'screen' ? screens.props($('props')) : props.draw());

// ---------- code blocks ----------
const reveal = async (list, title, item) => { const n = await dlg.ask(title); if (n && !game[list].includes(n)) { game[list].push(n); commit(); } setTimeout(() => { const tb = ws.getToolbox(), it = tb.getToolboxItems().find(i => i.getName?.() === item); tb.clearSelection(); if (it) tb.setSelectedItem(it); }, 60); };
env.vars = () => game?.vars || []; env.stats = () => game?.stats || []; env.data = () => game?.data || []; env.parts = () => (game?.parts || []).map(p => [p.name, p.id]); env.tools = () => (game?.parts || []).filter(p => p.tool !== 'no').map(p => [p.name, p.id]); env.guis = () => (game?.gui || []).map(g => [g.name, g.id, g.type]);
setup(); await document.fonts.load('900 16px Nunito');
Blockly.Scrollbar.scrollbarThickness = 11; if (small) $('blockfind').placeholder = 'Find...';
const ws = Blockly.inject('blockly', { toolbox: toolbox(), theme: theme(), renderer: 'zelos', media: 'vendor/blockly/media/', trashcan: true, disable: false, comments: false, zoom: { controls: !small, pinch: true, wheel: true, startScale: small ? 0.75 : 0.85, minScale: 0.3, maxScale: 2 }, grid: { spacing: 40, length: 2, colour: '#ccd8e8' }, move: { scrollbars: true, drag: true, wheel: false } });
ws.getToolbox().getFlyout().MARGIN = 16; // some air around the blocks in the menu
for (const it of ws.getToolbox().getToolboxItems()) { const r = it.getDiv()?.querySelector('.blocklyToolboxCategory'); if (r) r.style.setProperty('--c', r.style.borderLeftColor || r.style.borderInlineStartColor); }
$('codePick').onchange = e => select(e.target.value === 'game' ? [] : [e.target.value]); ws.registerToolboxCategoryCallback('BLX_VARS', varFlyout); ws.registerToolboxCategoryCallback('BLX_SAVE', saveFlyout);
ws.registerButtonCallback('NEW_VAR', () => reveal('vars', 'Name your variable', 'Variables')); ws.registerButtonCallback('NEW_STAT', () => reveal('stats', 'Name your score (like Coins)', 'Variables')); ws.registerButtonCallback('NEW_DATA', () => reveal('data', 'Name what to save (like Pets)', 'Saving')); ws.registerButtonCallback('SAVE_SETUP', () => dlg.saving());
ws.addChangeListener(e => { if (loading || !game || e.isUiEvent) return; const s = Blockly.serialization.workspaces.save(ws), code = s.blocks?.blocks?.length ? s : null, o = owner(); if (JSON.stringify(o.script) === JSON.stringify(code)) return; const had = !!o.script; o.script = code; $('codeTip').hidden = !!code; commit(); if (had !== !!code) showList(); });
$('blockfind').oninput = e => { const f = ws.getToolbox().getFlyout(), q = e.target.value.trim(); ws.getToolbox().clearSelection(); if (q) f.show(findBlocks(q)); else f.hide(); };
// stacks that would sit on top of each other get lined up
function untangle() { Blockly.renderManagement.triggerQueuedRenders(ws); const r = ws.getTopBlocks().map(b => b.getBoundingRectangle()); if (r.some((a, i) => r.some((b, j) => j > i && a.intersects(b)))) ws.cleanUp(); }
function showCode() {
  if (mode !== 'code') return; $('blockly').hidden = lua.typing; $('lua').hidden = !lua.typing; Blockly.svgResize(ws); // must be visible before loading, or blocks measure as nothing
  loading = true; Blockly.Events.disable(); const P = $('codePick'), opt = p => new Option(p.name, p.id, false, p.id === prime), bunch = (label, l) => { if (!l.length) return; const g = el('optgroup', '', P); g.label = label; g.append(...l.map(opt)); };
  try { ws.clear(); const o = owner(); P.replaceChildren(new Option('Whole game', 'game', false, o === game)); bunch('Has code', game.parts.filter(p => p.script)); bunch('No code yet', game.parts.filter(p => !p.script)); if (o.script) Blockly.serialization.workspaces.load(o.script, ws); if (!lua.typing) untangle(); } catch (e) { console.error(e); toast('Some code blocks could not be loaded.'); } finally { Blockly.Events.enable(); ws.clearUndo(); loading = false; }
  Blockly.svgResize(ws); ws.scroll(30, 30); $('codeTip').hidden = lua.typing || !!owner().script; lua.show();
}

// ---------- Build / Screen / Code ----------
function setMode(m) {
  lua.apply(); if (test) stop(); mode = m; Blockly.hideChaff(); closeMenu(); const A = $('app').classList; A.toggle('screenmode', m === 'screen'); A.toggle('code', m === 'code'); $('gedit').hidden = $('ghint').hidden = m !== 'screen'; ed.enabled = m !== 'screen'; ed.attach();
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.m === m); showCode(); showList(); showProps(); screens.show(); selbar();
}
for (const b of $('tabs').children) b.onclick = () => setMode(b.dataset.m);
// phones show one panel at a time
function panel(k) { $('app').dataset.panel = k; for (const b of $('ptabs').children) b.setAttribute('aria-pressed', b.dataset.p === k); } for (const b of $('ptabs').children) b.onclick = () => panel(b.dataset.p); panel('tools');

// ---------- undo + autosave ----------
let saveT, now = '', picAt = 0;
function commit() { const s = JSON.stringify(game); if (s === now) return; past.push(now); let size = 0; for (let i = past.length - 1; i >= 0; i--) if ((size += past[i].length) > 3e7 || past.length - i > 120) { past.splice(0, i + 1); break; } future = []; now = s; later(); buttons(); }
const later = () => { clearTimeout(saveT); saveT = setTimeout(save, 400); }, buttons = () => { $('undo').disabled = !past.length && mode !== 'code'; $('redo').disabled = !future.length && mode !== 'code'; };
function save(photo) { clearTimeout(saveT); if (!project) return; if (ed.seen && !test && (photo === true || Date.now() - picAt > 60000)) { picAt = Date.now(); project.pic = ed.picture(256, 144); } project.cam = [ed.camera.position.toArray().map(r2), ed.orbit.target.toArray().map(r2)]; const all = load('projects', {}); all[project.id] = { ...project, game, updated: Date.now() }; if (!keep('projects', all)) toast('Out of save space! Use Games > Save to a file.'); }
function travel(from, to) { if (test) return; if (mode === 'code') return lua.typing ? ($('luaText').focus(), document.execCommand(from === future ? 'redo' : 'undo')) : ws.undo(from === future); if (!from.length) return; to.push(now); now = from.pop(); game = JSON.parse(now); sync(); later(); buttons(); }
// make the 3D view match the game again
function sync() {
  const W = ed.world, ids = new Set(game.parts.map(p => p.id)); for (const id of [...W.parts.keys()]) if (!ids.has(id)) W.remove(id);
  for (const p of game.parts) { const e = W.parts.get(p.id); if (!e) { W.add(p); continue; } const f = {}; for (const k of ['pos', 'size', 'rot', 'color', 'material', 'opacity', 'label', 'fx', 'light', 'shape', 'look']) if (JSON.stringify(p[k]) !== JSON.stringify(e.p[k])) f[k] = p[k]; if (Object.keys(f).length) W.update(p.id, f); }
  W.setSky(game.settings.sky); W.setWeather(game.settings.weather); $('gname').value = game.name; select([...sel]); screens.show();
}
function openGame(g, meta = {}) {
  stop(); if (project && now) { lua.apply(); save(true); } project = { id: meta.id || newId(), published: meta.published, cam: meta.cam, pic: meta.pic }; lua.forget(); game = cleanGame(g); { const used = new Set(); for (const p of game.parts) { p.name = unique(p.name, used); used.add(p.name); } } sel = new Set(); prime = null; screens.clear(); past = []; future = []; now = JSON.stringify(game); openGroups.clear(); picAt = Date.now();
  ed.world.clear(); ed.view(...(meta.cam || [[28, 26, 38], [0, 0, -12]])); sync(); showCode(); save(); buttons(); localStorage.setItem('bloxro.last', project.id);
}
$('undo').onclick = () => travel(past, future); $('redo').onclick = () => travel(future, past); $('gname').oninput = e => { game.name = e.target.value || 'My Game'; }; $('gname').onchange = commit; $('gname').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); }; addEventListener('beforeunload', () => { lua.apply(); save(); });

// ---------- play test ----------
function start() {
  lua.apply(); if (lua.typing && mode === 'code' && owner().luaBad) toast('Your typed code has a mistake, so this plays the last version that worked.'); closeMenu(); ed.paused = true; ed.enabled = false; ed.attach(); document.body.classList.add('testing'); $('test').hidden = false; $('view').classList.add('playing');
  let client; const { saves, close } = openSaves('test', project.id), room = new Room(structuredClone(game), (id, m) => { const c = structuredClone(m); queueMicrotask(() => client.receive(c)); }, { saves }); client = new GameClient($('test'), { send: m => room.message(ME, m) }, { onLeave: stop }); room.join(ME, getName(), getAvatar(), ME);
  let last = performance.now(), acc = 0; const clock = setInterval(() => { const t = performance.now(); acc = Math.min(0.25, acc + (t - last) / 1000); last = t; while (acc > 1 / 30) { acc -= 1 / 30; room.tick(); } }, 16);
  test = { client, clock, room, close }; $('run').replaceChildren(icon('stop'), el('span', '', null, 'Stop')); $('run').classList.add('on'); $('run').blur(); $('test').focus(); selbar();
}
function stop() { if (!test) return; const t = test; test = null; clearInterval(t.clock); t.room.saveAll(); t.close(); t.client.destroy(); ed.paused = false; ed.enabled = mode !== 'screen'; document.body.classList.remove('testing'); $('test').hidden = true; $('view').classList.remove('playing'); $('run').replaceChildren(icon('play'), el('span', '', null, 'Play')); $('run').classList.remove('on'); select([...sel], prime); }
// Phones can swallow the click right after a block is dropped, so touch acts on finger-up.
let touched = false; const flip = () => (test ? stop() : start());
$('run').onpointerdown = () => { touched = false; };
$('run').onpointerup = e => { if (e.pointerType === 'touch') { touched = true; flip(); } };
$('run').onclick = () => { if (touched) touched = false; else flip(); }; // a tap already counted above, however late its click arrives

// ---------- toolbar + keys ----------
const tool = t => { ed.setMode(t); for (const b of $('modes').querySelectorAll('[data-t]')) b.setAttribute('aria-pressed', b.dataset.t === t); };
for (const b of $('modes').querySelectorAll('[data-t]')) b.onclick = () => { tool(b.dataset.t); b.blur(); }; $('snap').onchange = e => { ed.setSnap(+e.target.value); e.target.blur(); };
const FLY = new Set(['w', 'a', 's', 'd', 'q', 'e', 'shift']), busy = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]');
addEventListener('keyup', e => ed.keys.delete(e.key.toLowerCase()));
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey, go = f => { e.preventDefault(); f(); }; if (test || busy()) return; if (mode === 'screen' && screens.picked && (k === 'delete' || k === 'backspace')) return go(screens.remove); if (mode === 'code') return;
  if (c && k === 'z') return go(() => (e.shiftKey ? travel(future, past) : travel(past, future))); if (c && k === 'y') return go(() => travel(future, past)); if (c && k === 's') return go(() => { save(true); toast('Saved! It also saves by itself.'); }); if (mode === 'screen') return;
  const ctrl = { d: dup, c: copy, v: () => paste(), x: () => { copy(); remove(); }, g: () => (e.shiftKey ? ungroup() : group()), u: ungroup, a: () => select(game.parts.map(p => p.id)) }; if (c) { if (ctrl[k]) go(ctrl[k]); return; }
  const move = { arrowup: [0, 0, 1], arrowdown: [0, 0, -1], arrowleft: [-1, 0, 0], arrowright: [1, 0, 0] }[k]; if (move && sel.size) return go(() => { if (e.shiftKey) ed.nudge(0, move[2], 0); else ed.nudge(...move); commit(); showProps(); });
  const one = { delete: remove, backspace: remove, f: () => (sel.size ? ed.focus() : seeAll()), escape: () => select([]), end: () => act('drop'), r: () => act('quarter'), 1: () => tool('move'), 2: () => tool('size'), 3: () => tool('turn'), '?': () => dlg.help() }[k]; if (one) return go(one); if (FLY.has(k)) ed.keys.add(k);
});

// ---------- put it all together ----------
const app = { ed, part, picked, owner, family, commit, save, select, set, rename, renameGroup, act, dup, remove, group, ungroup, saveStuff, addItem, carry, carryEnd, showList, showProps, showCode, setMode, openGame, stop, get game() { return game; }, get project() { return project; }, get mode() { return mode; }, get test() { return test; }, calm: () => Blockly.hideChaff(), refreshBlocks: () => ws.refreshToolboxSelection(), saving: () => dlg.saving() };
var tools = makeToolbox(app), props = makeProps(app), screens = makeScreens(app), lua = makeLua(app, LISTS, DEFS), dlg = makeDialogs(app); // var: the functions above use them
$('open').onclick = dlg.games; $('saving').onclick = dlg.saving; $('gear').onclick = dlg.settings; $('help').onclick = dlg.help; $('publish').onclick = dlg.publish;
$('more').onclick = () => { const r = $('more').getBoundingClientRect(); popMenu(r.right, r.bottom + 6, [['undo', 'Undo', () => travel(past, future)], ['redo', 'Redo', () => travel(future, past)], null, ['pencil', 'Rename game', async () => { const n = await dlg.ask('Name your game', game.name, 50); if (n) { game.name = $('gname').value = n; commit(); } }], ['save', 'Saving', dlg.saving], ['gear', 'Settings', dlg.settings], ['help', 'Help', dlg.help], ['world', 'Publish', dlg.publish]], icon); };
window.studio = { ed, ws, select, setMode, toLua, openGame, TEMPLATES, PREFABS, app, get game() { return game; }, get test() { return test; }, camera: ed.camera, orbit: ed.orbit, picture: (w, h) => ed.picture(w, h), shot: ed.shot.bind(ed) };
// start with the game you had open. ?remix=... comes from a game's page: change your own game, or make your own version of a starter
async function begin() {
  const ask = new URLSearchParams(location.search), id = ask.get('remix'), all = load('projects', {}), last = all[localStorage.getItem('bloxro.last')];
  if (id) {
    history.replaceState(null, '', location.pathname);
    try {
      const g = await api('games/' + encodeURIComponent(id)), old = g.mine && Object.values(all).find(p => p.published === g.id); if (old) return openGame(old.game, old); if (!g.game) throw new Error("You can't change somebody else's game.");
      openGame(g.mine ? g.game : { ...g.game, name: `My ${g.game.name}` }, g.mine ? { published: g.id } : {}); return void (g.mine || toast('This copy is all yours. Change anything you want!'));
    } catch (e) { toast(e.message); }
  }
  if (last) return openGame(last.game, last); openGame(TEMPLATES.baseplate.make()); if (!ask.has('make')) dlg.games();
}
begin();
