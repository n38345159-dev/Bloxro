// Ready-made things for Studio's toolbox (the starter games use them too), and the
// tiny helpers that build the same data Studio saves when you drag blocks.
let uid = 0, pn = 0;
const rnd = () => Math.random().toString(36).slice(2, 7), id = () => 'b' + (++uid).toString(36) + rnd();
export const N = n => ({ shadow: { type: 'num', id: id(), fields: { NUM: n } } }); // a number
export const T = s => ({ shadow: { type: 'txt', id: id(), fields: { TEXT: s } } }); // some text
export const V = b => ({ block: b }); // the answer of another block
export const B = (type, fields = {}, inputs = {}) => ({ type, id: id(), fields, inputs });
const chain = list => list.reduceRight((next, b) => (next ? { ...b, next: { block: next } } : b), null);
export const DO = (...l) => V(chain(l));
export const script = (...stacks) => ({ blocks: { languageVersion: 0, blocks: stacks.map((s, i) => ({ ...chain(s), x: 30 + (i % 2) * 400, y: 30 + Math.floor(i / 2) * 320 })) } });
export const part = (name, pos, size, color, more = {}) => ({ id: 'q' + (++pn).toString(36) + rnd(), name, shape: 'box', pos, size, color, rot: [0, 0, 0], material: 'plastic', ...more });
export const spawn = (pos, more) => part('Spawn', pos, [8, 1, 8], '#ffffff', { shape: 'spawn', ...more });
// short words for things scripts do a lot
export const sound = s => B('so_play', { S: s }), wait = s => B('co_wait', {}, { SECS: N(s) }), forever = (...l) => B('co_forever', {}, { DO: DO(...l) }), when = (cond, ...l) => B('co_if', {}, { IF: V(cond), DO: DO(...l) });
export const stat = k => V(B('st_get', { VAR: k })), less = (a, b) => B('op_cmp', { OP: '<' }, { A: a, B: b }), big = (text, s = 1.5) => B('ui_big', {}, { TEXT: typeof text === 'string' ? T(text) : text, SECS: N(s) }), burst = k => B('lo_burst', { FX: k }), start = (...l) => [B('ev_start'), ...l], touch = (...l) => [B('ev_touch'), ...l], click = (...l) => [B('ev_click'), ...l];
export const spin = (n, axis = 'y') => start(forever(B('mo_spin', { AXIS: axis }, { N: N(n) })));

// ---------- turning a finished group around ----------
const D = Math.PI / 180, mat = ([x, y, z]) => { const [a, b, c, d, e, f] = [Math.cos(x * D), Math.sin(x * D), Math.cos(y * D), Math.sin(y * D), Math.cos(z * D), Math.sin(z * D)]; return [[c * e, -c * f, d], [a * f + b * e * d, a * e - b * f * d, -b * c], [b * f - a * e * d, b * e + a * f * d, a * c]]; };
const angles = m => { const y = Math.asin(Math.min(1, Math.max(-1, m[0][2]))), near = Math.abs(m[0][2]) > 0.99999, r = v => Math.round(v / D * 100) / 100; return near ? [r(Math.atan2(m[2][1], m[1][1])), r(y), 0] : [r(Math.atan2(-m[1][2], m[2][2])), r(y), r(Math.atan2(-m[0][1], m[0][0]))]; };
const mul = (a, b) => a.map(r => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
let gn = 0;
// put parts somewhere: moved, turned around (degrees), bigger or smaller, and tied together with a name
export function put(parts, [x, y, z], { turn = 0, scale: k = 1, group } = {}) {
  const t = mat([0, turn, 0]), r2 = v => Math.round(v * 100) / 100, name = parts.length > 1 ? `${group || parts[0].name} ${++gn}` : null;
  return parts.map(p => ({ ...p, pos: t.map((r, i) => r2((r[0] * p.pos[0] + r[1] * p.pos[1] + r[2] * p.pos[2]) * k + [x, y, z][i])), size: p.size.map(v => r2(v * k)), rot: turn ? angles(mul(t, mat(p.rot))) : p.rot, ...(p.light ? { light: r2(p.light * k) } : {}), ...(name ? { group: name } : {}) }));
}

// ---------- things to look at ----------
const wood = '#9a6536', dark = '#3a3f55', leaf = ['#3fb54a', '#57c95a', '#2f9e44'];
const ball = (name, pos, size, color, more) => part(name, pos, Array.isArray(size) ? size : [size, size, size], color, { shape: 'ball', ...more }), tube = (name, pos, size, color, more) => part(name, pos, size, color, { shape: 'cylinder', ...more }), soft = { solid: false };
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return f(Math.round(Math.cos(a) * r * 100) / 100, Math.round(Math.sin(a) * r * 100) / 100, i, i / n * 360); });
export const THINGS = {
  tree: () => [tube('Trunk', [0, 3, 0], [1.8, 6, 1.8], wood, { material: 'wood' }), ball('Leaves', [0, 8.4, 0], [8, 7, 8], leaf[0], { material: 'grass' }), ball('Leaves', [2, 10.8, 1], [5, 4.6, 5], leaf[1], { material: 'grass' }), ball('Leaves', [-2, 10, -1.4], [4.6, 4, 4.6], leaf[2], { material: 'grass' })],
  pine: () => [tube('Trunk', [0, 1.5, 0], [1.3, 3, 1.3], '#7a4f2c', { material: 'wood' }), ...[[8, 3.6], [6.6, 5.7], [5, 7.8], [3.4, 9.7], [1.7, 11.4]].map(([w, y], i) => tube('Needles', [0, y, 0], [w, 1.9, w], i % 2 ? '#2f8f57' : '#267a4b', { material: 'grass' }))],
  palm: () => [tube('Trunk', [0, 5.5, 0], [1.4, 11, 1.4], '#b5814b', { material: 'wood' }), ...ring(6, 3, (x, z, i, a) => part('Palm leaf', [x, 11, z], [6.6, 0.4, 2], leaf[i % 2], { material: 'grass', rot: [0, -a, -16] })), ...ring(3, 0.9, (x, z) => ball('Coconut', [x, 10.3, z], 1.1, '#6b4423', { material: 'wood' }))],
  rock: () => [ball('Rock', [0, 1.3, 0], [6, 4.4, 5], '#9aa0ad', { material: 'stone' }), ball('Rock', [2.8, 0.7, 1.2], [3, 2.6, 3], '#868c9a', { material: 'stone' }), ball('Rock', [-2.5, 0.5, 1.5], [2.2, 1.8, 2.2], '#a9afbb', { material: 'stone' })],
  mushroom: () => [tube('Stem', [0, 1.8, 0], [1.7, 3.6, 1.7], '#fff1dc', { material: 'cloth' }), ball('Cap', [0, 4, 0], [7, 4, 7], '#ff4757'), ...ring(5, 2.2, (x, z) => ball('Dot', [x, 5.1, z], [1.3, 0.8, 1.3], '#ffffff', soft)), ball('Dot', [0, 5.9, 0], [1.5, 0.6, 1.5], '#ffffff', soft)],
  flowers: () => ring(6, 1.7, (x, z, i) => [tube('Stem', [x, 0.7 + i % 3 * 0.2, z], [0.2, 1.4 + i % 3 * 0.4, 0.2], leaf[2], soft), ball('Flower', [x, 1.6 + i % 3 * 0.4, z], [1.1, 0.7, 1.1], ['#ff5fa2', '#ffd23f', '#7a4dff', '#ff7a3d', '#4fc3ff', '#ffffff'][i], { material: 'cloth', ...soft })]).flat(),
  crystal: () => [[0, 3.4, 0, 6.8, 2, 0, 8], [1.7, 2, 0.6, 4, 1.4, 30, -20], [-1.6, 1.7, 0.8, 3.4, 1.3, 10, 24], [0.3, 1.3, -1.6, 2.6, 1.1, 50, 6]].map(([x, y, z, h, w, r, t], i) => part('Crystal', [x, y, z], [w, h, w], i % 2 ? '#7ef0ff' : '#b98bff', { material: 'ice', rot: [0, 45 + r, t], ...(i ? {} : { light: 16, fx: 'magic' }) })),
  campfire: () => [...ring(7, 2.2, (x, z) => ball('Stone', [x, 0.3, z], [1.2, 1, 1.2], '#8d93a0', { material: 'stone' })), ...[0, 60, 120].map(a => tube('Log', [0, 0.6, 0], [0.7, 3.4, 0.7], wood, { material: 'wood', rot: [90, 0, a] })), ball('Fire', [0, 1.2, 0], [1.3, 1, 1.3], '#ff8a1f', { material: 'neon', fx: 'fire', light: 24, ...soft })],
  lamp: () => [tube('Lamp foot', [0, 0.3, 0], [1.6, 0.6, 1.6], dark, { material: 'metal' }), tube('Lamp post', [0, 4, 0], [0.5, 7.6, 0.5], dark, { material: 'metal' }), ball('Light', [0, 8.6, 0], 1.9, '#ffe3a0', { material: 'neon', light: 26 }), tube('Lamp hat', [0, 9.7, 0], [2.2, 0.3, 2.2], dark, { material: 'metal' })],
  bench: () => [...[-0.65, 0, 0.65].map(z => part('Plank', [0, 1.6, z], [6, 0.3, 0.55], '#b87b45', { material: 'wood' })), part('Back', [0, 2.8, -1.05], [6, 1.4, 0.3], '#b87b45', { material: 'wood', rot: [-10, 0, 0] }), ...[-2.4, 2.4].map(x => part('Leg', [x, 0.75, 0], [0.4, 1.5, 1.8], dark, { material: 'metal' }))],
  fence: () => [...[-4, 0, 4].map(x => part('Post', [x, 1.5, 0], [0.7, 3, 0.7], '#a8713f', { material: 'wood' })), ...[1, 2.2].map(y => part('Rail', [0, y, 0], [8.6, 0.5, 0.35], '#c08a55', { material: 'wood' }))],
  sign: () => [part('Post', [0, 1.8, 0], [0.5, 3.6, 0.5], '#8a5a33', { material: 'wood' }), part('Sign', [0, 4, 0.2], [5, 2.4, 0.4], '#c98b4f', { material: 'wood', label: 'Hello!' })],
  house: () => {
    const wall = (n, p, s) => part(n, p, s, '#ffe9c9', { material: 'tiles' }), win = (p, s) => part('Window', p, s, '#a8e4ff', { material: 'glass', opacity: 0.7 });
    return [part('Floor', [0, 0.25, 0], [18, 0.5, 14], '#b87b45', { material: 'wood' }), wall('Back wall', [0, 4.5, -6.5], [18, 8, 1]), wall('Left wall', [-8.5, 4.5, 0.5], [1, 8, 13]), wall('Right wall', [8.5, 4.5, 0.5], [1, 8, 13]), wall('Front wall', [-5.5, 4.5, 6.5], [7, 8, 1]), wall('Front wall', [5.5, 4.5, 6.5], [7, 8, 1]), wall('Over the door', [0, 7.75, 6.5], [4, 1.5, 1]),
      win([-5.5, 5, 7.1], [3, 3, 0.3]), win([5.5, 5, 7.1], [3, 3, 0.3]), part('Roof', [0, 11, 4], [20, 5, 8], '#d9483b', { shape: 'wedge', material: 'brick' }), part('Roof', [0, 11, -4], [20, 5, 8], '#d9483b', { shape: 'wedge', material: 'brick', rot: [0, 180, 0] }), part('Chimney', [6, 13, -3], [2, 5, 2], '#a34a3c', { material: 'brick', fx: 'smoke' }), ball('Lamp', [0, 7.4, 0], 1.4, '#ffe3a0', { material: 'neon', light: 20 })];
  },
  tower: () => [tube('Tower', [0, 9, 0], [10, 18, 10], '#a7adba', { material: 'stone' }), tube('Tower top', [0, 18.6, 0], [12.4, 1.6, 12.4], '#8f95a3', { material: 'stone' }), ...ring(8, 5.3, (x, z, i, a) => part('Tooth', [x, 20.4, z], [1.6, 2, 2.2], '#a7adba', { material: 'stone', rot: [0, -a, 0] })), tube('Flag pole', [0, 23, 0], [0.4, 8, 0.4], dark, { material: 'metal' }), part('Flag', [2.1, 25.6, 0], [4, 2.4, 0.2], '#ff4757', { material: 'cloth', ...soft })],
  stairs: () => Array.from({ length: 6 }, (_, i) => part('Step', [0, i + 0.5, 5 - i * 2], [7, 1 + 0, 2.2], i % 2 ? '#aab0bd' : '#989eac', { material: 'stone' })),
  bridge: () => [...Array.from({ length: 8 }, (_, i) => part('Plank', [0, 0.6, i * 2 - 7], [6, 0.5, 1.7], i % 2 ? '#b87b45' : '#a86e3b', { material: 'wood' })), ...[-3, 3].flatMap(x => [part('Rail', [x, 2.6, 0], [0.4, 0.4, 16], '#8a5a33', { material: 'wood' }), ...[-7, 0, 7].map(z => part('Post', [x, 1.6, z], [0.6, 3, 0.6], '#8a5a33', { material: 'wood' }))])],
  pond: () => [tube('Water', [0, 0.15, 0], [14, 0.3, 14], '#3da5ff', { material: 'water', ...soft }), ...ring(12, 7.2, (x, z, i) => ball('Stone', [x, 0.3, z], [2.2 + i % 3 * 0.4, 1.4 + i % 2 * 0.4, 2.2], i % 2 ? '#9aa0ad' : '#868c9a', { material: 'stone' })), ...[[2, 1], [-2.4, 2.4]].map(([x, z]) => tube('Lily pad', [x, 0.38, z], [2, 0.12, 2], leaf[1], { material: 'grass', ...soft }))],
  cloud: () => [[0, 0, 0, 7, 4.4], [4, -0.4, 0.5, 5, 3.4], [-4, -0.5, -0.3, 5.4, 3.2], [1, 1.2, -1.4, 5, 3.6]].map(([x, y, z, w, h]) => ball('Cloud', [x, y + 2, z], [w, h, w * 0.8], '#ffffff', { material: 'snow', ...soft })),
  car: () => [part('Body', [0, 1.5, 0], [4.4, 1.4, 9], '#ff4757', { material: 'metal' }), part('Cabin', [0, 2.9, 0.4], [3.8, 1.5, 4.4], '#a8e4ff', { material: 'glass', opacity: 0.9 }), part('Car roof', [0, 3.75, 0.4], [4, 0.3, 4.6], '#ff4757', { material: 'metal' }), ...[[-2.2, -2.8], [2.2, -2.8], [-2.2, 2.9], [2.2, 2.9]].map(([x, z]) => tube('Wheel', [x, 0.95, z], [1.9, 0.8, 1.9], '#2b2d3d', { rot: [0, 0, 90] })), ...[-1.4, 1.4].flatMap(x => [part('Front light', [x, 1.7, -4.5], [0.9, 0.5, 0.2], '#fff3b8', { material: 'neon', light: 8 }), part('Back light', [x, 1.7, 4.5], [0.9, 0.4, 0.2], '#ff2f45', { material: 'neon' })])],
  rocket: () => [tube('Rocket', [0, 7, 0], [4, 10, 4], '#f3f6ff', { material: 'metal' }), ball('Nose', [0, 12, 0], [4, 6, 4], '#ff4757', { material: 'metal' }), ball('Window', [0, 9, 1.7], [1.8, 1.8, 0.8], '#7ef0ff', { material: 'neon' }), ...[0, 90, 180, 270].map(a => { const t = a * D, [x, z] = [Math.sin(t) * 2.7, Math.cos(t) * 2.7]; return part('Fin', [Math.round(x * 100) / 100, 2.6, Math.round(z * 100) / 100], [0.4, 4, 2.6], '#ff4757', { shape: 'wedge', rot: [0, a, 0], material: 'metal' }); }), tube('Engine', [0, 1.6, 0], [2.6, 1, 2.6], dark, { material: 'metal' }), ball('Flame', [0, 0.7, 0], [1.6, 1.4, 1.6], '#ff9a2e', { material: 'neon', fx: 'fire', light: 16, ...soft })],
};

// ---------- things with code inside ----------
export const lava = () => script(touch(sound('ouch'), B('pl_kill')));
// best = also keep the player's highest score there
export const coin = (pts, name = 'Coins', best) => script(spin(6, 'z'), touch(B('st_change', { VAR: name }, { V: N(pts) }), ...(best ? [when(less(stat(best), stat(name)), B('st_set', { VAR: best }, { V: stat(name) }))] : []), sound('coin'), burst('coins'), B('lo_hide'), wait(6), B('lo_show')));
export const checkpoint = n => script(touch(B('pl_checkpoint'), when(less(stat('Stage'), N(n)), B('st_set', { VAR: 'Stage' }, { V: N(n) }), sound('ding'), burst('stars'), big(`Checkpoint ${n}!`))));
export const slide = (dir, back, n, s) => script(start(forever(B('mo_glide', { DIR: dir }, { N: N(n), SECS: N(s) }), B('mo_glide', { DIR: back }, { N: N(n), SECS: N(s) }))));
export const finish = () => script(touch(B('st_change', { VAR: 'Wins' }, { V: N(1) }), burst('confetti'), B('ui_win'), sound('win'), wait(4)));
export const vanish = () => script(touch(wait(0.7), burst('smoke'), B('lo_hide'), wait(2), B('lo_show')));
const COIN = { shape: 'cylinder', rot: [90, 0, 0], solid: false, material: 'metal', fx: 'sparkles' };
export const coinPart = (name, pos, size, pts, best, more) => part(name, pos, [size, size * 0.18, size], '#ffc21f', { ...COIN, script: coin(pts, 'Coins', best), ...more });
export const zombie = (name, pos, speed, scripts, more) => part(name, pos, [2.4, 5, 2.4], '#7a5cff', { shape: 'npc', look: 'zombie', solid: false, script: script(start(wait(1), forever(B('mo_chase', {}, { N: N(speed) }))), ...scripts), ...more });
// tools
export const P = (t, a) => V(B(t, { AXIS: a })), plus = (a, n) => V(B('op_math', { OP: '+' }, { A: a, B: N(n) }));
export const SW = [0.8, 4.4, 0.5], BL = [0.7, 1.4, 2.6], BR = [1.4, 1.4, 1.4];
const held = (shape, scripts, more) => ({ shape, material: 'plastic', solid: false, tool: 'start', script: script(...scripts), ...more }), use = (...l) => [B('tl_use'), ...l];
export const sword = more => held('sword', [use(sound('jump'), B('tl_swing', {}, { N: N(25), R: N(8) }), wait(0.4))], more);
export const blaster = more => held('blaster', [use(sound('laser'), B('tl_shoot', { COLOR: '#ffe14d' }, { N: N(15) }), wait(0.3))], more);
export const builder = more => held('box', [use(sound('pop'), B('wo_add', { SHAPE: 'box' }, { X: P('tl_aim', 'x'), Y: plus(P('tl_aim', 'y'), 2), Z: P('tl_aim', 'z'), DO: DO(B('lo_randcolor'), burst('stars'), wait(30), B('co_delete')) }))], { material: 'brick', ...more });
const pan = more => held('pan', [use(sound('jump'), B('tl_bonk', {}, { N: N(100), R: N(8) }), wait(0.8))], { material: 'metal', ...more });
const wand = more => held('cylinder', [use(sound('laser'), B('wo_add', { SHAPE: 'ball' }, { X: P('tl_aim', 'x'), Y: plus(P('tl_aim', 'y'), 2), Z: P('tl_aim', 'z'), DO: DO(B('lo_randcolor'), B('lo_material', { M: 'neon' }), burst('magic'), wait(4), burst('stars'), B('co_delete')) }), wait(0.4))], { material: 'neon', ...more });
const soda = more => held('cylinder', [use(sound('ding'), B('pl_speed', {}, { N: N(36) }), B('ui_big', {}, { TEXT: T('ZOOM!'), SECS: N(1) }), wait(5), B('pl_speed', {}, { N: N(16) }))], { material: 'metal', ...more });
export const portal = (to = [0, 0, -14]) => { const out = part('Portal exit', [to[0], 0.5, to[2]], [6, 1, 6], '#ff8a3d', { shape: 'cylinder', material: 'neon', fx: 'magic' }); return [part('Portal', [0, 0.5, 0], [6, 1, 6], '#2f9bff', { shape: 'cylinder', material: 'neon', fx: 'magic', label: 'PORTAL', light: 12, script: script(touch(sound('laser'), burst('magic'), B('pl_tp', { TARGET: out.id }))) }), out]; };

// key = its picture, cat = where it is in the toolbox, make = the parts it is made of, stats = scores it needs, lift = floats this high
const one = (key, cat, label, make, more) => ({ key, cat, label, make, ...more }), just = (name, size, color, more) => () => [part(name, [0, size[1] / 2, 0], size, color, typeof more === 'function' ? more() : more)];
const SHAPE = [['box', 'Block', [4, 1, 4], '#2f9bff'], ['ball', 'Ball', [4, 4, 4], '#ff4757'], ['cylinder', 'Cylinder', [4, 4, 4], '#ff9a3d'], ['wedge', 'Ramp', [4, 3, 6], '#9b5de5'], ['spawn', 'Spawn', [8, 1, 8], '#ffffff'], ['npc', 'Character', [2.4, 5, 2.4], '#2f7bff']];
const NAME = { tree: 'Tree', pine: 'Pine', palm: 'Palm tree', rock: 'Rocks', mushroom: 'Mushroom', flowers: 'Flowers', crystal: 'Crystals', campfire: 'Campfire', lamp: 'Street lamp', bench: 'Bench', fence: 'Fence', sign: 'Sign', house: 'House', tower: 'Tower', stairs: 'Stairs', bridge: 'Bridge', pond: 'Pond', cloud: 'Cloud', car: 'Car', rocket: 'Rocket' };
export const PREFABS = [
  ...SHAPE.map(([s, name, size, color]) => one(s, 'shape', name, just(name, size, color, { shape: s }))),
  one('coin', 'code', 'Coin', () => [coinPart('Coin', [0, 2, 0], 2.4, 1)], { stats: ['Coins'], words: 'money gold score' }),
  one('lava', 'code', 'Lava', just('Lava', [6, 1, 6], '#ff5a1f', () => ({ material: 'lava', light: 10, script: lava() })), { words: 'kill death hurt' }),
  one('bouncer', 'code', 'Bouncer', just('Bouncer', [6, 1, 6], '#ff5fa2', () => ({ material: 'neon', script: script(touch(sound('boing'), B('pl_launch', {}, { N: N(100) }))) })), { words: 'jump trampoline launch' }),
  one('checkpoint', 'code', 'Checkpoint', just('Checkpoint', [8, 1, 8], '#3ddc84', () => ({ material: 'neon', fx: 'sparkles', script: checkpoint(1) })), { stats: ['Stage'], words: 'flag obby stage save' }),
  one('saver', 'code', 'Save Station', () => [tube('Save Station', [0, 0.5, 0], [6, 1, 6], '#18b663', { material: 'neon', label: 'SAVE', light: 14, fx: 'magic', script: script(touch(B('sv_save'), sound('ding'), burst('stars'), big('Saved!'), wait(3))) })], { words: 'data keep remember' }),
  one('mover', 'code', 'Mover', just('Mover', [6, 1, 6], '#2f9bff', () => ({ material: 'metal', script: slide('right', 'left', 12, 2) })), { words: 'moving platform slide' }),
  one('vanisher', 'code', 'Vanisher', just('Vanisher', [6, 1, 6], '#8ee3ff', () => ({ material: 'glass', opacity: 0.8, script: vanish() })), { words: 'disappear fade' }),
  one('spinner', 'code', 'Spinner', () => [part('Spinner', [0, 1.5, 0], [22, 1.4, 1.4], '#ff4757', { material: 'metal', script: script(spin(5), touch(B('pl_knock', {}, { N: N(60) }), sound('boing'), wait(0.5))) })], { words: 'spin sweeper knock' }),
  one('speed', 'code', 'Speed Pad', just('Speed Pad', [6, 0.5, 6], '#22d3ee', () => ({ material: 'neon', label: 'SPEED!', script: script(touch(sound('jump'), B('pl_speed', {}, { N: N(34) }), wait(4), B('pl_speed', {}, { N: N(16) }))) })), { words: 'fast run boost' }),
  one('portal', 'code', 'Portal', () => portal(), { words: 'teleport warp', apart: true }),
  one('door', 'code', 'Door', () => [part('Door', [0, 4, 0], [5, 8, 0.8], '#b87b45', { material: 'wood', label: 'CLICK ME', script: script(click(sound('pop'), B('lo_solid', { S: 'ghost' }), B('lo_opacity', {}, { N: N(75) }), wait(3), B('lo_solid', { S: 'solid' }), B('lo_opacity', {}, { N: N(0) }))) })], { words: 'open gate' }),
  one('zombie', 'code', 'Zombie', () => [zombie('Zombie', [0, 2.5, 0], 9, [touch(sound('ouch'), B('pl_damage', {}, { N: N(35) })), [B('ev_hit'), sound('pop'), burst('smoke'), B('co_delete')]], { label: 'ZOMBIE' })], { words: 'enemy monster bad' }),
  one('friend', 'code', 'Talking Friend', () => [part('Friend', [0, 2.5, 0], [2.4, 5, 2.4], '#18b663', { shape: 'npc', look: 'friend', script: script(start(forever(B('co_ifelse', {}, { IF: V(less(V(B('se_dist')), N(12))), DO: DO(B('lo_label', {}, { TEXT: T('Hi! Welcome to my game!') })), ELSE: DO(B('lo_label', {}, { TEXT: T('') })) }), wait(0.3)))) })], { words: 'npc person talk shopkeeper' }),
  one('medkit', 'code', 'Medkit', () => [part('Medkit', [0, 1.5, 0], [3, 2, 3], '#ffffff', { label: '+HEALTH', solid: false, fx: 'hearts', script: script(touch(B('pl_heal', {}, { N: N(100) }), sound('ding'), B('lo_hide'), wait(10), B('lo_show'))) })], { words: 'heal health heart' }),
  one('lucky', 'code', 'Lucky Block', () => [part('Lucky Block', [0, 2.5, 0], [4, 4, 4], '#ffd23f', { label: '?', light: 10, fx: 'sparkles', script: script(touch(B('st_change', { VAR: 'Coins' }, { V: V(B('op_random', {}, { A: N(1), B: N(10) })) }), sound('win'), burst('coins'), burst('confetti'), B('lo_hide'), wait(8), B('lo_show'))) })], { stats: ['Coins'], words: 'random surprise prize' }),
  one('clicker', 'code', 'Clicker Gem', () => [ball('Clicker Gem', [0, 3, 0], 4, '#7ef0ff', { material: 'ice', label: 'CLICK ME', light: 12, script: script(click(B('st_change', { VAR: 'Coins' }, { V: N(1) }), sound('coin'), burst('coins'), B('lo_size', {}, { N: N(120) }), wait(0.1), B('lo_size', {}, { N: N(100) })), spin(3)) })], { stats: ['Coins'], words: 'tap money' }),
  one('party', 'code', 'Party Popper', () => [tube('Party Popper', [0, 1.5, 0], [2, 3, 2], '#7a4dff', { label: 'CLICK ME', script: script(click(burst('confetti'), burst('stars'), sound('win'), wait(1))) })], { words: 'confetti fireworks' }),
  one('disco', 'code', 'Disco Tile', just('Disco Tile', [5, 0.5, 5], '#ff5fa2', () => ({ material: 'neon', script: script(start(forever(B('lo_randcolor'), B('co_wait', {}, { SECS: V(B('op_random', {}, { A: N(0.4), B: N(1.2) })) })))) })), { words: 'dance floor color light' }),
  one('finish', 'code', 'Finish', just('Finish', [10, 1, 10], '#ffd700', () => ({ material: 'neon', label: 'FINISH', fx: 'sparkles', script: finish() })), { stats: ['Wins'], words: 'win end goal' }),
  ...Object.entries(NAME).map(([k, label]) => one(k, 'thing', label, THINGS[k], k === 'cloud' ? { lift: 8 } : undefined)),
  ...[['sword', 'Sword', SW, '#dfe9ff', sword], ['blaster', 'Blaster', BL, '#ff4d5e', blaster], ['builder', 'Builder', BR, '#ff9a3d', builder], ['pan', 'Frying Pan', [3, 4.6, 0.5], '#5a6076', pan], ['wand', 'Magic Wand', [0.35, 3.4, 0.35], '#c48bff', wand], ['soda', 'Speed Soda', [1.1, 2, 1.1], '#22d3ee', soda]].map(([k, label, size, color, f]) => one(k, 'tool', label, () => [part(label, [0, size[1] / 2, 0], size, color, f())], { words: 'tool weapon hold' })),
];
