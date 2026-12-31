// The keyboard version: the same code as the blocks, typed as Lua.
import { toLua, fromLua, CALLS, SETS, GETS, HATS } from './lua.js';
import { $, el } from './dom.js';
import { icon } from './icons.js';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const paint = s => s.replace(/(--\[\[[\s\S]*?(?:\]\]|$)|--[^\n]*)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|\b(and|do|else|elseif|end|false|for|function|if|local|not|or|repeat|return|then|true|until|while)\b|\b(me|player|game|screen|gui|sound|parts|vars|workspace|wait|math)\b|\b(\d+\.?\d*)\b|([&<])/g, (m, c, q, k, b, n) => (c ? `<i class="c">${esc(m)}</i>` : q ? `<i class="q">${esc(m)}</i>` : k ? `<i class="k">${m}</i>` : b ? `<i class="b">${m}</i>` : n ? `<i class="n">${m}</i>` : esc(m)));
export function makeLua(app, LISTS, DEFS) {
  let typing = localStorage.getItem('bloxro.typing') === '1', dirty = false, timer; const T = $('luaText'), hats = new Set(DEFS.filter(d => d[2] === 'hat').map(d => d[0]));
  const names = () => { const g = app.game; return { parts: g.parts.map(p => [p.name, p.id, p.tool]), guis: g.gui.map(x => [x.name, x.id, x.type]), vars: g.vars, stats: g.stats, data: g.data, lists: Object.fromEntries(Object.entries(LISTS).filter(([, l]) => Array.isArray(l)).map(([k, l]) => [k, l.map(x => x[1])])) }; };
  function check() { try { const r = fromLua(T.value, names()); draw(); return r; } catch (e) { if (!(e.line > 0)) throw e; draw(e); return null; } }
  function draw(err) {
    const v = T.value, n = v.split('\n').length; $('luaHi').innerHTML = paint(v) + '\n'; $('luaNum').innerHTML = Array.from({ length: n }, (_, i) => (err && err.line === i + 1 ? `<b>${i + 1}</b>` : i + 1)).join('\n');
    $('luaErr').textContent = err ? `Line ${err.line}: ${err.message}` : '✓ Looks good'; $('luaErr').className = err ? 'bad' : ''; roll();
  }
  const roll = () => { $('luaHi').style.transform = `translate(${-T.scrollLeft}px,${-T.scrollTop}px)`; $('luaNum').style.transform = `translateY(${-T.scrollTop}px)`; };
  // what was typed last time, unless something it mentions has been renamed or removed since
  function typed(s) { const t = s.script?.lua; if (t === undefined) return; try { const n = names(); return toLua(fromLua(t, n).script, n) === toLua(s.script, n) ? t : undefined; } catch { return; } }
  function show() {
    $('kb').replaceChildren(icon(typing ? 'blocks' : 'code'), el('span', '', null, typing ? 'Block version' : 'Keyboard version')); $('blockfind').hidden = typing; if (!typing) return;
    const s = app.owner(); T.value = s.luaBad ?? typed(s) ?? toLua(s.script, names()); dirty = false; T.scrollTop = T.scrollLeft = 0; check();
  }
  // Save what was typed. Typos are kept as text, and the last good version keeps running.
  function apply() {
    if (!dirty) return; dirty = false; const s = app.owner(), r = check(), text = T.value, { game } = app; if (!r) { s.luaBad = text; return; }
    delete s.luaBad; for (const k of ['vars', 'stats', 'data']) for (const v of r[k] || []) if (!game[k].includes(v)) game[k].push(v);
    const loose = (s.script?.blocks?.blocks || []).filter(b => !hats.has(b.type)); // blocks lying around unconnected
    if (loose.length) { r.script ||= { blocks: { languageVersion: 0, blocks: [] } }; r.script.blocks.blocks.push(...loose); } if (r.script) r.script.lua = text; s.script = r.script; app.commit(); app.showList();
  }
  $('kb').onclick = () => {
    app.calm(); if (typing) { apply(); const s = app.owner(); if (s.luaBad !== undefined) { if (!confirm(`${$('luaErr').textContent}\n\nBlocks can't show code with a mistake in it. Go back to blocks anyway? What you typed since the last working version will be lost.`)) return; delete s.luaBad; } }
    typing = !typing; localStorage.setItem('bloxro.typing', typing ? '1' : '0'); app.showCode();
  };
  T.oninput = () => { dirty = true; draw(); clearTimeout(timer); timer = setTimeout(check, 350); }; T.onscroll = roll; T.onblur = apply;
  T.onkeydown = e => {
    const a = T.selectionStart, line = T.value.slice(0, a).split('\n').at(-1), type = s => document.execCommand('insertText', false, s);
    if (e.key === 'Tab') { e.preventDefault(); type('  '); } else if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); type('\n' + line.match(/^\s*/)[0] + (/(\bdo|\bthen|\belse|\brepeat|function\s*\([^)]*\))\s*$/.test(line) ? '  ' : '')); }
  };
  { // tap-to-insert list, made from the same table the translator uses
    const eg = { 'f:DIR:dir': '"up"', 'f:AXIS:axis': '"y"', 'f:KEY:key': '"e"', 'f:AT:at': '"top"', 'f:S:sound': '"coin"', 'f:MSG': '"go!"', 'f:M:mat': '"neon"', 'f:FX:fx': '"fire"', 'f:FX:burst': '"confetti"', 'f:SKY:sky': '"night"', 'f:W:weather': '"snow"', 'f:E:emote': '"dance"', 'f:COLOR:#': '"#ff4757"', 't:TEXT': '"Hello!"', 'v:SECS': '2', 'v:X': '0', 'v:Y': '5', 'v:Z': '0', 'b:S:solid:ghost': 'true', 'b:S:fall:still': 'true', 'p:TARGET': 'me', 'p:TOOL': 'parts.Sword', 'p:P': 'parts.Block', 'v:R': '8' }, ex = a => a.map(x => eg[x] || '10').join(', ');
    const say = t => DEFS.find(d => d[0] === t)?.[3].replace(/\{\w+=~?"?([^"}]*)"?\}/g, '$1').replace(/\{[^}]*\}/g, '…') || '', saving = t => t.startsWith('sv_');
    const hat = Object.entries(HATS).map(([k, [t, ...a]]) => [`${k}(${ex(a)}${a.length ? ', ' : ''}function(${['ev_start', 'ev_msg', 'ev_clone'].includes(t) ? '' : 'player'})\n  \nend)`, say(t), t]), call = Object.entries(CALLS).map(([k, [t, ...a]]) => [`${k}(${ex(a)})`, say(t), t]), get = Object.entries(GETS).map(([k, [t]]) => [k, say(t), t]), not = l => l.filter(x => !saving(x[2])), only = l => l.filter(x => saving(x[2]));
    const groups = [['Events', not(hat).concat([['gui.Button.onClick(function(player)\n  \nend)', 'when button clicked']])],
      ['Do things', not(call)], ['Change things', Object.entries(SETS).map(([k, [t, ...a]]) => [`${k} = ${ex(a)}`, say(t)]).concat([['gui.Name.text = "Hello!"', 'set screen text'], ['gui.Name.visible = false', 'hide / show'], ['gui.Bar.value = 50', 'fill a bar'], ['gui.Name.color = "#ff4757"', 'set color'], ['gui.Name.move(50, 50)', 'move on screen'], ['score = 0', 'a variable everyone shares'], ['player.stats.Coins = player.stats.Coins + 1', 'leaderboard score']])],
      ['Save and load', only(hat).concat(only(call), only(get), [['player.data.Pets = player.data.Pets + 1', 'a saved thing of one player'], ['game.data.Clicks = game.data.Clicks + 1', 'a saved thing everyone shares']])],
      ['Know things', not(get).concat([['player.holding(parts.Sword)', 'player is holding it?'], ['game.keyDown("e")', 'key is down?'], ['math.random(1, 10)', 'random number'], ['math.round(1.5)', 'round'], ['"hello! my name is " .. player.name', 'join text']])],
      ['Make new things', [['workspace.add("box", 0, 20, 0, function(me)\n  me.color = "#ff4757"\n  me.falls = true\n  wait(5)\n  me.delete()\nend)', 'create a block'], ['workspace.copy(parts.Block, 0, 10, 0)', 'copy something you built'], ['workspace.add("ball", player.aimX, player.aimY + 2, player.aimZ)', 'create it where they clicked']]],
      ['Loops and ifs', [['for i = 1, 10 do\n  \nend', 'repeat 10 times'], ['while true do\n  wait(1)\nend', 'forever'], ['if player.health < 50 then\n  \nelse\n  \nend', 'if / else'], ['repeat wait() until me.touched', 'wait until']]]];
    for (const [g, list] of groups) { el('b', '', $('luaList'), g); for (const [code, why] of list) { const b = el('button', '', $('luaList')); el('code', '', b, code.split('\n')[0] + (code.includes('\n') ? ' …' : '')); el('small', '', b, why); b.onclick = () => { T.focus(); const at = T.selectionStart, ind = T.value.slice(0, at).split('\n').at(-1).match(/^\s*/)[0]; document.execCommand('insertText', false, code.replace(/\n/g, '\n' + ind)); }; } }
  }
  return { show, apply, forget: () => { dirty = false; }, get typing() { return typing; } };
}
