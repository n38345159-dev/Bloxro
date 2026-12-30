// Draws the on-screen things (text, buttons, bars, boxes) made in Studio's Screen tab.
export function drawGui(e, g) {
  if (!e.firstChild) e.append(document.createElement('i'), document.createElement('span'));
  e.className = 'gx gx-' + g.type; e.hidden = !g.visible; e.lastChild.textContent = g.text;
  e.style.cssText = `left:${g.x}%;top:${g.y}%;width:${g.w}%;height:${g.h}%;--c:${g.color};color:${g.textColor};font-size:max(11px, ${g.font}cqmin)`;
  e.firstChild.style.width = g.type === 'bar' ? Math.min(100, Math.max(0, g.value)) + '%' : '';
}
