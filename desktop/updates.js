// Auto-update: look for a newer release, download it quietly, then offer a restart.
// Each app has its own list file on the Releases page (player.yml / studio.yml).
import { ipcMain } from 'electron';

const HOURS = 60 * 60 * 1000;
export function startUpdates(updater, getWin) {
  let ready = null; // version that is downloaded and waiting
  const tell = () => { const w = getWin(); if (ready && w && !w.isDestroyed()) w.webContents.send('update-ready', ready); };
  ipcMain.on('update-hello', tell); // a page just opened and wants to know
  ipcMain.on('update-restart', () => { if (ready) updater.quitAndInstall(true, true); });
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true; // "Later" still updates when the app is closed
  updater.disableDifferentialDownload = true; // our file names never change, so always fetch the whole thing
  updater.on('update-downloaded', i => { ready = i.version; tell(); });
  updater.on('error', () => {}); // offline or GitHub is down: just try again later
  const check = () => { if (!ready) updater.checkForUpdates()?.catch(() => {}); };
  check(); return setInterval(check, 4 * HOURS);
}
