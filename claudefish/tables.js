// Exact answers for small endgames: which positions with up to four pieces are won, and in how many moves. Solved backwards from checkmate on the player's own device,
// so that the lessons never have to guess. This file runs in a worker of its own (learn.js starts it).
(() => {
// A class is named like 'KBNk', 'KQkr' or 'KPk:4' (4: the file of the pawn). Capitals: the side that tries to win. It is White here; a position with Black as the strong side is turned around.
// Values: 0 not won, 1 impossible position, n + 2: checkmate after n half moves (even: the weak side is to move, odd: the strong side).
const TYPE = 'kqrbnp', ROOK = [[0, 1], [0, -1], [1, 0], [-1, 0]], DIAG = [[1, 1], [-1, -1], [-1, 1], [1, -1]], JUMP = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], END = -2;
const step = (s, f, r) => { const x = (s & 7) + f, y = (s >> 3) + r; return x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : -1; };
// For every piece and square the squares it goes to, one direction after the other with -1 between them: 40 numbers for each square
const WAYS = [ROOK.concat(DIAG), ROOK.concat(DIAG), ROOK, DIAG, JUMP].map((dirs, type) => { const a = new Int8Array(64 * 40).fill(END); for (let s = 0; s < 64; s++) { let i = s * 40; for (const [f, r] of dirs) { for (let t = step(s, f, r); t >= 0; t = type > 0 && type < 4 ? step(t, f, r) : -1) a[i++] = t; a[i++] = -1; } } return a; });
const REACH = new Uint8Array(7 << 12), BETWEEN = new Uint8Array(1 << 18);  // REACH[type << 12 | from << 6 | to] on an empty board; type 5 and 6: the pawns of both sides
WAYS.forEach((a, type) => { for (let s = 0; s < 64; s++) for (let i = s * 40; a[i] !== END; i++) if (a[i] >= 0) { REACH[type << 12 | s << 6 | a[i]] = 1; if (type === 1) for (let j = i - 1; j >= s * 40 && a[j] >= 0; j--) BETWEEN[s << 12 | a[i] << 6 | a[j]] = 1; } });
for (let s = 0; s < 64; s++) for (const up of [1, -1]) for (const f of [-1, 1]) { const t = step(s, f, up); if (t >= 0) REACH[(up > 0 ? 5 : 6) << 12 | s << 6 | t] = 1; }
const order = c => (c < 'a' ? 0 : 10) + TYPE.indexOf(c.toLowerCase()), kindOf = c => c === 'p' ? 6 : TYPE.indexOf(c.toLowerCase());
// The class of some pieces [[letter, square, …]…] and the pieces in the order of its name. The first pawn stands on the files a to d, or the board is turned (flip).
function name(men) {
  const put = l => l.sort((a, b) => order(a[0]) - order(b[0]) || (a[1] & 7) - (b[1] & 7) || a[1] - b[1]), files = l => l.filter(x => /p/i.test(x[0])).map(x => x[1] & 7); let l = put(men.slice()), f = files(l), flip = 0;
  if (f[0] > 3) { flip = 7; l = put(men.map(([c, s, ...x]) => [c, s ^ 7, ...x])); f = files(l); } const kind = l.map(x => x[0]).join(''); return {key: kind + (f.length ? ':' + f.join('') : ''), kind, flip, men: l};
}
const KNOWN = /^K[QR]k[qrp]?$|^K(RR|BB|BN|P|BP|PP)k$/, ASKED = /^K(Q|R|P|RR|BB|BN|BP|PP)k$|^KQk[rpq]$/, canWin = kind => /[QRP]|B.*[BN]|NN/.test(kind.split('k')[0]);
class Table {
  constructor(key) {
    const [kind, files = ''] = key.split(':'), l = [...kind], pawn = c => c === 'P' || c === 'p'; let f = 0, bits = 0; this.key = key; this.letters = l; this.n = l.length; this.k = kind.indexOf('k'); this.pawns = files.length > 0;
    this.kind = Int32Array.from(l, kindOf); this.file = Int32Array.from(l, c => pawn(c) ? +files[f++] : -1); this.shift = Int32Array.from(l, (c, i) => { const s = bits; bits += pawn(c) ? 3 : !i && !this.pawns ? 4 : 6; return s; }); this.size = 1 << bits;
  }
  // The number of a position. Without pawns the strong king always stands in the corner of 16 squares around a1: the board is turned until he does.
  find(at) { const {n, file, shift, pawns} = this, flip = pawns ? 0 : ((at[0] & 7) > 3 ? 7 : 0) ^ (at[0] > 31 ? 56 : 0); let x = 0; for (let i = 0; i < n; i++) { const s = at[i] ^ flip; x |= (file[i] >= 0 ? s >> 3 : !i && !pawns ? (s & 3) | (s >> 3) << 2 : s) << shift[i]; } return x; }
}
const done = new Map();
// Is the weak king attacked on the square t? men: all pieces but him
const attacked = (men, t) => men.some(([c, s]) => c < 'a' && REACH[kindOf(c) << 12 | s << 6 | t] && !men.some(o => BETWEEN[s << 12 | t << 6 | o[1]]));
// The value of any position. In classes that are not solved (a new queen beside another piece) the strong side wins, unless the king takes what matters at once or has no move, or a new knight attacks king and queen (any other new knight is left out: 1). How long that takes is only a guess there: about as long as with the queen (9 moves) or the rook (15) alone.
function value(men, strongMoves) {
  const {key, kind, men: l} = name(men), T = done.get(key); if (T) return (strongMoves ? T.w : T.b)[T.find(l.map(x => x[1]))]; const k = men.find(m => m[0] === 'k')[1], others = men.filter(m => m[0] !== 'k'), check = attacked(others, k), guess = /Q/.test(kind) ? 20 : 32; if (strongMoves && check) return 1; if (!canWin(kind)) return 0;
  if (strongMoves) { const [, n] = men.find(m => m[0] === 'n') || [], hit = c => men.some(m => m[0] === c && REACH[4 << 12 | n << 6 | m[1]]); return n >= 0 ? hit('K') && hit('Q') ? 0 : 1 : guess + 1; }
  let free = 0; for (let i = k * 40, t; (t = WAYS[0][i]) !== END; i++) { if (t < 0) continue; const rest = others.filter(m => m[1] !== t); if (attacked(rest, t)) continue; free++; if (rest.length < others.length && !value([...rest, ['k', t]], true)) return 0; } return free ? guess : check ? 2 : 0;
}
function solve(key) {
  if (done.has(key)) return done.get(key); const T = new Table(key), {n, size, kind, shift, file, k, pawns, letters} = T, at = new Int32Array(4), here = new Uint8Array(64), alone = n === k + 1;
  // Where a capture leads (piece j is gone) and what a pawn i turns into: the class, and which piece is where in it. null: that can never be won
  const link = (j, i, z) => { const l = name(letters.map((c, x) => [x === i ? z : c, x !== i && file[x] >= 0 ? file[x] : 0, x]).filter(m => m[2] !== j)); return !canWin(l.kind) ? null : KNOWN.test(l.kind) ? {T: solve(l.key), from: Int32Array.from(l.men, m => m[2]), flip: l.flip, at: new Int32Array(4)} : undefined; };
  const taken = letters.map((_, j) => j && j !== k ? link(j, -1) : null), grown = letters.map((c, i) => file[i] < 0 ? [] : c === 'P' ? ['Q', 'R'].map(z => [z, link(-1, i, z)]) : ['q', 'n'].map(z => [z, link(-1, i, z)]));  // for the weak side a new rook or bishop never does more than one of these
  const read = x => { for (let i = 0; i < n; i++) { const v = x >> shift[i]; at[i] = file[i] >= 0 ? (v & 7) << 3 | file[i] : !i && !pawns ? (v & 3) | (v & 12) << 1 : v & 63; } };
  const hits = (i, t, i2, t2, gone) => { const a = at[i]; if (!REACH[kind[i] << 12 | a << 6 | t]) return false; for (let j = 0; j < n; j++) if (j !== i && j !== gone && BETWEEN[a << 12 | t << 6 | (j === i2 ? t2 : at[j])]) return false; return true; };
  // Is the king of the side that moved attacked after piece i has gone to t and piece j is off the board?
  const exposed = (i, t, j, strong) => { const s = strong ? 0 : k, king = s === i ? t : at[s]; for (let x = strong ? k + 1 : 0; x < (strong ? n : k); x++) if (x !== j && hits(x, king, i, t, j)) return true; return strong ? REACH[at[k] << 6 | king] : false; };
  const follow = (L, i, t, j, strong, z) => {  // the value after such a move, for the other side; 1: not legal
    if (exposed(i, t, j, strong)) return 1; if (L === null) return 0; if (L === undefined) { const l = []; for (let x = 0; x < n; x++) if (x !== j) l.push([x === i && z ? z : letters[x], x === i ? t : at[x]]); return value(l, !strong); }
    const {at: q, from, flip, T: O} = L; for (let y = 0; y < from.length; y++) q[y] = (from[y] === i ? t : at[from[y]]) ^ flip; return (strong ? O.b : O.w)[O.find(q)];
  };
  // The best capture or promotion for the side to move: -1 none, 0 nothing won, or the value for the other side after it
  const exits = strong => {
    let best = -1; const from = strong ? 0 : k, to = strong ? k : n, foe = strong ? k + 1 : 1, last = strong ? n : k;
    const add = v => { if (v === 1) return; if (strong) { if (v ? best <= 0 || v < best : best < 0) best = v; } else if (best && (v === 0 || v > best)) best = v; };
    for (let i = from; i < to; i++) {
      for (let j = foe; j < last; j++) if (hits(i, at[j], -1, 0, -1)) { if (file[i] >= 0) { for (const [z] of at[j] >> 3 === 0 || at[j] >> 3 === 7 ? grown[i] : [[letters[i]]]) add(follow(undefined, i, at[j], j, strong, z)); } else add(follow(taken[j], i, at[j], j, strong)); }
      if (file[i] >= 0) { const t = at[i] + (strong ? 8 : -8); if ((t >> 3 === 0 || t >> 3 === 7) && !here[t]) for (const [z, L] of grown[i]) add(follow(L, i, t, -1, strong, z)); }
    } return best;
  };
  const w = T.w = new Uint8Array(size), b = T.b = new Uint8Array(size), left = new Uint8Array(size), leaves = !alone || pawns, grabs = leaves || k > 2; let far = 2;
  // Which positions are possible at all
  for (let x = 0; x < size; x++) {
    read(x); let bad = REACH[at[0] << 6 | at[k]] || at[0] === at[k]; for (let i = 1; i < n && !bad; i++) { if (file[i] >= 0 && (at[i] < 8 || at[i] > 55)) bad = 1; for (let j = 0; j < i; j++) if (at[i] === at[j]) bad = 1; } if (bad) { w[x] = b[x] = 1; continue; }
    for (let i = 1; i < k; i++) if (hits(i, at[k], -1, 0, -1)) { w[x] = 1; break; } for (let i = k + 1; i < n; i++) if (hits(i, at[0], -1, 0, -1)) { b[x] = 1; break; }
  }
  // First what is decided at once, and how many quiet moves the weak side has
  for (let x = 0; x < size; x++) {
    if (w[x] === 1 && b[x] === 1) continue; read(x); for (let i = 0; i < n; i++) here[at[i]] = 1;
    if (w[x] === 0 && leaves) { const v = exits(true); if (v > 1) { w[x] = v + 1; if (v >= far) far = v + 1; } }
    if (b[x] === 0) {
      let free = 0; for (let i = k; i < n; i++) {
        const s = at[i], base = x - (file[i] >= 0 ? s >> 3 : s) * (1 << shift[i]); if (file[i] >= 0) { if (s > 15 && !here[s - 8]) { if (w[x - (1 << shift[i])] !== 1) free++; if (s > 47 && !here[s - 16] && w[x - (2 << shift[i])] !== 1) free++; } continue; }
        const L = WAYS[kind[i]]; for (let r = s * 40, t; (t = L[r]) !== END; r++) { if (t < 0) continue; if (here[t]) { while (L[r + 1] >= 0) r++; continue; } if (w[base + (t << shift[i])] !== 1) free++; }
      }
      const v = exits(false); if (v === 0) left[x] = 255; else if (free) left[x] = free; else if (v > 1) { b[x] = v + 1; if (v >= far) far = v + 1; } else if (w[x] === 1) b[x] = 2; else left[x] = 255;
    }
    for (let i = 0; i < n; i++) here[at[i]] = 0;
  }
  // Then backwards from checkmate, one half move after the other: a position is won when one move leads to a lost one, and lost when all moves lead to won ones
  const old = new Int32Array(4), lose = (y, d) => { if (b[y] || left[y] === 255 || --left[y]) return; let v = d; if (grabs) { old.set(at); for (let i = 0; i < n; i++) here[at[i]] = 0; read(y); for (let i = 0; i < n; i++) here[at[i]] = 1; const e = exits(false); if (e > v) v = e; for (let i = 0; i < n; i++) here[at[i]] = 0; at.set(old); for (let i = 0; i < n; i++) here[at[i]] = 1; } b[y] = v + 1; if (v >= far) far = v + 1; };
  for (let d = 2; d <= far && d < 250; d++) {
    const strong = d % 2 === 0, from = strong ? b : w, i0 = strong ? 0 : k, i1 = strong ? k : n;
    for (let x = 0; x < size; x++) {
      if (from[x] !== d) continue; read(x); for (let i = 0; i < n; i++) here[at[i]] = 1; if (d === far) far = d + 1;
      for (let i = i0; i < i1; i++) {
        const s = at[i], u = 1 << shift[i];
        if (file[i] >= 0) { const up = strong ? 8 : -8, a = s - up; if (strong ? a > 7 : a < 56) if (!here[a]) { const y = strong ? x - u : x + u, z = strong ? x - 2 * u : x + 2 * u; if (strong) { if (w[y] === 0 || w[y] > d + 1) w[y] = d + 1; } else lose(y, d); if (strong ? s >> 3 === 3 : s >> 3 === 4) if (!here[a - up]) { if (strong) { if (w[z] === 0 || w[z] > d + 1) w[z] = d + 1; } else lose(z, d); } } continue; }
        const L = WAYS[kind[i]], turn = i === 0 && !pawns; for (let r = s * 40, t; (t = L[r]) !== END; r++) { if (t < 0) continue; if (here[t]) { while (L[r + 1] >= 0) r++; continue; } let y = x + (t - s) * u; if (turn) { at[0] = t; y = T.find(at); at[0] = s; } if (strong) { if (w[y] === 0 || w[y] > d + 1) w[y] = d + 1; } else lose(y, d); }
      }
      for (let i = 0; i < n; i++) here[at[i]] = 0;
    }
  }
  done.set(key, T); return T;
}
// What becomes of a position {board, turn} of Rules when the side 'strong' tries to win: 0 not won, n + 1: checkmate after n half moves; null: these pieces are not in the tables
function look({board, turn}, strong) {
  const men = []; board.forEach((c, s) => { if (c) men.push(strong === 'w' ? [c, s] : [c < 'a' ? c.toLowerCase() : c.toUpperCase(), s ^ 56]); }); const {key, kind} = name(men);
  if (!canWin(kind)) return 0; const v = ASKED.test(kind) ? (solve(key), value(men, turn === strong)) : /[QR].*k$/.test(kind) ? value(men, turn === strong) : kind === 'KQkn' && turn === strong ? value(men, true) * 40 : -1; return v < 0 ? null : v ? v - 1 : 0;
}
globalThis.Tables = {solve, done, Table, name, value, look};
// Messages in: {id, strong, list: [positions]}, answered with {id, values} or {id, error}
if (typeof document === 'undefined' && typeof postMessage === 'function') globalThis.onmessage = ({data}) => { try { postMessage({id: data.id, values: data.list.map(p => look(p, data.strong))}); } catch (e) { postMessage({id: data.id, error: String(e?.message || e)}); } };
})();
