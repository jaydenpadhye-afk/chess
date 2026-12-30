// Puzzles: the path with its levels, the daily puzzle, Puzzle Sprint, practice by theme, and the screen on which all of them are solved.
// What is remembered: Store.part('puzzles') = {rating, n, best, streak, bestStreak, solved, points, seen, missed, themes, history, rush, days, last, max}
(() => {
const R = globalThis.Rules, {h, art, icon, pic, sentence, spoken, header, sheet, go, screens, page, section, rail, tile, entry, deed, mini, meter, change, count, choice, dayOf} = globalThis.UI;
const DAY = 864e5, later = ms => new Promise(ok => setTimeout(ok, ms)), num = (x, d = 0) => typeof x === 'number' && Number.isFinite(x) ? x : d, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), anyOf = l => l[Math.floor(Math.random() * l.length)];
const side = c => c === 'w' ? 'White' : 'Black', digits = n => n.toLocaleString('en'), clockText = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const sign = (colour, d) => `<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12.6" r="11.4" fill="#0003"/><circle cx="12" cy="12" r="11.4" fill="${colour}"/><path d="${d}" fill="#fff" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/></svg>`;
const CHECK = 'M5.8 12.5 8 10.3 10.4 12.7 16.1 7 18.3 9.2 10.4 17.1Z', CROSS = 'M7.2 9.3 9.3 7.2 12 9.9 14.7 7.2 16.8 9.3 14.1 12 16.8 14.7 14.7 16.8 12 14.1 9.3 16.8 7.2 14.7 9.9 12Z';
const SIGN = {right: sign('#81b64c', CHECK), wrong: sign('#fa412d', CROSS), helped: sign('#e39a1e', CHECK), idea: Icons.badge('best')}, TINT = {right: '#9bc23f99', wrong: '#fa412d85'};
// ---- The puzzles: rows of [fen, moves, rating, themes, last]. The first move is the player's. The number of a row never changes. ----
// last is the opponent's move that led to the position, as a note for Rules.unplay ("d4e5xn"); the first 519 rows have none. The fen is always the position after it.
let list = null, loading = null, shelves = null;
const load = () => list ? Promise.resolve(list) : loading ||= fetch('puzzles.json').then(r => { if (!r.ok) throw new Error('puzzles.json: ' + r.status); return r.json(); }).then(async x => { await later(0); list = x; const all = sorted(); await later(0); shelf(all); await later(0); return x; }).catch(e => { loading = null; throw e; });  // in four steps, so that a slow phone can answer in between
const sound = i => Number.isInteger(i) && Array.isArray(list?.[i]) && typeof list[i][1] === 'string', ratingOf = i => list[i][2], themesOf = i => String(list[i][3] || '').split('|').filter(Boolean);
// Made once: the numbers of all puzzles by rating, and the same for every theme. So nothing has to go through thousands of rows again.
// path: both once more for the everyday mix. There are enough named mates and endgames to practice every kind of them. With all of them on the way, half of the puzzles there would be mates and half would be endgames, so only some come there: now about three in ten are mates, one in ten a rare one, and one in three is an endgame (test/mix.js).
const RARE = /^(?!Back-rank).* mate$|^(Castling|En passant|Underpromotion|Collinear move)$/;
const sorted = () => { const all = []; for (let i = 0; i < list.length; i++) if (sound(i)) all.push(i); return all.sort((a, b) => ratingOf(a) - ratingOf(b)); };
function shelf(all) {
  if (shelves) return shelves; all ||= sorted(); const themes = new Map(), path = {all: [], themes: new Map()}, sets = new Map(), of = (m, t) => { if (!m.has(t)) m.set(t, []); return m.get(t); };
  for (const i of all) {
    const k = list[i][3]; let set = sets.get(k); if (!set) { const t = themesOf(i); sets.set(k, set = {whole: t.map(x => of(themes, x)), path: [path.all, ...t.map(x => of(path.themes, x))], every: t.some(x => RARE.test(x)) ? 6 : t.includes('Endgame') ? 3 : t.some(x => /^Mate in/.test(x)) ? 2 : 1}); }
    for (const l of set.whole) l.push(i); if (i % set.every === 0) for (const l of set.path) l.push(i);
  }
  return shelves = {all, themes, path};
}
function open(i) {  // a puzzle with all its positions. was and foe: the position before the opponent's last move and that move, if the row has it; last: its squares
  const line = list[i][1].split(' '), pos = [R.fromFen(list[i][0])], moves = []; for (const u of line) { const p = pos[pos.length - 1], m = R.fromUci(p, u); if (!m) break; moves.push(m); pos.push(R.play(p, m)); } if (moves.length && moves.length % 2 === 0) { moves.pop(); pos.pop(); }
  const back = R.unplay(pos[0], list[i][4]); return {i, fen: list[i][0], line: line.slice(0, moves.length), pos, moves, me: pos[0].turn, was: back?.pos, foe: back?.move, last: back && [back.move.from, back.move.to]};
}
// One idea for every theme. Themes without a line here work, too.
const IDEA = {
  'Mate in 1': 'Look at every check first.', 'Mate in 2': 'A check, an answer, checkmate. Try the forcing moves first.', 'Mate in 3': 'Three moves to the end. Follow every check.', 'Mate in 4': 'A long hunt. Follow every check to the end.', 'Mate in 5': 'Five moves to the end. Leave the king no time to breathe.', 'Mate in 6': 'Six moves to the end. Every check brings the king closer to it.', 'Back-rank mate': 'A king behind its own pawns can be caught on the last rank.', 'Smothered mate': 'A knight mates a king that its own pieces lock in.',
  'Opera mate': 'A rook gives checkmate, and a bishop protects it.', 'Pillsbury’s mate': 'A rook gives checkmate on an open line, and a bishop takes the way out.', 'Morphy’s mate': 'A bishop gives checkmate, and a rook locks the king in.', 'Balestra mate': 'A bishop gives checkmate, and the queen takes the last ways out.', 'Corner mate': 'A rook or a queen locks the king in, and a knight gives checkmate.', 'Triangle mate': 'Queen and rook stand right next to the king. The three form a triangle.', 'Swallow’s tail mate': 'The queen stands right next to the king, and its own pieces block both ways back.', 'Epaulette mate': 'Pieces on both sides of the king leave it no way out.', 'Blind swine mate': 'Two rooks side by side mate the king.',
  'Anastasia’s mate': 'A knight takes the squares beside the king, and a rook mates it at the edge.', 'Arabian mate': 'A knight and a rook mate the king in the corner.', 'Boden’s mate': 'Two bishops on crossing lines mate the king.', 'Double bishop mate': 'Two bishops side by side mate the king.', 'Dovetail mate': 'The queen mates from the next square, and the king’s own pieces block its way out.', 'Hook mate': 'A rook, a knight and a pawn protect each other and mate the king.', 'Kill box mate': 'Queen and rook lock the king in a small box.', 'Vukovic mate': 'A protected rook mates the king at the edge, and a knight takes the last squares.',
  Fork: 'One piece attacks two targets at once.', Pin: 'A pinned piece cannot leave without losing what stands behind it.', Skewer: 'The piece in front has to move, and the one behind it falls.', 'Discovered attack': 'One piece steps aside, and the one behind it attacks.', 'Discovered check': 'One piece steps aside, and the one behind it gives check.', 'Double check': 'Two pieces give check at once, so the king has to move.', 'Trapped piece': 'A piece without a safe square can be won.', 'Hanging piece': 'Something stands there without protection.',
  Sacrifice: 'Give something up to get more back.', Promotion: 'Bring the pawn to the last rank.', 'Quiet move': 'No check and no capture, but strong all the same.', 'Check first': 'Start with a check.', 'Win material': 'Come out with more than you put in.', 'Deep calculation': 'Follow the line to its end before you move.', Deflection: 'Pull a defender away from its job.', Attraction: 'Lure a piece to a bad square.', 'Defensive move': 'Find the move that holds everything together.',
  'Remove the defender': 'Take the piece that protects the target.', 'In-between move': 'Before you take back, play something even stronger.', Interference: 'Put a piece between two of theirs, so that one no longer protects the other.', Clearance: 'Move a piece out of the way, so that another one can use its place.', 'X-ray attack': 'A piece works right through another one that stands in its way.', Zugzwang: 'They have to move, and every move makes it worse.', Underpromotion: 'A new queen is not always best. Think of a knight, a rook or a bishop.', 'En passant': 'A pawn can take a pawn that has just run past it.', Castling: 'The king gets to safety, and the rook joins the attack.', 'Collinear move': 'Two pieces look at each other on one line, and one moves along it without taking.',
  'Advanced pawn': 'A pawn close to the last rank is a big threat.', 'Exposed king': 'A king without its pawns is easy to attack.', 'Attack on f2 or f7': 'Early in the game only the king protects this pawn.', 'Kingside attack': 'Attack a king that has castled on the short side.', 'Queenside attack': 'Attack a king that has castled on the long side.',
  Opening: 'Tactics from the first moves of a game.', Middlegame: 'Many pieces, many chances.', Endgame: 'Few pieces are left, and every move counts.', 'Pawn endgame': 'Only kings and pawns are left. Count the moves.', 'Rook endgame': 'Rooks and pawns: a busy rook is worth a lot.', 'Bishop endgame': 'Bishops and pawns: look at the color of the squares.', 'Knight endgame': 'Knights and pawns: watch out for forks.', 'Queen endgame': 'Queens and pawns: look at every check first.', 'Queens and rooks': 'Only the big pieces are left, and no king is safe.',
}, BROAD = ['Middlegame', 'Opening', 'Endgame', 'Win material', 'Check first', 'Deep calculation', 'Sacrifice', 'Quiet move'];
const nice = t => t.replace(/(^|[ -])([a-z]+)(?!\d)/g, (x, a, b) => ['in', 'a', 'an', 'of', 'on', 'or', 'the', 'and'].includes(b) ? x : a + b[0].toUpperCase() + b.slice(1));  // as a heading
const broken = z => { if (z.moves.length) return false; console.warn('puzzle', z.i, 'has no legal solution'); list[z.i] = shelves = null; return true; };  // a damaged row is left out from then on
const mainTheme = (i, t = themesOf(i)) => t.find(x => / mate$/.test(x)) || t.find(x => !BROAD.includes(x)) || [...BROAD].reverse().find(x => t.includes(x)) || t[0] || '';
// ---- What is remembered ----
const P = () => Store.part('puzzles'), GROWS = ['points', 'solved', 'best', 'bestStreak'], most = k => Math.max(num(P()[k]), num(P().max?.[k]));
const startRating = () => clamp(Math.round(Store.level()) - 200, 600, 1500), rating = () => num(P().rating, startRating());
const cut = (o, n, age = x => num(x?.at)) => { const k = Object.keys(o || {}); if (k.length > n) for (const x of k.sort((a, b) => age(o[a]) - age(o[b])).slice(0, k.length - n)) delete o[x]; };
// Numbers that only grow stand a second time under max, where the higher one always wins: no level gets lost when two devices were used without a connection.
// seen keeps the last 3,000 puzzles, about 105 KB: at 100 a day that is 30 days, as long as near() holds a solved one back. All of it goes to the cloud in one piece after every puzzle, so it should not be much more.
function save() { const p = P(), m = p.max ||= {}; for (const k of GROWS) m[k] = p[k] = most(k); cut(p.seen, 3000); cut(p.days, 800); cut(p.missed, 80, x => num(x?.at) - (x?.done ? 1e12 : 0)); if (p.history?.length > 400) p.history = p.history.slice(-400); Store.savePart('puzzles'); }
// One puzzle counts once. ok: solved without any help. Returns by how much the rating changed.
function record(i, ok, rated = true) {
  const p = P(), at = Date.now(), had = (p.missed ||= {})[i]; let diff = 0; (p.seen ||= {})[i] = {at, ok: ok ? 1 : 0};
  if (rated) {
    const r = rating(), n = num(p.n), next = Math.max(100, r + (n < 20 ? 40 : 24) * ((ok ? 1 : 0) - 1 / (1 + 10 ** ((ratingOf(i) - r) / 400)))); diff = Math.round(next) - Math.round(r); if (!Array.isArray(p.history)) p.history = []; if (!p.history.length) p.history.push([at - 1000, Math.round(r)]);
    p.rating = Math.round(next * 10) / 10; p.n = n + 1; p.history.push([at, Math.round(next)]); if (p.n >= 10) p.best = Math.max(most('best'), Math.round(next));
    p.streak = ok ? num(p.streak) + 1 : 0; p.bestStreak = Math.max(most('bestStreak'), p.streak); p.last = [...(Array.isArray(p.last) ? p.last : []), ok ? 1 : 0].slice(-12);
    for (const t of themesOf(i)) { const x = (p.themes ||= {})[t] ||= {n: 0, ok: 0, at: 0}; x.n = num(x.n) + 1; x.ok = num(x.ok) + (ok ? 1 : 0); x.at = at; }
  }
  if (!ok) p.missed[i] = {at, n: num(p.n), x: (had?.done ? 0 : num(had?.x)) + 1}; else if (had && !had.done) p.missed[i] = {at, done: 1}; return diff;
}
const missedList = () => Object.entries(P().missed || {}).filter(([i, m]) => m && !m.done && (!list || sound(+i))).sort((a, b) => num(b[1].at) - num(a[1].at)).map(([i]) => +i);
// ---- Points, levels, tiers: five levels in every tier; each one is a little longer than the one before. Legend goes on forever. ----
const TIER = 5, PLAIN = 7 * TIER, starts = [0], lengthOf = k => { const x = k < PLAIN ? 30 * 1.16 ** k : 5000, step = x < 400 ? 5 : 50; return Math.round(x / step) * step; }, startOf = k => { while (starts.length <= k) starts.push(starts[starts.length - 1] + lengthOf(starts.length - 1)); return starts[k]; };
const levelNo = k => ({k, tier: Math.min(7, Math.floor(k / TIER)), level: k < PLAIN ? k % TIER + 1 : k - PLAIN + 1, from: startOf(k), to: startOf(k + 1)}), levelAt = points => { let k = 0; while (points >= startOf(k + 1)) k++; const l = levelNo(k); return {...l, points, part: (points - l.from) / (l.to - l.from)}; };
const levelName = l => `${Art.TIERS[l.tier][0]} ${l.level}`, levelPic = l => Art.piece(l.tier, l.level);
// Harder puzzles are worth more; there is a bonus for being quick and for a streak. With help it is half.
function worth(i, ms, half) { const base = clamp(Math.round(5 + (ratingOf(i) - 500) / 100), 5, 24); if (half) return {all: Math.max(2, Math.round(base / 2)), base, half}; const own = (list[i][1].split(' ').length + 1) / 2, s = num(P().streak), fast = ms < (8 + 7 * own) * 1000 ? 4 : ms < (18 + 14 * own) * 1000 ? 2 : 0, row = s >= 20 ? 5 : s >= 10 ? 3 : s >= 5 ? 2 : s >= 3 ? 1 : 0; return {all: base + fast + row, base, fast, row}; }
// Adds points; returns the number of the new level when one was reached
function earn(n) { const p = P(), before = levelAt(most('points')).k; p.points = most('points') + n; const now = levelAt(p.points).k; return now > before ? now : 0; }
// ---- Which puzzle comes next ----
// Puzzles near a rating. New ones come first, but one from long ago is better than a new one that is much too easy or too hard.
// l: numbers by rating. The way goes from the rating in both directions; it ends where even a new puzzle would be worse than what was found.
function* around(target, l) { let a = 0, b = l.length; while (a < b) { const m = a + b >> 1; if (ratingOf(l[m]) < target) a = m + 1; else b = m; } for (a--; a >= 0 || b < l.length;) { const x = a < 0 ? Infinity : target - ratingOf(l[a]), y = b < l.length ? ratingOf(l[b]) - target : Infinity; yield x <= y ? [x, l[a--]] : [y, l[b++]]; } }
const daysAgo = i => { const x = P().seen?.[i]; return x ? (Date.now() - num(x.at)) / DAY : Infinity; };
function near(target, l, last = -1, spread = 6) {
  const best = []; for (const [far, i] of around(target, l)) { if (best.length === spread && far >= best[spread - 1][0]) break; if (i === last) continue; const days = daysAgo(i), x = far + (days < 2 ? 3000 : days < 30 ? 500 : days < Infinity ? 140 : 0); let k = best.length; while (k && best[k - 1][0] > x) k--; best.splice(k, 0, [x, i]); if (best.length > spread) best.pop(); }
  return best.length ? anyOf(best)[1] : -1;
}
const rateOf = x => (num(x?.ok) + 2) / (num(x?.n) + 4), isWeak = x => num(x?.n) >= 3 && rateOf(x) < .6;
let second = false;  // the puzzle before was a second chance
function choose(mode, theme, last = -1) {
  const p = P(), r = rating(), n = num(p.n), {all, themes} = mode === 'theme' ? shelf() : shelf().path, other = i => i !== last;
  if (mode === 'theme') { const l = themes.get(theme) || [], i = near(r, l, last); return {i: i >= 0 ? i : near(r, l), why: IDEA[theme] || 'All puzzles here have this theme.'}; }
  const due = second ? [] : Object.entries(p.missed || {}).filter(([i, m]) => m && !m.done && sound(+i) && other(+i) && num(m.x) < 4 && ratingOf(+i) < r + 400 && (n - num(m.n) >= 6 || Date.now() - num(m.at) > DAY)).sort((a, b) => num(a[1].at) - num(b[1].at));
  if (due.length && Math.random() < .6) { second = true; return {i: +due[0][0], why: 'Second chance: you missed this one earlier.'}; } second = false;
  if (n > 4 && Math.random() < .65) {
    const w = []; let sum = 0; for (const [t, l] of themes) { const v = ((1 - rateOf(p.themes?.[t])) ** 2 + .02) * (BROAD.indexOf(t) >= 0 && BROAD.indexOf(t) < 4 ? .3 : 1) * Math.min(1, l.length / 600); w.push([t, v]); sum += v; }  // the fewer puzzles a theme has, the less often it comes
    let x = Math.random() * sum; const t = (w.find(([, v]) => (x -= v) < 0) || w[0])[0], weak = isWeak(p.themes?.[t]), i = near(weak ? r - 60 : r, themes.get(t), last); if (i >= 0 && Math.abs(ratingOf(i) - r) < 350 && daysAgo(i) >= 30) return {i, why: weak ? 'Picked for you: one of your weak spots.' : num(p.themes?.[t]?.n) < 3 ? 'Picked for you: something you have not seen often.' : 'Picked for you: a bit of everything.'};
  }
  const i = near(r + 30, all, last); return {i, why: n ? 'Matched to your rating.' : 'We start easy and find your level.'};
}
// The daily puzzle: the same all day, harder at the weekend. Only the first 519 rows take part, so that it stays the same when more puzzles are added. Every day of the week has rows of its own, and none comes twice within 49 weeks.
const WEEK = [[381, 105], [45, 49], [94, 49], [143, 49], [192, 49], [241, 49], [290, 91]];
function dailyOf(day = dayOf()) { const [y, m, d] = String(day).split('-').map(Number), t = Math.round(Date.UTC(y, m - 1, d) / DAY), [from, n] = WEEK[new Date(t * DAY).getUTCDay()]; let i = from + Math.floor(t / 7) * 17 % n; while (list && !sound(i) && i < list.length) i++; return i; }
const longDay = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString('en', {weekday: 'long', month: 'long', day: 'numeric'}); };
// ---- What a puzzle was about, in words. Everything is checked on the board first; what cannot be checked is left out. ----
// What a line is about when there is no tactic in it: a piece without a way out, a trade into a pawn ending, a pawn that runs, the only legal answer. own: the player's moves with the positions before and after.
// jail() comes before weaker reasons, idea after all others, and stop is about the last position. Each is a sentence or ''.
// In these puzzles with zugzwang the other side is out of good moves only after the player's second, third or fourth move, not after the first (checked with Stockfish).
const LATER = Object.entries({1: '5394 5669 5681 5720 5721 5940 5941 5995 6014 6097 6100 6353 6404 6418 6442 6525 6588 6687 7230 7401 7441 7846 8239 8547 8574 9233 9375 9653 9696 9815 9842 9904 10253 10490 10496 11575 11663 11830 11940 12104 12226 12337 12779 12935 12938 12958 13334 13360 13444 13487 13634 13635 13667 13791 13814 14248 14349 14403 14605 14761 14885 14964 15049 15059 15295 15346 15447 15448', 2: '5537 5653 5909 6091 6997 7132 8256 9183 9593 10360 10871 11178 11306 11955 12643 13203 13798 13853 13896 13944 13976 14041 14099 14150 14601 14777 15294 15353 15388 15417', 3: '6088 11394 12155 12496 13268 14181 14647 15045 15441'}).flatMap(([k, l]) => l.split(' ').map(i => [+i, +k])), squeeze = i => LATER.find(x => x[0] === i)?.[1] || 0;
function grounds(z, own, san) {
  const foe = R.other(z.me), low = x => x.toLowerCase(), W = Coach.WORD, N = R.nameOf, first = own[0], then = own[1], last = own[own.length - 1], end = last.q, reply = z.moves[1], zug = themesOf(z.i).includes('Zugzwang');
  const men = (p, c) => p.board.filter(x => x && !'kp'.includes(low(x)) && (!c || R.colourOf(x) === c)).map(low).sort().join(''), row = (s, c) => c === 'w' ? s >> 3 : 7 - (s >> 3), far = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));
  const pawns = (p, c) => p.board.map((x, s) => x && low(x) === 'p' && R.colourOf(x) === c ? s : -1).filter(s => s >= 0), ahead = (s, c) => Array.from({length: 7 - row(s, c)}, (x, i) => s + (c === 'w' ? 8 : -8) * (i + 1));
  const free = (p, c) => pawns(p, c).filter(s => Coach.passed(p.board, s) && ahead(s, c).every(t => !p.board[t])).map(s => ({s, goal: ahead(s, c).at(-1), steps: 7 - row(s, c) - (row(s, c) === 1 ? 1 : 0)}));
  // Every square the piece can reach costs it: at least a pawn is lost there after all trades. It must be under attack, too, and no check may be on the board.
  const cost = (p, s) => Math.max(0, ...R.legal(p).filter(m => m.captured && m.to === s).map(m => R.exchange(p, m)));
  const jailed = (q, s) => cost({...q, turn: z.me, ep: -1}, s) >= 2 && R.legal(q).filter(m => m.from === s).every(m => cost(R.play(q, m), m.to) - (m.captured ? R.VALUE[low(m.captured)] : 0) >= 1);
  // A piece that is lost because it cannot get away: one that is taken later in the line, or, after a last move that takes nothing, one that stands trapped then.
  // It is followed back through the line; the move that is named is the first one after which it had no way out. Nothing is said when it had none before that either.
  const jail = () => {
    const prey = own.slice(1).filter(y => y.m.captured).map(y => [y.k, y.m.to]), hits = []; if (!last.m.captured) end.board.forEach((y, s) => { if (y && R.colourOf(y) === foe) prey.push([z.moves.length, s]); });
    for (let [k, s] of prey) {
      let hit = null, gone = false;  // gone: the piece that made the move was taken at once, so it did not trap anything
      while (--k >= 0) {
        const m = z.moves[k], x = own[k >> 1]; if (k % 2) { gone = m.captured && m.to !== s && m.to === x.m.to; if (m.to === s) s = m.from; continue; }
        if (gone && hit || R.inCheck(x.q)) continue; if (!'nbrq'.includes(low(x.q.board[s] || '-')) || !jailed(x.q, s)) break; hit = {x, s};
      }
      if (hit && !(hit.x.p.board[hit.s] === hit.x.q.board[hit.s] && !R.inCheck(hit.x.p) && jailed({...hit.x.p, turn: foe, ep: -1}, hit.s))) hits.push(hit);
    }
    const h = hits.sort((a, b) => a.x.k - b.x.k || R.VALUE[low(b.x.q.board[b.s])] - R.VALUE[low(a.x.q.board[a.s])])[0]; if (!h) return '';
    const {x, s} = h, what = `${W[low(x.q.board[s])]} on ${N(s)}`, bare = x.q.board.slice(); bare[s] = ''; const by = R.attackers(bare, R.kingOf(bare, foe), z.me);  // who would attack the king if the piece went away
    return by.includes(x.m.to) ? `${san(x)} pins the ${what} to the king.` : by.length && R.attacksFrom(x.q.board, x.m.to).includes(s) ? `${san(x)} attacks the ${what}, which is pinned to the king.` : `${san(x)} leaves the ${what} without a safe square.`;
  };
  let idea = '', stop = '';
  // The last position: a pawn that becomes a queen next whatever the other side plays, or that no king can catch (the rule of the square)
  for (const {s, goal, steps} of free(end, z.me).sort((a, b) => a.steps - b.steps)) {
    if (stop) break; const next = steps === 1 && R.legal(end).every(r => { const q = R.play(end, r), m = R.legal(q).find(m => m.from === s && m.promo === 'q'); if (!m) return false; const e = R.play(q, m); return !R.legal(e).some(x => x.to === goal); });
    if (next) stop = `The pawn on ${N(s)} becomes a queen next, and nothing can stop it.`;
    else if (!men(end, foe) && far(R.kingOf(end.board, foe), goal) > steps + 1 && !free(end, foe).some(x => x.steps <= steps)) stop = `The king is too far away to catch the pawn on ${N(s)}.`;
  }
  const mine = men(z.pos[0], z.me), i = z.moves.findIndex(m => m.captured && low(m.captured) !== 'p'), gave = low(first.m.piece) === 'p' && reply?.captured && reply.to === first.m.to;
  // A move that gives check or threatens mate, a dearer piece takes the one that moved, and is taken back
  const mates = q => !R.inCheck(q) && R.legal({...q, turn: z.me, ep: -1}).find(m => { const e = R.play({...q, turn: z.me, ep: -1}, m); return R.inCheck(e) && !R.legal(e).length; });
  let hit = null; for (const [k, x] of own.entries()) { const r = z.moves[x.k + 1], y = own[k + 1]; if (hit || !y || r.to !== x.m.to || y.m.to !== r.to || R.VALUE[low(r.piece)] <= R.VALUE[low(x.m.piece)]) continue; const m = !R.inCheck(x.q) && mates(x.q); if (m || R.inCheck(x.q)) hit = {x, r, y, why: m ? `threatens ${R.san({...x.q, turn: z.me, ep: -1}, m)}` : 'gives check'}; }
  if (first.m.kind === 'castle') idea = `${san(first)} moves the king and the rook at the same time.`;
  else if (first.m.kind === 'ep') idea = `${san(first)} takes the pawn that has just moved two squares.`;
  else if (mine && mine === men(z.pos[0], foe) && !men(end)) idea = `${san(own[i >> 1])} trades the ${mine.length === 1 ? W[mine] + 's' : 'last pieces'}, and only kings and pawns are left.`;
  // The piece that moved attacks the king and something dearer, which can only take it and is taken back
  else if (then?.m.captured && reply.to === first.m.to && then.m.to === first.m.to && reply.piece && R.VALUE[low(reply.piece)] > R.VALUE[low(first.m.piece)] && R.attackers(first.q.board, first.m.to, z.me).length && [R.kingOf(first.q.board, foe), reply.from].every(s => R.attacksFrom(first.q.board, first.m.to).includes(s))) idea = `${san(first)} attacks the king and the ${W[low(reply.piece)]} at the same time, and the ${W[low(first.m.piece)]} is protected.`;
  else if (hit) idea = `${san(hit.x)} ${hit.why}, and after ${Coach.FOE}${R.san(hit.x.q, hit.r)}, ${san(hit.y)} takes the ${W[low(hit.r.piece)]}.`;
  else if (then?.m.captured && low(then.m.captured) !== 'p' && R.legal(first.q).length === 1) idea = `${san(first)} leaves only one legal move, and then ${san(then)} takes the ${W[low(then.m.captured)]}.`;
  else if (gave && !men(end) && free(end, z.me).length && !pawns(z.pos[0], z.me).some(s => Coach.passed(z.pos[0].board, s))) idea = `${san(first)} gives up a pawn to get a passed pawn.`;
  else if (zug) idea = `After ${san(own[squeeze(z.i)])} ${side(foe)} has to move, and every move makes things worse.`;
  else if (!men(end) && low(last.m.piece) === 'k' && last.m.captured && own.length > 1 && z.moves[last.k - 1].to !== last.m.to) idea = `The king goes for the ${W[low(last.m.captured)]} on ${N(last.m.to)} and takes it.`;
  else if (R.inCheck(first.p)) idea = first.m.captured && R.attackers(first.p.board, R.kingOf(first.p.board, z.me), foe).includes(first.m.to) ? `${san(first)} takes the ${W[low(first.m.captured)]} that gave check.` : first.m.captured && low(first.m.captured) !== 'p' ? '' : `${san(first)} is the only good answer to the check.`;
  // The last resort: a protected pawn that attacks two pieces, or a piece that goes for a pawn and takes it later
  const aim = () => {
    const to = first.m.to, hits = R.attacksFrom(first.q.board, to).filter(s => first.q.board[s] && R.colourOf(first.q.board[s]) === foe && !'kp'.includes(low(first.q.board[s]))).sort((a, b) => R.VALUE[low(first.q.board[b])] - R.VALUE[low(first.q.board[a])]);
    if (low(first.m.piece) === 'p' && hits.length === 2 && R.legal(first.q).every(r => r.to !== to || R.exchange(first.q, r) <= -1)) { const [a, b] = hits.map(s => W[low(first.q.board[s])]); return `${san(first)} attacks ${a === b ? `two ${a}s` : `the ${a} and the ${b}`} at the same time.`; }
    if (low(first.m.piece) === 'p') return ''; let at = to; for (const x of own.slice(1)) { if (x.m.from !== at) continue; at = x.m.to; const v = x.m.captured; if (v && low(v) === 'p' && first.p.board[at] === v && !R.attacksFrom(first.p.board, first.m.from).includes(at)) return `${san(first)} goes for the pawn on ${N(at)}.`; } return '';
  };
  return {jail, idea, stop, aim};
}
const play = (p, line) => { const l = []; for (const u of line) { const m = R.fromUci(p, u); if (!m) break; l.push(m); p = R.play(p, m); } return l; };
// tail: how the game goes on after the last move, as the engine sees it, {pv, cp or mate} for the side to move, or null
function story(z, tail) {
  const own = z.moves.map((m, k) => ({m, k, p: z.pos[k], q: z.pos[k + 1]})).filter(x => x.k % 2 === 0), end = z.pos[z.pos.length - 1], first = own[0], last = own[own.length - 1], foe = R.other(z.me), out = [], san = x => R.san(x.p, x.m), low = x => x.toLowerCase(), W = Coach.WORD;
  const guards = (p, s) => R.attackers(p.board, s, foe), did = x => { const prev = x.k ? z.moves[x.k - 1] : z.foe, d = Coach.deeds(x.p, x.m, {prev}).filter(d => d.theme !== 'free'), t = x.m.captured && low(x.m.captured), loose = !guards(x.q, x.m.to).length; if (t && !(prev?.captured && prev.to === x.m.to) && R.exchange(x.p, x.m) >= 1) d.push({theme: 'free', loose, text: loose ? `takes a ${W[t]} that nobody protects` : t === 'p' ? 'wins a pawn' : `takes the ${W[t]}`}); return d; };  // captures are judged here, so that the words of the coach may change
  const does = own.map(did), find = (k, ...themes) => does[k].find(d => themes.includes(d.theme)), gift = R.legal(first.q).some(r => r.to === first.m.to) && find(0, 'sacrifice'), took = first.m.captured && low(first.m.captured);
  if (!R.legal(end).length && R.inCheck(end)) {
    const n = own.length, K = R.kingOf(end.board, foe), to = last.m.to, piece = low(end.board[to]), dist = Math.max(Math.abs((K & 7) - (to & 7)), Math.abs((K >> 3) - (to >> 3))), home = foe === 'w' ? 0 : 7, around = R.KING[K], front = around.filter(s => Math.abs((s >> 3) - home) === 1), mine = s => end.board[s] && R.colourOf(end.board[s]) === foe;
    const given = n > 1 && z.moves[1].captured && z.moves[1].to === first.m.to && low(first.m.piece) !== 'p' && R.VALUE[low(first.m.piece)] > (took ? R.VALUE[took] : 0) + .5; const later = !(gift || given) && own.slice(1, -1).find((x, k) => { const r = z.moves[x.k + 1], y = own[k + 2]; return r.captured && r.to === x.m.to && low(x.m.piece) !== 'p' && R.VALUE[low(x.m.piece)] >= (x.m.captured ? R.VALUE[low(x.m.captured)] : 0) + (y.m.captured && y.m.to === r.to ? R.VALUE[low(y.m.captured)] : 0) + 2; });
    const calm = !(gift || given || later) && own.slice(0, -1).map((x, k) => ({x, d: does[k].find(d => d.mate)})).find(c => c.d && !R.inCheck(c.x.q));
    out.push(n > 1 && (gift || given) ? `${san(first)} ${gift ? gift.text : `gives up the ${W[low(first.m.piece)]}`}, and it is checkmate in ${n}.` : later ? `${san(later)} gives up the ${W[low(later.m.piece)]}, and it is checkmate ${n - later.k / 2 === 2 ? 'on the next move' : `in ${n - later.k / 2}`}.` : calm ? `${san(calm.x)} ${calm.d.text}.` : 'Checkmate!');
    const at = R.attackers(end.board, K, z.me), held = at.length === 1 && at[0] === to ? R.attackers(end.board, to, foe).find(s => { if (s === K) return false; const b = end.board.slice(); b[to] = b[s]; b[s] = ''; return R.attackers(b, K, z.me).length; }) : undefined; if (held !== undefined) out.push(`The ${W[low(end.board[held])]} on ${R.nameOf(held)} is pinned and cannot take the ${W[piece]}.`);
    if (piece === 'n' && around.every(mine)) out.push('The king is locked in by its own pieces: a smothered mate.');
    else if (K >> 3 === home && to >> 3 === home && 'rq'.includes(piece) && dist > 1 && front.every(mine) && front.filter(s => low(end.board[s]) === 'p').length >= 2) out.push('The king is stuck behind its own pawns: a back-rank mate.');
    else if (R.attackers(end.board, K, z.me).length > 1) out.push('Two pieces give check at once, and the king has no square left.');
    else if (dist === 1 && piece !== 'n') { const guard = R.attackers(end.board, to, z.me).map(s => low(end.board[s])).sort((a, b) => R.VALUE[a] - R.VALUE[b])[0]; out.push(guard ? `The ${W[piece]} is protected by ${guard === piece ? 'another' : 'the'} ${W[guard]}, and the king has no square left.` : 'The king has no square left.'); }
    else out.push('The king has no square left, and nothing can stop the check.'); return out;
  }
  // what was won, counted at the first quiet moment that lasts
  let prize = '', net = 0; if (tail?.pv?.length) {
    const back = took && z.foe?.captured && z.foe.to === first.m.to, full = [...(back ? [R.uci(z.foe)] : []), ...z.line, ...tail.pv], from = full.length - tail.pv.length, quiet = []; for (let n = from; n <= from + 7; n++) { const s = Coach.settle(back ? z.was : z.pos[0], full, z.me, n); if (s.steps.length < n) break; if (s.ply === n) quiet.push(s); }
    const got = quiet.find((s, j) => s.net >= 1 && quiet.slice(j).every(t => t.net >= s.net - (s.net >= 8 ? 1.5 : .5))); const sum = got && got.net < 3 && quiet.find((s, j) => s.ply > got.ply && s.ply <= got.ply + 4 && s.net >= got.net + 2 && [...s.won, ...s.lost].every(x => x[0] !== '+') && quiet.slice(j).every(t => t.net >= s.net - (s.net >= 8 ? 1.5 : .5))) || got; if (sum && [...sum.won, ...sum.lost].every(x => x[0] !== '+')) { prize = Coach.price(sum.won, sum.lost); net = sum.net; }
  }
  // the idea: a tactic, a defender that is lured away or taken, or a threat
  // A tactic counts as the idea only when it is what the line is about: the next move takes one of its targets, or it is a quiet move against two pieces
  const after = k => { const r = z.moves[own[k].k + 1] || (tail?.pv?.[1] && R.fromUci(end, tail.pv[0])), n = r && (own[k + 1]?.m || R.fromUci(R.play(own[k].q, r), tail?.pv?.[1])); return n?.captured && n.captured.toLowerCase() !== 'p' && !(r.captured && r.to === n.to) ? n : null; };  // the next capture, if it is not just a recapture
  const sharp = k => {
    const m = own[k].m, next = after(k), final = k === own.length - 1, prev = z.moves[own[k].k - 1], fresh = m.captured && !(k && prev.captured && prev.to === m.to), prey = next && W[low(next.captured)], real = does[k].filter(d => ['fork', 'pin', 'skewer', 'discovered'].includes(d.theme) && !(d.theme === 'fork' && /and the pawn on/.test(d.text)));
    const found = find(k, 'promotion') || prey && !(final && fresh && R.VALUE[m.captured.toLowerCase()] >= R.VALUE[next.captured.toLowerCase()]) && real.find(d => d.text.replace(/^pins|for the .* to hit/, '').includes(' ' + prey) && (d.theme === 'discovered' || next.from === m.to)) || real.find(d => d.theme === 'discovered' ? /to hit the (queen|king)$/.test(d.text) && !d.text.includes('the queen on') : final && !m.captured && !d.text.includes('the pawn'));
    const open = (found ? found.theme !== 'promotion' && !(found.theme === 'fork' && found.text.includes('the king')) : next && next.from === m.to) && does[k].find(d => d.theme === 'discovered' && d.check);
    return open ? {...open, text: open.alt.replace(/\{.\}/g, 'the') + (next && next.from === m.to ? ` and attacks the ${prey}${low(own[k].q.board[next.to] || '') === low(next.captured) ? ` on ${R.nameOf(next.to)}` : ''} at the same time` : '')} : found;
  };
  const tactics = own.map((x, k) => sharp(k)), k = tactics.findIndex(Boolean), key = k >= 0 && {...tactics[k], text: tactics[k].text.replace(/^(?:forks|attacks) the (\w+) and the \1 (?:on \w\d$|at)/, 'attacks two $1s at').replace(/s at$/, 's at the same time')}, then = own[1], reply = z.moves[1], threat = own.length > 1 && !took && does[0].find(d => d.theme === 'passed' || d.theme === 'threat' && !d.text.includes('take the pawn')), calm = threat && R.inCheck(first.p) && low(first.m.piece) === 'k' && /take the (\w+) on (\w\d)/.exec(threat.text), both = low(first.m.piece) === 'k' && then ? R.KING[first.m.to].filter(s => first.q.board[s] && R.colourOf(first.q.board[s]) === foe && low(first.q.board[s]) !== 'p' && !guards(first.q, s).length) : [], big = own.slice(1).map((x, k) => ({x, d: find(k + 1, 'free')})).filter(x => x.d).sort((a, b) => R.VALUE[low(b.x.m.captured)] - R.VALUE[low(a.x.m.captured)] || a.x.k - b.x.k)[0];
  // two targets of the piece that moved, seen by what it takes next, when the coach has not named them
  const aims = then?.m.captured && low(then.m.captured) !== 'p' && then.m.from === first.m.to && reply.to !== then.m.to ? R.attacksFrom(first.q.board, first.m.to) : [], other = !aims.includes(then?.m.to) ? '' : aims.includes(R.kingOf(first.q.board, foe)) ? 'k' : aims.includes(reply.from) ? low(reply.piece) : '', two = other && other !== 'p' && [other, low(then.m.captured)].sort((a, b) => R.VALUE[b] - R.VALUE[a]); let idea = '', free = false, traded = null;
  if (then?.m.promo && k !== 0 && reply.captured && reply.to === first.m.to && guards(first.q, then.m.to).includes(reply.from) && !guards(then.p, then.m.to).includes(reply.to)) idea = `${san(first)} pulls the ${W[low(reply.piece)]} away from ${R.nameOf(then.m.to)}, and ${san(then)} turns the pawn into a ${W[then.m.promo]}.`;
  else if (then?.m.captured && k !== 0) {
    const bait = low(then.m.captured) === 'p' && k === 1 && `then ${san(then)} ${key.text}.`, T = then.m.to, prey = `${W[low(then.m.captured)]} on ${R.nameOf(T)}`, there = first.q.board[T] && R.colourOf(first.q.board[T]) === foe && reply.to !== T;
    if (there && reply.captured && reply.to === first.m.to && guards(first.q, T).includes(reply.from) && !guards(then.p, T).includes(reply.to)) idea = `${san(first)} pulls the ${W[low(reply.piece)]} away from the ${prey}, and ${bait || `${san(then)} takes it.`}`;
    else if (there && took && first.p.board[T] && guards(first.p, T).includes(first.m.to) && !guards(then.p, T).includes(first.m.to)) idea = `${san(first)} takes the ${W[took]} that protected the ${prey}, and ${bait || `${san(then)} takes that, too.`}`;
  }
  const mating = own.findIndex((x, j) => does[j].some(d => d.mate) && !(j && x.m.captured && j === own.length - 1)), lead = mating >= 0 && `${san(own[mating])} ${own[mating].m.captured && !(mating && z.moves[own[mating].k - 1].captured && z.moves[own[mating].k - 1].to === own[mating].m.to) ? `takes the ${W[low(own[mating].m.captured)]} and ` : ''}${does[mating].find(d => d.mate).text}`;
  const forked = () => { for (const [j, x] of own.entries()) { const d = does[j].find(d => /^forks the/.test(d.text) && !d.text.includes('the pawn')), p = d && z.moves.concat(tail?.pv?.length ? play(end, tail.pv.slice(0, 4)) : []).slice(x.k + 1).find((m, i) => i % 2 && m.captured && low(m.captured) !== 'p'); if (p && d.text.includes(' ' + W[low(p.captured)])) return `${san(x)} ${d.text}.`; } return ''; };
  const zug = themesOf(z.i).includes('Zugzwang'), undone = y => { const T = y.m.to, men = y.p.board[T]; if (!men) return ''; for (let j = y.k / 2 - 1; j >= 0; j--) { const x = own[j], r = z.moves[x.k + 1]; if (r.to === T || x.q.board[T] !== men) return ''; const had = guards(x.p, T), mid = guards(x.q, T), prey = `${W[low(men)]} on ${R.nameOf(T)}`; if (!had.length && !mid.length) continue;
    if (x.m.captured && had.includes(x.m.to) && !mid.length) return `${san(x)} takes the ${W[low(x.m.captured)]} that protected the ${prey}, and ${san(y)} takes that, too.`; if (!mid.length) return '';
    if (zug && !R.inCheck(x.q)) return `After ${san(x)} ${side(foe)} has to move, and ${Coach.FOE}${R.san(x.q, r)} gives up the ${prey}.`;
    if (mid.includes(r.from)) { if (r.captured && r.to === x.m.to) return `${san(x)} pulls the ${W[low(r.piece)]} away from the ${prey}, and ${san(y)} takes it.`; if (low(r.piece) === 'k' && R.inCheck(x.q)) return `${san(x)} drives the king away from the ${prey}, and ${san(y)} takes it.`; }
    return `After ${san(x)} ${Coach.FOE}${R.san(x.q, r)} nothing protects the ${prey} anymore, and ${san(y)} takes it.`; } return ''; };
  const swaps = took && reply?.captured && reply.to === first.m.to && then?.m.captured && low(then.m.captured);  // I take, they take back, I take again
  const more = grounds(z, own, san); if (idea) ; else if (k === 0) idea = `${san(first)} ${key.text}.`; else if (key?.theme !== 'promotion' && (idea = more.jail())) ; else if (k < 0 && find(0, 'fork') && /and the pawn on/.test(find(0, 'fork').text) && after(0)?.from === first.m.to) idea = `${san(first)} ${find(0, 'fork').text.replace(/^forks/, 'attacks').replace(/ and the pawn on \w\d at the same time$/, '').replace(/ and the pawn on \w\d$/, '')}.`; else if (k < 0 && swaps) { idea = `${san(first)} takes the ${W[took]}, and after ${Coach.FOE}${R.san(first.q, reply)}, ${san(then)} takes ${swaps !== took ? 'the' : took === 'p' ? 'another' : 'the other'} ${W[swaps]}.`; traded = R.VALUE[took] + R.VALUE[swaps] - R.VALUE[low(first.m.piece)]; }
  else if (k < 0 && two) idea = `${san(first)} attacks ${two[0] === two[1] ? `two ${W[two[0]]}s` : `the ${W[two[0]]} and the ${W[two[1]]}`} at the same time.`;
  else if (both.length === 2 && both.includes(then.m.to)) { const [a, b] = both.map(s => W[low(first.q.board[s])]); idea = `${san(first)} attacks ${a === b ? `two ${a}s` : `the ${a} and the ${b}`} at the same time.`; }
  else if (k < 1 && calm && R.attackers(first.p.board, R.squareOf(calm[2]), z.me).some(s => s !== first.m.from)) idea = `${san(first)} gets out of check, and the ${calm[1]} on ${calm[2]} is still under attack.`; else if (k > 0) idea = `${gift ? `${san(first)} ${gift.text}. Then ` : lead && mating < k ? `${lead}. Then ` : ''}${san(own[k])} ${key.text}.`; else if (lead) idea = more.idea.includes(' threatens ') ? more.idea : `${lead}.`; else if (find(0, 'discovered')?.check && threat?.theme === 'passed') idea = `${san(first)} ${find(0, 'discovered').alt.replace(/\{.\}/g, 'the')}.`; else if (threat && !threat.mate && (threat.theme === 'passed' ? more.idea && !/has to move|only good answer|The king goes/.test(more.idea) : /(trades the .* only kings and pawns|, and after |at the same time)/.test(more.idea))) idea = more.idea; else if (threat) idea = `${san(first)} ${threat.text}.`;
  else if (/trades the .* only kings and pawns/.test(more.idea) && big && R.inCheck(first.q)) idea = more.idea;
  else if (big && big.d.loose && (idea = !more.idea && forked() || undone(big.x))) ;
  else if (big && R.inCheck(first.q)) idea = `${san(first)} gives check, and ${big.x === then ? 'then' : 'in the end'} ${san(big.x)} ${big.d.text}.`;
  else if (find(0, 'free')?.loose) { idea = `${san(first)} ${find(0, 'free').text}.`; free = true; }
  if (!idea && !more.idea) idea = forked();
  idea ||= more.idea || (took && took !== 'p' ? '' : more.aim()); if (took && took !== 'p' && idea.startsWith(san(first) + ' ') && !/^\S+ (takes|trades|wins|pulls|gives (up )?(the|a) (pawn|knight|bishop|rook|queen))/.test(idea) && !/^\S+ is the only/.test(idea)) idea = `${san(first)} takes the ${W[took]} ${idea.slice(san(first).length + 1).replace(/^(?!gives check, and |gives a discovered check )/, 'and ').replace(/^gives (?=check, and |a discovered check )/, 'with ')}`; if (idea) out.push(idea);
  const [won, lost] = prize.split(' for '), bare = won.replace(/^(a|the) /, ''), has = took && bare === W[took], trades = `When the trades are over, ${side(z.me)} has won ${prize}.`, said = !lost && traded === null && (idea.endsWith(` takes the ${bare}.`) || idea.endsWith(` takes a ${bare} that nobody protects.`));
  if (prize && !said && !(key?.theme === 'promotion' && net < 2)) out.push(traded !== null ? Math.abs(traded - net) < .1 ? `That wins ${prize}.` : trades : free && has ? lost ? `${side(foe)} gets only ${lost} for it.` : '' : idea ? free && !won.includes(W[took]) ? trades : `That wins ${prize}.` : !took ? `This wins ${prize}.` : won.includes(W[took]) ? `${san(first)} wins ${prize}.` : net >= 2 ? `${san(first)} takes the ${W[took]}. ${trades}` : '');
  const told = out.filter(Boolean); if (!told.length && took) told.push(`${san(first)} takes the ${W[took]}.`);
  if (more.stop && !(tail?.mate < 0)) told.push(more.stop); else if (tail?.pv && (tail.mate > 0 ? false : tail.mate === undefined && -num(tail.cp) >= 200)) { const l = play(end, tail.pv), j = l.findIndex((m, i) => i % 2 && m.promo === 'q'); if (j >= 0 && j < 8 && !(l[j + 1] && l[j + 1].to === l[j].to)) { let s = l[j].from; for (let i = j - 1; i >= 0; i--) if (i % 2 && l[i].to === s) s = l[i].from; if (end.board[s] && low(end.board[s]) === 'p') told.push(`The pawn on ${R.nameOf(s)} will become a queen.`); } } if (tail && (!prize || told.length < 2 && net < 2)) { const cp = -num(tail.cp); if (tail.mate < 0) told.push(`${side(foe)} cannot stop the checkmate anymore.`); else if (tail.mate === undefined) { if (cp >= 300) told.push(`${side(z.me)} is winning now.`); else if (cp >= 120) told.push(`${side(z.me)} is clearly better now.`); else if (Math.abs(cp) < 60) told.push('That holds the balance.'); } }
  return told;
}
// Why the move u was wrong: top is the best line there, reply the answer to the move. A checkmate that is far away says less than a piece that is lost at once, and a lost pawn less than a missed rook.
const HURTS = ['mated', 'intoAttack', 'badTrade', 'ignored', 'unprotected', 'tactic', 'loses'];
function reason(p, u, {top, reply, before, after}) {
  const m = R.fromUci(p, u), q = R.play(p, m), near = l => l.mate > 3 ? {pv: l.pv, cp: 2500} : l;
  const look = (a, b) => { const t = Coach.trouble({game: {moves: [u]}, pos: [p, q], moves: [m], looks: [{lines: [a]}, {lines: [b]}], weights: [{best: a, line: Review.flip(b), before, after, loss: before - after}]}, 0), hurts = HURTS.includes(t.kind) || t.sub === 'answer'; return {t, hurts, text: Coach.judge(p, u, a, b, before, after)}; };
  let x = look(near(top), near(reply)); if (['plan', 'none'].includes(x.t.kind)) x = look(top, reply); const best = Coach.settle(p, top.pv, p.turn);
  // what was missed says more than a small loss, a mere threat, a pawn that gets through only much later, or nothing exact
  const later = !best.steps.slice(0, 3).some(s => s.m.promo && s.p.turn === p.turn), vague = ['plan', 'none'].includes(x.t.kind) || /much stronger|win material/.test(x.text), missed = x.t.sub === 'answer' ? best.net >= 2 : x.t.sub === 'missedRun' ? later && best.net >= 1 : vague ? best.net >= 1 : x.hurts && x.t.value < 3 && best.net >= x.t.value + 2, has = c => R.material(p.board, c), sure = !best.lost.some(x => x[0] === '+') && (top.mate > 0 || num(top.cp) / 100 - has(p.turn) + has(R.other(p.turn)) >= .6 * best.net);  // a price is told only when the evaluation agrees with it, and when they get no new queen on the way
  if (missed && sure) x = {hurts: false, text: `There is a way to win ${Coach.price(best.won, best.lost)}.`}; return {hurts: x.hurts, text: x.text.replace('win a new queen', 'get a new queen').replace(/(it|It) costs you a new queen(?: and ([^.]+))?/, (_, it, rest) => `${it === 'it' ? 'they' : 'They'} get a new queen${rest ? `, and you lose ${rest}` : ''}`)};
}
// An explanation may be missing, but it must never stop a puzzle
const safely = (f, other) => { try { return f(); } catch (e) { console.error(e); return other; } };
const sentencesOf = t => String(t).replace(/([.!?…]) (?=[A-Z])/g, '$1\n').split('\n');
const aloud = (...texts) => { if (Store.get('voice')) globalThis.Voice?.speak(texts.join(' ').replace(/\b[NBRQKO][a-hx1-8O-]*[a-h1-8O][+#]?/g, spoken)); };
// ---- Small parts of the pages ----
const levelBar = l => { const box = h('div', {class: 'pz-level'}); box.show = (l, gain) => { const was = box.querySelector('.meter i')?.style.width, bar = meter(l.part, 'thick'), next = levelNo(l.k + 1), i = bar.firstChild, to = i.style.width; box.setAttribute('role', 'img'); box.setAttribute('aria-label', `${levelName(l)}, ${count(l.points, 'point')}, ${digits(l.to - l.points)} more to ${levelName(next)}`); box.replaceChildren(art(levelPic(l)), h('div', {class: 'mid'}, bar, gain > 0 && h('span', {class: 'gain'}, '+' + gain)), art(levelPic(next), 'far')); if (gain > 0 && was) { i.style.width = was; i.getBoundingClientRect(); i.style.width = to; } }; box.show(l); return box; };
// The last results, the newest at the right. In the page they stand the other way round, so that the oldest ones go when there is no room.
const squares = l => h('span', {class: 'pz-squares', role: 'img', 'aria-label': `Last results: ${l.map(x => x === 1 ? 'solved' : x === 2 ? 'with help' : 'missed').join(', ') || 'none yet'}`}, [...l].reverse().map(x => art(`<svg viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="3.5" fill="${x === 1 ? '#81b64c' : x === 2 ? '#d99a2b' : '#e5483a'}"/><path d="${x ? CHECK : CROSS}" transform="translate(9 9) scale(.86) translate(-12 -12)" fill="#fff" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/></svg>`)));
// A new level: a sheet with the badge and a little firework
function celebrate(k) {
  const l = levelNo(k), fresh = l.level === 1 && l.tier > 0, name = Art.TIERS[l.tier][0], colours = ['#81b64c', '#f7c631', '#ff7a3a', Art.TIERS[l.tier][2], '#7fc4f3'], bits = Array.from({length: 26}, (_, i) => { const a = i / 26 * Math.PI * 2 + (i % 3) * .2, r = 78 + (i * 37) % 62; return h('i', {style: `--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r * .8)}px;--r:${(i * 71) % 360}deg;background:${colours[i % 5]};animation-delay:${(i * 13) % 90}ms`}); });
  sheet('', shut => h('div', {class: 'pz-up', tabindex: '-1', autofocus: true}, h('div', {class: 'burst'}, bits, art(levelPic(l))), h('h2', {}, fresh ? `Welcome to ${name}!` : 'Level Up!'), h('p', {}, fresh ? `A new tier. You have ${digits(most('points'))} points.` : `You reached ${levelName(l)}.`), h('button', {class: 'go', onclick: shut}, 'Continue')), {label: 'Level up'}); Sound.play('promote'); setTimeout(() => Sound.play('start'), 260);
}
// All tiers, and how far it is to them
function tiers() { const l = levelAt(most('points')); sheet('Your Path', h('div', {class: 'pz-tiers'}, h('p', {class: 'note'}, `${count(l.points, 'point')}. Every puzzle you solve gives points: harder ones more, and a bit extra for speed and for a streak.`), Art.TIERS.map(([name], t) => { const from = startOf(t * TIER), on = l.tier >= t; return h('div', {class: 'pz-tier' + (l.tier === t ? ' now' : on ? '' : ' far')}, art(Art.piece(t, l.tier === t ? l.level : on ? TIER : '')), h('b', {}, name), h('span', {}, l.tier === t ? `Level ${l.level}` : on ? 'Done' : `${digits(from)} points`)); }))); }
// ---- The path: a winding way of tiles, the pawn on the one that was reached ----
const WAY = [0, 1, 2, 1, 0, -1, -2, -1, 0, 1, 0, -1, 0, 1, 2, 1], tileNo = l => l.k * TIER + Math.min(TIER - 1, Math.floor(l.part * TIER + 1e-9)); let stood = null;  // stood: where the pawn was when the page was open the last time
const wayX = n => 200 + 47 * WAY[((n % 16) + 16) % 16], BASE = 232, STEP = 31;
function scene(l) {
  const c = tileNo(l), Y = n => BASE - (n - c) * STEP, [glow, defs] = Art.grad([[0, '#ffb437', .75], [.55, '#f0a12b', .22], [1, '#f0a12b', 0]], '', 'radial'), out = [];
  for (let n = c + 8; n >= Math.max(0, c - 4); n--) {
    const x = wayX(n), y = Y(n), k = n % TIER === 0 && n > 0 ? n / TIER : -1, lv = k > 0 ? levelNo(k) : null; out.push(`<g opacity="${n === c ? 1 : n < c ? .95 : Math.max(.3, .74 - (n - c) * .045).toFixed(2)}">${Art.tile(x, y, 1, n === c)}</g>`);
    if (n < c) out.push(`<path d="${CHECK}" transform="translate(${x} ${y}) scale(1.25 .85) rotate(0) translate(-12 -12)" fill="#ffd98a" opacity=".85"/>`);
    if (lv && n !== c) out.push(Art.piece(lv.tier, lv.level).replace('<svg class="pic"', `<svg x="${x - 27}" y="${y - 31}" width="54" height="51.7"${n < c ? ' opacity=".9"' : ''}`));
    if (n === c) out.push(`<g class="walker">${Art.pawn(x, y, 1.42, '#f4efe4', '#cfc6b3', '#3a2a1a')}</g>`);
  }
  return art(Art.svg(400, 340, defs + `<ellipse cx="${wayX(c)}" cy="${BASE - 14}" rx="150" ry="118" fill="${glow}"/>` + out.join('')), 'way-tiles');
}
const ground = () => art(Art.svg(400, 340, `<g fill="#4a2c14" opacity=".62">${Array.from({length: 24}, (_, i) => { const x = (i % 6) * 136 - 140 + (Math.floor(i / 6) % 2) * 68, y = Math.floor(i / 6) * 66 + 34; return `<path d="M${x} ${y - 62} ${x + 64} ${y} ${x} ${y + 62} ${x - 64} ${y}Z"/>`; }).join('')}</g>`).replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" '), 'way-ground');
// The pawn walks from the tile where it stood to its new one
function walk(svg, from, to) {
  const g = svg.querySelector('.walker'); if (!g?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches || to <= from) return; const first = Math.max(from, to - 5), frames = [], n = to - first, at = (k, up) => `translate(${wayX(k) - wayX(to)}px, ${(to - k) * STEP - up}px)`;
  for (let k = first; k <= to; k++) { frames.push({transform: at(k, 0), offset: (k - first) / n, easing: 'ease-out'}); if (k < to) frames.push({transform: `translate(${(wayX(k) + wayX(k + 1)) / 2 - wayX(to)}px, ${(to - k - .5) * STEP - 30}px)`, offset: (k - first + .5) / n, easing: 'ease-in'}); } g.animate(frames, {duration: 420 * n, delay: 350, fill: 'backwards'});
}
// ---- Themes: how well they go ----
const dial = x => { const n = num(x?.n), part = n ? num(x.ok) / n : 0, C = 2 * Math.PI * 19, few = n < 3; return art(`<svg class="pz-dial" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="#ffffff1c" stroke-width="5.5"/>${part > 0 ? `<circle cx="24" cy="24" r="19" fill="none" stroke="${few ? '#b9b7b4' : isWeak(x) ? '#ff7466' : part < .8 ? '#f0b429' : '#81b64c'}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${(C * Math.min(.999, part)).toFixed(1)} 200" transform="rotate(-90 24 24)"/>` : ''}<text x="24" y="28.6" text-anchor="middle" font-family="Montserrat, Avenir Next, system-ui, sans-serif" font-weight="800" font-size="${n ? 12.5 : 11}" fill="${n ? '#fff' : '#b9b7b4'}">${!n ? 'New' : few ? `${num(x.ok)}/${n}` : Math.round(100 * part) + '%'}</text></svg>`); };
function themeList() { const mine = P().themes || {}, all = list ? [...shelf().themes].map(([t, l]) => [t, l.length]) : Object.keys(mine).map(t => [t, 0]); const order = x => isWeak(x.x) ? rateOf(x.x) : num(x.x?.n) >= 3 ? 1 + rateOf(x.x) : num(x.x?.n) ? 3 : 4; return all.map(([name, total]) => ({name, total, x: mine[name]})).sort((a, b) => order(a) - order(b) || BROAD.includes(a.name) - BROAD.includes(b.name) || b.total - a.total); }
const themeNote = t => isWeak(t.x) ? 'Weak Spot' : num(t.x?.n) ? `${num(t.x.ok)} of ${num(t.x.n)}` : count(t.total, 'puzzle');
// ---- The month with its solved days ----
function calendar() {
  const today = dayOf(), [Y, M] = today.split('-').map(Number), box = h('div', {class: 'pz-month'}), pad = n => String(n).padStart(2, '0'); let y = Y, m = M;
  const draw = shut => {
    const days = P().days || {}, first = (new Date(y, m - 1, 1).getDay() + 6) % 7, n = new Date(y, m, 0).getDate(), all = Array.from({length: n}, (_, i) => days[`${y}-${pad(m)}-${pad(i + 1)}`]).filter(Boolean), done = all.length, helped = all.filter(x => !x.ok).length, step = d => { m += d; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } draw(shut); };
    box.replaceChildren(h('div', {class: 'month-head'}, h('button', {'aria-label': 'Month before', onclick: () => step(-1), disabled: (Y - y) * 12 + M - m >= 11}, icon('left')), h('b', {}, new Date(y, m - 1, 1).toLocaleDateString('en', {month: 'long', year: 'numeric'})), h('button', {'aria-label': 'Next month', onclick: () => step(1), disabled: y === Y && m === M}, icon('right'))),
      h('div', {class: 'month-grid'}, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => h('i', {'aria-hidden': 'true'}, x)), Array.from({length: first}, () => h('span')), Array.from({length: n}, (_, i) => { const day = `${y}-${pad(m)}-${pad(i + 1)}`, x = days[day]; return h('button', {class: (x ? x.ok ? 'on' : 'half' : '') + (day === today ? ' today' : ''), disabled: day > today, 'aria-label': `${longDay(day)}${x ? ', solved' + (x.ok ? '' : ' with help') : ''}`, onclick: () => { shut(); go('solve', {mode: 'daily', day}); }}, i + 1); })),
      h('p', {class: 'note'}, done ? `${count(done, 'day')} solved${helped ? `, ${helped} of them with help` : ''}. Tap a day to play its puzzle.` : 'Tap a day to play its puzzle.'));
  };
  sheet('Daily Puzzles', shut => { draw(shut); return box; });
}
// ---- The Puzzles tab ----
const RUSH = {3: ['3 min', 180], 5: ['5 min', 300], survival: ['Survival', 0]};
screens.puzzles = (root, args = {}) => {
  let gone = false, first = true, shown = '', lost = false; const body = page(root, {tab: 'puzzles', title: 'Puzzles', right: [['stats', 'Your rating', () => go('stats', {of: 'puzzles'})]], foot: h('button', {class: 'go', onclick: () => go('solve', {mode: 'path'})}, 'Solve Puzzles')});
  const draw = () => {
    if (gone) return; const p = P(), l = levelAt(most('points')), next = levelNo(l.k + 1), today = dayOf(), done = p.days?.[today], miss = missedList(), top = body.view.scrollTop, here = tileNo(l), way = scene(l), streak = num(p.streak), due = globalThis.Drills?.summary?.() || {due: 0}, hist = (Array.isArray(p.history) ? p.history : []).map(x => num(x?.[1], NaN)).filter(Number.isFinite);
    const z = list ? open(dailyOf()) : null, bestOf = k => num(p.rush?.[k]); shown = today;
    body.replaceChildren(...[
      h('button', {class: 'way', 'aria-label': `Your path: ${levelName(l)}, ${count(l.points, 'point')}, ${digits(l.to - l.points)} more to ${levelName(next)}`, onclick: tiers}, ground(), way, h('div', {class: 'way-low'}, art(levelPic(l)), h('div', {class: 'mid'}, h('div', {class: 'way-line'}, h('b', {}, levelName(l)), streak > 0 && h('span', {class: 'hot'}, pic('spark'), streak), h('span', {class: 'space'}), h('span', {}, innerWidth < (l.to < 10000 ? 360 : 400) ? `${digits(l.to - l.points)} to go` : `${digits(l.points)} / ${digits(l.to)}`)), meter(l.part, 'thick')), art(levelPic(next), 'far'))),
      lost && !list && h('div', {class: 'note lost'}, h('p', {}, 'The puzzles could not be loaded. ' + UI.LOST), h('button', {class: 'plain wide-button', onclick: get}, 'Try Again')),
      h('div', {class: 'pz-daily'}, z ? mini(z.pos[0], {flip: z.me === 'b', label: 'Today’s puzzle', look: {last: z.last}}) : h('div', {class: 'board mini'}), h('div', {class: 'mid'}, h('h2', {}, 'Daily Puzzle'), h('p', {}, longDay(today)), h('p', {class: done ? 'solved' : ''}, done ? [art(done.ok ? SIGN.right : SIGN.helped), 'Solved'] : z ? [h('img', {src: Pieces.url[z.me + 'k'], alt: ''}), `${side(z.me)} to Move`] : '\u00a0'), h('div', {class: 'acts'}, h('button', {class: (done ? 'plain' : 'go') + ' small', onclick: () => go('solve', {mode: 'daily'})}, done ? 'View' : 'Solve'), h('button', {class: 'plain small', onclick: calendar}, 'Calendar')))),
      section('Puzzle Sprint'), h('div', {class: 'three'}, Object.entries(RUSH).map(([k, [name]]) => tile(pic(k === 'survival' ? 'flame' : 'rush'), name, bestOf(k) ? `Best ${bestOf(k)}` : 'No best yet', () => go('solve', {mode: 'rush', kind: k})))),
      section('Practice a Theme', {link: ['View All', () => go('puzzlethemes')]}), rail(...themeList().slice(0, 8).map(t => h('button', {class: 'tile theme' + (isWeak(t.x) ? ' weak' : ''), 'aria-label': `${t.name}, ${themeNote(t)}`, onclick: () => go('solve', {mode: 'theme', theme: t.name})}, dial(t.x), h('b', {}, nice(t.name)), h('span', {}, themeNote(t))))),
      (miss.length > 0 || screens.drills) && section('Second Chances'), miss.length > 0 && deed(art(Art.piece(2, '?')), 'Missed Puzzles', `${count(miss.length, 'puzzle')} to solve`, 'Practice', () => go('solve', {mode: 'custom', list: miss.slice(0, 20), title: 'Missed Puzzles'})), screens.drills && deed(pic('target'), 'Your Mistakes', due.due ? `${count(due.due, 'position')} ${due.due === 1 ? 'is' : 'are'} waiting` : 'Positions from your own games', 'Practice', () => go('drills')),
      section('Your Rating', {link: ['Stats', () => go('stats', {of: 'puzzles'})]}), h('div', {class: 'pz-rating'}, h('div', {class: 'head'}, pic('puzzleRating'), h('b', {}, Math.round(rating())), h('div', {class: 'three-facts'}, [[most('best') || '–', 'Best'], [digits(most('solved')), 'Solved'], [most('bestStreak'), 'Best Streak']].map(([a, b]) => h('div', {}, h('b', {}, a), h('span', {}, b))))), hist.length > 2 ? UI.curve(hist.slice(-60)) : h('p', {class: 'note'}, 'Solve a few puzzles to see your curve.')),
    ].flat().filter(Boolean));
    if (first) { first = false; if (stood !== null) walk(way, stood, here); body.view.scrollTop = num(args.top); } else body.view.scrollTop = top; stood = here;
  };
  const wake = () => { if (!document.hidden && shown !== dayOf()) draw(); };  // a new day has a new puzzle
  const get = () => { if (list || gone) return; if (lost) { lost = false; draw(); } load().then(draw, () => { lost = true; draw(); }); };  // back online: once more by itself
  draw(); setTimeout(cheer); get(); addEventListener('online', get); Store.watchers.add(draw); document.addEventListener('visibilitychange', wake); const clock = setInterval(wake, 20000); return () => { gone = true; clearInterval(clock); args.top = body.view.scrollTop; Store.watchers.delete(draw); document.removeEventListener('visibilitychange', wake); removeEventListener('online', get); };
};
// All themes, the weak spots first
const KINDS = [['all', 'All'], ['tactics', 'Tactics'], ['mates', 'Mates'], ['endgames', 'Endgames'], ['more', 'More']], ENDINGS = /ndgame$|^(Queens and rooks|Zugzwang|Promotion|Underpromotion|Advanced pawn)$/,
  OTHERS = /^(Opening|Middlegame|Win material|Check first|Deep calculation|Quiet move|Defensive move|Kingside attack|Queenside attack|Attack on f2 or f7|Exposed king|Castling|En passant|Collinear move)$/;
const kindOf = t => /^Mate in| mate$/.test(t) ? 'mates' : ENDINGS.test(t) ? 'endgames' : OTHERS.test(t) ? 'more' : 'tactics';
screens.puzzlethemes = (root, args = {}) => {
  let gone = false; const body = page(root, {tab: 'puzzles', title: 'Themes', back: true}), row = t => entry(dial(t.x), nice(t.name), () => go('solve', {mode: 'theme', theme: t.name}), {note: num(t.x?.n) ? `${num(t.x.ok)} of ${num(t.x.n)} solved` : IDEA[t.name] || count(t.total, 'puzzle'), end: icon('right')});
  const chips = choice('Which themes', KINDS, args.kind || 'all', v => { args.kind = v; draw(); }, 'chips'), box = h('div'), on = chips.querySelector('[aria-pressed=true]');
  const draw = () => { if (gone) return; const kind = args.kind || 'all', all = themeList().filter(t => kind === 'all' || kindOf(t.name) === kind), groups = [['Weak Spots', all.filter(t => isWeak(t.x))], ['Practiced', all.filter(t => !isWeak(t.x) && num(t.x?.n))], ['Not Tried Yet', all.filter(t => !num(t.x?.n))]]; box.replaceChildren(...groups.filter(g => g[1].length).flatMap(([name, l]) => [section(name, {count: l.length}), h('div', {class: 'entries'}, l.map(row))])); if (!all.length) box.append(h('p', {class: 'note', style: 'text-align:center;padding:30px 0'}, 'Loading…')); };
  const get = () => { if (gone || list) return; box.replaceChildren(); load().then(draw, () => { if (!gone) box.replaceChildren(h('div', {class: 'note lost'}, h('p', {}, 'The puzzles could not be loaded. ' + UI.LOST), h('button', {class: 'plain wide-button', onclick: get}, 'Try Again'))); }); };
  body.append(chips, box); chips.scrollLeft = on.offsetLeft - chips.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2; draw(); get(); addEventListener('online', get); return () => { gone = true; removeEventListener('online', get); };
};
// ---- Solving, one puzzle after the other ----
let party = 0; const cheer = () => { const l = party; party = 0; if (l) celebrate(l); };  // a new level: the sheet comes a second after the last move, or at once when the player goes on
// args: {mode: 'path' | 'theme' | 'daily' | 'custom' | 'rush', theme, day, list, title, kind}. args.now is the puzzle on the board as plain data, so that the player finds it again after a look at the analysis.
const TITLE = {path: 'Puzzles', theme: 'Practice', daily: 'Daily Puzzle', custom: 'Puzzles', rush: 'Puzzle Sprint'}; let waiting = null;  // a puzzle that was left before it was decided comes back
// The opponent's last move comes first, as in a game: the position before it, a short pause, then the move, then ready(). The function that comes back ends the pause: with true the move is played at once, else not at all.
// A tap or a key in the pause (but not at the top of the page) brings the move, too, before anything else hears of it. So it already meets the board as it will stay, and nothing gets lost. Behind a sheet or another app the move waits.
function entrance(root, board, z, ms, ready) {
  let t = 0; const end = play => { if (!t) return; clearTimeout(t); t = 0; for (const e of ['pointerdown', 'keydown']) root.removeEventListener(e, now, true); if (!play) return; Sound.forMove(z.was, z.foe, z.pos[0]); board.set(z.pos[0]); ready(); }, now = e => { if (!e?.target.closest?.('.top')) end(true); }, wait = () => { t = setTimeout(() => document.hidden || document.querySelector('dialog[open]') ? wait() : now(), ms); };
  for (const e of ['pointerdown', 'keydown']) root.addEventListener(e, now, true); board.set(z.was, {animate: false}).show({check: checked(z.was)}); wait(); return end;
}
const headLine = (picture, title, chip) => h('div', {class: 'line'}, picture, h('b', {}, title), chip && h('span', {class: 'chip'}, chip)), checked = q => R.inCheck(q) ? R.kingOf(q.board, q.turn) : -1;
screens.solve = (root, args = {}) => {
  if (args.mode === 'rush') return rush(root, args); const mode = TITLE[args.mode] ? args.mode : 'path', day = /^\d{4}-\d\d-\d\d$/.test(args.day || '') && args.day <= dayOf() ? args.day : dayOf(), rated = mode !== 'custom'; if (mode === 'daily') args.day = day;
  let gone = false, turn = 0, z = null, now = null, state = 'load', enter = null, tip = 0, since = 0, view = 0, look = null, looking = null, tail = null, clockAt = '';
  const frame = UI.boardPage(root, {title: args.title || (mode === 'theme' && args.theme && nice(args.theme)) || TITLE[mode], right: [['gear', 'Settings', () => UI.settings()]], onMove: attempt}), {board, say, tool} = frame, white = () => z.me === 'w', text = t => h('p', {}, sentence(t, white()));
  const score = h('span', {class: 'pz-now'}), marks = h('span', {class: 'marks'}), clock = h('span', {class: 'time', 'aria-hidden': 'true'}), bar = levelBar(levelAt(most('points'))); frame.below.append(h('div', {class: 'pz-row'}, score, marks, clock)); frame.info(bar);
  const here = () => z.pos[now.k], king = () => h('img', {class: 'king', src: Pieces.url[z.me + 'k'], alt: ''}), time = () => now.ms + (since ? performance.now() - since : 0), stop = () => { if (since) now.ms = Math.round(time()); since = 0; };
  const lastAt = k => k ? [z.moves[k - 1].from, z.moves[k - 1].to] : z.last, show = (extra = {}) => board.show({last: lastAt(now.k), check: checked(here()), ...extra}), ask = why => say([headLine(king(), `${side(z.me)} to Move`), why && text(why)]);
  // Says as much as there is room for: the small print goes first, then the last sentences. The chip goes when the title needs its place.
  function tell(head, texts, mood, meta) {
    const l = texts.filter(Boolean), put = (n, small) => { say([head(), n > 0 && text(l.slice(0, n).join(' ')), small], mood); const c = frame.coach.querySelector('.chip'); if (c?.previousSibling.offsetHeight > 30) c.remove(); const b = frame.coach.querySelector('.bubble'); return !b || b.scrollHeight <= b.clientHeight + 1; };
    if (meta && put(l.length, meta)) return; for (let n = l.length; n > 0; n--) if (put(n)) return;
  }
  const status = diff => { const p = P(), s = num(p.streak), l = mode === 'custom' ? args.got || [] : Array.isArray(p.last) ? p.last : []; score.replaceChildren(pic('puzzleRating'), h('b', {}, Math.round(rating())), ...(diff === undefined || !rated ? [] : [change(diff)])); marks.replaceChildren(squares(l.slice(-8)), ...(s > 1 && rated ? [h('span', {class: 'hot', 'aria-label': `${s} in a row`}, pic('spark'), s)] : [])); };
  const tick = () => { const t = !now || now.old !== undefined ? '' : clockText(time()); if (t !== clockAt) { clockAt = t; clock.replaceChildren(...(t ? [icon('clock'), t] : [])); } }, beat = setInterval(tick, 250);
  // A request to the engine that is no longer needed when the player has gone on
  const engine = async (pos, order, rank, still, onLoad) => { await Engine.load(onLoad); if (gone || !still()) throw Object.assign(new Error('late'), {dropped: true}); return (await Engine.search({fen: R.toFen(pos), ...order}, rank, 'puzzle')).lines; };
  // While the player thinks, the engine looks at the position and at the end of the solution, so that everything can be explained at once
  function ahead() { const mine = z, k = now.k, end = z.pos[z.pos.length - 1], still = () => mine === z && k === now.k; look = null; looking = engine(here(), {lines: 4, nodes: 160000}, 3, still).then(l => { if (still()) look = l; }).catch(() => {}); if (!tail && R.legal(end).length) engine(end, {lines: 1, nodes: 160000}, 3, () => mine === z).then(l => { if (mine.i === z.i) tail = l[0]; }).catch(() => {}); }
  function begin(i, why, had) {
    cheer(); enter?.();
    turn++; Engine.drop('puzzle'); look = tail = null; tip = 0; z = open(i); if (broken(z)) { if (mode === 'custom') args.at = num(args.at) - 1; return next(); } const s = P().seen?.[i]; now = args.now = had || {i, why, k: 0, ms: 0, again: !!s?.ok && Date.now() - num(s.at) < .8 * DAY, counted: mode === 'daily' && !!s && !s.ok && dayOf(num(s.at)) === dayOf()}; if (now.other) detour(now.other[0], now.other[1]); now.k = Math.min(num(now.k), z.line.length);
    board.mine = ''; board.turn(z.me === 'b'); status(now.change); bar.show(levelAt(most('points'))); if (now.done) return over(false); const first = z.was && !now.k && !now.bad; if (!first) { board.set(here(), {animate: false}); show(); } if (now.bad) { state = 'wrong'; buttons(); return retry(); }
    const ready = () => { state = 'play'; board.mine = z.me; since = performance.now(); if (first) show(); board.voice.textContent = `${first ? `${side(z.was.turn)} played ${spoken(R.san(z.was, z.foe))}. ` : ''}${side(z.me)} to move.`; };
    state = 'enter'; since = 0; ask(now.why); buttons(); ahead(); if (first) enter = entrance(root, board, z, 600, ready); else ready();  // the tools stay as they are when the move comes, so that a tap on one of them counts
  }
  // Another checkmate than the one in the file is just as good: from here on the puzzle ends with it
  function detour(k, u) { const m = R.fromUci(z.pos[k], u); if (m) z = {...z, line: [...z.line.slice(0, k), u], moves: [...z.moves.slice(0, k), m], pos: [...z.pos.slice(0, k + 1), R.play(z.pos[k], m)]}; }
  const decide = ok => { now.counted = true; now.change = record(z.i, ok, now.listed = rated && !now.again); if (mode === 'custom') (args.got ||= []).push(ok ? 1 : 0); };
  async function attempt(m) {
    if (state !== 'play') return; const id = ++turn, p = here(), u = R.uci(m), q = R.play(p, m), mate = !R.legal(q).length && R.inCheck(q), spot = [m.from, m.to], late = () => gone || id !== turn; state = 'wait'; board.mine = ''; Sound.forMove(p, m, q); board.set(q, {animate: !board.dropped}); board.dropped = false;
    if (u === z.line[now.k] || mate) {
      if (u !== z.line[now.k]) { now.other = [now.k, u]; detour(now.k, u); } board.show({last: spot, tint: TINT.right, badge: [m.to, SIGN.right], check: checked(q)}); now.k++; now.bad = ''; if (now.k >= z.line.length) return finish();
      say([headLine(art(SIGN.right), 'Good Move!'), text('Keep going.')], 'open'); board.voice.textContent = 'Good move. Keep going.'; await later(600); if (late()) return; const a = here(), r = z.moves[now.k], b = z.pos[now.k + 1]; now.k++; Sound.forMove(a, r, b); board.set(b); show(); board.voice.textContent = `The answer is ${spoken(R.san(a, r))}.`; state = 'play'; tip = 0; board.mine = z.me; buttons(); return ahead();
    }
    // Another move. A good one is never called wrong, and a mistake only counts when that is sure.
    board.show({last: spot, check: checked(q)}); now.bad = u; const sol = z.line[now.k], next = z.pos[now.k + 1], slope = Review.slope(Store.profile.rating), worthOf = l => Review.chanceOf(l, slope), find = x => look?.find(l => l.pv[0] === x), fine = (a, b) => a - b <= .03 || (b >= .95 && a - b <= .05), stale = !R.legal(q).length;
    const goodToo = async () => { state = 'wait'; now.bad = ''; buttons(); board.show({last: spot, badge: [m.to, Icons.badge('good')], check: checked(q)}); say([h('div', {class: 'line'}, UI.mark('good'), h('b', {}, UI.moveText(R.san(p, m), white()), ' is good, too')), text('But there is something even stronger. Look again!')], 'open'); await later(2200); if (late()) return; turn++; state = 'play'; tip = 0; since = performance.now(); board.set(here()); show(); board.mine = z.me; ask('Find something even stronger.'); buttons(); ahead(); };
    const check = (async () => {
      if (stale) return null; const still = () => !late(), wait = x => { if (still() && state === 'wrong' && x < 1) speak(`Loading Claudefish to tell you why… ${Math.round(100 * x)}%`); }, one = async pos => (await engine(pos, {lines: 1, nodes: 160000}, 1, still, wait))[0];
      const reply = await one(q); let top = find(sol); if (!top) { const x = R.legal(next).length ? await one(next) : null; top = x ? {...Review.flip(x), pv: [sol, ...x.pv]} : {mate: 1, pv: [sol]}; } return {top, reply, before: worthOf(top), after: 1 - worthOf(reply)};
    })(); check.catch(() => {});
    if (!look && Engine.ready) await Promise.race([looking, later(700)]); if (late()) return; const mine = find(u), top = find(sol) || look?.[0], sure = stale || look && worthOf(top) - worthOf(mine || look[look.length - 1]) > .2; if (mine && fine(worthOf(top), worthOf(mine))) return goodToo();
    let v = !sure && Engine.ready ? await Promise.race([check.catch(() => null), later(1500)]) : null; if (late()) return; if (v && fine(v.before, v.after)) return goodToo();
    const speak = (t, part) => { if (!late()) tell(() => headLine(art(SIGN.wrong), 'Incorrect'), sentencesOf(t), 'flat'); if (part) aloud('Incorrect.', t); }, tint = arrows => board.show({last: spot, tint: TINT.wrong, badge: [m.to, SIGN.wrong], check: checked(q), arrows}); state = 'wrong'; stop(); Sound.play('bad'); tint([]); if (sure || v) book(); buttons(); board.voice.textContent = 'Incorrect.';
    if (stale) return speak('That is stalemate: the king has no move and is not in check, so the game is a draw.', true); if (!v) speak('One moment, I look why…');
    try {
      v = v || await check; if (late()) return; if (!now.counted && fine(v.before, v.after)) return goodToo(); book(); const r = R.fromUci(q, v.reply.pv[0]), why = safely(() => reason(p, u, v), {hurts: false, text: 'There is something stronger. Look again!'});
      if (why.hurts && r) tint([{from: r.from, to: r.to, colour: '#facb46d9'}]); speak(fine(v.before, v.after) ? 'Not a bad move, but the puzzle looks for something stronger.' : why.text, true);
    } catch (e) { if (late()) return; book(); if (!e.dropped) speak('This is not the solution. I could not load the engine to tell you why.', true); }
  }
  const book = () => { if (!now.counted) { decide(false); save(); status(now.change); } };
  function retry() { book(); turn++; Engine.drop('puzzle'); now.bad = ''; state = 'play'; tip = 0; board.set(here()); show(); board.mine = z.me; ask('Try again! Look at checks, captures and threats first.'); buttons(); ahead(); }
  function hint() { enter?.(true); if (state !== 'play') return; const m = z.moves[now.k], first = !now.helped && !now.counted; now.helped = 1; tip = Math.min(2, tip + 1); show({glow: {[m.from]: '#6fb7ff99'}, arrows: tip > 1 ? [{from: m.from, to: m.to, colour: '#4a9df0d9'}] : []}); const t = tip > 1 ? 'Follow the arrow!' : `Look at the ${Coach.WORD[m.piece.toLowerCase()]} on ${R.nameOf(m.from)}.`; say([headLine(king(), `${side(z.me)} to Move`), text(t + (first ? ' With a hint you get half the points, and it counts as missed.' : ''))]); buttons(); }
  async function solution() {
    enter?.(true); if (state !== 'play' && state !== 'wrong') return; const id = ++turn, late = () => gone || id !== turn; Engine.drop('puzzle'); stop(); state = 'show'; now.shown = true; now.bad = ''; book(); buttons(); board.mine = ''; board.set(here()); show(); say([headLine(art(SIGN.idea), 'The Solution'), text('Watch the moves.')]); await later(500);
    while (!late() && now.k < z.line.length) { const own = now.k % 2 === 0, m = z.moves[now.k], a = here(), b = z.pos[now.k + 1]; if (own) { show({arrows: [{from: m.from, to: m.to, colour: '#4a9df0d9'}]}); await later(700); if (late()) return; } Sound.forMove(a, m, b); now.k++; board.set(b); show(own ? {tint: TINT.right, badge: [m.to, SIGN.idea]} : {}); await later(own ? 950 : 750); } if (!late()) finish();
  }
  function finish() {
    const p = P(), clean = !now.counted && !now.helped, fresh = !now.shown && !now.again; let up = 0; stop(); now.done = true; now.clean = clean; if (!now.counted) decide(clean);
    if (!now.shown && !clean) { if (now.listed && p.last?.length) p.last[p.last.length - 1] = 2; if (args.got?.length) args.got[args.got.length - 1] = 2; } if (fresh) { const w = worth(z.i, now.ms, !clean); now.gain = w.all; p.solved = most('solved') + 1; up = earn(w.all); }
    if (mode === 'daily' && !now.shown) (p.days ||= {})[day] = {ok: clean || p.days?.[day]?.ok ? 1 : 0, at: Date.now()}; save(); if (fresh) Store.active('puzzle'); if (!now.shown) setTimeout(() => Sound.play('good'), 140); status(now.change); bar.show(levelAt(most('points')), now.gain); over(true); if (up) { party = up; setTimeout(() => { if (!gone) cheer(); }, 1000); }
  }
  // The puzzle is over: what it was about. fresh: just now, not after coming back
  function over(fresh) {
    state = 'done'; view = z.pos.length - 1; if (!fresh) { board.set(z.pos[view], {animate: false}); board.show({last: lastAt(view), check: checked(z.pos[view])}); } buttons(); tick();
    const about = themesOf(z.i).filter(t => !now.other || !/ mate$/.test(t)), name = mainTheme(z.i, about), mine = z, kind = now.shown ? 'idea' : now.clean || now.old === 1 ? 'right' : 'helped', head = now.shown ? 'The Solution' : now.old !== undefined ? 'Already Solved' : now.clean ? 'Correct!' : 'Solved with Help', meta = h('p', {class: 'meta'}, [`Rating ${ratingOf(z.i)}`, ...about.filter(t => t !== name).map(nice)].join(' · '));
    const draw = () => { const s = safely(() => story(z, tail), []); tell(() => headLine(art(SIGN[kind]), head, nice(name)), s, now.shown || now.old !== undefined ? 'smile' : 'open', meta); return s; };
    const s = draw(); if (tail || !R.legal(z.pos[view]).length) { if (fresh) aloud(head, ...s); return; } engine(z.pos[view], {lines: 1, nodes: 160000}, 1, () => mine === z).then(l => { if (gone || mine !== z) return; tail = l[0]; const s = draw(); if (fresh) aloud(head, ...s); }).catch(() => {});
  }
  function step(d) { const v = clamp(view + d, 0, z.pos.length - 1); if (v === view) return; view = v; if (d > 0) Sound.forMove(z.pos[v - 1], z.moves[v - 1], z.pos[v]); board.set(z.pos[v]).show({last: lastAt(v), check: checked(z.pos[v])}); buttons(); }
  function next() {
    if (state === 'wrong') book(); if (mode === 'daily') { for (const k of Object.keys(args)) delete args[k]; args.mode = 'path'; return go('solve', args, {back: true}); }
    if (mode === 'custom') { args.at = num(args.at) + 1; const l = queue(); return args.at >= l.length ? UI.goBack() : begin(l[args.at], whichOne(l)); } const c = choose(mode, args.theme, z ? z.i : -1); begin(c.i, c.why);
  }
  const queue = () => (Array.isArray(args.list) ? args.list : []).filter(sound), whichOne = l => l.length > 1 ? `Puzzle ${num(args.at) + 1} of ${l.length}. This is practice, your rating stays.` : 'This is practice, your rating stays.', narrow = innerWidth < 375;
  function buttons() {
    const study = tool('lens', 'Analysis', () => go('analysis', {start: z.fen, moves: state === 'wrong' ? [...z.line.slice(0, now.k), now.bad] : z.line.slice(0, now.k), flip: z.me === 'b'}), state !== 'show');
    if (state === 'done') frame.tools(tool('left', 'Back', () => step(-1), view > 0), tool('right', 'Forward', () => step(1), view < z.pos.length - 1), study, frame.go(mode === 'custom' && num(args.at) >= queue().length - 1 ? 'Done' : narrow ? 'Next' : mode === 'daily' ? 'Solve More' : 'Next Puzzle', next));
    else if (state === 'wrong' || state === 'show') frame.tools(tool('retry', narrow ? 'Retry' : 'Try Again', retry, state === 'wrong'), tool('best', 'Solution', solution, state === 'wrong'), study, frame.go('Next', next));
    else frame.tools(tool('hint', tip === 1 ? 'Show the Move' : 'Hint', hint, tip < 2), tool('best', 'Solution', solution));
  }
  async function start() {
    say('One moment…'); frame.tools(); try { await load(); } catch { if (!gone) { say('The puzzles could not be loaded. ' + UI.LOST, 'flat'); frame.tools(frame.go('Try Again', start)); } return; } if (gone) return;
    if (args.now && sound(args.now.i)) return begin(args.now.i, args.now.why, args.now); if (mode === 'daily') { const i = dailyOf(day), x = P().days?.[day]; return begin(i, `The puzzle for ${longDay(day)}.`, x ? {i, k: 99, ms: 0, done: true, old: x.ok ? 1 : 0} : null); }
    if (mode === 'custom') { const l = queue(); if (num(args.at) < l.length) return begin(l[num(args.at)], whichOne(l)); say('No puzzles are waiting here.'); return frame.tools(frame.go('Back', () => UI.goBack())); }
    if (mode === 'theme' && !themeList().some(t => t.name === args.theme)) { say('There are no puzzles for this theme yet.'); return frame.tools(frame.go('Back', () => UI.goBack())); } const w = waiting; waiting = null; if (w && w.mode === mode && w.theme === args.theme && sound(w.now.i)) return begin(w.now.i, w.now.why, w.now); next();
  }
  // On a computer: the arrow keys go through the solution, Enter brings the next puzzle
  const keysOn = e => { if (e.defaultPrevented || state !== 'done' || e.target.closest?.('input, textarea, dialog')) return; if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); if (e.key === 'Enter' && !e.target.closest?.('button')) next(); }; addEventListener('keydown', keysOn);
  start(); return () => { gone = true; turn++; enter?.(); if (now) stop(); if (now?.bad) book(); Engine.drop('puzzle'); clearInterval(beat); removeEventListener('keydown', keysOn); frame.end(); if (now && !now.done && !now.counted && (mode === 'path' || mode === 'theme')) waiting = {mode, theme: args.theme, now}; };
};
// ---- Puzzle Sprint: as many as possible, three strikes, every puzzle a little harder than the last ----
// One of the 60 nearest that the player has not had for a month. Those that came lately stay in between with a small chance: when there are only a few puzzles, they have to come again.
function rushPick(target, used) {
  const l = []; let fresh = 0; for (const [far, i] of around(target, shelf().path.all)) { if (fresh >= 60 || l.length >= 14 && far > 130) break; if (used.has(i)) continue; const days = daysAgo(i); l.push([i, days < 3 ? .02 : days < 30 ? .15 : 1]); if (days >= 30) fresh++; }
  let x = Math.random() * l.reduce((n, [, w]) => n + w, 0); return (l.find(([, w]) => (x -= w) < 0) || l[0] || [-1])[0];
}
function rush(root, args) {
  const kind = RUSH[args.kind] ? String(args.kind) : '3', secs = RUSH[kind][1], run = args.run ||= {left: secs * 1000, used: 0, score: 0, strikes: 0, list: [], over: ''}; if (run.over) return results(root, args, kind, run);
  let gone = false, turn = 0, state = 'load', enter = null, z = null, k = 0, end = 0, at = 0, born = 0, ticked = 99; const used = new Set(run.list.map(x => x[0])), frame = UI.boardPage(root, {title: 'Puzzle Sprint', left: 'close', onLeft: leave, onMove: attempt}), {board, tool} = frame;
  const points = h('b', {class: 'num'}, '0'), clock = h('b', {class: 'num'}, clockText(secs * 1000)), who = h('span', {class: 'who', role: 'status'}, '\u00a0'), strikes = h('span', {class: 'strikes'}), marks = h('div', {class: 'pz-marks'}); frame.coach.replaceWith(h('div', {class: 'pz-rush'}, h('div', {class: 'big'}, h('span', {class: 'pz-score'}, pic(kind === 'survival' ? 'flame' : 'rush'), points), clock), h('div', {class: 'small'}, who, strikes))); frame.below.append(marks);
  const draw = () => { points.textContent = run.score; points.setAttribute('aria-label', count(run.score, 'puzzle') + ' solved'); strikes.setAttribute('aria-label', count(run.strikes, 'strike')); strikes.replaceChildren(...[0, 1, 2].map(i => i < run.strikes ? art(SIGN.wrong) : h('i'))); marks.replaceChildren(squares(run.list.slice(-14).map(x => x[1]))); };
  const spent = () => end ? secs ? secs * 1000 - Math.max(0, end - Date.now()) : Date.now() - end : run.used;
  const keep = () => { run.used = spent(); if (secs) run.left = Math.max(1000, secs * 1000 - run.used); };
  const beat = setInterval(() => { if (!end || state === 'over') return; const left = secs ? end - Date.now() : 0; clock.textContent = secs ? left < 10000 ? `0:${Math.max(0, left / 1000).toFixed(1).padStart(4, '0')}` : clockText(left) : clockText(spent()); if (!secs) return; clock.classList.toggle('low', left < 20000); const s = Math.ceil(left / 1000); if (s <= 5 && s > 0 && s < ticked) { ticked = s; Sound.play('tick'); } if (left <= 0) finish('time'); }, 100);
  function next() { const i = rushPick(450 + 70 * run.score, used); if (i < 0) return finish('all'); used.add(i); z = open(i); if (broken(z)) return next(); k = 0; born = Date.now(); board.mine = ''; board.turn(z.me === 'b'); who.replaceChildren(h('img', {src: Pieces.url[z.me + 'k'], alt: ''}), `${side(z.me)} to Move`);
    const ready = () => { state = 'play'; board.mine = z.me; board.show({last: z.last, check: checked(z.pos[0])}); }; if (z.was) { state = 'enter'; enter = entrance(root, board, z, 330, ready); } else { board.set(z.pos[0], {animate: false}); ready(); }
  }
  const mark = ok => { run.list.push([z.i, ok ? 1 : 0, Date.now() - born]); if (ok) run.score++; else run.strikes++; keep(); draw(); };
  async function attempt(m) {
    if (state !== 'play') return; const id = ++turn, p = z.pos[k], u = R.uci(m), q = R.play(p, m), mate = !R.legal(q).length && R.inCheck(q), right = u === z.line[k] || mate, late = () => gone || id !== turn; state = 'wait'; board.mine = ''; Sound.forMove(p, m, q); board.set(q, {animate: !board.dropped}); board.dropped = false;
    board.show({last: [m.from, m.to], tint: right ? TINT.right : TINT.wrong, badge: [m.to, right ? SIGN.right : SIGN.wrong], check: checked(q)}); if (!right) return miss(id); k++; if (mate || k >= z.line.length) { mark(true); Sound.play('good'); await later(380); if (!late()) next(); return; }
    await later(330); if (late()) return; const r = z.moves[k], b = z.pos[k + 1]; Sound.forMove(z.pos[k], r, b); k++; board.set(b).show({last: [r.from, r.to], check: checked(b)}); state = 'play'; board.mine = z.me;
  }
  async function miss(id) { mark(false); Sound.play('bad'); await later(700); if (gone || id !== turn) return; run.strikes >= 3 ? finish('strikes') : next(); }
  function skip() { enter?.(true); if (state !== 'play') return; const id = ++turn; state = 'wait'; board.mine = ''; const m = z.moves[k]; board.show({arrows: [{from: m.from, to: m.to, colour: '#4a9df0d9'}]}); miss(id); }
  function leave() { if (state === 'load' || state === 'over') return UI.goBack(); sheet('End This Run?', shut => h('div', {class: 'stack'}, h('p', {class: 'note', style: 'text-align:center'}, `You have solved ${count(run.score, 'puzzle')} so far. ${secs ? 'The clock goes on.' : ''}`), h('div', {class: 'pair'}, h('button', {class: 'plain', onclick: () => { shut(); finish('end'); }}, 'End Run'), h('button', {class: 'go', onclick: shut}, 'Keep Going')))); }
  // The end of a run: everything is counted once, here
  async function finish(why) {
    if (state === 'over') return; state = 'over'; turn++; enter?.(); run.used = spent(); board.mine = ''; run.over = why; clearInterval(beat); document.querySelector('dialog[open]')?.close(); const p = P(), now = Date.now(), old = num(p.rush?.[kind]); (p.rush ||= {})[kind] = Math.max(old, run.score); run.old = old; run.best = run.score > old; run.gain = run.score * 2;
    for (const [i, ok] of run.list) record(i, !!ok, false); if (run.score) { p.solved = most('solved') + run.score; run.up = earn(run.gain); } if (run.list.length) save(); if (run.score) Store.active('puzzle', run.score);
    Sound.play('end'); board.root.append(h('div', {class: 'pz-veil end'}, h('b', {}, {time: 'Time’s Up!', strikes: 'Three Strikes!', all: 'All Solved!', end: 'Run Ended'}[why]))); await later(why === 'end' ? 500 : 1300); if (!gone) go('solve', args, {back: true});
  }
  async function start() {
    draw(); frame.tools(); try { await load(); } catch { if (!gone) { who.textContent = 'The puzzles could not be loaded.'; frame.tools(frame.go('Try Again', start)); } return; } if (gone) return; frame.tools(tool('right', 'Skip', skip), tool('flag', 'End Run', leave)); who.textContent = 'Get ready! A skip is a strike, too.';
    const veil = h('div', {class: 'pz-veil', 'aria-hidden': 'true'}); board.root.append(veil); for (const n of [3, 2, 1]) { veil.replaceChildren(h('b', {}, n)); Sound.play('tick'); await later(800); if (gone) return; } veil.remove(); Sound.play('start'); end = secs ? Date.now() + run.left : Date.now() - run.used; next();
  }
  start(); return () => { gone = true; turn++; enter?.(); clearInterval(beat); frame.end(); if (!run.over && end) keep(); };
}
function results(root, args, kind, run) {
  const l = run.list, miss = l.filter(x => !x[1]).map(x => x[0]), solved = l.filter(x => x[1]); let row = 0, long = 0; for (const x of l) long = Math.max(long, row = x[1] ? row + 1 : 0); const best = Math.max(num(run.old), run.score), again = () => { delete args.run; go('solve', args, {back: true}); };
  const cells = () => l.map(([i, ok], k) => h('button', {class: ok ? 'on' : '', 'aria-label': `Puzzle ${k + 1}, ${ok ? 'solved' : 'missed'}${list ? `, rating ${ratingOf(i)}` : ''}. Look at it`, onclick: () => go('solve', {mode: 'custom', list: [i], title: `Puzzle ${k + 1}`})}, art(ok ? SIGN.right : SIGN.wrong), h('span', {}, list ? ratingOf(i) : ''))), grid = h('div', {class: 'grid'}, cells()), top = h('b', {}, '–'), fill = () => { top.textContent = solved.length && list ? Math.max(...solved.map(x => ratingOf(x[0]))) : '–'; grid.replaceChildren(...cells()); }; if (list) fill(); else load().then(fill, () => {});
  root.append(header('Puzzle Sprint', {left: 'close'}), h('div', {class: 'scroll'}, h('div', {class: 'wrap pz-result'}, h('div', {class: 'sum'}, pic(kind === 'survival' ? 'flame' : 'rush'), h('b', {}, run.score), h('span', {class: run.best ? 'new' : ''}, run.best ? 'New Best!' : `Best ${best}`)), h('p', {class: 'how'}, `${RUSH[kind][0]} · ${{time: 'Time’s up', strikes: 'Three strikes', all: 'All solved', end: 'Ended early'}[run.over] || ''}`),
    h('div', {class: 'three-facts'}, h('div', {}, h('b', {}, long), h('span', {}, 'Longest Streak')), h('div', {}, top, h('span', {}, 'Hardest Solved')), h('div', {}, h('b', {}, l.length ? `${(run.used / l.length / 1000).toFixed(1)}s` : '–'), h('span', {}, 'Per Puzzle'))), run.gain > 0 && h('p', {class: 'note gained'}, art(levelPic(levelAt(most('points')))), `+${run.gain} points on your path`), l.length > 0 && [section('Your Puzzles', {count: l.length}), grid], !l.length && h('p', {class: 'note', style: 'text-align:center;margin-top:24px'}, 'No puzzle was finished this time.'))),
    h('footer', {class: 'foot'}, h('div', {class: 'wrap'}, miss.length > 0 && h('button', {class: 'plain', onclick: () => go('solve', {mode: 'custom', list: miss, title: 'Missed Puzzles'})}, `See ${count(miss.length, 'Miss', 'Misses')}`), h('button', {class: 'go', onclick: again}, 'Play Again')))); if (run.up) { const k = run.up; run.up = 0; const t = setTimeout(() => celebrate(k), 700); return () => clearTimeout(t); }
}
// ---- For the other pages. Works at once, without loading the puzzles. ----
function summary() { const p = P(), l = levelAt(most('points')); return {rating: Math.round(rating()), tier: l.tier, level: l.level, points: l.points, next: l.part, streak: num(p.streak), rush: Math.max(0, ...Object.values(p.rush || {}).map(x => num(x))), solved: most('solved'), missed: missedList().length, daily: {done: !!p.days?.[dayOf()]}}; }
// From a lesson of the coach (Coach.THEME) to puzzles about the same thing. No button where puzzles would not help: careless draws, trades, the center, the clock.
const TRAINS = {hanging: 'Hanging piece', unsafe: 'Hanging piece', recapture: 'Hanging piece', free: 'Hanging piece', count: 'Remove the defender', fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discovered: 'Discovered attack', backrank: 'Back-rank mate', tactic: 'Deep calculation', king: 'Exposed king', development: 'Opening', defence: 'Defensive move', threat: 'Quiet move', plan: 'Quiet move',
  endgame: 'Endgame', endking: 'Pawn endgame', file: 'Rook endgame', passed: 'Advanced pawn', promotion: 'Promotion', sacrifice: 'Sacrifice'};
const trains = lesson => lesson === 'mate' ? `Mate in ${rating() < 1000 ? 1 : rating() < 1600 ? 2 : 3}` : TRAINS[lesson] || '';
const train = (lesson, short) => { const t = trains(lesson); return t ? h('button', {class: 'plain small train', 'aria-label': `${nice(t)} Puzzles`, onclick: () => go('solve', {mode: 'theme', theme: t})}, icon('puzzle'), short ? 'Puzzles' : `${nice(t)} Puzzles`) : null; };
globalThis.Puzzles = {summary, load, train, trains, nice, daily: dailyOf, themes: () => load().then(() => themeList().map(t => t.name)), themeNote: t => IDEA[t] || ''};
})();
