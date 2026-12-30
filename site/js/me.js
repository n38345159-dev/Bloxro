// Who you are, saved on this computer. No accounts, emails or passwords.
const rnd = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
const get = (k, make) => { let v = localStorage.getItem('bloxro.' + k); if (v === null) { v = make(); localStorage.setItem('bloxro.' + k, v); } return v; };
const any = a => a[Math.floor(Math.random() * a.length)];
export const key = get('key', rnd);
export const getName = () => get('name', () => any(['Blocky', 'Turbo', 'Mega', 'Pixel', 'Silly', 'Super', 'Cosmic']) + any(['Duck', 'Taco', 'Ninja', 'Panda', 'Potato', 'Wizard', 'Shark']) + Math.floor(Math.random() * 90 + 10));
export const setName = n => localStorage.setItem('bloxro.name', n);
export const getAvatar = () => JSON.parse(get('avatar', () => JSON.stringify({ skin: any(['#ffcc88', '#8d5a3b', '#f6d7b8', '#7be07b', '#5ab0ff']), shirt: any(['#ff4757', '#2f7bff', '#18b663', '#7a4dff', '#ff9a3d']), pants: '#2b2d42', face: any(['smile', 'cool', 'silly']), hat: any(['none', 'cap', 'crown', 'cone']), hatColor: any(['#ff4757', '#ffd23f', '#2f7bff']) })));
export const setAvatar = a => localStorage.setItem('bloxro.avatar', JSON.stringify(a));
// The GitHub Pages copy has no server behind it; scripts/site.js marks it with its version.
export const STATIC = window.BLOXRO_STATIC || '';
export async function api(path, method = 'GET', body) {
  if (STATIC) return (await import('./local.js')).localApi(path, method, body);
  let r; try { r = await fetch('api/' + path, { method, headers: { 'x-bloxro-key': key }, body: body && JSON.stringify(body) }); } catch { throw new Error("Can't reach the Bloxro server. Is it running?"); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Something went wrong.'); return j;
}
export function toast(text) { document.getElementById('toast')?.remove(); const d = document.createElement('div'); d.id = 'toast'; d.setAttribute('role', 'status'); d.textContent = text; (document.querySelector('dialog[open]') || document.body).append(d); setTimeout(() => d.remove(), 3500); }
