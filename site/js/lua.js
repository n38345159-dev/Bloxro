// Blocks <-> Lua, both ways. Typed Lua becomes the very same block data that
// dragging makes, so the two versions always do the same thing.
// f:NAME:list = word in quotes, v:NAME = any value, t:NAME = any value (text by default), p:NAME = a block of the game
export const CALLS = {
  'me.move': ['mo_move', 'f:DIR:dir', 'v:N'], 'me.glide': ['mo_glide', 'f:DIR:dir', 'v:N', 'v:SECS'], 'me.turn': ['mo_spin', 'f:AXIS:axis', 'v:N'], 'me.chase': ['mo_chase', 'v:N'], 'me.goTo': ['mo_goto', 'v:X', 'v:Y', 'v:Z'], 'me.goHome': ['mo_home'],
  'me.randomColor': ['lo_randcolor'], 'me.burst': ['lo_burst', 'f:FX:burst'], 'me.hide': ['lo_hide'], 'me.show': ['lo_show'], 'me.copy': ['co_clone'], 'me.delete': ['co_delete'], 'me.checkpoint': ['pl_checkpoint'],
  'player.kill': ['pl_kill'], 'player.hurt': ['pl_damage', 'v:N'], 'player.heal': ['pl_heal', 'v:N'], 'player.launch': ['pl_launch', 'v:N'], 'player.teleport': ['pl_tp', 'p:TARGET'], 'player.say': ['pl_say', 't:TEXT'], 'player.win': ['ui_win'], 'player.shake': ['pl_shake', 'v:N'], 'player.emote': ['pl_emote', 'f:E:emote'], 'player.save': ['sv_save'], 'player.load': ['sv_load'], 'player.startOver': ['sv_wipe'],
  'player.give': ['tl_give', 'p:TOOL'], 'player.take': ['tl_take', 'p:TOOL'], 'player.swing': ['tl_swing', 'v:N', 'v:R'], 'player.bonk': ['tl_bonk', 'v:N', 'v:R'], 'player.knock': ['pl_knock', 'v:N'], 'player.shoot': ['tl_shoot', 'f:COLOR:#', 'v:N'],
  'workspace.copy': ['wo_copy', 'p:P', 'v:X', 'v:Y', 'v:Z'], 'me.resize': ['lo_dims', 'v:X', 'v:Y', 'v:Z'],
  'screen.text': ['ui_text', 't:TEXT', 'f:AT:at'], 'screen.big': ['ui_big', 't:TEXT', 'v:SECS'], 'screen.clear': ['ui_clear'], 'sound.play': ['so_play', 'f:S:sound'], 'game.shout': ['ev_broadcast', 'f:MSG'], wait: ['co_wait', 'v:SECS'],
};
export const SETS = {
  'me.color': ['lo_color', 'f:COLOR:#'], 'me.material': ['lo_material', 'f:M:mat'], 'me.size': ['lo_size', 'v:N'], 'me.seeThrough': ['lo_opacity', 'v:N'], 'me.solid': ['lo_solid', 'b:S:solid:ghost'], 'me.text': ['lo_label', 't:TEXT'], 'me.falls': ['lo_fall', 'b:S:fall:still'], 'me.effect': ['lo_fx', 'f:FX:fx'], 'me.light': ['lo_light', 'v:N'],
  'player.speed': ['pl_speed', 'v:N'], 'player.jump': ['pl_jump', 'v:N'], 'workspace.sky': ['wo_sky', 'f:SKY:sky'], 'workspace.weather': ['wo_weather', 'f:W:weather'],
};
export const GETS = {
  'me.x': ['mo_pos', { AXIS: 'x' }], 'me.y': ['mo_pos', { AXIS: 'y' }], 'me.z': ['mo_pos', { AXIS: 'z' }], 'me.touched': ['se_touching', {}], 'me.distance': ['se_dist', {}],
  'player.x': ['pl_pos', { AXIS: 'x' }], 'player.y': ['pl_pos', { AXIS: 'y' }], 'player.z': ['pl_pos', { AXIS: 'z' }], 'player.aimX': ['tl_aim', { AXIS: 'x' }], 'player.aimY': ['tl_aim', { AXIS: 'y' }], 'player.aimZ': ['tl_aim', { AXIS: 'z' }],
  'player.name': ['pl_name', {}], 'player.health': ['pl_health', {}], 'game.time': ['se_timer', {}], 'game.playerCount': ['se_count', {}], 'player.hasSave': ['sv_has', {}],
};
export const HATS = {
  'game.onStart': ['ev_start'], 'me.onTouch': ['ev_touch'], 'me.onClick': ['ev_click'], 'game.onKey': ['ev_key', 'f:KEY:key'], 'game.onJoin': ['ev_join'], 'game.onDeath': ['ev_died'], 'game.onHear': ['ev_msg', 'f:MSG'], 'me.onCopy': ['ev_clone'], 'me.onUse': ['tl_use'], 'me.onHold': ['tl_equip'], 'me.onHit': ['ev_hit'], 'game.onBonk': ['ev_bonk'], 'game.onKO': ['ev_ko'], 'game.onLoad': ['sv_loaded'],
};
const GUI_SETS = { text: ['gu_text', 't:TEXT'], color: ['gu_color', 'f:COLOR:#'], value: ['gu_bar', 'v:N'] };
const NO_PLAYER = new Set(['ev_start', 'ev_clone', 'ev_msg']);
const BOOL = new Set(['op_cmp', 'op_and', 'op_or', 'op_not', 'op_bool', 'se_touching', 'se_key', 'tl_has', 'sv_has']);
// player.stats.Coins and friends: where each one lives -> its set / change / read blocks
const BAGS = { vars: ['va_set', 'va_change', 'va_get'], 'player.stats': ['st_set', 'st_change', 'st_get'], 'player.data': ['sv_set', 'sv_change', 'sv_get'], 'game.data': ['sv_gset', 'sv_gchange', 'sv_gget'] };
const bagOf = Object.fromEntries(Object.entries(BAGS).flatMap(([k, l]) => l.map((t, i) => [t, [k, i]])));
const KEYWORDS = new Set('and break do else elseif end false for function if in local nil not or repeat return then true until while'.split(' '));
const byType = o => Object.fromEntries(Object.entries(o).map(([k, [t, ...a]]) => [t, [k, ...a]]));
const callOf = byType(CALLS), setOf = byType(SETS), hatOf = byType(HATS), guiSetOf = byType(GUI_SETS);

// ---------- blocks -> Lua ----------
const quote = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
const ref = (base, name) => (/^[A-Za-z_]\w*$/.test(name) && !KEYWORDS.has(name) ? `${base}.${name}` : `${base}[${quote(name)}]`);
export function toLua(script, names = { parts: [], guis: [] }) {
  const F = b => b.fields || {}, nameOf = (list, id) => list.find(x => x[1] === id)?.[0];
  const gui = b => ref('gui', nameOf(names.guis, F(b).G) ?? '?');
  const wrap = ([c, p], min) => (p < min ? `(${c})` : c);
  function val(b, name, empty = '0') { const i = b.inputs?.[name], v = i?.block || i?.shadow; return v ? expr(v) : [empty, 9]; }
  function expr(b) {
    const f = F(b), two = (op, p, l = p, r = p + 1, e = '0') => [`${wrap(val(b, 'A', e), l)} ${op} ${wrap(val(b, 'B', e), r)}`, p];
    switch (b.type) {
      case 'num': return [String(f.NUM ?? 0), f.NUM < 0 ? 7 : 9];
      case 'txt': return [quote(f.TEXT ?? ''), 9];
      case 'op_bool': return [f.B === 'false' ? 'false' : 'true', 9];
      case 'op_math': return f.OP === '+' || f.OP === '-' ? two(f.OP, 5) : two(f.OP === 'mod' ? '%' : f.OP, 6);
      case 'op_cmp': return two(f.OP === '=' ? '==' : f.OP, 3, 4, 4);
      case 'op_and': return two('and', 2, 2, 3, 'false');
      case 'op_or': return two('or', 1, 1, 2, 'false');
      case 'op_join': return two('..', 4, 5, 4, '""');
      case 'op_not': {
        const i = b.inputs?.A?.block;
        if (i?.type === 'op_cmp') { const op = { '=': '~=', '<': '>=', '>': '<=' }[F(i).OP]; return [`${wrap(val(i, 'A'), 4)} ${op} ${wrap(val(i, 'B'), 4)}`, 3]; }
        return [`not ${wrap(val(b, 'A', 'false'), 7)}`, 7];
      }
      case 'op_random': return [`math.random(${val(b, 'A')[0]}, ${val(b, 'B')[0]})`, 9];
      case 'op_round': return [`math.round(${val(b, 'A')[0]})`, 9];
      case 'va_get': case 'st_get': case 'sv_get': case 'sv_gget': return [ref(bagOf[b.type][0], f.VAR || '?'), 9];
      case 'tl_has': return [`player.holding(${args(b, ['p:TOOL'])})`, 9];
      case 'se_key': return [`game.keyDown(${quote(f.KEY)})`, 9];
    }
    const g = Object.entries(GETS).find(([, [t, w]]) => t === b.type && Object.entries(w).every(([k, v]) => f[k] === v));
    return [g ? g[0] : '0', 9];
  }
  const args = (b, spec) => spec.map(s => {
    const [k, n, a] = s.split(':'), f = F(b)[n];
    return k === 'f' ? quote(f ?? '') : k === 'b' ? String(f === a) : k === 'p' ? (f === 'me' ? 'me' : ref('parts', nameOf(names.parts, f) ?? '?')) : val(b, n, k === 't' ? '""' : '0')[0];
  }).join(', ');
  function body(b, ind) {
    const out = [], pad = '  '.repeat(ind), put = s => out.push(pad + s), sub = (i, n) => body(b.inputs?.[n]?.block, i);
    for (; b; b = b.next?.block) {
      const f = F(b), c = callOf[b.type], s = setOf[b.type], g = guiSetOf[b.type];
      if (c) put(`${c[0]}(${args(b, c.slice(1))})`);
      else if (s) put(`${s[0]} = ${args(b, s.slice(1))}`);
      else if (g) put(`${gui(b)}.${g[0]} = ${args(b, g.slice(1))}`);
      else if (b.type === 'gu_show' || b.type === 'gu_hide') put(`${gui(b)}.visible = ${b.type === 'gu_show'}`);
      else if (b.type === 'gu_move') put(`${gui(b)}.move(${val(b, 'X')[0]}, ${val(b, 'Y')[0]})`);
      else if (bagOf[b.type]) { const r = ref(bagOf[b.type][0], f.VAR || '?'); const v = val(b, 'V'), neg = /^-[\d.]+$/.test(v[0]); put(bagOf[b.type][1] === 0 ? `${r} = ${v[0]}` : `${r} = ${r} ${neg ? '- ' + v[0].slice(1) : '+ ' + wrap(v, 6)}`); }
      else if (b.type === 'co_repeat') { put(`for i = 1, ${val(b, 'N')[0]} do`); out.push(...sub(ind + 1, 'DO')); put('end'); }
      else if (b.type === 'co_forever') { put('while true do'); out.push(...sub(ind + 1, 'DO')); put('end'); }
      else if (b.type === 'co_until') { const n = expr({ type: 'op_not', inputs: { A: b.inputs?.IF || {} } }); put(`while ${n[0]} do`); out.push(...sub(ind + 1, 'DO')); put('end'); }
      else if (b.type === 'co_waituntil') put(`repeat wait() until ${val(b, 'IF', 'false')[0]}`);
      else if (b.type === 'co_if' || b.type === 'co_ifelse') { put(`if ${val(b, 'IF', 'false')[0]} then`); out.push(...sub(ind + 1, 'DO')); if (b.type === 'co_ifelse') { put('else'); out.push(...sub(ind + 1, 'ELSE')); } put('end'); }
      else if (b.type === 'wo_add') {
        const inner = sub(ind + 1, 'DO'), a = `${quote(f.SHAPE)}, ${['X', 'Y', 'Z'].map(k => val(b, k)[0]).join(', ')}`;
        if (inner.length) { put(`workspace.add(${a}, function(me)`); out.push(...inner); put('end)'); } else put(`workspace.add(${a})`);
      }
      else if (b.type === 'co_stop') put('return');
    }
    return out;
  }
  const out = [];
  for (const h of script?.blocks?.blocks || []) {
    const hat = hatOf[h.type]; if (!hat && h.type !== 'gu_click') continue;
    const a = hat ? args(h, hat.slice(1)) : '';
    out.push(`${hat ? hat[0] : gui(h) + '.onClick'}(${a}${a && ', '}function(${NO_PLAYER.has(h.type) ? '' : 'player'})`, ...body(h.next?.block, 1), 'end)', '');
  }
  return out.join('\n');
}

// ---------- Lua -> blocks ----------
// words from other games' code, and how they go here
const SAME = new Map(Object.entries({ transparency: 'me.seeThrough = 50', position: 'me.goTo(0, 5, 0)', cframe: 'me.goTo(0, 5, 0)', brickcolor: 'me.color = "#ff0000"', cancollide: 'me.solid = false', anchored: 'me.falls = true', destroy: 'me.delete()', touched: 'me.onTouch(function(player) ... end)', touchended: 'me.onTouch(function(player) ... end)', mouseclick: 'me.onClick(function(player) ... end)', activated: 'me.onUse(function(player) ... end)', playeradded: 'game.onJoin(function(player) ... end)', died: 'game.onDeath(function(player) ... end)', clone: 'me.copy()', walkspeed: 'player.speed = 30', jumppower: 'player.jump = 80', takedamage: 'player.hurt(20)', humanoid: 'player.health', leaderstats: 'player.stats.Coins', getasync: 'player.data.Coins', setasync: 'player.data.Coins = 5', getdatastore: 'player.data.Coins = 5', tweenservice: 'me.glide("up", 10, 2)', getservice: '!You don\'t need game:GetService here. To save something, just write player.data.Coins = 5' }));
// how many letters you have to change to get from one word to the other
function typos(a, b) { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(t + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } } return d[b.length]; }
export class LuaError extends Error { constructor(line, msg) { super(msg); this.line = line; } }
const HINTS = { script: 'Use "me" for this block, like me.hide()', workspace: 'Use parts.Name for blocks you built, or workspace.add("box", 0, 10, 0) to make a new one', print: 'Use screen.text("hi", "top") to show text', Instance: 'Use workspace.add("box", 0, 10, 0) to make something new', task: 'Just use wait(1)', self: 'Use "me" for this block' };
function lex(src) {
  const re = /(\s+)|--\[\[([\s\S]*?)(?:\]\]|$)|--[^\n]*|([A-Za-z_]\w*)|(0[xX][\da-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|"((?:[^"\\\n]|\\[\s\S])*)"|'((?:[^'\\\n]|\\[\s\S])*)'|\[\[([\s\S]*?)\]\]|(\.\.=|\.\.|==|~=|!=|<=|>=|\+=|-=|\*=|\/=|[-+*/%<>=(){}[\],.:;])/y;
  const out = []; let line = 1, m;
  while (re.lastIndex < src.length) {
    const at = re.lastIndex; m = re.exec(src);
    if (!m) { const c = src[at]; throw new LuaError(line, c === '"' || c === "'" ? `This text is missing its closing ${c}` : `I don't understand "${c}" here`); }
    const un = s => s.replace(/\\([\s\S])/g, (_, c) => ({ n: '\n', t: '\t' }[c] ?? c));
    if (m[3] !== undefined) out.push({ t: KEYWORDS.has(m[3]) ? m[3] : 'name', v: m[3], line });
    else if (m[4] !== undefined) out.push({ t: 'num', v: Number(m[4]), line });
    else if ((m[5] ?? m[6]) !== undefined) out.push({ t: 'str', v: un(m[5] ?? m[6]), line });
    else if (m[7] !== undefined) out.push({ t: 'str', v: m[7], line });
    else if (m[8]) out.push({ t: m[8], v: m[8], line });
    line += (m[0].match(/\n/g) || []).length;
  }
  out.push({ t: 'eof', v: 'the end of your code', line }); return out;
}
function parse(src) {
  const T = lex(src); let i = 0, depth = 0;
  const is = t => T[i].t === t, eat = t => (is(t) ? T[i++] : null), fail = (msg, l = T[i].line) => { throw new LuaError(l, msg); };
  const need = (t, why) => eat(t) || fail(`Expected ${t === 'name' ? 'a name' : `"${t}"`}${why ? ' ' + why : ''}, but found ${is('eof') ? T[i].v : `"${T[i].v}"`}`);
  const deeper = f => { if (++depth > 80) fail('This code is nested too deep'); const r = f(); depth--; return r; };
  function func(line) { need('('); const params = []; while (!is(')')) { params.push(need('name').v); if (!eat(',')) break; } need(')'); const b = block(['end']); need('end', `to close the function from line ${line}`); return { k: 'func', params, body: b, line }; }
  function suffixed() {
    const line = T[i].line; let e;
    if (eat('(')) { e = { k: 'paren', e: expr(0), line }; need(')'); return e; }
    e = { k: 'path', p: [need('name').v], line };
    for (;;) {
      if (eat('.') || eat(':')) { if (e.k !== 'path') fail("You can't use that here"); e.p.push(T[i].t === 'name' || KEYWORDS.has(T[i].t) ? T[i++].v : need('name').v); }
      else if (is('[')) { i++; e.p?.push(String((eat('str') || eat('num') || fail('Expected a name in "quotes"')).v)); need(']'); }
      else if (is('(')) { i++; const args = []; while (!is(')')) { args.push(expr(0)); if (!eat(',')) break; } need(')', 'to close the ( '); e = { k: 'call', fn: e, args, line }; }
      else if (is('str')) e = { k: 'call', fn: e, args: [{ k: 'str', v: T[i].v, line: T[i++].line }], line };
      else return e;
    }
  }
  const BIN = { or: 1, and: 2, '<': 3, '>': 3, '<=': 3, '>=': 3, '==': 3, '~=': 3, '!=': 3, '..': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
  function unary() {
    const { t, line } = T[i];
    if (eat('not')) return { k: 'not', e: deeper(() => expr(7)), line };
    if (eat('-')) { const e = deeper(() => expr(7)); return e.k === 'num' ? { ...e, v: -e.v } : { k: 'bin', op: '-', a: { k: 'num', v: 0, line }, b: e, line }; }
    if (t === 'num' || t === 'str') return { k: t, v: T[i++].v, line };
    if (t === 'true' || t === 'false') { i++; return { k: 'bool', v: t === 'true', line }; }
    if (eat('function')) return func(line);
    if (t === '{') fail("Bloxro Lua doesn't have { tables } yet");
    if (t !== 'name' && t !== '(') fail(`Something is missing before ${t === 'eof' ? T[i].v : `"${T[i].v}"`}`);
    return suffixed();
  }
  function expr(min) { return deeper(() => { let a = unary(); for (;;) { const op = T[i].t, p = BIN[op], line = T[i].line; if (!p || p <= min) return a; i++; a = { k: 'bin', op, a, b: expr(op === '..' ? p - 1 : p), line }; } }); }
  function block(ends) { return deeper(() => { const out = []; while (!ends.includes(T[i].t)) { if (is('eof')) fail(`Missing "${ends.at(-1)}" somewhere above`); if (eat(';')) continue; out.push(stat()); if (out.at(-1).k === 'return' && !ends.includes(T[i].t)) fail('Nothing can come after return'); } return out; }); }
  function stat() {
    const { line } = T[i];
    if (eat('if')) { const c = expr(0); need('then', 'after the if'); const a = block(['elseif', 'else', 'end']); let b = null; if (is('elseif')) { T[i] = { ...T[i], t: 'if' }; b = [stat()]; return { k: 'if', c, a, b, line }; } if (eat('else')) b = block(['end']); need('end'); return { k: 'if', c, a, b, line }; }
    if (eat('while')) { const c = expr(0); need('do', 'after the while'); const b = block(['end']); need('end'); return { k: 'while', c, b, line }; }
    if (eat('repeat')) { const b = block(['until']); need('until'); return { k: 'repeat', b, c: expr(0), line }; }
    if (eat('for')) { const v = need('name').v; if (!is('=')) fail('Use a counting loop, like: for i = 1, 10 do'); i++; const a = expr(0); need(','); const z = expr(0); if (is(',')) fail("for loops can only count by 1"); need('do'); const b = block(['end']); need('end'); return { k: 'for', v, a, z, b, line }; }
    if (eat('return')) return { k: 'return', line };
    if (is('break')) fail("Bloxro Lua doesn't have break. Use return to stop the whole script");
    if (is('function') || (is('local') && T[i + 1].t === 'function')) fail("You can't make your own functions yet. Put the code inside an event, like me.onTouch(function(player) ... end)");
    const loc = eat('local'); const e = loc ? { k: 'path', p: [need('name').v], line } : suffixed();
    for (const op of ['=', '+=', '-=', '*=', '/=', '..=']) if (eat(op)) { const v = expr(0); return { k: 'set', to: e, v: op === '=' ? v : { k: 'bin', op: op.slice(0, -1), a: e, b: v, line }, line }; }
    if (loc) return { k: 'set', to: e, v: { k: 'num', v: 0, line }, line };
    if (e.k !== 'call') fail('This line does nothing. Did you forget () or = ?', line);
    return { k: 'do', e, line };
  }
  const out = []; while (!is('eof')) { if (is('end') || is('else') || is('until')) fail(`There is an extra "${T[i].v}" here`); if (!eat(';')) out.push(stat()); } return out;
}

// names: {parts:[[name,id]], guis:[[name,id,type]], vars:[], stats:[], data:[], lists:{dir:[...]}}
export function fromLua(src, names) {
  const tree = parse(src), vars = new Set(names.vars), stats = new Set(names.stats), data = new Set(names.data), newVars = [], newStats = [], newData = [];
  const fail = (n, msg) => { throw new LuaError(n.line, msg); };
  let alias = {}, newName = 'me', uid = 0; const seed = Math.random().toString(36).slice(2, 7), id = () => `L${seed}${(uid++).toString(36)}`;
  const B = (type, fields = {}, inputs = {}) => ({ type, id: id(), fields, inputs });
  const norm = n => (n.p && alias[n.p[0]] === null ? fail(n, `Inside workspace.add, call the new thing "${newName}", not "me"`) : n.p && alias[n.p[0]] ? [alias[n.p[0]], ...n.p.slice(1)] : n.p);
  const lit = (kind, v) => ({ type: kind === 't' ? 'txt' : 'num', id: id(), fields: kind === 't' ? { TEXT: v ?? '' } : { NUM: v ?? 0 } });
  // walk everything first so a variable can be used above the line that makes it
  (function scan(n) {
    if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(scan);
    if (n.k === 'set' && n.to.k === 'path') {
      const p = n.to.p, nm = p.length === 1 ? p[0] : p[0] === 'vars' && p.length === 2 ? p[1] : null;
      if (nm && !vars.has(nm)) { vars.add(nm); newVars.push(nm); }
      if (p.at(-2) === 'stats' && p.length === 3 && !stats.has(p[2])) { stats.add(p[2]); newStats.push(p[2]); }
      if (p[1] === 'data' && p.length === 3 && !data.has(p[2])) { data.add(p[2]); newData.push(p[2]); }
    }
    for (const k of ['a', 'b', 'c', 'e', 'v', 'z', 'body', 'args', 'fn']) scan(n[k]);
  })(tree);
  // the word that looks most like what was typed: same letters, a few typos, or one word inside the other
  const near = (w, list) => {
    const l = w.toLowerCase(), t = l.split('.').pop(), from = l.split('.')[0]; let best = '', low = 3.4;
    for (const x of list) { if (x === w) continue; const q = x.toLowerCase(), u = q.split('.').pop().replace(/^on(?=[a-z]{3})/, ''), k = typos(t.replace(/^on(?=[a-z]{3})/, ''), u), s = q === l ? -1 : Math.min(k <= Math.max(1, t.length / 4) ? k : 9, t.length > 2 && u.length > 2 && (t.includes(u) || u.includes(t)) ? 2.5 : 9) + (q.split('.')[0] === from ? 0 : 0.5); if (s < low) { low = s; best = x; } }
    return best && ` Did you mean ${best}?`;
  };
  const unknown = (n, p) => fail(n, p.map(x => SAME.get(x.toLowerCase())).filter(Boolean).map(x => (x[0] === '!' ? x.slice(1) : `In Bloxro you write it like this: ${x}`)).pop() || HINTS[p[0]] || `I don't know "${p.join('.')}".` + near(p.join('.'), [...Object.keys(CALLS), ...Object.keys(SETS), ...Object.keys(GETS), ...Object.keys(HATS), 'math.random', 'game.keyDown', 'math.round']));
  const guiId = (n, name, want) => { const g = names.guis.find(x => x[0] === name); if (!g) fail(n, `There's no screen thing called "${name}". Make it in the Screen tab first`); if (want && g[2] !== want) fail(n, `"${name}" is not a ${want}`); return g[1]; };
  const checkVar = (n, v, set, kind) => { if (!set.has(v)) fail(n, kind === 'saved' ? `Nothing saved is called "${v}" yet. Set it first: player.data.${v} = 0` : kind === 'score' ? `No score called "${v}" yet. Set it first: player.stats.${v} = 0` : `No variable called "${v}" yet. Set it first: ${v} = 0`); return v; };
  const slot = (n, kind) => { const b = expr(n); return b.type === (kind === 't' ? 'txt' : 'num') ? { shadow: b } : b.type === 'txt' || b.type === 'num' ? { block: b } : { block: b, shadow: lit(kind) }; };
  const cond = n => { const b = expr(n); return BOOL.has(b.type) ? b : B('op_not', {}, { A: { block: B('op_cmp', { OP: '=' }, { A: { block: b, shadow: lit('v') }, B: { shadow: lit('v', 0) } }) } }); };
  const not = b => (b.type === 'op_not' ? b.inputs.A.block : B('op_not', {}, { A: { block: b } }));
  function expr(n) {
    if (n.k === 'num') return lit('v', n.v); if (n.k === 'str') return lit('t', n.v); if (n.k === 'bool') return B('op_bool', { B: String(n.v) }); if (n.k === 'paren') return expr(n.e);
    if (n.k === 'not') return B('op_not', {}, { A: { block: cond(n.e) } });
    if (n.k === 'bin') {
      const { op } = n, two = (t, f, k) => B(t, f, { A: slot(n.a, k), B: slot(n.b, k) });
      if (op === 'and' || op === 'or') return B('op_' + op, {}, { A: { block: cond(n.a) }, B: { block: cond(n.b) } });
      if (op === '..') return two('op_join', {}, 't');
      const cmp = { '==': '=', '<': '<', '>': '>' }[op], inv = { '~=': '=', '!=': '=', '<=': '>', '>=': '<' }[op];
      if (cmp) return two('op_cmp', { OP: cmp }, 'v'); if (inv) return B('op_not', {}, { A: { block: two('op_cmp', { OP: inv }, 'v') } });
      return two('op_math', { OP: op === '%' ? 'mod' : op }, 'v');
    }
    if (n.k === 'call' && n.fn.k === 'path') {
      const p = norm(n.fn), nm = p.join('.'), count = c => { if (n.args.length !== c) fail(n, `${nm} needs ${c} thing${c > 1 ? 's' : ''} inside the ( )`); };
      if (nm === 'math.random') { count(2); return B('op_random', {}, { A: slot(n.args[0]), B: slot(n.args[1]) }); }
      if (nm === 'math.round') { count(1); return B('op_round', {}, { A: slot(n.args[0]) }); }
      if (nm === 'tostring' || nm === 'tonumber') { count(1); return expr(n.args[0]); }
      if (nm === 'player.holding') { count(1); return fill(n, ['tl_has', 'p:TOOL'], n.args, nm); }
      if (nm === 'game.keyDown') { count(1); return B('se_key', { KEY: word(n.args[0], 'key', nm) }); }
      if (CALLS[nm] || HATS[nm]) fail(n, `${nm}() does something, so it can't be used as a value`); unknown(n, p);
    }
    if (n.k === 'path') {
      const p = norm(n), g = GETS[p.join('.')]; if (g) return B(g[0], { ...g[1] });
      if (p.length === 1 && vars.has(p[0])) return B('va_get', { VAR: p[0] }); if (p[0] === 'vars' && p.length === 2) return B('va_get', { VAR: checkVar(n, p[1], vars) });
      if (p[0] === 'player' && p[1] === 'stats' && p.length === 3) return B('st_get', { VAR: checkVar(n, p[2], stats, 'score') });
      if ((p[0] === 'player' || p[0] === 'game') && p[1] === 'data' && p.length === 3) return B(BAGS[p[0] + '.data'][2], { VAR: checkVar(n, p[2], data, 'saved') });
      if (SETS[p.join('.')] || p[0] === 'gui') fail(n, `You can change ${p.join('.')}, but you can't read it`); if (CALLS[p.join('.')]) fail(n, `${p.join('.')} needs () after it`);
      if (p.length === 1 && !HINTS[p[0]]) fail(n, `I don't know "${p[0]}". If it's text, put it in "quotes"`); unknown(n, p);
    }
    fail(n, "You can't use that here");
  }
  function word(n, list, nm) {
    if (n.k !== 'str') fail(n, `${nm} needs a word in "quotes" there`); if (list === '#') { if (!/^#[0-9a-f]{6}$/i.test(n.v)) fail(n, 'Colors look like "#ff0000"'); return n.v.toLowerCase(); }
    const ok = names.lists?.[list]; if (list && ok && !ok.includes(n.v)) fail(n, `"${n.v}" doesn't work there. Try: ${ok.slice(0, 8).join(', ')}`); return n.v;
  }
  function fill(n, [type, ...spec], args, nm) {
    if (type === 'co_wait' && !args.length) args = [{ k: 'num', v: 0, line: n.line }];
    if (args.length !== spec.length) fail(n, spec.length ? `${nm} needs ${spec.length} thing${spec.length > 1 ? 's' : ''} inside the ( ), but got ${args.length}` : `${nm}() needs nothing inside the ( )`);
    const b = B(type);
    spec.forEach((s, i) => {
      const [k, name, a, z] = s.split(':'), v = args[i];
      if (k === 'f') b.fields[name] = word(v, a, nm);
      else if (k === 'b') { if (v.k !== 'bool') fail(v, `${nm} must be true or false`); b.fields[name] = v.v ? a : z; }
      else if (k === 'p') { const p = v.k === 'path' && norm(v); if (p && p.length === 1 && p[0] === 'me') b.fields[name] = 'me'; else { if (!p || p[0] !== 'parts' || p.length !== 2) fail(v, `${nm} needs a block, like parts.Finish or me`); const t = names.parts.find(x => x[0] === p[1]); if (!t) fail(v, `There's no block called "${p[1]}"`); if (name === 'TOOL' && t[2] === 'no') fail(v, `"${p[1]}" isn't a tool yet. Click it in Build and change "Tool"`); b.fields[name] = t[1]; } }
      else b.inputs[name] = slot(v, k);
    });
    return b;
  }
  const same = (a, b) => a.k === 'path' && b.k === 'path' && norm(a).join('\0') === norm(b).join('\0');
  const uses = (n, v) => !!n && typeof n === 'object' && (Array.isArray(n) ? n.some(x => uses(x, v)) : (n.k === 'path' && n.p.length === 1 && n.p[0] === v) || ['a', 'b', 'c', 'e', 'v', 'z', 'to', 'args', 'fn', 'body'].some(k => uses(n[k], v)));
  const chain = l => l.reduceRight((next, b) => { if (next) b.next = { block: next }; return b; }, null);
  const into = l => { const b = chain(body(l)); return b ? { block: b } : undefined; };
  const inputs = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
  function body(list) {
    const out = [];
    list.forEach((n, i) => { const made = stat(n); out.push(...made); if (['co_forever', 'co_delete', 'co_stop'].includes(made.at(-1)?.type) && i < list.length - 1) fail(list[i + 1], made.at(-1).type === 'co_forever' ? 'This line never runs, because "while true do" above goes forever' : 'This line never runs, because the script already stopped above'); });
    return out;
  }
  function stat(n) {
    if (n.k === 'return') return [B('co_stop')];
    if (n.k === 'if') { const c = cond(n.c), a = into(n.a); return [n.b ? B('co_ifelse', {}, inputs({ IF: { block: c }, DO: a, ELSE: into(n.b) })) : B('co_if', {}, inputs({ IF: { block: c }, DO: a }))]; }
    if (n.k === 'while') return n.c.k === 'bool' && n.c.v ? [B('co_forever', {}, inputs({ DO: into(n.b) }))] : [B('co_until', {}, inputs({ IF: { block: not(cond(n.c)) }, DO: into(n.b) }))];
    if (n.k === 'repeat') { const idle = n.b.every(s => s.k === 'do' && s.e.fn.p?.join() === 'wait' && !s.e.args.length); return idle ? [B('co_waituntil', {}, { IF: { block: cond(n.c) } })] : [...body(n.b), B('co_until', {}, inputs({ IF: { block: cond(n.c) }, DO: into(n.b) }))]; }
    if (n.k === 'for') {
      const from1 = n.a.k === 'num' && n.a.v === 1, times = from1 ? n.z : { k: 'bin', op: '+', a: { k: 'bin', op: '-', a: n.z, b: n.a, line: n.line }, b: { k: 'num', v: 1, line: n.line }, line: n.line };
      if (!uses(n.b, n.v)) return [B('co_repeat', {}, inputs({ N: slot(times), DO: into(n.b) }))];
      if (!vars.has(n.v)) { vars.add(n.v); newVars.push(n.v); } // the loop's counter becomes a variable
      return [B('va_set', { VAR: n.v }, { V: slot(n.a) }), B('co_repeat', {}, { N: slot(times), DO: { block: chain([...body(n.b), B('va_change', { VAR: n.v }, { V: { shadow: lit('v', 1) } })]) } })];
    }
    if (n.k === 'set') {
      if (n.to.k !== 'path') fail(n, "You can't change that"); const p = norm(n.to), nm = p.join('.');
      if (SETS[nm]) return [fill(n, SETS[nm], [n.v], nm)];
      if (p[0] === 'gui' && p.length === 3) {
        if (p[2] === 'visible') { if (n.v.k !== 'bool') fail(n, 'visible must be true or false'); return [B(n.v.v ? 'gu_show' : 'gu_hide', { G: guiId(n, p[1]) })]; }
        const s = GUI_SETS[p[2]]; if (!s) fail(n, `Screen things have: text, color, visible, value, move(x, y)`); const b = fill(n, s, [n.v], nm); b.fields.G = guiId(n, p[1], p[2] === 'value' ? 'bar' : null); return [b];
      }
      const bag = p.length === 3 && BAGS[p[0] + '.' + p[1]] || ((p.length === 1 || (p[0] === 'vars' && p.length === 2)) && BAGS.vars);
      if (['me', 'player', 'game', 'gui', 'parts', 'screen', 'sound', 'vars', 'math', 'workspace'].includes(nm)) fail(n, `"${nm}" is a special word. Pick another name`);
      if (!bag) { if (GETS[nm]) fail(n, `You can read ${nm}, but you can't change it like that`); unknown(n, p); }
      const VAR = p.at(-1), v = n.v;
      if (v.k === 'bin' && (v.op === '+' || v.op === '-') && same(v.a, n.to)) return [B(bag[1], { VAR }, { V: slot(v.op === '+' ? v.b : v.b.k === 'num' ? { ...v.b, v: -v.b.v } : { k: 'bin', op: '-', a: { k: 'num', v: 0, line: n.line }, b: v.b, line: n.line }) })];
      return [B(bag[0], { VAR }, { V: slot(v) })];
    }
    const c = n.e, p = c.fn.k === 'path' ? norm(c.fn) : fail(n, "You can't call that"), nm = p.join('.');
    if (p[0] === 'gui' && p[2] === 'move' && p.length === 3) { if (c.args.length !== 2) fail(n, 'move needs 2 things: move(x, y)'); return [B('gu_move', { G: guiId(n, p[1]) }, { X: slot(c.args[0]), Y: slot(c.args[1]) })]; }
    if (nm === 'workspace.add') {
      const f = c.args.at(-1)?.k === 'func' ? c.args.at(-1) : null, a = f ? c.args.slice(0, -1) : c.args;
      if (a.length !== 4) fail(n, 'workspace.add needs a shape and where to put it, like workspace.add("box", 0, 10, 0)');
      const b = B('wo_add', { SHAPE: word(a[0], 'shape', nm) }, { X: slot(a[1]), Y: slot(a[2]), Z: slot(a[3]) });
      if (f) { const old = [alias, newName], name = f.params[0]; if (name) { alias = { ...alias, me: null, [name]: 'me' }; newName = name; } const d = into(f.body); [alias, newName] = old; if (d) b.inputs.DO = d; }
      return [b];
    }
    if (HATS[nm] || p[2] === 'onClick') fail(n, 'Events go on the outside, not inside other code');
    if (!CALLS[nm]) unknown(n, p); return [fill(n, CALLS[nm], c.args, nm)];
  }
  const tops = [], loose = [];
  for (const n of tree) {
    const c = n.k === 'do' && n.e.fn.k === 'path' ? n.e : null, p = c?.fn.p, h = p && HATS[p.join('.')], g = p && p[0] === 'gui' && p[2] === 'onClick' && p.length === 3;
    if (!h && !g) { loose.push(n); continue; }
    const f = c.args.at(-1); if (f?.k !== 'func') fail(n, `${p.join('.')} needs a function: ${p.join('.')}(function(player) ... end)`);
    alias = f.params[0] ? { [f.params[0]]: 'player' } : {};
    const hat = g ? B('gu_click', { G: guiId(n, p[1], 'button') }) : fill(n, h, c.args.slice(0, -1), p.join('.')), b = chain(body(f.body)); if (b) hat.next = { block: b }; tops.push(hat); alias = {};
  }
  if (loose.length) { const hat = B('ev_start'), b = chain(body(loose)); if (b) hat.next = { block: b }; tops.unshift(hat); } // code outside events runs when the game starts
  let y = 30; for (const t of tops) { t.x = 30; t.y = y; let k = 1; (function size(b) { for (; b; b = b.next?.block) { k++; for (const s of ['DO', 'ELSE']) if (b.inputs?.[s]) { k += 0.8; size(b.inputs[s].block); } } })(t.next?.block); y += k * 52 + 60; }
  return { script: tops.length ? { blocks: { languageVersion: 0, blocks: tops } } : null, vars: newVars, stats: newStats, data: newData };
}
