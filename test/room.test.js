import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { Room, SUPPORTED, cleanGame } from '../shared/room.js';
import { TEMPLATES, PREFABS, B, script } from '../shared/templates.js';
import { filterText } from '../server/filter.js';
import { stale } from '../scripts/site.js';
import { startServer } from '../server/index.js';

const N = n => ({ block: { type: 'num', fields: { NUM: n } } });
const HATS = ['gu_click', 'tl_use', 'tl_equip', 'sv_loaded'], known = n => n.startsWith('ev_') || HATS.includes(n) || SUPPORTED.includes(n), blocks = l => (JSON.stringify(l).match(/"type":"\w+_\w+"/g) || []).map(x => x.slice(8, -1));
const make = (parts, extra) => { const out = []; const r = new Room({ parts, ...extra }, (id, m) => out.push({ id, ...m })); return { r, out }; };
const run = (r, s) => { for (let i = 0; i < s * 30; i++) r.tick(); };

test('every starter game only uses blocks that exist, and runs', () => {
  for (const [id, t] of Object.entries(TEMPLATES)) {
    const g = t.make();
    for (const n of blocks([g.script, ...g.parts.map(p => p.script)])) assert.ok(known(n), `${id}: ${n}`);
    const c = cleanGame(g); assert.equal(c.parts.length, g.parts.length, id); assert.deepEqual(c.save, g.save || [], `${id} remembers what it says`);
    const { r } = make(g.parts, g); r.join('a', 'Al', {}); run(r, 5);
    assert.equal(r.players.size, 1);
  }
});
test('everything in the toolbox works, has a picture, and stands on the floor', () => {
  const img = new URL('../public/img/', import.meta.url), seen = new Set(); assert.ok(PREFABS.length > 45);
  for (const f of PREFABS) {
    assert.ok(!seen.has(f.key), f.key); seen.add(f.key); assert.ok(fs.statSync(new URL(`kit/${f.key}.webp`, img)).size > 500, f.key);
    const parts = f.make(); assert.ok(parts.length, f.key); assert.equal(cleanGame({ parts }).parts.length, parts.length, f.key); for (const n of blocks(parts.map(p => p.script))) assert.ok(known(n), `${f.key}: ${n}`);
    for (const p of parts) for (const v of [...p.pos, ...p.size]) assert.ok(Number.isFinite(v), f.key); if (f.cat !== 'tool') assert.ok(Math.min(...parts.map(p => p.pos[1] - Math.hypot(...p.size) / 2)) < 2.5, `${f.key} floats`);
    const { r } = make([{ id: 'floor', pos: [0, -1, 0], size: [200, 2, 200] }, ...parts], { stats: f.stats || [] }); r.join('a', 'Al');
    for (const p of [...r.parts.values()]) for (const t of ['touch', 'click', 'equip']) { r.message('a', { t, id: p.id }); r.message('a', { t: 'use', at: [5, 0, 5] }); run(r, 0.1); } run(r, 3); assert.equal(r.players.size, 1, f.key);
  }
  for (const id of Object.keys(TEMPLATES)) assert.ok(fs.statSync(new URL(id + '.jpg', img)).size > 5000, id);
});
test('lava kills, then the player respawns', () => {
  const { r, out } = make([{ id: 'l', script: script([B('ev_touch'), B('pl_kill')]) }]);
  r.join('a', 'Al'); r.message('a', { t: 'touch', id: 'l' }); run(r, 0.2);
  assert.ok(out.some(m => m.t === 'die')); run(r, 2.5);
  assert.equal(r.players.get('a').hp, 100);
});
test('coins only go to the player who touched', () => {
  const { r } = make([{ id: 'c', script: script([B('ev_touch'), B('st_change', { VAR: 'Coins' }, { V: N(3) })]) }], { stats: ['Coins'] });
  r.join('a', 'Al'); r.join('b', 'Bo'); r.message('a', { t: 'touch', id: 'c' }); run(r, 0.1);
  assert.equal(r.players.get('a').stats.get('Coins'), 3); assert.equal(r.players.get('b').stats.get('Coins'), 0);
});
test('glide lands exactly on target; forever never freezes', () => {
  const { r } = make([{ id: 'm', script: script([B('ev_start'), B('mo_glide', { DIR: 'up' }, { N: N(10), SECS: N(1) })]) }],
    { script: script([B('ev_start'), B('co_forever')]) });
  run(r, 1.5); assert.ok(Math.abs(r.parts.get('m').pos[1] - 10) < 1e-6);
});
test('stop inside if stops the whole script; delete works; clones are capped', () => {
  const T = { block: { type: 'op_not', inputs: { A: N(0) } } };
  const { r } = make([{ id: 'x', script: script([B('ev_start'), B('co_if', {}, { IF: T, DO: { block: B('co_stop') } }), B('co_delete')]) },
    { id: 'y', script: script([B('ev_start'), B('co_forever', {}, { DO: { block: B('co_clone') } })]) }]);
  run(r, 20); assert.ok(r.parts.has('x')); assert.equal(r.parts.size, 302);
});
test('junk game data cannot crash the engine', () => {
  for (const j of [null, 5, { parts: [null, 1, { size: 'x', script: { blocks: { blocks: [null, { type: 'ev_start', next: { block: { type: 'constructor' } } }] } } }] }]) { const { r } = make([], cleanGame(j)); r.join('a'); r.message('a', { t: 'pos', pos: 'zz', seq: 1 }); r.message('a', null); run(r, 1); }
});
test('unanchored blocks fall and land', () => {
  const { r } = make([{ id: 'f', pos: [0, 0, 0], size: [10, 1, 10] }, { id: 'b', pos: [0, 20, 0], size: [2, 2, 2], anchored: false }]);
  run(r, 3); assert.ok(Math.abs(r.parts.get('b').pos[1] - 1.5) < 0.01);
});
test('the GitHub Pages copy is up to date (if not: npm run site)', () => {
  assert.equal(stale().join(), '');
});
test('chat filter', () => {
  assert.equal(filterText('hello classic grapes'), 'hello classic grapes');
  assert.ok(filterText('sh1t').includes('#')); assert.ok(!filterText('call 555-123-4567').includes('555'));
});
test('server: publish, ownership, multiplayer, no file leaks', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blx-'));
  const s = await startServer({ port: 0, dataDir: dir, host: '127.0.0.1', quiet: true });
  const u = `http://127.0.0.1:${s.port}`, h = k => ({ 'x-bloxro-key': k.repeat(30) });
  try {
    const post = await fetch(u + '/api/games', { method: 'POST', headers: h('a'), body: JSON.stringify({ author: 'Al', game: TEMPLATES.obby.make() }) }).then(r => r.json());
    assert.ok(post.id);
    assert.match((await fetch(u + '/api/info').then(r => r.json())).version, /^\d+\.\d+\.\d+$/);
    assert.ok((await fetch(`${u}/api/games/${post.id}`, { headers: h('a') }).then(r => r.json())).game);
    assert.ok(!(await fetch(`${u}/api/games/${post.id}`, { headers: h('b') }).then(r => r.json())).game);
    assert.equal((await fetch(`${u}/api/games/${post.id}`, { method: 'DELETE', headers: h('b') })).status, 403);
    for (const p of ['/..%2fpackage.json', '/shared/..%2fpackage.json', '/downloads/..%2fdata']) assert.equal((await fetch(u + p)).status, 404, p);
    const kinds = new Set(); for (const f of fs.readdirSync(new URL('../public/', import.meta.url), { recursive: true })) { const k = path.extname(f); if (!k || kinds.has(k)) continue; kinds.add(k); const r = await fetch(`${u}/${f.replaceAll(path.sep, '/')}`); assert.equal(r.status, 200, f); assert.ok(!/octet-stream/.test(r.headers.get('content-type')), `the browser is told what ${k} is`); }
    const join = name => new Promise(ok => { const ws = new WebSocket(u.replace('http', 'ws') + '/ws'), got = []; ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', game: post.id, name }))); ws.on('message', d => { const m = JSON.parse(d); got.push(m); if (m.t === 'welcome') ok({ ws, got }); }); });
    const a = await join('Al'), b = await join('Bo');
    b.ws.send(JSON.stringify({ t: 'chat', text: 'hi!' })); await new Promise(r => setTimeout(r, 1000));
    b.ws.send(JSON.stringify({ t: 'chat', text: 'hi!' })); await new Promise(r => setTimeout(r, 300));
    assert.ok(a.got.some(m => m.t === 'join' && m.p.name === 'Bo')); assert.ok(a.got.some(m => m.t === 'chat' && m.text === 'hi!'));
    b.ws.close(); await new Promise(r => setTimeout(r, 200)); assert.ok(a.got.some(m => m.t === 'leave')); a.ws.close();
  } finally { await s.close(); fs.rmSync(dir, { recursive: true }); }
});

test('the .exe apps carry every library file the pages load', () => {
  const config = fs.readFileSync(new URL('../desktop/config.cjs', import.meta.url), 'utf8'), pub = new URL('../public/', import.meta.url);
  const pages = ['index.html', 'play.html', 'studio.html', ...['css', 'js'].flatMap(d => fs.readdirSync(new URL(d, pub)).map(f => `${d}/${f}`))].map(f => fs.readFileSync(new URL(f, pub), 'utf8')).join('\n');
  const real = u => u.replace('vendor/', '').replace('field-colour/', '@blockly/field-colour/dist/').replace('fonts/', '@fontsource/');
  const used = [...pages.matchAll(/\bvendor\/[\w./-]+\.(?:js|woff2)/g)].map(m => real(m[0])).concat([...pages.matchAll(/three\/addons\/([\w/]+\.js)/g)].map(m => 'three/examples/jsm/' + m[1]));
  assert.ok(used.length > 7); for (const f of used) assert.ok(config.includes(`'${f}'`), f);
});
