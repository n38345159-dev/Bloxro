// Tiny helpers for making pages.
export const $ = id => document.getElementById(id);
export const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.append(e); return e; };
export const newId = () => 'p' + crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 14);
// what this browser remembers
export const load = (key, d) => { try { return JSON.parse(localStorage.getItem('bloxro.' + key)) ?? d; } catch { return d; } };
export const keep = (key, v) => { try { localStorage.setItem('bloxro.' + key, JSON.stringify(v)); return true; } catch { return false; } };
// a little menu next to the mouse. list = [[icon, words, what it does, keys]...], null = a line
let shown; export const closeMenu = () => { shown?.remove(); shown = null; };
export function popMenu(x, y, list, icon) {
  closeMenu(); const m = shown = el('div', 'popmenu', document.body); m.setAttribute('role', 'menu');
  for (const q of list) { if (!q) { el('hr', '', m); continue; } const [ic, words, f, keys] = q, b = el('button', '', m); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.append(icon(ic)); el('span', '', b, words); if (keys) el('small', '', b, keys); b.onclick = () => { closeMenu(); f(); }; }
  const r = m.getBoundingClientRect(); m.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + 'px'; m.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + 'px';
}
addEventListener('pointerdown', e => { if (shown && !shown.contains(e.target)) closeMenu(); }, true); addEventListener('keydown', e => { if (e.key === 'Escape' && shown) { e.stopImmediatePropagation(); closeMenu(); } }, true);
