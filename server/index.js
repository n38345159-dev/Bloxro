// Bloxro server: website + game storage + multiplayer rooms, all in one.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room, cleanGame, cleanName, TICK } from '../shared/room.js';
import { Saves } from '../shared/saves.js';
import { TEMPLATES } from '../shared/templates.js';
import { filterText } from './filter.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// The .exe apps carry a small copy of the libraries in desktop/vendor instead.
const NM = fs.existsSync(path.join(ROOT, 'node_modules/three/build')) ? path.join(ROOT, 'node_modules') : path.join(ROOT, 'desktop/vendor');
const RELEASES = 'https://github.com/n38345159-dev/Bloxro/releases/latest/download/';
const DOWNLOADS = { player: 'Bloxro-Player-Setup.exe', studio: 'Bloxro-Studio-Setup.exe' };
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const ROOM_SIZE = 12;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.exe': 'application/octet-stream', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.gif': 'image/gif', '.cur': 'image/x-icon',
};
// url prefix -> folder. Nothing outside these folders is ever served.
const STATIC = [
  ['/vendor/three/', path.join(NM, 'three')], ['/vendor/blockly/', path.join(NM, 'blockly')],
  ['/vendor/field-colour/', path.join(NM, '@blockly/field-colour/dist')], ['/vendor/fonts/', path.join(NM, '@fontsource')],
  ['/shared/', path.join(ROOT, 'shared')], ['/downloads/', path.join(ROOT, 'dist')], ['/', path.join(ROOT, 'public')],
];
const PAGES = { '/': '/index.html', '/play': '/play.html', '/studio': '/studio.html' };
const hash = k => crypto.createHash('sha256').update(String(k)).digest('hex');

export function lanUrls(port) {
  return Object.values(os.networkInterfaces()).flat()
    .filter(i => i && i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${port}`);
}

export function startServer({ port = 3000, dataDir = path.join(ROOT, 'data'), host = '0.0.0.0', quiet = false } = {}) {
  const gamesDir = path.join(dataDir, 'games'), savesDir = path.join(dataDir, 'saves');
  for (const d of [gamesDir, savesDir]) fs.mkdirSync(d, { recursive: true });
  const games = new Map();
  for (const [id, t] of Object.entries(TEMPLATES)) {
    if (t.starter) games.set(id, { id, author: 'Bloxro', starter: true, visits: 0, likes: [], updated: 0, game: cleanGame(t.make()) });
  }
  const statsFile = path.join(dataDir, 'starter-stats.json');
  try {
    for (const [id, s] of Object.entries(JSON.parse(fs.readFileSync(statsFile, 'utf8')))) if (games.has(id)) Object.assign(games.get(id), { visits: s.visits | 0, likes: s.likes || [] });
  } catch { /* first run */ }
  for (const f of fs.readdirSync(gamesDir)) {
    if (!f.endsWith('.json')) continue;
    try { const g = JSON.parse(fs.readFileSync(path.join(gamesDir, f), 'utf8')); g.game = cleanGame(g.game); games.set(g.id, g); } catch (e) { console.error('Skipping broken game file', f, e.message); }
  }
  const write = (file, data) => { fs.writeFileSync(file + '.tmp', JSON.stringify(data)); fs.renameSync(file + '.tmp', file); };
  const dirty = new Set();
  const save = g => {
    if (g.starter) write(statsFile, Object.fromEntries([...games.values()].filter(x => x.starter).map(x => [x.id, { visits: x.visits, likes: x.likes }])));
    else write(path.join(gamesDir, g.id + '.json'), g);
  };
  // players' saved progress: one file per game, kept in memory while somebody uses it
  const progress = new Map(), saveFile = id => path.join(savesDir, id + '.json');
  const savesOf = id => {
    let p = progress.get(id);
    if (!p) {
      let data = null;
      try { data = JSON.parse(fs.readFileSync(saveFile(id), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { console.error('Broken save file, starting fresh and keeping a copy:', id, e.message); try { fs.copyFileSync(saveFile(id), saveFile(id) + '.broken'); } catch { /* nothing to keep */ } } }
      p = { dirty: false, used: Date.now(), saves: new Saves(data, () => { p.dirty = true; }) }; progress.set(id, p);
    }
    p.used = Date.now(); return p.saves;
  };
  const saveDirty = () => {
    for (const g of dirty) if (games.get(g.id) === g) save(g);
    dirty.clear();
    for (const [id, p] of progress) {
      if (p.dirty) { p.dirty = false; try { write(saveFile(id), p.saves); } catch (e) { p.dirty = true; console.error("Couldn't write saves for", id, e.message); } }
      else if (!rooms.has(id) && Date.now() - p.used > 60000) progress.delete(id);
    }
  };

  const rooms = new Map(); // gameId -> [{room, sockets}]
  const online = id => (rooms.get(id) || []).reduce((n, r) => n + r.room.players.size, 0);
  const meta = (g, key) => ({
    id: g.id, name: g.game.name, desc: g.game.desc, author: g.author, visits: g.visits, likes: g.likes.length, starter: !!g.starter,
    online: online(g.id), updated: g.updated, saves: g.game.save.length > 0 || g.game.data.length > 0, liked: !!key && g.likes.includes(hash(key)), mine: !!key && g.owner === hash(key),
    thumb: g.starter ? `img/${g.id}.jpg` : `api/games/${g.id}/thumb.jpg?v=${g.updated}`,
  });

  // Simple "slow down" limit for saving/liking.
  const hits = new Map();
  const tooFast = ip => { const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); return n > 60; };

  const readBody = req => new Promise((ok, bad) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 4e6) { bad(Object.assign(new Error('That game is too big to publish (over 4 MB).'), { code: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { const j = JSON.parse(Buffer.concat(chunks)); ok(j && typeof j === 'object' ? j : {}); } catch { bad(Object.assign(new Error('Bad data'), { code: 400 })); } });
    req.on('error', bad);
  });

  async function api(req, res, url) {
    const json = (code, data) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
    const parts = url.pathname.split('/').slice(2), key = String(req.headers['x-bloxro-key'] || '');
    if (req.method !== 'GET' && tooFast(req.socket.remoteAddress)) return json(429, { error: 'Slow down a little! Try again in a minute.' });
    if (parts[0] === 'info') {
      const dl = {};
      for (const [k, f] of Object.entries(DOWNLOADS)) dl[k] = fs.existsSync(path.join(ROOT, 'dist', k, f)) ? `downloads/${k}/${f}` : RELEASES + f;
      return json(200, { app: 'bloxro', version: VERSION, lan: lanUrls(server.address().port), downloads: dl });
    }
    if (parts[0] !== 'games') return json(404, { error: 'Not found' });
    if (parts.length === 1 && req.method === 'GET') return json(200, [...games.values()].map(g => meta(g, key)));
    if (parts.length === 1 && req.method === 'POST') {
      const body = await readBody(req);
      if (key.length < 20) return json(400, { error: 'Missing your secret key. Reload the page and try again.' });
      const game = cleanGame(body.game), owner = hash(key);
      if (!game.parts.length) return json(400, { error: 'Your game is empty. Add some blocks first!' });
      game.name = filterText(game.name); game.desc = filterText(game.desc);
      const old = games.get(body.id), mine = old && old.owner === owner;
      if (!mine && [...games.values()].filter(g => g.owner === owner).length >= 100) return json(400, { error: 'You already have 100 games! Delete one first.' });
      const g = {
        id: mine ? old.id : crypto.randomBytes(6).toString('hex'), owner, author: filterText(cleanName(body.author)), updated: Date.now(),
        visits: mine ? old.visits : 0, likes: mine ? old.likes : [], game,
        thumb: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,400000}$/.test(body.thumb) ? body.thumb.slice(23) : mine ? old.thumb : '',
      };
      games.set(g.id, g); save(g);
      return json(200, meta(g, key));
    }
    const g = games.get(parts[1]);
    if (!g) return json(404, { error: "That game doesn't exist (maybe it got deleted)." });
    if (parts[2] === 'thumb.jpg') {
      if (!g.thumb) { res.writeHead(302, { location: '/img/blank.svg' }); return res.end(); }
      res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'max-age=86400' }); return res.end(Buffer.from(g.thumb, 'base64'));
    }
    if (parts[2] === 'like' && req.method === 'POST') {
      if (key.length < 20) return json(400, { error: 'Missing key' });
      const h = hash(key), i = g.likes.indexOf(h);
      if (i < 0) g.likes.push(h); else g.likes.splice(i, 1);
      dirty.add(g); return json(200, meta(g, key));
    }
    if (parts[2] === 'save') { // my own saved progress, and the best players ever
      const saves = savesOf(g.id), me = key.length < 20 ? null : hash(key);
      if (req.method === 'DELETE') { if (!me) return json(400, { error: 'Missing key' }); for (const r of rooms.get(g.id) || []) for (const p of r.room.players.values()) if (p.key === me) r.room.wipe(p); saves.drop(me); return json(200, { ok: true }); }
      return json(200, saves.card(g.game, me));
    }
    if (req.method === 'GET') {
      const mine = !!key && g.owner === hash(key);
      return json(200, { ...meta(g, key), ...(mine || g.starter ? { game: g.game } : {}) }); // only the maker sees the code
    }
    if (req.method === 'DELETE') {
      if (!g.owner || g.owner !== hash(key)) return json(403, { error: 'Only the person who made this game can delete it.' });
      games.delete(g.id); fs.rmSync(path.join(gamesDir, g.id + '.json'), { force: true });
      progress.delete(g.id); fs.rmSync(saveFile(g.id), { force: true });
      return json(200, { ok: true });
    }
    json(405, { error: 'Nope' });
  }

  function statics(req, res, url) {
    let p; try { p = decodeURIComponent(url.pathname); } catch { p = '/404'; }
    p = PAGES[p] || p;
    const [prefix, dir] = STATIC.find(([a]) => p.startsWith(a));
    const file = path.normalize(path.join(dir, p.slice(prefix.length)));
    const miss = () => { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('404 - this block fell into the void'); };
    if (!file.startsWith(dir + path.sep) || (prefix === '/downloads/' && !file.endsWith('.exe'))) return miss();
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return miss();
      res.writeHead(200, {
        'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'content-length': st.size, 'x-content-type-options': 'nosniff',
        'cache-control': prefix.startsWith('/vendor') ? 'max-age=86400' : 'no-cache',
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    });
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url.replace(/^\/+/, '/'), 'http://x');
    if (!url.pathname.startsWith('/api/')) return statics(req, res, url);
    api(req, res, url).catch(e => {
      if (!e.code || typeof e.code !== 'number') console.error(e);
      if (!res.headersSent) res.writeHead(typeof e.code === 'number' ? e.code : 500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: typeof e.code === 'number' ? e.message : 'The server had a problem. Try again!' }));
    });
  });

  // ---------- multiplayer ----------
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
  wss.on('error', () => {}); // the http server reports it
  wss.on('connection', ws => {
    let inst = null, n = 0;
    const id = crypto.randomBytes(4).toString('hex');
    ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    const budget = setInterval(() => { n = 0; }, 1000);
    ws.on('message', data => {
      if (++n > 150) return;
      let m; try { m = JSON.parse(data); } catch { return; }
      if (inst) return inst.room.message(id, m);
      if (m?.t !== 'hello') return;
      const g = games.get(m.game);
      if (!g) return void ws.send(JSON.stringify({ t: 'nope', why: "That game doesn't exist." }));
      if (!rooms.has(g.id)) rooms.set(g.id, []);
      const list = rooms.get(g.id);
      inst = list.find(r => r.room.players.size < ROOM_SIZE);
      if (!inst) {
        const sockets = new Map();
        inst = { sockets, room: new Room(structuredClone(g.game), (pid, msg) => { const s = sockets.get(pid); if (s?.readyState === 1 && s.bufferedAmount < 4e6) s.send(JSON.stringify(msg)); }, { saves: savesOf(g.id) }) };
        inst.room.filter = filterText;
        list.push(inst);
      }
      inst.sockets.set(id, ws);
      inst.room.join(id, filterText(cleanName(m.name)), m.avatar, typeof m.key === 'string' && m.key.length >= 20 ? hash(m.key) : null);
      g.visits++; dirty.add(g);
    });
    ws.on('close', () => {
      clearInterval(budget);
      if (!inst) return;
      inst.room.leave(id); inst.sockets.delete(id);
      if (!inst.room.players.size) for (const [gid, list] of rooms) {
        const i = list.indexOf(inst);
        if (i >= 0) { list.splice(i, 1); if (!list.length) rooms.delete(gid); }
      }
    });
  });

  let last = performance.now(), acc = 0;
  const timers = [
    setInterval(() => {
      const now = performance.now(); acc = Math.min(acc + (now - last) / 1000, 0.25); last = now;
      while (acc >= TICK) {
        acc -= TICK;
        for (const list of rooms.values()) for (const r of list) try { r.room.tick(); } catch (e) { console.error('room error', e); }
      }
    }, 1000 / 60),
    setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 20000),
    setInterval(saveDirty, 5000), setInterval(() => hits.clear(), 60000),
  ];

  const close = () => new Promise(ok => {
    timers.forEach(clearInterval);
    for (const l of rooms.values()) for (const r of l) try { r.room.saveAll(); } catch (e) { console.error(e); }
    saveDirty();
    for (const ws of wss.clients) ws.terminate();
    server.close(ok); server.closeAllConnections();
  });
  return new Promise((ok, bad) => {
    server.once('error', e => { timers.forEach(clearInterval); bad(e); });
    server.listen(port, host, () => {
      const p = server.address().port;
      if (!quiet) console.log(`\n  BLOXRO is running!\n\n  You:              http://localhost:${p}\n  Friends on wifi:  ${lanUrls(p).join('  ') || '(no wifi found)'}\n`);
      ok({ port: p, close });
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const s = await startServer({ port: +process.env.PORT || 3000, dataDir: process.env.DATA_DIR || undefined })
    .catch(e => { console.error(e.code === 'EADDRINUSE' ? 'Bloxro (or something else) is already running on that port. Close it, or start with PORT=3001.' : e); process.exit(1); });
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => s.close().then(() => process.exit(0)));
}
