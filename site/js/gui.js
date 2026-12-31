// Draws the on-screen things (text, buttons, bars, boxes) made in Studio's Screen tab.
// about how wide the longest word is, so big words get smaller instead of falling out of small buttons
const wide = c => (/[MW@]/.test(c) ? 1.05 : /[iIljt.,:;!'|]/.test(c) ? 0.36 : /[A-Z]/.test(c) ? 0.74 : c.codePointAt(0) > 0x2000 ? 1.35 : 0.62), longest = text => Math.max(0.5, ...text.split(/\s+/).map(w => [...w].reduce((n, c) => n + wide(c), 0)));
export function drawGui(e, g) {
  if (!e.firstChild) e.append(document.createElement('i'), document.createElement('span'));
  e.className = 'gx gx-' + g.type; e.hidden = !g.visible; e.children[1].textContent = g.text;
  e.style.cssText = `left:${g.x}%;top:${g.y}%;width:${g.w}%;height:${g.h}%;--c:${g.color};color:${g.textColor};font-size:max(11px, ${g.font}cqmin);--n:${longest(String(g.text)).toFixed(2)}`;
  e.firstChild.style.width = g.type === 'bar' ? Math.min(100, Math.max(0, g.value)) + '%' : '';
}
