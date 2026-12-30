// Random Position: a moment from one of the player's own games. It has to be won without a mistake; after every mistake it starts again from the beginning.
(() => {
const R = globalThis.Rules, {h, icon, pic, mark, moveText, sentence, header, go, goBack, sheet, toast, choice, screens, page, section, count, mini, boardPage, toggle, HERO, FULL} = globalThis.UI;
const later = ms => new Promise(ok => setTimeout(ok, ms)), LOSS = {blunder: 0.2, mistake: 0.1, inaccuracy: 0.05}, GROUP = 'random', PIN = '#6fb7ff99', KEEP = 200;
const rows = () => { const l = Store.part('learn'); return l.rand && typeof l.rand === 'object' ? l.rand : l.rand = {}; }, list = () => Object.entries(rows()).map(([id, x]) => ({id, ...x})).filter(x => typeof x.fen === 'string' && R.fromFen(x.fen)).sort((a, b) => b.at - a.at);
const opts = () => ({src: 'mine', foe: 'mine', strict: 'mistake', resign: true, ...Store.profile.random}), setOpt = (k, v) => Store.saveProfile({random: {...opts(), [k]: v}});
const levelOf = foe => foe === 'full' ? FULL : Math.min(2800, Math.max(250, Math.round((Store.level() + ({easy: -250, hard: 250}[foe] || 0)) / 10) * 10));
function put(id, change) { const l = rows(); l[id] = {...l[id], ...change, at: Date.now()}; const keys = Object.keys(l).sort((a, b) => l[a].at - l[b].at); for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) delete l[k]; Store.savePart('learn'); return l[id]; }
// The games to choose from: those of the chess.com account; without one, all of the player's own
const long = g => g.me && !g.start && g.moves.split(' ').length >= 24, own = () => { const l = Store.sorted().filter(long), c = l.filter(g => g.cc); return c.length ? c : l; };
let famous = null; const engines = async () => famous ||= fetch('matches.json').then(r => { if (!r.ok) throw new Error('matches'); return r.json(); }).then(d => d.games.map(g => ({moves: g.m || ''})).filter(g => g.moves.split(' ').length >= 40)).catch(e => { famous = null; throw e; });
const dice = n => Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 * n);
// Looks for a position in which the player can still win: about equal up to clearly better, and no quick checkmate. alive(): somebody still waits for it
async function draw(src, alive) {
  const mine = src === 'mine' ? own() : [], games = mine.length ? mine : await engines(), used = new Set(list().map(x => x.fen)); await Engine.load(); let spare = null;
  for (let n = 0; n < 24 && alive(); n++) {
    const g = games[dice(games.length)], us = g.moves.split(' '), me = g.me || (dice(2) ? 'w' : 'b'), first = 10 + (me === 'b' ? 1 : 0), last = us.length - 3, ply = first + 2 * dice(Math.max(1, Math.floor((last - first) / 2) + 1)); if (ply >= us.length) continue;
    let p = R.fromFen(R.START), m = null, ok = true; for (const u of us.slice(0, ply)) { m = R.fromUci(p, u); if (!m) { ok = false; break; } p = R.play(p, m); } const fen = R.toFen(p); if (!ok || p.turn !== me || used.has(fen) || R.legal(p).length < 4 || R.ending(p)) continue;
    const r = await Engine.search({fen, lines: 1, nodes: 60000}, 1, GROUP), l = r.lines[0]; if (!l || l.mate !== undefined) continue; const foe = me === 'w' ? 'b' : 'w', x = {fen, me, last: us[ply - 1], cp: l.cp, tries: 0, ...(mine.length ? {game: g.id, ply, vs: g[foe].name, res: UI.outcome(g)} : {})};
    const men = p.board.filter(Boolean).length, least = men >= 18 ? -40 : men >= 11 ? 50 : 130;  // the fewer pieces, the more it takes: an equal endgame cannot be won without help
    if (l.cp >= least && l.cp <= 350) return x; const far = Math.abs(l.cp - 150); if (l.cp > least - 40 && (!spare || far < spare.far)) spare = {far, x};
  }
  return spare?.x || null;
}
const whence = x => x.vs ? `From your game against ${x.vs}, move ${R.fromFen(x.fen).full}${{win: ' (you won)', loss: ' (you lost)', draw: ' (a draw)'}[x.res] || ''}.` : 'From a game between two engines.';
// ---- The page: what to play and what is still open ----
screens.random = root => {
  let gone = false; const foot = h('button', {class: 'go', onclick: () => go('randomplay', {})}, 'New Position'), body = page(root, {tab: 'learn', title: 'Random Position', back: true, right: [['ask', 'How It Works', help]], foot});
  function show() {
    const all = list(), won = all.filter(x => x.win), open = all.filter(x => !x.win && x.tries), o = opts(), n = own().length, at = body.view.scrollTop;
    const row = x => h('button', {class: 'entry position', onclick: () => go('randomplay', {id: x.id})}, h('span', {class: 'pic-board'}, mini(x.fen, {flip: x.me === 'b', label: 'The position'})), h('span', {class: 'mid'}, h('b', {}, x.vs ? `vs. ${x.vs}` : 'Engine game'), h('small', {}, `Move ${R.fromFen(x.fen).full} · ${x.me === 'w' ? 'White' : 'Black'} · ${count(x.tries, 'try', 'tries')}`)), h('span', {class: 'state'}, h('span', {style: `color:${x.win ? '#81b64c' : '#f0b429'}`}, x.win ? 'Won' : 'Open')));
    body.replaceChildren(...[Study.talk(n ? 'You get a position from one of your own games. Win it! One mistake, and you start over.' : 'You get a position from a real game. Win it! One mistake, and you start over.', 'open'), h('div', {class: 'sums3', style: 'margin-top:16px'}, [[won.length, 'Won'], [won.filter(x => x.tries === 1 && !x.help).length, 'First Try'], [open.length, 'Still Open']].map(([v, t]) => h('div', {}, h('b', {}, v), h('span', {}, t)))),
      open.length > 0 && section('Not Won Yet', {count: open.length}), open.length > 0 && h('div', {class: 'entries'}, open.slice(0, 5).map(row)),
      h('h2', {class: 'h2'}, 'Positions From'), choice('Positions from', [['mine', 'My Games', h('small', {}, n ? count(n, 'game') : 'None yet')], ['engines', 'Engine Games']], n ? o.src : 'engines', v => { if (v === 'mine' && !own().length) { show(); return toast(Account.on ? 'Your games are still on their way.' : 'Connect your chess.com account first.'); } setOpt('src', v); }), !Account.on && h('button', {class: 'plain wide-button', style: 'margin-top:10px', onclick: () => go('account')}, icon('userplus'), 'Connect Your chess.com Account'),
      h('h2', {class: 'h2'}, 'Opponent'), choice('Opponent', [['easy', 'Easier'], ['mine', 'My Level'], ['hard', 'Harder'], ['full', 'Full Power']].map(([k, t]) => [k, t, h('small', {}, k === 'full' ? 'Max' : levelOf(k))]), o.foe, v => setOpt('foe', v)),
      h('h2', {class: 'h2'}, 'Start Over After'), choice('Start over after', [['blunder', 'Blunders'], ['mistake', 'Mistakes'], ['inaccuracy', 'Any Slip']], o.strict, v => setOpt('strict', v)), h('div', {style: 'height:10px'}), toggle('Claudefish resigns', 'When you are far ahead. Off: play to checkmate.', o.resign, v => setOpt('resign', v)),
      won.length > 0 && section('Won', {count: won.length}), won.length > 0 && h('div', {class: 'entries'}, won.slice(0, 8).map(row))].filter(Boolean)); body.view.scrollTop = at;
  }
  show(); let was = own().length; const on = () => { if (!gone && own().length !== was) { was = own().length; show(); } }; Store.watchers.add(on); return () => { gone = true; Store.watchers.delete(on); };
};
function help() {
  const line = (p, title, text) => h('div', {class: 'how-row'}, pic(p), h('div', {}, h('b', {}, title), h('p', {}, text)));
  sheet('How It Works', h('div', {class: 'stack how'}, line('dice', 'A Moment From Your Games', 'I pick a position in which you can still win: about equal, or you are better.'), line('target', 'Every Move Is Checked', 'After a mistake I show you what was wrong with it. Then it starts again from the first move.'), line('crown', 'Until You Win', 'Checkmate, or Claudefish resigns. A draw is not enough.')));
}
// ---- The game ----
// args: {id} for a position that is known; without it a new one is drawn. args.moves: how far this try has come, so that Back finds it again
screens.randomplay = (root, args = {}) => {
  let gone = false, turn = 0, x = null, start = null, poses = [], keys = [], sans = [], moves = [], mode = 'wait', hint = null, looks = new Map(), ahead = 0, fail = null, waiting = null; const b = boardPage(root, {title: 'Random Position', onMove: m => mine(m), right: [['dots', 'More', more]]}), {board} = b, o = opts(), level = levelOf(o.foe), now = () => poses.at(-1), white = () => x.me === 'w';
  const add = u => { const p = now(), m = R.fromUci(p, u); if (!m) return null; sans.push(R.san(p, m)); moves.push(u); poses.push(R.play(p, m)); keys.push(R.keyOf(now())); return m; }, lastMove = () => moves.length ? R.fromUci(poses.at(-2), moves.at(-1)) : x.last ? {from: R.squareOf(x.last.slice(0, 2)), to: R.squareOf(x.last.slice(2, 4))} : null;
  const note = change => { x = {...x, ...change}; if (!x.over) put(x.id, change); };
  const text = t => h('p', {}, sentence(t, white())), lead = (...t) => h('div', {class: 'line'}, h('i', {class: 'turn ' + x.me}), h('b', {}, ...t));
  const facts = () => b.info(h('span', {class: 'nth'}, `Try ${x.tries + (mode === 'lost' || mode === 'won' ? 0 : 1)}`), h('span', {class: 'grow'}), h('span', {}, `Claudefish ${level >= FULL ? 'at full power' : `(${level})`}`));
  function paint(extra = {}) { const l = lastMove(), p = now(); board.show({last: l ? [l.from, l.to] : null, check: R.inCheck(p) ? R.kingOf(p.board, p.turn) : -1, ...extra}); }
  // What the engine thinks about the position in front of the player; worked out while the player thinks
  function look(p) { const k = R.toFen(p); if (!looks.has(k)) { const job = Engine.load().then(() => Engine.search({fen: k, lines: 3, nodes: 150000}, 1, GROUP)); job.catch(() => looks.delete(k)); looks.set(k, job); } return looks.get(k); }
  const tools = () => {
    if (mode === 'lost') return b.tools(b.tool('best', 'Best Move', best, !!fail?.card), b.tool('lens', 'Analysis', analyse), b.go('Start Over', again)); if (mode === 'won') return b.tools(b.tool('lens', 'Analysis', analyse), h('button', {class: 'go', style: 'font-size:17px', onclick: fresh}, 'Next Position'));
    if (mode === 'none') return b.tools(b.go('Try Again', fresh)); b.tools(b.tool('retry', 'Restart', () => begin(), moves.length > 0), b.tool('hint', 'Hint', giveHint, mode === 'mine'), b.tool('right', 'Skip', skip, mode === 'mine'));
  };
  const analyse = () => go('analysis', {start: x.fen, moves: moves.slice(), flip: board.flip});
  // ---- A new position, or one from before ----
  async function open() {
    const my = ++turn; if (args.id && rows()[args.id] && R.fromFen(rows()[args.id].fen)) x = {id: args.id, ...rows()[args.id]};
    else {
      mode = 'none'; b.say(Engine.ready ? 'I am looking for a good one…' : 'One moment, Claudefish is loading…', 'smile'); b.tools(); let y = null, bad = ''; try { y = await draw(o.src, () => !gone && my === turn); } catch (e) { if (e?.dropped) return; console.warn(e); bad = 'Claudefish could not load. Please check your connection.'; } if (gone || my !== turn) return;
      if (!y) { b.say(bad || 'I found no position that you can still win. Play a few more games, or choose engine games.', 'flat'); return tools(); } args.id = 'r' + Date.now().toString(36); delete args.moves; x = {id: args.id, ...put(args.id, y)};
    }
    start = R.fromFen(x.fen); if (x.win) x = {...x, tries: 0, slip: '', over: true};  /* won before: this time it is only for fun, and the first result stays */ board.turn(x.me === 'b'); begin(args.moves);
  }
  function begin(old) {
    turn++; Engine.drop(GROUP); looks = new Map(); poses = [start]; keys = [R.keyOf(start)]; sans = []; moves = []; hint = fail = null; ahead = 0; for (const u of Array.isArray(old) ? old : []) if (!add(u)) break; args.moves = moves.slice(); board.set(now(), {animate: !old});
    if (!old && x.tries) b.say([lead(`Try ${x.tries + 1}`), text(x.slip ? `Last time ${x.slip} was the mistake. Find something better!` : 'Once more from the start. You can win this!')], 'smile'); else b.say([lead(`${white() ? 'White' : 'Black'} to Move and Win`), h('p', {}, whence(x))], 'open');
    now().turn === x.me ? yours() : reply();
  }
  function yours() { mode = 'mine'; hint = null; board.premoves = false; board.mine = x.me; paint(); facts(); tools(); const my = turn; look(now()).then(r => { if (gone || my !== turn || mode !== 'mine') return; const l = r.lines[0]; ahead = l && (l.cp >= 900 || l.mate > 3) ? ahead + 1 : 0; if (o.resign && ahead >= 2) won('Claudefish resigns!'); }).catch(e => { if (!e?.dropped && !gone && my === turn) lostEngine(); }); }
  const lostEngine = () => { mode = 'none'; board.mine = ''; b.say('Claudefish could not load. Please check your connection.', 'flat'); b.tools(b.go('Try Again', () => { looks = new Map(); now().turn === x.me ? yours() : reply(); })); };
  // ---- The player's move and its verdict ----
  async function mine(m) {
    if (mode !== 'mine' || gone) return; const my = ++turn, p = now(), u = R.uci(m), prev = lastMove(); mode = 'check'; board.mine = ''; add(u); args.moves = moves.slice(); board.set(now(), {animate: !board.dropped}); board.dropped = false; paint(); Sound.forMove(p, m, now()); tools();
    const end = R.ending(now(), keys); if (end === 'checkmate') return setTimeout(() => { if (!gone && my === turn) won('Checkmate!'); }, 500); if (end) return lose({cls: 'miss', title: 'Only a Draw', words: `${{stalemate: 'This is stalemate: the king has no move, but it is not in check.', repetition: 'The same position came three times.', fifty: 'Fifty moves without a capture or a pawn move.', material: 'There are not enough pieces left to win.'}[end]} You need a win.`});
    const slow = setTimeout(() => { if (!gone && my === turn) b.say('Let me check that…'); }, 700); let v, card, loss;
    try {
      const r = await look(p), l = r.lines[0]; card = {p, prev: prev?.piece ? prev : null, best: l.pv[0], line: l.pv.slice(1), lines: r.lines, played: '', k: Review.slope(Store.level()), theme: 'tactic', white: white(), ply: 99}; v = u === l.pv[0] ? null : await Study.judge(card, u); loss = lossOf(v, card.k);
      if (v && Object.values(LOSS).some(t => Math.abs(loss - t) < 0.035)) { const deep = async q => { const e = R.ending(q); if (e) return null; const [a] = (await Engine.search({fen: R.toFen(q), lines: 1, nodes: 500000}, 1, GROUP)).lines, f = {...Review.flip(a), pv: a.pv}; if (f.mate > 0) f.mate++; return f; }, [ref, own1] = await Promise.all([deep(R.play(p, R.fromUci(p, card.best))), deep(now())]); if (ref && own1) { v = {...v, ref, now: own1}; loss = lossOf(v, card.k); } }  // too close to call: a longer look decides
    } catch (e) { clearTimeout(slow); if (gone || my !== turn || e?.dropped) return; moves.pop(); sans.pop(); poses.pop(); keys.pop(); args.moves = moves.slice(); board.set(now()); return lostEngine(); } clearTimeout(slow); if (gone || my !== turn) return;
    if (loss >= LOSS[o.strict]) return lose({card, u, v, cls: loss >= LOSS.blunder ? 'blunder' : loss >= LOSS.mistake ? 'mistake' : 'inaccuracy'});
    const cls = !v ? 'best' : loss < 0.02 ? 'excellent' : loss < LOSS.inaccuracy ? 'good' : 'inaccuracy'; paint({tint: Icons.COLOUR[cls] + '80', badge: [m.to, Icons.badge(cls)]}); b.say([h('div', {class: 'line'}, mark(cls), h('b', {}, moveText(sans.at(-1), white()), cls === 'best' ? ' is best' : cls === 'inaccuracy' ? ' is a small slip' : ` is ${cls}`)), h('p', {}, cls === 'inaccuracy' ? 'There was a better move, but you are still in the game.' : 'Go on like this!')], cls === 'inaccuracy' ? 'flat' : 'smile'); reply();
  }
  // How much of the chance to win a move gives away. A longer checkmate is no mistake as long as the win is safe.
  const worth = l => l.mate !== undefined ? (l.mate > 0 ? 900 : -900) : Math.max(-900, Math.min(900, l.cp)), lossOf = (v, k) => !v?.ref || !v.now ? 0 : Math.max(0, Review.chanceOf({cp: worth(v.ref)}, k) - Review.chanceOf({cp: worth(v.now)}, k));
  function lose(f) {
    fail = f; mode = 'lost'; board.mine = ''; const n = moves.length, m = n ? R.fromUci(poses[n - 1], moves[n - 1]) : null, san = sans.at(-1); note({tries: (x.tries || 0) + 1, slip: f.u ? san : ''}); Store.active('random'); args.moves = []; Sound.play('bad'); let words = f.words, arrows = [];
    if (f.card) { words = Study.fallout(f.card, f.u, f.v).text; const r = f.v.now?.pv?.[0] && R.fromUci(now(), f.v.now.pv[0]); if (r) arrows = [{from: r.from, to: r.to, colour: '#facb46d9'}]; }
    const l = f.v?.now && !f.v.now.end ? (white() ? f.v.now : Review.flip(f.v.now)) : null; paint({tint: Icons.COLOUR[f.cls] + '80', badge: m ? [m.to, Icons.badge(f.cls)] : null, arrows}); b.say([f.title ? h('div', {class: 'line'}, mark(f.cls), h('b', {}, f.title)) : Study.headline(f.cls, san, white(), Coach.HEAD[f.cls], l && Review.show(l)), text(words)], f.cls === 'blunder' ? 'oh' : 'flat'); facts(); tools();
  }
  // The answer, for those who want it
  function best() { const c = fail?.card; if (!c) return; const m = R.fromUci(c.p, c.best); if (!fail.seen) { fail.seen = true; note({help: true}); } board.set(c.p); board.show({last: c.prev ? [c.prev.from, c.prev.to] : null, arrows: [{from: m.from, to: m.to, colour: '#81b64ccc'}]}); b.say([h('div', {class: 'line'}, mark('best'), h('b', {}, moveText(R.san(c.p, m), white()), ' was the move')), text(Study.merit(c, c.best, {...c.lines[0], pv: c.line}))], 'smile'); }
  const again = () => begin(), fresh = () => { delete args.id; delete args.moves; x = null; open(); };
  function skip() { if (mode !== 'mine') return; Engine.drop(GROUP); fresh(); }
  // ---- Claudefish's move ----
  async function reply() {
    const my = turn, p = now(), t0 = performance.now(); mode = 'foe'; board.mine = ''; facts(); tools(); let u;
    try { u = await UI.botMove(HERO, {p, start: x.fen, moves: moves.slice(), level, seed: 7, ms: 1300, group: GROUP}); } catch (e) { if (gone || my !== turn || e?.dropped) return; return lostEngine(); } await later(Math.max(0, 650 - (performance.now() - t0))); if (gone || my !== turn) return;
    const m = add(u); if (!m) return lostEngine(); args.moves = moves.slice(); board.set(now(), {keep: true}); Sound.forMove(p, m, now()); board.voice.textContent = `Claudefish: ${UI.spoken(sans.at(-1))}`; const end = R.ending(now(), keys); if (!end) return yours(); paint(); lose(end === 'checkmate' ? {cls: 'blunder', title: 'Checkmate', words: 'Claudefish has won this one. Try it again!'} : {cls: 'miss', title: 'Only a Draw', words: 'The game ends in a draw here. You need a win.'});
  }
  async function giveHint() {
    if (mode !== 'mine') return; if (hint) { hint.full = true; return light(); } const my = turn; try { const r = await look(now()); if (gone || my !== turn || mode !== 'mine') return; hint = R.fromUci(now(), r.lines[0].pv[0]); note({help: true}); light(); } catch { toast('No hint right now.'); }
  }
  const light = () => { paint({glow: {[hint.from]: PIN}, arrows: hint.full ? [{from: hint.from, to: hint.to, colour: '#4a9df0d9'}] : []}); b.say([h('div', {class: 'line'}, h('span', {class: 'lamp'}, icon('hint')), h('b', {}, hint.full ? moveText(R.san(now(), hint), white()) : 'Hint')), h('p', {}, hint.full ? 'This is the best move.' : 'This piece should move. Tap Hint again to see where.')]); };
  function won(title) {
    turn++; mode = 'won'; board.mine = ''; const n = (x.tries || 0) + 1; note({tries: n, win: Date.now()}); Store.active('random'); args.moves = []; delete args.id; Sound.play('good'); paint(); const m = Math.ceil(moves.length / 2);
    b.say([h('div', {class: 'line'}, mark('great'), h('b', {}, title)), h('p', {}, `You won ${n === 1 ? 'at the first try' : `at try ${n}`}, ${count(m, 'move')} without a mistake.${n > 3 ? ' You didn’t give up!' : ''}`)], 'open'); facts(); tools();
  }
  function more() {
    sheet('Random Position', shut => { const to = f => () => { shut(); f(); }; return h('div', {class: 'stack'}, h('button', {class: 'plain', onclick: to(() => board.turn(!board.flip))}, icon('flip'), 'Flip Board'), x?.game && Store.games.has(x.game) && h('button', {class: 'plain', onclick: to(() => go('report', {id: x.game}))}, icon('best'), 'Review the Whole Game'), h('button', {class: 'plain', onclick: to(help)}, icon('ask'), 'How It Works')); });
  }
  board.turn(false); board.set(R.fromFen(R.START), {animate: false}); open(); return () => { gone = true; turn++; Engine.drop(GROUP); Engine.drop('quiz'); b.end(); };
};
// For the home screen and the Learn page
const summary = () => { const l = list(); return {won: l.filter(x => x.win).length, open: l.filter(x => !x.win && x.tries).length, games: own().length}; };
function card() { const s = summary(); return h('div', {class: 'match-box'}, h('div', {class: 'match'}, h('div', {class: 'thumb checks'}, pic('dice')), h('div', {class: 'mid'}, h('b', {}, 'Random Position'), h('div', {class: 'line'}, 'One mistake and you start over'), h('span', {class: 'tag'}, s.open ? `${s.open} still open` : s.won ? `${s.won} won` : s.games ? 'From your games' : 'New')), h('button', {class: 'go square', 'aria-label': 'Play a random position', onclick: () => go('randomplay', {})}, icon('run')))); }
globalThis.Random = {summary, card, list};
})();
