// Keeps saved progress in this browser: for the play-alone website, and for test plays in Studio.
import { Saves } from '../shared/saves.js';
const read = box => { try { return JSON.parse(localStorage.getItem('bloxro.' + box)) || {}; } catch { return {}; } };
const write = (box, id, data) => { const all = read(box); if (data) all[id] = data; else delete all[id]; try { localStorage.setItem('bloxro.' + box, JSON.stringify(all)); return true; } catch { return false; } };
export function openSaves(box, id) {
  let timer = 0; const flush = () => { clearTimeout(timer); timer = 0; write(box, id, saves); };
  const saves = new Saves(read(box)[id], () => { timer ||= setTimeout(flush, 400); });
  return { saves, close: () => { if (timer) flush(); } };
}
export const peekSaves = (box, id) => new Saves(read(box)[id]);
export const dropSaves = (box, id) => write(box, id, null);
export const ME = 'me'; // there is only one player here
