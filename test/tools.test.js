import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../shared/room.js';
import { TEMPLATES, PREFABS } from '../shared/templates.js';
import { fromLua, toLua, LuaError } from '../public/js/lua.js';
const start = g => { const out = [], r = new Room(g, (id, m) => out.push({ to: id, ...JSON.parse(JSON.stringify(m)) })); return { r, out }; };
const run = (r, s) => { for (let i = 0; i < s * 30; i++) r.tick(); };
const lua = (src, parts = []) => fromLua(src, { parts, guis: [], vars: [], stats: ['Points'], lists: { shape: ['box', 'ball'] } }).script;
const put = (r, id, pos) => { const p = r.players.get(id); r.message(id, { t: 'pos', pos, yaw: 0, anim: 0, seq: p.seq }); };
const floor = { id: 'f', pos: [0, -1, 0], size: [200, 2, 200] };

test('tools: start with it, pick it up, hold it, lose it', () => {
  const { r, out } = start({ parts: [floor, { id: 's', name: 'Sword', tool: 'start' }, { id: 'b', name: 'Blaster', tool: 'pickup', pos: [5, 2, 0] }, { id: 'x', name: 'Rock' }] });
  r.join('a', 'Al'); const p = r.players.get('a'); assert.deepEqual(p.tools, ['s']); assert.equal(p.held, null);
  assert.ok(r.parts.get('s').hidden); assert.ok(!r.parts.get('b').hidden);
  r.message('a', { t: 'equip', id: 'b' }); assert.equal(p.held, null, "can't hold what you don't have");
  r.message('a', { t: 'touch', id: 'b' }); assert.deepEqual(p.tools, ['s', 'b']); assert.equal(p.held, 'b');
  r.join('c', 'Cy'); assert.equal(out.filter(m => m.t === 'welcome' && m.to === 'c')[0].players.find(q => q.id === 'a').held.name, 'Blaster', 'late joiners see it');
  assert.equal(r.give(p, r.parts.get('x')), false, 'a rock is not a tool');
  r.kill(r.parts.get('b')); assert.deepEqual(p.tools, ['s']); assert.equal(p.held, null); r.message('a', { t: 'use', at: [0, 0, 0] }); run(r, 0.2);
});
test('sword hits in front, not behind; blaster flies; both hurt players and fire "when a tool hits me"', () => {
  const hit = lua('me.onHit(function(player) player.stats.Points = player.stats.Points + 1 end)');
  const { r } = start({ stats: ['Points'], parts: [floor, { id: 's', tool: 'start', script: lua('me.onUse(function(player) player.swing(30, 8) end)') }, { id: 'g', tool: 'start', script: lua('me.onUse(function(player) player.shoot("#ffffff", 40) end)') },
    { id: 'front', pos: [0, 3, -6], size: [3, 6, 1], solid: false, script: hit }, { id: 'back', pos: [0, 3, 7], size: [3, 6, 1], script: hit }, { id: 'far', pos: [40, 3, 0], size: [1, 6, 6], script: hit }] });
  r.join('a', 'Al'); r.join('b', 'Bo'); const a = r.players.get('a'), b = r.players.get('b'); put(r, 'a', [0, 0, 0]); put(r, 'b', [0, 0, -4]);
  r.message('a', { t: 'equip', id: 's' }); r.message('a', { t: 'use', at: [0, 3, -6] }); run(r, 0.3);
  assert.equal(b.hp, 70); assert.equal(a.hp, 100); assert.equal(a.stats.get('Points'), 1);
  r.message('a', { t: 'equip', id: 'g' }); r.message('a', { t: 'use', at: [40, 3, 0] }); run(r, 1); assert.equal(a.stats.get('Points'), 2); assert.equal(b.hp, 70);
  r.message('a', { t: 'use', at: [0, 3, -4] }); run(r, 1); assert.equal(b.hp, 30); assert.equal(r.shots.length, 0); assert.equal(r.parts.size, 6, 'shots clean up');
});
test('scripts create and copy objects; "me" is the new one; too many recycles the oldest', () => {
  const src = 'game.onStart(function()\n  workspace.add("ball", 1, 20, 3, function(me)\n    me.color = "#ff0000"\n    me.resize(2, 2, 2)\n    me.falls = true\n    wait(3)\n    me.delete()\n  end)\n  workspace.copy(parts.Coin, 9, 5, 9)\nend)\n';
  const names = [['Coin', 'c']], s = lua(src, names); assert.equal(toLua(s, { parts: names, guis: [] }).trim(), src.trim());
  const { r, out } = start({ script: s, parts: [floor, { id: 'c', name: 'Coin', color: '#ffcc00', script: lua('me.onCopy(function() me.text = "copy" end)\ngame.onStart(function() me.turn("y", 5) end)') }] });
  r.join('a', 'Al'); run(r, 0.05); const made = [...r.parts.values()].filter(p => p.clone); assert.equal(made.length, 2);
  assert.deepEqual([made[0].color, made[0].size, made[0].shape], ['#ff0000', [2, 2, 2], 'ball']); assert.deepEqual([made[1].pos, made[1].label, made[1].rot[1]], [[9, 5, 9], 'copy', 5]);
  assert.ok(out.some(m => m.t === 'parts' && m.add.length)); run(r, 2.5); assert.ok(Math.abs(made[0].pos[1] - 1) < 0.01, 'it fell'); run(r, 1); assert.equal(r.parts.size, 3);
  const spam = start({ script: lua('while true do workspace.add("box", 0, 5, 0) end'), parts: [floor] }).r; run(spam, 15); assert.equal(spam.parts.size, 301);
});
test('copied tools can be picked up once; own copies too', () => {
  const { r } = start({ script: lua('workspace.copy(parts.Sword, 3, 3, 3)', [['Sword', 's']]), parts: [{ id: 's', name: 'Sword', tool: 'pickup', script: lua('me.onUse(function(player) me.copy() end)') }] });
  r.join('a', 'Al'); run(r, 0.2); const c = [...r.parts.values()].find(p => p.clone); r.message('a', { t: 'touch', id: c.id }); assert.ok(!r.parts.has(c.id)); assert.deepEqual(r.players.get('a').tools, ['s']);
  r.message('a', { t: 'use', at: [1, 1, 1] }); run(r, 0.2); const d = [...r.parts.values()].find(p => p.clone); r.join('b', 'Bo'); r.message('b', { t: 'touch', id: d.id }); assert.deepEqual(r.players.get('b').tools, ['s']);
  r.message('b', { t: 'use', at: [1, 1, 1] }); run(r, 0.2);
});
test('helpful Lua mistakes', () => {
  for (const [src, word] of [['me.onTouch(function(player) player.setCheckpoint() end)', 'me.checkpoint'], ['me.Hide()', 'me.hide'], ['script.Parent.Transparency = 1', 'me.seeThrough'], ['local d = game:GetService("DataStoreService")', 'player.data'], ['me.onTuch(function(player) end)', 'me.onTouch'], ['me.touched(function(player) end)', 'me.onTouch'], ['me.onTouch(function(player) player.kil() end)', 'player.kill'], ['me.onTouch(function(player) player.saveGame() end)', 'player.save']]) assert.throws(() => lua(src), e => e instanceof LuaError && e.message.includes(word) || assert.fail(src + ' :: ' + e.message));
  for (const [src, re] of [['workspace.add("box", 1, 2)', /shape and where/], ['workspace.add("cat", 1, 2, 3)', /Try: box/], ['workspace.add("box", 1, 2, 3, function(b)\n me.hide() end)', /call the new thing "b"/], ['me.onUse(function(player) player.give(parts.Rock) end)', /isn't a tool/], ['Instance.new("Part")', /workspace\.add/]])
    assert.throws(() => lua(src, [['Rock', 'k', 'no']]), e => e instanceof LuaError && re.test(e.message) || assert.fail(src + ' :: ' + e.message));
});
test('arena and tool prefabs work: builder builds where you aim', () => {
  const { r, out } = start(TEMPLATES.arena.make()); r.join('a', 'Al'); const p = r.players.get('a'), id = n => r.game.parts.find(q => q.name === n).id; assert.equal(p.tools.length, 2);
  r.message('a', { t: 'equip', id: id('Builder') }); r.message('a', { t: 'use', at: [10, 0, 10] }); run(r, 0.2); assert.ok([...r.parts.values()].some(q => q.clone && q.shape === 'box' && q.pos[0] === 10 && q.pos[1] === 2)); run(r, 40);
  assert.ok(![...r.parts.values()].some(q => q.clone && q.shape === 'box')); assert.ok([...r.parts.values()].filter(q => q.clone).length < 15); assert.ok(out.length); assert.deepEqual(PREFABS.filter(f => f.cat === 'tool').map(f => f.key), ['sword', 'blaster', 'builder', 'pan', 'wand', 'soda']);
});
test('a coin standing on its edge lands on the floor, not in it', () => {
  const { r } = start({ parts: [floor, { id: 'c', shape: 'cylinder', size: [3, 0.6, 3], rot: [90, 0, 0], pos: [0, 9, 0], anchored: false }] }); run(r, 2); assert.ok(Math.abs(r.parts.get('c').pos[1] - 1.5) < 0.01);
});
test('bonk sends people flying and gives credit when they fall', () => {
  const src = 'me.onUse(function(player)\n  player.bonk(80, 8)\nend)\n', s = lua(src); assert.equal(toLua(s, { parts: [], guis: [] }).trim(), src.trim());
  const { r, out } = start({ stats: ['Points'], script: lua('game.onBonk(function(player) player.stats.Points += 1 end)\ngame.onKO(function(player) player.stats.Points += 10 end)'), parts: [floor, { id: 's', tool: 'start', script: s }] });
  r.join('a', 'Al'); r.join('b', 'Bo'); put(r, 'a', [0, 0, 0]); put(r, 'b', [0, 0, -4]); const pts = () => r.players.get('a').stats.get('Points');
  r.message('a', { t: 'equip', id: 's' }); r.message('a', { t: 'use', at: [0, 3, -9] }); run(r, 0.2); const v = out.find(m => m.to === 'b' && m.t === 'launch').v; assert.deepEqual(v.map(Math.round), [0, 44, -80]);
  assert.equal(r.players.get('b').hp, 100); assert.equal(pts(), 1); r.message('b', { t: 'fell' }); run(r, 0.1); assert.equal(pts(), 11); assert.equal(r.players.get('b').stats.get('Points'), 0);
  run(r, 3); r.message('b', { t: 'fell' }); run(r, 0.1); assert.equal(pts(), 11, 'no credit for falling on your own');
});
test('Flapjack Fling: pads need crumbs, no bonking upstairs, storms clean up', () => {
  const { r, out } = start(TEMPLATES.fling.make()); r.join('a', 'Al'); r.join('b', 'Bo'); const a = r.players.get('a'), id = n => r.game.parts.find(q => q.name === n).id, names = () => a.tools.map(t => r.parts.get(t).name).join();
  run(r, 0.2); assert.equal(names(), 'Spatula'); r.message('a', { t: 'touch', id: id('Frying Pan') }); assert.equal(names(), 'Spatula', 'hidden pan is not free');
  r.message('a', { t: 'touch', id: id('Frying Pan Pad') }); run(r, 0.2); assert.equal(names(), 'Spatula'); a.stats.set('Crumbs', 10); r.message('a', { t: 'untouch', id: id('Frying Pan Pad') }); r.message('a', { t: 'touch', id: id('Frying Pan Pad') }); run(r, 0.2); assert.equal(names(), 'Spatula,Frying Pan');
  r.message('a', { t: 'equip', id: id('Spatula') }); const flung = () => out.filter(m => m.to === 'b' && m.v).length; const n0 = flung(); put(r, 'a', [0, 46, 90]); put(r, 'b', [0, 46, 86]); r.message('a', { t: 'use', at: [0, 49, 80] }); run(r, 1); assert.equal(flung(), n0);
  put(r, 'a', [0, 3, 10]); put(r, 'b', [0, 3, 6]); r.message('a', { t: 'use', at: [0, 6, 0] }); run(r, 0.1); assert.ok(flung() > n0); run(r, 60); assert.ok([...r.parts.values()].filter(q => q.clone).length === 0);
});
