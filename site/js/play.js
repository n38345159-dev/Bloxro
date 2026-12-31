import { GameClient } from './client.js';
import { getName, getAvatar, key, api, STATIC } from './me.js';
import { load, keep } from './dom.js';
const id = new URLSearchParams(location.search).get('id'), $ = i => document.getElementById(i), TIPS = ['Press / to chat. Click a name to mute someone.', 'Drag the screen to look around, scroll to zoom.', 'Press Esc for the menu, settings and controls.', 'You can make your own game in Bloxro Studio!', 'Press . to dance, wave, sit and laugh.', 'Slow? Pick Fast graphics in the menu.'];
let client, tries = 0;
const fail = t => { $('load').hidden = false; $('load').className = 'stuck'; $('msg').textContent = t; $('back').hidden = false; };
const start = async () => { keep('recent', [[id, Date.now()], ...load('recent', []).filter(r => r[0] !== id)].slice(0, 12)); $('msg').textContent = 'Building the world...'; window.bloxroClient = client; await client.warm(); $('load').className = 'done'; setTimeout(() => { if ($('load').className === 'done') $('load').hidden = true; }, 450); };
// the loading screen shows which game it is
$('tip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
api('games/' + encodeURIComponent(id)).then(g => { if (!g) return; $('gname').textContent = g.name; $('gby').textContent = 'by ' + g.author; const i = new Image(); i.onload = () => { $('pic').src = i.src; $('pic').classList.add('in'); $('blur').style.backgroundImage = `url("${i.src}")`; }; i.src = g.thumb; }).catch(() => {});
function connect() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); let done = false;
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', game: id, name: getName(), avatar: getAvatar(), key }));
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'nope') { done = true; return fail(m.why); }
    if (m.t === 'welcome') { tries = 0; client?.destroy(); client = new GameClient($('game'), { send: x => ws.readyState === 1 && ws.send(JSON.stringify(x)) }, { onLeave: () => { done = true; location.href = './'; } }); document.title = m.name + ' - Bloxro'; queueMicrotask(start); }
    client?.receive(m);
  };
  ws.onclose = () => { if (done) return; fail('Lost connection. Trying again...'); if (++tries > 20) return fail("Can't reach the server."); setTimeout(connect, 1500); };
}
// No server (GitHub Pages): the whole game runs right here, just for you. Progress is saved in this browser.
async function solo() {
  const [{ Room }, { fullGame, visited }, { openSaves, ME }] = await Promise.all([import('../shared/room.js'), import('./local.js'), import('./saves.js')]), game = fullGame(id);
  if (!game) return fail("That game isn't saved in this browser.");
  visited(id); const { saves, close } = openSaves('saves', id), room = new Room(game, (_, m) => { const c = structuredClone(m); queueMicrotask(() => client.receive(c)); }, { saves });
  const bye = () => { room.saveAll(); close(); }; addEventListener('pagehide', bye); document.addEventListener('visibilitychange', () => { if (document.hidden) bye(); });
  client = new GameClient($('game'), { send: m => room.message(ME, m) }, { onLeave: () => { bye(); location.href = './'; } });
  room.join(ME, getName(), getAvatar(), ME); document.title = room.game.name + ' - Bloxro'; setTimeout(start);
  let last = performance.now(), acc = 0; setInterval(() => { const t = performance.now(); acc = Math.min(0.25, acc + (t - last) / 1000); last = t; while (acc > 1 / 30) { acc -= 1 / 30; room.tick(); } }, 16);
}
document.fonts.load('900 44px Nunito').finally(STATIC ? solo : connect);
