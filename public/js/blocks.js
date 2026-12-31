// All the drag-and-drop code blocks. Each line is: type, category, kind, words.
// {N=5} number, {T="hi"} text, {?A} true/false slot, {DO:} slot for blocks, {K:list} dropdown.
import { SOUNDS } from './sound.js';
import { MATERIALS, SHAPES, SKIES, WEATHER, EMOTES } from '../shared/room.js';
const Blockly = window.Blockly;
export const env = { vars: () => [], stats: () => [], data: () => [], parts: () => [], guis: () => [], tools: () => [] };
const CATS = { events: ['Events', '#FFBF00'], motion: ['Motion', '#4C97FF'], looks: ['Looks', '#9966FF'], player: ['Player', '#FF5C77'], screen: ['Screen', '#12B5A6'], sound: ['Sound', '#CF63CF'], tools: ['Tools', '#A0653A'], world: ['World', '#5B5BD6'], control: ['Control', '#FFAB19'], sensing: ['Sensing', '#5CB1D6'], saving: ['Saving', '#0F8A6B'], ops: ['Math', '#59C059'], vars: ['Variables', '#FF8C1A'] };
const same = l => l.map(x => [x, x]);
export const LISTS = {
  dir: [['up ⬆', 'up'], ['down ⬇', 'down'], ['left ⬅', 'left'], ['right ➡', 'right'], ['forward', 'forward'], ['back', 'back']],
  axis: [['around ↻', 'y'], ['flip', 'x'], ['roll', 'z']], xyz: [['height (y)', 'y'], ['left/right (x)', 'x'], ['forward/back (z)', 'z']],
  key: [['space', 'space'], ['any key', 'any'], ...same('efqrxzcvtgbnhjklmuiopywasd1234567890'.split('')), ['up arrow', 'up'], ['down arrow', 'down'], ['left arrow', 'left'], ['right arrow', 'right']],
  mat: same(MATERIALS), solid: [['solid', 'solid'], ['ghost (walk through)', 'ghost']], at: same(['top', 'middle', 'bottom']), sound: same(SOUNDS), op: [['+', '+'], ['-', '-'], ['×', '*'], ['÷', '/'], ['remainder ÷', 'mod']], cmp: same(['=', '<', '>']),
  shape: SHAPES.filter(s => s !== 'spawn').map(s => [{ box: 'block', wedge: 'ramp', npc: 'character' }[s] || s, s]), fall: [['fall down', 'fall'], ['stay in the air', 'still']], tools: () => [['this tool', 'me'], ...env.tools()],
  bool: same(['true', 'false']), gui: () => guiList(), button: () => guiList('button'), bar: () => guiList('bar'),
  fx: [['sparkle ✨', 'sparkles'], ['burn 🔥', 'fire'], ['smoke 💨', 'smoke'], ['make hearts 💖', 'hearts'], ['make bubbles 🫧', 'bubbles'], ['look magic 🔮', 'magic'], ['stop effects', 'none']],
  burst: [['stars ⭐', 'stars'], ['confetti 🎉', 'confetti'], ['smoke 💨', 'smoke'], ['hearts 💖', 'hearts'], ['explosion 💥', 'boom'], ['splash 💦', 'splash'], ['coins 🪙', 'coins'], ['magic 🔮', 'magic']],
  emote: same(EMOTES), sky: same(SKIES), weather: WEATHER.map(w => [w === 'none' ? 'clear' : w, w]), data: () => orNone(env.data()),
  vars: () => orNone(env.vars()), stats: () => orNone(env.stats()), parts: () => [['this block', 'me'], ...env.parts()],
};
const orNone = l => (l.length ? same(l) : [['(make one first!)', '']]);
const guiList = t => { const l = env.guis().filter(g => !t || g[2] === t).map(g => [g[0], g[1]]); return l.length ? l : [[`(add a ${t || 'thing'} in the Screen tab)`, '']]; };
const H = 'hat', S = 'do', R = 'say', Q = 'ask', E = 'end';
export const DEFS = [
  ['ev_start', 'events', H, 'when game starts 🏁'], ['ev_touch', 'events', H, 'when a player touches me'], ['ev_click', 'events', H, 'when I get clicked'], ['ev_key', 'events', H, 'when {KEY:key} key pressed'], ['ev_join', 'events', H, 'when a player joins'], ['ev_died', 'events', H, 'when a player dies'], ['ev_msg', 'events', H, 'when I hear {MSG=~go!}'], ['ev_broadcast', 'events', S, 'shout {MSG=~go!}'],
  ['mo_move', 'motion', S, 'move {DIR:dir} {N=2}'], ['mo_glide', 'motion', S, 'glide {DIR:dir} {N=10} in {SECS=2} seconds'], ['mo_spin', 'motion', S, 'turn {AXIS:axis} {N=15} degrees'], ['mo_chase', 'motion', S, 'chase nearest player at speed {N=10}'], ['mo_goto', 'motion', S, 'go to x {X=0} y {Y=5} z {Z=0}'], ['mo_home', 'motion', S, 'go back to where I started'], ['mo_pos', 'motion', R, 'my {AXIS:xyz}'],
  ['lo_color', 'looks', S, 'set my color to {COLOR#}'], ['lo_randcolor', 'looks', S, 'random color!'], ['lo_hide', 'looks', S, 'hide'], ['lo_show', 'looks', S, 'show'], ['lo_size', 'looks', S, 'set my size to {N=150} %'], ['lo_opacity', 'looks', S, 'make me {N=50} % see-through'], ['lo_material', 'looks', S, 'turn me into {M:mat}'], ['lo_solid', 'looks', S, 'make me {S:solid}'], ['lo_label', 'looks', S, 'write {TEXT="Hello!"} above me'], ['lo_fx', 'looks', S, 'make me {FX:fx}'], ['lo_burst', 'looks', S, 'puff of {FX:burst} from me'], ['lo_light', 'looks', S, 'shine like a lamp {N=20} 💡'],
  ['pl_kill', 'player', S, 'K.O. the player 💀'], ['pl_damage', 'player', S, 'hurt player by {N=25}'], ['pl_heal', 'player', S, 'heal player by {N=25}'], ['pl_launch', 'player', S, 'launch player up {N=100} 🚀'], ['pl_knock', 'player', S, 'knock player away from me {N=80}'], ['pl_tp', 'player', S, 'teleport player to {TARGET:parts}'], ['pl_checkpoint', 'player', S, 'make me the player\'s checkpoint 🚩'], ['pl_speed', 'player', S, 'set player speed to {N=30}'], ['pl_jump', 'player', S, 'set player jump to {N=80}'], ['pl_say', 'player', S, 'player says {TEXT="Hi!"}'], ['pl_emote', 'player', S, 'player does {E:emote} 🕺'], ['pl_shake', 'player', S, 'shake player\'s camera {N=5}'], ['pl_name', 'player', R, 'player name'], ['pl_health', 'player', R, 'player health'],
  ['ui_text', 'screen', S, 'show text {TEXT="Hello!"} at {AT:at} of screen'], ['ui_big', 'screen', S, 'show BIG text {TEXT="WOW!"} for {SECS=2} seconds'], ['ui_clear', 'screen', S, 'clear screen text'], ['ui_win', 'screen', S, 'player WINS! 🏆'],
  ['gu_click', 'screen', H, 'when button {G:button} clicked'], ['gu_text', 'screen', S, 'set {G:gui} text to {TEXT="Hello!"}'], ['gu_show', 'screen', S, 'show {G:gui}'], ['gu_hide', 'screen', S, 'hide {G:gui}'], ['gu_bar', 'screen', S, 'fill bar {G:bar} to {N=50} %'], ['gu_color', 'screen', S, 'set {G:gui} color to {COLOR#}'], ['gu_move', 'screen', S, 'move {G:gui} to across {X=50} % down {Y=50} %'],
  ['tl_use', 'tools', H, 'when a player uses me ⚔️'], ['tl_equip', 'tools', H, 'when a player holds me'], ['ev_hit', 'tools', H, 'when a tool hits me 💥'], ['tl_swing', 'tools', S, 'swing! hurt players by {N=25} reach {R=8}'], ['tl_bonk', 'tools', S, 'BONK! send players flying {N=80} reach {R=8}'], ['ev_bonk', 'tools', H, 'when a player bonks someone'], ['ev_ko', 'tools', H, 'when a player knocks someone out 🏆'], ['tl_shoot', 'tools', S, 'shoot {COLOR#} hurt players by {N=20}'], ['tl_give', 'tools', S, 'give player {TOOL:tools}'], ['tl_take', 'tools', S, 'take {TOOL:tools} from player'], ['tl_has', 'tools', Q, 'player is holding {TOOL:tools}?'], ['tl_aim', 'tools', R, 'where player aimed {AXIS:xyz}'],
  ['wo_add', 'world', S, 'create a {SHAPE:shape} at x {X=0} y {Y=10} z {Z=0} and tell it to{DO:}'], ['wo_copy', 'world', S, 'add a copy of {P:parts} at x {X=0} y {Y=10} z {Z=0}'], ['lo_dims', 'world', S, 'make me {X=4} wide {Y=4} tall {Z=4} long'], ['lo_fall', 'world', S, 'make me {S:fall}'], ['wo_sky', 'world', S, 'change the sky to {SKY:sky}'], ['wo_weather', 'world', S, 'change the weather to {W:weather}'], ['pl_pos', 'world', R, 'player\'s {AXIS:xyz}'],
  ['so_play', 'sound', S, 'play sound {S:sound}'],
  ['co_wait', 'control', S, 'wait {SECS=1} seconds'], ['co_repeat', 'control', S, 'repeat {N=10} times{DO:}'], ['co_forever', 'control', E, 'forever{DO:}'], ['co_if', 'control', S, 'if {?IF} then{DO:}'], ['co_ifelse', 'control', S, 'if {?IF} then{DO:}else{ELSE:}'], ['co_waituntil', 'control', S, 'wait until {?IF}'], ['co_until', 'control', S, 'repeat until {?IF}{DO:}'], ['co_stop', 'control', E, 'stop this script'], ['ev_clone', 'control', H, 'when I start as a copy'], ['co_clone', 'control', S, 'make a copy of me'], ['co_delete', 'control', E, 'delete me'],
  ['se_touching', 'sensing', Q, 'a player is touching me?'], ['se_key', 'sensing', Q, '{KEY:key} key is down?'], ['se_dist', 'sensing', R, 'distance to nearest player'], ['se_timer', 'sensing', R, 'seconds since start'], ['se_count', 'sensing', R, 'number of players'],
  ['sv_loaded', 'saving', H, 'when a player\'s save loads 💾'], ['sv_save', 'saving', S, 'save player\'s progress 💾'], ['sv_load', 'saving', S, 'load player\'s progress'], ['sv_has', 'saving', Q, 'player has a save?'], ['sv_wipe', 'saving', S, 'delete player\'s save (start over)'],
  ['sv_set', 'saving', S, 'set player\'s saved {VAR:data} to {V=0}'], ['sv_change', 'saving', S, 'change player\'s saved {VAR:data} by {V=1}'], ['sv_get', 'saving', R, 'player\'s saved {VAR:data}'], ['sv_gset', 'saving', S, 'set everyone\'s saved {VAR:data} to {V=0}'], ['sv_gchange', 'saving', S, 'change everyone\'s saved {VAR:data} by {V=1}'], ['sv_gget', 'saving', R, 'everyone\'s saved {VAR:data}'],
  ['op_math', 'ops', R, '{A=1} {OP:op} {B=1}'], ['op_random', 'ops', R, 'random {A=1} to {B=10}'], ['op_cmp', 'ops', Q, '{A=1} {OP:cmp} {B=1}'], ['op_and', 'ops', Q, '{?A} and {?B}'], ['op_or', 'ops', Q, '{?A} or {?B}'], ['op_not', 'ops', Q, 'not {?A}'], ['op_bool', 'ops', Q, '{B:bool}'], ['op_join', 'ops', R, 'join {A="hello! my name is "} {B="Bob"}'], ['op_round', 'ops', R, 'round {A=1.5}'],
  ['va_set', 'vars', S, 'set {VAR:vars} to {V=0}'], ['va_change', 'vars', S, 'change {VAR:vars} by {V=1}'], ['va_get', 'vars', R, '{VAR:vars}'], ['st_set', 'vars', S, 'set player\'s {VAR:stats} to {V=0}'], ['st_change', 'vars', S, 'change player\'s {VAR:stats} by {V=1}'], ['st_get', 'vars', R, 'player\'s {VAR:stats}'],
];
const TOK = /\{([^}]+)\}/g, shadows = {};
function lay(block, words, type) {
  let pre = [], at = 0; const flush = (input) => { for (const f of pre) input.appendField(...f); pre = []; return input; };
  const say = s => { if (s.trim()) pre.push([s.trim()]); };
  for (const m of words.matchAll(TOK)) {
    say(words.slice(at, m.index)); at = m.index + m[0].length; const t = m[1]; let q;
    if (t.endsWith('#')) pre.push([new (window.FieldColour)('#ff4757'), t.slice(0, -1)]);
    else if (t[0] === '?') flush(block.appendValueInput(t.slice(1))).setCheck('Boolean');
    else if (t.endsWith(':')) { if (pre.length) flush(block.appendDummyInput()); block.appendStatementInput(t.slice(0, -1)); }
    else if ((q = t.match(/^(\w+):(\w+)$/))) pre.push([new Blockly.FieldDropdown(LISTS[q[2]]), q[1]]);
    else if ((q = t.match(/^(\w+)=~(.*)$/))) pre.push([new Blockly.FieldTextInput(q[2]), q[1]]);
    else if ((q = t.match(/^(\w+)="(.*)"$/))) { flush(block.appendValueInput(q[1])); (shadows[type] ||= {})[q[1]] = { shadow: { type: 'txt', fields: { TEXT: q[2] } } }; }
    else if ((q = t.match(/^(\w+)=(.*)$/))) { flush(block.appendValueInput(q[1])); (shadows[type] ||= {})[q[1]] = { shadow: { type: 'num', fields: { NUM: +q[2] } } }; }
  }
  say(words.slice(at)); if (pre.length) flush(block.appendDummyInput());
}
export function setup() {
  for (const [type, cat, kind, words] of DEFS) Blockly.Blocks[type] = { init() {
    lay(this, words, type); this.setInputsInline(true); this.setStyle(kind === H ? cat + '_hat' : cat);
    if (kind === R) this.setOutput(true, 'Value'); else if (kind === Q) this.setOutput(true, 'Boolean'); else { if (kind !== H) this.setPreviousStatement(true); if (kind !== E) this.setNextStatement(true); }
  } };
  Blockly.Blocks.num = { init() { this.appendDummyInput().appendField(new Blockly.FieldNumber(0), 'NUM'); this.setOutput(true, 'Value'); this.setStyle('ops'); } };
  Blockly.Blocks.txt = { init() { this.appendDummyInput().appendField(new Blockly.FieldTextInput(''), 'TEXT'); this.setOutput(true, 'Value'); this.setStyle('ops'); } };
  const probe = new Blockly.Workspace(); for (const d of DEFS) probe.newBlock(d[0]); probe.dispose(); // fills in the default bubbles
}
const item = type => ({ kind: 'block', type, inputs: shadows[type] });
export const toolbox = () => ({ kind: 'categoryToolbox', contents: Object.entries(CATS).map(([id, [name, colour]]) => ({ kind: 'category', name, categorystyle: id, ...(id === 'vars' ? { custom: 'BLX_VARS' } : id === 'saving' ? { custom: 'BLX_SAVE' } : { contents: DEFS.filter(d => d[1] === id).map(d => item(d[0])) }) })) });
export const varFlyout = () => {
  const pick = p => DEFS.filter(d => d[0].startsWith(p)).map(d => item(d[0])), btn = (text, k) => ({ kind: 'button', text, callbackKey: k }), lab = text => ({ kind: 'label', text });
  return [lab('Everyone shares these'), btn('Make a Variable', 'NEW_VAR'), ...(env.vars().length ? pick('va_') : []), lab('Each player has their own (shows on the leaderboard)'), btn('Make a Leaderboard Score', 'NEW_STAT'), ...(env.stats().length ? pick('st_') : [])];
};
export const saveFlyout = () => {
  const pick = l => l.split(' ').map(t => item('sv_' + t)), lab = text => ({ kind: 'label', text });
  return [lab('Easy way: remember scores by themselves'), { kind: 'button', text: '💾 Choose what to remember', callbackKey: 'SAVE_SETUP' }, ...pick('loaded has wipe'), lab('Or do it yourself'), ...pick('save load'),
    lab('Your own saved things (like a pet or a best time)'), { kind: 'button', text: 'Make a Saved Thing', callbackKey: 'NEW_DATA' }, ...(env.data().length ? pick('set change get gset gchange gget') : [])];
};
// search: every block whose words (or group) match
const ALSO = {
  ev_start: 'begin flag green', ev_touch: 'hit step on collide bump', ev_click: 'tap press mouse', ev_key: 'keyboard button', ev_join: 'enter new person', ev_died: 'death killed ko', ev_msg: 'message receive listen event', ev_broadcast: 'message send tell signal event',
  mo_move: 'walk go step', mo_glide: 'slide smooth move walk', mo_spin: 'rotate spin', mo_chase: 'follow enemy zombie run after monster', mo_goto: 'teleport position move set', mo_home: 'reset return', mo_pos: 'position where',
  lo_color: 'paint colour', lo_randcolor: 'colour rainbow', lo_hide: 'invisible vanish disappear', lo_show: 'visible appear', lo_size: 'grow shrink big small scale', lo_opacity: 'transparent invisible glass fade', lo_material: 'texture', lo_solid: 'collide wall', lo_label: 'sign text name', lo_fx: 'particles effect trail', lo_burst: 'explode bomb particles effect boom', lo_light: 'glow bright',
  pl_kill: 'die death kill ko lava', pl_damage: 'damage health attack', pl_heal: 'medkit fix', pl_launch: 'bounce jump trampoline fling throw fly', pl_knock: 'push fling bonk', pl_tp: 'portal move warp', pl_checkpoint: 'spawn respawn save', pl_speed: 'run fast slow walk', pl_jump: 'high power', pl_say: 'chat talk message', pl_emote: 'dance wave', pl_shake: 'earthquake', pl_name: 'who', pl_health: 'hp hearts life',
  ui_text: 'write words message title', ui_big: 'write words message title', ui_clear: 'remove hide', ui_win: 'finish end victory', gu_click: 'gui press tap', gu_text: 'gui label write', gu_show: 'gui open visible', gu_hide: 'gui close invisible', gu_bar: 'gui health progress', gu_color: 'gui paint colour', gu_move: 'gui position',
  tl_use: 'sword weapon click swing', tl_equip: 'take weapon', ev_hit: 'attacked shot', tl_swing: 'attack sword hit damage', tl_bonk: 'slap hit fling push', tl_shoot: 'gun blaster laser fire bullet', tl_give: 'sword weapon get item', tl_take: 'remove lose item', tl_has: 'has item', tl_aim: 'mouse click position',
  wo_add: 'spawn make new part block object build', wo_copy: 'clone spawn duplicate', lo_dims: 'size scale resize', lo_fall: 'gravity drop physics', wo_sky: 'time night day sunset', wo_weather: 'rain snow', pl_pos: 'position where', so_play: 'music noise audio',
  co_wait: 'pause delay sleep timer', co_repeat: 'loop again', co_forever: 'loop always while', co_if: 'check', co_ifelse: 'otherwise check', co_until: 'loop while', co_stop: 'end quit', co_clone: 'clone duplicate spawn', co_delete: 'remove destroy',
  se_touching: 'near hit', se_key: 'pressed keyboard', se_dist: 'near close far', se_timer: 'time clock', se_count: 'people how many', op_math: 'plus minus add subtract multiply divide times calculate', op_random: 'dice chance lucky', op_cmp: 'equals bigger smaller less more than compare', op_join: 'text combine words', op_round: 'whole',
}, GROUP = { vars: 'number remember', saving: 'remember keep data store', st: 'score coins money points leaderboard cash' };
export const findBlocks = q => { const w = q.toLowerCase().split(/\s+/), l = DEFS.filter(d => { const t = `${CATS[d[1]][0]} ${ALSO[d[0]] || ''} ${GROUP[d[1]] || ''} ${GROUP[d[0].slice(0, 2)] || ''} ${d[3].replace(/\{\w+:(\w+)\}/g, (m, k) => (Array.isArray(LISTS[k]) ? LISTS[k].map(x => x[0]).join(' ') : ''))}`.toLowerCase(); return w.every(x => t.includes(x)); }).slice(0, 25); return l.length ? l.map(d => item(d[0])) : [{ kind: 'label', text: 'No blocks found. Try "coin" or "color"' }]; };
const dark = (c, k = 0.8) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
export const theme = () => Blockly.Theme.defineTheme('bloxro', {
  base: Blockly.Themes.Zelos, startHats: false, fontStyle: { family: 'Nunito, sans-serif', weight: '900', size: 12 },
  blockStyles: Object.fromEntries(Object.entries(CATS).flatMap(([k, [, c]]) => { const s = { colourPrimary: c, colourSecondary: dark(c, 0.9), colourTertiary: dark(c) }; return [[k, s], [k + '_hat', { ...s, hat: 'cap' }]]; })),
  categoryStyles: Object.fromEntries(Object.entries(CATS).map(([k, [, c]]) => [k, { colour: c }])),
  componentStyles: { workspaceBackgroundColour: '#f7faff', toolboxBackgroundColour: '#ffffff', flyoutBackgroundColour: '#eef4fc', flyoutOpacity: 1, scrollbarColour: '#b9c6da' },
});
