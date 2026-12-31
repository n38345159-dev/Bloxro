// What a game remembers between visits: one record per player, plus things everybody shares.
// The Room fills it in. Whoever runs the Room (the server, the website, Studio) keeps it safe
// by passing in what it loaded and an onChange that writes it down again.

const MAX_PLAYERS = 20000, MAX_NAMES = 100;
// names come from game makers, so these bags have no built-in keys that a name could clash with
const bag = o => Object.assign(Object.create(null), o && typeof o === 'object' && !Array.isArray(o) ? o : null);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const worth = v => (typeof v === 'boolean' ? v : typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : String(v ?? '').slice(0, 300));
const list = l => (Array.isArray(l) ? l.filter(x => typeof x === 'string').slice(0, 20) : []);

// s = scores, d = other saved values, c = checkpoint's name, t = names of tools, n = player name, at = when
const record = (r = {}) => ({ n: String(r.n ?? '').slice(0, 20), at: Number(r.at) || 0, s: bag(r.s), d: bag(r.d), c: typeof r.c === 'string' ? r.c : null, t: list(r.t) });

export class Saves {
  constructor(data, onChange = () => {}) {
    data = data && typeof data === 'object' ? data : {};
    this.onChange = onChange; this.players = new Map(); this.shared = { v: bag(data.shared?.v), d: bag(data.shared?.d) };
    for (const [k, r] of Object.entries(data.players || {})) if (r && typeof r === 'object') this.players.set(k, record(r));
  }
  toJSON() { return { players: Object.fromEntries(this.players), shared: this.shared }; }
  get(key) { return key ? this.players.get(key) || null : null; }
  // write a player's record down (makes room by forgetting whoever was gone the longest)
  put(key, r) {
    if (!key) return;
    if (!this.players.has(key) && this.players.size >= MAX_PLAYERS) { let old = null; for (const e of this.players) if (!old || e[1].at < old[1].at) old = e; this.players.delete(old[0]); }
    this.players.set(key, r); this.onChange();
  }
  drop(key) { if (this.players.delete(key)) this.onChange(); }
  // best players ever at one score
  top(score, n = 10) {
    const all = []; for (const r of this.players.values()) if (typeof r.s[score] === 'number' && r.s[score] > 0) all.push([r.n || 'Guest', r.s[score]]);
    return all.sort((a, b) => b[1] - a[1]).slice(0, n);
  }
  // for a game's page: how far this player got, and the best players ever
  card(game, key) { const r = this.get(key), l = game.save.filter(k => k.startsWith('stat:')).map(k => k.slice(5)); return { at: r?.at || 0, scores: r ? l.filter(k => own(r.s, k)).map(k => [k, r.s[k]]) : [], best: l.slice(0, 5).map(k => [k, this.top(k)]).filter(b => b[1].length) }; }
}
export const newRecord = () => record();
export function setIn(o, name, v) { if (own(o, name) || Object.keys(o).length < MAX_NAMES) o[name] = worth(v); }
