// One codebase, two apps: Bloxro Player and Bloxro Studio.
// Each app brings its own little Bloxro server, so it works with zero setup.
import { app, BrowserWindow, ipcMain, shell, Menu, dialog } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/index.js';
import { startUpdates } from './updates.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(DIR, '../package.json'), 'utf8'));
const STUDIO = process.argv.includes('--studio') || (pkg.bloxroApp === 'studio' && !process.argv.includes('--player'));
const NAME = STUDIO ? 'Bloxro Studio' : 'Bloxro Player';
const PORT = 3210, LOCAL = `http://localhost:${PORT}`;
app.setName(NAME);
app.setPath('userData', path.join(app.getPath('appData'), 'Bloxro', STUDIO ? 'studio' : 'player'));
const settingsFile = () => path.join(app.getPath('userData'), 'server.json');
let win, base = LOCAL, mine = null, starting = null;

const isBloxro = async url => { try { const r = await fetch(url + '/api/info', { signal: AbortSignal.timeout(4000) }); return (await r.json()).app === 'bloxro'; } catch { return false; } };
// Player and Studio share one local server: whoever opens first runs it, and if
// that app closes, the other one takes over.
async function ensureLocal() {
  if (mine || (await isBloxro(LOCAL))) return;
  starting ||= startServer({ port: PORT, dataDir: path.join(app.getPath('appData'), 'Bloxro', 'data'), quiet: true })
    .then(s => { mine = s; }).finally(() => { starting = null; });
  await starting;
}
const start = () => base + (STUDIO ? '/studio' : '/');

ipcMain.handle('join', async (_e, address) => {
  address = String(address || '').trim();
  if (!address) base = LOCAL;
  else {
    let u; try { u = new URL(/^https?:\/\//i.test(address) ? address : 'http://' + address); } catch { return "That address doesn't look right."; }
    if (!/^https?:$/.test(u.protocol)) return "That address doesn't look right.";
    if (!(await isBloxro(u.origin))) return "Couldn't find a Bloxro server there. Check the address and that your friend's Bloxro is open.";
    base = u.origin;
  }
  fs.writeFileSync(settingsFile(), JSON.stringify({ base }));
  win.loadURL(start());
});

async function create() {
  try { base = new URL(JSON.parse(fs.readFileSync(settingsFile(), 'utf8')).base).origin; } catch { /* first run */ }
  try { await ensureLocal(); } catch (e) { return dialog.showErrorBox(NAME, `Couldn't start the Bloxro server.\n\nAnother program may be using port ${PORT}.\n\n${e.message}`), app.quit(); }
  if (base !== LOCAL && !(await isBloxro(base))) base = LOCAL; // friend's server is off
  win = new BrowserWindow({
    width: 1360, height: 840, minWidth: 720, minHeight: 480, title: NAME, backgroundColor: STUDIO ? '#7a4dff' : '#ffd23f',
    icon: path.join(DIR, `../public/img/${STUDIO ? 'studio' : 'icon'}-512.png`), autoHideMenuBar: true,
    webPreferences: { preload: path.join(DIR, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.on('page-title-updated', e => e.preventDefault());
  // only Bloxro pages open inside the app; everything else goes to your browser
  win.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== base) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (_e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.webContents.session.setPermissionRequestHandler((_w, _p, ok) => ok(false));
  win.loadURL(start());
  setInterval(() => ensureLocal().catch(() => {}), 3000);
  // only the installed Windows apps update themselves
  if (app.isPackaged && process.platform === 'win32') try { startUpdates((await import('electron-updater')).default.autoUpdater, () => win); } catch (e) { console.error(e); }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  Menu.setApplicationMenu(null);
  app.whenReady().then(create);
  app.on('window-all-closed', async () => { await mine?.close(); app.quit(); });
}
