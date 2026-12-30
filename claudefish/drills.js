// "Your Mistakes": positions from the player's own games, and some for everybody. They come back until the player knows them. How a move is judged and explained: quiz() in study.js.
(() => {
const R = globalThis.Rules, {h, icon, pic, mark, moveText, sentence, header, go, goBack, screens, page, section, rail, mini, boardPage, sheet, count, when, choice} = globalThis.UI, {THEMES, GROUP, MASTER, boxOf} = globalThis.Study;
const SESSION = 10, FRESH = 10, REPEAT = 4, COMMON = 132, PIN = '#6fb7ff99', later = ms => new Promise(ok => setTimeout(ok, ms)), squareOf = s => /^[a-h][1-8]$/.test(s || '') ? R.squareOf(s) : -1, pass = p => ({...p, turn: R.other(p.turn), ep: -1});
// ---- What there is to practice ----
// From three places: 'own' (the player's mistakes from games played elsewhere, Store.positions), 'game' (from games reviewed here, see Study.prepare) and 'common' (positions.json, for everybody).
// An item: {key, kind, theme, row: what is known about it {box, due, n, ok, at}, day: for the order, pos: the stored position, or g and ply: the game}
let common = [], loading = null; const checked = new WeakMap();
const load = () => loading ||= fetch('positions.json').then(r => { if (!r.ok) throw new Error('positions: ' + r.status); return r.json(); }).then(l => { common = l; }).catch(e => { console.warn(e); loading = null; });
const kindOf = theme => THEMES[theme] ? theme : GROUP[theme];
const boxes = () => { const d = Store.part('drills'); return d.box && typeof d.box === 'object' ? d.box : d.box = {}; };
const sound = r => { if (!checked.has(r)) { const p = typeof r.fen === 'string' && R.fromFen(r.fen); checked.set(r, !!p && !!R.fromUci(p, r.best || '') && r.best !== r.played); } return checked.get(r); };
const ofGame = g => g.data && g.me ? (g.drills || []).map(d => ({key: `${g.id}:${d.ply}`, kind: 'game', theme: d.group || GROUP[d.theme] || 'tactic', row: d, day: g.at, g, ply: d.ply})) : [];
function items() {
  const box = boxes(), from = (list, kind) => list.filter(sound).map(r => ({key: r.id, kind, theme: THEMES[r.theme] ? r.theme : 'tactic', row: box[r.id], day: r.date || '', pos: r}));
  return [...from([...Store.positions.values()], 'own'), ...Store.sorted().flatMap(ofGame), ...from(common, 'common')];
}
// With the tries of random positions, too: they are practiced from their own review only
const every = () => [...items(), ...Store.sorted(true).filter(g => g.random).flatMap(ofGame)];
const fresh = x => !x.row || (!x.row.at && !x.row.box), waits = x => !fresh(x) && (x.row.due || 0) <= Date.now(), mine = x => x.kind !== 'common', today = t => UI.dayOf(t) === UI.dayOf();
const STATES = {new: ['New', '#6f6c68'], missed: ['Missed', '#ff7466'], learning: ['Learning', '#f0b429'], mastered: ['Mastered', '#81b64c']}, stateOf = x => fresh(x) ? 'new' : boxOf(x.row) >= MASTER ? 'mastered' : boxOf(x.row) ? 'learning' : 'missed';
// due: what waits today, which is everything that comes back and up to ten new mistakes of one's own. Works at once, also before positions.json is there.
function summary() {
  if (!common.length && Object.keys(boxes()).length) load().then(() => { if (common.length) Store.changed(); });
  const all = items(), started = all.filter(x => mine(x) && x.row?.n === 1 && x.row.at && today(x.row.at)).length;
  return {due: all.filter(waits).length + Math.min(all.filter(x => mine(x) && fresh(x)).length, Math.max(0, FRESH - started)), total: all.length + (common.length ? 0 : COMMON), learned: Object.values(boxes()).filter(r => boxOf(r) >= MASTER).length + all.filter(x => x.g && boxOf(x.row) >= MASTER).length};
}
// Neighbours from different games and about different things, as far as possible without changing the order much
function mix(list) { const rest = list.slice(), out = []; while (rest.length) { const l = out.at(-1), at = l ? rest.slice(0, 8).findIndex(x => x.theme !== l.theme && (!x.g || x.g !== l.g)) : 0; out.push(rest.splice(Math.max(0, at), 1)[0]); } return out; }
const shuffled = l => { const v = k => { let n = 7; for (const c of k) n = (n * 31 + c.charCodeAt(0)) % 9973; return n; }; return l.slice().sort((a, b) => v(a.key) - v(b.key)); };
// The next session: own mistakes that come back, new ones of one's own (the latest first), then the same with the positions for everybody, at last what is not due yet. theme: one of THEMES, or one of Coach.THEME (then exactly these mistakes come first)
function choose({ids, theme, only}) {
  const all = items(); if (ids) return ids.map(k => every().find(x => x.key === k)).filter(Boolean); if (only) return every().filter(x => x.g?.id === only).sort((a, b) => a.ply - b.ply);
  const kind = kindOf(theme), same = x => !!x.g && x.row.theme === theme, l = theme ? all.filter(x => x.theme === kind || same(x)) : all, soon = (a, b) => (a.row.due || 0) - (b.row.due || 0), newest = (a, b) => b.day < a.day ? -1 : b.day > a.day ? 1 : 0, own = l.filter(mine), other = l.filter(x => !mine(x)), rest = x => !fresh(x) && !waits(x);
  const list = [mix(own.filter(waits).sort(soon)), mix(own.filter(fresh).sort(newest)), mix(other.filter(waits).sort(soon)), mix(shuffled(other.filter(fresh))), own.filter(rest).sort(soon), other.filter(rest).sort(soon)].flat();
  return (theme && kind !== theme ? list.sort((a, b) => same(b) - same(a)) : list).slice(0, SESSION);
}
async function cardOf(x) {
  if (x.g) { const rev = await Study.settled(x.g); if (!rev.looks[x.ply]?.lines?.[0]) return null; return {...Study.cardOf(rev, x.ply), theme: x.theme}; }
  const r = x.pos, p = R.fromFen(r.fen), line = (Array.isArray(r.line) ? r.line : (r.line || '').split(' ')).filter(Boolean), last = r.last || '', was = R.unplay(p, last)?.pos || null;  // was: the position before the opponent's last move, if it can be told from the board; then that move is shown
  return {p, was, prev: last.length >= 4 ? {from: squareOf(last.slice(0, 2)), to: squareOf(last.slice(2, 4))} : last ? {from: -1, to: squareOf(last)} : null, best: r.best, line, played: r.played && R.fromUci(p, r.played) ? r.played : '', lines: r.mate ? [{mate: r.mate, pv: [r.best, ...line]}] : undefined, k: Review.slope(Store.level()), theme: x.theme, idea: r.idea, hint: r.hint, spot: squareOf(r.spot), cls: r.kind, common: x.kind === 'common', fine: x.kind === 'common' ? r.good || [] : r.good, near: r.near, white: p.turn === 'w'};
}
function save(x, how, again) { if (x.g) return Study.drilled(x.g, x.ply, how, again); const box = boxes(); Study.score(box[x.key] ||= {box: 0, due: 0, n: 0, ok: 0, at: 0}, how, again); Store.savePart('drills'); Store.active('drill'); }
const inDays = r => { const n = Math.round((new Date(r.due).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return n <= 0 ? 'Again soon' : n === 1 ? 'Back tomorrow' : `Back in ${n} days`; };
const whence = x => x.g ? `From your game against ${x.g[x.g.me === 'w' ? 'b' : 'w'].name}, move ${R.fromFen(x.g.start || R.START).full + ((R.fromFen(x.g.start || R.START).turn === 'b' ? 1 : 0) + x.ply >> 1)}.` : x.kind === 'own' ? 'From one of your games.' : 'A practice position.';
// ---- The session ----
// args: {ids: these positions}, {theme} or {only: id of a game}. args.run keeps where the player is, as plain data: {list: [{key, again}], k, res: {key: how it went at the first look}, ms, open: the solved position that is still on the board, safe: the safety check is done}
screens.drill = (root, args = {}) => {
  let gone = false, task = null, guard = null, card = null, x = null, t0 = 0, moves = 0, seen = ''; const cards = new Map(), b = boardPage(root, {title: 'Your Mistakes', right: [['dots', 'More', more]], onMove: m => task?.move(m), onTap: s => guard ? guard(s) : task?.tap(s)}), {board} = b, big = (text, f, cls = 'go') => h('button', {class: cls, onclick: f, ...(text.length > 6 ? {style: 'font-size:17px'} : {})}, text);
  let run = args.run; const at = () => run.list[run.k], clock = () => { if (t0) run.ms += Math.min(3e5, Date.now() - t0); t0 = 0; }, leave = (...where) => { clock(); go(...where); };
  function facts() {
    const l = run.list, solved = task?.solved, row = solved && x && (x.g ? x.g.drills.find(d => d.ply === x.ply) || x.row : boxes()[x.key] || x.row), state = [run.k, l.length, !!row].join(); if (state === seen) return; seen = state;
    b.info(h('span', {class: 'nth'}, `${Math.min(run.k + 1, l.length)} / ${l.length}`), h('span', {class: 'steps', 'aria-hidden': 'true'}, l.map((e, i) => h('i', {class: i < run.k || (i === run.k && solved) ? e.how || 'skip' : i === run.k ? 'now' : ''}))), row && h('span', {class: 'back'}, icon('clock'), h('span', {}, inDays(row))));
  }
  function buttons() { if (!task) return; const last = run.k >= run.list.length - 1; b.tools(task.tools(b.tool, big, {skip: big('Skip', skip, 'plain'), next: big(last ? 'Finish' : 'Next', next), extra: [card.played && card.played !== task.solved?.u ? b.tool('undo', 'Mistake', () => task.mistake()) : '', x.g ? b.tool('lens', 'Game', () => leave('review', {id: x.g.id, ply: x.ply, from: 'practice'})) : b.tool('lens', 'Analysis', analyze)]})); }
  const analyze = () => leave('analysis', {start: R.toFen(card.p), flip: board.flip});
  function next() { task?.stop(); task = null; run.k++; run.open = null; run.safe = false; show(); }
  function skip() { const e = at(); if (!e.skipped && run.k < run.list.length - 1) { run.list.splice(run.k, 1); run.list.push({...e, skipped: true}); task?.stop(); task = null; run.safe = false; return show(); } e.how = 'skip'; next(); }
  const cached = key => { if (!cards.has(key)) { const it = every().find(i => i.key === key); cards.set(key, it ? cardOf(it).then(c => c && {x: it, card: c}).catch(e => { console.warn(e); return null; }) : Promise.resolve(null)); } return cards.get(key); };
  async function show() {
    const turn = ++moves; guard = null; clock(); if (run.k >= run.list.length) return finish(); const e = at(), got = await cached(e.key); if (gone || turn !== moves) return; if (!got) { run.list.splice(run.k, 1); return show(); }
    ({x, card} = got); board.mine = ''; board.turn(!card.white); board.coords(Store.get('coords')); t0 = Date.now(); const first = !run.open && card.was && !run.safe; if (first) { board.set(card.was, {animate: false}).show({}); b.say([lead(), h('p', {}, '…')]); b.tools(b.tool('hint', 'Hint', null, false), b.tool('best', 'Solution', null, false), big('Skip', skip, 'plain')); facts(); await later(420); if (gone || turn !== moves) return; if (card.prev.piece || R.legal(card.was).some(m => m.from === card.prev.from && m.to === card.prev.to)) Sound.play('move'); }
    if (!run.open && !run.safe && !e.again && !R.inCheck(card.p) && (card.theme === 'checks' || run.k % 4 === 2)) return safety(); start();
    if (run.k + 1 < run.list.length) cached(run.list[run.k + 1].key);
  }
  const lead = () => h('div', {class: 'line'}, h('i', {class: 'turn ' + (card.white ? 'w' : 'b')}), h('b', {}, `${card.white ? 'White' : 'Black'} to Move`));
  function start() {
    guard = null; task = null; const e = at(), item = x, had = e.had; task = Study.quiz({board, say: b.say, card, resume: run.open, had, intro: () => [lead(), h('p', {}, `${whence(item)} ${e.again ? 'You have just seen the answer. Do you still know it?' : 'Find the best move!'}`)], change: () => { if (!task) return; if (!task.solved && (task.tries || task.stage)) e.had = {tries: (had?.tries || 0) + task.tries, stage: Math.max(had?.stage || 0, task.stage)}; buttons(); facts(); },
      done: (how, u) => { clock(); save(item, how, e.again); e.how = how; run.open = {u, how, tries: task.solved.tries}; if (e.again) return; run.res[item.key] ??= how; if (how === 'shown') run.list.splice(Math.min(run.list.length, run.k + 1 + REPEAT), 0, {key: item.key, again: true}); if (run.list[run.k + 1]) cached(run.list[run.k + 1].key).then(n => { if (n && !gone) Study.warm(n.card); }); }}); buttons(); facts();
  }
  // Before the move: from which squares could the opponent give check next turn?
  function safety() {
    const p = pass(card.p), checks = R.legal(p).filter(m => R.inCheck(R.play(p, m))).filter((m, i, l) => l.findIndex(x => x.to === m.to) === i), want = new Set(checks.map(m => m.to)), sel = new Set(), last = card.prev ? [card.prev.from, card.prev.to] : null, turn = moves; const go1 = () => { run.safe = true; start(); };
    const draw = () => { board.mine = ''; board.show({last, glow: Object.fromEntries([...sel].map(s => [s, PIN]))}); b.tools(b.tool('fast', 'Skip', go1), h('span', {class: 'grow'}), big(sel.size ? 'Done' : 'No Checks', check)); };
    board.set(card.p); facts(); b.say([h('div', {class: 'line'}, h('span', {class: 'lamp'}, icon('eye')), h('b', {}, 'Safety Check')), h('p', {}, 'Tap every square your opponent could check you from.')]); guard = s => { if (sel.has(s)) sel.delete(s); else sel.add(s); Sound.play('tick'); draw(); }; draw();
    function check() {
      if (turn !== moves) return; guard = () => {}; const missed = [...want].filter(s => !sel.has(s)), wrong = [...sel].filter(s => !want.has(s)), ok = !missed.length && !wrong.length, sans = checks.map(m => Coach.FOE + R.san(p, m).replace(/#$/, '+')); run.safe = true; Sound.play(ok ? 'good' : 'bad');
      const glow = {}; for (const s of want) glow[s] = sel.has(s) ? '#81b64ccc' : '#f0b429cc'; for (const s of wrong) glow[s] = '#ff746699'; const arrows = checks.slice(0, 6).map(m => ({from: m.from, to: m.to, colour: sel.has(m.to) ? '#81b64ccc' : '#facb46d9'})); board.show({last, glow, arrows});
      const list = sans.length > 4 ? sans.slice(0, 4).join(', ') + ' and more' : sans.length > 1 ? sans.slice(0, -1).join(', ') + ' and ' + sans.at(-1) : sans[0], text = !want.size ? (ok ? 'Your opponent has no check at all next turn.' : 'There is no check at all next turn.') : ok ? `Possible: ${list}.` : [missed.length ? `You missed ${count(missed.length, 'square')}.` : '', wrong.length ? `No check from ${wrong.map(R.nameOf).join(' and ')}.` : '', `Possible: ${list}.`].filter(Boolean).join(' ');
      b.say([h('div', {class: 'line'}, mark(ok ? 'best' : 'inaccuracy'), h('b', {}, ok ? 'Spot on!' : missed.length === want.size && want.size ? 'Look again' : 'Almost')), h('p', {}, sentence(text, card.white))], ok ? 'open' : 'smile'); b.tools(h('button', {class: 'go wide', onclick: start}, 'Find the Move'));
    }
  }
  function more() {
    sheet('This Position', shut => { const to = f => () => { shut(); f(); }; return h('div', {class: 'stack'}, h('button', {class: 'plain', onclick: to(() => board.turn(!board.flip))}, icon('flip'), 'Flip Board'), card && h('button', {class: 'plain', onclick: to(analyze)}, icon('lens'), 'Analysis'),
      card && screens.spar && h('button', {class: 'plain', onclick: to(() => leave('spar', {fen: R.toFen(card.p), me: card.p.turn, level: Store.level(), title: 'Your Mistakes', goal: '', note: `You play ${card.white ? 'White' : 'Black'}. Play it to the end!`}))}, icon('play'), 'Play It Out'), h('button', {class: 'plain', onclick: to(help)}, icon('ask'), 'How It Works')); });
  }
  // ---- The end of the session ----
  function finish() {
    task?.stop(); b.end(); const all = Object.entries(run.res), n = all.length, by = how => all.filter(([, v]) => v === how).length, first = by('first'), part = n ? first / n : 0, hard = all.filter(([, v]) => v === 'hint' || v === 'shown').map(([k]) => k), left = summary().due, mins = Math.max(1, Math.round(run.ms / 6e4)), body = h('div', {class: 'wrap report'});
    const box = (v, text, colour) => h('div', {}, h('b', {style: `color:${colour}`}, v), h('span', {}, text)), again = keys => go('drill', {ids: keys}), words = !n ? 'Nothing was solved this time. Come back when you like!' : part === 1 ? 'Perfect! Every one at the first try.' : part >= 0.7 ? 'Very good! The rest comes back soon, until it sticks.' : part >= 0.4 ? 'Good work! What was hard comes back soon.' : 'These were hard ones. They come back soon, and then you will know them.';
    root.replaceChildren(header('Practice Done', {left: 'close', onLeft: goBack}), h('div', {class: 'scroll'}, body), h('footer', {class: 'foot'}, h('div', {class: 'wrap'}, left > 0 || !n ? [h('button', {class: 'plain', onclick: goBack}, 'Done'), h('button', {class: 'go', style: 'font-size:19px', onclick: () => go('drill', {})}, 'Practice More')] : h('button', {class: 'go', onclick: goBack}, 'Done'))));
    body.append(...[Study.talk(words, part >= 0.7 ? 'open' : 'smile'), n > 0 && h('div', {class: 'result'}, h('div', {class: 'big'}, h('b', {}, first), h('span', {}, `of ${n}`)), h('p', {}, 'Right at the First Try'), h('div', {class: 'steps large'}, run.list.filter(e => !e.again).map(e => h('i', {class: e.how || 'skip'})))),
      n > 0 && h('div', {class: 'sums4'}, box(first, 'First try', '#81b64c'), box(by('clean'), '2 or 3 tries', '#a5c86c'), box(by('hint'), 'With hints', '#f0b429'), box(by('shown'), 'Shown', '#ff7466')), n > 0 && h('p', {class: 'note mid'}, `${count(mins, 'minute')} of practice${left ? ` · ${count(left, 'position')} still ${left === 1 ? 'waits' : 'wait'} today` : ' · Nothing else waits today'}`),
      hard.length > 0 && h('h2', {class: 'section'}, 'To Remember')].filter(Boolean)); const place = h('div', {class: 'recall'}); body.append(place);
    (async () => { for (const key of hard.slice(0, 5)) { const got = await cached(key); if (gone || !got) continue; const {card: c} = got, m = R.fromUci(c.p, c.best); place.append(h('button', {class: 'remember', onclick: () => again([key])}, mini(R.play(c.p, m), {flip: !c.white, look: {last: [m.from, m.to], tint: '#81b64cb3'}, label: 'The solution'}), h('span', {class: 'mid'}, h('span', {class: 'line'}, mark('best'), h('b', {}, moveText(R.san(c.p, m), c.white))), h('span', {class: 'why'}, sentence(c.idea ? Study.whose(c, c.idea) : Study.merit(c, c.best, c.lines?.[0] ? {...c.lines[0], pv: c.line} : null), c.white))))); } })();
    if (hard.length) body.append(h('button', {class: 'plain', style: 'margin:14px 0 4px', onclick: () => again(hard)}, icon('retry'), hard.length === 1 ? 'Practice This One Again' : `Practice These ${hard.length} Again`));
  }
  board.turn(false); b.say('One moment…'); load().then(() => { if (gone) return; if (!run) { const list = choose(args).map(i => ({key: i.key})); run = args.run = {list, k: 0, res: {}, ms: 0, open: null, safe: false}; } if (!run.list.length) return nothing(); show(); });
  function nothing() { board.set(R.fromFen(R.START), {animate: false}); b.info(); b.say(args.only || args.ids ? 'These positions are no longer here.' : 'No positions are waiting. Play and review a game, and your mistakes come here.', 'open'); b.tools(h('button', {class: 'go wide', onclick: () => screens.start && !args.only && !args.ids ? go('start') : goBack()}, args.only || args.ids ? 'Back' : 'Play')); }
  return () => { gone = true; moves++; if (run) clock(); task?.stop(); b.end(); };
};
function help() {
  const line = (p, title, text) => h('div', {class: 'how-row'}, pic(p), h('div', {}, h('b', {}, title), h('p', {}, text)));
  sheet('How It Works', h('div', {class: 'stack how'}, line('target', 'Find the Better Move', 'You see a position where something went wrong. Claudefish checks your move and shows what your opponent would do against it.'), line('bulb', 'Hints in Four Steps', 'First a question, then what to look at, then the piece, then the move. After three wrong tries they come by themselves.'), line('daily', 'Back at the Right Time', 'Right at the first try: the position comes back after 1, 3, 7, 14 and 30 days. If you needed the answer, it comes back at once.'), line('award', 'Mastered', 'After four good days it counts as mastered. It still comes back now and then.')));
}
// ---- The page ----
const picOf = t => t === 'endgame' ? h('img', {src: Pieces.url.wp, alt: ''}) : pic(THEMES[t][1]), numbers = l => { const n = {new: 0, missed: 0, learning: 0, mastered: 0}; for (const x of l) n[stateOf(x)]++; return n; }, share = l => { const n = l.reduce((s, x) => s + (x.row?.n || 0), 0), ok = l.reduce((s, x) => s + (x.row?.ok || 0), 0); return {n, ok, part: n ? ok / n : 0}; };
const stack = n => { const all = Math.max(1, Object.values(n).reduce((a, b) => a + b, 0)); return h('div', {class: 'stackbar', 'aria-hidden': 'true'}, ['mastered', 'learning', 'missed', 'new'].map(k => n[k] > 0 && h('i', {style: `flex:${(n[k] / all).toFixed(4)};background:${STATES[k][1]}`}))); };
// What the list and the small boards show of a position without giving anything away: the move that was played
const wrongOf = x => { const p = x.pos ? R.fromFen(x.pos.fen) : null; return p && x.pos.played ? R.fromUci(p, x.pos.played) : null; };
function thumb(x) {
  let p, m, last = null; if (x.g) { p = R.fromFen(x.g.start || R.START); const l = x.g.moves.split(' '); for (let i = 0; i < x.ply; i++) { const k = R.fromUci(p, l[i]); if (!k) return null; last = [k.from, k.to]; p = R.play(p, k); } m = R.fromUci(p, l[x.ply]); } else { p = R.fromFen(x.pos.fen); m = wrongOf(x); }
  const kind = x.g ? x.row.cls : x.pos.kind, cls = Icons.NAME[kind] ? kind : 'mistake'; return {board: mini(p, {flip: p.turn === 'b', look: {last}, label: `${p.turn === 'w' ? 'White' : 'Black'} to move`}), san: m ? R.san(p, m) : '', white: p.turn === 'w', cls, p};
}
screens.drills = root => {
  const foot = h('button', {class: 'go', onclick: () => go('drill', {})}, 'Practice'), body = page(root, {tab: 'learn', back: true, title: 'Your Mistakes', right: [['ask', 'How It Works', help]], foot}); let gone = false;
  function draw() {
    const all = items(), own = all.filter(mine), rest = all.filter(x => !mine(x)), {due} = summary(), n = numbers(own), m = numbers(rest), themes = Object.keys(THEMES).map(k => ({k, l: all.filter(x => x.theme === k)})).filter(t => t.l.length).map(t => ({...t, ...share(t.l)})), weak = themes.filter(t => t.n >= 6 && t.part < 0.6).sort((a, b) => a.part - b.part)[0];
    foot.textContent = due || !all.some(x => x.row?.at && today(x.row.at)) ? 'Practice' : 'Keep Practicing'; const latest = own.filter(x => stateOf(x) !== 'mastered').sort((a, b) => b.day < a.day ? -1 : b.day > a.day ? 1 : 0).slice(0, 8), words = !own.length && !due ? 'Play and review a game, and your mistakes come here. Until then, practice with positions that are good to know.' : due ? `${count(due, 'position')} ${due === 1 ? 'is' : 'are'} waiting for you today.${weak ? ` Take extra care with ${THEMES[weak.k][0]}.` : ' Find the better move!'}` : 'All done for today! The next ones come back when it is time.';
    const group = (title, l, n) => l.length > 0 && h('div', {class: 'progress-row'}, h('div', {class: 'head'}, h('b', {}, title), h('span', {}, `${n.mastered} of ${l.length} mastered`)), stack(n)), legend = h('div', {class: 'legend'}, Object.entries(STATES).reverse().map(([, [text, colour]]) => h('span', {}, h('i', {style: `background:${colour}`}), text)));
    body.replaceChildren(...[Study.talk(words, due ? 'smile' : 'open'), h('div', {class: 'card drills-card'}, group('From Your Games', own, n), group('Practice Positions', rest, m), legend),
      latest.length > 0 && section('Latest Mistakes', {link: ['View All', () => go('positions')]}), latest.length > 0 && rail(...latest.map(x => { const t = thumb(x); return t && h('button', {class: 'slip', onclick: () => go('drill', {ids: [x.key]})}, t.board, h('span', {class: 'line'}, mark(t.cls), h('b', {}, moveText(t.san, t.white))), h('small', {}, x.g ? when(x.g.at) : x.day ? when(x.day + 'T12:00:00') : THEMES[x.theme][0])); }).filter(Boolean)),
      section('Themes', {right: h('span', {class: 'note'}, 'Right at First Try')}), h('div', {class: 'entries'}, themes.map(t => { const w = t.l.filter(x => waits(x)).length; return h('button', {class: 'entry theme', onclick: () => go('drill', {theme: t.k})}, h('span', {class: 'entry-pic'}, picOf(t.k)), h('span', {class: 'mid'}, h('b', {}, THEMES[t.k][0]), h('small', {}, count(t.l.length, 'position') + (w ? ` · ${w} waiting` : ''))), h('span', {class: 'share' + (t.n ? t.part >= 0.7 ? ' good' : t.part >= 0.4 ? ' half' : ' low' : '')}, t.n ? Math.round(100 * t.part) + '%' : 'New')); })),
      h('button', {class: 'plain', style: 'margin:14px 0 6px', onclick: () => go('positions')}, icon('dots'), 'All Positions')].filter(Boolean));
  }
  draw(); load().then(() => { if (!gone) draw(); }); const on = () => { if (!gone) draw(); }; Store.watchers.add(on); return () => { gone = true; Store.watchers.delete(on); };
};
// ---- All positions, with filters ----
screens.positions = (root, args = {}) => {
  let gone = false, shown = 20; const newest = (a, b) => b.day < a.day ? -1 : b.day > a.day ? 1 : 0; if (!args.from) args.from = items().some(mine) ? 'mine' : 'common'; args.state ||= 'all'; args.theme = kindOf(args.theme) || 'all';
  const foot = h('button', {class: 'go', onclick: () => { const l = pick(); if (l.length) go('drill', {ids: l.slice(0, SESSION).map(x => x.key)}); }}, 'Practice These'), body = page(root, {tab: 'learn', back: true, title: 'All Positions', foot}), head = h('div'), list = h('div', {class: 'entries'}), rest = h('div');
  const fits = (x, state) => (args.theme === 'all' || x.theme === args.theme) && (args.from === 'mine') === mine(x) && (state === 'all' || (state === 'due' ? waits(x) : stateOf(x) === state)), pick = () => { const l = items().filter(x => fits(x, args.state)); return args.state === 'due' ? l.sort((a, b) => a.row.due - b.row.due) : args.from === 'mine' ? l.sort(newest) : l; };
  const themes = () => sheet('Theme', shut => h('div', {class: 'entries'}, [['all', ['All Themes', 'board']], ...Object.entries(THEMES)].map(([k, [text]]) => h('button', {class: 'entry', 'aria-pressed': String(args.theme === k), onclick: () => { shut(); args.theme = k; again(); }}, h('span', {class: 'entry-pic'}, k === 'all' ? pic('board') : picOf(k)), h('span', {class: 'mid'}, h('b', {}, text)), args.theme === k && icon('check')))));
  function fill() {
    const all = items(), l = pick(); foot.disabled = !l.length; foot.textContent = l.length === 1 ? 'Practice This One' : 'Practice These';
    head.replaceChildren(choice('From', [['mine', 'Your Games'], ['common', 'Practice Positions']], args.from, v => { args.from = v; again(); }), choice('State', [['all', 'All'], ['due', 'Waiting'], ...Object.entries(STATES).map(([k, [t]]) => [k, t])].map(([k, t]) => [k, t, h('small', {}, all.filter(x => fits(x, k)).length)]), args.state, v => { args.state = v; again(); }, 'chips counted'), section(args.theme === 'all' ? 'All Themes' : THEMES[args.theme][0], {count: l.length, right: h('button', {class: 'all', onclick: themes}, 'Change', icon('down'))}));
    list.replaceChildren(...l.slice(0, shown).map(x => { const t = thumb(x), s = stateOf(x); return t && h('button', {class: 'entry position', onclick: () => go('drill', {ids: [x.key]})}, h('span', {class: 'pic-board'}, t.board), h('span', {class: 'mid'}, h('b', {class: 'line'}, mark(t.cls), h('span', {}, moveText(t.san, t.white))), h('small', {}, THEMES[x.theme][0]), x.g && h('small', {class: 'dim'}, `vs. ${x.g[x.g.me === 'w' ? 'b' : 'w'].name} · ${when(x.g.at)}`)), h('span', {class: 'state'}, h('span', {style: `color:${s === 'new' ? '#a5a3a0' : STATES[s][1]}`}, STATES[s][0]), s !== 'new' && h('small', {}, waits(x) ? 'Waiting' : inDays(x.row)))); }).filter(Boolean));
    if (!l.length) list.replaceChildren(h('p', {class: 'note empty'}, args.from === 'mine' && args.state === 'all' && args.theme === 'all' ? 'Play and review a game, and your mistakes come here.' : 'Nothing here right now.')); rest.replaceChildren(...(l.length > shown ? [h('button', {class: 'plain', style: 'margin:12px 0 4px', onclick: () => { shown += 20; fill(); }}, `Show More (${l.length - shown})`)] : []));
    const on = head.querySelector('.chips [aria-pressed=true]'), row = on?.parentNode; if (row) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }
  const again = () => { shown = 20; fill(); }; body.append(head, list, rest); fill(); load().then(() => { if (!gone) fill(); }); const on = () => { if (!gone) fill(); }; Store.watchers.add(on); return () => { gone = true; Store.watchers.delete(on); };
};
globalThis.Drills = {summary, items, load, stateOf};
})();
