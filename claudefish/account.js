// The player's chess.com account: name, picture, ratings and games come from there. Only public pages are read (api.chess.com), so there is no password, and nothing is ever changed there.
(() => {
const R = globalThis.Rules, {h, pic, go, sheet, toast, toggle, screens, page, section, count, myFace, classOf} = globalThis.UI;
const API = 'https://api.chess.com/pub/player/', MOST = 100, SPEEDS = ['rapid', 'blitz', 'bullet'], REST = 10 * 60000, SITE = 'mistakeDrills.cc';  // SITE: where chess.fun, which this app is a part of, keeps the account
const cc = () => { const c = Store.profile.cc; return c && typeof c.user === 'string' ? c : null; }, later = ms => new Promise(ok => setTimeout(ok, ms));
let busy = null, note = '', starting = true;
async function get(url) {
  let r; try { r = await fetch(url, {signal: AbortSignal.timeout?.(20000)}); } catch { throw new Error('net'); } if (r.status === 404 || r.status === 410) throw new Error('404'); if (!r.ok) throw new Error('net'); return r.json();
}
const clean = s => String(s || '').trim().replace(/^@/, '').replace(/^(https?:\/\/)?(www\.)?chess\.com\/member\//i, '').replace(/[/?#].*$/, '').toLowerCase(), good = u => /^[a-z0-9_-]{2,30}$/.test(u);
const REASON = {404: 'chess.com has no player with this name. Check the spelling.', net: 'I can’t reach chess.com right now. Please try again in a moment.'}, told = e => REASON[e.message] || REASON.net;
// The picture is made small and kept with the profile, like a photo of one's own
async function photo(url) {
  if (!/^https:\/\/images\.chesscomfiles\.com\//.test(url || '')) return ''; try { const r = await fetch(url); if (!r.ok) return ''; const img = await createImageBitmap(await r.blob()), n = Math.min(img.width, img.height), c = h('canvas', {width: 160, height: 160}); c.getContext('2d').drawImage(img, (img.width - n) / 2, (img.height - n) / 2, n, n, 0, 0, 160, 160); return c.toDataURL('image/jpeg', 0.85); } catch { return ''; }
}
// The store reads its games a moment after the start. Before that nobody knows which games are there already.
async function ready() { for (let i = 0; i < 60 && !Store.looked; i++) { if (!Store.cloud && i > 24) return; await later(250); } if (Store.cloud && !Store.looked) throw new Error('net'); }
async function connect(name) {
  const u = clean(name); if (!good(u)) return 'That doesn’t look like a chess.com username.'; let p; try { await ready(); p = await get(API + u); } catch (e) { return told(e); }
  const old = Store.profile, before = cc()?.before || {name: old.name, photo: old.photo || '', avatar: old.avatar || '', rating: old.rating, ratings: old.ratings || {}};
  const user = String(p.url || '').split('/').pop() || p.username || u; Store.saveProfile({cc: {user, joined: (p.joined || 0) * 1000, last: 0, at: 0, before}, ccOff: false, name: user.slice(0, 24), handle: user}); await face(p.avatar, true); site(user, p.avatar); return '';
}
async function face(url, first) { const c = cc(), p = Store.profile; if (!c || !url || c.pic === url || (!first && (p.photo || '').length !== c.size)) return; const x = await photo(url); if (x && cc()) Store.saveProfile({photo: x, cc: {...cc(), pic: url, size: x.length}}); }
// chess.fun itself knows the account, too: connected once, it is connected in both
function site(user, avatar) { if (!globalThis.CLAUDEFISH_SITE) return; try { if (!localStorage.getItem(SITE)) localStorage.setItem(SITE, JSON.stringify({user, avatar: avatar || '', r: {}, at: 0})); } catch { /* no room */ } }
const fromSite = () => { if (!globalThis.CLAUDEFISH_SITE) return ''; try { const u = JSON.parse(localStorage.getItem(SITE) || 'null')?.user; return good(clean(u)) ? u : ''; } catch { return ''; } };
// The games played on chess.fun itself. The site notes them down when they end (localStorage: mistakeDrills.games), and here they join the others. "at": when the game ended, "foe": who it was against
function fromFun() {
  if (!globalThis.CLAUDEFISH_SITE) return 0; let l = []; for (const k of ['mistakeDrills.sent', 'mistakeDrills.games']) try { const x = JSON.parse(localStorage.getItem(k) || '[]'); if (Array.isArray(x)) l.push(...x); } catch { /* not readable */ }
  const fresh = [], all = new Set([...Store.games.values()].map(g => g.moves)); for (const x of l) try {
    if (typeof x?.san !== 'string' || x.san.length > 9000) continue; const day = Date.parse(x.at || x.date + 'T12:00:00Z') || 0; if (!day) continue; let sum = 7; for (const c of x.san + x.me) sum = (sum * 31 + c.charCodeAt(0)) >>> 0;
    const link = /^https:\/\/(?:www\.)?chess\.com\/[\w/-]*?(\d+)$/.exec(x.url || ''), id = link ? (/daily/.test(x.url) ? 'cd' : 'cl') + link[1] : 'fs' + (x.at ? day.toString(36) : sum.toString(36)); if (Store.gone.has(id)) continue; const old = Store.games.get(id); if (old && (link || old.san === sum)) continue;
    const g = R.readPgn(x.san); if (g.moves.length < 2) continue; const moves = g.moves.join(' '); if (!x.at && all.has(moves)) continue; const me = x.me === 'w' || x.me === 'b' ? x.me : '', t = /^(?:vs )?(.*?)(?: \((?:level )?(\d{2,4})\))?$/.exec(x.title || ''), foe = x.foe || (/^(bot|coach)-\d+$/.test(x.opp || '') ? x.opp[0] === 'b' ? 'Bot' : 'Coach' : t?.[1]) || 'Opponent';
    const side = c => me === c ? {name: Store.profile.name || 'You', me: true} : me ? {name: String(foe).slice(0, 40), rating: +t?.[2] || undefined} : {name: String(x.names?.[c === 'w' ? 0 : 1] || (c === 'w' ? 'White' : 'Black')).slice(0, 40)};
    fresh.push({id, v: 1, at: new Date(day).toISOString(), w: side('w'), b: side('b'), me, moves, san: sum, time: +x.tc ? `${+x.tc}+0` : undefined, result: ['1-0', '0-1', '1/2-1/2'].includes(x.result) ? x.result : '*', reason: R.ending(g.moves.reduce((p, u) => R.play(p, R.fromUci(p, u)), R.fromFen(R.START))) || '', ...(link ? {url: x.url} : x.at || /^(bot|coach)-\d+$/.test(x.opp || '') ? {} : {pasted: true})});
  } catch (e) { console.warn('a game of the site cannot be read', e); }
  Store.saveGames(fresh); return fresh.length;
}
// One game of the public archive as a game of this app
function record(x, user) {
  const [cut] = R.cutPgn(x.pgn), g = cut && R.readGame(cut); if (!g || g.bad || g.moves.length < 2 || g.start !== R.START && g.start) return null; const me = String(x.white.username).toLowerCase() === user ? 'w' : 'b', r = Tools.recordOf(g, me, x.end_time * 1000);
  r.id = (/daily/.test(x.url) ? 'cd' : 'cl') + String(x.url).split('/').pop().replace(/\W/g, ''); r.cc = true; r.url = x.url; r.w.rating ||= x.white.rating; r.b.rating ||= x.black.rating;
  let p = R.fromFen(R.START), name = ''; for (const u of g.moves.slice(0, 24)) { p = R.play(p, R.fromUci(p, u)); name = Review.bookAt(p)?.name || name; } if (name) r.opening = name; return r;
}
async function games(user, older) {
  const mine = [...Store.games.values()].filter(g => g.cc), oldest = mine.reduce((a, g) => Math.min(a, +new Date(g.at)), Infinity), last = cc().last || 0, list = [], months = (await get(API + user + '/games/archives')).archives || [], fits = x => older ? x.end_time * 1000 < oldest : x.end_time * 1000 > last;
  for (const m of months.slice().reverse()) {
    if (!/^https:\/\/api\.chess\.com\/pub\/player\//.test(m)) continue; const g = /(\d{4})\/(\d\d)$/.exec(m), from = g ? Date.UTC(+g[1], g[2] - 1) : 0, to = g ? Date.UTC(+g[1], +g[2]) : Infinity; if (older ? from > oldest : to < last - 864e5) continue;
    const all = ((await get(m)).games || []).filter(x => x.rules === 'chess' && x.pgn && x.white && x.black && x.end_time && fits(x)).sort((a, b) => b.end_time - a.end_time); list.push(...all); if (list.length >= MOST) break;
  }
  const out = [], have = new Map([...Store.games.values()].map(g => [g.moves, g])); await Review.loadBook().catch(() => {}); let n = 0;
  for (const x of list.slice(0, MOST)) { const r = record(x, user); if (++n % 8 === 0) await later(0); if (!r || Store.games.has(r.id)) continue; const twin = have.get(r.moves); if (twin && twin.w.name.toLowerCase() === r.w.name.toLowerCase() && twin.b.name.toLowerCase() === r.b.name.toLowerCase()) continue; out.push(r); }
  return {fresh: out, newest: list.reduce((a, x) => Math.max(a, x.end_time * 1000), last)};
}
// Ratings are the ones of the account. The curve is drawn from the games.
function ratings(st) {
  const all = {}, mine = Store.sorted().filter(g => g.cc && g[g.me]?.rating).reverse(); let main = 0;
  for (const k of SPEEDS) { const s = st['chess_' + k]; if (!s?.last?.rating) continue; const rec = s.record || {}; all[k] = {r: s.last.rating, n: (rec.win || 0) + (rec.loss || 0) + (rec.draw || 0), best: Math.max(s.best?.rating || 0, s.last.rating), was: mine.filter(g => classOf(g.time) === k).slice(-60).map(g => g[g.me].rating), at: (s.last.date || 0) * 1000}; main ||= s.last.rating; }
  main ||= st.chess_daily?.last?.rating || 0; if (main) Store.saveProfile({ratings: all, rating: main});
}
// Brings everything up to date. Returns how many games are new. older: fetches games from further back instead
function sync({older = false} = {}) {
  if (!cc()) return Promise.resolve(0); if (busy) return busy; Store.changed();
  return busy = (async () => {
    await ready(); const user = cc().user.toLowerCase(), {fresh, newest} = await games(user, older); if (cc()?.user.toLowerCase() !== user) return 0; Store.saveGames(fresh);
    if (!older) { let st = null; try { st = await get(API + user + '/stats'); await face((await get(API + user)).avatar); } catch { /* the games are what matters */ } if (!cc()) return 0; if (st) ratings(st); Store.saveProfile({cc: {...cc(), last: newest, at: Date.now()}}); }
    note = ''; globalThis.Awards?.check(); return fresh.length;
  })().catch(e => { note = told(e); throw e; }).finally(() => { busy = null; Store.changed(); });
}
function leave() { const b = cc()?.before || {}; Store.saveProfile({cc: null, ccOff: true, name: b.name || 'You', photo: b.photo || '', avatar: b.avatar || '', rating: b.rating || 1000, ratings: b.ratings || {}}); Store.changed(); }
async function start() { try { await begin(); } finally { starting = false; Store.changed(); } }
async function begin() {
  try { await ready(); } catch { return; } fromFun(); if (!cc() && !Store.profile.ccOff && fromSite()) { if (await connect(fromSite())) return; } if (cc() && Date.now() - (cc().at || 0) > REST) await sync().catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && cc() && cc().at && Date.now() - cc().at > REST) sync().catch(() => {}); });
// ---- The page ----
const review = () => { const s = Auto.state(); return h('div', {class: 'cc-auto'}, toggle('Review My Games by Itself', !s.on ? 'Your mistakes are found only in games you review.' : !s.left ? `Your ${count(s.total, 'newest game')} ${s.total === 1 ? 'is' : 'are'} reviewed.` : `${s.done} of ${s.total} done. It goes on while the app is open.`, s.on, v => Auto.set(v))); };
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return !t ? 'not yet' : m < 1 ? 'just now' : m < 60 ? `${count(m, 'minute')} ago` : m < 1440 ? `${count(Math.round(m / 60), 'hour')} ago` : UI.when(new Date(t).toISOString()); };
screens.account = root => {
  const body = page(root, {tab: 'more', title: 'Chess.com Account', back: true}); let gone = false, bad = '', wait = false, typed = '';
  async function join(name) { typed = name; wait = true; bad = ''; draw(true); const e = await connect(name); wait = false; if (gone) return; if (e) { bad = e; return draw(true); } draw(true); update(); }
  async function update(older) { try { const n = await sync({older}); if (!gone) toast(n ? `${count(n, 'new game')} added.` : older ? 'There are no older games.' : 'Everything is up to date.'); } catch { /* the page says it */ } if (!gone) draw(true); }
  let mode = null; function draw(force) {
    const c = cc(), now = c ? 'on' : 'off'; if (!force && now === 'off' && mode === 'off') return; mode = now;  // what is being typed stays
    if (!c) {
      const field = h('input', {type: 'text', class: 'cc-name', placeholder: 'chess.com username', value: typed || fromSite(), 'aria-label': 'chess.com username', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', disabled: wait, onkeydown: e => { if (e.key === 'Enter') join(field.value); }});
      return body.replaceChildren(...[Study.talk('Tell me your chess.com username, and this app becomes yours: your name, your picture, your ratings and your games.', 'open'), h('div', {class: 'stack', style: 'margin-top:18px'}, field, bad && h('p', {class: 'note bad', role: 'alert'}, bad), h('button', {class: 'go', disabled: wait, onclick: () => join(field.value)}, wait ? 'Looking You Up…' : 'Connect'), h('p', {class: 'note'}, 'I only read what is public there. No password is needed, and nothing is changed on your account.'))]);
    }
    const mine = Store.sorted().filter(g => g.cc), r = Store.profile.ratings || {};
    body.replaceChildren(...[h('div', {class: 'cc-card'}, h('img', {src: myFace(), alt: ''}), h('div', {class: 'mid'}, h('b', {}, c.user), h('small', {}, busy ? 'Getting your games…' : `Updated ${ago(c.at)}`))), note && !busy && h('p', {class: 'note bad', role: 'status'}, note), UI.ratingTiles(),
      h('div', {class: 'pair', style: 'margin-top:14px'}, h('button', {class: 'plain', disabled: !!busy, onclick: () => update(true)}, 'Older Games'), h('button', {class: 'go', style: 'font-size:17px', disabled: !!busy, onclick: () => update()}, busy ? 'Updating…' : 'Update Now')),
      mine.length > 0 && h('button', {class: 'plain wide-button', style: 'margin-top:12px', onclick: () => go('random')}, pic('dice'), 'Play a Random Position from Them'), mine.length > 0 && globalThis.Auto && review(), section('Your Games', {count: mine.length, link: mine.length > 8 ? ['View All', () => go('games')] : undefined}), mine.length ? h('div', {class: 'history'}, mine.slice(0, 8).map(UI.gameRow)) : h('p', {class: 'note'}, busy ? 'One moment…' : 'No games here yet.'),
      h('button', {class: 'plain wide-button', style: 'margin-top:18px', onclick: () => sheet('Disconnect the Account?', shut => h('div', {class: 'stack'}, h('p', {class: 'note'}, 'Your games stay here. Your name, picture and ratings go back to what they were.'), h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: shut}, 'Keep It'), h('button', {class: 'go', onclick: () => { shut(); typed = ''; leave(); draw(true); }}, 'Disconnect'))))}, 'Disconnect')].filter(Boolean));
  }
  draw(true); const on = () => { if (!gone) draw(); }; Store.watchers.add(on); return () => { gone = true; Store.watchers.delete(on); };
};
// For the home screen: the way to connect, as long as there is no account
const card = () => cc() ? [] : [h('div', {class: 'match-box'}, h('div', {class: 'match'}, h('div', {class: 'thumb checks'}, h('img', {src: myFace(), alt: ''})), h('div', {class: 'mid'}, h('b', {}, 'Make This App Yours'), h('div', {class: 'line'}, 'Your chess.com games, ratings and picture')), h('button', {class: 'go small', onclick: () => go('account')}, 'Connect')))];
// For the page with all games: the account in one line
const line = () => { const c = cc(); return UI.entry(h('img', {src: c ? myFace() : UI.face({}), alt: ''}), c ? c.user : 'Connect Your chess.com Account', () => go('account'), {note: !c ? 'Your games come here by themselves' : busy ? 'Getting your games…' : note || `chess.com, updated ${ago(c.at)}`, end: UI.icon('right')}); };
addEventListener('pageshow', e => { if (e.persisted) fromFun(); });  // back from the site with the browser's own button
globalThis.Account = {line, fromFun, get on() { return !!cc(); }, get busy() { return !!busy; }, get starting() { return starting; }, get: cc, connect, sync, leave, start, card};
})();
