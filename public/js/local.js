// A tiny pretend server that lives in your browser, used by the GitHub Pages copy.
// Games you publish there are saved in this browser only.
import { TEMPLATES } from '../shared/templates.js';
import { cleanGame } from '../shared/room.js';
import { dropSaves, peekSaves, ME } from './saves.js';
const REL = 'https://github.com/n38345159-dev/Bloxro/releases/latest/download/';
const read = k => JSON.parse(localStorage.getItem('bloxro.' + k) || '{}');
const write = (k, v) => { try { localStorage.setItem('bloxro.' + k, JSON.stringify(v)); } catch { throw new Error('Out of save space! Delete an old game first.'); } };
const starters = Object.entries(TEMPLATES).filter(([, t]) => t.starter).map(([id, t]) => [id, cleanGame(t.make())]);
export const fullGame = id => read('published')[id]?.game || starters.find(([k]) => k === id)?.[1];
const bump = (id, f) => { const s = read('localstats'); f(s[id] ||= { visits: 0, liked: false }); write('localstats', s); return s[id]; };
const meta = (id, g, more) => { const s = read('localstats')[id] || {}; return { id, name: g.name, desc: g.desc, visits: s.visits || 0, likes: s.liked ? 1 : 0, liked: !!s.liked, online: 0, saves: !!(g.save?.length || g.data?.length), ...more }; };
const list = () => [...starters.map(([id, g]) => meta(id, g, { author: 'Bloxro', starter: true, mine: false, updated: 0, thumb: `img/${id}.jpg` })),
  ...Object.entries(read('published')).map(([id, p]) => meta(id, p.game, { author: p.author, mine: true, updated: p.updated, thumb: p.thumb || 'img/blank.svg' }))];
export async function localApi(path, method, body) {
  const [what, id, act] = path.split('/');
  if (what === 'info') return { version: window.BLOXRO_STATIC, lan: [], downloads: { player: REL + 'Bloxro-Player-Setup.exe', studio: REL + 'Bloxro-Studio-Setup.exe' } };
  if (!id && method === 'GET') return list();
  const all = read('published');
  if (!id) {
    const game = cleanGame(body.game); if (!game.parts.length) throw new Error('Your game is empty. Add some blocks first!');
    const nid = all[body.id] ? body.id : 'my' + Date.now().toString(36);
    all[nid] = { game, author: body.author, thumb: body.thumb, updated: Date.now() }; write('published', all); return list().find(g => g.id === nid);
  }
  if (act === 'save') { if (method === 'DELETE') { dropSaves('saves', id); return { ok: true }; } const g = fullGame(id); return peekSaves('saves', id).card(cleanGame(g), ME); }
  if (method === 'DELETE') { delete all[id]; dropSaves('saves', id); write('published', all); return { ok: true }; }
  if (act === 'like') bump(id, s => { s.liked = !s.liked; });
  const m = list().find(g => g.id === id); if (!m) throw new Error("That game isn't saved in this browser."); return method === 'GET' ? { ...m, game: fullGame(id) } : m;
}
export const visited = id => bump(id, s => { s.visits = (s.visits || 0) + 1; });
