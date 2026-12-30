import * as THREE from 'three';
import { Buddy } from './world.js';
import { HATS, FACES } from '../shared/room.js';
import { STATIC, api, getName, setName, getAvatar, setAvatar, toast } from './me.js';
const $ = i => document.getElementById(i), el = (t, c, p, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; p?.append(e); return e; };
let games = [];
function draw() {
  const q = $('search').value.toLowerCase(), list = games.filter(g => (g.name + ' ' + g.author).toLowerCase().includes(q)); $('games').replaceChildren();
  if (!list.length) el('p', '', $('games'), q ? 'No games found. Maybe YOU should make it!' : 'No games yet.');
  for (const g of list) {
    const c = el('article', 'card', $('games')), url = 'play.html?id=' + encodeURIComponent(g.id), a = el('a', 'pic', c); a.href = url; a.tabIndex = -1; const im = el('img', '', a); im.src = g.thumb; im.alt = ''; im.loading = 'lazy'; if (g.online) el('span', 'live', a, `${g.online} playing`);
    const i = el('div', 'info', c); el('h3', '', i, g.name); el('small', '', i, `by ${g.author} · ${g.visits} visit${g.visits === 1 ? '' : 's'}`);
    const r = el('div', 'row', i), go = el('a', 'btn go', r, '▶ Play'); go.href = url; go.setAttribute('aria-label', 'Play ' + g.name);
    const like = el('button', g.liked ? 'liked' : '', r, `${g.liked ? '❤️' : '🤍'} ${g.likes}`); like.setAttribute('aria-label', 'Like ' + g.name); like.onclick = async () => { try { Object.assign(g, await api(`games/${g.id}/like`, 'POST')); draw(); } catch (e) { toast(e.message); } };
    if (g.mine) { const d = el('button', '', r, '🗑'); d.title = 'Delete my game'; d.setAttribute('aria-label', 'Delete ' + g.name); d.onclick = async () => { if (!confirm(`Delete "${g.name}" forever?`)) return; try { await api('games/' + g.id, 'DELETE'); load(); } catch (e) { toast(e.message); } }; }
  }
}
async function load() {
  try { games = await api('games'); } catch (e) { return toast(e.message); }
  games.sort((a, b) => b.online - a.online || b.likes - a.likes || b.visits - a.visits || b.updated - a.updated); draw();
  const h = games[0]; if (h) { $('hero').style.backgroundImage = `url("${h.thumb}")`; $('heroName').textContent = h.name; $('heroDesc').textContent = h.desc || 'Jump in and play!'; $('heroGo').href = 'play.html?id=' + h.id; }
}
$('search').oninput = draw; load(); setInterval(() => { if (!document.hidden && !$('search').value) load(); }, 15000);

// ---- buddy maker ----
const a = getAvatar(), view = $('buddyView'), R = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 0.1, 100); view.append(R.domElement); R.setPixelRatio(Math.min(2, devicePixelRatio));
scene.add(new THREE.HemisphereLight('#fff', '#99a', 2.2)); const sun = new THREE.DirectionalLight('#fff', 2.2); sun.position.set(-3, 6, -6); scene.add(sun); cam.position.set(0, 4, -14); cam.lookAt(0, 3, 0);
let buddy, spin = 0.4, drag = null; const rebuild = () => { buddy?.dispose(); buddy = new Buddy(a); scene.add(buddy.root); setAvatar(a); }; rebuild();
R.domElement.onpointerdown = e => { drag = e.clientX; R.domElement.setPointerCapture(e.pointerId); }; R.domElement.onpointermove = e => { if (drag !== null) { spin += (e.clientX - drag) * 0.012; drag = e.clientX; } }; R.domElement.onpointerup = () => { drag = null; };
new ResizeObserver(() => { const w = view.clientWidth, h = view.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }).observe(view);
let last = performance.now(), seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; }).observe(view);
R.setAnimationLoop(() => { const n = performance.now(), dt = Math.min(.1, (n - last) / 1000); last = n; if (!seen) return; buddy.root.rotation.y = spin; buddy.animate(dt, 0); R.render(scene, cam); });
for (const [k, t] of [['skin', 'Skin'], ['shirt', 'Shirt'], ['pants', 'Pants'], ['hatColor', 'Hat']]) { const l = el('label', '', $('colors'), t), i = el('input', '', l); i.type = 'color'; i.value = a[k]; i.oninput = () => { a[k] = i.value; rebuild(); }; }
for (const [k, opts] of [['face', FACES], ['hat', HATS]]) for (const o of opts) { const b = el('button', '', $(k), o); b.setAttribute('aria-pressed', a[k] === o); b.onclick = () => { a[k] = o; for (const c of $(k).children) c.setAttribute('aria-pressed', c === b); rebuild(); }; }
const who = () => { $('who').textContent = '👋 ' + getName(); }; who(); $('who').onclick = () => { location.hash = 'buddy'; }; $('name').value = getName(); $('name').onchange = e => { if (e.target.value.trim()) setName(e.target.value.trim()); who(); };

// ---- downloads and friends ----
const app = window.bloxroApp; if (app) { document.querySelectorAll('.web').forEach(e => { e.hidden = true; }); $('joinForm').hidden = false; $('joinForm').onsubmit = async e => { e.preventDefault(); const r = await app.join($('addr').value); if (r) toast(r); }; $('home').onclick = () => app.join(''); }
if (STATIC) { $('solo').hidden = false; document.querySelector('.online').hidden = $('lan').hidden = true; }
api('info').then(i => { $('ver').textContent = 'v' + i.version; $('dlPlayer').href = i.downloads.player; $('dlStudio').href = i.downloads.studio; const here = !/^(localhost|127\.)/.test(location.hostname); for (const u of here ? [location.origin] : i.lan) el('code', '', $('lan'), u); if (!$('lan').children.length) $('lan').textContent = 'Connect to wifi first, then your address shows up here.'; }).catch(() => {});
