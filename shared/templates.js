// The starter games. They show up on the website and as "start from..." in Studio.
import { N, T, V, B, DO, script, part, spawn, sound, wait, forever, when, stat, less, big, burst, start, touch, click, spin, put, THINGS, lava, coinPart, checkpoint, slide, finish, vanish, zombie, sword, blaster, builder, P, plus, SW, BL, BR } from './kit.js';
export { PREFABS, B, script } from './kit.js';

const game = (name, desc, parts, { settings, ...more } = {}) => ({ name, desc, settings: { sky: 'day', weather: 'none', gravity: 100, speed: 16, jump: 50, ...settings }, vars: [], stats: [], data: [], save: [], gui: [], script: null, parts, ...more });
const R = (a, b) => V(B('op_random', {}, { A: N(a), B: N(b) })), v = k => V(B('va_get', { VAR: k })), join = (a, b) => V(B('op_join', {}, { A: a, B: b })), has = t => B('tl_has', { TOOL: t.id });
// scatter(p, 'tree', [[x, z, turn, size]...]) puts a few of the same thing around
const scatter = (p, kind, list, y = 0, name) => { for (const [x, z, turn = 0, scale = 1] of list) p.push(...put(THINGS[kind](), [x, y, z], { turn, scale, group: name || kind[0].toUpperCase() + kind.slice(1) })); };

function obby() {
  const c = ['#ff4d5e', '#ff9a3d', '#ffd23f', '#3ddc84', '#2f9bff', '#9b5de5'], p = [spawn([0, 0, 0], { size: [12, 1, 12], script: script(touch(B('pl_checkpoint'))) }), part('Start Island', [0, -1.6, 1], [30, 2.2, 30], '#63cf52', { shape: 'cylinder', material: 'grass' }), part('Island Rock', [0, -5, 1], [24, 5, 24], '#a08466', { shape: 'cylinder', material: 'stone' })];
  let z = -10, k = 0; const step = (x, y) => p.push(part('Jump ' + ++k, [x, y, z], [5, 1, 5], c[k % 6]));
  for (const [x, y] of [[0, 0], [3, 1], [-2, 2.5], [2, 4]]) { step(x, y); z -= 9; }
  p.push(part('Checkpoint 1', [0, 4, z - 1], [10, 1, 8], '#3ddc84', { material: 'neon', fx: 'sparkles', script: checkpoint(1) })); z -= 14;
  p.push(part('Long Bridge', [0, 4, z - 8], [6, 1, 28], '#b87b45', { material: 'wood' }));
  for (let i = 0; i < 4; i++) p.push(part('Lava ' + (i + 1), [i % 2 ? 1.7 : -1.7, 4.8, z + 1 - i * 6], [2.8, 0.8, 1.6], '#ff5a1f', { material: 'lava', light: 7, script: lava() }));
  z -= 28;
  p.push(part('Moving Platform 1', [-8, 4, z], [6, 1, 6], '#2f9bff', { material: 'metal', script: slide('right', 'left', 16, 3) })); z -= 9;
  p.push(part('Moving Platform 2', [8, 5, z], [6, 1, 6], '#9b5de5', { material: 'metal', script: slide('left', 'right', 16, 3) })); z -= 10;
  p.push(part('Checkpoint 2', [0, 5, z], [10, 1, 8], '#3ddc84', { material: 'neon', fx: 'sparkles', script: checkpoint(2) })); z -= 9;
  p.push(part('Bounce Pad', [0, 5, z], [6, 1, 6], '#ff5fa2', { material: 'neon', label: 'BOING!', script: script(touch(sound('boing'), B('pl_launch', {}, { N: N(100) }))) })); z -= 12;
  p.push(part('High Ledge', [0, 22, z], [10, 1, 10], '#cfe6f5', { material: 'snow' })); z -= 10;
  for (let i = 0; i < 3; i++) { p.push(part('Disappearing ' + (i + 1), [i % 2 ? 2 : -2, 22, z], [5, 1, 5], '#8ee3ff', { material: 'glass', opacity: 0.8, script: vanish() })); z -= 9; }
  p.push(part('Finish', [0, 22, z - 5], [16, 1, 16], '#ffd700', { material: 'neon', label: 'FINISH', fx: 'sparkles', script: finish() }));
  p.push(part('Again', [0, 22.7, z - 11], [4, 0.6, 3], '#2f9bff', { material: 'neon', fx: 'magic', label: 'PLAY AGAIN', script: script(touch(B('st_set', { VAR: 'Stage' }, { V: N(0) }), sound('laser'), B('pl_tp', { TARGET: p[0].id }))) }));
  scatter(p, 'tree', [[-10, 5, 0, 0.9], [10, 8, 120, 1.1]], -0.6); scatter(p, 'flowers', [[9, -4, 0, 0.9], [-8, -5, 50, 0.8]], -0.6, 'Flowers'); scatter(p, 'mushroom', [[-4, 12, 20, 0.7]], -0.6);
  [[-20, -4, -30, 1.2], [22, 5, -52, 1.5], [-24, 0, -92, 1.7], [24, 14, -118, 1.3], [-19, 20, -150, 1.5], [21, 26, -178, 1.2]].forEach(([x, y, zz, s]) => p.push(...put(THINGS.cloud(), [x, y, zz], { scale: s, turn: x * 7, group: 'Cloud' })));
  return game('Rainbow Obby', 'Jump, dodge the lava, ride the platforms and get to the gold! It remembers your checkpoint.', p, { stats: ['Stage', 'Wins'], save: ['stat:Stage', 'stat:Wins', 'checkpoint'],
    script: script([B('ev_join'), B('ui_text', { AT: 'top' }, { TEXT: join(T('Good luck, '), V(B('pl_name'))) }), wait(4), B('ui_clear')], [B('sv_loaded'), when(less(N(0), stat('Stage')), big('Welcome back!', 2))]) });
}
function coins() {
  const p = [part('Grass', [0, -1, 0], [96, 2, 96], '#5ecb4f', { material: 'grass' }), spawn([0, 0.5, 0])];
  [[-22, 2, -20, 4], [20, 3, -24, 6], [26, 1.5, 18, 3], [-26, 4, 22, 8]].forEach(([x, y, z, h], i) => {
    p.push(part('Hill ' + (i + 1), [x, y, z], [14, h, 14], ['#ff9a3d', '#5b8cff', '#ff7ab0', '#a77bf3'][i], { material: 'brick' }), part('Ramp ' + (i + 1), [x, h / 2, z + 7 + h], [6, h, h * 2], '#c98b4f', { shape: 'wedge', material: 'wood' }), coinPart('Big Coin ' + (i + 1), [x, h + 2.7, z], 3.6, 5, 'Best', { light: 12 }));
  });
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 14 : 34; p.push(coinPart('Coin ' + (i + 1), [Math.round(Math.cos(a) * r), 2, Math.round(Math.sin(a) * r)], 2.2, 1, 'Best')); }
  scatter(p, 'tree', [[-40, -40], [40, -40, 60, 1.2], [41, 40, 200], [-40, 41, 90, 1.1], [-41, 2, 30, 0.9], [42, 0, 150]]); scatter(p, 'rock', [[8, -42, 0, 0.9], [-14, 42, 90]], 0, 'Rocks'); scatter(p, 'flowers', [[-10, 12], [12, 34, 40], [-34, -8, 80], [36, -10, 10], [4, -30, 60]], 0, 'Flowers'); scatter(p, 'pond', [[2, 42, 0, 0.7]]);
  const time = () => v('Time');
  return game('Coin Rush', 'Grab the most coins before time runs out. Big coins on the hills are worth 5! Your best score is saved.', p, { stats: ['Coins', 'Best'], vars: ['Time'], save: ['stat:Best'], settings: { speed: 22, weather: 'petals' },
    script: script(start(forever(B('va_set', { VAR: 'Time' }, { V: N(60) }), B('st_set', { VAR: 'Coins' }, { V: N(0) }), big('GO GO GO!'),
      B('co_until', {}, { IF: V(B('op_cmp', { OP: '=' }, { A: time(), B: N(0) })), DO: DO(B('ui_text', { AT: 'top' }, { TEXT: join(T('Time left: '), time()) }), wait(1), B('va_change', { VAR: 'Time' }, { V: N(-1) })) }),
      big("Time's up! Check the leaderboard!", 4), sound('win'), wait(5)))) });
}
function zombies() {
  const p = [part('Ground', [0, -1, 0], [100, 2, 100], '#4c7a4c', { material: 'grass' }), spawn([0, 0.5, 0])];
  for (const [x, z, w, d] of [[0, -50, 102, 2], [0, 50, 102, 2], [-50, 0, 2, 100], [50, 0, 2, 100]]) p.push(part('Wall', [x, 5, z], [w, 12, d], '#6b6a86', { material: 'stone' }));
  for (const [x, z, h] of [[-20, -15, 3], [22, -8, 5], [-14, 24, 4], [18, 26, 2.5]]) p.push(part('Crate', [x, h / 2, z], [6, h, 6], '#a86f3c', { material: 'wood' }));
  [[-40, -40, 9], [40, -40, 10], [40, 40, 8], [-40, 40, 11]].forEach(([x, z, s], i) => p.push(zombie('Zombie ' + (i + 1), [x, 2.5, z], s, [
    touch(sound('ouch'), B('co_repeat', {}, { N: N(5), DO: DO(when(B('se_touching'), B('pl_damage', {}, { N: N(25) })), wait(0.6)) })),
    [B('ev_hit'), sound('pop'), burst('smoke'), B('st_change', { VAR: 'KOs' }, { V: N(1) }), B('lo_hide'), wait(5), B('mo_home'), B('lo_show')]], { label: 'ZOMBIE', color: ['#7a5cff', '#c2453b', '#3b7a8c', '#8c6a3b'][i] })));
  p.push(part('Sword', [-4, 2.5, 6], SW, '#dfe9ff', sword()), part('Blaster', [-20, 5, -15], BL, '#ff4d5e', blaster({ tool: 'pickup', label: 'BLASTER', light: 12, fx: 'sparkles' })));
  p.push(part('Medkit', [0, 1.5, 38], [3, 2, 3], '#ffffff', { label: '+HEALTH', solid: false, fx: 'hearts', light: 14, script: script(touch(B('pl_heal', {}, { N: N(100) }), sound('ding'), B('lo_hide'), wait(10), B('lo_show'))) }));
  p.push(part('Speed Pad', [-34, 0.2, 0], [6, 0.4, 6], '#22d3ee', { label: 'SPEED!', material: 'neon', light: 14, script: script(touch(B('pl_speed', {}, { N: N(32) }), wait(4), B('pl_speed', {}, { N: N(18) }))) }));
  scatter(p, 'lamp', [[-12, -8], [13, 9], [-30, 30], [32, -30]], 0, 'Street lamp'); scatter(p, 'campfire', [[0, -24]]); scatter(p, 'pine', [[-44, -20, 0, 1.1], [-30, -43, 40, 1.3], [28, 44, 20, 1.2], [44, 18, 70], [44, -18, 10, 1.3], [-43, 16, 30, 1.2]]); scatter(p, 'rock', [[34, 12, 60, 1.1], [-36, -32, 10]], 0, 'Rocks');
  return game('Zombie Night', 'Stay alive! You get 1 point for every second you survive. Press 1 for your sword, and do not hug the zombies.', p, { stats: ['Seconds', 'Best', 'KOs'], save: ['stat:Best', 'stat:KOs'], settings: { sky: 'night', weather: 'fireflies', speed: 18 },
    script: script([B('ev_join'), big('RUN!', 2), forever(wait(1), B('st_change', { VAR: 'Seconds' }, { V: N(1) }), when(less(stat('Best'), stat('Seconds')), B('st_set', { VAR: 'Best' }, { V: stat('Seconds') })))],
      [B('ev_died'), B('st_set', { VAR: 'Seconds' }, { V: N(0) }), big('The zombies got you!', 2)]) });
}
function hangout() {
  const c = ['#ff4d5e', '#ffd23f', '#3ddc84', '#2f9bff', '#9b5de5', '#ff5fa2'];
  const p = [part('Island', [0, -2, 0], [80, 4, 80], '#5fc27a', { shape: 'cylinder', material: 'grass' }), part('Beach', [0, -3, 0], [96, 3.4, 96], '#f2d9a0', { shape: 'cylinder', material: 'sand' }), part('Sea', [0, -5, 0], [900, 5, 900], '#1f8fd6', { material: 'water', solid: false }), spawn([0, 0.5, 24])];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) p.push(part(`Dance Floor ${x}${z}`, [x * 5 - 10, 0.25, z * 5 - 14], [5, 0.5, 5], c[(x + z) % 6], { material: 'neon', group: 'Dance Floor', script: script(start(forever(B('lo_randcolor'), B('co_wait', {}, { SECS: R(0.4, 1.2) })))) }));
  p.push(part('Disco Ball', [0, 16, -4], [5, 5, 5], '#eef3ff', { shape: 'ball', material: 'metal', light: 40, fx: 'sparkles', script: script(spin(4)) }));
  p.push(part('Mega Trampoline', [-28, 0.5, 6], [12, 1, 12], '#ff5fa2', { shape: 'cylinder', label: 'TRAMPOLINE', material: 'neon', script: script(touch(sound('boing'), B('pl_launch', {}, { N: N(130) }))) }));
  p.push(part('Click Me', [28, 3, 6], [5, 5, 5], '#ffd23f', { label: 'CLICK ME', material: 'brick', light: 12, script: script(click(B('va_change', { VAR: 'Clicks' }, { V: N(1) }), sound('pop'), burst('stars'), B('lo_randcolor'), B('lo_label', {}, { TEXT: join(v('Clicks'), T(' clicks!')) })), start(B('lo_label', {}, { TEXT: join(v('Clicks'), T(' clicks!')) }))) }));
  scatter(p, 'palm', [[-24, -22, 20], [25, -20, 80, 1.1], [-27, 26, 140, 0.9], [30, 24, 200]]); scatter(p, 'campfire', [[-12, 27]]); scatter(p, 'bench', [[-12, 32.5, 180], [-18, 27, 90]]); scatter(p, 'lamp', [[14, 20], [-15, -18]], 0, 'Street lamp');
  p.push(part('DJ Cat', [0, 2.75, -19], [2.4, 5, 2.4], '#22d3ee', { shape: 'npc', look: 'cat', label: 'DJ CAT' }), part('DJ Desk', [0, 1.6, -16.6], [7, 3, 1.6], '#2b2856', { material: 'metal' }), part('DJ Lights', [0, 2.2, -15.7], [6.4, 0.4, 0.2], '#ff5fa2', { material: 'neon', script: script(start(forever(B('lo_randcolor'), wait(0.5)))) }));
  return game('Disco Island', 'Chill with friends, dance on the disco floor and bounce to the moon. Everyone clicks the same counter, and it never forgets.', p, { vars: ['Clicks'], save: ['var:Clicks'], settings: { sky: 'aurora', weather: 'fireflies' },
    script: script([B('ev_key', { KEY: 'e' }), B('pl_emote', { E: 'dance' })], [B('ev_join'), B('ui_text', { AT: 'bottom' }, { TEXT: T('Press E to dance') }), wait(12), B('ui_clear')]) });
}
function shop() {
  const p = [part('Floor', [0, -1, 0], [80, 2, 80], '#ffc9e3', { material: 'tiles' }), spawn([0, 0.5, 22])];
  p.push(part('Mega Coin', [0, 6, 0], [9, 1.4, 9], '#ffc21f', { shape: 'cylinder', rot: [90, 0, 0], material: 'metal', label: 'CLICK ME', light: 18, fx: 'sparkles', script: script(
    click(B('st_change', { VAR: 'Coins' }, { V: N(1) }), sound('coin'), burst('coins'), B('lo_size', {}, { N: N(115) }), wait(0.1), B('lo_size', {}, { N: N(100) })), spin(3, 'z')) }));
  ['#ff5fa2', '#9b5de5', '#2f9bff', '#3ddc84', '#ffd23f'].forEach((c, i) => p.push(part('Sky Step ' + (i + 1), [22 + i * 2, 5 + i * 9, 10 - i * 11], [9, 1, 9], c, { material: 'neon' })));
  p.push(part('Trophy', [32, 46.5, -45], [12, 1, 12], '#ffd700', { material: 'neon', label: 'YOU MADE IT', fx: 'sparkles', script: finish() }));
  p.push(part('Shopkeeper', [-10, 2.5, 2], [2.4, 5, 2.4], '#7a4dff', { shape: 'npc', look: 'chef', rot: [0, 40, 0], label: 'Hi! Everything is saved!' }));
  scatter(p, 'mushroom', [[-28, -24, 0, 1.3], [30, 28, 40], [-31, 18, 90, 0.9]]); scatter(p, 'crystal', [[-16, -30, 20, 1.2], [14, -34, 70]], 0, 'Crystals'); scatter(p, 'cloud', [[-34, -44, 0, 1.6], [46, -14, 80, 1.3], [10, -62, 30, 1.8]], 14); scatter(p, 'flowers', [[8, 30], [-8, 32, 50], [-24, -4, 20]], 0, 'Flowers');
  const gui = [
    { id: 'gbox', name: 'Shop', type: 'box', x: 2, y: 36, w: 25, h: 33, color: '#7a4dff', text: '' }, { id: 'gtitle', name: 'Title', type: 'text', x: 2, y: 37, w: 25, h: 7, text: 'SHOP', font: 6 },
    { id: 'gspeed', name: 'Buy Speed', type: 'button', x: 4, y: 45, w: 21, h: 10.5, text: 'SPEED\n10 coins', color: '#18b663', font: 4 }, { id: 'gjump', name: 'Buy Jump', type: 'button', x: 4, y: 57, w: 21, h: 10.5, text: 'JUMP\n15 coins', color: '#ff7a3d', font: 4 },
    { id: 'gbar', name: 'Goal Bar', type: 'bar', x: 35, y: 12, w: 30, h: 5, text: 'Coins', color: '#ffb800', value: 0, font: 4 }];
  // what you bought is kept as a saved thing, and handed back when your save loads
  const own = k => B('op_cmp', { OP: '=' }, { A: V(B('sv_get', { VAR: k })), B: N(1) }), get = { 'Fast shoes': () => B('pl_speed', {}, { N: N(32) }), 'Spring shoes': () => B('pl_jump', {}, { N: N(75) }) }, wear = k => when(own(k), get[k](), B('gu_text', { G: k === 'Fast shoes' ? 'gspeed' : 'gjump' }, { TEXT: T(k === 'Fast shoes' ? 'SPEED\nyours!' : 'JUMP\nyours!') }));
  const buy = (g, cost, k, text) => [B('gu_click', { G: g }), B('co_if', {}, { IF: V(B('op_not', {}, { A: V(own(k)) })), DO: DO(B('co_ifelse', {}, { IF: V(less(stat('Coins'), N(cost))), DO: DO(big('Not enough coins!', 1), sound('sad')), ELSE: DO(B('st_change', { VAR: 'Coins' }, { V: N(-cost) }), B('sv_set', { VAR: k }, { V: N(1) }), wear(k), big(text, 1), sound('ding')) })) })];
  return game('Coin Shop', 'Click the mega coin, buy magic shoes in the shop, then jump to the top! Your coins and shoes are saved.', p, { stats: ['Coins', 'Wins'], data: ['Fast shoes', 'Spring shoes'], save: ['stat:Coins', 'stat:Wins'], settings: { sky: 'candy', weather: 'petals' }, gui,
    script: script(buy('gspeed', 10, 'Fast shoes', 'ZOOM!'), buy('gjump', 15, 'Spring shoes', 'BOING!'), [B('ev_join'), forever(B('gu_bar', { G: 'gbar' }, { N: V(B('op_math', { OP: '*' }, { A: stat('Coins'), B: N(4) })) }), wait(0.2))], [B('sv_loaded'), wear('Fast shoes'), wear('Spring shoes'), big('Welcome back!', 2)]) });
}
function arena() {
  const p = [part('Floor', [0, -1, 0], [90, 2, 90], '#8fd6ae', { material: 'tiles' }), spawn([0, 0.5, 34])];
  p.push(part('Sword', [-6, 2.5, 26], SW, '#dfe9ff', sword()), part('Builder', [6, 1, 26], BR, '#ff9a3d', builder()));
  p.push(part('Tower', [0, 3, -4], [12, 6, 12], '#8a6cf0', { material: 'brick' }), part('Tower Ramp', [0, 3, 9], [6, 6, 14], '#c98b4f', { shape: 'wedge', material: 'wood' }));
  p.push(part('Blaster', [0, 7.5, -4], BL, '#ff4d5e', blaster({ tool: 'pickup', label: 'GRAB ME', light: 14, fx: 'sparkles' })));
  [[-26, -8], [26, -8], [-16, -30], [16, -30], [0, -36]].forEach(([x, z], i) => p.push(part('Target ' + (i + 1), [x, 3, z], [4, 6, 1.5], ['#ff4d5e', '#ffd23f', '#2f9bff', '#ff5fa2', '#3ddc84'][i], { label: 'HIT ME', script: script([B('ev_hit'), sound('ding'), burst('stars'), B('st_change', { VAR: 'Points' }, { V: N(5) }), B('lo_hide'), wait(3), B('lo_show')]) })));
  const star = part('Star Coin', [0, 14, -44], [3, 0.6, 3], '#ffc21f', { shape: 'cylinder', rot: [90, 0, 0], solid: false, material: 'metal', fx: 'sparkles', script: script(touch(B('st_change', { VAR: 'Points' }, { V: N(1) }), sound('coin'), burst('coins'), B('co_delete')), [B('ev_clone'), B('lo_fall', { S: 'fall' }), wait(15), B('co_delete')]) }); p.push(star);
  scatter(p, 'tree', [[-40, -40, 0, 1.2], [40, -40, 90], [-40, 38, 30], [41, 36, 200, 1.1]]); scatter(p, 'lamp', [[-14, 14], [14, 14], [-34, -22], [34, -22]], 0, 'Street lamp'); scatter(p, 'fence', [[-30, 44], [-18, 44], [18, 44], [30, 44]]); scatter(p, 'rock', [[34, 10, 40], [-36, 8, 100, 1.2]], 0, 'Rocks');
  return game('Tool Arena', 'Smack targets with your sword, grab the blaster, build towers and catch falling coins! Your points are saved.', p, { stats: ['Points'], save: ['stat:Points'], settings: { sky: 'sunset', speed: 20, weather: 'leaves' },
    script: script(start(forever(B('wo_copy', { P: star.id }, { X: R(-40, 40), Y: N(40), Z: R(-40, 40) }), wait(1.5))), [B('ev_join'), big('Press 1 to grab your sword!', 3)]) });
}
// Flapjack Fling: bonk your friends off a giant pancake stack with kitchen stuff.
function fling() {
  const p = [], add = (...a) => { const q = part(...a); p.push(q); return q; };
  const low = () => less(V(B('pl_pos', { AXIS: 'y' })), N(35)); // no bonking on the plate upstairs
  // the stack
  add('Top Pancake', [0, -2, 0], [84, 4, 84], '#f2bf7a', { shape: 'cylinder', material: 'snow' });
  add('Crispy Top', [0, 0, 0], [77, 0.12, 77], '#d08c45', { shape: 'cylinder', material: 'snow', solid: false }); add('Syrup', [1, 0.02, 1], [25, 0.2, 20], '#9a4a12', { shape: 'cylinder', material: 'water', solid: false });
  [['#fff1d6', 82, 1, 'snow'], ['#d9964e', 88, 4, 'snow'], ['#fff1d6', 82, 1, 'snow'], ['#c98240', 90, 4, 'snow']].reduce((y, [c, w, h, m], i) => { add('Layer ' + (i + 1), [0, y - h / 2, 0], [w, h, w], c, { shape: 'cylinder', material: m }); return y - h; }, -4);
  add('Syrup Sea', [0, -40, 0], [900, 2, 900], '#a34d10', { material: 'water', script: script(touch(sound('sad'), B('pl_kill'))) });
  const butter = add('Butter', [0, 1.5, 0], [13, 3, 13], '#ffe36e', { rot: [0, 20, 0] });
  [[24, 14, '#4b4fc4', 6], [29, 9, '#4b4fc4', 5], [-25, 17, '#e8354a', 7], [-14, -28, '#4b4fc4', 6], [27, -16, '#e8354a', 7]].forEach(([x, z, c, s], i) => add(c === '#e8354a' ? 'Strawberry ' + (i + 1) : 'Blueberry ' + (i + 1), [x, s / 2 - 0.6, z], [s, s, s], c, { shape: 'ball' }));
  for (const [i, x, z] of [[1, -32, -6], [2, 10, 32]]) add('Toaster ' + i, [x, 1, z], [7, 2, 5], '#c9d4e4', { label: 'POP!', material: 'metal', fx: 'smoke', script: script(touch(sound('boing'), B('pl_launch', {}, { N: N(115) }))) });
  [[-48, 24, -14], [54, 18, 14], [6, 26, -54]].forEach(([x, y, z], i) => add('Toast Island ' + (i + 1), [x, y, z], [13, 2, 13], '#d9974f', { material: 'sand' }));
  add('Rolling Pin of Doom', [-24, 2, -16], [4, 26, 4], '#e3b67c', { shape: 'cylinder', rot: [90, 0, 0], material: 'wood', script: script(
    start(forever(B('mo_glide', { DIR: 'right' }, { N: N(48), SECS: N(4) }), wait(2), B('mo_glide', { DIR: 'left' }, { N: N(48), SECS: N(4) }), wait(2))), touch(B('pl_knock', {}, { N: N(75) }), wait(0.4))) });
  // grumpy toast that fights back, so it's fun alone too
  [[18, 26, 9], [-20, 4, 10], [14, -26, 8], [-6, 30, 11]].forEach(([x, z, s], i) => add('Grumpy Toast ' + (i + 1), [x, 2.6, z], [4, 5, 1.4], '#c77f3a', { material: 'sand', label: 'GRR', solid: false, script: script(
    start(forever(when(less(V(B('se_dist')), N(28)), B('mo_chase', {}, { N: N(s) })))), touch(B('pl_knock', {}, { N: N(50) }), wait(0.8)),
    [B('ev_hit'), sound('boing'), burst('stars'), B('st_change', { VAR: 'Crumbs' }, { V: N(1) }), B('mo_glide', { DIR: 'up' }, { N: N(40), SECS: N(0.5) }), B('lo_hide'), wait(4), B('mo_home'), B('lo_show')]) }));
  const storm = add('Storm Toast', [-48, 27, -14], [5, 1.2, 5], '#e39a4c', { material: 'sand', label: 'STORM TOAST', script: script(touch(B('pl_knock', {}, { N: N(85) })), [B('ev_clone'), B('lo_label', {}, { TEXT: T('') }), B('lo_fall', { S: 'fall' }), wait(6), burst('smoke'), B('co_delete')]) });
  // the kitchen stuff
  const tool = (name, size, color, power, reach, secs, more) => add(name, [0, 47, 104], size, color, { solid: false, tool: 'pickup', material: 'metal', ...more, script: script([B('tl_use'), when(low(), sound('jump'), B('tl_bonk', {}, { N: N(power), R: N(reach) })), wait(secs)], ...(more.tool ? [] : [start(B('lo_hide'))])) });
  const spat = tool('Spatula', [1.6, 4.4, 0.25], '#cfd6e4', 70, 8, 0.5, { shape: 'pan', tool: 'start' }), pan = tool('Frying Pan', [3, 4.6, 0.5], '#5a6076', 105, 8, 0.9, { shape: 'pan' });
  const whisk = tool('Whisk', [1.3, 4.2, 1.3], '#ff8fb8', 48, 8, 0.15, { shape: 'pan' }), pin = tool('Rolling Pin', [1.3, 6, 1.3], '#e3b67c', 150, 12, 1.4, { shape: 'cylinder', material: 'wood' });
  // the breakfast plate upstairs, where you start and unlock things
  add('Plate', [0, 45, 90], [46, 2, 46], '#ffffff', { shape: 'cylinder' }); add('Plate Rim', [0, 44.4, 90], [52, 1.6, 52], '#6fb7ff', { shape: 'cylinder' }); p.push(spawn([0, 46.5, 102]));
  [[pan, 10, -13], [whisk, 25, 0], [pin, 50, 13]].forEach(([t, cost, x]) => {
    add(t.name + ' Pad', [x, 46.3, 86], [6, 0.6, 6], t.color, { material: 'neon', label: `${t.name.toUpperCase()}: ${cost} crumbs`, script: script(touch(B('co_ifelse', {}, { IF: V(less(stat('Crumbs'), N(cost))),
      DO: DO(big(`You need ${cost} crumbs!`), sound('sad')), ELSE: DO(B('tl_give', { TOOL: t.id }), big(`${t.name} unlocked!`), burst('confetti'), sound('win')) }))) });
  });
  add('Jump In', [0, 46.4, 72], [9, 0.8, 7], '#3ddc84', { material: 'neon', label: 'JUMP IN!', fx: 'sparkles', script: script(touch(B('pl_tp', { TARGET: butter.id }), sound('pop'))) });
  const power = () => [when(low(), when(has(spat), B('pl_launch', {}, { N: N(80) }), sound('boing')), when(has(pan), sound('boom'), B('pl_shake', {}, { N: N(5) }), B('pl_launch', {}, { N: N(125) })),
    when(has(whisk), sound('laser'), B('pl_speed', {}, { N: N(42) }), wait(2.5), B('pl_speed', {}, { N: N(20) })),
    when(has(pin), sound('pop'), B('wo_add', { SHAPE: 'box' }, { X: P('tl_aim', 'x'), Y: plus(P('tl_aim', 'y'), 3), Z: P('tl_aim', 'z'), DO: DO(B('lo_dims', {}, { X: N(8), Y: N(6), Z: N(8) }), B('lo_color', { COLOR: '#ffe36e' }), wait(6), B('co_delete')) })), wait(3))];
  return game('Flapjack Fling', 'Bonk your friends off a giant pancake stack! Earn crumbs, unlock better kitchen stuff, and watch out for toast storms. Crumbs and tools are saved.', p, { stats: ['Crumbs', 'KOs'], save: ['stat:Crumbs', 'stat:KOs', 'tools'], settings: { sky: 'candy', speed: 20 },
    script: script([B('ev_bonk'), B('st_change', { VAR: 'Crumbs' }, { V: N(1) }), sound('boing')], [B('ev_ko'), B('st_change', { VAR: 'KOs' }, { V: N(1) }), B('st_change', { VAR: 'Crumbs' }, { V: N(5) }), big('FLUNG! +5 crumbs')],
      [B('ev_key', { KEY: 'e' }), ...power()], [B('gu_click', { G: 'gpow' }), ...power()], [B('ev_join'), big('Press 1 for your spatula!', 3)],
      start(forever(wait(35), big('TOAST STORM!', 2), B('co_repeat', {}, { N: N(18), DO: DO(B('wo_copy', { P: storm.id }, { X: R(-34, 34), Y: N(38), Z: R(-34, 34) }), wait(0.3)) })))),
    gui: [{ id: 'gpow', name: 'Power', type: 'button', x: 83, y: 38, w: 15, h: 10, text: 'POWER (E)', color: '#ff7a3d', font: 4 }] });
}
// Cookie Factory: everybody works in the same factory. Cookies and machines are saved for all of you together.
function factory() {
  const p = [], add = (...a) => { const q = part(...a); p.push(q); return q; }, level = () => v('Level'), below = n => less(level(), N(n));
  const news = n => [start(when(below(n), B('lo_hide'))), [B('ev_msg', { MSG: 'update' }), B('co_ifelse', {}, { IF: V(below(n)), DO: DO(B('lo_hide')), ELSE: DO(B('lo_show')) })]]; // only there once it's bought
  add('Factory floor', [0, -1, 0], [84, 2, 64], '#ffe6c7', { material: 'tiles' }); add('Garden', [0, -1.2, 0], [150, 2, 130], '#69cf5a', { material: 'grass' }); p.push(spawn([0, 0.5, 24]));
  add('Back wall', [0, 7, -31], [84, 14, 2], '#ff9a7a', { material: 'brick' }); for (const x of [-41, 41]) add('Side wall', [x, 4, -14], [2, 8, 34], '#ff9a7a', { material: 'brick' });
  add('Conveyor', [0, 1, -14], [62, 1, 6], '#4a5068', { material: 'metal' }); for (const z of [-17.3, -10.7]) add('Conveyor side', [0, 1.2, z], [62, 1.4, 0.6], '#ffd23f', { material: 'metal' });
  add('Cookie jar', [35, 6, -14], [9, 12, 9], '#cfefff', { shape: 'cylinder', material: 'glass', label: 'COOKIE JAR', opacity: 0.8 }); add('Jar lid', [35, 12.6, -14], [9.6, 1.2, 9.6], '#ff4757', { shape: 'cylinder', material: 'metal' });
  // machines: name, price, x, cookie colour, what one cookie is worth
  const oven = (n, name, price, x, c, worth) => {
    const cookie = add(name + ' cookie', [x, -6, -14], [2.6, 0.6, 2.6], c, { shape: 'cylinder', material: 'sand', solid: false, script: script([B('ev_clone'), B('co_until', {}, { IF: V(B('op_cmp', { OP: '>' }, { A: V(B('mo_pos', { AXIS: 'x' })), B: N(31) })), DO: DO(B('mo_move', { DIR: 'right' }, { N: N(0.35) })) }), burst('coins'), B('va_change', { VAR: 'Cookies' }, { V: N(worth) }), B('co_delete')]) });
    const g = { group: name }; add(name, [x, 4.5, -23], [9, 9, 8], c, { material: 'metal', ...g, script: script(...news(n), start(forever(wait(2), when(B('op_not', {}, { A: V(below(n)) }), B('wo_copy', { P: cookie.id }, { X: N(x), Y: N(1.9), Z: N(-14) }))))) });
    add(name + ' door', [x, 3.6, -18.8], [5.6, 4, 0.6], '#ffb347', { material: 'neon', light: 14, ...g, script: script(...news(n)) }); add(name + ' pipe', [x + 2.4, 11, -24], [1.8, 5, 1.8], '#8d95a8', { shape: 'cylinder', material: 'metal', fx: 'smoke', ...g, script: script(...news(n)) });
    pad(n, name, price, x, -5);
  };
  // stand on a pad to buy the next thing
  const pad = (n, name, price, x, z) => {
    const mine = () => B('op_cmp', { OP: '=' }, { A: level(), B: N(n - 1) });
    add('Buy ' + name, [x, 0.25, z], [7, 0.5, 7], '#18b663', { shape: 'cylinder', material: 'neon', label: price ? `${name.toUpperCase()}: ${price}` : `FREE ${name.toUpperCase()}`, script: script(
      touch(B('co_ifelse', {}, { IF: V(less(v('Cookies'), N(price))), DO: DO(big(`You need ${price} cookies!`), sound('sad')), ELSE: DO(when(mine(), B('va_change', { VAR: 'Cookies' }, { V: N(-price) }), B('va_set', { VAR: 'Level' }, { V: N(n) }), burst('confetti'), sound('win'), big(`${name}!`), B('ev_broadcast', { MSG: 'update' }))) })),
      start(when(B('op_not', {}, { A: V(mine()) }), B('lo_hide'))), [B('ev_msg', { MSG: 'update' }), B('co_ifelse', {}, { IF: V(mine()), DO: DO(B('lo_show')), ELSE: DO(B('lo_hide')) })]) });
  };
  oven(1, 'Plain Oven', 0, -24, '#d9a05b', 1); oven(2, 'Choco Oven', 25, -10, '#8a5230', 4); oven(3, 'Berry Oven', 120, 4, '#ff6f91', 15);
  add('Chef Cat', [27, 2.5, -4], [2.4, 5, 2.4], '#ffffff', { shape: 'npc', look: 'cat', label: 'CHEF CAT', rot: [0, 200, 0], script: script(...news(4), start(forever(wait(1), when(B('op_not', {}, { A: V(below(4)) }), B('va_change', { VAR: 'Cookies' }, { V: N(10) }))))) }); pad(4, 'Chef Cat', 500, 27, 4);
  oven(5, 'Gold Oven', 1500, 18, '#ffc21f', 60);
  for (const [i, x] of [-30, -10, 10, 30].entries()) add('Party light ' + (i + 1), [x, 13, -8], [2, 2, 2], '#ff5fa2', { shape: 'ball', material: 'neon', light: 26, group: 'Party lights', script: script(...news(6), start(forever(B('lo_randcolor'), wait(0.6)))) }); pad(6, 'Party lights', 5000, -12, 10);
  add('Golden Cookie', [0, 9, 14], [12, 2, 12], '#ffc21f', { shape: 'cylinder', rot: [90, 0, 0], material: 'metal', light: 30, fx: 'sparkles', label: 'BEST FACTORY EVER', script: script(...news(7), spin(2, 'z')) }); pad(7, 'Golden Cookie', 15000, 12, 10);
  // click for cookies, so there is something to do right away
  add('Cookie Clicker', [-31, 4.2, 8], [8, 1.6, 8], '#d9a05b', { shape: 'cylinder', rot: [90, 0, 0], material: 'sand', label: 'CLICK ME', script: script(click(B('va_change', { VAR: 'Cookies' }, { V: N(1) }), B('st_change', { VAR: 'Clicks' }, { V: N(1) }), sound('pop'), burst('coins'), B('lo_size', {}, { N: N(112) }), wait(0.08), B('lo_size', {}, { N: N(100) }))) });
  add('Start over', [37, 1.5, 26], [2, 3, 2], '#ff4757', { label: 'START OVER', script: script(click(B('co_ifelse', {}, { IF: V(B('op_cmp', { OP: '=' }, { A: v('Sure'), B: N(1) })), DO: DO(B('va_set', { VAR: 'Cookies' }, { V: N(0) }), B('va_set', { VAR: 'Level' }, { V: N(0) }), B('va_set', { VAR: 'Sure' }, { V: N(0) }), burst('smoke'), sound('boom'), B('ev_broadcast', { MSG: 'update' })), ELSE: DO(B('va_set', { VAR: 'Sure' }, { V: N(1) }), big('Click again to start over!', 2), wait(3), B('va_set', { VAR: 'Sure' }, { V: N(0) })) }))) });
  scatter(p, 'tree', [[-58, -20], [58, 6, 80, 1.1], [-54, 36, 40, 0.9], [52, 44, 10]], -0.2); scatter(p, 'flowers', [[-48, 12], [48, 26, 30], [-22, 44, 60], [24, 42]], -0.2, 'Flowers'); scatter(p, 'bench', [[-20, 27, 0]]); scatter(p, 'lamp', [[-38, 26], [30, 27]], 0, 'Street lamp');
  return game('Cookie Factory', 'Buy ovens, bake cookies and build the best factory ever, together! Everything is saved, so you can come back later.', p, { stats: ['Clicks'], vars: ['Cookies', 'Level', 'Sure'], save: ['stat:Clicks', 'var:Cookies', 'var:Level'], settings: { sky: 'morning', speed: 20 },
    script: script(start(forever(B('gu_text', { G: 'gcook' }, { TEXT: join(v('Cookies'), T(' cookies')) }), wait(0.25))), [B('ev_join'), big('Step on the green pad!', 3)]),
    gui: [{ id: 'gcook', name: 'Cookies', type: 'text', x: 30, y: 3, w: 40, h: 9, text: '0 cookies', font: 7, textColor: '#ffd23f' }] });
}
export const TEMPLATES = {
  baseplate: { title: 'Empty Baseplate', make: () => game('My Game', '', [part('Baseplate', [0, -1, 0], [100, 2, 100], '#5ecb4f', { material: 'grass' }), spawn([0, 0.5, 0])]) },
  obby: { title: 'Obby', starter: true, make: obby },
  factory: { title: 'Factory Tycoon', starter: true, make: factory },
  coins: { title: 'Coin Game', starter: true, make: coins },
  zombies: { title: 'Zombies', starter: true, make: zombies },
  fling: { title: 'Bonk Game', starter: true, make: fling },
  arena: { title: 'Tool Arena', starter: true, make: arena },
  shop: { title: 'Clicker Shop', starter: true, make: shop },
  hangout: { title: 'Hangout', starter: true, make: hangout },
};
