// Who you are, saved on this computer. No accounts, emails or passwords.
import { cleanAvatar, HAIRS, SHIRTS } from '../shared/room.js';
const rnd = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
const get = (k, make) => { let v = localStorage.getItem('bloxro.' + k); if (v === null) { v = make(); localStorage.setItem('bloxro.' + k, v); } return v; };
const any = a => a[Math.floor(Math.random() * a.length)];
export const key = get('key', rnd);
export const getName = () => get('name', () => any(['Blocky', 'Turbo', 'Mega', 'Pixel', 'Silly', 'Super', 'Cosmic']) + any(['Duck', 'Taco', 'Ninja', 'Panda', 'Potato', 'Wizard', 'Shark']) + Math.floor(Math.random() * 90 + 10));
export const setName = n => localStorage.setItem('bloxro.name', n);
// somebody new every time. Hats and hair that suit everybody come up more often.
export const randomAvatar = () => cleanAvatar({ skin: any(['#ffcc88', '#8d5a3b', '#f6d7b8', '#c68642', '#e0ac69', '#7be07b', '#5ab0ff', '#c48bff']), shirt: any(['#ff4757', '#2f7bff', '#18b663', '#7a4dff', '#ff7a3d', '#ff5fa2', '#22b8cf', '#2b2d42']), pants: any(['#2b2d42', '#2b2d42', '#34456b', '#5a3a22', '#4b5066']), face: any(['smile', 'smile', 'grin', 'cool', 'silly', 'wink', 'love']),
  hat: any(['none', 'none', 'none', 'cap', 'crown', 'beanie', 'headphones', 'propeller', 'wizard', 'ears', 'cone', 'tophat']), hatColor: any(['#ff4757', '#ffd23f', '#2f7bff', '#7a4dff', '#18b663']), hair: any(HAIRS.slice(1)), hairColor: any(['#2b1d14', '#5a3a22', '#a8672f', '#e8b04a', '#d9432f', '#2b1d14', '#ff5fa2', '#2f9bff']), top: any(SHIRTS), back: any(['none', 'none', 'none', 'cape', 'backpack', 'wings', 'jetpack']), backColor: any(['#ff4757', '#ffd23f', '#2f7bff', '#7a4dff']) });
export const getAvatar = () => { let a; try { a = JSON.parse(get('avatar', () => JSON.stringify(randomAvatar()))); } catch { a = {}; } return cleanAvatar(a); };
export const setAvatar = a => localStorage.setItem('bloxro.avatar', JSON.stringify(a));
// The GitHub Pages copy has no server behind it; scripts/site.js marks it with its version.
export const STATIC = window.BLOXRO_STATIC || '';
export async function api(path, method = 'GET', body) {
  if (STATIC) return (await import('./local.js')).localApi(path, method, body);
  let r; try { r = await fetch('api/' + path, { method, headers: { 'x-bloxro-key': key }, body: body && JSON.stringify(body) }); } catch { throw new Error("Can't reach the Bloxro server. Is it running?"); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong.'); return j;
}
export function toast(text) { document.getElementById('toast')?.remove(); const d = document.createElement('div'); d.id = 'toast'; d.setAttribute('role', 'status'); d.textContent = text; (document.querySelector('dialog[open]') || document.body).append(d); setTimeout(() => d.remove(), 3500); }
