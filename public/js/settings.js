// Your own settings (graphics, sound, camera), saved on this computer. Shared by the website, games and Studio.
const DEFAULT = { gfx: 'auto', vol: 0.6, sens: 100, shake: true, fps: false };
const read = () => { try { return JSON.parse(localStorage.getItem('bloxro.settings')) || {}; } catch { return {}; } };
const old = localStorage.getItem('bloxro.vol'), now = { ...DEFAULT, ...(old === null ? {} : { vol: +old }), ...read() }, fans = new Set();
export const settings = now;
export function change(k, v) { now[k] = v; localStorage.setItem('bloxro.settings', JSON.stringify(now)); for (const f of [...fans]) f(k, v); }
export const onChange = (f, signal) => { fans.add(f); signal?.addEventListener('abort', () => fans.delete(f)); return () => fans.delete(f); };

const GFX = [['auto', 'Auto', 'Picks what runs smoothly on this device'], ['low', 'Fast', 'For slow computers and older phones'], ['medium', 'Pretty', 'Shadows, clouds and shiny things'], ['high', 'Wow', 'Glow, sharp shadows, everything on']];
const el = (t, c, p, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; p?.append(e); return e; };
// the settings page itself, used in menus everywhere
export function settingsPanel(box, { camera = true, test } = {}) {
  box.replaceChildren(); box.classList.add('settings');
  const g = el('div', 'set wide', box); el('b', '', g, 'Graphics'); const row = el('div', 'seg', g), why = el('small', '', g);
  const show = () => { [...row.children].forEach((b, i) => b.setAttribute('aria-pressed', GFX[i][0] === now.gfx)); why.textContent = GFX.find(q => q[0] === now.gfx)[2]; };
  for (const [k, t] of GFX) el('button', '', row, t).onclick = () => { change('gfx', k); show(); }; for (const b of row.children) b.type = 'button'; show();
  const slide = (t, k, min, max, mul, unit, done) => { const l = el('label', 'set', box); el('b', '', l, t); const i = el('input', '', l); i.type = 'range'; i.min = min; i.max = max; i.value = now[k] * mul; const o = el('output', '', l, Math.round(i.value) + unit); i.oninput = () => { change(k, i.value / mul); o.textContent = i.value + unit; }; i.onchange = () => done?.(); };
  const tick = (t, k) => { const l = el('label', 'set', box); el('b', '', l, t); const i = el('input', 'switch', l); i.type = 'checkbox'; i.checked = now[k]; i.onchange = () => change(k, i.checked); };
  slide('Sound', 'vol', 0, 100, 100, '%', test); if (camera) { slide('Look around speed', 'sens', 20, 250, 1, '%'); tick('Camera shake', 'shake'); } tick('Show FPS', 'fps');
}
