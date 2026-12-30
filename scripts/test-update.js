// Windows only (GitHub Actions runs it before every release): installs Bloxro Player for real,
// offers it a pretend version 99, presses "Restart now", and checks the new one opens.
// Needs: dist/player built, and dist-test/player built with version 99.0.0.
import { spawnSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import WebSocket from 'ws';

const exeName = 'Bloxro Player.exe', dir = path.join(process.env.LOCALAPPDATA, 'Programs/bloxro-player'), exe = path.join(dir, exeName);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(what, seconds, f) { for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) { const v = await Promise.resolve().then(f).catch(() => null); if (v) { console.log('ok:', what); return v; } } throw new Error('Gave up waiting for: ' + what); }
const asarVersion = () => { const h = fs.readFileSync(path.join(dir, 'resources/app.asar')).toString('latin1'); return h.match(/"name":\s*"bloxro-player"[\s\S]{0,300}?"version":\s*"([\d.]+)"/)?.[1]; };
const json = url => fetch(url).then(r => r.json());

const setup = spawnSync(path.resolve('dist/player/Bloxro-Player-Setup.exe'), ['/S'], { timeout: 180000 });
if (setup.status !== 0) throw new Error('Installer failed: ' + setup.status);
const old = await until('installed', 30, asarVersion); console.log('version', old);
const yml = path.join(dir, 'resources/app-update.yml'), conf = fs.readFileSync(yml, 'utf8'); console.log(conf);
if (!/channel: player/.test(conf) || !/releases\/latest\/download/.test(conf)) throw new Error('The app looks for updates in the wrong place');
fs.writeFileSync(yml, conf.replace(/url: .*/, 'url: http://127.0.0.1:8099/'));

const asked = [];
const server = http.createServer((q, r) => { const f = path.basename(new URL(q.url, 'http://x').pathname); asked.push(f); const p = path.join('dist-test/player', f); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-length': fs.statSync(p).size }); fs.createReadStream(p).pipe(r); }).listen(8099, '127.0.0.1');

try {
  spawn(exe, ['--remote-debugging-port=9333'], { detached: true, stdio: 'ignore' }).unref();
  const page = await until('window opened', 60, async () => (await json('http://127.0.0.1:9333/json')).find(t => t.type === 'page' && t.url.startsWith('http')));
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); });
  let n = 0; const waiting = new Map(); ws.on('message', m => { m = JSON.parse(m); waiting.get(m.id)?.(m.result); });
  const send = (method, params = {}) => new Promise(r => { waiting.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.value;
  await until('games showing', 30, () => js('document.querySelectorAll(".card").length > 0'));
  await until('update note showing', 120, () => js('document.getElementById("bloxro-update")?.textContent.includes("99.0.0")'));
  fs.writeFileSync('update-test.png', Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
  js('document.querySelector("#bloxro-update button").click()').catch(() => {});
  await until('new version installed', 120, () => asarVersion() === '99.0.0');
  await until('new version opened by itself', 60, async () => (await json('http://localhost:3210/api/info')).app === 'bloxro');
  const running = spawnSync('tasklist', ['/FI', `IMAGENAME eq ${exeName}`], { encoding: 'utf8' }).stdout; if (!running.includes('Bloxro')) throw new Error('Not running after the update');
  console.log(`PASS: ${old} updated itself to ${asarVersion()}`);
} finally { console.log('files asked for:', asked.join(', ')); spawnSync('taskkill', ['/F', '/IM', exeName]); server.close(); }
process.exit(0);
