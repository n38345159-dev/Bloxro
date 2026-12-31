// Saving: what a game remembers about its players, in the engine, on the server and in the browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { Room } from '../shared/room.js';
import { Saves } from '../shared/saves.js';
import { TEMPLATES } from '../shared/templates.js';
import { fromLua, toLua } from '../public/js/lua.js';
import { startServer } from '../server/index.js';

const run = (r, s) => { for (let i = 0; i < s * 30; i++) r.tick(); };
const names = { parts: [['Sword', 's'], ['Flag', 'flag']], guis: [], vars: ['Door'], stats: ['Coins', 'Luck'], data: ['Pet', 'Egg', 'Town'] }, lua = src => fromLua(src, names).script;
const world = { stats: ['Coins', 'Luck'], vars: ['Door'], parts: [{ id: 'spawn', shape: 'spawn', pos: [0, 0.5, 0], size: [8, 1, 8] }, { id: 'flag', name: 'Flag', pos: [50, 0, 0], script: lua('me.onTouch(function(player) me.checkpoint() end)') }, { id: 's', name: 'Sword', tool: 'pickup', pos: [9, 1, 0] }] };
const visit = (saves, more = {}, key = 'k1', name = 'Al') => { const out = [], r = new Room({ ...world, ...more }, (_, m) => out.push(JSON.parse(JSON.stringify(m))), { saves }); r.join('a', name, {}, key); return { r, out, p: r.players.get('a') }; };
const again = saves => new Saves(JSON.parse(JSON.stringify(saves))); // like turning everything off and on

test('a game remembers what it is told to: scores, checkpoint, tools and shared things', () => {
  const save = ['stat:Coins', 'checkpoint', 'tools', 'var:Door'], one = new Saves(); let { r, p } = visit(one, { save });
  assert.equal(p.stats.get('Coins'), 0); p.stats.set('Coins', 41); r.changedStat(p, 'Coins'); p.stats.set('Luck', 7); r.changedStat(p, 'Luck'); r.setVar('Door', 3); r.message('a', { t: 'touch', id: 'flag' }); r.message('a', { t: 'touch', id: 's' }); run(r, 0.3); r.leave('a');
  const two = again(one); let out; ({ r, p, out } = visit(two, { save })); run(r, 0.1);
  assert.equal(p.stats.get('Coins'), 41); assert.equal(p.stats.get('Luck'), 0, 'not asked to remember this one'); assert.equal(r.getVar('Door'), 3); assert.deepEqual(p.tools, ['s']); assert.equal(p.pos[0], 50, 'starts at the checkpoint'); assert.ok(out.find(m => m.t === 'welcome').saves);
  // somebody else starts from zero, but shares the door
  ({ r, p } = visit(two, { save }, 'k2', 'Bo')); assert.equal(p.stats.get('Coins'), 0); assert.deepEqual(p.tools, []); assert.equal(r.getVar('Door'), 3);
  // no key (an old app, or somebody without storage): plays fine, nothing is kept
  ({ r, p } = visit(two, { save }, null, 'Cy')); p.stats.set('Coins', 5); r.changedStat(p, 'Coins'); r.leave('a'); assert.equal(two.players.size, 1);
});
test('a game that remembers nothing keeps nothing', () => { const s = new Saves(), { r, p } = visit(s); p.stats.set('Coins', 9); r.changedStat(p, 'Coins'); r.setVar('Door', 1); run(r, 5); r.leave('a'); assert.equal(s.players.size, 0); assert.deepEqual({ ...s.shared.v }, {}); });
test('saving blocks: save, load, own values, values for everyone, start over', () => {
  const src = 'game.onJoin(function(player)\n  if player.hasSave then\n    player.load()\n    player.say(player.data.Pet)\n  else\n    player.data.Pet = "Dragon"\n    player.data.Egg = player.data.Egg + 2\n    game.data.Town = game.data.Town + 10\n    player.stats.Coins = 30\n    player.save()\n  end\nend)\n\ngame.onLoad(function(player)\n  player.stats.Luck = player.stats.Luck + 1\nend)\n\ngame.onKey("r", function(player)\n  player.startOver()\nend)\n';
  const s = lua(src); assert.equal(toLua(s, names).trim(), src.trim()); const g = { script: s, data: ['Pet', 'Egg', 'Town'] }, one = new Saves(); let { r, p, out } = visit(one, g); run(r, 0.3); assert.equal(p.stats.get('Coins'), 30); assert.ok(out.some(m => m.t === 'saved' && m.all)); r.leave('a');
  const two = again(one); ({ r, p, out } = visit(two, g)); run(r, 0.3); assert.equal(p.stats.get('Coins'), 30); assert.equal(p.stats.get('Luck'), 1); assert.ok(out.some(m => m.t === 'say' && m.text === 'Dragon')); assert.equal(p.rec.d.Egg, 2); assert.equal(two.shared.d.Town, 10);
  r.message('a', { t: 'key', k: 'r', down: true }); run(r, 0.2); assert.equal(two.players.size, 0); assert.equal(p.stats.get('Coins'), 0); r.leave('a'); assert.equal(two.shared.d.Town, 10, 'what everybody shares stays');
});
test('names that clash with JavaScript are just names; broken files are fine; best players', () => {
  const s = new Saves(), g = { stats: ['__proto__', 'constructor', 'Coins'], save: ['stat:__proto__', 'stat:constructor', 'stat:Coins'] }, { r, p } = visit(s, g); for (const k of g.stats) { p.stats.set(k, 5); r.changedStat(p, k); } r.leave('a');
  const t = again(s), q = visit(t, g).p; for (const k of g.stats) assert.equal(q.stats.get(k), 5, k); assert.equal({}.polluted, undefined);
  for (const junk of [null, 5, 'x', [], { players: 7 }, { players: { a: null, b: 3, c: { s: [], d: 'x', t: 9, at: 'zz' } }, shared: 1 }]) { const z = visit(new Saves(junk), g, 'c'); run(z.r, 0.2); z.r.leave('a'); }
  const best = new Saves(); for (let i = 0; i < 15; i++) best.put('p' + i, { n: 'P' + i, at: i + 1, s: { Coins: i * 3 }, d: {}, c: null, t: [] }); assert.deepEqual(best.top('Coins', 2), [['P14', 42], ['P13', 39]]); assert.deepEqual(best.top('nope'), []);
  const card = best.card({ save: ['stat:Coins', 'checkpoint'] }, 'p4'); assert.deepEqual([card.at, card.scores, card.best[0][1].length], [5, [['Coins', 12]], 10]); assert.deepEqual(best.card({ save: [] }, 'nobody'), { at: 0, scores: [], best: [] });
});
test('the server keeps saves when it restarts, and everybody only sees their own', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blx-')), key = k => k.repeat(30), boot = async () => { const s = await startServer({ port: 0, dataDir: dir, host: '127.0.0.1', quiet: true }); return { s, u: `http://127.0.0.1:${s.port}` }; }; let { s, u } = await boot();
  const api = (p, k, method = 'GET', body) => fetch(u + '/api/' + p, { method, headers: { 'x-bloxro-key': key(k) }, body: body && JSON.stringify(body) }).then(r => r.json()), nap = ms => new Promise(f => setTimeout(f, ms));
  const join = (game, k) => new Promise(ok => { const ws = new WebSocket(u.replace('http', 'ws') + '/ws'), got = []; ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', game, name: 'Al' + k, key: key(k) }))); ws.on('message', d => { const m = JSON.parse(d); got.push(m); if (m.t === 'welcome') ok({ ws, got, say: x => ws.send(JSON.stringify(x)) }); }); });
  try {
    const game = { name: 'Bank', stats: ['Coins'], save: ['stat:Coins'], parts: [{ id: 'c', name: 'Coin', script: lua('me.onTouch(function(player) player.stats.Coins = player.stats.Coins + 5 end)') }] }, { id, saves } = await api('games', 'o', 'POST', { author: 'Al', game }); assert.equal(saves, true);
    const a = await join(id, 'a'); a.say({ t: 'touch', id: 'c' }); await nap(200); a.ws.close(); await nap(150); assert.deepEqual((await api(`games/${id}/save`, 'a')).scores, [['Coins', 5]]); assert.deepEqual((await api(`games/${id}/save`, 'b')).scores, []);
    await s.close(); ({ s, u } = await boot()); const mine = await api(`games/${id}/save`, 'a'); assert.deepEqual([mine.scores, mine.best], [[['Coins', 5]], [['Coins', [['Ala', 5]]]]]); assert.ok(!JSON.stringify(fs.readFileSync(path.join(dir, 'saves', id + '.json'), 'utf8')).includes(key('a')), 'secret keys are never written down');
    const b = await join(id, 'a'); await nap(100); await api(`games/${id}/save`, 'a', 'DELETE'); await nap(100); b.ws.close(); await nap(100); assert.equal((await api(`games/${id}/save`, 'a')).at, 0, 'erasing works, even while playing');
    const guest = await join(id, ''); guest.say({ t: 'touch', id: 'c' }); await nap(150); assert.ok((await api(`games/${id}/save`, '', 'DELETE')).error, 'no key, no erasing'); await nap(150); assert.match(JSON.stringify(guest.got.filter(m => m.t === 'stats').at(-1)), /\b5\b/, 'a guest keeps their coins'); guest.ws.close();
    await s.close(); fs.writeFileSync(path.join(dir, 'saves', id + '.json'), '{"players": oops'); const err = console.error; console.error = () => {}; ({ s, u } = await boot()); assert.equal((await api(`games/${id}/save`, 'a')).at, 0); console.error = err; assert.ok(fs.existsSync(path.join(dir, 'saves', id + '.json.broken')), 'a broken file is kept');
    await api('games/' + id, 'o', 'DELETE'); assert.ok(!fs.existsSync(path.join(dir, 'saves', id + '.json')));
  } finally { await s.close(); fs.rmSync(dir, { recursive: true }); }
});
test('the website copy keeps saves in the browser', async () => {
  const store = new Map(); let full = false; globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('full'); store.set(k, String(v)); }, removeItem: k => store.delete(k) }; globalThis.window = { BLOXRO_STATIC: '1.2.3' };
  try {
    const { openSaves, peekSaves, ME } = await import('../site/js/saves.js'), { localApi, fullGame, visited } = await import('../site/js/local.js'), list = await localApi('games', 'GET'); assert.ok(list.length > 6 && list.every(g => g.thumb && g.name)); assert.equal((await localApi('info', 'GET')).version, '1.2.3');
    const game = { ...world, save: ['stat:Coins'], name: 'Mine' }, m = await localApi('games', 'POST', { author: 'Al', thumb: 'x', game }); assert.ok(m.mine && m.saves); const box = openSaves('saves', m.id), r = new Room(fullGame(m.id), () => {}, { saves: box.saves }); r.join(ME, 'Al', {}, ME); const p = r.players.get(ME); p.stats.set('Coins', 8); r.changedStat(p, 'Coins'); r.saveAll(); box.close(); visited(m.id);
    assert.equal(peekSaves('saves', m.id).get(ME).s.Coins, 8); assert.deepEqual((await localApi(`games/${m.id}/save`, 'GET')).scores, [['Coins', 8]]); assert.equal((await localApi('games/' + m.id, 'GET')).game.name, 'Mine'); assert.equal((await localApi(`games/${m.id}/like`, 'POST')).likes, 1);
    await localApi(`games/${m.id}/save`, 'DELETE'); assert.equal((await localApi(`games/${m.id}/save`, 'GET')).at, 0); full = true; const f = openSaves('saves', m.id); f.saves.put(ME, { n: 'Al', at: 1, s: {}, d: {}, c: null, t: [] }); f.close(); full = false; await localApi('games/' + m.id, 'DELETE'); assert.ok(!(await localApi('games', 'GET')).some(g => g.id === m.id)); await assert.rejects(localApi('games/nope', 'GET'));
    for (const g of list) assert.ok(TEMPLATES[g.id]);
  } finally { delete globalThis.localStorage; delete globalThis.window; }
});
