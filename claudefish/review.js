// Judges a finished game: looks at every position with the engine, names every move (best, mistake, ...) and works out accuracy and ratings.
(() => {
const R = globalThis.Rules, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sum = l => l.reduce((a, b) => a + b, 0);
// ---- Winning chances ----
// Share of the points a player can expect with this score. The better the player, the more a small advantage is worth.
const slope = rating => clamp(0.0030 + (rating - 800) * 6.5e-7, 0.0028, 0.0040);
const chanceOf = (line, k) => line.mate !== undefined ? (line.mate > 0 ? 1 : 0) : 1 / (1 + Math.exp(-k * line.cp));
const flip = line => line.mate !== undefined ? {...line, mate: -line.mate} : {...line, cp: -line.cp};
const pawns = line => line.mate !== undefined ? (line.mate > 0 ? 100 : -100) : line.cp / 100;
const show = line => line.mate !== undefined ? (line.mate < 0 ? '-M' : 'M') + Math.abs(line.mate) : (line.cp < 0 ? '-' : '+') + (Math.abs(line.cp) / 100).toFixed(2);
// ---- Book ----
// The list is fetched once, whoever asks, with a limit for silent lines, and taken only when it really is the list
let book = null, coming = null;
async function loadBook(text) {
  if (book) return book; if (text === undefined) return coming ||= globalThis.Engine.download('openings.csv', undefined, undefined, {silence: 8000}).then(b => loadBook(new TextDecoder().decode(b))).finally(() => { coming = null; });
  const map = new Map(); for (const line of text.split('\n').slice(1)) { const g = /^([^,]+),([^,]*),"([^"]*)",(.*)$/.exec(line); if (g) map.set(g[1], {eco: g[2], name: g[3], next: g[4] ? g[4].split(' ').map(x => { const [m, n] = x.split(':'); return [m, +n]; }) : []}); }
  if (map.size < 1000) throw new Error('this is not the list of openings'); return book = map;
}
const bookAt = p => book && book.get(R.keyOf(p)) || null;
// ---- The game as a list of positions ----
function unfold(game) {
  const pos = [R.fromFen(game.start || R.START)], moves = [], sans = [], keys = [R.keyOf(pos[0])];
  for (const u of game.moves) { const p = pos[pos.length - 1], m = R.fromUci(p, u); if (!m) break; sans.push(R.san(p, m)); moves.push(m); pos.push(R.play(p, m)); keys.push(R.keyOf(pos[pos.length - 1])); }
  const known = []; let name = '', eco = '', inBook = !game.start || game.start === R.START;
  pos.forEach((p, i) => { const b = (!game.start || game.start === R.START) && i <= 40 ? bookAt(p) : null; if (i && !b) inBook = false; known[i] = inBook; if (b && b.name) { name = b.name; eco = b.eco; } });  // known: book from the first move on; the name may also come from another move order
  return {game, pos, moves, sans, keys, known, opening: name, eco, over: pos.map((p, i) => i < pos.length - 1 ? '' : R.ending(p, keys))};
}
// ---- Looking at positions ----
const BUDGET = {fast: 25000, normal: 60000, deep: 250000};  // positions per move; the moments that matter get four times as many
const seen = new Map();  // results by position and line of play, so that work done during the game is not repeated
const tagOf = (g, i) => g.keys[i] + '|' + (g.pos[i].half > 6 ? g.keys.slice(Math.max(0, i - 8), i).join() : '');
async function look(g, i, nodes, rank, group) {
  if (g.over[i] === 'checkmate' || g.over[i] === 'stalemate' || g.over[i] === 'material') return {over: g.over[i], nodes: Infinity, asked: Infinity, lines: []};
  const tag = tagOf(g, i), had = seen.get(tag); if (had && had.asked >= nodes * 0.8) return had;
  const r = await globalThis.Engine.search({fen: g.game.start || R.START, moves: g.game.moves.slice(0, i), lines: 3, nodes, power: 8}, rank, group); r.asked = nodes;  // the engine of the computer looks at more than it was asked for
  const old = seen.get(tag); if (!old || old.asked < r.asked) seen.set(tag, r); if (seen.size > 3000) seen.delete(seen.keys().next().value); return seen.get(tag) || r;
}
// What the side that has just moved would do with another move: that is what it threatens. Asked only where there may be something to tell.
const THREAT = 5000, asks = (g, i) => i > 0 && !g.over[i] && !g.known[i] && !R.inCheck(g.pos[i]);
const menace = async (g, i, rank, group) => (await globalThis.Engine.search({fen: R.toFen({...g.pos[i], turn: R.other(g.pos[i].turn), ep: -1}), lines: 1, nodes: THREAT, power: 8}, rank, group)).lines[0];
// Kept when it is a checkmate or clearly more than the side has anyway
function threatsOf(looks, found, k) {
  const out = []; found.forEach((l, i) => { const a = looks[i] && looks[i].lines[0]; if (!l || !a) return; const now = flip(a); if (l.mate > 0 ? l.mate <= 5 : l.cp !== undefined && now.cp !== undefined && (l.cp - now.cp >= 150 || chanceOf(l, k) - chanceOf(now, k) >= 0.06)) out[i] = {...(l.mate > 0 ? {mate: l.mate} : {cp: l.cp}), pv: l.pv.slice(0, 8)}; }); return out;
}
// ---- Naming a move ----
const LOSS = {excellent: 0.02, good: 0.05, inaccuracy: 0.10, mistake: 0.20};
const BAD = new Set(['inaccuracy', 'mistake', 'miss', 'blunder']);
// How much more material than before a side offers with a move: what the opponent can win at once, minus what the move itself took.
function offered(p, m, q) {
  let most = 0, at = -1; for (const r of R.legal(q)) if (r.captured && r.captured.toLowerCase() !== 'p') { const g = R.exchange(q, r); if (g > most) { most = g; at = r.to; } }
  return {net: most - (m.captured ? R.VALUE[m.captured.toLowerCase()] : 0) - (m.promo ? R.VALUE[m.promo] - 1 : 0), at};
}
const landsOnLast = (g, i) => i > 0 && g.moves[i].captured && g.moves[i].to === g.moves[i - 1].to && !!g.moves[i - 1].captured;
function plainCapture(g, i) { const m = g.moves[i]; return !!m.captured && (landsOnLast(g, i) || R.exchange(g.pos[i], m) >= Math.min(3, R.VALUE[m.captured.toLowerCase()])); }
// In a decided game a bad move costs hardly any winning chances. What it gives away is measured in pawns there, next to how much is lost or won already, and put on the scale of LOSS (at most a mistake).
const DEAD = 0.12;
function slipOf(x) {
  if (x.top || !x.best || Math.min(x.before, 1 - x.before) > DEAD) return 0; const a = x.best.cp, b = x.line.cp; if (a === undefined || Math.abs(a) > 2000) return 0;
  if (b === undefined) return x.line.mate < 0 && a > -1500 ? 0.03 : 0; if (Math.abs(b) > 3000) return b < 0 && a > -1500 ? 0.03 : 0;
  return clamp((a - b) / (100 + Math.abs(a) / 4) * 0.1, 0, 0.15);
}
// What the mover could expect with the best move and has after the one played.
function weigh(g, looks, i, k) {
  const a = looks[i], b = looks[i + 1], u = g.game.moves[i], best = a.lines[0]; let after, line;
  if (b.over === 'checkmate') { after = 1; line = {mate: 1}; } else if (b.over) { after = 0.5; line = {cp: 0}; }
  else if (g.over[i + 1]) { after = 0.5; line = {cp: 0}; } else { line = flip(b.lines[0]); if (line.mate > 0) line = {...line, mate: line.mate + 1}; after = chanceOf(line, k); }
  const before = best ? chanceOf(best, k) : 0.5, top = !!best && (best.pv[0] === u || b.over === 'checkmate'), second = a.lines[1] ? chanceOf(a.lines[1], k) : null;
  const same = a.lines.find(l => l.pv[0] === u); let loss = top ? 0 : Math.max(0, before - after);
  if (!top && same && best.cp !== undefined && same.cp !== undefined && best.cp - same.cp <= 3 && loss < 0.03) loss = 0;  // as good as the best
  const x = {before, after, line, loss, top: top || (same && loss === 0 && best.cp !== undefined), best, second, gap: second === null ? 1 : before - second}; x.slip = slipOf(x); return x;
}
// A short checkmate that the mover gives away ('missed') or walks into although it could be avoided ('allowed'), also when that changes nothing about who wins
function mateSlip(x) {
  const M = x.best?.mate, L = x.line.mate; if (L < 0 && L >= -2 && !(M < 0 && M > L - 2)) return 'allowed';
  return M > 0 && M <= 3 && !(L === 1) && (M === 1 || !(L > 0 && L < M + 2)) ? 'missed' : '';
}
function nameMove(g, looks, w, i) {
  const p = g.pos[i], m = g.moves[i], q = g.pos[i + 1], x = w[i], cost = Math.max(x.loss, x.slip), last = w[i - 1], choices = R.legal(p).length;
  if (g.known[i + 1] && x.loss < LOSS.inaccuracy) return 'book';  // a known move that loses is judged like any other
  if (choices === 1) return 'forced';
  if (looks[i + 1].over === 'checkmate') return 'best';
  const nearBest = x.top || cost <= LOSS.excellent;
  if (nearBest && mateSlip(x)) return 'good';
  if (nearBest) {
    const gift = offered(p, m, q), instead = looks[i].lines.filter(l => l.pv[0] !== g.game.moves[i]).map(l => chanceOf(l, x.k));
    // Brilliant: a piece is offered on purpose. One that was already hanging counts only if no other move is nearly as good.
    const other = instead[0] ?? 0, idle = gift.at === m.to ? null : {...p, turn: R.other(p.turn), ep: -1}, hung = !!idle && R.legal(idle).some(r => r.captured && r.to === gift.at && R.exchange(idle, r) > 0);
    if (gift.net >= 2 && x.after >= 0.5 && other <= 0.9 && (!hung || (!R.inCheck(p) && Math.max(x.before, x.after) - other >= 0.1)) && !(last && landsOnLast(g, i))) { x.gift = gift.at; return 'brilliant'; }
    if (x.top && x.gap >= (last && last.loss >= LOSS.inaccuracy ? 0.14 : 0.18) && x.before >= 0.4 && (x.second ?? 0) <= 0.8 && choices > 2 && !plainCapture(g, i)) return 'great';
    return x.top ? 'best' : 'excellent';
  }
  // A short mate was there and is gone
  if (x.best.mate > 0 && x.best.mate <= 3 && !(x.line.mate > 0)) return x.after < x.before - 0.35 ? 'blunder' : 'miss';
  // The opponent had just gone wrong and gets away with it
  if (last && last.loss >= LOSS.inaccuracy && x.loss >= 0.08 && x.after >= 1 - last.before - 0.05) return 'miss';
  if (x.loss <= LOSS.inaccuracy && x.trap) return 'tricky';
  return cost <= LOSS.good ? 'good' : cost <= LOSS.inaccuracy ? 'inaccuracy' : cost <= LOSS.mistake ? 'mistake' : 'blunder';
}
// ---- Accuracy and ratings ----
// Set so that games get about the accuracy that players know from the big chess sites
const moveScore = loss => 100 * Math.exp(-14 * clamp(loss, 0, 1));
const accuracyOf = losses => losses.length ? sum(losses.map(moveScore)) / losses.length : null;
// What players report: the rating that usually goes with an accuracy
const CURVE = [[0, 100], [40, 200], [50, 350], [55, 480], [60, 620], [65.5, 800], [70, 1080], [73.4, 1250], [80, 1500], [85, 1650], [90, 1800], [95, 2100], [98, 2400], [100, 2700]];
const ratingOf = acc => { const a = clamp(acc, 0, 100), i = Math.max(1, CURVE.findIndex(([x]) => x >= a)), [x0, y0] = CURVE[i - 1], [x1, y1] = CURVE[i]; return y0 + (y1 - y0) * (a - x0) / (x1 - x0); };
// The accuracy of a side counts the moves by how open the game still was: with 10% winning chances or more in full, in a decided game (where nearly every move looks perfect) a tenth. Checked on 14,700 sides of public games with known ratings: closer to the players' ratings, and about the same average as before.
const weightOf = x => clamp(Math.max(Math.min(x.before, 1 - x.before), Math.min(x.after, 1 - x.after)) / 0.1, 0.1, 1), scoreOf = loss => 100 * Math.exp(-11.5 * clamp(loss, 0, 1));
// The rating for one game. A few moves say little, so the rating that the player has anyway counts like USUAL open moves; without one there has to be enough to judge.
const USUAL = 10, gameRating = (acc, n = Infinity, own = 0) => own ? Math.round((n === Infinity ? ratingOf(acc) : (n * ratingOf(acc) + USUAL * clamp(own, 100, 2700)) / (n + USUAL)) / 50) * 50 : n < 4 ? null : Math.round(ratingOf(acc) / 50) * 50;
const force = b => b.reduce((n, x) => n + (x && !'pPkK'.includes(x) ? R.VALUE[x.toLowerCase()] : 0), 0);  // pieces on the board without pawns
function phaseOf(p, i) {
  const f = force(p.board); if (f <= 26) return 'endgame';
  const home = [1, 2, 5, 6].filter(s => 'NB'.includes(p.board[s] || '-')).length + [57, 58, 61, 62].filter(s => 'nb'.includes(p.board[s] || '-')).length;
  return i < 16 || (i < 24 && home >= 3) ? 'opening' : 'middlegame';
}
const CLASSES = ['brilliant', 'great', 'tricky', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder', 'forced'];
const SKILLS = ['opening', 'tactics', 'strategy', 'endgame'];
// Skills are measured where the game is still open: in a decided position nearly every move looks perfect
const open_ = x => Math.max(x.before, x.after) >= 0.1 && Math.min(x.before, x.after) <= 0.9;
// The parts of a game are not equally hard: EASE brings each skill to the scale of the whole game, so that an average player gets about the same number in all four. With few moves a skill stays close to the whole game.
const EASE = {opening: 0.45, tactics: 0.19, strategy: 0.58, endgame: 0.47}, STEADY = 4;
const skillOf = (s, losses, acc) => { const n = losses.length; return n < 4 || acc === null ? null : {accuracy: (n * accuracyOf(losses.map(l => l * EASE[s])) + STEADY * acc) / (n + STEADY), moves: n}; };
function report(g, looks, w, names, rev) {
  const sides = {}; const start = g.pos[0].turn === 'w' ? 0 : 1;
  for (const c of ['w', 'b']) {
    const mine = g.moves.map((_, i) => i).filter(i => ((i + start) % 2 === 0) === (c === 'w')), counts = Object.fromEntries(CLASSES.map(x => [x, 0])), groups = Object.fromEntries(SKILLS.map(x => [x, []]));
    for (const i of mine) {
      counts[names[i]]++; const x = w[i]; if (names[i] === 'forced' || !open_(x)) continue; const phase = phaseOf(g.pos[i], i);
      const m = g.moves[i], calm = rev && globalThis.Coach && ['mistake', 'miss', 'blunder'].includes(names[i]) && globalThis.Coach.trouble(rev, i).kind === 'plan', sharp = calm ? false : x.gap >= 0.10 || (x.best && x.best.mate) || ['mistake', 'miss', 'blunder', 'brilliant', 'great', 'tricky'].includes(names[i]) || (m.captured && !landsOnLast(g, i) && x.gap >= 0.05);
      if (phase === 'opening') groups.opening.push(x.loss); else if (phase === 'endgame') groups.endgame.push(x.loss);
      if (names[i] !== 'book' && sharp) groups.tactics.push(x.loss); else if (phase === 'middlegame') groups.strategy.push(x.loss);
    }
    const told = mine.filter(i => names[i] !== 'forced'), share = told.map(i => names[i] === 'book' ? 1 : weightOf(w[i])), n = sum(share), acc = told.length ? sum(told.map((i, j) => share[j] * scoreOf(names[i] === 'book' ? 0 : Math.max(w[i].loss, w[i].slip)))) / n : null;
    const skills = Object.fromEntries(SKILLS.map(s => [s, skillOf(s, groups[s], acc)]));
    sides[c] = {moves: mine.length, open: n, counts, accuracy: acc === null ? null : Math.round(acc * 10) / 10, rating: acc === null || mine.length < 5 ? null : gameRating(acc, n, g.game.ratings?.[c]), skills};
  }
  return sides;
}
// How good a skill was in this game, as one of the move names.
const grade = acc => acc >= 88 ? 'best' : acc >= 80 ? 'excellent' : acc >= 68 ? 'good' : acc >= 58 ? 'inaccuracy' : acc >= 45 ? 'mistake' : 'blunder';
// ---- The whole review ----
const weighAll = (g, looks, k) => g.moves.map((_, i) => looks[i] && looks[i + 1] ? {...weigh(g, looks, i, k), k} : null);
function finish(g, looks, w, k, threats) { const names = []; w.forEach((_, i) => names.push(nameMove(g, looks, w, i))); const rev = {...g, looks, weights: w, names, threats, k}; rev.sides = report(g, looks, w, names, rev); return rev; }
// Which moves deserve a second, longer look: everything that looks bad, is close to a limit, or may be great or brilliant. The marks during a game use the same rule.
const CLOSE = [LOSS.excellent, LOSS.good, LOSS.inaccuracy, LOSS.mistake], settled = x => (Math.min(x.before, x.after) > 0.94 || Math.max(x.before, x.after) < 0.06) && !mateSlip(x);  // settled: only a checkmate still matters
const doubtful = (g, x, i) => !(g.known[i + 1] && x.loss < 0.07) && x.slip >= 0.04 || !((g.known[i + 1] && x.loss < 0.07) || settled(x)) && (x.loss >= 0.04 || (x.loss > 0 && CLOSE.some(t => Math.abs(x.loss - t) < 0.006)) || (x.top && (x.gap >= 0.12 && x.before < 0.97 || Math.abs(x.before - x.after) >= 0.08)) || (x.loss <= 0.02 && x.after >= 0.45 && offered(g.pos[i], g.moves[i], g.pos[i + 1]).net >= 2));
async function run(game, {depth = 'normal', rating = 1200, onProgress = () => {}, group = 'review', rank = 2} = {}) {
  await loadBook().catch(() => {}); const g = unfold(game), n = g.moves.length, base = BUDGET[depth] || BUDGET.normal, looks = [], found = [], k = slope(rating), ask = g.pos.map((_, i) => i).filter(i => asks(g, i)); let done = 0, total = n + 1 + ask.length;
  const step = () => { done++; onProgress(Math.min(1, done / total)); };
  await Promise.all([...g.pos.map((_, i) => look(g, i, g.known[i] && i > 0 ? base / 3 : base, rank, group).then(r => { looks[i] = r; step(); })), ...ask.map(i => menace(g, i, rank, group).then(l => { found[i] = l; step(); }))]);
  let w = weighAll(g, looks, k);
  // Second look, four times as long, wherever the verdict matters or is close
  const again = new Set(); w.forEach((x, i) => { if (doubtful(g, x, i)) { again.add(i); again.add(i + 1); } });
  total += again.size; await Promise.all([...again].map(i => look(g, i, base * 4, rank, group).then(r => { looks[i] = r; step(); }))); w = weighAll(g, looks, k);
  // Traps: a move that is not the best, but whose natural-looking answer loses
  await Promise.all(w.map(async (x, i) => {
    const b = looks[i + 1]; if (x.top || x.loss <= LOSS.excellent || x.loss > LOSS.inaccuracy || b.over || b.lines.length < 2 || x.after < 0.3) return;
    const right = chanceOf(b.lines[0], k), next = chanceOf(b.lines[1], k); if (right - next < 0.14 || 1 - next < x.before) return;
    const naive = await globalThis.Engine.search({fen: g.game.start || R.START, moves: g.game.moves.slice(0, i + 1), lines: 1, depth: 2}, rank, group); const u = naive.lines[0] && naive.lines[0].pv[0];
    if (u && u !== b.lines[0].pv[0]) x.trap = u;
  }));
  return finish(g, looks, w, k, threatsOf(looks, found, k));
}
// A side line: the game up to 'base' moves, and then the moves us that somebody tries. They are named by the same rules as the moves of the game; everything before is taken from its review.
async function extend(rev, base, us, {group = 'try', rank = 0, depth = 'normal'} = {}) {
  const g = unfold({start: rev.game.start, moves: [...rev.game.moves.slice(0, base), ...us]}), k = rev.k, nodes = BUDGET[depth], looks = rev.looks.slice(0, base + 1), found = [], fresh = us.map((_, j) => base + j + 1);
  if (g.moves.length !== base + us.length) throw new Error('not a legal move'); if (looks[base].over && !rev.over[base]) looks.length = base;  // cannot happen: nobody moves after a checkmate
  if (looks[base]?.over || !looks[base]?.lines?.length) fresh.unshift(base);
  await Promise.all([...fresh.map(i => look(g, i, nodes, rank, group).then(r => { looks[i] = r; })), ...fresh.filter(i => i > base && asks(g, i)).map(i => menace(g, i, rank, group).then(l => { found[i] = l; }))]);
  const w = rev.weights.slice(0, base), weighFrom = () => { for (let i = base; i < g.moves.length; i++) w[i] = {...weigh(g, looks, i, k), k}; }; weighFrom();
  const again = new Set(); for (let i = base; i < g.moves.length; i++) if (doubtful(g, w[i], i)) { again.add(i); again.add(i + 1); }
  if (again.size) { await Promise.all([...again].map(i => look(g, i, nodes * 4, rank, group).then(r => { looks[i] = r; }))); weighFrom(); }
  const names = rev.names.slice(0, base); for (let i = base; i < g.moves.length; i++) names.push(nameMove(g, looks, w, i));
  const threats = (rev.threats || []).slice(0, base + 1), own = threatsOf(looks, found, k); own.forEach((l, i) => { threats[i] = l; }); return {...g, looks, weights: w, names, threats, k, sides: rev.sides};
}
// The engine's findings as a short text, to be saved with the game, and back
const pack = rev => JSON.stringify({k: rev.k, threats: rev.threats && rev.threats.map((l, i) => l ? [i, l.mate ? 'M' + l.mate : l.cp, l.pv.join(' ')] : 0).filter(Boolean), traps: rev.weights.map((x, i) => x.trap ? [i, x.trap] : 0).filter(Boolean), looks: rev.looks.map(l => l.over ? l.over : l.lines.map(x => [x.mate !== undefined ? 'M' + x.mate : x.cp, x.pv.slice(0, 12).join(' ')]))});
async function open(game, text) {
  await loadBook().catch(() => {}); const d = JSON.parse(text), g = unfold(game); if (d.looks.length !== g.pos.length) throw new Error('the saved review does not fit the game');
  const line = (v, pv) => ({...(typeof v === 'string' ? {mate: +v.slice(1)} : {cp: v}), pv: pv.split(' ')}), looks = d.looks.map(l => typeof l === 'string' ? {over: l, lines: []} : {lines: l.map(([v, pv]) => line(v, pv))}), w = weighAll(g, looks, d.k); for (const [i, u] of d.traps) w[i].trap = u;
  const threats = d.threats && d.threats.reduce((l, [i, v, pv]) => (l[i] = line(v, pv), l), []); return finish(g, looks, w, d.k, threats);  // reviews from before have no threats
}
// The name of a single move while the game is still going on (needs a look at the positions around it and at the one before)
function live(g, looks, i, rating) { const k = slope(rating), w = []; for (const j of [i - 1, i]) if (j >= 0 && looks[j] && looks[j + 1]) w[j] = {...weigh(g, looks, j, k), k}; return w[i] ? {name: nameMove(g, looks, w, i), ...w[i]} : null; }
// Score of a position for White, for the bar and the graph
function whiteLine(rev, i) {
  const a = rev.looks[i], turn = rev.pos[i].turn; if (a.over) return a.over === 'checkmate' ? {mate: turn === 'w' ? -0 : 0, done: turn === 'w' ? 'b' : 'w'} : {cp: 0};
  if (rev.over[i]) return {cp: 0}; return turn === 'w' ? a.lines[0] : flip(a.lines[0]);
}
const whiteChance = (line, k = 0.0035) => line.done ? (line.done === 'w' ? 1 : 0) : chanceOf(line, k);
globalThis.Review = {run, extend, doubtful, pack, open, live, look, unfold, loadBook, bookAt, report, whiteLine, whiteChance, chanceOf, flip, show, pawns, slope, grade, ratingOf, gameRating, accuracyOf, moveScore, phaseOf, force, landsOnLast, offered, mateSlip, threatsOf, CLASSES, SKILLS, BAD, BUDGET};
})();
