import { GameClient } from './client.js';
import { getName, getAvatar } from './me.js';
const id = new URLSearchParams(location.search).get('id'), $ = i => document.getElementById(i);
let client, tries = 0;
const fail = t => { $('load').hidden = false; $('msg').textContent = t; $('back').hidden = false; };
function connect() {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); let done = false;
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', game: id, name: getName(), avatar: getAvatar() }));
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'nope') { done = true; return fail(m.why); }
    if (m.t === 'welcome') { tries = 0; client?.destroy(); client = new GameClient($('game'), { send: x => ws.readyState === 1 && ws.send(JSON.stringify(x)) }, { onLeave: () => { done = true; location.href = '/'; } }); document.title = m.name + ' - Bloxro'; $('load').hidden = true; window.bloxroClient = client; }
    client?.receive(m);
  };
  ws.onclose = () => { if (done) return; fail('Lost connection. Trying again...'); if (++tries > 20) return fail("Can't reach the server."); setTimeout(connect, 1500); };
}
document.fonts.load('900 44px Nunito').finally(connect);
