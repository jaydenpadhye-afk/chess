// Random Position: a moment from one of the player's own games. It has to be won without a mistake, with 20 seconds for each move. A position that was failed
// comes back later, until it is won, and Claudefish then answers differently than before, so that nothing can be learned by heart.
(() => {
const R = globalThis.Rules, {h, icon, pic, mark, moveText, sentence, header, go, goBack, sheet, toast, choice, screens, page, section, count, mini, boardPage, toggle, HERO, FULL} = globalThis.UI;
const later = ms => new Promise(ok => setTimeout(ok, ms)), LOSS = {blunder: 0.2, mistake: 0.1, inaccuracy: 0.05}, GROUP = 'random', SLIPS = 3, PIN = '#6fb7ff99', KEEP = 200;
const rows = () => { const l = Store.part('learn'); return l.rand && typeof l.rand === 'object' ? l.rand : l.rand = {}; }, list = () => Object.entries(rows()).map(([id, x]) => ({id, ...x})).filter(x => typeof x.fen === 'string' && R.fromFen(x.fen)).sort((a, b) => b.at - a.at);
const opts = () => { const o = {foe: 'hard', rule: 'mistake', resign: true, secs: 20, ...Store.profile.random}; o.from ||= o.src === 'engines' ? 'engines' : 'mine'; return o; }, setOpt = (k, v) => Store.saveProfile({random: {...opts(), [k]: v}});
const levelOf = foe => foe === 'full' ? FULL : Math.min(2800, Math.max(250, Math.round((Store.level() + ({easy: -250, hard: 250}[foe] || 0)) / 10) * 10));
function put(id, change) { const l = rows(); l[id] = {...l[id], ...change, at: Date.now()}; const keys = Object.keys(l).sort((a, b) => !!(l[a].tries && !l[a].win) - !!(l[b].tries && !l[b].win) || l[a].at - l[b].at);  /* what is still open is forgotten last */ for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) delete l[k]; Store.savePart('learn'); return l[id]; }
// The games to choose from: those of the chess.com account; without one, all of the player's own
const long = g => g.me && !g.start && g.moves.split(' ').length >= 24, own = () => { const l = Store.sorted().filter(long), c = l.filter(g => g.cc); return c.length ? c : l; };
let famous = null; const engines = async () => famous ||= fetch('matches.json').then(r => { if (!r.ok) throw new Error('matches'); return r.json(); }).then(d => d.games.map(g => ({moves: g.m || ''})).filter(g => g.moves.split(' ').length >= 40)).catch(e => { famous = null; throw e; });
// How good a position has to be so that it can be won: the fewer pieces, the more it takes, because an equal endgame cannot be won without help
const least = p => { const men = p.board.filter(Boolean).length; return men >= 18 ? -40 : men >= 11 ? 50 : 130; };
// The moments right before the player's own mistakes, out of the reviewed games. The score comes from the review; What could not be won any more, and what was played here before, stays out.
const checked = new Map();
function slipsOf(g) {
  const tag = g.data.length + ':' + (g.drills || []).length, had = checked.get(g.id); if (had?.tag === tag) return had.list; const out = [];
  try {
    const d = JSON.parse(g.data).looks, us = g.moves.split(' '), at = new Map((g.drills || []).map(s => [s.ply, s])); let p = R.fromFen(g.start || R.START);
    us.forEach((u, ply) => { const s = at.get(ply), v = Array.isArray(d[ply]) ? d[ply][0]?.[0] : undefined, won = typeof v === 'string' && +v.slice(1) > 0; if (s && p.turn === g.me && (won || typeof v === 'number' && v >= least(p))) out.push({fen: R.toFen(p), me: g.me, last: us[ply - 1] || '', cp: won ? 900 : v, tries: 0, was: u, cls: s.cls, game: g.id, ply, vs: g[g.me === 'w' ? 'b' : 'w'].name, res: UI.outcome(g)}); p = R.play(p, R.fromUci(p, u)); });
  } catch (e) { console.warn(e); } checked.set(g.id, {tag, list: out}); return out;
}
const slips = () => { const l = Store.sorted().filter(g => g.me && g.data && g.drills?.length), c = l.filter(g => g.cc), used = new Set(list().map(x => x.fen)); return (c.length ? c : l).flatMap(slipsOf).filter(x => !used.has(x.fen)); };
// The last PLACES tries are kept as games (random: the position's id), so that each has a full Game Review. The oldest one makes room for the next.
const PLACES = 30, played = () => Store.sorted(true).filter(g => g.random);
function keepTry(x, moves, level, won, reason) {
  if (!moves.length) return ''; const have = new Map(played().map(g => [g.id, g])), ids = Array.from({length: PLACES}, (_, i) => 'rt' + i).filter(id => !Store.gone.has(id)), id = ids.find(i => !have.has(i)) || ids.sort((a, b) => have.get(a).at < have.get(b).at ? -1 : 1)[0] || 'rt' + Date.now().toString(36);
  const foe = x.me === 'w' ? 'b' : 'w'; Study.forget(id); Store.saveGame({id, v: 1, random: x.id, vs: x.vs || '', at: new Date().toISOString(), me: x.me, start: x.fen, moves: moves.join(' '), [x.me]: {name: Store.profile.name || 'You', rating: Store.level(), me: true}, [foe]: {name: 'Claudefish', rating: level, bot: 'claudefish'}, result: reason === 'draw' ? '1/2-1/2' : won === (x.me === 'w') ? '1-0' : '0-1', reason, mode: 'random'}); return id;
}
const dice = n => Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 * n);
// Looks for a position in which the player can still win: about equal up to clearly better, and no quick checkmate. alive(): somebody still waits for it
async function draw(src, alive) {
  for (let i = 0; i < 60 && src !== 'engines' && alive() && !own().length && globalThis.Account?.starting; i++) await later(250);  // right after the start the games are still on their way
  if (src === 'slips' || src === 'mine' && !own().length) { const l = slips(); if (l.length) { Engine.load().catch(() => {}); return l[dice(l.length)]; } }  // all done, or nothing reviewed yet: any moment of the player's games
  const mine = src === 'engines' ? [] : own(), games = mine.length ? mine : await engines(), used = new Set(list().map(x => x.fen)); await Engine.load(); let spare = null;
  for (let n = 0; n < 24 && alive(); n++) {
    const g = games[dice(games.length)], us = g.moves.split(' '), me = g.me || (dice(2) ? 'w' : 'b'), first = 10 + (me === 'b' ? 1 : 0), last = us.length - 3, ply = first + 2 * dice(Math.max(1, Math.floor((last - first) / 2) + 1)); if (ply >= us.length) continue;
    let p = R.fromFen(R.START), m = null, ok = true; for (const u of us.slice(0, ply)) { m = R.fromUci(p, u); if (!m) { ok = false; break; } p = R.play(p, m); } const fen = R.toFen(p); if (!ok || p.turn !== me || used.has(fen) || R.legal(p).length < 4 || R.ending(p)) continue;
    const r = await Engine.search({fen, lines: 1, nodes: 60000}, 1, GROUP), l = r.lines[0]; if (!l || l.mate !== undefined) continue; const foe = me === 'w' ? 'b' : 'w', x = {fen, me, last: us[ply - 1], cp: l.cp, tries: 0, ...(mine.length ? {game: g.id, ply, vs: g[foe].name, res: UI.outcome(g)} : {})};
    const need = least(p); if (l.cp >= need && l.cp <= 350) return x; const far = Math.abs(l.cp - 150); if (l.cp > need - 40 && (!spare || far < spare.far)) spare = {far, x};
  }
  return spare?.x || null;
}
const slipOf = x => { const p = x.was && R.fromFen(x.fen), m = p && R.fromUci(p, x.was); return m ? R.san(p, m) : ''; };
// The failed position whose turn it is: after AFTER others, or half a day later. Never two of them in a row, so that there is always something new in between.
const AFTER = 4, doneAt = x => x.done || x.at; function returning() {
  const l = list().filter(x => x.tries || x.win).sort((a, b) => doneAt(b) - doneAt(a)); if (!l.length || l[0].tries > 1 && l.length > 1 && Date.now() - doneAt(l[0]) < 36e5) return null;
  return l.filter((x, i) => !x.win && (i >= AFTER || Date.now() - doneAt(x) > 432e5)).pop() || null;
}
const whence = x => slipOf(x) ? `Against ${x.vs}, move ${R.fromFen(x.fen).full}, you played ${slipOf(x)}. That was a ${x.cls === 'miss' ? 'missed chance' : x.cls}. Find something better, and win!` : x.vs ? `From your game against ${x.vs}, move ${R.fromFen(x.fen).full}${{win: ' (you won)', loss: ' (you lost)', draw: ' (a draw)'}[x.res] || ''}.` : 'From a game between two engines.';
// ---- The page: what to play and what is still open ----
screens.random = root => {
  let gone = false; const foot = h('button', {class: 'go', onclick: () => go('randomplay', {})}, 'New Position'), body = page(root, {tab: 'learn', title: 'Random Position', back: true, right: [['ask', 'How It Works', help]], foot});
  function show() {
    const all = list(), won = all.filter(x => x.win), open = all.filter(x => !x.win && x.tries), o = opts(), n = own().length, left = slips().length, at = body.view.scrollTop;
    const row = x => h('button', {class: 'entry position', onclick: () => go('randomplay', {id: x.id})}, h('span', {class: 'pic-board'}, mini(x.fen, {flip: x.me === 'b', label: 'The position'})), h('span', {class: 'mid'}, h('b', {}, x.vs ? `vs. ${x.vs}` : 'Engine game'), h('small', {}, `Move ${R.fromFen(x.fen).full} · ${x.me === 'w' ? 'White' : 'Black'} · ${count(x.tries, 'try', 'tries')}`)), h('span', {class: 'state'}, h('span', {style: `color:${x.win ? '#81b64c' : '#f0b429'}`}, x.win ? 'Won' : 'Open')));
    body.replaceChildren(...[Study.talk(n || left ? left && (o.from === 'slips' || !n) ? 'You go back to a moment where you went wrong. This time, win it! If you fail, it comes back later.' : 'You get a position from one of your own games. Win it! If you fail, it comes back later.' : 'You get a position from a real game. Win it! If you fail, it comes back later.', 'open'), h('div', {class: 'sums3', style: 'margin-top:16px'}, [[won.length, 'Won'], [won.filter(x => x.tries === 1 && !x.help).length, 'First Try'], [open.length, 'Still Open']].map(([v, t]) => h('div', {}, h('b', {}, v), h('span', {}, t)))),
      open.length > 0 && section('Not Won Yet', {count: open.length}), open.length > 0 && h('div', {class: 'entries'}, open.slice(0, 5).map(row)),
      h('h2', {class: 'h2'}, 'Positions From'), choice('Positions from', [['slips', 'My Mistakes', h('small', {}, left ? `${left} left` : [...checked.values()].some(c => c.list.length) ? 'All replayed' : 'None yet')], ['mine', 'My Games', h('small', {}, n ? count(n, 'game') : 'None yet')], ['engines', 'Engine Games']], o.from === 'engines' || !n && !left ? 'engines' : left && (o.from === 'slips' || !n) ? 'slips' : 'mine', v => { if (v === 'slips' && !slips().length) { show(); return toast(!own().length ? 'Connect your chess.com account first.' : [...checked.values()].some(c => c.list.length) ? 'You have replayed them all. New ones come with your next games.' : 'Your games are not reviewed yet. Open one of them, or leave the app open for a while.'); } if (v === 'mine' && !own().length) { show(); return toast(Account.on ? 'Your games are still on their way.' : 'Connect your chess.com account first.'); } setOpt('from', v); show(); }), !Account.on && h('button', {class: 'plain wide-button', style: 'margin-top:10px', onclick: () => go('account')}, icon('userplus'), 'Connect Your chess.com Account'),
      h('h2', {class: 'h2'}, 'Opponent'), choice('Opponent', [['easy', 'Easier'], ['mine', 'My Level'], ['hard', 'Harder'], ['full', 'Full Power']].map(([k, t]) => [k, t, h('small', {}, k === 'full' ? 'Max' : levelOf(k))]), o.foe, v => setOpt('foe', v)),
      h('h2', {class: 'h2'}, 'You Fail After'), choice('You fail after', [['blunder', 'Blunders', h('small', {}, 'Only those')], ['mistake', 'Mistakes', h('small', {}, `${SLIPS} inaccuracies OK`)], ['inaccuracy', 'Any Slip', h('small', {}, 'None allowed')]], o.rule, v => setOpt('rule', v)), h('div', {style: 'height:10px'}), toggle('Claudefish resigns', 'When you are far ahead. Off: play to checkmate.', o.resign, v => setOpt('resign', v)),
      played().length > 0 && section('Game Reviews', {count: played().length}), played().length > 0 && h('div', {class: 'history'}, played().slice(0, 5).map(UI.gameRow)),
      won.length > 0 && section('Won', {count: won.length}), won.length > 0 && h('div', {class: 'entries'}, won.slice(0, 8).map(row))].filter(Boolean)); body.view.scrollTop = at;
  }
  show(); const state = () => own().length + ':' + slips().length; let was = state(); const on = () => { if (!gone && state() !== was) { was = state(); show(); } }; Store.watchers.add(on); return () => { gone = true; Store.watchers.delete(on); };
};
function help() {
  const line = (p, title, text) => h('div', {class: 'how-row'}, pic(p), h('div', {}, h('b', {}, title), h('p', {}, text)));
  sheet('How It Works', h('div', {class: 'stack how'}, line('dice', 'A Moment From Your Games', '“My Mistakes” takes you back to where you went wrong. “My Games” is any moment in which you can still win.'), line('target', 'Every Move Is Checked', `You have 20 seconds for each move. ${SLIPS} inaccuracies are fine, the next one is not. After a mistake I show you what was wrong with it. The position comes back later, and then I answer differently.`), line('crown', 'Until You Win', 'Checkmate, or Claudefish resigns. A draw is not enough.')));
}
// ---- The game ----
// args: {id} for a position that is known; without it a new one is drawn. args.moves: how far this try has come, so that Back finds it again
screens.randomplay = (root, args = {}) => {
  let gone = false, turn = 0, x = null, start = null, poses = [], keys = [], sans = [], moves = [], mode = 'wait', hint = null, looks = new Map(), ahead = 0, fail = null, waiting = null; const b = boardPage(root, {title: 'Random Position', onMove: m => mine(m), right: [['dots', 'More', more]]}), {board} = b, o = opts(), level = levelOf(o.foe), now = () => poses.at(-1), white = () => x.me === 'w';
  const add = u => { const p = now(), m = R.fromUci(p, u); if (!m) return null; sans.push(R.san(p, m)); moves.push(u); poses.push(R.play(p, m)); keys.push(R.keyOf(now())); return m; }, lastMove = () => moves.length ? R.fromUci(poses.at(-2), moves.at(-1)) : x.last ? {from: R.squareOf(x.last.slice(0, 2)), to: R.squareOf(x.last.slice(2, 4))} : null;
  const note = change => { x = {...x, ...change}; if (!x.over) put(x.id, change); };
  const text = t => h('p', {}, sentence(t, white())), lead = (...t) => h('div', {class: 'line'}, h('i', {class: 'turn ' + x.me}), h('b', {}, ...t));
  // The time for one move. It stands still while the app is out of sight.
  let slips = 0;  // inaccuracies in this try
  let rest = 0, last = 0; const timer = h('span', {class: 'move-time', role: 'timer', 'aria-label': 'Seconds for this move'});
  const showTime = () => { const s = Math.max(0, Math.ceil(rest / 1000)); timer.textContent = `0:${String(s).padStart(2, '0')}`; timer.classList.toggle('low', s <= 5); timer.hidden = mode !== 'mine'; };
  const beat = setInterval(() => { const t = performance.now(), d = t - last; last = t; if (mode !== 'mine' || document.hidden) return; rest -= Math.min(d, 1500); showTime(); if (rest <= 0) late(); }, 200);
  async function late() {
    const my = ++turn, p = now(), prev = lastMove(); mode = 'check'; board.mine = ''; tools(); let card = null; try { const r = await Promise.race([look(p), later(1500)]), l = r?.lines[0]; if (l) card = {p, prev: prev?.piece ? prev : null, best: l.pv[0], line: l.pv.slice(1), lines: r.lines, played: '', k: Review.slope(Store.level()), theme: 'tactic', white: white(), ply: 99}; } catch { /* without the best move, then */ }
    if (gone || my !== turn) return; lose({cls: 'miss', late: true, card, title: 'Out of Time', words: `You have ${o.secs} seconds for each move. Look at checks, captures and threats first.`});
  }
  const facts = () => b.info(h('span', {class: 'nth'}, `Try ${x.tries + (mode === 'lost' || mode === 'won' ? 0 : 1)}`), timer, o.rule === 'mistake' && slips > 0 && h('span', {class: 'slips', 'aria-label': `${slips} of ${SLIPS} inaccuracies`}, mark('inaccuracy'), `${Math.min(slips, SLIPS)}/${SLIPS}`), h('span', {class: 'grow'}), h('span', {class: 'whole'}, mode === 'lost' ? 'Comes back later' : slips && o.rule === 'mistake' ? (level >= FULL ? 'Full power' : `vs. ${level}`) : `Claudefish ${level >= FULL ? 'at full power' : `(${level})`}`));
  function paint(extra = {}) { const l = lastMove(), p = now(); board.show({last: l ? [l.from, l.to] : null, check: R.inCheck(p) ? R.kingOf(p.board, p.turn) : -1, ...extra}); }
  // What the engine thinks about the position in front of the player; worked out while the player thinks
  function look(p) { const k = R.toFen(p); if (!looks.has(k)) { const job = Engine.load().then(() => Engine.search({fen: k, lines: 3, nodes: 150000}, 1, GROUP)); job.catch(() => looks.delete(k)); looks.set(k, job); } return looks.get(k); }
  const tools = () => {
    const review = () => args.over ? b.tool('best', 'Game Review', () => go('report', {id: args.over})) : b.tool('lens', 'Analysis', analyse);
    if (mode === 'lost') return b.tools(fail?.card && b.tool('hint', 'Best Move', best), review(), h('button', {class: 'go', style: 'font-size:17px', onclick: fresh}, 'Next Position')); if (mode === 'won') return b.tools(review(), h('button', {class: 'go', style: 'font-size:17px', onclick: fresh}, 'Next Position'));
    if (mode === 'none') return b.tools(b.go('Try Again', fresh)); b.tools(b.tool('hint', 'Hint', giveHint, mode === 'mine'), b.tool('right', 'Skip', skip, mode === 'mine'));
  };
  const analyse = () => go('analysis', {start: x.fen, moves: moves.slice(), flip: board.flip});
  // ---- A new position, or one from before ----
  async function open() {
    const my = ++turn, was = args.over && Store.games.get(args.over); if (was?.random) return ended(was); delete args.over; if (args.id && rows()[args.id] && R.fromFen(rows()[args.id].fen)) x = {id: args.id, ...rows()[args.id]};
    else {
      mode = 'none'; b.say(Engine.ready ? 'I am looking for a good one…' : 'One moment, Claudefish is loading…', 'smile'); b.tools();
      // The position and its clock come only when Claudefish is there. The first time that is a download of 19 MB, so it says how far it is.
      if (!Engine.ready) { try { await Engine.load(s => { if (!gone && my === turn && s > 0) b.say(s < 1 ? `Claudefish is loading: ${Math.floor(s * 100)}%. After this first time it is saved on this device.` : 'Almost there…', 'smile'); }); } catch (e) { if (gone || my !== turn) return; b.say('Claudefish could not load. Please check your connection.', 'flat'); return b.tools(b.go('Try Again', open)); } if (gone || my !== turn) return; b.say('I am looking for a good one…', 'smile'); }
       const old = returning(); if (old) { args.id = old.id; delete args.moves; x = old; } else { let y = null, bad = ''; try { y = await draw(o.from, () => !gone && my === turn); } catch (e) { if (e?.dropped) return; console.warn(e); bad = 'Claudefish could not load. Please check your connection.'; } if (gone || my !== turn) return;
      if (!y) { b.say(bad || 'I found no position that you can still win. Play a few more games, or choose engine games.', 'flat'); return tools(); } args.id = 'r' + Date.now().toString(36); delete args.moves; x = {id: args.id, ...put(args.id, y)}; }
    }
    start = R.fromFen(x.fen); if (x.win) x = {...x, tries: 0, slip: '', over: true};  /* won before: this time it is only for fun, and the first result stays */ board.turn(x.me === 'b'); begin(args.moves);
  }
  // Back from the review: the try is over, and nothing runs until the player goes on
  function ended(g) {
    x = {tries: 1, ...rows()[g.random], id: g.random, fen: g.start, me: g.me}; start = R.fromFen(g.start); poses = [start]; keys = [R.keyOf(start)]; sans = []; moves = []; for (const u of g.moves.split(' ')) if (!add(u)) break; const win = UI.outcome(g) === 'win'; mode = win ? 'won' : 'lost'; board.turn(g.me === 'b'); board.set(now(), {animate: false}); board.mine = ''; paint(); showTime();
    b.say([h('div', {class: 'line'}, mark(win ? 'great' : 'miss'), h('b', {}, win ? 'You Won This One' : 'This Try Is Over')), h('p', {}, win ? 'Ready for the next position?' : 'The position comes back later. Ready for the next one?')], 'smile'); facts(); tools();
  }
  function begin(old) {
    turn++; Engine.drop(GROUP); looks = new Map(); poses = [start]; keys = [R.keyOf(start)]; sans = []; moves = []; hint = fail = null; ahead = 0; for (const u of Array.isArray(old) ? old : []) if (!add(u)) break; args.moves = moves.slice(); slips = args.slips = moves.length ? args.slips || 0 : 0; board.set(now(), {animate: !old});
    if (!old && x.tries) b.say([lead(`It’s Back: ${white() ? 'White' : 'Black'} to Move`), text(x.slip ? `Last time ${x.slip} was the mistake. Find something better, and win!` : 'You failed this one before. This time, win it!')], 'smile'); else b.say([lead(`${white() ? 'White' : 'Black'} to Move and Win`), text(whence(x))], 'open');
    now().turn === x.me ? yours() : reply();
  }
  function yours() { mode = 'mine'; hint = null; rest = o.secs * 1000; last = performance.now(); showTime(); board.premoves = false; board.mine = x.me; paint(); facts(); tools(); const my = turn; look(now()).then(r => { if (gone || my !== turn || mode !== 'mine') return; const l = r.lines[0]; ahead = l && (l.cp >= 900 || l.mate > 3) ? ahead + 1 : 0; if (o.resign && ahead >= 2) won('Claudefish resigns!'); }).catch(e => { if (!e?.dropped && !gone && my === turn) lostEngine(); }); }
  const lostEngine = () => { mode = 'none'; board.mine = ''; b.say('Claudefish could not load. Please check your connection.', 'flat'); b.tools(b.go('Try Again', () => { looks = new Map(); now().turn === x.me ? yours() : reply(); })); };
  // ---- The player's move and its verdict ----
  async function mine(m) {
    if (mode !== 'mine' || gone) return; const my = ++turn, p = now(), u = R.uci(m), prev = lastMove(); mode = 'check'; board.mine = ''; add(u); args.moves = moves.slice(); board.set(now(), {animate: !board.dropped}); board.dropped = false; paint(); Sound.forMove(p, m, now()); tools();
    const end = R.ending(now(), keys); if (end === 'checkmate') return setTimeout(() => { if (!gone && my === turn) won('Checkmate!'); }, 500); if (end) return lose({cls: 'miss', end: 'draw', title: 'Only a Draw', words: `${{stalemate: 'This is stalemate: the king has no move, but it is not in check.', repetition: 'The same position came three times.', fifty: 'Fifty moves without a capture or a pawn move.', material: 'There are not enough pieces left to win.'}[end]} You need a win.`});
    const slow = setTimeout(() => { if (!gone && my === turn) b.say('Let me check that…'); }, 700); let v, card, loss;
    try {
      const r = await look(p), l = r.lines[0]; card = {p, prev: prev?.piece ? prev : null, best: l.pv[0], line: l.pv.slice(1), lines: r.lines, played: '', k: Review.slope(Store.level()), theme: 'tactic', white: white(), ply: 99}; v = u === l.pv[0] ? null : await Study.judge(card, u); loss = lossOf(v, card.k);
      if (v && Object.values(LOSS).some(t => Math.abs(loss - t) < 0.035)) { const deep = async q => { const e = R.ending(q); if (e) return null; const [a] = (await Engine.search({fen: R.toFen(q), lines: 1, nodes: 500000}, 1, GROUP)).lines, f = {...Review.flip(a), pv: a.pv}; if (f.mate > 0) f.mate++; return f; }, [ref, own1] = await Promise.all([deep(R.play(p, R.fromUci(p, card.best))), deep(now())]); if (ref && own1) { v = {...v, ref, now: own1}; loss = lossOf(v, card.k); } }  // too close to call: a longer look decides
    } catch (e) { clearTimeout(slow); if (gone || my !== turn || e?.dropped) return; moves.pop(); sans.pop(); poses.pop(); keys.pop(); args.moves = moves.slice(); board.set(now()); return lostEngine(); } clearTimeout(slow); if (gone || my !== turn) return;
    const slip = loss >= LOSS.inaccuracy && loss < LOSS.mistake; if (slip) args.slips = ++slips;
    if (loss >= LOSS[o.rule] || slip && o.rule === 'mistake' && slips > SLIPS || v && u === x.was && moves.length === 1 && loss >= LOSS.inaccuracy) return lose({card, u, v, cls: loss >= LOSS.blunder ? 'blunder' : loss >= LOSS.mistake ? 'mistake' : 'inaccuracy'});
    const cls = !v ? 'best' : loss < 0.02 ? 'excellent' : loss < LOSS.inaccuracy ? 'good' : 'inaccuracy'; paint({tint: Icons.COLOUR[cls] + '80', badge: [m.to, Icons.badge(cls)]}); b.say([h('div', {class: 'line'}, mark(cls), h('b', {}, moveText(sans.at(-1), white()), cls === 'best' ? ' is best' : cls === 'inaccuracy' ? ' is a small slip' : ` is ${cls}`)), h('p', {}, cls === 'inaccuracy' ? o.rule !== 'mistake' ? 'There was a better move, but you are still in the game.' : slips < SLIPS ? `There was a better move. ${SLIPS - slips === 1 ? 'One more inaccuracy is' : `${SLIPS - slips} more inaccuracies are`} allowed.` : 'There was a better move. That was your last one: the next inaccuracy ends it.' : 'Go on like this!')], cls === 'inaccuracy' ? 'flat' : 'smile'); reply();
  }
  // How much of the chance to win a move gives away. A longer checkmate is no mistake as long as the win is safe.
  const worth = l => l.mate !== undefined ? (l.mate > 0 ? 900 : -900) : Math.max(-900, Math.min(900, l.cp)), lossOf = (v, k) => !v?.ref || !v.now ? 0 : Math.max(0, Review.chanceOf({cp: worth(v.ref)}, k) - Review.chanceOf({cp: worth(v.now)}, k));
  function lose(f) {
    fail = f; mode = 'lost'; board.mine = ''; args.over = keepTry(x, moves, level, false, f.late ? 'time' : f.end || 'mistake'); const n = moves.length, m = n ? R.fromUci(poses[n - 1], moves[n - 1]) : null, san = sans.at(-1); note({tries: (x.tries || 0) + 1, slip: f.u ? san : '', done: Date.now()}); delete args.id; showTime(); Store.active('random'); args.moves = []; Sound.play('bad'); let words = f.words, arrows = [];
    if (f.card && f.u) { words = Study.fallout(f.card, f.u, f.v).text; if (f.cls === 'inaccuracy' && o.rule === 'mistake' && slips > SLIPS) words = `That was inaccuracy number ${slips}, and ${SLIPS} are allowed. ${words}`; const r = f.v.now?.pv?.[0] && R.fromUci(now(), f.v.now.pv[0]); if (r) arrows = [{from: r.from, to: r.to, colour: '#facb46d9'}]; }
    const l = f.v?.now && !f.v.now.end ? (white() ? f.v.now : Review.flip(f.v.now)) : null; paint(f.late ? {} : {tint: Icons.COLOUR[f.cls] + '80', badge: m ? [m.to, Icons.badge(f.cls)] : null, arrows}); b.say([f.title ? h('div', {class: 'line'}, mark(f.cls), h('b', {}, f.title)) : Study.headline(f.cls, san, white(), Coach.HEAD[f.cls], l && Review.show(l)), text(words)], f.cls === 'blunder' ? 'oh' : 'flat'); facts(); tools();
  }
  // The answer, for those who want it
  function best() { const c = fail?.card; if (!c) return; const m = R.fromUci(c.p, c.best); if (!fail.seen) { fail.seen = true; note({help: true}); } board.set(c.p); board.show({last: c.prev ? [c.prev.from, c.prev.to] : null, arrows: [{from: m.from, to: m.to, colour: '#81b64ccc'}]}); b.say([h('div', {class: 'line'}, mark('best'), h('b', {}, moveText(R.san(c.p, m), white()), ' was the move')), text(Study.merit(c, c.best, {...c.lines[0], pv: c.line}))], 'smile'); }
  const fresh = () => { delete args.over; delete args.id; delete args.moves; x = null; open(); };
  function skip() { if (mode !== 'mine') return; if (x.tries && !x.over) note({done: Date.now()}); Engine.drop(GROUP); fresh(); }
  // ---- Claudefish's move ----
  // Not the answer it gave here in an earlier try, as long as there is another one that is about as good. x.foes: what it has played, by position
  async function answer(p, off) {
    const k = R.toFen(p).split(' ').slice(0, 3).join(' '), had = x.foes?.[k] || [], full = level >= FULL, ask = seed => UI.botMove(HERO, {p, start: x.fen, moves: moves.slice(), level, seed, ms: 1300, group: GROUP}); let u = '';
    if (!full) for (let i = 0; i < 6 && !off(); i++) { const v = await ask(dice(2 ** 31)); u ||= v; if (!had.includes(v)) { u = v; break; } }
    if (!off() && (full || had.includes(u))) { const {lines} = await Engine.search({fen: x.fen, moves: moves.slice(), lines: 4, nodes: full ? 500000 : 120000}, 0, GROUP), v = l => l.mate !== undefined ? (l.mate > 0 ? 9000 : -9000) - l.mate : l.cp, l = lines.filter(a => v(a) >= v(lines[0]) - (full ? 35 : 80)).map(a => a.pv[0]), fresh = l.filter(a => !had.includes(a)); u = fresh.length ? fresh[dice(fresh.length)] : l[dice(l.length)] || u; }
    if (!off() && moves.length <= 16) { const foes = {...x.foes, [k]: [...had.filter(a => a !== u), u].slice(-6)}, keys = Object.keys(foes); for (const old of keys.slice(0, Math.max(0, keys.length - 24))) delete foes[old]; x.foes = foes; if (!x.over) put(x.id, {foes}); } return u;
  }
  async function reply() {
    const my = turn, p = now(), t0 = performance.now(); mode = 'foe'; board.mine = ''; facts(); tools(); let u;
    try { u = await answer(p, () => gone || my !== turn); } catch (e) { if (gone || my !== turn || e?.dropped) return; return lostEngine(); } await later(Math.max(0, 650 - (performance.now() - t0))); if (gone || my !== turn) return;
    const m = add(u); if (!m) return lostEngine(); args.moves = moves.slice(); board.set(now(), {keep: true}); Sound.forMove(p, m, now()); board.voice.textContent = `Claudefish: ${UI.spoken(sans.at(-1))}`; const end = R.ending(now(), keys); if (!end) return yours(); paint(); lose(end === 'checkmate' ? {cls: 'blunder', end: 'checkmate', title: 'Checkmate', words: 'Claudefish has won this one. Try it again!'} : {cls: 'miss', end: 'draw', title: 'Only a Draw', words: 'The game ends in a draw here. You need a win.'});
  }
  async function giveHint() {
    if (mode !== 'mine') return; if (hint) { hint.full = true; return light(); } const my = turn; try { const r = await look(now()); if (gone || my !== turn || mode !== 'mine') return; hint = R.fromUci(now(), r.lines[0].pv[0]); note({help: true}); light(); } catch { toast('No hint right now.'); }
  }
  const light = () => { paint({glow: {[hint.from]: PIN}, arrows: hint.full ? [{from: hint.from, to: hint.to, colour: '#4a9df0d9'}] : []}); b.say([h('div', {class: 'line'}, h('span', {class: 'lamp'}, icon('hint')), h('b', {}, hint.full ? moveText(R.san(now(), hint), white()) : 'Hint')), h('p', {}, hint.full ? 'This is the best move.' : 'This piece should move. Tap Hint again to see where.')]); };
  function won(title) {
    turn++; mode = 'won'; args.over = keepTry(x, moves, level, true, R.ending(now(), keys) === 'checkmate' ? 'checkmate' : 'resign'); showTime(); board.mine = ''; const n = (x.tries || 0) + 1; note({tries: n, win: Date.now(), done: Date.now()}); Store.active('random'); args.moves = []; delete args.id; Sound.play('good'); paint(); const m = Math.ceil(moves.length / 2);
    b.say([h('div', {class: 'line'}, mark('great'), h('b', {}, title)), h('p', {}, `You won ${n === 1 ? 'at the first try' : `at try ${n}`}, ${count(m, 'move')} without a mistake.${n > 3 ? ' You didn’t give up!' : ''}`)], 'open'); facts(); tools();
  }
  function more() {
    sheet('Random Position', shut => { const to = f => () => { shut(); f(); }; return h('div', {class: 'stack'}, h('button', {class: 'plain', onclick: to(() => board.turn(!board.flip))}, icon('flip'), 'Flip Board'), ['lost', 'won'].includes(mode) && moves.length > 0 && h('button', {class: 'plain', onclick: to(analyse)}, icon('lens'), 'Analysis Board'), x?.game && Store.games.has(x.game) && h('button', {class: 'plain', onclick: to(() => go('report', {id: x.game}))}, icon('best'), 'Review the Original Game'), h('button', {class: 'plain', onclick: to(help)}, icon('ask'), 'How It Works'), UI.HOST && h('button', {class: 'plain', onclick: to(UI.exitSite)}, icon('back'), `Exit to ${UI.HOST.name || 'the Site'}`)); });
  }
  board.turn(false); board.set(R.fromFen(R.START), {animate: false}); open(); return () => { gone = true; turn++; clearInterval(beat); Engine.drop(GROUP); Engine.drop('quiz'); b.end(); };
};
// For the home screen and the Learn page
const summary = () => { const l = list(); return {won: l.filter(x => x.win).length, open: l.filter(x => !x.win && x.tries).length, games: own().length, slips: slips().length}; };
function card() { const s = summary(); return h('div', {class: 'match-box'}, h('div', {class: 'match'}, h('div', {class: 'thumb checks'}, pic('dice')), h('div', {class: 'mid'}, h('b', {}, 'Random Position'), h('div', {class: 'line'}, `20 seconds a move, ${SLIPS} inaccuracies allowed`), h('span', {class: 'tag'}, s.open ? `${s.open} still open` : s.won ? `${s.won} won` : s.slips ? 'From your mistakes' : s.games ? 'From your games' : 'New')), h('button', {class: 'go square', 'aria-label': 'Play a random position', onclick: () => go('randomplay', {})}, icon('run')))); }
globalThis.Random = {summary, card, list};
})();
