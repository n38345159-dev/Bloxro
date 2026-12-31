import test from 'node:test';
import assert from 'node:assert/strict';
import { toLua, fromLua, LuaError } from '../public/js/lua.js';
import { TEMPLATES, PREFABS } from '../shared/templates.js';
import { Room, SUPPORTED } from '../shared/room.js';
const bare = s => JSON.stringify(s, (k, v) => (['id', 'x', 'y', 'shadow'].includes(k) && typeof v !== 'object' ? undefined : v));
const names = g => ({ parts: g.parts.map(p => [p.name, p.id]), guis: (g.gui || []).map(x => [x.name, x.id, x.type]), vars: g.vars, stats: g.stats, data: g.data || [] });
const none = { parts: [['Finish', 'f1']], guis: [['Shop', 'g1', 'button'], ['Fuel', 'g2', 'bar']], vars: [], stats: [] };
test('every ready-made script survives blocks -> Lua -> blocks', () => {
  let n = 0;
  for (const g of [...Object.values(TEMPLATES).map(t => t.make()), ...PREFABS.map(p => ({ parts: p.make(), vars: [], stats: p.stats || [], data: [] }))]) for (const o of [g, ...g.parts]) {
    if (!o.script) continue; n++; const lua = toLua(o.script, names(g)), back = fromLua(lua, names(g)).script;
    assert.equal(toLua(back, names(g)), lua); const cut = x => bare(x).replace(/"shadow":\{[^{}]*(\{[^{}]*\})?[^{}]*\},?/g, '').replace(/"(fields|inputs)":\{\},?/g, '').replace(/,}/g, '}');
    assert.equal(cut(back), cut(o.script), lua);
  }
  assert.ok(n > 60);
});
test('typed Lua really runs', () => {
  const src = `-- my script
hits = 0
me.onTouch(function(plr)
  hits += 1
  for i = 1, 3 do plr.stats.Coins = plr.stats.Coins + i end
  if hits >= 1 and not (plr.health < 50) then plr.say("hi " .. plr.name) elseif hits == 5 then return else me.hide() end
  gui.Fuel.value = 100 - 25 * 2
  repeat wait() until game.time > 0
  plr.teleport(parts.Finish)
end)
gui.Shop.onClick(function(player) player.stats.Coins -= 2 end)`;
  const { script, vars, stats } = fromLua(src, none); assert.deepEqual([vars, stats], [['hits', 'i'], ['Coins']]);
  for (const [t] of [...JSON.stringify(script).matchAll(/"type":"(\w+)"/g)].map(m => [m[1]])) assert.ok(SUPPORTED.includes(t) || /^ev_|gu_click/.test(t), t);
  const out = [], r = new Room({ parts: [{ id: 'm', script }, { id: 'f1', pos: [9, 9, 9] }], vars, stats, gui: [{ id: 'g1', type: 'button' }, { id: 'g2', type: 'bar' }] }, (_, m) => out.push(m));
  r.join('a', 'Al'); r.message('a', { t: 'touch', id: 'm' }); for (let i = 0; i < 30; i++) r.tick(); r.message('a', { t: 'guiclick', id: 'g1' }); r.message('a', { t: 'guiclick', id: 'g2' }); r.tick();
  assert.equal(r.players.get('a').stats.get('Coins'), 4); assert.ok(out.some(m => m.t === 'say' && m.text === 'hi Al')); assert.equal(r.players.get('a').gui.get('g2').value, 50); assert.equal(r.players.get('a').pos[0], 9);
});
test('math keeps its meaning', () => { for (const e of ['(1 + 2) * 3', '10 - (5 - 2)', '2 * (3 + 4) / 7', '-5 + 2', '8 / (4 / 2)', '7 % 4 - 1', '0 - (3 - 9)']) { const s = fromLua(`x = ${e}`, none).script, t = toLua(s, none), get = q => { const r = new Room({ parts: [], vars: ['x'], script: q }, () => {}); r.tick(); return r.vars.get('x'); }; assert.equal(get(s), Function(`return ${e}`)()); assert.equal(get(fromLua(t, none).script), get(s), t); } });
test('mistakes give the right line and a helpful message', () => {
  for (const [src, line, re] of [['me.hide()\nme.color = "red"', 2, /#ff0000/], ['me.onTouch(function(player)\n  player.launch(100)\n', 3, /Missing "end"/], ['me.Hide()', 1, /me\.hide/], ['screen.text("hi, "top")', 1, /./], ['x = y', 1, /"y"/], ['script.Parent.Transparency = 1', 1, /me/], ['me.move("sideways", 2)', 1, /doesn't work/], ['while true do wait(1) end\nme.hide()', 2, /never runs/], ['gui.Nope.text = "a"', 1, /Screen tab/], ['wait(1', 1, /"\)"/], ['x = ' + '('.repeat(500), 1, /deep/]])
    assert.throws(() => fromLua(src, { ...none, lists: { dir: ['up', 'down'] } }), e => { assert.ok(e instanceof LuaError, e.stack); assert.equal(e.line, line, src + ' :: ' + e.message); assert.match(e.message, re); return true; });
});
