const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bloxroApp', { join: address => ipcRenderer.invoke('join', address) });

// "New update" note. It lives here, not in the web page, so it also shows on a friend's server.
let hidden = false;
ipcRenderer.on('update-ready', (_e, version) => {
  if (hidden || document.getElementById('bloxro-update')) return;
  const make = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = text; return e; };
  const btn = 'font:inherit;border:0;border-radius:9px;padding:7px 13px;cursor:pointer;';
  const box = make('div', 'position:fixed;z-index:2147483647;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:9px;align-items:center;white-space:nowrap;background:#1d1b3a;color:#fff;padding:9px 11px 9px 17px;border-radius:14px;font:900 15px Nunito,system-ui,sans-serif;box-shadow:0 6px 22px #0006', '');
  box.id = 'bloxro-update'; box.setAttribute('role', 'status');
  const go = make('button', btn + 'background:#18b663;color:#fff', 'Restart now'), later = make('button', btn + 'background:#ffffff22;color:#fff', 'Later');
  go.onclick = () => { go.disabled = true; go.textContent = 'Updating...'; ipcRenderer.send('update-restart'); };
  later.onclick = () => { hidden = true; box.remove(); };
  box.append(make('span', '', `🎉 Bloxro ${version} is ready!`), go, later); document.body.append(box);
});
addEventListener('DOMContentLoaded', () => ipcRenderer.send('update-hello'));
