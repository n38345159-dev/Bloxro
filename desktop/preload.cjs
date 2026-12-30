const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bloxroApp', { join: address => ipcRenderer.invoke('join', address) });
