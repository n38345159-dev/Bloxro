// Bloxro Studio: build in 3D, snap code together, press Play, publish.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { World } from './world.js';
import { GameClient } from './client.js';
import { Room, cleanGame, cleanGui, MATERIALS, SKIES, SHAPES } from '../shared/room.js';
import { TEMPLATES, PREFABS } from '../shared/templates.js';
import { STATIC, api, getName, setName, getAvatar, toast } from './me.js';

const Blockly = window.Blockly;
// the colour picker plugin is built for <script> tags that provide require()
const mod = { exports: {} };
new Function('module', 'exports', 'require', await (await fetch('vendor/field-colour/index.js')).text())(mod, mod.exports, () => Blockly);
window.FieldColour = mod.exports.FieldColour;
const { env, setup, toolbox, varFlyout, theme, LISTS, DEFS } = await import('./blocks.js');
import { toLua, fromLua, CALLS, SETS, GETS, HATS } from './lua.js';
import { drawGui } from './gui.js';

const $ = i => document.getElementById(i), el = (t, c, p, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; p?.append(e); return e; };
const newId = () => 'p' + crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 14);
let project = null, game = null, sel = 'game', mode = 'build', test = null, past = [], future = [], snapOn = true, loading = false, gsel = null, luaDirty = false;

// ---------- 3D view ----------
const box = $('edit'), renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; box.append(renderer.domElement); camera.position.set(28, 26, 38);
const world = new World(scene); world.editing = true; const grid = new THREE.GridHelper(400, 100, '#ffffff', '#ffffff'); grid.material.transparent = true; grid.material.opacity = 0.16; grid.position.y = 0.02; scene.add(grid);
const orbit = new OrbitControls(camera, renderer.domElement); orbit.maxPolarAngle = 3; const giz = new TransformControls(camera, renderer.domElement); const gh = giz.getHelper(); scene.add(gh);
if (matchMedia('(pointer: coarse)').matches) giz.setSize(1.5); // easier to grab with a finger
const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)), new THREE.LineBasicMaterial({ color: '#ffe14d', depthTest: false })); outline.visible = false; scene.add(outline);
const snap = () => { giz.setTranslationSnap(snapOn ? 0.5 : null); giz.setRotationSnap(snapOn ? Math.PI / 12 : null); giz.setScaleSnap(null); }; snap();
new ResizeObserver(() => { const w = box.clientWidth || 1, h = box.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }).observe(box);
renderer.setAnimationLoop(() => { if (test) return; orbit.update(); world.follow(orbit.target); const e = world.parts.get(sel); outline.visible = !!e; if (e) { outline.position.copy(e.mesh.position); outline.quaternion.copy(e.mesh.quaternion); outline.scale.copy(e.mesh.scale); } renderer.render(scene, camera); });
giz.addEventListener('dragging-changed', e => { orbit.enabled = !e.value; if (!e.value) { commit(); showProps(); } });
giz.addEventListener('objectChange', () => {
  const p = part(), m = giz.object; if (!p || !m) return; const r = v => Math.round(v * 100) / 100;
  if (giz.mode === 'scale') {
    let s = m.scale.toArray().map(v => Math.max(0.2, snapOn ? Math.max(0.5, Math.round(Math.abs(v) * 2) / 2) : r(Math.abs(v)))); const i = s.findIndex((v, k) => v !== p.size[k]);
    if (i >= 0) { if (p.shape === 'ball') s = [s[i], s[i], s[i]]; if (p.shape === 'cylinder' && i !== 1) s = [s[i], s[1], s[i]]; }
    p.size = s; world.update(p.id, { size: s });
  } else { p.pos = m.position.toArray().map(r); p.rot = [m.rotation.x, m.rotation.y, m.rotation.z].map(v => r(THREE.MathUtils.radToDeg(v))); world.place(world.parts.get(p.id)); }
});
let downAt = null; const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; if (document.activeElement !== document.body) document.activeElement?.blur(); });
cv.addEventListener('pointerup', e => { if (mode === 'screen') return; if (!downAt || e.button !== 0 || giz.dragging || giz.axis || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return; const r = cv.getBoundingClientRect(); const h = cast((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); select(h ? h.object.userData.id : 'game'); });
const cast = (x, y) => { const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x, y), camera); return ray.intersectObjects(world.group.children, false).find(h => h.object.userData.id); };

// ---------- parts ----------
const part = (id = sel) => game.parts.find(p => p.id === id);
function unique(name) { const base = name.replace(/ \d+$/, ''); let n = name, i = 2; while (game.parts.some(p => p.name === n)) n = `${base} ${i++}`; return n; }
function addPart(p, at, lift = 0) {
  p = cleanGame({ parts: [{ ...p, id: newId(), name: unique(p.name) }] }).parts[0];
  if (!at) { const h = cast(0, 0), v = h && h.distance < 200 ? h.point : orbit.target, k = x => Math.round(x * 2) / 2; at = [k(v.x), k(v.y + p.size[p.rot[0] === 90 ? 2 : 1] / 2 + lift), k(v.z)]; }
  p.pos = at; game.parts.push(p); world.add(p); select(p.id); commit();
}
function removeSel() { const p = part(); if (!p) return; giz.detach(); world.remove(p.id); game.parts.splice(game.parts.indexOf(p), 1); select('game'); commit(); }
const dup = () => { const p = part(); if (p) addPart(structuredClone(p), [p.pos[0] + (snapOn ? Math.ceil(p.size[0]) : p.size[0]), p.pos[1], p.pos[2]]); };
const defaults = { box: ['Block', [4, 1, 4], '#2f9bff'], ball: ['Ball', [4, 4, 4], '#ff4757'], cylinder: ['Cylinder', [4, 4, 4], '#ff9a3d'], wedge: ['Ramp', [4, 3, 6], '#9b5de5'], spawn: ['Spawn', [8, 1, 8], '#ffffff'] };
for (const s of SHAPES.filter(s => defaults[s])) { const [name, size, color] = defaults[s], b = el('button', '', $('shapes')); const i = el('i', '', b); i.style.cssText = `background:${s === 'spawn' ? '#ffb800' : color};border-radius:${s === 'ball' ? '50%' : s === 'cylinder' ? '6px/3px' : '3px'};${s === 'wedge' ? 'clip-path:polygon(0 100%,100% 0,100% 100%)' : ''}`; b.append(name); b.onclick = () => addPart({ shape: s, name, size, color }); }
for (const f of PREFABS) { const b = el('button', '', $(f.tool ? 'toolfabs' : 'prefabs')), p = f.make(), ic = el('i', f.tool ? 'ti ti-' + p.shape : '', b); if (f.tool) ic.style.setProperty('--c', p.color); else ic.style.background = p.color; b.append(f.label); b.onclick = () => { if (f.stat && !game.stats.includes(f.stat)) game.stats.push(f.stat); addPart(f.make(), null, f.lift); }; }

function select(id) {
  applyLua();
  sel = part(id) ? id : 'game'; const e = world.parts.get(sel); if (e && !test) giz.attach(e.mesh); else giz.detach();
  showList(); showProps(); showCode();
}
function showList() {
  if (mode === 'screen') return showGuiList();
  const L = $('list'); L.replaceChildren(); const row = (id, name, color, code) => { const b = el('button', '', L); if (color) el('i', '', b).style.background = color; el('span', '', b, name); if (code) el('em', '', b, '🧩').title = 'Has code'; b.setAttribute('aria-pressed', sel === id); b.onclick = () => select(id); b.ondblclick = focusSel; return b; };
  row('game', '🌍 Whole Game', null, game.script); let on; for (const p of game.parts) { const b = row(p.id, p.name, p.color, p.script); if (p.id === sel) on = b; } on?.scrollIntoView({ block: 'nearest' });
}
function focusSel() { const p = part(); if (!p) return; const t = new THREE.Vector3(...p.pos), d = camera.position.clone().sub(orbit.target).setLength(Math.max(12, Math.max(...p.size) * 1.6)); orbit.target.copy(t); camera.position.copy(t).add(d); }
function showProps() {
  if (mode === 'screen') return showGuiProps();
  const P = $('props'); P.replaceChildren(); const p = part();
  const lab = t => { const l = el('label', '', P); el('span', '', l, t); return l; };
  const inp = (t, type, v, f) => { const i = el('input', '', lab(t)); i.type = type; if (type === 'checkbox') i.checked = v; else i.value = v; i.oninput = () => f(type === 'checkbox' ? i.checked : type === 'number' || type === 'range' ? +i.value || 0 : i.value); i.onchange = commit; return i; };
  const drop = (t, list, v, f) => { const s = el('select', '', lab(t)); for (const o of list) { const q = el('option', '', s, o); q.selected = o === v; } s.onchange = () => { f(s.value); commit(); }; };
  if (!p) {
    const s = game.settings; el('h3', '', P, 'Whole Game'); drop('Sky', SKIES, s.sky, v => { s.sky = v; world.setSky(v); });
    for (const [k, t] of [['gravity', 'Gravity %'], ['speed', 'Walk speed'], ['jump', 'Jump']]) inp(t, 'number', s[k], v => { s[k] = v; });
    const c = el('button', 'blue', P, '🧩 Code the whole game'); c.onclick = () => setMode('code'); return;
  }
  const set = (k, v) => { p[k] = v; world.update(p.id, { [k]: v }); if (k === 'color' || k === 'name') showList(); };
  const c = el('button', 'blue', P, '🧩 Code this block'); c.onclick = () => setMode('code');
  inp('Name', 'text', p.name, v => { p.name = ''; set('name', unique(v.slice(0, 36).trim() || 'Block')); }).maxLength = 36; inp('Color', 'color', p.color, v => set('color', v));
  if (p.shape !== 'spawn') drop('Made of', MATERIALS, p.material, v => set('material', v));
  for (const [k, t] of [['pos', 'Where'], ['size', 'Size'], ['rot', 'Turned']]) { const w = el('div', 'xyz', lab(t)); p[k].forEach((v, i) => { const n = el('input', '', w); n.type = 'number'; n.step = k === 'rot' ? 15 : 0.5; n.value = v; n.setAttribute('aria-label', `${t} ${'xyz'[i]}`); n.oninput = () => { const a = [...p[k]]; a[i] = k === 'size' ? Math.min(2000, Math.max(0.1, +n.value || 0.1)) : +n.value || 0; set(k, a); }; n.onchange = commit; }); }
  const TL = { no: 'No', pickup: 'Pick it up to get it', start: 'Everyone starts with it' }; drop('Tool', Object.values(TL), TL[p.tool], v => { set('tool', Object.keys(TL).find(k => TL[k] === v)); setTimeout(showProps); });
  const o = inp('See-thru', 'range', 100 - p.opacity * 100, v => set('opacity', 1 - v / 100)); o.min = 0; o.max = 100;
  inp('Label', 'text', p.label, v => set('label', v)).maxLength = 80; if (p.tool === 'no') inp('Solid', 'checkbox', p.solid, v => set('solid', v)); inp('Falls', 'checkbox', !p.anchored, v => set('anchored', !v));
  const r = el('div', 'row', P); for (const [t, f] of [['Copy', dup], ['Look at', focusSel], ['Delete', removeSel]]) el('button', '', r, t).onclick = f;
}

// ---------- code blocks ----------
env.vars = () => game?.vars || []; env.stats = () => game?.stats || []; env.parts = () => (game?.parts || []).map(p => [p.name, p.id]); env.tools = () => (game?.parts || []).filter(p => p.tool !== 'no').map(p => [p.name, p.id]); env.guis = () => (game?.gui || []).map(g => [g.name, g.id, g.type]);
setup(); await document.fonts.load('900 16px Nunito');
const small = matchMedia('(max-width: 860px), (max-height: 520px)').matches;
const ws = Blockly.inject('blockly', { toolbox: toolbox(), theme: theme(), renderer: 'zelos', media: 'vendor/blockly/media/', trashcan: true, disable: false, comments: false, zoom: { controls: !small, pinch: true, wheel: true, startScale: 0.75, minScale: 0.3, maxScale: 2 }, grid: { spacing: 40, length: 2, colour: '#ccd8e8' }, move: { scrollbars: true, drag: true, wheel: false } });
$('codePick').onchange = e => select(e.target.value);
ws.registerToolboxCategoryCallback('BLX_VARS', varFlyout);
const ask = title => new Promise(ok => { const d = $('askDlg'); $('askT').textContent = title; $('askI').value = ''; d.returnValue = ''; d.showModal(); d.onclose = () => ok(d.returnValue === 'ok' ? $('askI').value.trim() : ''); });
for (const [k, l, t] of [['NEW_VAR', 'vars', 'Name your variable'], ['NEW_STAT', 'stats', 'Name your score (like Coins)']]) ws.registerButtonCallback(k, async () => { const n = await ask(t); if (n && !game[l].includes(n)) { game[l].push(n); commit(); } setTimeout(() => { const tb = ws.getToolbox(); tb.clearSelection(); tb.setSelectedItem(tb.getToolboxItems().at(-1)); }, 60); });
ws.addChangeListener(e => { if (loading || e.isUiEvent) return; const s = Blockly.serialization.workspaces.save(ws), code = s.blocks?.blocks?.length ? s : null, o = part() || game; if (JSON.stringify(o.script) === JSON.stringify(code)) return; const had = !!o.script; o.script = code; commit(); if (had !== !!code) showList(); });
// stacks that would sit on top of each other get lined up
function untangle() {
  Blockly.renderManagement.triggerQueuedRenders(ws); const r = ws.getTopBlocks().map(b => b.getBoundingRectangle());
  if (r.some((a, i) => r.some((b, j) => j > i && a.intersects(b)))) ws.cleanUp();
}
function showCode() {
  if (mode !== 'code') return; $('blockly').hidden = typing; $('lua').hidden = !typing; Blockly.svgResize(ws); // must be visible before loading, or blocks measure as nothing
  loading = true; Blockly.Events.disable();
  try { ws.clear(); const o = part() || game; $('codePick').replaceChildren(...[['🌍 Whole Game', 'game'], ...env.parts()].map(([n, v]) => new Option(n, v, false, v === sel))); if (o.script) Blockly.serialization.workspaces.load(o.script, ws); if (!typing) untangle(); } catch (e) { console.error(e); toast('Some code blocks could not be loaded.'); } finally { Blockly.Events.enable(); ws.clearUndo(); loading = false; }
  Blockly.svgResize(ws); ws.scroll(30, 30); showLua();
}
function setMode(m) { applyLua(); if (test) stop(); mode = m; Blockly.hideChaff(); $('app').classList.toggle('screenmode', m === 'screen'); $('gedit').hidden = $('ghint').hidden = m !== 'screen'; giz.detach(); if (m !== 'screen' && part()) giz.attach(world.parts.get(sel).mesh); $('app').classList.toggle('code', m === 'code'); for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.m === m); showCode(); showList(); showProps(); showGui(); }
for (const b of $('tabs').children) b.onclick = () => setMode(b.dataset.m);

// ---------- keyboard version (Lua) ----------
let typing = localStorage.getItem('bloxro.typing') === '1', luaT;
const scriptOf = () => part() || game, luaNames = () => ({ parts: (game?.parts || []).map(p => [p.name, p.id, p.tool]), guis: env.guis(), vars: game.vars, stats: game.stats, lists: Object.fromEntries(Object.entries(LISTS).filter(([, l]) => Array.isArray(l)).map(([k, l]) => [k, l.map(x => x[1])])) });
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const paint = s => s.replace(/(--\[\[[\s\S]*?(?:\]\]|$)|--[^\n]*)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|\b(and|do|else|elseif|end|false|for|function|if|local|not|or|repeat|return|then|true|until|while)\b|\b(me|player|game|screen|gui|sound|parts|vars|workspace|wait|math)\b|\b(\d+\.?\d*)\b|([&<])/g, (m, c, q, k, b, n) => (c ? `<i class="c">${esc(m)}</i>` : q ? `<i class="q">${esc(m)}</i>` : k ? `<i class="k">${m}</i>` : b ? `<i class="b">${m}</i>` : n ? `<i class="n">${m}</i>` : esc(m)));
function check() { try { const r = fromLua($('luaText').value, luaNames()); drawLua(); return r; } catch (e) { if (!(e.line > 0)) throw e; drawLua(e); return null; } }
function drawLua(err) {
  const v = $('luaText').value, n = v.split('\n').length; $('luaHi').innerHTML = paint(v) + '\n'; $('luaNum').innerHTML = Array.from({ length: n }, (_, i) => (err && err.line === i + 1 ? `<b>${i + 1}</b>` : i + 1)).join('\n');
  $('luaErr').textContent = err ? `Line ${err.line}: ${err.message}` : '✓ Looks good'; $('luaErr').className = err ? 'bad' : ''; roll();
}
const roll = () => { const t = $('luaText'); $('luaHi').style.transform = `translate(${-t.scrollLeft}px,${-t.scrollTop}px)`; $('luaNum').style.transform = `translateY(${-t.scrollTop}px)`; };
// what was typed last time, unless something it mentions has been renamed or removed since
function typed(s) { const t = s.script?.lua; if (t === undefined) return; try { const n = luaNames(); return toLua(fromLua(t, n).script, n) === toLua(s.script, n) ? t : undefined; } catch { return; } }
function showLua() {
  $('kb').textContent = typing ? '🧩 Block version' : '⌨️ Keyboard version';
  if (!typing) return; const s = scriptOf(); $('luaText').value = s.luaBad ?? typed(s) ?? toLua(s.script, luaNames()); luaDirty = false; $('luaText').scrollTop = $('luaText').scrollLeft = 0; check();
}
// Save what was typed. Typos are kept as text, and the last good version keeps running.
function applyLua() {
  if (!luaDirty) return; luaDirty = false; const s = scriptOf(), r = check(), text = $('luaText').value; if (!r) { s.luaBad = text; return; }
  delete s.luaBad; for (const k of ['vars', 'stats']) for (const v of r[k]) if (!game[k].includes(v)) game[k].push(v);
  const loose = (s.script?.blocks?.blocks || []).filter(b => !HATTYPES.has(b.type)); // blocks lying around unconnected
  if (loose.length) { r.script ||= { blocks: { languageVersion: 0, blocks: [] } }; r.script.blocks.blocks.push(...loose); } if (r.script) r.script.lua = text; s.script = r.script; commit(); showList();
}
const HATTYPES = new Set(DEFS.filter(d => d[2] === 'hat').map(d => d[0]));
$('kb').onclick = () => {
  Blockly.hideChaff();
  if (typing) { applyLua(); const s = scriptOf(); if (s.luaBad !== undefined) { if (!confirm(`${$('luaErr').textContent}\n\nBlocks can't show code with a mistake in it. Go back to blocks anyway? What you typed since the last working version will be lost.`)) return; delete s.luaBad; } }
  typing = !typing; localStorage.setItem('bloxro.typing', typing ? '1' : '0'); showCode();
};
$('luaText').oninput = () => { luaDirty = true; drawLua(); clearTimeout(luaT); luaT = setTimeout(check, 350); }; $('luaText').onscroll = roll; $('luaText').onblur = applyLua;
$('luaText').onkeydown = e => {
  const t = e.target, a = t.selectionStart, line = t.value.slice(0, a).split('\n').at(-1), type = s => document.execCommand('insertText', false, s);
  if (e.key === 'Tab') { e.preventDefault(); type('  '); } else if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); type('\n' + line.match(/^\s*/)[0] + (/(\bdo|\bthen|\belse|\brepeat|function\s*\([^)]*\))\s*$/.test(line) ? '  ' : '')); }
};
{ // tap-to-insert list, made from the same table the translator uses
  const eg = { 'f:DIR:dir': '"up"', 'f:AXIS:axis': '"y"', 'f:KEY:key': '"e"', 'f:AT:at': '"top"', 'f:S:sound': '"coin"', 'f:MSG': '"go!"', 'f:M:mat': '"neon"', 'f:COLOR:#': '"#ff4757"', 't:TEXT': '"Hello!"', 'v:SECS': '2', 'v:X': '0', 'v:Y': '5', 'v:Z': '0', 'b:S:solid:ghost': 'true', 'p:TARGET': 'me', 'p:TOOL': 'parts.Sword', 'p:P': 'parts.Block', 'v:R': '8' }, ex = a => a.map(x => eg[x] || '10').join(', ');
  const say = t => DEFS.find(d => d[0] === t)?.[3].replace(/\{\w+=~?"?([^"}]*)"?\}/g, '$1').replace(/\{[^}]*\}/g, '…') || '';
  const groups = [['Events', Object.entries(HATS).map(([k, [t, ...a]]) => [`${k}(${ex(a)}${a.length ? ', ' : ''}function(${['ev_start', 'ev_msg', 'ev_clone'].includes(t) ? '' : 'player'})\n  \nend)`, say(t)]).concat([['gui.Button.onClick(function(player)\n  \nend)', 'when button clicked']])],
    ['Do things', Object.entries(CALLS).map(([k, [t, ...a]]) => [`${k}(${ex(a)})`, say(t)])], ['Change things', Object.entries(SETS).map(([k, [t, ...a]]) => [`${k} = ${ex(a)}`, say(t)]).concat([['gui.Name.text = "Hello!"', 'set screen text'], ['gui.Name.visible = false', 'hide / show'], ['gui.Bar.value = 50', 'fill a bar'], ['gui.Name.color = "#ff4757"', 'set color'], ['gui.Name.move(50, 50)', 'move on screen'], ['score = 0', 'a variable everyone shares'], ['player.stats.Coins = player.stats.Coins + 1', 'leaderboard score']])],
    ['Know things', Object.entries(GETS).map(([k, [t]]) => [k, say(t)]).concat([['player.holding(parts.Sword)', 'player is holding it?'], ['game.keyDown("e")', 'key is down?'], ['math.random(1, 10)', 'random number'], ['math.round(1.5)', 'round'], ['"hello! my name is " .. player.name', 'join text']])],
    ['Make new things', [['workspace.add("box", 0, 20, 0, function(me)\n  me.color = "#ff4757"\n  me.falls = true\n  wait(5)\n  me.delete()\nend)', 'create a block'], ['workspace.copy(parts.Block, 0, 10, 0)', 'copy something you built'], ['workspace.add("ball", player.aimX, player.aimY + 2, player.aimZ)', 'create it where they clicked']]],
    ['Loops and ifs', [['for i = 1, 10 do\n  \nend', 'repeat 10 times'], ['while true do\n  wait(1)\nend', 'forever'], ['if player.health < 50 then\n  \nelse\n  \nend', 'if / else'], ['repeat wait() until me.touched', 'wait until']]]];
  for (const [g, list] of groups) { el('b', '', $('luaList'), g); for (const [code, why] of list) { const b = el('button', '', $('luaList')); el('code', '', b, code.split('\n')[0] + (code.includes('\n') ? ' …' : '')); el('small', '', b, why); b.onclick = () => { const t = $('luaText'); t.focus(); const at = t.selectionStart, ind = t.value.slice(0, at).split('\n').at(-1).match(/^\s*/)[0]; document.execCommand('insertText', false, code.replace(/\n/g, '\n' + ind)); }; } }
}

// ---------- Screen tab: design what players see on their screen ----------
const G = () => game.gui.find(g => g.id === gsel), gels = new Map();
const NEWGUI = { text: { name: 'Text', label: '🔤 Text', w: 30, h: 10, text: 'Hello!', font: 7 }, button: { name: 'Button', label: '🔘 Button', w: 22, h: 11, text: 'Click me!', color: '#18b663' }, bar: { name: 'Bar', label: '📊 Bar', w: 30, h: 6, text: '', color: '#ff4757', font: 4 }, box: { name: 'Box', label: '⬛ Box', w: 40, h: 40, text: '', color: '#1d1b3a' }, emoji: { name: 'Emoji', type: 'text', label: '😎 Emoji', w: 12, h: 16, text: '😎', font: 14 } };
const gname = (n, not) => { let k = n, i = 2; while (game.gui.some(g => g !== not && g.name === k)) k = `${n} ${i++}`; return k; };
for (const [t, d] of Object.entries(NEWGUI)) el('button', '', $('gtools'), d.label).onclick = () => { if (game.gui.length >= 100) return toast('That is a lot of screen things! 100 is the most.'); const k = game.gui.length % 6 * 4; const g = cleanGui({ type: t, ...d, id: newId(), name: gname(d.name), x: 34 + k, y: 28 + k }); if (t === 'box') game.gui.unshift(g); else game.gui.push(g); gsel = g.id; commit(); showGui(); showList(); showProps(); };
function showGui() {
  const box = $('gedit'); box.replaceChildren(); gels.clear(); if (mode !== 'screen') return;
  for (const g of game.gui) { const e = el('div', '', box); gels.set(g.id, e); placeGui(g); e.onpointerdown = ev => dragGui(ev, g, e, false); }
}
function placeGui(g) { const e = gels.get(g.id); if (!e) return; drawGui(e, g); e.hidden = false; e.classList.toggle('off', !g.visible); e.classList.toggle('sel', g.id === gsel); e.querySelector('u')?.remove(); if (g.id === gsel) { const h = el('u', '', e); h.onpointerdown = ev => dragGui(ev, g, e, true); } }
function dragGui(ev, g, e, size) {
  ev.preventDefault(); ev.stopPropagation(); document.activeElement?.blur(); if (gsel !== g.id) { const old = G(); gsel = g.id; if (old) placeGui(old); placeGui(g); showList(); showProps(); }
  const r = $('gedit').getBoundingClientRect(), s = { ...g }, x0 = ev.clientX, y0 = ev.clientY, q = v => (snapOn ? Math.round(v) : Math.round(v * 10) / 10), lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const mv = m => { const dx = (m.clientX - x0) / r.width * 100, dy = (m.clientY - y0) / r.height * 100; if (size) { g.w = lim(q(s.w + dx), 2, 100); g.h = lim(q(s.h + dy), 2, 100); } else { g.x = lim(q(s.x + dx), -g.w / 2, 100 - g.w / 2); g.y = lim(q(s.y + dy), -g.h / 2, 100 - g.h / 2); } drawGui(e, g); e.hidden = false; e.classList.add('sel'); };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); placeGui(g); commit(); showProps(); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
$('gedit').onpointerdown = () => { const o = G(); gsel = null; if (o) placeGui(o); showList(); showProps(); };
function removeGui() { game.gui = game.gui.filter(g => g.id !== gsel); gsel = null; commit(); showGui(); showList(); showProps(); }
function showGuiList() { const L = $('list'); L.replaceChildren(); if (!game.gui.length) el('p', '', L, 'Nothing on screen yet. Add some text or a button!'); for (const g of [...game.gui].reverse()) { const b = el('button', '', L); el('i', '', b).style.background = g.type === 'text' ? g.textColor : g.color; el('span', '', b, g.name); b.setAttribute('aria-pressed', g.id === gsel); b.onclick = () => { gsel = g.id; showGui(); showList(); showProps(); }; } }
function showGuiProps() {
  const P = $('props'); P.replaceChildren(); const g = G(); if (!g) { el('h3', '', P, 'Your screen'); el('p', '', P, 'Pick something to change it. To make a button do things, go to Code and use "when button clicked" in the Screen blocks.').style.margin = 0; return; }
  const row = (t, type, k, f) => { const l = el('label', '', P); el('span', '', l, t); const i = el(type === 'area' ? 'textarea' : 'input', '', l); if (type === 'area') i.rows = 2; else i.type = type; if (type === 'checkbox') i.checked = g[k]; else i.value = g[k]; i.oninput = () => { g[k] = type === 'checkbox' ? i.checked : type === 'number' || type === 'range' ? +i.value || 0 : i.value; f?.(); placeGui(g); if (k !== 'text') showList(); }; i.onchange = () => { if (k === 'name') i.value = g.name = gname(g.name.trim().slice(0, 36) || 'Thing', g); if (type === 'number') i.value = g[k] = cleanGui(g)[k]; placeGui(g); commit(); showList(); }; return i; };
  if (g.type === 'button') el('button', 'blue', P, '🧩 Make it do something').onclick = () => { sel = 'game'; const used = JSON.stringify([game.script, ...game.parts.map(p => p.script)]).includes(`"gu_click"`) && JSON.stringify([game.script, ...game.parts.map(p => p.script)]).includes(`"G":"${g.id}"`); if (!used) { game.script ||= { blocks: { languageVersion: 0, blocks: [] } }; delete game.script.lua; const bs = game.script.blocks.blocks; bs.push({ type: 'gu_click', id: newId(), fields: { G: g.id }, x: 30, y: bs.reduce((m, b) => Math.max(m, b.y || 0), -270) + 300 }); commit(); } setMode('code'); };
  row('Name', 'text', 'name').maxLength = 36; row('Text', 'area', 'text').maxLength = 200; if (g.type !== 'text') row('Color', 'color', 'color'); row('Text color', 'color', 'textColor'); const f = row('Text size', 'range', 'font'); f.min = 2; f.max = 30; if (g.type === 'bar') row('Filled %', 'range', 'value'); row('Showing', 'checkbox', 'visible');
  for (const [t, k] of [['Across %', 'x'], ['Down %', 'y'], ['Wide %', 'w'], ['Tall %', 'h']]) row(t, 'number', k);
  const b = el('div', 'row', P), order = d => { const i = game.gui.indexOf(g); game.gui.splice(i, 1); if (d) game.gui.push(g); else game.gui.unshift(g); commit(); showGui(); showList(); };
  for (const [t, fn] of [['Copy', () => { const c = { ...g, id: newId(), name: gname(g.name), x: g.x + 3, y: g.y + 3 }; game.gui.push(c); gsel = c.id; commit(); showGui(); showList(); showProps(); }], ['To front', () => order(1)], ['To back', () => order(0)], ['Delete', removeGui]]) el('button', '', b, t).onclick = fn;
}

// ---------- undo + autosave ----------
const store = () => JSON.parse(localStorage.getItem('bloxro.projects') || '{}');
let saveT, now = '';
function commit() { const s = JSON.stringify(game); if (s === now) return; past.push(now); if (past.length > 80) past.shift(); future = []; now = s; clearTimeout(saveT); saveT = setTimeout(save, 400); }
function save() { const all = store(); all[project.id] = { ...project, game, updated: Date.now() }; try { localStorage.setItem('bloxro.projects', JSON.stringify(all)); } catch { toast('Out of save space! Use "Save to a file".'); } }
function travel(from, to) { if (test) return; if (mode === 'code') return typing ? ($('luaText').focus(), document.execCommand(from === future ? 'redo' : 'undo')) : ws.undo(from === future); if (!from.length) return; to.push(now); now = from.pop(); game = JSON.parse(now); rebuild(); clearTimeout(saveT); saveT = setTimeout(save, 400); }
function rebuild() { giz.detach(); world.clear(); world.setSky(game.settings.sky); for (const p of game.parts) world.add(p); $('gname').value = game.name; select(sel); showGui(); }
function openGame(g, meta = {}) { stop(); clearTimeout(saveT); if (project && now) save(); project = { id: meta.id || newId(), published: meta.published }; luaDirty = false; game = cleanGame(g); { const seen = []; for (const p of game.parts) { let n = p.name, i = 2; while (seen.includes(n)) n = `${p.name.slice(0, 36)} ${i++}`; seen.push(p.name = n); } } sel = 'game'; gsel = null; past = []; future = []; now = JSON.stringify(game); orbit.target.set(0, 0, -12); camera.position.set(28, 26, 38); rebuild(); showCode(); save(); localStorage.setItem('bloxro.last', project.id); }
$('undo').onclick = () => travel(past, future); $('redo').onclick = () => travel(future, past); $('gname').oninput = e => { game.name = e.target.value || 'My Game'; }; $('gname').onchange = commit; addEventListener('beforeunload', () => { applyLua(); if (project) save(); });

// ---------- play test ----------
function start() {
  applyLua(); if (typing && mode === 'code' && scriptOf().luaBad) toast('Your typed code has a mistake, so this plays the last version that worked.');
  let client; const room = new Room(structuredClone(game), (id, m) => { const c = structuredClone(m); queueMicrotask(() => client.receive(c)); });
  giz.detach(); document.body.classList.add('testing'); $('test').hidden = false; $('view').classList.add('playing'); client = new GameClient($('test'), { send: m => room.message('me', m) }); room.join('me', getName(), getAvatar());
  let last = performance.now(), acc = 0; const clock = setInterval(() => { const t = performance.now(); acc = Math.min(0.25, acc + (t - last) / 1000); last = t; while (acc > 1 / 30) { acc -= 1 / 30; room.tick(); } }, 16);
  test = { client, clock, room }; $('run').textContent = '■ Stop'; $('run').classList.add('on'); $('run').blur(); $('test').focus();
}
function stop() { if (!test) return; clearInterval(test.clock); test.client.destroy(); test = null; document.body.classList.remove('testing'); $('test').hidden = true; $('view').classList.remove('playing'); $('run').textContent = '▶ Play'; $('run').classList.remove('on'); select(sel); }
// Phones can swallow the click right after a block is dropped, so touch acts on finger-up.
let touched = false; const flip = () => (test ? stop() : start());
$('run').onpointerdown = () => { touched = false; };
$('run').onpointerup = e => { if (e.pointerType === 'touch') { touched = true; flip(); } };
$('run').onclick = () => { if (touched) touched = false; else flip(); }; // a tap already counted above, however late its click arrives

// ---------- toolbar + keys ----------
const tool = t => { giz.setMode(t); giz.setSpace(t === 'translate' ? 'world' : 'local'); for (const b of $('modes').querySelectorAll('[data-t]')) b.setAttribute('aria-pressed', b.dataset.t === t); };
for (const b of $('modes').querySelectorAll('[data-t]')) b.onclick = () => tool(b.dataset.t);
$('snap').onclick = () => { snapOn = !snapOn; $('snap').setAttribute('aria-pressed', snapOn); snap(); };
addEventListener('keydown', e => {
  if (mode === 'screen' && !test && gsel && (e.key === 'Delete' || e.key === 'Backspace') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { e.preventDefault(); return removeGui(); }
  if (test || mode === 'code' || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === 'z') { e.preventDefault(); if (e.shiftKey) travel(future, past); else travel(past, future); } else if (c && k === 'y') { e.preventDefault(); travel(future, past); } else if (mode === 'screen') return; else if (c && k === 'd') { e.preventDefault(); dup(); } else if (c) return;
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); removeSel(); } else if (k === 'f') focusSel(); else if ('123'.includes(k)) tool(['translate', 'scale', 'rotate'][k - 1]);
});

// ---------- open / save / publish ----------
for (const [, t] of Object.entries(TEMPLATES)) el('button', '', $('templates'), t.title).onclick = () => { openGame(t.make()); $('openDlg').close(); };
$('open').onclick = () => {
  save(); const L = $('projects'); L.replaceChildren();
  for (const [id, p] of Object.entries(store()).sort((a, b) => b[1].updated - a[1].updated)) { const r = el('div', 'proj', L), b = el('button', '', r, p.game.name + (id === project.id ? ' (open now)' : '')); b.onclick = () => { if (id !== project.id) openGame(p.game, p); $('openDlg').close(); }; if (id !== project.id) { const d = el('button', '', r, '🗑'); d.setAttribute('aria-label', 'Delete ' + p.game.name); d.onclick = () => { if (confirm(`Delete "${p.game.name}" from this computer?`)) { const a = store(); delete a[id]; localStorage.setItem('bloxro.projects', JSON.stringify(a)); r.remove(); } }; } }
  $('openDlg').showModal();
};
$('saveFile').onclick = () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(game)], { type: 'application/json' })); a.download = game.name.replace(/[^\w -]/g, '') + '.bloxro'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('loadFile').onclick = () => $('file').click(); $('file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const g = JSON.parse(await f.text()); if (!Array.isArray(g.parts)) throw 0; openGame(g); $('openDlg').close(); } catch { toast("That file isn't a Bloxro game."); } };
$('publish').onclick = () => { stop(); if (STATIC) $('pubWhere').textContent = 'It will show up in your Games list in this browser. To share it, use Games > Save to a file, or publish from the Bloxro Studio app.'; $('pubForm').hidden = false; $('pubDone').hidden = true; $('pubName').value = game.name; $('pubDesc').value = game.desc; $('pubBy').value = getName(); $('pubDlg').showModal(); };
function picture() { gh.visible = grid.visible = outline.visible = false; const s = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(), a = camera.aspect; renderer.setPixelRatio(1); renderer.setSize(640, 360, false); camera.aspect = 16 / 9; camera.updateProjectionMatrix(); renderer.render(scene, camera); const u = cv.toDataURL('image/jpeg', 0.8); renderer.setPixelRatio(pr); renderer.setSize(s.x, s.y, false); camera.aspect = a; camera.updateProjectionMatrix(); gh.visible = grid.visible = true; return u; }
$('pubForm').onsubmit = async e => {
  e.preventDefault(); const b = e.submitter; b.disabled = true; game.name = $('pubName').value; game.desc = $('pubDesc').value; setName($('pubBy').value.trim() || getName()); $('gname').value = game.name; commit();
  try { const r = await api('games', 'POST', { id: project.published, author: getName(), game, thumb: picture() }); project.published = r.id; save(); const u = new URL('play.html?id=' + r.id, location.href).href; $('link').href = u; $('link').textContent = u; $('pubForm').hidden = true; $('pubDone').hidden = false; } catch (err) { toast(err.message); } finally { b.disabled = false; }
};
const last = store()[localStorage.getItem('bloxro.last')]; if (last) openGame(last.game, last); else openGame(TEMPLATES.baseplate.make());
window.studio = { get game() { return game; }, get test() { return test; }, ws, select, setMode, toLua, camera, orbit, picture, openGame, TEMPLATES };
