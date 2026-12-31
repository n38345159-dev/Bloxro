// Ready-made games. They show up on the website and as "start from..." in Studio.
let uid = 0;
const id = () => 'b' + (++uid).toString(36) + Math.random().toString(36).slice(2, 7);
// Tiny helpers that build the same data Studio saves when you drag blocks.
const N = n => ({ shadow: { type: 'num', id: id(), fields: { NUM: n } } });
const T = s => ({ shadow: { type: 'txt', id: id(), fields: { TEXT: s } } });
const V = b => ({ block: b });
export const B = (type, fields = {}, inputs = {}) => ({ type, id: id(), fields, inputs });
const chain = list => list.reduceRight((next, b) => (next ? { ...b, next: { block: next } } : b), null);
const DO = (...l) => V(chain(l));
export const script = (...stacks) => ({ blocks: { languageVersion: 0, blocks: stacks.map((s, i) => ({ ...chain(s), x: 30 + (i % 2) * 400, y: 30 + Math.floor(i / 2) * 320 })) } });
let pn = 0;
const part = (name, pos, size, color, more = {}) => ({ id: 'q' + (++pn).toString(36) + Math.random().toString(36).slice(2, 6), name, shape: 'box', pos, size, color, rot: [0, 0, 0], material: 'plastic', ...more });
const spawn = (pos, more) => part('Spawn', pos, [8, 1, 8], '#ffffff', { shape: 'spawn', ...more });
const game = (name, desc, parts, more = {}) => ({ name, desc, settings: { sky: 'day', gravity: 100, speed: 16, jump: 50, ...more.settings }, vars: more.vars || [], stats: more.stats || [], script: more.script || null, parts });

const lava = () => script([B('ev_touch'), B('so_play', { S: 'ouch' }), B('pl_kill')]);
const coin = (pts, stat = 'Coins') => script(
  [B('ev_start'), B('co_forever', {}, { DO: DO(B('mo_spin', { AXIS: 'y' }, { N: N(6) })) })],
  [B('ev_touch'), B('st_change', { VAR: stat }, { V: N(pts) }), B('so_play', { S: 'coin' }), B('lo_hide'), B('co_wait', {}, { SECS: N(6) }), B('lo_show')]);
const checkpoint = n => script([B('ev_touch'), B('pl_checkpoint'), B('st_set', { VAR: 'Stage' }, { V: N(n) }), B('so_play', { S: 'ding' }),
  B('ui_big', {}, { TEXT: T(`Checkpoint ${n}!`), SECS: N(1.5) })]);
const slide = (dir, back, n, s) => script([B('ev_start'), B('co_forever', {}, { DO: DO(B('mo_glide', { DIR: dir }, { N: N(n), SECS: N(s) }), B('mo_glide', { DIR: back }, { N: N(n), SECS: N(s) })) })]);

function obby() {
  const c = ['#ff4d5e', '#ff9a3d', '#ffd23f', '#3ddc84', '#2f9bff', '#9b5de5'], p = [spawn([0, 0, 0], { size: [12, 1, 12] })];
  let z = -10, k = 0;
  const step = (x, y, size = [5, 1, 5], more) => p.push(part('Jump ' + ++k, [x, y, z], size, c[k % 6], more));
  for (const [x, y] of [[0, 0], [3, 1], [-2, 2.5], [2, 4]]) { step(x, y); z -= 9; }
  p.push(part('Checkpoint 1', [0, 4, z - 1], [10, 1, 8], '#3ddc84', { material: 'neon', script: checkpoint(1) })); z -= 14;
  p.push(part('Long Bridge', [0, 4, z - 8], [6, 1, 28], '#a9b4c8'));
  for (let i = 0; i < 4; i++) p.push(part('Lava ' + (i + 1), [i % 2 ? 1.7 : -1.7, 4.8, z + 1 - i * 6], [2.8, 0.8, 1.6], '#ff3b1f', { material: 'neon', script: lava() }));
  z -= 28;
  p.push(part('Moving Platform 1', [-8, 4, z], [6, 1, 6], '#2f9bff', { script: slide('right', 'left', 16, 3) })); z -= 9;
  p.push(part('Moving Platform 2', [8, 5, z], [6, 1, 6], '#9b5de5', { script: slide('left', 'right', 16, 3) })); z -= 10;
  p.push(part('Checkpoint 2', [0, 5, z], [10, 1, 8], '#3ddc84', { material: 'neon', script: checkpoint(2) })); z -= 9;
  p.push(part('Bounce Pad', [0, 5, z], [6, 1, 6], '#ff5fa2', { material: 'neon', label: 'BOING!', script: script([B('ev_touch'), B('so_play', { S: 'boing' }), B('pl_launch', {}, { N: N(100) })]) })); z -= 12;
  p.push(part('High Ledge', [0, 22, z], [10, 1, 10], '#ffd23f')); z -= 10;
  for (let i = 0; i < 3; i++) { p.push(part('Disappearing ' + (i + 1), [i % 2 ? 2 : -2, 22, z], [5, 1, 5], '#8ee3ff', { material: 'glass', opacity: 0.8,
    script: script([B('ev_touch'), B('co_wait', {}, { SECS: N(0.7) }), B('lo_hide'), B('co_wait', {}, { SECS: N(2) }), B('lo_show')]) })); z -= 9; }
  p.push(part('Finish', [0, 22, z - 5], [16, 1, 16], '#ffd700', { material: 'neon', label: 'FINISH', script: script([B('ev_touch'), B('st_change', { VAR: 'Wins' }, { V: N(1) }), B('ui_win'), B('so_play', { S: 'win' })]) }));
  return game('Rainbow Obby', 'Jump, dodge the lava, ride the platforms and get to the gold!', p, {
    stats: ['Stage', 'Wins'],
    script: script([B('ev_join'), B('ui_text', { AT: 'top' }, { TEXT: V(B('op_join', {}, { A: T('Good luck, '), B: V(B('pl_name')) })) }), B('co_wait', {}, { SECS: N(4) }), B('ui_clear')]),
  });
}
function coins() {
  const p = [part('Grass', [0, -1, 0], [90, 2, 90], '#5ecb4f', { material: 'grass' }), spawn([0, 0.5, 0])];
  const hills = [[-22, 2, -20, 4], [20, 3, -24, 6], [26, 1.5, 18, 3], [-26, 4, 22, 8]];
  hills.forEach(([x, y, z, h], i) => {
    p.push(part('Hill ' + (i + 1), [x, y, z], [14, h, 14], ['#ff9a3d', '#2f9bff', '#ff5fa2', '#9b5de5'][i], { material: 'brick' }));
    p.push(part('Ramp ' + (i + 1), [x, h / 2, z + 7 + h], [6, h, h * 2], '#c98b4f', { shape: 'wedge', material: 'wood' }));
    p.push(part('Big Coin ' + (i + 1), [x, h + 2.5, z], [3, 0.5, 3], '#fff06a', { shape: 'cylinder', rot: [90, 0, 0], solid: false, material: 'neon', script: coin(5) }));
  });
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 14 : 34; p.push(part('Coin ' + (i + 1), [Math.round(Math.cos(a) * r), 2, Math.round(Math.sin(a) * r)], [2, 0.4, 2], '#ffcf1f', { shape: 'cylinder', rot: [90, 0, 0], solid: false, material: 'neon', script: coin(1) })); }
  for (const [x, z] of [[-38, -38], [38, -38], [38, 38], [-38, 38], [-38, 0], [38, 0]]) {
    p.push(part('Trunk', [x, 3, z], [2, 6, 2], '#8a5a33', { material: 'wood' })); p.push(part('Leaves', [x, 8.5, z], [8, 7, 8], '#2fae4a', { shape: 'ball', material: 'grass' }));
  }
  return game('Coin Rush', 'Grab the most coins before time runs out. Big coins on the hills are worth 5!', p, {
    stats: ['Coins'], vars: ['Time'], settings: { speed: 22 },
    script: script([B('ev_start'), B('co_forever', {}, { DO: DO(
      B('va_set', { VAR: 'Time' }, { V: N(60) }), B('st_set', { VAR: 'Coins' }, { V: N(0) }), B('ui_big', {}, { TEXT: T('GO GO GO!'), SECS: N(1.5) }),
      B('co_until', {}, { IF: V(B('op_cmp', { OP: '=' }, { A: V(B('va_get', { VAR: 'Time' })), B: N(0) })), DO: DO(
        B('ui_text', { AT: 'top' }, { TEXT: V(B('op_join', {}, { A: T('Time left: '), B: V(B('va_get', { VAR: 'Time' })) })) }), B('co_wait', {}, { SECS: N(1) }), B('va_change', { VAR: 'Time' }, { V: N(-1) })) }),
      B('ui_big', {}, { TEXT: T("Time's up! Check the leaderboard!"), SECS: N(4) }), B('so_play', { S: 'win' }), B('co_wait', {}, { SECS: N(5) })) })]),
  });
}
function zombies() {
  const p = [part('Ground', [0, -1, 0], [100, 2, 100], '#4a6b4f', { material: 'grass' }), spawn([0, 0.5, 0])];
  for (const [x, z, w, d] of [[0, -50, 100, 2], [0, 50, 100, 2], [-50, 0, 2, 100], [50, 0, 2, 100]]) p.push(part('Wall', [x, 5, z], [w, 12, d], '#4b4a63', { material: 'brick' }));
  for (const [x, z, h] of [[-20, -15, 3], [22, -8, 5], [-14, 24, 4], [18, 26, 2.5]]) p.push(part('Crate', [x, h / 2, z], [6, h, 6], '#a86f3c', { material: 'wood' }));
  [[-40, -40, 9], [40, -40, 10], [40, 40, 8], [-40, 40, 11]].forEach(([x, z, s], i) => p.push(part('Zombie ' + (i + 1), [x, 3, z], [3, 6, 2.4], '#7bd957', {
    label: 'ZOMBIE', solid: false,
    script: script([B('ev_start'), B('co_wait', {}, { SECS: N(4) }), B('co_forever', {}, { DO: DO(B('mo_chase', {}, { N: N(s) })) })],
      [B('ev_touch'), B('so_play', { S: 'ouch' }), B('co_repeat', {}, { N: N(5), DO: DO(B('co_if', {}, { IF: V(B('se_touching')), DO: DO(B('pl_damage', {}, { N: N(25) })) }), B('co_wait', {}, { SECS: N(0.6) })) })],
      [B('ev_hit'), B('so_play', { S: 'pop' }), B('st_change', { VAR: 'KOs' }, { V: N(1) }), B('lo_hide'), B('co_wait', {}, { SECS: N(5) }), B('mo_home'), B('lo_show')]),
  })));
  p.push(part('Sword', [-4, 2.5, 6], SW, '#dfe9ff', sword()), part('Blaster', [-20, 5, -15], BL, '#ff4d5e', blaster({ tool: 'pickup', label: 'BLASTER' })));
  p.push(part('Medkit', [0, 1.5, 34], [3, 2, 3], '#ffffff', { label: '+HEALTH', material: 'neon', solid: false, script: script([B('ev_touch'), B('pl_heal', {}, { N: N(100) }), B('so_play', { S: 'ding' }), B('lo_hide'), B('co_wait', {}, { SECS: N(10) }), B('lo_show')]) }));
  p.push(part('Speed Pad', [-34, 0.2, 0], [6, 0.4, 6], '#22d3ee', { label: 'SPEED!', material: 'neon', script: script([B('ev_touch'), B('pl_speed', {}, { N: N(32) }), B('co_wait', {}, { SECS: N(4) }), B('pl_speed', {}, { N: N(18) })]) }));
  return game('Zombie Night', 'Stay alive! You get 1 point for every second you survive. Press 1 for your sword, and do not hug the zombies.', p, {
    stats: ['Seconds', 'KOs'], settings: { sky: 'night', speed: 18 },
    script: script([B('ev_join'), B('ui_big', {}, { TEXT: T('RUN!'), SECS: N(2) }), B('co_forever', {}, { DO: DO(B('co_wait', {}, { SECS: N(1) }), B('st_change', { VAR: 'Seconds' }, { V: N(1) })) })],
      [B('ev_died'), B('st_set', { VAR: 'Seconds' }, { V: N(0) }), B('ui_big', {}, { TEXT: T('The zombies got you!'), SECS: N(2) })]),
  });
}
function hangout() {
  const c = ['#ff4d5e', '#ffd23f', '#3ddc84', '#2f9bff', '#9b5de5', '#ff5fa2'];
  const p = [part('Island', [0, -2, 0], [80, 4, 80], '#6fd08c', { material: 'grass' }), part('Sea', [0, -5, 0], [600, 1, 600], '#38b6ff', { material: 'glass', opacity: 0.85 }), spawn([0, 0.5, 24])];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) p.push(part(`Dance Floor ${x}${z}`, [x * 5 - 10, 0.25, z * 5 - 14], [5, 0.5, 5], c[(x + z) % 6], { material: 'neon',
    script: script([B('ev_start'), B('co_forever', {}, { DO: DO(B('lo_randcolor'), B('co_wait', {}, { SECS: V(B('op_random', {}, { A: N(0.4), B: N(1.2) })) })) })]) }));
  p.push(part('Disco Ball', [0, 16, -4], [5, 5, 5], '#e8f0ff', { shape: 'ball', material: 'ice', script: script([B('ev_start'), B('co_forever', {}, { DO: DO(B('mo_spin', { AXIS: 'y' }, { N: N(4) })) })]) }));
  p.push(part('Mega Trampoline', [-28, 0.5, 6], [12, 1, 12], '#ff5fa2', { label: 'TRAMPOLINE', material: 'neon', script: script([B('ev_touch'), B('so_play', { S: 'boing' }), B('pl_launch', {}, { N: N(130) })]) }));
  p.push(part('Click Me', [28, 3, 6], [5, 5, 5], '#ffd23f', { label: 'CLICK ME', material: 'brick', script: script([B('ev_click'), B('va_change', { VAR: 'Clicks' }, { V: N(1) }), B('so_play', { S: 'pop' }), B('lo_randcolor'), B('lo_label', {}, { TEXT: V(B('op_join', {}, { A: V(B('va_get', { VAR: 'Clicks' })), B: T(' clicks!') })) })]) }));
  for (const [x, z] of [[-32, -30], [32, -30], [-34, 32], [34, 32]]) { p.push(part('Palm', [x, 5, z], [1.6, 10, 1.6], '#a9743f', { shape: 'cylinder', material: 'wood' })); p.push(part('Palm Leaves', [x, 11, z], [11, 3, 11], '#27b36a', { shape: 'ball', material: 'grass' })); }
  return game('Disco Island', 'Chill with friends, dance on the disco floor and bounce to the moon.', p, { vars: ['Clicks'], settings: { sky: 'sunset' },
    script: script([B('ev_key', { KEY: 'e' }), B('pl_say', {}, { TEXT: T('*dances*') }), B('pl_launch', {}, { N: N(35) })], [B('ev_join'), B('ui_text', { AT: 'bottom' }, { TEXT: T('Press E to dance') })]) });
}
function shop() {
  const p = [part('Floor', [0, -1, 0], [80, 2, 80], '#ffd9ec', { material: 'plastic' }), spawn([0, 0.5, 22])];
  p.push(part('Mega Coin', [0, 6, 0], [9, 1.4, 9], '#ffcf1f', { shape: 'cylinder', rot: [90, 0, 0], material: 'neon', label: 'CLICK ME', script: script(
    [B('ev_click'), B('st_change', { VAR: 'Coins' }, { V: N(1) }), B('so_play', { S: 'coin' }), B('lo_size', {}, { N: N(115) }), B('co_wait', {}, { SECS: N(0.1) }), B('lo_size', {}, { N: N(100) })],
    [B('ev_start'), B('co_forever', {}, { DO: DO(B('mo_spin', { AXIS: 'y' }, { N: N(3) })) })]) }));
  ['#ff5fa2', '#9b5de5', '#2f9bff', '#3ddc84', '#ffd23f'].forEach((c, i) => p.push(part('Sky Step ' + (i + 1), [22 + i * 2, 5 + i * 9, 10 - i * 11], [9, 1, 9], c, { material: 'neon' })));
  p.push(part('Trophy', [32, 46.5, -45], [12, 1, 12], '#ffd700', { material: 'neon', label: 'YOU MADE IT', script: script([B('ev_touch'), B('st_change', { VAR: 'Wins' }, { V: N(1) }), B('ui_win'), B('so_play', { S: 'win' })]) }));
  const gui = [
    { id: 'gbox', name: 'Shop', type: 'box', x: 2, y: 21, w: 25, h: 33, color: '#7a4dff', text: '' }, { id: 'gtitle', name: 'Title', type: 'text', x: 2, y: 22, w: 25, h: 7, text: 'SHOP', font: 6 },
    { id: 'gspeed', name: 'Buy Speed', type: 'button', x: 4, y: 30, w: 21, h: 10.5, text: 'SPEED\n10 coins', color: '#18b663', font: 4 }, { id: 'gjump', name: 'Buy Jump', type: 'button', x: 4, y: 42, w: 21, h: 10.5, text: 'JUMP\n15 coins', color: '#ff7a3d', font: 4 },
    { id: 'gbar', name: 'Goal Bar', type: 'bar', x: 35, y: 24, w: 30, h: 5, text: 'Coins', color: '#ffb800', value: 0, font: 4 }];
  const buy = (g, cost, act, text) => [B('gu_click', { G: g }), B('co_ifelse', {}, { IF: V(B('op_cmp', { OP: '<' }, { A: V(B('st_get', { VAR: 'Coins' })), B: N(cost) })),
    DO: DO(B('ui_big', {}, { TEXT: T('Not enough coins!'), SECS: N(1) }), B('so_play', { S: 'sad' })), ELSE: DO(B('st_change', { VAR: 'Coins' }, { V: N(-cost) }), ...act, B('ui_big', {}, { TEXT: T(text), SECS: N(1) }), B('so_play', { S: 'ding' })) })];
  return { ...game('Coin Shop', 'Click the mega coin, spend coins in the shop, then jump to the top!', p, { stats: ['Coins', 'Wins'], settings: { sky: 'candy' },
    script: script(buy('gspeed', 10, [B('pl_speed', {}, { N: N(32) })], 'ZOOM!'), buy('gjump', 15, [B('pl_jump', {}, { N: N(75) })], 'BOING!'),
      [B('ev_join'), B('co_forever', {}, { DO: DO(B('gu_bar', { G: 'gbar' }, { N: V(B('op_math', { OP: '*' }, { A: V(B('st_get', { VAR: 'Coins' })), B: N(4) })) }), B('co_wait', {}, { SECS: N(0.2) })) })]) }), gui };
}
// ---------- tools ----------
const P = (t, a) => V(B(t, { AXIS: a }));
const plus = (a, n) => V(B('op_math', { OP: '+' }, { A: a, B: N(n) }));
const sword = (more = {}) => ({ shape: 'sword', material: 'plastic', solid: false, tool: 'start', script: script([B('tl_use'), B('so_play', { S: 'jump' }), B('tl_swing', {}, { N: N(25), R: N(8) }), B('co_wait', {}, { SECS: N(0.4) })]), ...more });
const blaster = (more = {}) => ({ shape: 'blaster', material: 'plastic', solid: false, tool: 'start', script: script([B('tl_use'), B('so_play', { S: 'laser' }), B('tl_shoot', { COLOR: '#ffe14d' }, { N: N(15) }), B('co_wait', {}, { SECS: N(0.3) })]), ...more });
const builder = (more = {}) => ({ shape: 'box', material: 'brick', solid: false, tool: 'start', script: script([B('tl_use'), B('so_play', { S: 'pop' }),
  B('wo_add', { SHAPE: 'box' }, { X: P('tl_aim', 'x'), Y: plus(P('tl_aim', 'y'), 2), Z: P('tl_aim', 'z'), DO: DO(B('lo_randcolor'), B('co_wait', {}, { SECS: N(30) }), B('co_delete')) })]), ...more });
const SW = [0.8, 4.4, 0.5], BL = [0.7, 1.4, 2.6], BR = [1.4, 1.4, 1.4];
function arena() {
  const p = [part('Floor', [0, -1, 0], [90, 2, 90], '#7bd3a0', { material: 'plastic' }), spawn([0, 0.5, 34])];
  p.push(part('Sword', [-6, 2.5, 26], SW, '#dfe9ff', sword()), part('Builder', [6, 1, 26], BR, '#ff9a3d', builder()));
  p.push(part('Tower', [0, 3, -4], [12, 6, 12], '#7a4dff', { material: 'brick' }), part('Tower Ramp', [0, 3, 9], [6, 6, 14], '#c98b4f', { shape: 'wedge', material: 'wood' }));
  p.push(part('Blaster', [0, 7.5, -4], BL, '#ff4d5e', blaster({ tool: 'pickup', label: 'GRAB ME' })));
  [[-26, -8], [26, -8], [-16, -30], [16, -30], [0, -36]].forEach(([x, z], i) => p.push(part('Target ' + (i + 1), [x, 3, z], [4, 6, 1.5], ['#ff4d5e', '#ffd23f', '#2f9bff', '#ff5fa2', '#3ddc84'][i], { label: 'HIT ME', script: script(
    [B('ev_hit'), B('so_play', { S: 'ding' }), B('st_change', { VAR: 'Points' }, { V: N(5) }), B('lo_hide'), B('co_wait', {}, { SECS: N(3) }), B('lo_show')]) })));
  p.push(part('Star Coin', [0, 14, -44], [3, 0.6, 3], '#ffcf1f', { shape: 'cylinder', rot: [90, 0, 0], solid: false, material: 'neon', script: script(
    [B('ev_touch'), B('st_change', { VAR: 'Points' }, { V: N(1) }), B('so_play', { S: 'coin' }), B('co_delete')], [B('ev_clone'), B('lo_fall', { S: 'fall' }), B('co_wait', {}, { SECS: N(15) }), B('co_delete')]) }));
  const at = () => V(B('op_random', {}, { A: N(-40), B: N(40) }));
  return game('Tool Arena', 'Smack targets with your sword, grab the blaster, build towers and catch falling coins!', p, { stats: ['Points'], settings: { sky: 'sunset', speed: 20 },
    script: script([B('ev_start'), B('co_forever', {}, { DO: DO(B('wo_copy', { P: p.at(-1).id }, { X: at(), Y: N(40), Z: at() }), B('co_wait', {}, { SECS: N(1.5) })) })],
      [B('ev_join'), B('ui_big', {}, { TEXT: T('Press 1 to grab your sword!'), SECS: N(3) })]) });
}
export const TEMPLATES = {
  baseplate: { title: 'Empty Baseplate', make: () => game('My Game', '', [part('Baseplate', [0, -1, 0], [100, 2, 100], '#5ecb4f', { material: 'grass' }), spawn([0, 0.5, 0])]) },
  obby: { title: 'Obby', starter: true, make: obby },
  coins: { title: 'Coin Game', starter: true, make: coins },
  zombies: { title: 'Zombies', starter: true, make: zombies },
  arena: { title: 'Tool Arena', starter: true, make: arena },
  shop: { title: 'Clicker Shop', starter: true, make: shop },
  hangout: { title: 'Hangout', starter: true, make: hangout },
};

// One-click things in Studio that already have code inside.
const pre = (label, size, color, more) => ({ label, make: () => part(label, [0, 0, 0], size, color, typeof more === 'function' ? more() : more) });
export const PREFABS = [
  { ...pre('Sword', SW, '#dfe9ff', sword), tool: true }, { ...pre('Blaster', BL, '#ff4d5e', blaster), tool: true }, { ...pre('Builder', BR, '#ff9a3d', builder), tool: true },
  pre('Lava', [6, 1, 6], '#ff3b1f', () => ({ material: 'neon', script: lava() })),
  { ...pre('Coin', [2, 0.4, 2], '#ffcf1f', () => ({ shape: 'cylinder', rot: [90, 0, 0], solid: false, material: 'neon', script: coin(1) })), stat: 'Coins', lift: 1.5 },
  pre('Bouncer', [6, 1, 6], '#ff5fa2', () => ({ material: 'neon', script: script([B('ev_touch'), B('so_play', { S: 'boing' }), B('pl_launch', {}, { N: N(100) })]) })),
  { ...pre('Checkpoint', [8, 1, 8], '#3ddc84', () => ({ material: 'neon', script: checkpoint(1) })), stat: 'Stage' },
  pre('Mover', [6, 1, 6], '#2f9bff', () => ({ script: slide('right', 'left', 12, 2) })),
  { ...pre('Zombie', [3, 6, 2.4], '#7bd957', () => ({ label: 'ZOMBIE', solid: false, script: script([B('ev_start'), B('co_forever', {}, { DO: DO(B('mo_chase', {}, { N: N(9) })) })], [B('ev_touch'), B('so_play', { S: 'ouch' }), B('pl_damage', {}, { N: N(35) })], [B('ev_hit'), B('so_play', { S: 'pop' }), B('co_delete')]) })) },
  { ...pre('Finish', [10, 1, 10], '#ffd700', () => ({ material: 'neon', label: 'FINISH', script: script([B('ev_touch'), B('st_change', { VAR: 'Wins' }, { V: N(1) }), B('ui_win'), B('so_play', { S: 'win' })]) })), stat: 'Wins' },
];
