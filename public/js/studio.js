// Bloxro Studio: build in 3D, snap code together, press Play, publish.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { World } from './world.js';
import { GameClient } from './client.js';
import { Room, cleanGame, MATERIALS, SKIES, SHAPES } from '../shared/room.js';
import { TEMPLATES, PREFABS } from '../shared/templates.js';
import { STATIC, api, getName, setName, getAvatar, toast } from './me.js';

const Blockly = window.Blockly;
// the colour picker plugin is built for <script> tags that provide require()
const mod = { exports: {} };
new Function('module', 'exports', 'require', await (await fetch('vendor/field-colour/index.js')).text())(mod, mod.exports, () => Blockly);
window.FieldColour = mod.exports.FieldColour;
const { env, setup, toolbox, varFlyout, theme } = await import('./blocks.js');

const $ = i => document.getElementById(i), el = (t, c, p, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; p?.append(e); return e; };
const newId = () => 'p' + crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 14);
let project = null, game = null, sel = 'game', mode = 'build', test = null, past = [], future = [], snapOn = true, loading = false;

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
cv.addEventListener('pointerup', e => { if (!downAt || e.button !== 0 || giz.dragging || giz.axis || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return; const r = cv.getBoundingClientRect(); const h = cast((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); select(h ? h.object.userData.id : 'game'); });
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
for (const s of SHAPES) { const [name, size, color] = defaults[s], b = el('button', '', $('shapes')); const i = el('i', '', b); i.style.cssText = `background:${s === 'spawn' ? '#ffb800' : color};border-radius:${s === 'ball' ? '50%' : s === 'cylinder' ? '6px/3px' : '3px'};${s === 'wedge' ? 'clip-path:polygon(0 100%,100% 0,100% 100%)' : ''}`; b.append(name); b.onclick = () => addPart({ shape: s, name, size, color }); }
for (const f of PREFABS) { const b = el('button', '', $('prefabs')), p = f.make(); el('i', '', b).style.background = p.color; b.append(f.label); b.onclick = () => { if (f.stat && !game.stats.includes(f.stat)) game.stats.push(f.stat); addPart(f.make(), null, f.lift); }; }

function select(id) {
  sel = part(id) ? id : 'game'; const e = world.parts.get(sel); if (e && !test) giz.attach(e.mesh); else giz.detach();
  showList(); showProps(); showCode();
}
function showList() {
  const L = $('list'); L.replaceChildren(); const row = (id, name, color, code) => { const b = el('button', '', L); if (color) el('i', '', b).style.background = color; el('span', '', b, name); if (code) el('em', '', b, '🧩').title = 'Has code'; b.setAttribute('aria-pressed', sel === id); b.onclick = () => select(id); b.ondblclick = focusSel; return b; };
  row('game', '🌍 Whole Game', null, game.script); let on; for (const p of game.parts) { const b = row(p.id, p.name, p.color, p.script); if (p.id === sel) on = b; } on?.scrollIntoView({ block: 'nearest' });
}
function focusSel() { const p = part(); if (!p) return; const t = new THREE.Vector3(...p.pos), d = camera.position.clone().sub(orbit.target).setLength(Math.max(12, Math.max(...p.size) * 1.6)); orbit.target.copy(t); camera.position.copy(t).add(d); }
function showProps() {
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
  inp('Name', 'text', p.name, v => set('name', v.slice(0, 40) || 'Block')).maxLength = 40; inp('Color', 'color', p.color, v => set('color', v));
  if (p.shape !== 'spawn') drop('Made of', MATERIALS, p.material, v => set('material', v));
  for (const [k, t] of [['pos', 'Where'], ['size', 'Size'], ['rot', 'Turned']]) { const w = el('div', 'xyz', lab(t)); p[k].forEach((v, i) => { const n = el('input', '', w); n.type = 'number'; n.step = k === 'rot' ? 15 : 0.5; n.value = v; n.setAttribute('aria-label', `${t} ${'xyz'[i]}`); n.oninput = () => { const a = [...p[k]]; a[i] = k === 'size' ? Math.min(2000, Math.max(0.1, +n.value || 0.1)) : +n.value || 0; set(k, a); }; n.onchange = commit; }); }
  const o = inp('See-thru', 'range', 100 - p.opacity * 100, v => set('opacity', 1 - v / 100)); o.min = 0; o.max = 100;
  inp('Label', 'text', p.label, v => set('label', v)).maxLength = 80; inp('Solid', 'checkbox', p.solid, v => set('solid', v)); inp('Falls', 'checkbox', !p.anchored, v => set('anchored', !v));
  const r = el('div', 'row', P); for (const [t, f] of [['Copy', dup], ['Look at', focusSel], ['Delete', removeSel]]) el('button', '', r, t).onclick = f;
}

// ---------- code blocks ----------
env.vars = () => game?.vars || []; env.stats = () => game?.stats || []; env.parts = () => (game?.parts || []).map(p => [p.name, p.id]);
setup(); await document.fonts.load('900 16px Nunito');
const small = matchMedia('(max-width: 860px), (max-height: 520px)').matches;
const ws = Blockly.inject('blockly', { toolbox: toolbox(), theme: theme(), renderer: 'zelos', media: 'vendor/blockly/media/', trashcan: true, disable: false, comments: false, zoom: { controls: !small, pinch: true, wheel: true, startScale: 0.75, minScale: 0.3, maxScale: 2 }, grid: { spacing: 40, length: 2, colour: '#ccd8e8' }, move: { scrollbars: true, drag: true, wheel: false } });
$('codePick').onchange = e => select(e.target.value);
ws.registerToolboxCategoryCallback('BLX_VARS', varFlyout);
const ask = title => new Promise(ok => { const d = $('askDlg'); $('askT').textContent = title; $('askI').value = ''; d.returnValue = ''; d.showModal(); d.onclose = () => ok(d.returnValue === 'ok' ? $('askI').value.trim() : ''); });
for (const [k, l, t] of [['NEW_VAR', 'vars', 'Name your variable'], ['NEW_STAT', 'stats', 'Name your score (like Coins)']]) ws.registerButtonCallback(k, async () => { const n = await ask(t); if (n && !game[l].includes(n)) { game[l].push(n); commit(); } setTimeout(() => { const tb = ws.getToolbox(); tb.clearSelection(); tb.setSelectedItem(tb.getToolboxItems().at(-1)); }, 60); });
ws.addChangeListener(e => { if (loading || e.isUiEvent) return; const s = Blockly.serialization.workspaces.save(ws), code = s.blocks?.blocks?.length ? s : null, o = part() || game; if (JSON.stringify(o.script) === JSON.stringify(code)) return; const had = !!o.script; o.script = code; commit(); if (had !== !!code) showList(); });
function showCode() {
  if (mode !== 'code') return; loading = true; Blockly.Events.disable();
  try { ws.clear(); const o = part() || game; $('codePick').replaceChildren(...[['🌍 Whole Game', 'game'], ...env.parts()].map(([n, v]) => new Option(n, v, false, v === sel))); if (o.script) Blockly.serialization.workspaces.load(o.script, ws); } catch (e) { console.error(e); toast('Some code blocks could not be loaded.'); } finally { Blockly.Events.enable(); ws.clearUndo(); loading = false; }
  Blockly.svgResize(ws); ws.scroll(30, 30);
}
function setMode(m) { mode = m; Blockly.hideChaff(); $('app').classList.toggle('code', m === 'code'); for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.m === m); showCode(); showList(); }
for (const b of $('tabs').children) b.onclick = () => setMode(b.dataset.m);

// ---------- undo + autosave ----------
const store = () => JSON.parse(localStorage.getItem('bloxro.projects') || '{}');
let saveT, now = '';
function commit() { const s = JSON.stringify(game); if (s === now) return; past.push(now); if (past.length > 80) past.shift(); future = []; now = s; clearTimeout(saveT); saveT = setTimeout(save, 400); }
function save() { const all = store(); all[project.id] = { ...project, game, updated: Date.now() }; try { localStorage.setItem('bloxro.projects', JSON.stringify(all)); } catch { toast('Out of save space! Use "Save to a file".'); } }
function travel(from, to) { if (test) return; if (mode === 'code') return ws.undo(from === future); if (!from.length) return; to.push(now); now = from.pop(); game = JSON.parse(now); rebuild(); clearTimeout(saveT); saveT = setTimeout(save, 400); }
function rebuild() { giz.detach(); world.clear(); world.setSky(game.settings.sky); for (const p of game.parts) world.add(p); $('gname').value = game.name; select(sel); }
function openGame(g, meta = {}) { stop(); clearTimeout(saveT); if (project && now) save(); project = { id: meta.id || newId(), published: meta.published }; game = cleanGame(g); sel = 'game'; past = []; future = []; now = JSON.stringify(game); orbit.target.set(0, 0, -12); camera.position.set(28, 26, 38); rebuild(); showCode(); save(); localStorage.setItem('bloxro.last', project.id); }
$('undo').onclick = () => travel(past, future); $('redo').onclick = () => travel(future, past); $('gname').oninput = e => { game.name = e.target.value || 'My Game'; }; $('gname').onchange = commit; addEventListener('beforeunload', () => project && save());

// ---------- play test ----------
function start() {
  let client; const room = new Room(structuredClone(game), (id, m) => { const c = structuredClone(m); queueMicrotask(() => client.receive(c)); });
  giz.detach(); document.body.classList.add('testing'); $('test').hidden = false; $('view').classList.add('playing'); client = new GameClient($('test'), { send: m => room.message('me', m) }); room.join('me', getName(), getAvatar());
  let last = performance.now(), acc = 0; const clock = setInterval(() => { const t = performance.now(); acc = Math.min(0.25, acc + (t - last) / 1000); last = t; while (acc > 1 / 30) { acc -= 1 / 30; room.tick(); } }, 16);
  test = { client, clock, room }; $('run').textContent = '■ Stop'; $('run').classList.add('on'); $('run').blur(); $('test').focus();
}
function stop() { if (!test) return; clearInterval(test.clock); test.client.destroy(); test = null; document.body.classList.remove('testing'); $('test').hidden = true; $('view').classList.remove('playing'); $('run').textContent = '▶ Play'; $('run').classList.remove('on'); select(sel); }
// Phones can swallow the click right after a block is dropped, so touch acts on finger-up.
let touched = 0; const flip = () => (test ? stop() : start());
$('run').onpointerup = e => { if (e.pointerType === 'touch') { touched = Date.now(); flip(); } };
$('run').onclick = () => { if (Date.now() - touched > 700) flip(); };

// ---------- toolbar + keys ----------
const tool = t => { giz.setMode(t); giz.setSpace(t === 'translate' ? 'world' : 'local'); for (const b of $('modes').querySelectorAll('[data-t]')) b.setAttribute('aria-pressed', b.dataset.t === t); };
for (const b of $('modes').querySelectorAll('[data-t]')) b.onclick = () => tool(b.dataset.t);
$('snap').onclick = () => { snapOn = !snapOn; $('snap').setAttribute('aria-pressed', snapOn); snap(); };
addEventListener('keydown', e => {
  if (test || mode === 'code' || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return; const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === 'z') { e.preventDefault(); if (e.shiftKey) travel(future, past); else travel(past, future); } else if (c && k === 'y') { e.preventDefault(); travel(future, past); } else if (c && k === 'd') { e.preventDefault(); dup(); } else if (c) return;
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
window.studio = { get game() { return game; }, get test() { return test; }, ws, select, setMode, camera, orbit, picture, openGame, TEMPLATES };
