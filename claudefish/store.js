// What is remembered: games, the profile and a small document for every part of the app. It is kept in the browser at once and in the page's own private
// storage a moment later, so that every device of the player knows it (in the program for the computer: in files on that computer). Nothing may get lost on a slow or broken line: what could not be saved is tried again.
(() => {
const R = globalThis.Rules, LOCAL = 'claudefish', memory = new Map(), refused = new Set();  // what the browser refuses to keep stays readable at least in this visit
const read = (k, d) => { if (memory.has(k)) return memory.get(k) ?? d; try { return JSON.parse(localStorage.getItem(LOCAL + k)) ?? d; } catch { return d; } };
const write = (k, v) => { memory.set(k, v); try { v === null ? localStorage.removeItem(LOCAL + k) : localStorage.setItem(LOCAL + k, JSON.stringify(v)); refused.delete(k); return true; } catch { refused.add(k); return false; } };
const plain = x => JSON.parse(JSON.stringify(x)), copy = x => x && typeof x === 'object' ? structuredClone(x) : x;  // plain leaves out empty fields, which the storage does not take
const isRow = x => !!x && typeof x === 'object' && !Array.isArray(x), rows = x => Object.values(x).every(v => isRow(v) && 'at' in v);
const same = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => same(a[k], b[k])));
const limit = (p, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), ms); Promise.resolve(p).then(x => { clearTimeout(t); ok(x); }, e => { clearTimeout(t); no(e); }); }), tell = (what, e) => console.warn(what, e?.message || e?.code || e);
// In the program for the computer (src/app.cpp) everything is kept in files there. They are asked for in the same way as the page's storage on the web,
// so that the rest is the same. Names are written with small letters, digits, _ and - only: a dot and four hex digits stand for every other character.
const atHome = () => globalThis.CLAUDEFISH_HOME /* said by version.js, which comes after this file */, safe = k => String(k).replace(/[^a-z0-9_-]/g, c => '.' + c.charCodeAt(0).toString(16).padStart(4, '0')), named = n => n.replace(/\.([0-9a-f]{4})/g, (_, x) => String.fromCharCode(parseInt(x, 16)));
// As a plain page inside a website (web/pack_app.py --site) the shelves are in the browser's own database: it has room for every game, and the few megabytes
// that the browser gives a site for small notes stay free for the site itself. A shelf is every key that begins with its name and a stroke.
const atSite = () => globalThis.CLAUDEFISH_SITE; let base = null;
const baseOf = () => base ||= new Promise((ok, no) => { const q = indexedDB.open('claudefish-kept', 1); q.onupgradeneeded = () => q.result.createObjectStore('kept'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('no database')); });
const inBase = async (path, body) => { const db = await baseOf(); return new Promise((ok, no) => { const t = db.transaction('kept', body ? 'readwrite' : 'readonly'), s = t.objectStore('kept'); let out = null;
  if (body) s.put(body, path); else if (path.includes('/')) s.get(path).onsuccess = e => { out = e.target.result ?? null; }; else { const lines = []; s.openCursor(IDBKeyRange.bound(path + '/', path + '/\uffff')).onsuccess = e => { const c = e.target.result; if (c) { lines.push(c.key.slice(path.length + 1) + '\t' + c.value); c.continue(); } else out = lines.join('\n'); }; }
  t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('not kept')); }); };
const wire = async (path, body) => { if (atSite()) return inBase(path, body); const r = await fetch('saved/' + path, {method: body ? 'POST' : 'GET', headers: {'X-Claudefish': '1'}, body, cache: 'no-store'}); if (r.status === 404 && !body) return null; if (!r.ok) throw new Error(`saved/${path}: ${r.status}`); return r.text(); };
const leaf = (shelf, k) => ({get: async () => { const t = await wire(shelf + '/' + safe(k)), d = t === null ? null : JSON.parse(t); return {exists: !!d, data: () => d, metadata: {fromCache: false}}; }, set: async d => { await wire(shelf + '/' + safe(k), JSON.stringify(d)); }});
const shelf = (name, pick = l => l) => ({limit: () => shelf(name, pick), orderBy: () => shelf(name, pick), where: (f, op, v) => shelf(name, l => pick(l).filter(d => d.data()?.[f] > v)),  // always all of them: nothing is too far away here
  get: async () => ({all: true, metadata: {fromCache: false}, docs: pick((await wire(name) || '').split('\n').flatMap(l => { const at = l.indexOf('\t'); if (at < 1) return []; try { const d = JSON.parse(l.slice(at + 1)); return [{id: named(l.slice(0, at)), data: () => d}]; } catch { return []; } }))})});
const shelves = () => ({mine: shelf('docs'), doc: k => leaf('docs', k), games: shelf('games'), game: k => leaf('games', k), positions: shelf('positions')});
const SETTINGS = {sound: true, coords: true, premoves: true, arrows: true, voice: false, depth: 'normal', board: 'green', autoReview: true}, PARTS = ['puzzles', 'drills', 'openings', 'learn', 'bots', 'days', 'awards'];
// 'rapid', 'blitz', 'bullet' or 'untimed', as on chess.com: by the length of a game of 40 moves
const classOf = time => { if (!time || time === 'none') return 'untimed'; const [b, i] = time.split('+').map(Number), t = b + 40 * (i || 0); return t < 180 ? 'bullet' : t < 600 ? 'blitz' : 'rapid'; }, dayOf = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// ---- Only sound records are taken, from the browser and from the storage, so that the app always starts ----
const side = x => isRow(x) && typeof x.name === 'string', sound = g => isRow(g) && typeof g.id === 'string' && side(g.w) && side(g.b) && typeof g.moves === 'string' && typeof g.at === 'string' && (!g.acc || isRow(g.acc) && ['w', 'b'].every(c => g.acc[c] === null || g.acc[c] === undefined || typeof g.acc[c] === 'number')) && (!g.drills || Array.isArray(g.drills) && g.drills.every(isRow));
const legal = moves => { let p = R.fromFen(R.START); return moves.every(u => { const m = typeof u === 'string' && R.fromUci(p, u); if (!m) return false; p = R.play(p, m); return true; }); }, going = n => isRow(n) && !n.over && n.id && 'wb'.includes(n.me || '-') && Array.isArray(n.moves) && typeof n.bot === 'string' && legal(n.moves) ? n : null;
// ---- When two devices have changed the same thing ----
// The profile: every field, setting, rating and skill has the time of its last change (t), the later one wins
const NEST = ['set', 'ratings', 'skills'], fields = p => new Set([...Object.keys(p).filter(k => !['t', 'at', ...NEST].includes(k)), ...NEST.flatMap(g => Object.keys(p[g] || {}).map(k => g + '.' + k)), ...Object.keys(p.t || {})]);
const value = (p, k) => { const [a, b] = k.split('.'); return b ? p[a]?.[b] : p[a]; }, stamp = (p, k) => p.t?.[k] ?? p.at ?? 0;
const tidy = p => Object.fromEntries(Object.entries({...p, at: p.at || 1}).filter(([k, v]) => v !== null && (NEST.includes(k) || k === 't' ? isRow(v) : k === 'name' ? typeof v === 'string' : k === 'rating' ? typeof v === 'number' : true)));  // without anything damaged; a record without a time is older than every change
function merge(p, q) { q = tidy(q); for (const k of fields(q)) if (stamp(q, k) > stamp(p, k)) { const [a, b] = k.split('.'), v = copy(value(q, k)), o = b ? p[a] ||= {} : p; if (v === undefined || v === null) delete o[b || a]; else o[b || a] = v; (p.t ||= {})[k] = stamp(q, k); } return p; }
// A small document: rows that carry a time (at) are taken one by one, the newer one wins; best results keep the higher number; the rest comes from the newer document.
function absorb(here, there) {
  const newer = (there.at || 0) > (here.at || 0);
  for (const [k, b] of Object.entries(there)) { if (k === 'at') continue; const a = here[k];
    if (isRow(a) && isRow(b)) { if (k === 'max' || k === 'rush') for (const [n, v] of Object.entries(b)) a[n] = Math.max(+v || 0, +a[n] || 0); else if (rows(a) && rows(b)) { for (const [n, v] of Object.entries(b)) if (!a[n] || (v.at || 0) > (a[n].at || 0)) a[n] = copy(v); } else if (newer) here[k] = copy(b); }
    else if (newer || a === undefined) here[k] = copy(b); }
  if (newer) here.at = there.at; return here;
}
const Store = {
  games: new Map(), gone: new Map(), parts: new Map(), positions: new Map(), profile: {name: 'You', rating: 1000, skills: {}, ratings: {}, set: {...SETTINGS}, last: {}, t: {}, at: 0}, cloud: null, dirty: new Set(), writes: new Map(), wakers: new Set(), watchers: new Set(), kept: true, failed: 0, last: 0, looked: 0,
  load() {
    const p = read('.profile', null); if (isRow(p)) merge(this.profile, p); this.seen = plain(this.profile);
    const gone = read('.gone', {}); if (isRow(gone)) for (const [id, at] of Object.entries(gone)) this.gone.set(id, at); this.take(read('.games', [])); for (const k of PARTS) { const v = read('.' + k, null); this.parts.set(k, isRow(v) ? v : {}); }
    const own = read('.positions', []); for (const x of Array.isArray(own) ? own : []) if (x?.id && x.fen) this.positions.set(x.id, x);
    addEventListener('storage', e => { const k = (e.key || '').startsWith(LOCAL + '.') ? e.key.slice(LOCAL.length) : ''; if (!k || !e.newValue) return; memory.delete(k); const v = read(k, null); if (k === '.games') this.take(v); else if (k === '.profile' && isRow(v)) { merge(this.profile, v); this.seen = plain(this.profile); } else if (PARTS.includes(k.slice(1)) && isRow(v)) write(k, absorb(this.part(k.slice(1)), v)); else return; this.changed(); });  // another tab of the same browser
    const wake = () => { if (document.hidden) this.now.send(); for (const f of [...this.wakers]) f(); if (!document.hidden && this.looked && Date.now() - this.looked > 60000) this.sync().catch(e => tell('storage:', e)); }; addEventListener('online', wake); document.addEventListener('visibilitychange', wake); this.connect();
  },
  // Takes over games that are new or newer. The objects stay the same, because a screen may be showing them.
  take(list) {
    for (const g of Array.isArray(list) ? list : []) {
      if (g?.gone && typeof g.id === 'string') { if ((g.saved || 0) > (this.gone.get(g.id) || 0)) this.gone.set(g.id, g.saved); if ((this.games.get(g.id)?.saved || 0) <= g.saved) this.games.delete(g.id); continue; }
      if (!sound(g) || (this.gone.get(g.id) || 0) >= (g.saved || 1)) continue; const old = this.games.get(g.id); if (!old) { this.games.set(g.id, copy(g)); continue; } if (old.random && (old.moves !== g.moves || old.start !== g.start)) { if ((g.saved || 0) > (old.saved || 0)) this.games.set(g.id, copy(g)); continue; }  // another try in the same place
      const drills = old.drills || [], newer = (g.saved || 0) > (old.saved || 0); if (newer) Object.assign(old, copy(g), {drills: g.drills || old.drills ? drills : undefined});
      for (const d of g.drills || []) { const mine = drills.find(x => x.ply === d.ply); if (!mine) { if (newer) drills.push({...d}); } else if ((d.at || 0) > (mine.at || 0) || (newer && !d.at && !mine.at)) Object.assign(mine, d); }  // the last try counts
    }
  },
  // Waits a moment to gather changes (−1), or longer after every failure. Coming back to the page, leaving it or a new line ends the waiting.
  rest(n) { return new Promise(ok => { const f = () => { clearTimeout(t); this.wakers.delete(f); ok(); }, t = setTimeout(f, n < 0 ? 1200 : [2, 5, 15, 60][Math.min(n, 3)] * 1000); this.wakers.add(f); }); },
  async connect() {
    if (atSite()) try { await limit(baseOf(), 15000); this.cloud = shelves(); } catch (e) { tell('storage:', e); return; }  // without its database the browser's small notes are all there is
    else if (atHome()?.keeps) this.cloud = shelves(); else if (!globalThis.claude?.use) return;
    for (let n = 0; !this.cloud; n++) {
      try { const db = await limit(claude.use('db'), 65000), user = await limit(claude.use('user'), 65000); if (!db || !user) return; const id = await limit(user.id(), 20000); if (!id) return; const mine = 'data/users/' + id; this.cloud = {mine: db.collection(mine), doc: k => db.doc(mine + '/' + k), games: db.collection(mine + '/lists/games'), game: k => db.doc(mine + '/lists/games/' + k), positions: db.collection(mine + '/lists/positions')}; }
      catch (e) { tell('storage:', e); this.failed++; this.changed(); await this.rest(n); }
    }
    for (const key of this.dirty) this.push(...key.split(' ')); for (let n = 0; ; n++) try { return await this.sync(); } catch (e) { tell('storage:', e); this.failed++; this.changed(); await this.rest(n); }
  },
  // Reads what other devices have saved: the small documents first; the games may take as long as they need
  async sync() {
    const c = this.cloud, first = !this.looked, docs = await limit(c.mine.limit(50).get(), 20000), there = new Map(docs.docs.map(d => [d.id, d.data()])), sure = !docs.metadata?.fromCache;
    const p = there.get('profile'); if (isRow(p)) { merge(this.profile, p); this.seen = plain(this.profile); } write('.profile', this.profile); if (sure && [...fields(this.profile)].some(k => stamp(this.profile, k) > (p ? stamp(p, k) : 0))) this.push('profile');
    for (const k of PARTS) { const d = there.get(k), here = this.part(k); if (isRow(d)) write('.' + k, absorb(here, d)); if (sure && (d ? !same(plain(here), d) : Object.keys(here).length)) this.push('part', k); }
    const mine = read('.now', null), its = there.get('now'); if (isRow(its) && (its.at || 0) > (mine?.at || 0)) write('.now', copy(its)); else if (sure && mine && (mine.at || 0) > (its?.at || 0)) this.push('now'); this.changed();
    if (first) try { const own = await limit(c.positions.limit(500).get(), 60000); for (const d of own.docs) { const x = d.data(); if (x?.fen) this.positions.set(d.id, {...copy(x), id: d.id}); } if (own.docs.length) write('.positions', [...this.positions.values()]); this.changed(); } catch (e) { tell('positions:', e); }
    let snap, full = !this.last; if (!full) try { snap = await limit(c.games.where('saved', '>', this.last - 6e5).limit(300).get(), 60000); } catch { full = true; } if (full) snap = await limit(c.games.orderBy('at', 'desc').limit(300).get(), 120000);
    const list = new Map(snap.docs.map(d => [d.id, d.data()])), oldest = list.size < 300 || snap.all ? '' : [...list.values()].reduce((a, g) => g?.at < a ? g.at : a, '9'); for (const g of list.values()) this.last = Math.max(this.last, g?.saved || 0); this.take([...list.values()]); this.looked = Date.now();
    if (!snap.metadata?.fromCache) { for (const [k, g] of this.games) { const t = list.get(k); if (t ? (g.saved || 0) > (t.saved || 0) : full && g.at >= oldest) this.push('game', k); } for (const k of this.gone.keys()) if (list.has(k) && !list.get(k).gone) this.push('game', k); }
    this.failed = 0; this.keep(); this.changed();
  },
  // One write at a time for every document, always the latest state, and again until it has worked
  push(kind, id = '') {
    const key = kind + ' ' + id; this.dirty.add(key); if (!this.cloud || this.writes.has(key)) return;
    this.writes.set(key, (async () => { for (let n = 0; this.dirty.has(key);) { if (kind !== 'game' && kind !== 'now') await this.rest(-1); this.dirty.delete(key); try { await limit(this.send(kind, id, n), 25000); n = 0; if (this.failed) { this.failed = 0; this.changed(); } } catch (e) { tell('saving:', e); this.dirty.add(key); this.failed++; this.changed(); await this.rest(n++); } } this.writes.delete(key); if (kind === 'game' && ![...this.writes.keys()].some(k => k.startsWith('game '))) this.keep(); })());  // all games are written: the browser's copy goes back to its usual size
  },
  async send(kind, id, n) {
    const c = this.cloud; if (kind === 'now') return c.doc('now').set(plain(read('.now', null) || {over: true, at: Date.now()}));
    const d = kind === 'profile' ? c.doc('profile') : kind === 'part' ? c.doc(id) : c.game(id), t = await d.get(), its = t.exists ? t.data() : null; if (t.metadata?.fromCache && n < 3) throw new Error('only an old copy to be had');  // writing replaces everything: first look at what is really there
    if (kind === 'profile') { if (isRow(its)) { merge(this.profile, its); this.seen = plain(this.profile); write('.profile', this.profile); } return d.set(plain(this.profile)); }
    if (kind === 'part') { const p = this.part(id); if (isRow(its)) write('.' + id, absorb(p, its)); return d.set(plain(p)); }
    if (its) this.take([its]); const g = this.games.get(id); if (g) return d.set(plain(g)); if (its && !its.gone) return d.set({id, at: its.at || '', gone: true, saved: this.gone.get(id) || Date.now()});  // a gravestone, so that no other device brings the game back
  },
  // The browser's own copy: the newest games, and every game that is not yet written to the account or the folder (it would exist nowhere else).
  // Inside a website only a few: the games are in the browser's database there, and this small store is shared with the site, which needs its room.
  keep() { const waits = g => this.dirty.has('game ' + g.id) || this.writes.has('game ' + g.id); let list = (atHome() ? !atHome().keeps : atSite() ? !this.cloud : !globalThis.claude?.use) ? this.sorted(true).slice(0, 300) : this.sorted(true).filter((g, i) => i < (atSite() ? 8 : 80) || waits(g)); const n = list.length; while (list.length && !write('.games', list)) list = list.slice(0, Math.floor(list.length * 0.7)); if (!n) write('.games', []); this.kept = list.length > 0 || !n; write('.gone', Object.fromEntries([...this.gone].slice(-200))); },
  // The newest first. Tries of a random position (g.random, see random.js) are no whole games: they stay out of statistics, history and plans, unless all is true
  sorted(all = false) { return [...this.games.values()].filter(g => all || !g.random).sort((a, b) => b.at < a.at ? -1 : 1); },
  saveGame(g) { if (this.gone.has(g.id)) return; if (atSite() && !this.asked) { this.asked = true; try { navigator.storage?.persist?.().catch(() => {}); } catch { /* an old browser */ } }  // asks the browser not to clear this site's data when room gets short
    g.saved = Date.now(); this.games.set(g.id, g); this.dirty.add('game ' + g.id); this.keep(); this.push('game', g.id); this.changed(); },
  // Many at once, from the player's account elsewhere
  saveGames(list) { const l = list.filter(g => !this.gone.has(g.id)), at = Date.now(); if (!l.length) return; for (const g of l) { g.saved = at; this.games.set(g.id, g); this.dirty.add('game ' + g.id); } this.keep(); for (const g of l) this.push('game', g.id); this.changed(); },
  dropGame(id) { this.gone.set(id, Date.now()); this.games.delete(id); this.keep(); this.push('game', id); this.changed(); },
  saveProfile(change = {}) { const p = Object.assign(this.profile, change), at = Date.now(); p.t ||= {}; for (const k of new Set([...fields(p), ...fields(this.seen)])) if (JSON.stringify(value(p, k)) !== JSON.stringify(value(this.seen, k))) p.t[k] = at; this.seen = plain(p); write('.profile', p); this.push('profile'); },
  // A small document: change what part(k) returns, then savePart(k)
  part(k) { if (!this.parts.has(k)) this.parts.set(k, {}); return this.parts.get(k); }, savePart(k) { const p = this.part(k); p.at = Date.now(); write('.' + k, p); this.push('part', k); this.changed(); },
  // Ratings, one for every speed. Until the first game the player's own number from the settings counts.
  ratingFor(kind) { return Math.round(this.profile.ratings?.[kind]?.r ?? this.profile.rating); },
  rate(kind, foe, score) { const all = this.profile.ratings ||= {}, o = all[kind] || {r: this.profile.rating, n: 0}, k = o.n < 10 ? 40 : 20, r = Math.max(100, o.r + k * (score - 1 / (1 + 10 ** ((foe - o.r) / 400)))), change = Math.round(r) - Math.round(o.r); all[kind] = {r, n: o.n + 1, best: Math.max(o.best || 0, Math.round(r)), was: [...(o.was || []), Math.round(r)].slice(-60), at: Date.now()}; this.saveProfile(); return change; },
  level() { const l = Object.values(this.profile.ratings || {}).filter(x => x.n >= 3); return Math.round(l.length ? l.reduce((a, x) => a + x.r * Math.min(x.n, 30), 0) / l.reduce((a, x) => a + Math.min(x.n, 30), 0) : this.profile.rating); },
  // Every day with a finished game, puzzle, drill or lesson counts for the streak
  active(what, n = 1) { const d = this.part('days'), k = dayOf(), t = (d.d ||= {})[k] ||= {}; t[what] = (t[what] || 0) + n; t.at = Date.now(); const keys = Object.keys(d.d).sort(); for (const old of keys.slice(0, Math.max(0, keys.length - 800))) delete d.d[old]; this.savePart('days'); globalThis.Awards?.check(); },
  today() { return this.part('days').d?.[dayOf()] || {}; },
  streak() { const d = this.part('days').d || {}, t = new Date(); t.setHours(12, 0, 0, 0); if (!d[dayOf(+t)]) t.setDate(t.getDate() - 1); let n = 0; while (d[dayOf(+t)]) { n++; t.setDate(t.getDate() - 1); } return n; },
  set(k, v) { this.profile.set[k] = v; this.saveProfile(); }, get(k) { return this.profile.set[k] ?? SETTINGS[k]; }, changed() { for (const f of [...this.watchers]) f(); },
  // The game in progress: in memory, in the browser (older games make room for it) and every few seconds in the storage
  now: {
    kept: true, timer: 0, get: () => { const n = going(read('.now', null)); return n && !Store.games.has(n.id) ? n : null; },
    set(v) { const n = v ? {...plain(v), at: Date.now()} : {over: true, at: Date.now()}; let ok = write('.now', n), list = Store.sorted(true).slice(0, 80); while (!ok && list.length) { list = list.slice(0, Math.floor(list.length / 2)); try { localStorage.setItem(LOCAL + '.games', JSON.stringify(list)); } catch { /* no room at all */ } ok = write('.now', n); } this.kept = ok; if (!v) { this.timer ||= 1; this.send(); } else this.timer ||= setTimeout(() => this.send(), 6000); },
    send() { if (!this.timer) return; clearTimeout(this.timer); this.timer = 0; Store.push('now'); },
  },
  // What the player has to know: '' when all is well
  trouble() { const local = this.kept && this.now.kept && !refused.size, waits = this.dirty.size > 0 || this.writes.size > 0 || (!!globalThis.claude?.use && !this.cloud); if (this.failed >= 2 && waits) return atHome() ? 'Not saved on this computer yet. Is the Claudefish window still open? Trying again.' : atSite() ? 'Not saved in this browser yet. Trying again.' : local ? 'Not saved in your account yet. Trying again.' : 'Not saved yet. Trying again, please keep this page open.'; return local || this.cloud ? '' : 'Your games and progress can’t be saved here right now. Keep this page open, or copy a game with Share.'; },
};
Object.assign(Store, {classOf, dayOf, SETTINGS}); globalThis.Store = Store;
})();
