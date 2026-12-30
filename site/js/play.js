import { GameClient } from './client.js';
import { getName, getAvatar, STATIC } from './me.js';
const id = new URLSearchParams(location.search).get('id'), $ = i => document.getElementById(i);
let client, tries = 0;
const fail = t => { $('load').hidden = false; $('msg').textContent = t; $('back').hidden = false; };
function connect() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); let done = false;
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', game: id, name: getName(), avatar: getAvatar() }));
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'nope') { done = true; return fail(m.why); }
    if (m.t === 'welcome') { tries = 0; client?.destroy(); client = new GameClient($('game'), { send: x => ws.readyState === 1 && ws.send(JSON.stringify(x)) }, { onLeave: () => { done = true; location.href = './'; } }); document.title = m.name + ' - Bloxro'; $('load').hidden = true; window.bloxroClient = client; }
    client?.receive(m);
  };
  ws.onclose = () => { if (done) return; fail('Lost connection. Trying again...'); if (++tries > 20) return fail("Can't reach the server."); setTimeout(connect, 1500); };
}
// No server (GitHub Pages): the whole game runs right here, just for you.
async function solo() {
  const [{ Room }, { fullGame, visited }] = await Promise.all([import('../shared/room.js'), import('./local.js')]), game = fullGame(id);
  if (!game) return fail("That game isn't saved in this browser.");
  visited(id);
  const room = new Room(game, (_, m) => { const c = structuredClone(m); queueMicrotask(() => client.receive(c)); });
  client = new GameClient($('game'), { send: m => room.message('me', m) }, { onLeave: () => { location.href = './'; } }); window.bloxroClient = client;
  room.join('me', getName(), getAvatar()); document.title = room.game.name + ' - Bloxro'; $('load').hidden = true;
  let last = performance.now(), acc = 0; setInterval(() => { const t = performance.now(); acc = Math.min(0.25, acc + (t - last) / 1000); last = t; while (acc > 1 / 30) { acc -= 1 / 30; room.tick(); } }, 16);
}
document.fonts.load('900 44px Nunito').finally(STATIC ? solo : connect);
