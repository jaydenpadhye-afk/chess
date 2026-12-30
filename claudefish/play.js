// A game against Claudefish: board, clocks, the opponent's moves, hints, undo and the end of the game.
(() => {
const R = globalThis.Rules, {h, art, icon, pic, mark, moveText, spoken, header, sheet, toast, go, screens, face, botOf, levelOf, levelText, classOf, timeText, change, CLASS, FULL} = globalThis.UI;
const dice = () => crypto.getRandomValues(new Uint32Array(1))[0], later = ms => new Promise(ok => setTimeout(ok, ms));
const REASON = {checkmate: 'by Checkmate', resign: 'by Resignation', time: 'on Time', stalemate: 'by Stalemate', material: 'Not enough pieces to win', repetition: 'by Repetition', fifty: 'by the 50-Move Rule', agreed: 'by Agreement', left: 'Game left'};
// ---- Things beside the board that other screens use, too ----
// The list of moves in one line. marks[i]: badge for a move or ''.
function strip({onPick, onBack, onNext, cls = ''}) {
  const box = h('div', {class: 'moves ' + cls, role: 'group', 'aria-label': 'Moves'}), prev = h('button', {'aria-label': 'Previous move', onclick: onBack}, icon('left')), next = h('button', {'aria-label': 'Next move', onclick: onNext}, icon('right')), el = h('div', {class: 'strip'}, prev, box, next); let shown = '';
  return {el, set({sans, first = 0, now = -1, marks = [], canBack = true, canNext = true}) {
    // first: number of half moves before the first one shown (0 = White's first move)
    const key = first + '|' + sans.join(' ') + '|' + marks.join(); if (key !== shown) { shown = key; box.replaceChildren(...sans.flatMap((s, i) => { const n = first + i, white = n % 2 === 0, c = marks[i]; const b = h('button', {class: 'move', onclick: () => onPick(i), ...(c ? {style: `color:${Icons.TEXT[c]}`} : {})}, c ? mark(c) : null, h('span', {}, moveText(s, white))); return white || !i ? [h('span', {class: 'no'}, `${(n >> 1) + 1}.${white ? '' : '..'}`), white ? null : h('span', {class: 'hole'}), b].filter(Boolean) : [b]; })); }
    let k = 0; for (const b of box.querySelectorAll('.move')) { b.classList.toggle('now', k === now); if (k === now) { b.setAttribute('aria-current', 'true'); const o = box.getBoundingClientRect(), r = b.getBoundingClientRect(); box.scrollTo({left: box.scrollLeft + r.left - o.left - (box.clientWidth - r.width) / 2, top: box.scrollTop + r.top - o.top - (box.clientHeight - r.height) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); } else b.removeAttribute('aria-current'); k++; }
    if (now < 0) box.scrollTo({left: 0}); prev.disabled = !canBack; next.disabled = !canNext;
  }};
}
function evalBar() {
  const fill = document.createElement('i'), text = h('span'), el = h('div', {class: 'bar', role: 'img', 'aria-label': 'Evaluation'}, fill, text); fill.style.transform = 'scaleX(.5)';
  return {el, set(line) { if (!line) { fill.style.transform = 'scaleX(.5)'; text.textContent = ''; return; } const c = line.done ? (line.done === 'w' ? 1 : 0) : line.mate !== undefined ? (line.mate > 0 ? 1 : 0) : Math.min(0.97, Math.max(0.03, 1 / (1 + Math.exp(-0.0052 * line.cp)))); fill.style.transform = `scaleX(${c})`; const s = line.done ? (line.done === 'w' ? '1-0' : '0-1') : Review.show(line); text.textContent = s; el.classList.toggle('black', c < 0.5); el.setAttribute('aria-label', 'Evaluation ' + s); }};
}
// Captured pieces and the lead in material; from: the board the game began with
function taken(board, colour, from) {
  const out = [], foe = R.other(colour), lead = R.material(board, colour) - R.material(board, foe), count = (b, t) => b.filter(x => x && x.toLowerCase() === t && R.colourOf(x) === foe).length;
  for (const t of 'pnbrq') { const all = count(from, t); for (let i = count(board, t); i < all; i++) out.push(h('img', {src: Pieces.url[foe + t], alt: '', class: i === all - 1 ? 'end' : ''})); } return [...out, lead > 0 ? h('span', {}, '+' + lead) : null];
}
function playerRow(side, colour, from = R.fromFen(R.START).board) {
  const cap = h('div', {class: 'taken'}), clock = h('div', {class: 'clock', hidden: true}), note = h('span', {class: 'thinking'}), name = h('div', {}, side.name + ' ', side.rating ? h('span', {class: 'rating'}, `(${levelText(side.rating)})`) : null, ' ', note);
  return {el: h('div', {class: 'player'}, h('img', {src: face(side), alt: ''}), h('div', {class: 'who'}, name, cap), clock), clock, note, board(b) { cap.replaceChildren(...taken(b, colour, from).filter(Boolean)); }};
}
const clockText = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); if (ms < 20000) return `0:${String(Math.floor(ms / 1000)).padStart(2, '0')}.${Math.floor(ms / 100) % 10}`; return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const canMate = (board, c) => { const l = board.filter(x => x && R.colourOf(x) === c && x.toLowerCase() !== 'k').map(x => x.toLowerCase()); return l.length > 1 || (l.length === 1 && !'nb'.includes(l[0])); };
// Queen or rook against a bare king: people of this level know how to win that
const easyMate = (p, level) => { const his = c => p.board.filter(x => x && R.colourOf(x) === c && x.toLowerCase() !== 'k').map(x => x.toLowerCase()), mine = his(p.turn); return !his(R.other(p.turn)).length && ((level >= 900 && mine.includes('q')) || (level >= 1200 && mine.includes('r'))); };
// What an opponent plays: known opening moves first, then its own. p: the position after the moves; ms: the time to think at full power; wait(part): hears how far the engine is loaded, then null
async function botMove(bot, {p, start = R.START, moves, level = levelOf(bot), seed = 1, ms = 2000, wait = () => {}, group = ''}) {
  const n = moves.length, known = bot.made || start !== R.START ? null : Review.bookAt(p), stay = level >= 2400 ? 14 : level >= 1600 ? 10 : level >= 1000 ? 6 : 3;
  if (known && known.next.length && n < stay) { const top = known.next[0][1], list = known.next.filter(([, k]) => k >= top * (level >= 1600 ? 0.12 : 0.03)); let x = ((seed ^ Math.imul(n + 1, 0x9E3779B1)) >>> 0) / 2 ** 32 * list.reduce((a, b) => a + b[1], 0); for (const [mv, k] of list) { x -= k; if (x <= 0) return mv; } }
  if (!Engine.ready) { wait(Engine.share); await Engine.load(wait); wait(null); }
  if (level < FULL && easyMate(p, level)) return (await Engine.search({moves, fen: start, lines: 1, nodes: 40000}, 0)).lines[0].pv[0];
  if (bot.made && globalThis.Bots) { const u = await Bots.move(bot, {p, start, moves, seed}); if (u && R.fromUci(p, u)) return u; }
  return level >= FULL ? (await Engine.search({moves, fen: start, lines: 0, ms, power: 1}, 0, group)).lines[0].pv[0] : (await Engine.play({fen: start, moves, level, seed})).move;
}
// ---- The game ----
screens.play = (root, args) => {
  const {setup, resume} = args;
  if (resume ? Store.games.has(resume.id) : !setup) { setTimeout(() => go('home')); return; }  // a finished game is never opened again for playing
  const old = resume, bot = botOf(old ? old.bot : setup.bot), level = old ? old.level : levelOf(bot, setup.slider), me = old ? old.me : setup.colour === 'r' ? (dice() % 2 ? 'w' : 'b') : setup.colour, foe = R.other(me), mode = old ? old.mode : setup.mode, time = old ? old.time : setup.time, think = (old ? old.think : setup.think) || 2, [base, inc] = time === 'none' ? [0, 0] : time.split('+').map(Number);
  const kind = classOf(time), my = {name: Store.profile.name, rating: Store.ratingFor(kind), me: true}; const id = old ? old.id : 'g' + Date.now().toString(36), seed = old ? old.seed : dice(); args.game = id; const moves = old ? old.moves.slice() : [], clocks = old ? (old.clocks || []).slice() : [], left = old && old.left ? {...old.left} : {w: base * 1000, b: base * 1000};
  const poses = [R.fromFen(R.START)], sans = [], keys = [R.keyOf(poses[0])]; for (const u of moves) add(u);
  function add(u) { const p = poses[poses.length - 1], m = R.fromUci(p, u); sans.push(R.san(p, m)); poses.push(R.play(p, m)); keys.push(R.keyOf(poses[poses.length - 1])); return m; }
  let view = moves.length, over = null, since = 0, round = 0, gone = false, hint = null, asked = 0, lastDraw = -99, opening = ''; const names = [], group = 'ahead' + id;
  let hints = old ? old.hints || 0 : 0; const now = () => poses[poses.length - 1], record = () => ({start: R.START, moves: moves.slice()}), help = mode !== 'challenge', watch = mode === 'assisted';
  const board = new Board(h('div'), {coords: Store.get('coords'), onMove: m => mine(m)}); board.flip = me === 'b'; board.coords(Store.get('coords'));
  const foeRow = playerRow({name: bot.name, rating: level, bot: bot.id}, foe), myRow = playerRow(my, me), bar = evalBar(), line = strip({cls: 'start', onPick: i => show(i + 1), onBack: () => show(view - 1), onNext: () => show(view + 1)});
  const tool = (k, text, f) => h('button', {class: 'tool', onclick: f}, icon(k), text), tHint = tool('hint', 'Hint', giveHint), tUndo = tool('undo', 'Undo', undo), tLeft = tool('left', 'Back', () => show(view - 1)), tRight = tool('right', 'Forward', () => show(view + 1)), tools = h('div', {class: 'tools o8'}, tool('menu', 'Options', options), help && tHint, help && tUndo, tLeft, tRight);
  const wide = matchMedia('(min-width: 900px) and (min-height: 520px)').matches; line.el.classList.add('o1'); foeRow.el.classList.add('o4'); board.root.classList.add('o5'); myRow.el.classList.add('o6');
  root.classList.toggle('with-bar', watch); root.append(header('', {onLeft: leaveGame}), h('div', {class: 'two', style: 'flex:1;min-height:0'}, h('div', {class: 'left'}, foeRow.el, board.root, myRow.el), h('div', {class: 'right'}, line.el, watch && h('div', {class: 'evalrow o2'}, bar.el), h('div', {class: 'gap o3'}), h('div', {class: 'gap o7'}), tools)));
  root.querySelector('h1').textContent = bot.name;
  function show(i, animate = true) { view = Math.min(moves.length, Math.max(0, i)); hint = null; if (view !== moves.length) board.pre = null; board.set(poses[view], {animate}); draw(); }
  function draw() {
    const p = poses[view], live = view === moves.length && !over, last = view ? R.fromUci(poses[view - 1], moves[view - 1]) : null, c = watch && view ? names[view - 1] : ''; board.mine = live ? me : ''; board.premoves = live && Store.get('premoves');
    const good = c && c !== 'forced', look = {last: last ? [last.from, last.to] : null, tint: good ? Icons.COLOUR[c] + '80' : undefined, badge: good ? [last.to, Icons.badge(c)] : null, check: R.inCheck(p) ? R.kingOf(p.board, p.turn) : -1};
    if (hint && live) { look.glow = {[hint.from]: '#6fb7ff99'}; if (hint.full) look.arrows = [{from: hint.from, to: hint.to, colour: '#4a9df0d9'}]; } board.show(look);
    foeRow.board(p.board); myRow.board(p.board); foeRow.note.textContent = live && now().turn === foe ? 'thinking…' : ''; line.set({sans, now: view - 1, marks: watch ? sans.map((_, i) => ['brilliant', 'great', 'mistake', 'miss', 'blunder'].includes(names[i]) ? names[i] : '') : [], canBack: view > 0, canNext: view < moves.length});
    if (watch) { const l = looks[view]; if (l || view !== moves.length) bar.set(l ? whiteOf(l, p) : null); } tLeft.disabled = view < 1; tRight.disabled = view >= moves.length; tHint.disabled = !live || now().turn !== me; tUndo.disabled = !!over || moves.length < (me === 'w' ? 1 : 2); tick();
  }
  const whiteOf = (l, p) => l.over ? (l.over === 'checkmate' ? {done: R.other(p.turn)} : {cp: 0}) : p.turn === 'w' ? l.lines[0] : Review.flip(l.lines[0]);
  // ---- Clocks ----
  const rest = c => left[c] - (since && now().turn === c && !over ? performance.now() - since : 0); let lastTick = 0;
  let seen = performance.now(); const awake = () => { const t = performance.now(), gap = t - seen; seen = t; if (gap > 1500 && since && !over && now().turn === foe) since += Math.min(gap, t - since); };  // the phone was asleep: the opponent could not think
  function tick() {
    if (!base) return; awake(); for (const [c, row] of [[me, myRow], [foe, foeRow]]) { const ms = rest(c), on = !over && now().turn === c; row.clock.hidden = false; row.clock.textContent = clockText(ms); row.clock.classList.toggle('on', on); row.clock.classList.toggle('low', on && ms < 10000); if (on && c === me && ms < 10000 && ms > 0 && Math.floor(ms / 1000) !== lastTick) { lastTick = Math.floor(ms / 1000); Sound.play('tick'); } if (on && ms <= 0) return finish(canMate(now().board, R.other(c)) ? (c === 'w' ? '0-1' : '1-0') : '1/2-1/2', 'time'), draw(); }
  }
  const timer = base ? setInterval(tick, 100) : 0;
  // ---- Moves ----
  const looks = [], asking = new Set(); let g = null;
  function make(u) {
    if (base) awake(); const p = now(), m = add(u), c = p.turn, spent = since ? performance.now() - since : 0; moves.push(u);
    if (base) { if (moves.length > 1 || spent) left[c] = Math.max(1, left[c] - spent); left[c] += inc * 1000; clocks[moves.length - 1] = Math.round(left[c] / 100) / 10; } since = performance.now(); asked = 0; round++;
    const b = Review.bookAt(now()); if (b && b.name) opening = b.name; const follow = view === moves.length - 1; if (follow || c === me) { hint = null; view = moves.length; board.set(now(), {animate: !board.dropped, keep: c === foe}); } board.dropped = false; Sound.forMove(p, m, now()); if (c === foe) board.voice.textContent = `${bot.name}: ${spoken(sans[sans.length - 1])}`;
    const end = R.ending(now(), keys); if (end) finish(end === 'checkmate' ? (c === 'w' ? '1-0' : '0-1') : '1/2-1/2', end); draw(); if (!over) { save(); if (now().turn === foe) reply(); else { const pre = board.takePremove(); if (pre) setTimeout(() => { if (!gone && !over && now().turn === me) mine(pre); }, 60); } } if (over || now().turn === me) ahead(); else afterwards();
  }
  const afterwards = () => { if (watch) setTimeout(() => { if (!gone && !over) ahead(); }); };  // right behind the opponent's own thinking: the badge for the player's move
  function mine(m) { if (over || now().turn !== me || view !== moves.length) return; make(R.uci(m)); }
  const save = () => Store.now.set({id, bot: bot.id, botName: bot.name, level, me, mode, time, think, seed, hints, moves, clocks, left: base ? {...left, [now().turn]: rest(now().turn)} : null});
  // What the opponent plays: known opening moves first, then its own
  async function reply() {
    if (!watch) Engine.drop(group); const turn = round, p = now(), t0 = performance.now(), n = moves.length; let u = '';
    try { u = await botMove(bot, {p, moves: moves.slice(), level, seed, group: group + 'bot', ms: base ? Math.min(base >= 900 ? 12000 : 6000, Math.max(60, rest(foe) / 32 + inc * 700)) : think * 1000, wait: x => { if (gone || turn !== round || over) return; since = x === null ? performance.now() : 0; foeRow.note.textContent = x === null ? 'thinking…' : `Loading Claudefish… ${Math.round(100 * x)}%`; }}); if (gone || turn !== round || over) return;
    } catch (e) { if (gone || turn !== round || over) return; foeRow.note.textContent = ''; let pause = 5000; sheet('Claudefish could not load', shut => h('div', {class: 'stack'}, h('p', {}, UI.LOST_ENGINE), h('button', {class: 'go', onclick: () => { pause = 0; shut(); }}, 'Try Again')), {onClose: () => setTimeout(() => { if (!gone && !over && turn === round) reply(); }, pause)}); console.warn(e); return; }
    // A person does not answer at once
    const m = R.fromUci(p, u), lastM = n ? R.fromUci(poses[n - 1], moves[n - 1]) : null, quick = R.legal(p).length === 1 || (lastM && lastM.captured && m.to === lastM.to) || n < 6, want = (quick ? 350 : 700) + (dice() % 1000) * (quick ? 0.4 : base ? 0.9 : 1.1), pace = {fast: 0.35, slow: 2.4}[bot.made?.speed] || 1, cap = base ? Math.max(40, rest(foe) / 25) : 1e9;
    await later(Math.max(0, Math.min(want * pace, cap) - (performance.now() - t0))); if (gone || turn !== round || over) return; make(u);
  }
  // While nobody waits for the engine, look at the positions so far: the review is ready sooner, and live ratings need it.
  const budget = () => Review.BUDGET[Store.get('depth')] || Review.BUDGET.normal;
  function ahead() {
    if (!Engine.ready || (base && !watch && !over && Math.min(rest(me), rest(foe)) < 60000)) return; g = Review.unfold(record()); const n = moves.length, order = [n, n - 1, n - 2]; if (watch) for (let i = n - 3; i >= 0; i--) order.push(i);  // after a break the older ones, too
    for (const i of order) if (i >= 0 && !looks[i] && !asking.has(i + keys[i])) { const key = keys[i]; asking.add(i + key); Review.look(g, i, budget(), watch ? 1 : 3, group).then(l => { if (keys[i] !== key) return; looks[i] = l; if (!gone && watch) { rateMove(i - 1); rateMove(i); draw(); } }).catch(() => {}).finally(() => asking.delete(i + key)); }  // a move taken back does not count anymore
  }
  // A verdict that is bad or close gets a second, longer look, as in the review, so that both say the same. Until then only clear mistakes are shown.
  function rateMove(k, sure = false) {
    if (k < 0 || k >= g.moves.length || g.game.moves[k] !== moves[k] || names[k]) return; const r = Review.live(g, looks, k, my.rating); if (!r) return; const close = !sure && Review.doubtful(g, r, k); if (!close || r.loss >= 0.15) names[k] = r.name;
    const line = g, tag = 'again' + k + line.keys[k + 1]; if (!close || asking.has(tag)) return; asking.add(tag);
    Promise.all([k, k + 1].map(i => Review.look(line, i, 4 * budget(), 2, group).then(l => { if (keys[i] === line.keys[i]) looks[i] = l; }))).then(() => { if (gone || keys[k + 1] !== line.keys[k + 1] || moves[k] !== line.game.moves[k]) return; names[k] = ''; rateMove(k, true); draw(); }).catch(() => {}).finally(() => asking.delete(tag));
  }
  // ---- Help ----
  async function giveHint() {
    if (hint) { if (!hint.full) { hint.full = true; draw(); } return; } if (asked) return; asked = 1; const turn = round; toastIfSlow(); try { await Engine.load(); const l = await Review.look(Review.unfold(record()), moves.length, Review.BUDGET.normal * 2, 1); if (gone || turn !== round || over || !l.lines[0]) return; const m = R.fromUci(now(), l.lines[0].pv[0]); hint = {from: m.from, to: m.to, full: false}; hints++; save(); draw(); } catch { toast('No hint right now.'); } finally { asked = 0; }
  }
  const toastIfSlow = () => { if (!Engine.ready) toast('Loading Claudefish…'); };
  function undo() { if (over || !moves.length) return; if (base && since) left[now().turn] = Math.max(1, rest(now().turn)); round++; asked = 0; hint = null; Engine.drop(group); Engine.drop(group + 'bot'); do { moves.pop(); sans.pop(); poses.pop(); keys.pop(); looks.length = Math.min(looks.length, moves.length + 1); names.length = Math.min(names.length, moves.length); clocks.length = Math.min(clocks.length, moves.length); } while (moves.length && now().turn !== me); if (now().turn !== me) { since = performance.now(); reply(); } since = performance.now(); view = moves.length; board.pre = null; board.set(now()); save(); draw(); }
  function options() {
    sheet('Options', shut => h('div', {class: 'stack'}, !over && h('button', {class: 'plain', onclick: () => { shut(); resign(); }}, icon('flag'), moves.length < 2 ? 'Cancel Game' : 'Resign'), !over && moves.length > 1 && h('button', {class: 'plain', onclick: () => { shut(); offerDraw(); }}, icon('draw'), 'Offer Draw'), h('button', {class: 'plain', onclick: () => { shut(); board.turn(!board.flip); swapRows(); }}, icon('flip'), 'Flip Board'), h('button', {class: 'plain', onclick: () => { shut(); UI.settings(); }}, icon('gear'), 'Settings'), over && h('button', {class: 'plain', onclick: () => { shut(); again(); }}, icon('retry'), 'Rematch'), over && h('button', {class: 'plain', onclick: () => { shut(); fresh(); }}, icon('plus'), 'New Game')));
  }
  const swapRows = () => { const [a, b] = board.flip === (me === 'b') ? [foeRow.el, myRow.el] : [myRow.el, foeRow.el]; board.root.before(a); board.root.after(b); a.classList.replace('o6', 'o4'); b.classList.replace('o4', 'o6'); };
  const forget = () => { if (Store.now.get()?.id === id) Store.now.set(null); };  // another game that waits stays
  function resign() { if (moves.length < 2) { forget(); quit(); return go('home'); } sheet('Resign This Game?', shut => h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: shut}, 'Keep Playing'), h('button', {class: 'go', onclick: () => { shut(); finish(me === 'w' ? '0-1' : '1-0', 'resign'); draw(); }}, 'Resign'))); }
  async function offerDraw() {
    if (moves.length - lastDraw < 10) return toast(`${bot.name} has just said no. Play on!`); lastDraw = moves.length; try { await Engine.load(); if (gone || over) return; const his0 = now().turn === foe, l = await Review.look(Review.unfold(record()), moves.length, 40000, 1); if (gone || over || !l.lines[0]) return; const s = l.lines[0], his = his0 ? s : Review.flip(s); if (his.mate === undefined ? his.cp < (moves.length > 40 ? 25 : -60) : his.mate < 0) { finish('1/2-1/2', 'agreed'); draw(); } else toast(`${bot.name} wants to play on.`); } catch { toast('No answer. Play on!'); }
  }
  function leaveGame() { if (over || moves.length < 2) { if (!over) forget(); quit(); return UI.goBack(); } sheet('Leave the Game?', shut => h('div', {class: 'stack'}, h('p', {class: 'note', style: 'text-align:center'}, Store.now.kept || Store.cloud ? 'It is saved, and you can continue it from the ' + (UI.HOST ? 'Games page.' : 'home screen.') : 'It can’t be saved here right now. You can go on with it only as long as this page stays open.'), h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: shut}, 'Stay'), h('button', {class: 'go', onclick: () => { save(); Store.now.send(); quit(); shut(); go('home'); }}, 'Leave')))); }
  // ---- The end ----
  function finish(result, reason) {
    if (over) return; if (base && since) left[now().turn] = Math.max(0, rest(now().turn)); over = {result, reason}; round++; Engine.drop(group + 'bot'); forget(); board.pre = null; hint = null; board.closePicker(); for (const d of document.querySelectorAll('dialog')) d.remove(); draw();
    const won = result === (me === 'w' ? '1-0' : '0-1'), drawn = result === '1/2-1/2'; if (bot.id === 'buddy') Store.saveProfile({buddy: Math.min(2800, Math.max(250, level + (won ? 60 : drawn ? 0 : -50)))});
    // A game without help counts for the rating; every finished game counts for the streak and brings trophies
    const rated = mode === 'challenge' && !hints && !globalThis.Account?.on /* with an account the ratings are the ones of chess.com */, foeR = level >= FULL ? 3500 : level, delta = rated ? Store.rate(kind, foeR, won ? 1 : drawn ? 0.5 : 0) : null, prize = moves.length < 10 ? 0 : won ? 5 + Math.min(5, Math.max(0, Math.round((foeR - my.rating) / 80))) : drawn ? 2 : 0; if (prize) Store.saveProfile({trophies: (Store.profile.trophies || 0) + prize});
    const its = {name: bot.name, rating: level, bot: bot.id}, rec = {id, v: 1, at: new Date().toISOString(), w: me === 'w' ? my : its, b: me === 'w' ? its : my, me, moves: moves.join(' '), clocks: base ? clocks.slice() : undefined, time, mode, hints, result, reason, opening, change: delta ?? undefined}; Store.saveGame(rec); Store.active('game');
    Sound.play('end'); setTimeout(() => { if (!gone) ending(rec, won, drawn, delta, prize); }, reason === 'checkmate' ? 1100 : 500);
  }
  // The page at the end: result, rating, what the coach says and the best moves, which come as soon as the review is ready
  function ending(rec, won, drawn, delta, prize) {
    const short = moves.length < 4, title = drawn ? 'Draw' : won ? 'You Won!' : `${over.result === '1-0' ? 'White' : 'Black'} Wins`, how = over.reason === 'time' && drawn ? 'Out of time, but nothing left to win with' : REASON[over.reason] || '', rival = /^r[0-9a-z]+-/.test(bot.id), side = (x, w) => h('div', {class: w ? 'won' : ''}, h('img', {src: face(x), alt: ''}), h('b', {}, x.name)), newText = rival ? `New ${timeText(time)}` : bot.id === 'han' ? 'New Game' : 'New Bot';
    tools.classList.add('done'); tools.replaceChildren(tool('menu', 'Options', options), short ? h('button', {class: 'go star', 'aria-label': 'Rematch', onclick: again}, icon('retry')) : h('button', {class: 'go star', 'aria-label': 'Game Review', onclick: () => go('report', {id})}, icon('best')), tLeft, tRight); draw();
    root.querySelector('.top')?.replaceWith(header('', {onLeft: leaveGame, right: short ? [] : [['lens', 'Analysis Board', () => go('analysis', {start: R.START, moves: moves.slice(), at: view, flip: board.flip})]]})); root.querySelector('.top h1')?.replaceChildren(UI.brand()); if (delta !== null) myRow.el.querySelector('.rating')?.replaceWith(h('span', {class: 'rating'}, `(${levelText(Store.ratingFor(kind))})`), ' ', h('span', {class: 'moved'}, change(delta)));
    const talk = Study.talk(short ? 'That was quick! Shall we play again?' : 'Looking over your game…', won ? 'open' : 'smile'), kinds = h('div', {class: 'kinds', 'aria-live': 'polite'}, [0, 1, 2].map(() => h('div', {class: 'wait'}, mark('book')))), lg = UI.league(), d = h('dialog', {class: 'ending', 'aria-label': `${title} ${how}`}), shut = () => { if (d.isConnected) { d.close(); d.remove(); } }, muted = h('button', {'aria-label': 'Sound', onclick: () => { Store.set('sound', !Store.get('sound')); muted.replaceChildren(icon(Store.get('sound') ? 'sound' : 'mute')); }}, icon(Store.get('sound') ? 'sound' : 'mute'));
    d.append(h('div', {class: 'ending-in'}, h('div', {class: 'cloth2', 'aria-hidden': 'true'}), won && h('div', {class: 'sparks', 'aria-hidden': 'true'}, Array.from({length: 34}, (_, i) => h('i', {style: `left:${(i * 61.8) % 100}%;top:${(i * 37.7) % 100}%;--s:${4 + (i * 7) % 11}px;--d:${(i % 9) * -0.55}s;--c:${['#fff', '#fff', '#9ccf5f', '#f0cf6a'][i % 4]}`}))), h('div', {class: 'ending-bar'}, h('div', {}, h('button', {'aria-label': 'Copy the game', onclick: () => Study.copy(rec)}, icon('share')), muted), h('button', {'aria-label': 'Close', onclick: shut}, icon('close'))), h('div', {class: 'ending-a'}, h('h2', {}, title), h('p', {class: 'how'}, how), h('div', {class: 'duel'}, side(my, won), h('span', {class: 'versus-text', 'aria-hidden': 'true'}, h('i', {}, 'V'), h('i', {}, 'S')), side({name: bot.name, bot: bot.id}, !won && !drawn)),
      h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: () => { shut(); again(); }}, 'Rematch'), h('button', {class: 'plain', onclick: () => { shut(); fresh(); }}, newText))), h('div', {class: 'ending-b'}, h('div', {class: 'sums one'}, h('div', {}, UI.speedPic(kind), h('b', {}, Store.ratingFor(kind), delta !== null && h('span', {class: 'change'}, change(delta))), h('small', {}, globalThis.Account?.on ? 'Your chess.com rating' : delta === null ? 'Rating (this game was not rated)' : 'Rating'), prize > 0 && h('small', {class: 'cups'}, `+${prize} trophies · ${lg.name} League`))),
      h('div', {class: 'fill'}), talk, !short && kinds, short ? h('button', {class: 'go', onclick: () => { shut(); again(); }}, 'Play Again') : h('button', {class: 'go', onclick: () => { shut(); go('report', {id}); }}, icon('best'), 'Game Review'))));
    d.addEventListener('cancel', e => { e.preventDefault(); shut(); }); document.body.append(d); d.showModal(); if (short) return; const roll = ['book', 'blunder', 'great', 'best', 'mistake', 'brilliant', 'miss', 'excellent']; let spin = 0; const turning = setInterval(() => { const w = kinds.querySelectorAll('.wait'); if (!d.isConnected || !w.length) return clearInterval(turning); spin++; w.forEach((x, i) => x.replaceChildren(mark(roll[(spin + i * 3) % roll.length]))); }, 450);
    Study.prepare(rec).then(rev => { if (!d.isConnected) return; const n = rev.sides[me].counts, all = ['brilliant', 'great', 'best', 'excellent', 'good', 'book'], top = all.filter(k => n[k]).slice(0, 3); for (const k of ['best', 'excellent', 'good']) if (top.length < 3 && !top.includes(k)) top.push(k); kinds.replaceChildren(...top.map(k => h('div', {style: `color:${Icons.TEXT[k]}`}, h('div', {class: 'n'}, mark(k), n[k]), h('span', {}, Icons.NAME[k])))); talk.say(Coach.verdict(rev, me, rec), won ? 'open' : 'smile'); }).catch(e => { if (d.isConnected && !e?.dropped) { kinds.remove(); talk.say('Tap Game Review to see where the game turned.'); } });
  }
  const fresh = () => /^r[0-9a-z]+-/.test(bot.id) ? UI.startGame(UI.matchSetup(time), {remember: false}) : go(bot.id === 'han' ? 'han' : 'setup');
  const again = () => go('play', {setup: {bot: bot.id, slider: level, colour: foe, time, think, mode}});
  const quit = () => { gone = true; round++; clearInterval(timer); Engine.drop(group); Engine.drop(group + 'bot'); };
  const keysOn = e => { if (e.defaultPrevented || e.target.closest('input, textarea, dialog')) return; if (e.key === 'ArrowLeft') show(view - 1); if (e.key === 'ArrowRight') show(view + 1); }; addEventListener('keydown', keysOn);
  const onSettings = () => { board.coords(Store.get('coords')); draw(); }; addEventListener('settings', onSettings);
  const onHide = () => { if (document.hidden && !over && !gone && moves.length > 1) { save(); Store.now.send(); } }; document.addEventListener('visibilitychange', onHide);
  // Another device of the player went on with this game or ended it: this page follows
  const follow = () => { if (gone || over) return; const n = Store.now.get(); if (Store.games.has(id)) { quit(); toast('This game has ended on your other device.'); go('report', {id}); } else if (n && n.id === id && n.moves.length > moves.length && moves.every((u, k) => u === n.moves[k])) { quit(); go('play', {resume: n}); } }; Store.watchers.add(follow);
  Promise.race([Review.loadBook().catch(() => {}), later(3000)]).then(() => { if (gone) return; board.set(now(), {animate: false}); draw(); if (!old) Sound.play('start'); if (now().turn === foe) { if (old) since = performance.now(); reply(); } else if (old) since = performance.now(); if (now().turn === me) ahead(); else afterwards(); });
  Engine.load().then(() => { if (gone) return; if (over || now().turn === me) ahead(); else afterwards(); if (watch) Engine.grow(2); }).catch(() => {}); board.set(now(), {animate: false}); draw(); return () => { if (!over && !gone && moves.length > 1) { save(); Store.now.send(); } quit(); removeEventListener('keydown', keysOn); removeEventListener('settings', onSettings); document.removeEventListener('visibilitychange', onHide); Store.watchers.delete(follow); };
};
Object.assign(globalThis.UI, {strip, evalBar, playerRow, REASON, botMove});
})();
