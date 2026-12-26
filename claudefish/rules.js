// Chess rules: positions, legal moves, notation, PGN. Squares are numbered 0 (a1) to 63 (h8), pieces are letters, capitals for White.
(() => {
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const VALUE = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 100};
const nameOf = s => 'abcdefgh'[s & 7] + ((s >> 3) + 1);
const squareOf = t => t.charCodeAt(0) - 97 + 8 * (t.charCodeAt(1) - 49);
const colourOf = pc => !pc ? '' : pc < 'a' ? 'w' : 'b';
const other = c => c === 'w' ? 'b' : 'w';
const step = (s, df, dr) => { const f = (s & 7) + df, r = (s >> 3) + dr; return f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 8 + f : -1; };
const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [-1, 1], [1, -1]];  // the first four are the rook's
const RAYS = [], KNIGHT = [], KING = [];
for (let s = 0; s < 64; s++) {
  RAYS[s] = DIRS.map(([f, r]) => { const o = []; for (let t = step(s, f, r); t >= 0; t = step(t, f, r)) o.push(t); return o; });
  KNIGHT[s] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].map(([f, r]) => step(s, f, r)).filter(t => t >= 0);
  KING[s] = DIRS.map(([f, r]) => step(s, f, r)).filter(t => t >= 0);
}
const slides = {b: [4, 5, 6, 7], r: [0, 1, 2, 3], q: [0, 1, 2, 3, 4, 5, 6, 7]};

function fromFen(fen) {
  const [place, turn = 'w', castle = '-', ep = '-', half = '0', full = '1'] = String(fen).trim().split(/\s+/), board = Array(64).fill('');
  const rows = place.split('/'); if (rows.length !== 8) return null;
  for (let r = 0; r < 8; r++) { let f = 0; for (const ch of rows[r]) { if (ch >= '1' && ch <= '8') f += +ch; else if ('pnbrqkPNBRQK'.includes(ch) && f < 8) board[(7 - r) * 8 + f++] = ch; else return null; } if (f !== 8) return null; }
  const p = {board, turn: turn === 'b' ? 'b' : 'w', castle: castle === '-' ? '' : castle, ep: ep === '-' ? -1 : squareOf(ep), half: +half || 0, full: +full || 1};
  if (board.filter(x => x === 'K').length !== 1 || board.filter(x => x === 'k').length !== 1 || inCheck(p, other(p.turn))) return null;
  return p;
}
function placement(p) {
  let out = '';
  for (let r = 7; r >= 0; r--) { let gap = 0; for (let f = 0; f < 8; f++) { const x = p.board[r * 8 + f]; if (!x) gap++; else { if (gap) out += gap; gap = 0; out += x; } } if (gap) out += gap; if (r) out += '/'; }
  return out;
}
// En passant is only written when a pawn could really capture that way, so equal positions always get the same key.
const epShown = p => p.ep >= 0 && attackers(p.board, p.ep, p.turn).some(s => p.board[s].toLowerCase() === 'p') ? nameOf(p.ep) : '-';
const keyOf = p => `${placement(p)} ${p.turn} ${p.castle || '-'} ${epShown(p)}`;
const toFen = p => `${keyOf(p)} ${p.half} ${p.full}`;

// Squares from which pieces of one colour attack a square.
function attackers(board, s, c) {
  const out = [], up = c === 'w' ? -1 : 1, is = (t, l) => t >= 0 && board[t] === (c === 'w' ? l.toUpperCase() : l);
  for (const df of [-1, 1]) { const t = step(s, df, up); if (is(t, 'p')) out.push(t); }
  for (const t of KNIGHT[s]) if (is(t, 'n')) out.push(t);
  for (const t of KING[s]) if (is(t, 'k')) out.push(t);
  RAYS[s].forEach((ray, d) => { for (const t of ray) if (board[t]) { if (is(t, d < 4 ? 'r' : 'b') || is(t, 'q')) out.push(t); break; } });
  return out;
}
const kingOf = (board, c) => board.indexOf(c === 'w' ? 'K' : 'k');
const inCheck = (p, c = p.turn) => attackers(p.board, kingOf(p.board, c), other(c)).length > 0;
// Squares a piece attacks (also its own side's pieces: those it defends).
function attacksFrom(board, s) {
  const pc = board[s], t = pc.toLowerCase(), c = colourOf(pc);
  if (t === 'p') return [-1, 1].map(df => step(s, df, c === 'w' ? 1 : -1)).filter(x => x >= 0);
  if (t === 'n') return KNIGHT[s]; if (t === 'k') return KING[s];
  const out = []; for (const d of slides[t] || []) for (const x of RAYS[s][d]) { out.push(x); if (board[x]) break; }
  return out;
}
function play(p, m) {
  const board = p.board.slice(), c = p.turn, white = c === 'w'; let castle = p.castle, ep = -1;
  board[m.to] = m.promo ? (white ? m.promo.toUpperCase() : m.promo) : board[m.from]; board[m.from] = '';
  if (m.kind === 'ep') board[m.to + (white ? -8 : 8)] = '';
  if (m.kind === 'castle') { const [a, b] = m.to > m.from ? [m.to + 1, m.to - 1] : [m.to - 2, m.to + 1]; board[b] = board[a]; board[a] = ''; }
  if (m.kind === 'double') ep = (m.from + m.to) / 2;
  if (castle) for (const [s, l] of [[0, 'Q'], [7, 'K'], [56, 'q'], [63, 'k'], [4, 'KQ'], [60, 'kq']]) if (m.from === s || m.to === s) for (const x of l) castle = castle.replace(x, '');
  return {board, turn: other(c), castle, ep, half: m.piece.toLowerCase() === 'p' || m.captured ? 0 : p.half + 1, full: p.full + (white ? 0 : 1)};
}
function pseudo(p) {
  const out = [], {board, turn: c} = p, white = c === 'w', up = white ? 8 : -8;
  const add = (from, to, kind = '', captured = board[to]) => {
    const piece = board[from], last = piece.toLowerCase() === 'p' && (to >> 3 === 0 || to >> 3 === 7);
    for (const promo of last ? ['q', 'r', 'b', 'n'] : ['']) out.push({from, to, piece, captured, promo, kind});
  };
  for (let s = 0; s < 64; s++) {
    const pc = board[s]; if (!pc || colourOf(pc) !== c) continue; const t = pc.toLowerCase();
    if (t === 'p') {
      if (!board[s + up]) { add(s, s + up); if (s >> 3 === (white ? 1 : 6) && !board[s + 2 * up]) add(s, s + 2 * up, 'double'); }
      for (const x of attacksFrom(board, s)) if (board[x] ? colourOf(board[x]) !== c : x === p.ep) board[x] ? add(s, x) : add(s, x, 'ep', white ? 'p' : 'P');
    } else {
      for (const x of attacksFrom(board, s)) if (colourOf(board[x]) !== c) add(s, x);
      if (t === 'k' && s === (white ? 4 : 60) && !inCheck(p)) for (const [l, path, clear, rook] of [['k', [1, 2], [1, 2], 3], ['q', [-1, -2], [-1, -2, -3], -4]])
        if (p.castle.includes(white ? l.toUpperCase() : l) && board[s + rook] === (white ? 'R' : 'r') && clear.every(d => !board[s + d]) && path.every(d => !attackers(board, s + d, other(c)).length)) add(s, s + path[1], 'castle');
    }
  }
  return out;
}
const legal = p => pseudo(p).filter(m => !inCheck(play(p, m), p.turn));
const uci = m => nameOf(m.from) + nameOf(m.to) + m.promo;
const fromUci = (p, text) => legal(p).find(m => uci(m) === text) || null;
// A move as a short note that also says what it took ("d4e5xn"), so that it can be taken back: unplay gives the position before it and the move itself, or null when the note does not fit the position.
const trace = m => uci(m) + (m.captured && m.kind !== 'ep' ? 'x' + m.captured.toLowerCase() : '');
function unplay(p, note) {
  const g = /^([a-h][1-8])([a-h][1-8])([qrbn]?)(?:x([qrbnp]))?$/.exec(note || ''); if (!g) return null; const from = squareOf(g[1]), to = squareOf(g[2]), c = other(p.turn), white = c === 'w', board = p.board.slice(), pc = board[to]; if (colourOf(pc) !== c || board[from]) return null;
  const low = pc.toLowerCase(), slant = low === 'p' && (from & 7) !== (to & 7) && !g[4], home = low === 'k' && Math.abs(from - to) === 2, short = to > from; board[from] = g[3] ? (white ? 'P' : 'p') : pc; board[to] = !g[4] ? '' : white ? g[4] : g[4].toUpperCase();
  if (slant && to >> 3 !== (white ? 5 : 2)) return null;  // a pawn that went sideways without a capture in the note: only en passant does that
  if (slant) board[to + (white ? -8 : 8)] = white ? 'p' : 'P'; if (home) { const [a, b] = short ? [to + 1, to - 1] : [to - 2, to + 1]; board[a] = board[b]; board[b] = ''; }
  const q = {board, turn: c, castle: home ? [...'KQkq'].filter(x => p.castle.includes(x) || x === (white ? short ? 'K' : 'Q' : short ? 'k' : 'q')).join('') : p.castle, ep: slant ? to : -1, half: 0, full: white ? p.full : Math.max(1, p.full - 1)}, m = kingOf(board, c) < 0 ? null : fromUci(q, g[1] + g[2] + g[3]); return m && play(q, m).board.every((x, s) => x === p.board[s]) ? {pos: q, move: m} : null;
}
function sanBody(p, m, moves) {
  const t = m.piece.toUpperCase(), x = m.captured ? 'x' : '';
  if (m.kind === 'castle') return m.to > m.from ? 'O-O' : 'O-O-O';
  if (t === 'P') return (x ? 'abcdefgh'[m.from & 7] + 'x' : '') + nameOf(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
  const twins = moves.filter(o => o.piece === m.piece && o.to === m.to && o.from !== m.from); let from = '';
  if (twins.length) from = !twins.some(o => (o.from & 7) === (m.from & 7)) ? nameOf(m.from)[0] : !twins.some(o => o.from >> 3 === m.from >> 3) ? nameOf(m.from)[1] : nameOf(m.from);
  return t + from + x + nameOf(m.to);
}
function san(p, m, moves = legal(p)) { const q = play(p, m); return sanBody(p, m, moves) + (inCheck(q) ? (legal(q).length ? '+' : '#') : ''); }
function fromSan(p, text) {
  const clean = t => t.replace(/[+#!?=]|e\.p\./g, '').replace(/0/g, 'O'), want = clean(text), moves = legal(p);
  const exact = moves.find(m => clean(sanBody(p, m, moves)) === want); if (exact) return exact;
  // Some programs write more than needed ("Ngf3", "e2e4"): accept any single move that fits.
  const g = /^([NBRQK]?)([a-h]?)([1-8]?)x?([a-h][1-8])([NBRQ]?)$/.exec(want); if (!g) return null;
  const fit = moves.filter(m => m.piece.toUpperCase() === (g[1] || 'P') && nameOf(m.to) === g[4] && (!g[2] || nameOf(m.from)[0] === g[2]) && (!g[3] || nameOf(m.from)[1] === g[3]) && m.promo.toUpperCase() === g[5]);
  return fit.length === 1 ? fit[0] : null;
}
function lacksMaterial(board) {
  const men = []; for (let s = 0; s < 64; s++) { const t = board[s].toLowerCase(); if (!t || t === 'k') continue; if (!'nb'.includes(t)) return false; men.push([t, (s ^ s >> 3) & 1, board[s] < 'a']); }
  // Nobody can force mate: at most one bishop or knight each, two knights against a bare king, or only bishops on squares of one colour
  const white = men.filter(m => m[2]).length, black = men.length - white; return (white < 2 && black < 2) || (men.length === 2 && !(white && black) && men.every(m => m[0] === 'n')) || men.every(m => m[0] === 'b' && m[1] === men[0][1]);
}
// How a game stands: '' while it goes on. keys: the keys of all positions so far, this one last.
function ending(p, keys = []) {
  if (!legal(p).length) return inCheck(p) ? 'checkmate' : 'stalemate';
  if (lacksMaterial(p.board)) return 'material';
  const k = keyOf(p); if (keys.filter(x => x === k).length >= 3) return 'repetition';
  return p.half >= 100 ? 'fifty' : '';
}
// What a capture wins in pawns once both sides have captured on that square as long as it pays (cheapest piece first).
function exchange(p, m) {
  const board = p.board.slice(), gain = [m.captured ? VALUE[m.captured.toLowerCase()] : 0]; let c = other(p.turn), on = VALUE[(m.promo || m.piece).toLowerCase()];
  if (m.promo) gain[0] += VALUE[m.promo] - 1;
  board[m.to] = m.piece; board[m.from] = ''; if (m.kind === 'ep') board[m.to + (p.turn === 'w' ? -8 : 8)] = '';
  for (let d = 1; d < 32; d++) {
    const list = attackers(board, m.to, c).sort((a, b) => VALUE[board[a].toLowerCase()] - VALUE[board[b].toLowerCase()]); let s = -1;
    for (const x of list) { const k = board.slice(); k[m.to] = k[x]; k[x] = ''; if (!attackers(k, board[x].toLowerCase() === 'k' ? m.to : kingOf(k, c), other(c)).length) { s = x; break; } }  // pinned pieces do not count
    if (s < 0) break;
    gain[d] = on - gain[d - 1]; on = VALUE[board[s].toLowerCase()]; board[m.to] = board[s]; board[s] = ''; c = other(c);
  }
  for (let d = gain.length - 1; d > 0; d--) gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
  return gain[0];
}
const material = (board, c) => board.reduce((n, x) => n + (x && x.toLowerCase() !== 'k' && colourOf(x) === c ? VALUE[x.toLowerCase()] : 0), 0);

// ---- Reading games ----
// Other programs write figures, long dashes, curly quotes or invisible signs: all of that is made plain first.
const FIGURE = {'♔': 'K', '♚': 'K', '♕': 'Q', '♛': 'Q', '♖': 'R', '♜': 'R', '♗': 'B', '♝': 'B', '♘': 'N', '♞': 'N', '♙': '', '♟': ''};
const tidy = t => String(t).replace(/\r\n?/g, '\n').replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFE0E\uFE0F\uFEFF]/g, '').replace(/[“”„‟«»″]/g, '"').replace(/[‐-―−]/g, '-').replace(/½/g, '1/2').replace(/…/g, '...').replace(/\b(1|0|1\/2) ?- ?(1|0|1\/2)(?=\s|$)/g, '$1-$2');
// Piece letters of other languages in the order K Q R B N: German, French, Spanish and Italian, Portuguese, Dutch, Polish, Czech
const LETTERS = ['', 'KDTLS', 'RDTFC', 'RDTAC', 'RDTBC', 'KDTLP', 'KHWGS', 'KDVSJ'];
// 1 comment, 2 tag, 3 its text, 4 other brackets, 5 round brackets, 6 result, 7 move number, 8 its dots, 9 word (times like "1.2s" are passed over). A move number may stand without a dot: "1 e4 e5"
const words = () => /\{([^}]*)\}|;[^\n]*|\[\s*([A-Za-z]\w*)\s+"((?:\\.|[^\\\n]){0,600}?)"\s*\]|\[([^\]"\n]{0,200})\]|([()])|\$\d+|\d+(?:\.\d+)?\s?s(?!\w)|(1-0|0-1|1\/2-1\/2|1\/2|\*)(?![\w/-])|(\d+)(?:\s*\.(\s*\.\s*\.|\.\.)?|(?=[)\s]\s*(?:[A-Z♔-♟]?[a-h]?[1-8]?[x:×-]?[a-h][1-8]|[oO0]-[oO0])))|([^\s{}();$[\]]+)|\S/g;
const likeMove = w => /^(?:[A-Z♔-♟]?[a-h]?[1-8]?[x:×-]?[a-h][1-8]|[oO0]-[oO0])/.test(w);
// Lines that start with % are notes of other programs, unless they stand inside a comment
function noNotes(t) { if (!/^[ \t]*%/m.test(t)) return t; let open = false; return t.split('\n').filter(l => { if (!open && /^[ \t]*%/.test(l)) return false; const a = l.lastIndexOf('{'), b = l.lastIndexOf('}'); if (a !== b) open = a > b; return true; }).join('\n'); }
// Cuts a text into its games without reading the moves: [{tags, text}]. A game begins with tags, or with a new move 1.
function cutPgn(text) {
  let all = noNotes(tidy(text)); const cut = all.indexOf('{', all.lastIndexOf('}') + 1); if (cut >= 0) all = all.slice(0, cut);  // the end is missing in the middle of a comment
  const list = [], re = words(); let g, x, depth = 0; const begin = at => { if (x) x.to = at; list.push(x = {tags: {}, named: false, at: -1, to: all.length, n: 0, last: 0, over: false}); depth = 0; }; begin(0);
  while ((g = re.exec(all))) {
    if (g[2]) { if (x.n || x.over || g[2] in x.tags) begin(g.index); x.tags[g[2]] = g[3].replace(/\\(.)/g, '$1'); x.named = true; x.at = -1; x.last = 0; }
    else if (g[5]) depth = Math.max(0, depth + (g[5] === '(' ? 1 : -1));
    else if (depth) continue;
    else if (g[6]) x.over = x.named || x.n > 0;
    else if (g[7]) { if (x.over || (+g[7] === 1 && !g[8] && (x.last > 1 || x.n > (x.last ? 1 : 0)))) begin(g.index); if (x.at < 0) x.at = g.index; x.last = +g[7]; }
    else if (g[9] && likeMove(g[9]) && !x.over) { if (x.at < 0) x.at = g.index; x.n++; }
  }
  const good = list.filter(y => y.named || (y.n && y.last)), some = good.length ? good : [list.find(y => y.n) || list[0]];
  return some.map(y => ({tags: y.tags, text: y.at < 0 ? '' : all.slice(y.at, y.to)}));
}
// Reads one of these games. bad: why reading stopped, '' if everything was read.
function readGame({tags, text}) {
  text = text.replace(/([=18]?)([♔-♟])(\s?)/g, (_, e, x, gap) => e + FIGURE[x] + (e ? gap : '')).replace(/([a-h][18])=?\(([A-Z])\)/g, '$1=$2');
  let best = null; for (const letters of LETTERS) { const r = readMoves(text, tags, letters); if (!best || r.moves.length > best.moves.length) best = r; if (!r.bad) break; } return {tags, ...best};
}
function readMoves(text, tags, letters) {
  const moves = [], clocks = [], sans = [], start = tags.FEN || START; let p = fromFen(start), result = '*', bad = '';
  if (!p) return {moves, clocks, sans, result, start, bad: 'The starting position could not be read.'};
  const keys = [keyOf(p)], re = words(); let g, depth = 0;
  while ((g = re.exec(text))) {
    if (g[5]) { depth = Math.max(0, depth + (g[5] === '(' ? 1 : -1)); continue; } if (depth) continue;
    if (g[1] !== undefined || g[4] !== undefined) { const c = /%clk\s+(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)/.exec(g[1] ?? g[4]); if (c && moves.length) clocks[moves.length - 1] = (+c[1] || 0) * 3600 + +c[2] * 60 + +c[3]; }
    else if (g[6]) { result = g[6] === '1/2' ? '1/2-1/2' : g[6]; break; }
    else if (g[9]) {
      const raw = g[9]; if (/^([^a-zA-Z0-9]+|\d[\d:.]*[ms]?|T?N|e\.?p\.?)$/.test(raw)) continue;  // signs like "+-", times and "e.p."
      const m = readMove(p, raw, letters); if (!m) { if (!likeMove(raw)) { const rest = words(); rest.lastIndex = re.lastIndex; let o; while ((o = rest.exec(text)) && !(o[9] && likeMove(o[9]))); if (!o) break; } bad = `Move ${p.full}: “${raw.slice(0, 12)}” is not possible here.`; break; }
      sans.push(san(p, m)); moves.push(uci(m)); p = play(p, m); keys.push(keyOf(p));
    }
  }
  if (depth && !bad) bad = `After move ${p.turn === 'w' ? p.full - 1 : p.full}: a bracket “(” is never closed.`;
  if (['1-0', '0-1', '1/2-1/2'].includes(tags.Result)) result = tags.Result;
  const end = !bad && moves.length ? ending(p, keys) : ''; if (end === 'checkmate') result = p.turn === 'w' ? '0-1' : '1-0'; else if (end === 'stalemate' || (end && result === '*' && p.half <= 100)) result = '1/2-1/2';  // what stands on the board counts
  return {moves, clocks, sans, result, start, bad};
}
// One written move, also in long form ("e2-e4"), with letters of another language or typed in a hurry ("nf3")
function readMove(p, raw, letters) {
  let w = raw.replace(/(e\.?p\.?)?[,.;]*$/, '').replace(/[×:]/g, 'x').replace(/([a-h][1-8])-(?=[a-h][1-8])/, '$1').replace(/([a-h][18])[=/]?([a-zA-Z])$/, (_, a, b) => a + b.toUpperCase()).replace(/^[oO0]-?[oO0](-?[oO0])?(?![a-z\d])/, (_, long) => long ? 'O-O-O' : 'O-O');
  if (letters && !w.startsWith('O')) { let ok = true; w = w.replace(/[A-Z]/g, x => { const i = letters.indexOf(x); if (i < 0) ok = false; return 'KQRBN'[i]; }); if (!ok) return null; }
  return fromSan(p, w) || (letters || !w ? null : /^[a-h][1-8][a-h][1-8]/i.test(w) ? fromUci(p, w.toLowerCase()) : fromSan(p, w[0].toUpperCase() + w.slice(1)));
}
const readGames = (text, most = Infinity) => cutPgn(text).slice(0, most).map(readGame);
// The first game of a text; games: how many there are
function readPgn(text) { const list = cutPgn(text); let first = null; for (const x of list) { const g = readGame(x); if (!first || (g.moves.length && !first.moves.length)) first = g; if (first.moves.length) break; } return {...first, games: list.length}; }
function writePgn({tags = {}, moves, start = START, result = '*'}) {
  let p = fromFen(start), text = '', n = p.full, line = '';
  const push = w => { if ((line + ' ' + w).length > 78) { text += line + '\n'; line = w; } else line += (line ? ' ' : '') + w; };
  moves.forEach((u, i) => { const m = fromUci(p, u); if (p.turn === 'w') push(n + '.'); else if (!i) push(n + '...'); push(san(p, m)); if (p.turn === 'b') n++; p = play(p, m); }); push(result);
  const all = {...tags, Result: result, ...(start !== START ? {SetUp: '1', FEN: start} : {})};
  return Object.entries(all).map(([k, v]) => `[${k} "${String(v).replace(/["\\]/g, '\\$&')}"]`).join('\n') + '\n\n' + text + line + '\n';
}
const perft = (p, d) => { const l = legal(p); if (d <= 1) return l.length; let n = 0; for (const m of l) n += perft(play(p, m), d - 1); return n; };
globalThis.Rules = {START, VALUE, RAYS, KNIGHT, KING, nameOf, squareOf, colourOf, other, step, fromFen, toFen, keyOf, attackers, attacksFrom, kingOf, inCheck, play, legal, uci, fromUci, trace, unplay, san, fromSan, ending, lacksMaterial, exchange, material, cutPgn, readGame, readGames, readPgn, writePgn, perft};
})();
