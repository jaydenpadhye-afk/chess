// The coach: finds out what a move does on the board and says it in plain words. Every statement is checked on the position first.
(() => {
const R = globalThis.Rules, V = R.VALUE, WORD = {p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king'};
const low = x => x.toLowerCase(), word = (p, s) => WORD[low(p.board[s])], at = s => R.nameOf(s), cap = s => s ? s[0].toUpperCase() + s.slice(1) : s, pick = (list, n) => list[Math.abs(n) % list.length];
const pass = p => ({...p, turn: R.other(p.turn), ep: -1}), of = (b, s) => R.colourOf(b[s]), row = (s, c) => c === 'w' ? s >> 3 : 7 - (s >> 3);  // row 0 is the side's own first rank
const CENTRE = [27, 28, 35, 36], far = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));  // d4 e4 d5 e5; steps of a king
// One strange position must never stop a review: the error goes to the console, and the plain answer is taken
const safe = (f, plain) => (...a) => { try { return f(...a); } catch (e) { console.error('coach', e); return plain(...a); } };
// ---- What there is on the board ----
// Captures that win material at once for the side to move, the best first
const wins = p => R.legal(p).filter(m => m.captured).map(m => ({m, gain: R.exchange(p, m)})).filter(x => x.gain > 0).sort((a, b) => b.gain - a.gain);
const mates = p => R.legal(p).find(m => { const q = R.play(p, m); return R.inCheck(q) && !R.legal(q).length; });
const take = (b, from, to, c) => low(b[from]) === 'k' && R.attackers(b.map((x, k) => k === from ? '' : x), to, R.other(c)).length ? 0 : R.exchange({board: b, turn: c}, {from, to, piece: b[from], captured: b[to], promo: '', kind: ''});  // the count on a square, no matter who is in check
const falls = (b, s, by) => R.attackers(b, s, by).some(a => take(b, a, s, by) > 0);
// What a capture really brings: the count on the square, minus what the other side can newly take elsewhere; nothing if it allows checkmate
function real(p, m) {
  const gain = R.exchange(p, m); if (gain <= 0) return 0; const q = R.play(p, m); if (!R.legal(q).length) return R.inCheck(q) ? 100 : 0; if (mates(q)) return 0;
  const next = wins(q).find(x => x.m.to !== m.to); return next ? gain - Math.max(0, next.gain - (R.inCheck(p) ? 0 : wins(pass(p))[0]?.gain || 0)) : gain;
}
// Pieces that the piece on s attacks and that are worth it: the king, something dearer, or something without enough protection
function hits(q, s) {
  const c = of(q.board, s), us = q.turn === c ? q : pass(q), free = R.inCheck(us, R.other(c)) ? null : R.legal(us).filter(m => m.from === s), out = [];
  for (const t of R.attacksFrom(q.board, s)) {
    const x = q.board[t]; if (!x || R.colourOf(x) === c) continue; if (low(x) === 'k') { out.push({s: t, t: 'k', value: 100}); continue; }
    if (free && !free.some(m => m.to === t)) continue; const gain = take(q.board, s, t, c); if (gain > 0) out.push({s: t, t: low(x), value: V[low(x)], gain});
  }
  return out.sort((a, b) => b.value - a.value);
}
// Pins and skewers by the piece on s: something in front and something dearer or loose behind it on the same line
function through(q, s) {
  const b = q.board, pc = low(b[s] || ' '), c = of(b, s), out = []; if (!'brq'.includes(pc)) return out;
  R.RAYS[s].forEach((ray, d) => {
    if ((d < 4 && pc === 'b') || (d >= 4 && pc === 'r')) return; const [x, y] = ray.filter(t => b[t]); if (y === undefined || of(b, x) === c || of(b, y) === c) return;
    const A = low(b[x]), B = low(b[y]), loose = !R.attackers(b, y, R.other(c)).some(t => t !== x), bites = R.attacksFrom(b, x).includes(s) && V[A] <= V[pc];  // bites: the piece in front can take back in kind
    if (A !== 'k' && A !== 'p' && !bites && (B === 'k' || (V[B] > V[A] && V[B] > V[pc]))) out.push({kind: 'pin', a: x, b: y});
    else if ((A === 'k' || (V[A] > V[pc] && V[A] >= V[B])) && B !== 'p' && (V[B] > V[pc] || loose)) out.push({kind: 'skewer', a: x, b: y});
  });
  return out;
}
// A piece behind the one that moved away now attacks something worth it
function uncovered(p, m, q) {
  const c = p.turn, found = []; if (m.kind === 'castle') return null; for (let s = 0; s < 64; s++) {
    const x = q.board[s]; if (!x || s === m.to || R.colourOf(x) !== c || !'brq'.includes(low(x))) continue; const before = R.attacksFrom(p.board, s); if (!before.includes(m.from)) continue;
    const h = hits(q, s).find(k => !before.includes(k.s)); if (h) found.push({s, hit: h});
  }
  return found.sort((a, b) => (b.hit.t === 'k' ? 99 : V[b.hit.t]) - (a.hit.t === 'k' ? 99 : V[a.hit.t]))[0] || null;
}
const passed = (board, s) => { const c = of(board, s), up = c === 'w' ? 1 : -1; for (let r = (s >> 3) + up; r >= 0 && r < 8; r += up) for (const f of [-1, 0, 1]) { const t = R.step(s, f, r - (s >> 3)); if (t >= 0 && low(board[t]) === 'p' && of(board, t) !== c) return false; } return true; };
const pawnsOn = (board, f, c) => { let n = 0; for (let r = 0; r < 8; r++) { const x = board[r * 8 + f]; if (x && low(x) === 'p' && R.colourOf(x) === c) n++; } return n; };
const all = (board, l, c) => { const x = c === 'w' ? l.toUpperCase() : l, out = []; for (let s = 0; s < 64; s++) if (board[s] === x) out.push(s); return out; };
const between = (a, b) => { const df = Math.sign((b & 7) - (a & 7)), dr = Math.sign((b >> 3) - (a >> 3)), out = []; for (let s = R.step(a, df, dr); s >= 0 && s !== b; s = R.step(s, df, dr)) out.push(s); return out; };  // for squares on one line
// Pieces of side c that are pinned to their king or queen: "square of the pinned piece" -> what stands behind it
function pinned(q, c) { const out = new Map(); for (let s = 0; s < 64; s++) if (of(q.board, s) === R.other(c) && 'brq'.includes(low(q.board[s]))) for (const x of through(q, s)) if (x.kind === 'pin' && 'kq'.includes(low(q.board[x.b]))) out.set(x.a, x.b); return out; }
// ---- What a line of moves wins and loses ----
// Follows a line and adds up what was captured, up to the last quiet moment, seen from one side
function settle(p, line, side, max = 9) {
  let q = p, rest = {won: [], lost: [], ply: 0}; const won = [], lost = [], steps = [];
  for (const u of line) {
    const m = R.fromUci(q, u); if (!m) break; if (!m.captured && !m.promo && !R.inCheck(q)) rest = {won: won.slice(), lost: lost.slice(), ply: steps.length}; if (steps.length >= max) break;
    if (m.captured) (q.turn === side ? won : lost).push(low(m.captured)); if (m.promo) (q.turn === side ? won : lost).push('+' + m.promo); steps.push({p: q, m, u, san: R.san(q, m)}); q = R.play(q, m);
  }
  if (steps.length && steps.length < max && !R.legal(q).length) rest = {won: won.slice(), lost: lost.slice(), ply: steps.length}; return {...rest, net: worth(rest.won) - worth(rest.lost), steps};
}
// The same, but strict: only what both ends of the line agree on, and ply is the first quiet moment with this balance
function tally(p, line, side, max = 13) {
  let q = p, rest = {won: [], lost: [], ply: 0}; const won = [], lost = [], steps = [], calm = [rest], net = x => worth(x.won) - worth(x.lost), here = () => ({won: won.slice(), lost: lost.slice(), ply: steps.length});
  for (const u of line) {
    const m = R.fromUci(q, u); if (!m) break;
    if (!m.captured && !m.promo && !R.inCheck(q)) calm.push(rest = here());
    if (steps.length >= max) break;
    if (m.captured) (q.turn === side ? won : lost).push(low(m.captured)); if (m.promo) (q.turn === side ? won : lost).push('+' + m.promo);
    steps.push({p: q, m, u}); q = R.play(q, m);
  }
  // At the end of the line: a line that stops in the middle of an exchange proves only what both ends agree on
  if (!R.legal(q).length) calm.push(rest = here());
  else {
    const now = here(), hang = R.inCheck(q) ? 0 : wins(q)[0]?.gain || 0, end = net(now) + (q.turn === side ? hang : -hang), had = net(rest);
    if (Math.abs(end - had) > 1) { const sure = end * had > 0 ? Math.sign(had) * Math.min(Math.abs(end), Math.abs(had), Math.abs(net(now))) : 0; calm.push(rest = [rest, now].find(x => Math.abs(net(x) - sure) < 0.5) || {won: [], lost: [], ply: steps.length}); }
  }
  // The moment from which the balance stays about the same
  const end = net(rest); let first = rest; for (let i = calm.length - 1; i >= 0 && Math.abs(net(calm[i]) - end) < 1; i--) if (net(calm[i]) === end) first = calm[i];
  return {won: first.won, lost: first.lost, ply: first.ply, net: end, steps};
}
const worth = l => l.reduce((n, x) => n + (x[0] === '+' ? V[x[1]] - 1 : V[x]), 0);
function balance(lost, won) {
  lost = lost.slice(); won = won.slice(); const cut = same => { for (let i = lost.length - 1; i >= 0; i--) { const j = won.findIndex(x => same(x, lost[i])); if (j >= 0) { lost.splice(i, 1); won.splice(j, 1); } } };
  cut((a, b) => a === b); cut((a, b) => 'nb'.includes(a) && 'nb'.includes(b)); return {lost, won};
}
const one = x => (x === 'q' ? 'the ' : 'a ') + WORD[x];
function listing(l) {
  const n = {}; for (const x of l) n[x] = (n[x] || 0) + 1; const say = x => x[0] === '+' ? 'a new ' + WORD[x[1]] : n[x] > 1 ? ({2: 'two', 3: 'three'}[n[x]] || 'several') + ' ' + WORD[x] + 's' : one(x);
  const parts = Object.keys(n).sort((a, b) => (V[b[b.length - 1]] || 0) - (V[a[a.length - 1]] || 0)).map(say); return parts.length < 2 ? parts[0] || '' : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
}
// "a knight", "the exchange (a rook for a bishop)", "the queen for a rook"
function price(lost, won) {
  const b = balance(lost, won); if (!b.lost.length) return ''; if (!b.won.length) return listing(b.lost);
  if (b.lost.join() === 'r' && b.won.length === 1 && 'nb'.includes(b.won[0])) return `the exchange (a rook for a ${WORD[b.won[0]]})`; return `${listing(b.lost)} for ${listing(b.won)}`;
}
// The same in the short sentences of the coach: a long list, or one with new queens, is not told
const cost = (lost, won) => { const b = balance(lost, won), l = [...b.lost, ...b.won]; return b.lost.length && (new Set(b.lost).size + new Set(b.won).size > 3 || l.some(x => x[0] === '+')) ? '' : price(lost, won); };
// ---- What a move does, the most important first: [{theme, text, rank}] with text to follow "it ..." ----
// mine: the side whose pieces are called "your"; ahead: the mover's lead in material; prev: the move before; ply: how far the game has come
// For the other parts of the app 'king' is only castling, 'passed' only a pawn that runs and 'file' only a move of a rook; the smaller things get another theme
const OTHERS = {king: [/^brings/, 'plan'], passed: [/^(pushes|gets a)/, 'endgame'], file: [/^(puts|brings|doubles)/, 'plan']};
const tell = (k, me) => (me === undefined ? k.text : k.alt || k.text).replace(/\{(.)\}/g, (_, c) => c === me ? 'your' : 'the'), deeds = (p, m, o = {}) => facts(p, m, o).filter(k => !k.minus).map(k => ({...k, text: tell(k, o.mine), theme: OTHERS[k.theme] && !OTHERS[k.theme][0].test(k.text) ? OTHERS[k.theme][1] : k.theme}));
const facts = safe((p, m, {prev = null, ahead = 0, ply = 99} = {}) => {
  const q = R.play(p, m), P = p.board, b = q.board, us = p.turn, them = R.other(us), t = low(m.piece), s = m.to, check = R.inCheck(q), answers = R.legal(q), out = [];
  if (!answers.length) return [check ? {theme: 'mate', kind: 'mate', text: 'is checkmate', rank: 100} : {theme: 'draw', kind: 'draw', text: 'is stalemate, so the game is a draw', rank: 100}];
  const add = (rank, theme, text, more) => out.push({theme, kind: theme, text, rank, ...more}), K = (x, k = b) => `{${of(k, x)}} ${WORD[low(k[x])]}`, N = (x, k = b) => `${K(x, k)} on ${at(x)}`;
  const pressed = R.inCheck(p), idle = pressed ? null : pass(p), open = check ? null : pass(q), next = open ? R.legal(open) : [], danger = idle ? wins(idle) : [], still = answers.filter(k => k.captured).map(k => ({m: k, gain: R.exchange(q, k)})).filter(x => x.gain > 0);  // danger: what they could take before, still: what they can take now
  const loss = Math.max(0, ...still.filter(x => x.m.to === s).map(x => x.gain)), solid = !loss, reach = R.attacksFrom(b, s), old = R.attacksFrom(P, m.from), force = Review.force(b), light = force <= 26, home = m.from >> 3 === (us === 'w' ? 0 : 7), king = R.kingOf(b, us), foe = R.kingOf(b, them);
  // Checkmate in the air
  const goal = open && mates(open), plan = idle && mates(idle); if (goal) add(95, 'threat', `threatens checkmate with ${R.san(open, goal, next)}`, {mate: 1});
  if (plan && !(check ? answers.some(k => { const z = R.play(q, k); return R.inCheck(z) ? R.legal(z).every(j => mates(R.play(z, j))) : mates(pass(z)); }) : mates(q))) add(90, 'defence', `stops the checkmate with ${FOE + R.san(idle, plan)}`);
  // Captures
  const what = m.captured ? low(m.captured) : '', prey = m.kind === 'ep' ? s - 8 * (us === 'w' ? 1 : -1) : s, gain = what ? R.exchange(p, m) : 0, back = what && (check ? R.attackers(b, s, them).length > 0 : answers.some(k => k.to === s && k.captured)), recapture = !!(what && prev && prev.captured && prev.to === s);
  const got = (rank, theme, text, more) => add(rank, theme, text, {sq: s, take: 1, ...more}), profit = recapture ? gain - V[low(prev.captured)] : 0;
  if (m.promo) got(92, 'promotion', `${what ? `takes ${N(prey, P)} and ` : ''}turns the pawn into a ${WORD[m.promo]}`);
  else if (what) {
    if (profit >= 2 && real(p, m) >= 2) got(88, 'free', `wins ${K(prey, P)} for ${one(low(prev.captured))}`, {win: profit, gave: V[low(prev.captured)]});
    else if (pressed && R.attackers(P, R.kingOf(P, us), them).includes(prey)) got(recapture ? 74 : 79, 'defence', `takes the ${WORD[what]} that gave check`);
    else if (recapture) got(74, 'recapture', `takes back on ${at(s)}`);
    else if (gain >= 1 && real(p, m) >= 1) {
      if (!back) got(what === 'p' ? 70 : 88, 'free', `takes ${N(prey, P)} for free`, {win: V[what]}); else if (V[what] > V[t] && gain <= V[what] - V[t]) got(88, 'free', `wins ${K(prey, P)} for ${one(t)}`, {win: gain});
      else got(what === 'p' ? 70 : 85, 'free', gain === V[what] ? `wins ${N(prey, P)}` : `takes ${N(prey, P)} and comes out ${gain === 1 ? 'a pawn ' : ''}ahead`, {win: gain});
    } else if (gain === 0 && V[what] === V[t]) got(58, 'trade', `${what === t ? `trades ${WORD[t]}s` : `trades ${K(m.from, P)} for ${K(prey, P)}`}${ahead >= 2 && t !== 'p' ? ', which makes a lead easier to win' : ''}`);
    else if (gain < 0 && loss >= 2) got(64, 'sacrifice', `gives ${K(m.from, P)} for ${K(prey, P)}`); else got(56, 'plan', `takes ${N(prey, P)}`);
  }
  // Attacks by the piece that moved
  const good = x => x.t === 'k' || !open || real(open, next.find(k => k.from === s && k.to === x.s) || {}) >= 1, targets = solid ? hits(q, s).filter(good) : [], fresh = targets.filter(x => !old.includes(x.s)), [x, y] = targets;
  if (targets.length > 1 && fresh.length) {
    if (x.t === 'p') add(50, 'fork', `attacks the pawns on ${at(x.s)} and ${at(y.s)} at the same time`.replace('the', `{${them}}`), {sqs: [x.s, y.s]}); else if (x.t === 'k' && y.t === 'p') add(62, 'fork', `gives check and attacks ${N(y.s)}`, {sqs: [x.s, y.s], check: 1});
    else if (y.t === 'p') add(66, 'fork', `attacks ${N(x.s)} and ${N(y.s)} at the same time`, {sqs: [x.s, y.s]}); else add(86, 'fork', 'np'.includes(t) || x.t === 'k' ? `forks ${K(x.s)} and ${N(y.s)}` : `attacks ${N(x.s)} and ${N(y.s)} at the same time`, {sqs: [x.s, y.s], check: x.t === 'k' ? 1 : 0});
  } else if (fresh.length && x.t !== 'k') add({q: 71, r: 68, p: 45}[x.t] || 63, x.t === 'p' ? 'plan' : 'threat', `attacks ${N(x.s)}`, {sq: x.s});
  if (solid) {
    const had = through(p, m.from), lines = through(q, s);
    for (const l of lines.slice(0, 1)) {
      const kept = had.some(k => k.a === l.a && k.b === l.b); if (l.kind === 'pin') add(kept ? 41 : 73, kept ? 'plan' : 'pin', `${kept ? 'keeps the pin on' : 'pins'} ${N(l.a)}${kept ? '' : ` to ${K(l.b)}`}`, {sq: l.a, kept});
      else if (!kept) add(80, 'skewer', low(b[l.a]) === 'k' ? `gives check, with ${N(l.b)} right behind the king` : `attacks ${N(l.a)}, with ${N(l.b)} right behind it`, {sq: l.a, check: low(b[l.a]) === 'k' ? 1 : 0});
    }
  }
  const free = uncovered(p, m, q); if (free) add({k: 78, p: 48}[free.hit.t] || 82, 'discovered', `opens the line for ${N(free.s)} to hit ${'kq'.includes(free.hit.t) ? K(free.hit.s) : N(free.hit.s)}`, {sq: free.hit.s, ...(free.hit.t === 'k' ? {check: 1, alt: `gives a discovered check from ${N(free.s)}`} : {})});
  // Defending
  if (pressed && !what) t === 'k' ? add(30, 'defence', 'moves the king out of check') : add(57, 'defence', 'blocks the check');
  if (danger.some(k => k.m.to === m.from) && t !== 'k' && solid && !what) add(t === 'p' ? 43 : 67, 'defence', t === 'p' ? 'moves the attacked pawn out of danger' : `brings the attacked ${WORD[t]} to safety`, {safe: 1});
  const saved = danger.find(k => k.m.to !== m.from && b[k.m.to] === P[k.m.to] && k.m.kind !== 'ep' && !still.some(z => z.m.to === k.m.to) && !(check && falls(b, k.m.to, them)));
  if (saved) {
    const x = saved.m.to, rank = {p: 52, q: 69, r: 65}[low(b[x])] || 61, guards = R.attackers(b, x, us), before = R.attackers(P, x, them), now = R.attackers(b, x, them);
    if (what && before.includes(prey)) { if (V[low(b[x])] >= 3 && !recapture) add(Math.min(rank - 8, 57), 'defence', `removes the attacker of ${N(x)}`, {sq: x}); } else if (guards.includes(s) && !(old.includes(x) && low(P[m.from]) !== 'p')) add(rank, 'defence', `protects ${N(x)}`, {sq: x});
    else if (before.some(a => !now.includes(a) && between(a, x).includes(s))) add(rank, 'defence', `blocks the attack on ${N(x)}`, {sq: x}); else if (guards.length > R.attackers(P, x, us).length) add(rank, 'defence', `gives ${N(x)} protection`, {sq: x});
  }
  if (!pressed && force >= 12) { const was = pinned(p, us), now = pinned(q, us), k = [...was.keys()].find(x => x !== m.from && P[x] === b[x] && !now.has(x) && V[low(b[x])] >= 3); if (k !== undefined) add(56, 'defence', `breaks the pin on ${N(k)}`, {sq: k}); }
  if (m.kind === 'castle') add(84, 'king', 'brings the king to safety and the rook into the game');
  // Something of value can be taken now
  if (loss >= 2 && t !== 'p' && !recapture && !(what && gain >= 0) && !out.some(k => k.theme === 'sacrifice')) what ? got(64, 'sacrifice', `gives ${K(m.from, P)} for ${K(prey, P)}`) : add(54, 'sacrifice', `offers ${K(m.from, P)}`, {sq: s});
  // Captures that other pieces threaten now
  if (open && !goal && !targets.length) { const had = pressed ? [] : wins(p).map(k => k.m.to), k = wins(open).find(z => z.gain >= 2 && z.m.from !== s && !had.includes(z.m.to) && real(open, z.m) >= 2); if (k) add(60, 'threat', `threatens to take ${N(k.m.to)}`, {sq: k.m.to, guess: 1}); }
  if (check) add(46, 'check', 'gives check', {check: 1});
  quiet({p, m, q, P, b, us, them, t, s, open, next, what, ply, light, home, king, foe, solid, reach, old, pressed, add, K, N}); return out.sort((a, b) => b.rank - a.rank);
}, () => []);
const rights = (p, c) => [...(p.castle || '')].filter(x => (x < 'a') === (c === 'w')).length, gone = (p, q, c) => rights(p, c) > 0 && !rights(q, c);  // the right to castle, and whether a move gave it up
// The quieter merits of a move. Everything here can be seen on the board.
function quiet({p, m, q, P, b, us, them, t, s, open, next, what, ply, light, home, king, foe, solid, reach, old, pressed, add, K, N}) {
  const fwd = us === 'w' ? 8 : -8, f = s & 7, r = row(s, us), mean = c => b.some(x => x && low(x) === 'q' && R.colourOf(x) === c), wing = f < 4 ? 'queenside' : 'kingside', own = l => all(b, l, us), enemy = l => all(b, l, them), guard = (k, x, c) => R.attackers(k, x, c);
  if (home && !what && {n: [1, 6], b: [2, 5]}[t]?.includes(m.from & 7)) add(57, 'development', `develops the ${WORD[t]}${t === 'n' && reach.filter(x => CENTRE.includes(x)).length > 1 ? ' toward the center' : t === 'b' && [9, 14, 49, 54].includes(s) ? ' to the long diagonal' : ''}`);
  if (!pressed && m.kind !== 'castle' && open && !R.legal(p).some(k => k.kind === 'castle') && next.some(k => k.kind === 'castle')) add(39, 'king', 'makes room to castle');
  if (t === 'r' || t === 'q') {
    const mine = pawnsOn(b, f, us), theirs = pawnsOn(b, f, them), moved = f !== (m.from & 7), file = 'abcdefgh'[f] + '-file';
    if (t === 'r' && m.kind !== 'castle' && moved && !mine && solid) add(theirs ? 47 : 53, 'file', `puts the rook on the ${theirs ? 'half-open' : 'open'} ${file}`);
    if (t === 'r' && r === 6 && row(m.from, us) !== 6 && solid && (enemy('p').some(x => row(x, us) === 6) || row(foe, us) === 7)) add(55, 'file', 'brings the rook to the seventh rank');
    const pal = own('r').concat(t === 'r' ? own('q') : []).find(x => x !== s && (x & 7) === f && !between(x, s).some(k => b[k]) && !((x & 7) === (m.from & 7) && !between(x, m.from).some(k => P[k]))); if (pal !== undefined && !mine && solid) add(49, 'file', t === 'r' && low(b[pal]) === 'r' ? `doubles the rooks on the ${file}` : `lines up the queen and the rook on the ${file}`);
    if (t === 'r') { const x = own('p').find(x => (x & 7) === f && row(x, us) > r && passed(b, x) && row(x, us) >= 3 && !between(x, s).some(k => b[k])), y = enemy('p').find(x => (x & 7) === f && row(x, us) < r && row(x, us) <= 4 && passed(b, x) && !between(x, s).some(k => b[k])); if (moved && x !== undefined) add(54, 'passed', `puts the rook behind ${K(x).replace('pawn', 'passed pawn')} on ${at(x)}`, {sq: x}); else if (moved && y !== undefined) add(51, 'passed', `gets behind ${K(y).replace('pawn', 'passed pawn')} on ${at(y)}`, {sq: y}); }
    const eye = moved && t === 'r' && [foe, ...enemy('q')].find(x => (x & 7) === f && x !== s && !mine && between(x, s).some(k => b[k])); if (eye !== false && eye !== undefined && solid) add(42, 'file', `lines up with ${K(eye)} on the ${file}`);
  }
  { const join = k => { const [x, y] = all(k, 'r', us); return y !== undefined && row(x, us) === 0 && row(y, us) === 0 && !between(x, y).some(z => k[z]); }; if (ply < 60 && join(b) && !join(P)) add(37, 'development', 'connects the rooks'); }
  if (t === 'p') {
    const hitsP = reach.filter(x => b[x] && low(b[x]) === 'p' && of(b, x) === them && CENTRE.concat(26, 29, 34, 37).includes(x)), props = reach.filter(x => b[x] && low(b[x]) === 'p' && of(b, x) === us && CENTRE.includes(x)), wall = R.step(s, 0, us === 'w' ? 1 : -1);
    if (!what && solid && hitsP.length) add(48, 'centre', `challenges ${N(hitsP[0])}`, {sq: hitsP[0]}); if (!what && CENTRE.includes(s) && ply < 24) add(46, 'centre', 'takes space in the center'); if (!what && props.length && solid) add(44, 'centre', `supports ${N(props[0])}`, {sq: props[0]});
    if (!m.promo && passed(b, s)) { const ran = passed(P, m.from), steps = r === 6 ? ', one step away from a new queen' : r === 5 ? ', two steps away from a new queen' : ''; if (light || r >= 4 || (!ran && r > 2)) add(r === 6 ? 66 : r === 5 ? (light || solid ? 60 : 50) : ran ? 51 : light || r > 3 ? 52 : 34, 'passed', `${ran && !what ? 'pushes the passed pawn' : ran ? 'brings the passed pawn closer' : 'gets a passed pawn'}${steps}`, {sq: s, run: 1}); }
    if (!m.promo) { const x = own('p').find(x => x !== s && passed(b, x) && !passed(P, x) && row(x, us) > 2); if (x !== undefined) add(row(x, us) > 3 || light ? 52 : 34, 'passed', `makes ${N(x)} a passed pawn`, {sq: x}); }
    if (!what && row(m.from, us) === 1 && ply < 30) {
      const bishop = [us === 'w' ? 2 : 58, us === 'w' ? 5 : 61].find(x => low(b[x]) === 'b' && of(b, x) === us && !R.attacksFrom(P, x).some(k => of(P, k) !== us) && R.attacksFrom(b, x).some(k => of(b, k) !== us));
      if (bishop !== undefined) add(43, 'development', m.kind !== 'double' && [1, 6].includes(f) && R.KING[bishop].includes(m.from) ? `makes room for ${K(bishop)} on ${at(m.from)}` : `opens the way for ${N(bishop)}`);
    }
    if (!what && !pressed && row(king, us) === 0 && ![3, 4, 5].includes(king & 7) && R.KING[king].includes(m.from) && !light) { const flee = (k, x) => !k[x] && !guard(k, x, them).length, front = R.KING[king].filter(x => row(x, us) === 1), had = front.some(x => flee(P, x)), has = front.find(x => flee(b, x)); if (!had && has !== undefined && !next.some(k => k.kind === 'castle')) add(45, 'king', `gives ${K(king)} a way out on ${at(has)}`); }
    if (!what && !pressed && solid && [2, 3].includes(r)) { const x = reach.find(x => !b[x] && [3, 4].includes(row(x, us)) && !guard(P, x, us).some(k => low(P[k]) === 'p')), k = x === undefined ? null : R.legal(pass(p)).find(k => k.to === x && 'nb'.includes(low(k.piece))); if (k) add(42, 'plan', `keeps ${K(k.from, P)} out of ${at(x)}`); }
    if (!what && wall >= 0 && b[wall] && low(b[wall]) === 'p' && of(b, wall) === them && solid) add(31, 'plan', `stops ${N(wall)} from moving on`);
    if (!what && r >= 3 && !CENTRE.includes(s) && solid && !(R.KING[king].includes(m.from) && !light)) add(26, 'space', `gains space on the ${wing}`);
  }
  if ((t === 'n' || t === 'b') && solid) {
    const chased = [-1, 1].some(d => { for (let k = 1; k < 8; k++) { const x = R.step(s, d, k * (us === 'w' ? 1 : -1)); if (x < 0) break; if (b[x] && low(b[x]) === 'p' && of(b, x) === them) return true; } return false; }), held = guard(b, s, us).some(x => low(b[x]) === 'p');
    if (t === 'n' && r >= 3 && r <= 5 && f > 0 && f < 7 && !chased && held && enemy('p').length > 2) add(54, 'plan', `puts the knight on ${at(s)}, where no pawn can chase it away`);
    if (t === 'n' && !home && reach.length === 8 && old.length < 8 && [2, 3, 4, 5].includes(f) && r > 2) add(38, 'plan', 'brings the knight to the center');
  }
  if (t !== 'k' && t !== 'p' && !light) { const near = (k, l) => l.filter(x => R.KING[foe].includes(x) || x === foe).length, weak = R.KING[foe].filter(x => row(foe, us) === 7 && ((x & 7) === 5 || ![3, 4].includes(foe & 7)) && reach.includes(x) && low(b[x] || ' ') === 'p' && row(x, us) === 6).sort((x, y) => guard(b, x, them).length - guard(b, y, them).length)[0]; if (solid && weak !== undefined && !old.includes(weak)) add((weak & 7) === 5 ? 44 : 40, 'plan', `aims at ${N(weak)}, next to the king`, {sq: weak}); else if (solid && near(b, reach) > near(P, old) && near(b, reach) > 1) add(36, 'plan', `points at the squares around ${K(foe)}`, {aim: 1}); }
  if (t !== 'k' && t !== 'p' && solid && open) { const twin = reach.find(x => b[x] && low(b[x]) === t && of(b, x) === them && !old.includes(x)), can = twin !== undefined && next.some(k => k.from === s && k.to === twin) && R.legal(q).some(k => k.from === twin && k.to === s); if (can && R.exchange(open, next.find(k => k.from === s && k.to === twin)) === 0) add(t === 'q' ? 52 : 40, 'trade', `offers to trade ${WORD[t]}s`, {sq: twin}); }
  if ('kr'.includes(t) && m.kind !== 'castle' && !light && !pressed && gone(p, q, us)) add(41, 'plan', 'gives up castling', {minus: 1});
  if (t === 'k' && m.kind !== 'castle') {
    const rest = b.filter(x => x && R.colourOf(x) === them && low(x) !== 'k').length, mid = x => Math.max(Math.abs((x & 7) - 3.5), Math.abs((x >> 3) - 3.5)), pal = own('p').find(x => passed(b, x) && far(x, s) <= 1 && far(x, m.from) > 1), run = enemy('p').find(x => passed(b, x) && (x & 7) === f && row(x, us) > r && f !== (m.from & 7) && light);
    if (!rest && (own('q').length || own('r').length) && far(s, foe) < far(m.from, foe)) add(50, 'endking', 'brings the king closer to help with the checkmate'); const bare = b.every(x => !x || 'pk'.includes(low(x)));
    if (bare && ((f === (foe & 7) && Math.abs((s >> 3) - (foe >> 3)) === 2) || (s >> 3 === foe >> 3 && Math.abs(f - (foe & 7)) === 2)) && own('p').length + enemy('p').length) add(49, 'endking', 'takes the opposition: the other king has to give way');
    if (pal !== undefined && light) add(48, 'passed', `helps the passed pawn on ${at(pal)}`, {sq: pal}); if (run !== undefined) add(47, 'passed', `gets in front of the passed pawn on ${at(run)}`, {sq: run}); if (light && !mean(them) && mid(s) < mid(m.from) && rest) add(35, 'endking', 'brings the king toward the center');
    if (light) { const prey = enemy('p').filter(x => far(x, s) < far(x, m.from) && far(x, s) <= 3).sort((x, y) => far(x, s) - far(y, s))[0], ward = own('p').filter(x => far(x, s) < far(x, m.from) && far(x, s) <= 2 && guard(b, x, them).length)[0]; if (ward !== undefined) add(38, 'endking', `comes to help ${N(ward)}`, {sq: ward}); else if (prey !== undefined) add(37, 'endking', `brings the king closer to ${N(prey)}`, {sq: prey}); }
  }
  { const stop = enemy('p').find(x => passed(b, x) && x - fwd === s && row(x, us) < 5); if (stop !== undefined && t !== 'p' && solid && light) add(50, 'passed', `blocks the passed pawn on ${at(stop)}`, {sq: stop}); }
  if (t !== 'k' && t !== 'p' && solid) {
    const path = x => { const up = of(b, x) === 'w' ? 1 : -1, l = []; for (let k = R.step(x, 0, up); k >= 0; k = R.step(k, 0, up)) l.push(k); return l; }, sees = x => { const l = path(x); return l.some(k => reach.includes(k) || k === s) && !l.some(k => old.includes(k) || k === m.from); };
    const stop = enemy('p').find(x => passed(b, x) && row(x, them) >= (light ? 3 : 4) && sees(x)), help = own('p').find(x => passed(b, x) && row(x, us) >= (light ? 3 : 4) && sees(x) && !path(x).includes(s)); if (stop !== undefined) add(45, 'passed', `helps to stop the passed pawn on ${at(stop)}`, {sq: stop}); if (help !== undefined) add(44, 'passed', `helps the passed pawn on ${at(help)}`, {sq: help});
    const friend = reach.filter(x => b[x] && of(b, x) === us && 'nbr'.includes(low(b[x])) && x !== king && row(x, us) > 0 && guard(b, x, us).length === 1 && !guard(P, x, us).length).sort((x, y) => V[low(b[y])] - V[low(b[x])])[0]; if (friend !== undefined) add(39, 'plan', `backs up ${N(friend)}`, {sq: friend});
  }
  if ('nb'.includes(t) && solid && open && !what) { const aim = reach.find(x => b[x] && 'nb'.includes(low(b[x])) && low(b[x]) !== t && of(b, x) === them && !old.includes(x) && next.some(k => k.from === s && k.to === x && R.exchange(open, k) === 0)); if (aim !== undefined) add(40, 'plan', `goes after ${N(aim)}`, {sq: aim}); }
  if (!what && 'qrb'.includes(t) && solid && !home) { const room = (k, l, c) => l.filter(x => of(k, x) !== c).length; if (room(b, reach, us) >= room(P, old, us) + 4) add(24, 'plan', `gives the ${WORD[t]} more room`); }
}
// ---- Why a move went wrong ----
const memo = new WeakMap(), once = (rev, key, f) => { let m = memo.get(rev); if (!m) memo.set(rev, m = new Map()); if (!m.has(key)) m.set(key, f()); return m.get(key); };
const pawns = l => l.mate !== undefined ? (l.mate > 0 ? 30 : -30) : Math.max(-30, Math.min(30, l.cp / 100));  // an evaluation in pawns
const TRICK = new Set(['fork', 'pin', 'skewer', 'discovered']);
// The piece that is lost on balance in a line: it stands on its square now, and with the best move it would not fall
function victim(st, side, q, ideal) {
  const safe = new Set(ideal.steps.filter(x => x.p.turn !== side && x.m.captured).map(x => x.m.to + x.m.captured)), gone = new Set(); let v = null;
  st.steps.slice(0, Math.min(6, st.ply + 1)).forEach((x, k) => {
    if (x.p.turn === side) { if (k) gone.add(x.m.from), gone.add(x.m.to); return; } const s = x.m.kind === 'ep' ? x.m.to + (side === 'w' ? 8 : -8) : x.m.to; if (!x.m.captured || gone.has(s) || q.board[s] !== x.m.captured || safe.has(s + x.m.captured)) return;
    const g = R.exchange(x.p, x.m), t = low(x.m.captured); if (g >= 1 && (!v || V[t] > V[v.t])) v = {t, sq: s, k, gain: g};
  }); return v;
}
// The pawn of a side that becomes a queen in a line: where it stands now
function runner(st, side, q) {
  const k = st.steps.findIndex((x, j) => j < st.ply && x.p.turn === side && x.m.promo); if (k < 0) return null; let s = st.steps[k].m.from; for (let j = k - 1; j >= 0; j--) if (st.steps[j].p.turn === side && st.steps[j].m.to === s) s = st.steps[j].m.from; return low(q.board[s] || '') === 'p' && of(q.board, s) === side ? {sq: s, to: WORD[st.steps[k].m.promo]} : null;
}
// "for free" and "wins" are only said when the engine's line agrees (net: what it brings), else the move just "takes". A capture where the other side took something a few moves ago wins it back. j: the number of the move
function honest(rev, j, list, m, net, sure) {
  const s = m.kind === 'ep' ? m.to - (R.colourOf(m.piece) === 'w' ? 8 : -8) : m.to, before = [3, 5, 7].map(n => j - n).find((k, n, l) => rev.moves[k] && rev.moves[k].captured && rev.moves[k].to === s && !rev.moves.slice(k + 1, j).some(z => z.captured && z.to === s) && !Review.landsOnLast(rev, k) && !l.slice(0, n).some(z => rev.moves[z].to === s) && V[low(rev.moves[k].captured)] >= V[low(m.captured || 'q')] - 0.5);
  return list.map(k => {
    if (!k.win) return k; const kept = net - (k.gave || 0), text = `takes {${R.colourOf(m.captured)}} ${WORD[low(m.captured)]} on ${at(s)}`; if (!sure && kept < Math.min(1, k.win)) return {...k, theme: 'plan', rank: 48, text, win: 0};
    if (before !== undefined && !k.gave) return {...k, theme: 'recapture', rank: 74, text: V[low(rev.moves[before].captured)] > V[low(m.captured)] + 0.5 ? `takes back on ${at(s)}` : `wins back ${one(low(m.captured))} on ${at(s)}`}; return !sure && kept < k.win - 1.5 ? {...k, text, win: kept} : k;
  });
}
const flown = (p, m) => ('nb'.includes(low(m.piece)) && row(m.to, p.turn) === 0 && ({n: [1, 6], b: [2, 5]})[low(m.piece)].includes(m.to & 7)) && row(m.from, p.turn) > 0;  // a piece goes back to where it started
const waiting = (p, c) => [1, 2, 5, 6].filter(f => { const s = c === 'w' ? f : 56 + f; return p.board[s] && of(p.board, s) === c && low(p.board[s]) === ([1, 6].includes(f) ? 'n' : 'b'); }).length;  // knights and bishops that have not moved
// Everything is told from the mover's side. kind: what went wrong; theme: what to learn from it
// Without a reason there is still the better move and how the evaluation changed
const plainly = (rev, i) => { const l = rev.weights[i].best, bm = l ? R.fromUci(rev.pos[i], l.pv[0]) : null; return {best: bm, bestSan: bm ? R.san(rev.pos[i], bm) : '', kind: 'none', theme: 'plan', does: []}; };
const trouble = (rev, i) => once(rev, 't' + i, safe(() => {
  const p = rev.pos[i], m = rev.moves[i], q = rev.pos[i + 1], us = p.turn, them = R.other(us), x = rev.weights[i], after = rev.looks[i + 1], best = x.best, prev = rev.moves[i - 1], idle = R.inCheck(p) ? null : pass(p), T = rev.threats;
  const reply = after.lines[0], bm = best && R.fromUci(p, best.pv[0]), out = {best: bm, bestSan: bm ? R.san(p, bm) : ''}, over = (rev.over && rev.over[i + 1]) || after.over; if (!best || !bm) return {...out, kind: 'none', theme: 'plan'};
  if (over && over !== 'checkmate') return {...out, kind: over, theme: over === 'stalemate' || x.before > 0.66 ? 'draw' : 'plan'};
  const r = reply && R.fromUci(q, reply.pv[0]), rs = r ? R.san(q, r) : ''; Object.assign(out, {reply: r, replySan: rs});
  if (reply && reply.mate > 0) { const last = R.mateKind(rev, i + 1); return {...out, kind: 'mated', n: reply.mate, theme: last === 'back' ? 'backrank' : 'mate'}; }
  const mate = best.mate > 0 && !(x.line.mate > 0) ? best.mate : 0; if (mate && mate <= 10) return {...out, kind: 'missedMate', n: mate, theme: R.mateKind(rev, i) === 'back' ? 'backrank' : 'mate'};
  const played = tally(p, [R.uci(m), ...(reply ? reply.pv.slice(0, 12) : [])], us), ideal = tally(p, best.pv.slice(0, 12), us), swing = pawns(best) - pawns(x.line), fits = (v, far = 3) => v <= 1.7 * swing + 0.1 || (Math.abs(pawns(x.line)) >= 5 && v <= far * swing);  // a reason only counts when the evaluation agrees with it (far from even it moves less); for a price in words the limit is stricter
  const more = ideal.net - Math.max(0, played.net), prize = fits(ideal.net) ? cost(ideal.won, ideal.lost) : '', chance = !mate && ideal.net >= 1 && more >= 1 && fits(more) ? more : 0, less = Math.min(-played.net, ideal.net - played.net), worse = played.net <= -1 && less >= 1 && less >= -played.net / 2, harm = worse && fits(less) ? -played.net : 0;
  const bd = honest(rev, i, facts(p, bm, {prev, ply: i, ahead: R.material(p.board, us) - R.material(p.board, them)}), bm, ideal.net, best.mate > 0), done = facts(p, m, {prev, ply: i}), rd = r ? honest(rev, i + 1, facts(q, r, {prev: m, ply: i + 1}), r, tally(q, reply.pv.slice(0, 12), them).net, reply.mate > 0) : [];
  // The answer was already there before the move: then the move "does not stop" it
  const still = k => !!(r && r.to !== m.to && idle && R.fromUci(idle, reply.pv[0])) && (!!(T && T[i] && T[i].pv[0] === reply.pv[0]) || R.attackers(p.board, r.to, us).length <= R.attackers(q.board, r.to, us).length && (k ? facts(idle, R.fromUci(idle, reply.pv[0])).some(z => z.text === k.text) : !T));
  if (prev && prev.captured && bm.captured && bm.to === prev.to && m.to !== prev.to && more >= 1 && fits(1)) return {...out, kind: 'recapture', what: low(prev.captured), took: low(bm.captured), sq: prev.to, value: Math.max(chance, harm), theme: 'recapture'};
  const bite = worse && r && r.captured ? R.exchange(q, r) - (r.to === m.to && m.captured ? V[low(m.captured)] : 0) : 0, hurt = harm || (bite >= 1 && fits(bite) ? bite : 0);  // bite: something is simply taken, whatever comes later
  const run = chance >= 3 && !played.won.some(z => z[0] === '+') && runner(ideal, us, p); if (run && chance > harm && !(bm.captured && R.exchange(p, bm) >= 3)) return {...out, kind: 'missedRun', ...run, value: chance, theme: 'promotion'};
  const lets = harm >= 3 && !ideal.lost.some(z => z[0] === '+') && runner({...played, steps: played.steps.slice(1), ply: played.ply - 1}, them, q); if (lets && harm >= chance && bite < 3) return {...out, kind: 'letsRun', ...lets, value: harm, theme: 'passed'};
  const trick = bd.find(k => k.theme === 'free' || k.theme === 'promotion' || TRICK.has(k.theme) && !k.kept), missed = () => {
    const free = trick && trick.theme === 'free' && ideal.steps[0].m.captured && ideal.net >= V[low(bm.captured)] - 0.5 && fits(V[low(bm.captured)]) && / for free$/.test(trick.text), how = trick && trick.theme !== 'free' && ideal.ply <= 7 ? trick : null, v = prize && !how ? victim(ideal, them, p, played) : null, aim = v && Math.abs(V[v.t] - ideal.net) < 0.5 ? v : null;
    if (!free && !how && !aim && (!prize || ideal.ply > 8 && !(bm.captured && R.exchange(p, bm) >= Math.max(1, ideal.net - 0.5)) && bd.some(k => k.rank >= 45 && k.theme !== 'check'))) return null;  // what is won only far away says less than what the move does
    return {...out, kind: 'missed', prize: aim ? `{${them}} ${WORD[aim.t]} on ${at(aim.sq)}` : prize, value: ideal.net, how, free: free ? {t: low(bm.captured), sq: bm.kind === 'ep' ? bm.to - (us === 'w' ? 8 : -8) : bm.to} : null, theme: how ? how.theme : free || (bm.captured && ideal.ply <= 3) ? 'free' : 'tactic', at: ideal.ply};
  };
  if (chance >= 2 && chance > hurt) { const t = missed(); if (t) return t; }
  let late = null; if (hurt && r) {
    const loss = harm && fits(harm, 2) ? cost(played.lost, played.won) : '', base = {...out, cost: loss, value: harm || bite, ply: played.ply, next: rd.find(k => k.theme === 'threat' && k.rank >= 60 && !k.kept)}, sq = r.kind === 'ep' ? r.to + (us === 'w' ? 8 : -8) : r.to, t = low(r.captured || ''), anyway = r.to !== m.to && ideal.steps.some(z => z.p.turn === them && z.m.captured === r.captured && z.m.to === r.to);  // anyway: with the best move it falls, too
    if (bite >= 1 && !anyway) {
      const was = !!idle && wins(idle).some(k => k.m.to === r.to), more = harm > V[t] + 1 && played.ply < 9 ? loss : '', guard = R.attackers(p.board, sq, us), lines = R.attackers(p.board, sq, them);
      if (r.to === m.to) return {...base, cost: !m.captured ? loss : Math.abs(V[t] - V[low(m.captured)] - bite) < 1 ? price([t], [low(m.captured)]) : Math.abs(harm - bite) < 1 ? loss : '', kind: m.captured ? 'badTrade' : 'intoAttack', t, by: low(r.piece), sq, more, got: m.captured ? low(m.captured) : '', theme: m.captured ? 'count' : 'unsafe'};
      return {...base, kind: was ? 'ignored' : 'unprotected', t, by: low(r.piece), sq, more, how: guard.includes(m.from) && !R.attackers(q.board, sq, us).includes(m.to) ? 'left' : R.attackers(q.board, sq, them).some(a => !lines.includes(a) && 'brq'.includes(low(q.board[a])) && between(a, sq).includes(m.from)) ? 'opened' : '', bare: !R.attackers(q.board, sq, us).length, theme: 'hanging'};
    }
    const f = harm && rd.find(k => TRICK.has(k.theme) && !k.kept || k.mate); if (f) return {...base, kind: 'tactic', how: f, does: rd, still: still(f), theme: f.theme === 'threat' ? 'mate' : f.theme};
    const v = harm && victim(played, us, q, ideal); if (v && Math.abs(V[v.t] - harm) <= 1) return {...base, kind: 'loses', fall: v, theme: 'tactic'};
    const w = loss && rd.find(k => k.theme === 'threat' && k.rank >= 60 && !k.kept); if (w) return {...base, kind: 'tactic', how: w, does: rd, still: still(w), theme: 'defence'};
    late = loss ? {...base, kind: 'loses', fall: null, theme: 'tactic'} : null; if (late && played.ply < 9) return late;
  }
  if (chance) { const t = missed(); if (t) return t; }
  // No material reason: what the answer does, or what the better move would have done
  const answer = rd.find(k => k.rank >= 60 && !k.kept && (TRICK.has(k.theme) || k.theme === 'threat' || (k.theme === 'free' && k.win >= 2))), phase = Review.phaseOf(p, i), brings = l => l.some(k => k.theme === 'development' || k.text.startsWith('brings the king to safety')), lags = brings(bd) && !brings(done);
  // Taking first, then the trick: what the second move of the answer does. Or a sacrifice, or a pawn that cannot be taken back
  const line = reply ? reply.pv : [], q1 = r && r.captured && !answer ? R.play(q, r) : null, a = q1 && line[1] ? R.fromUci(q1, line[1]) : null, back = !!a && !!a.captured && a.to === r.to, q2 = back ? R.play(q1, a) : null, z = q2 && line[2] ? R.fromUci(q2, line[2]) : null;
  const more2 = z ? facts(q2, z, {prev: a, ply: i + 3}).filter(k => !k.win || tally(q2, line.slice(2, 12), them).net >= Math.min(1, k.win)) : [], then = more2.find(k => !k.kept && k.rank >= 60 && (TRICK.has(k.theme) || k.theme === 'threat' || k.win >= 1)) || null, gift = !then && r && !answer && rd.find(k => k.theme === 'sacrifice');
  const lost = gone(p, q, us) && m.kind !== 'castle' && Review.force(p.board) > 40 && !bd.some(k => k.minus), better = bd.find(k => k.theme !== 'check' && k.rank > 30 && !done.some(z => z.text === k.text));
  // Habits that cost time or weaken the king, when the better move does not have them
  const t = low(m.piece), king = R.kingOf(p.board, us), wall = s => R.KING[king].includes(s) && row(s, us) === 1 && row(king, us) === 0, calm = !m.captured && !bm.captured, idler = phase === 'opening' && calm && lags && 'nbq'.includes(t) && row(m.from, us) > 0 && !wins(idle || p).some(k => idle && k.m.to === m.from) && waiting(q, us) >= 2;
  const habit = !calm ? '' : flown(p, m) && !flown(p, bm) ? 'home' : idler ? 'again' : t === 'p' && wall(m.from) && ![3, 4].includes(king & 7) && Review.force(p.board) > 26 && !(low(bm.piece) === 'p' && wall(bm.from)) ? 'wall' : '';
  const KEEP = new Set(['king', 'development', 'centre', 'defence', 'threat', 'free', 'trade', 'passed', 'file', 'endking', 'fork', 'pin', 'skewer', 'discovered', 'recapture']), swap = better && better.theme === 'trade' && !/easier to win/.test(better.text), own = swap ? (bm.captured && low(bm.captured) === 'p' ? 'centre' : '') : better && KEEP.has(better.theme) ? better.theme : '';
  const hit = then || (gift && r.captured && !back ? {...gift, theme: 'free', kind: 'free', text: `takes {${us}} ${WORD[low(r.captured)]} on ${at(r.to)}`} : gift && x.loss >= 0.08 && (!after.lines[1] || pawns(reply) - pawns(after.lines[1]) >= 1) ? gift : null);  // a sacrifice is only called strong when nothing else is as good
  if (hit && !lost && bm.kind !== 'castle' && !habit) return {...out, kind: 'answer', how: hit, does: then ? more2 : [hit], still: then ? !!(T && T[i] && T[i].pv.slice(0, 3).join() === line.slice(0, 3).join()) : still(null), line: then ? [R.san(q1, a), R.san(q2, z)] : null, better: better || null, castling: false, lags, habit, theme: TRICK.has(hit.theme) ? hit.theme : hit.mate ? 'mate' : hit.theme === 'sacrifice' && far(r.to, king) <= 1 ? 'king' : 'tactic'};
  if (late && !answer && !(better && better.rank >= 45)) return late;
  const theme = lost || bm.kind === 'castle' ? 'king' : answer ? (answer.theme === 'threat' ? 'defence' : answer.theme) : habit ? (habit === 'wall' ? 'king' : 'development') : own && !(['development', 'king'].includes(own) && !lags) ? own : r && r.captured || bm.captured ? 'tactic' : phase === 'endgame' ? 'endgame' : 'plan';
  return {...out, kind: answer && !lost && bm.kind !== 'castle' ? 'answer' : 'plan', how: answer || null, does: rd, still: answer ? still(answer) : false, better: better || null, also: bd, castling: lost, lags, habit, theme};
}, () => plainly(rev, i)));
R.mateKind = (rev, i) => {  // how the mate at the end of the best line looks
  let p = rev.pos[i], m = null; for (const u of rev.looks[i].lines[0].pv) { const k = R.fromUci(p, u); if (!k) break; m = k; p = R.play(p, k); } if (!m || R.legal(p).length || !R.inCheck(p)) return ''; return mateLook(p, m);
};
// 'back': on the back rank behind its own pawns, 'smothered': by a knight, locked in by its own pieces
function mateLook(p, m) {
  const b = p.board, us = p.turn, k = R.kingOf(b, us), home = row(k, us) === 0, around = R.KING[k], last = low(m.promo || m.piece); if (last === 'n' && around.every(s => of(b, s) === us)) return 'smothered';
  return home && row(m.to, us) === 0 && 'rq'.includes(last) && around.filter(s => row(s, us) === 1 && of(b, s) === us).length >= 2 ? 'back' : 'other';
}
// ---- Openings: one idea each, told only while the pieces named in it stand there ----
const IDEAS = Object.entries({
  "Italian Game": ['The bishop on c4 looks at f7, the weakest point next to the black king.', 'Bc4 pf7 ke8'], "Italian Game: Evans Gambit": ['White gives the b-pawn to win time for c3 and d4.'], "Italian Game: Two Knights Defense": ['Black attacks e4 instead of copying White. Watch out for Ng5!', 'nf6 Bc4 Nf3'], "Italian Game: Giuoco Piano": ['Both bishops look at the weakest pawn next to the king.', 'Bc4 bc5 pf7 Pf2'],
  "Ruy Lopez": ['The bishop bothers the knight that protects e5.', 'Bb5 nc6 pe5'], "Ruy Lopez: Morphy Defense": ['Black asks the bishop what it wants to do.', 'pa6 Bb5'], "Ruy Lopez: Berlin Defense": ['Black attacks e4 at once. Very solid.', 'nf6 Pe4'], "Ruy Lopez: Exchange Variation": ['White doubles the black pawns and gives up the bishop for it.', 'Bc6'],
  "Scotch Game": ['White opens the center at once and gets the pieces out fast.', 'Pd4'], "Scotch Game: Scotch Gambit": ['White does not take the pawn back and develops fast instead.', 'pd4 Bc4'],
  "Sicilian Defense": ['Black fights for d4 from the side. Expect a sharp game.', 'pc5'], "Sicilian Defense: Open": ['White opens the center, Black gets the half-open c-file.'], "Sicilian Defense: Najdorf Variation": ['The pawn on a6 keeps the white pieces out of b5.', 'pa6'], "Sicilian Defense: Dragon Variation": ['The bishop is headed for g7 and the long diagonal.', 'pg6'], "Sicilian Defense: Alapin Variation": ['White prepares d4 with the c-pawn.', 'Pc3 Pd2'], "Sicilian Defense: Smith-Morra Gambit": ['White gives a pawn for open lines and quick development.'], "Sicilian Defense: Closed": ['White keeps the center closed and builds up slowly.', 'Nc3 Pd2'],
  "French Defense": ['Solid for Black, but the bishop on c8 often gets stuck behind its own pawns.', 'bc8 pe6'], "French Defense: Advance Variation": ['White takes space. Black will attack the chain with c5.', 'Pe5 Pd4 pc7'], "French Defense: Exchange Variation": ['The center opens up, and the bishop on c8 is free again.', 'bc8'], "French Defense: Winawer Variation": ['The bishop pins the knight and puts pressure on e4.', 'bb4 Nc3 Pe4 Ke1'],
  "Caro-Kann Defense": ['Black supports d5 with the c-pawn and keeps a healthy pawn chain.', 'pc6'], "Caro-Kann Defense: Advance Variation": ['White takes space. The bishop on c8 can still come out.', 'Pe5 bc8'], "Scandinavian Defense": ['Black hits the center right away. If the queen comes out early, attack it to win time.', 'qd8'],
  "Pirc Defense": ['Black lets White take the center and attacks it later.'], "Modern Defense": ['Black lets White take the center and attacks it from the side.', 'pg6'], "Alekhine Defense": ['Black invites the white pawns forward to attack them later.', 'nf6'], "Owen Defense": ['Black controls e4 with the bishop on b7.', 'bb7'], "Nimzowitsch Defense": ['Black develops the knight first and hits the center later.', 'nc6'],
  "Philidor Defense": ['Black protects e5 with a pawn: solid, but a bit cramped.', 'pd6 pe5'], "Petrov's Defense": ['Black counterattacks e4 instead of protecting e5.', 'nf6 pe5'], "Latvian Gambit": ['Very risky: it opens up Black’s own king.', 'pf5'], "Four Knights Game": ['Everybody develops. Simple and healthy.', 'Nc3 Nf3 nc6 nf6'], "Three Knights Opening": ['White develops both knights first.', 'Nc3 Nf3'],
  "Vienna Game": ['White develops first and may push the f-pawn later.', 'Nc3 Pf2'], "Vienna Game: Vienna Gambit": ["White offers the f-pawn for quick development."], "Bishop's Opening": ['The bishop aims at f7 before the knights come out.', 'Bc4 Ng1'], "Center Game": ['The queen comes out early here and can be attacked.', 'Qd4'], "Danish Gambit": ['White gives pawns for fast development.'], "Ponziani Opening": ['White prepares d4 with the c-pawn.', 'Pc3 Pd2'],
  "King's Gambit": ["White offers a pawn to open the f-file. Careful with the white king!", 'Pf4'], "King's Gambit Accepted": ['Black takes the pawn. White plays for the center and the open f-file.', 'pf4'], "King's Gambit Declined": ["Black leaves the pawn alone and keeps the position solid.", 'Pf4'], "King's Pawn Game": ['A pawn in the center opens lines for the bishop and the queen.', 'Pe4'], "King's Knight Opening": ['The knight attacks the pawn on e5 right away.', 'Nf3 pe5'],
  "Queen's Gambit": ["White offers the c-pawn to pull the black d-pawn out of the center.", 'Pc4 pd5'], "Queen's Gambit Accepted": ['Black takes the pawn but can hardly keep it. Quick development matters more.', 'pc4'], "Queen's Gambit Declined": ['Black holds the center with e6 and develops calmly.', 'pe6 pd5'], "Queen's Gambit Declined: Exchange Variation": ['The c-pawn is traded for a center pawn.'], "Queen's Gambit Declined: Albin Countergambit": ['Black gives a pawn for a strong pawn on d4.'], "Queen's Gambit Declined: Chigorin Defense": ['Black develops the knight first and puts pressure on d4.', 'nc6 Pd4'], "Queen's Gambit Declined: Austrian Defense": ['Black hits back with the c-pawn at once.', 'pc5'], "Queen's Gambit Declined: Marshall Defense": ['Black develops first. White can take on d5 and win time later.', 'nf6 pd5 Pc4'], "Queen's Gambit Declined: Baltic Defense": ['Black brings the bishop out before the pawns.', 'bf5'],
  "Slav Defense": ['The c-pawn supports d5 and the bishop on c8 stays free.', 'pc6 pd5 bc8'], "Semi-Slav Defense": ['Black builds a pawn triangle around d5: solid and flexible.', 'pc6 pd5 pe6'], "Tarrasch Defense": ['Black gets active pieces and may end up with a lone pawn on d5.', 'pc5 pd5'], "Catalan Opening": ['The white bishop belongs on g2, where it presses along the long diagonal.', 'Pg3'],
  "King's Indian Defense": ['Black allows a big center and hits back later with e5 or c5.', 'pg6 nf6'], "Nimzo-Indian Defense": ['The bishop pins the knight that controls e4.', 'bb4 Nc3 Ke1'], "Queen's Indian Defense": ['The bishop on b7 helps to control e4.', 'bb7'], "Bogo-Indian Defense": ['Black gives an early check to trade the bishop.', 'bb4 Ke1'], "Grünfeld Defense": ['Black gives White the center and then attacks it with pieces.', 'nf6 pg6'], "Old Indian Defense": ['Black prepares e5 and stays solid.', 'pd6'], "Benoni Defense": ['Black plays on the queenside, White in the center.', 'pc5'], "Benko Gambit": ['Black gives a pawn for open lines on the queenside.'], "Dutch Defense": ['Black grabs e4 with the f-pawn, which loosens the king a little.', 'pf5'], "Indian Defense": ['The knight stops e4 for now.', 'nf6 Pe2'], "Englund Gambit": ['A tricky pawn offer. Watch out for a black queen on b4.'],
  "Queen's Pawn Game": ['A pawn in the center, protected by the queen.', 'Pd4 Qd1'], "London System": ['White brings the bishop out before closing the pawn chain. Easy to play, hard to break.', 'Bf4'], "Trompowsky Attack": ['White bothers the knight on f6 at once.', 'Bg5 nf6'], "Torre Attack": ['White develops the bishop to g5 first.', 'Bg5'], "Blackmar-Diemer Gambit": ['White gives a pawn for quick development.'],
  "English Opening": ['White controls d5 from the side.', 'Pc4'], "Zukertort Opening": ['Flexible: White develops and waits with the center pawns.', 'Nf3 Pe2 Pd2'], "Réti Opening": ['White attacks the center from the side.', 'Nf3'], "King's Indian Attack": ['White sets up calmly and pushes e4 later.', 'Pg3 Nf3'], "Hungarian Opening": ['The bishop will go to g2.', 'Pg3'], "Nimzo-Larsen Attack": ['The bishop will look at the center from b2.', 'Pb3'], "Bird Opening": ['White controls e5 with the f-pawn.', 'Pf4'], "Polish Opening": ['White takes space on the queenside.', 'Pb4'], "Grob Opening": ['Unusual: this loosens the white kingside.', 'Pg4'], "Van Geet Opening": ['White starts with a knight and waits with the center pawns.', 'Nc3 Pe2 Pd2'],
}).sort((a, b) => b[0].length - a[0].length);
const stands = (board, list) => list.split(' ').every(x => board[R.squareOf(x.slice(1))] === x[0]);
const idea = (name, p) => IDEAS.find(([k]) => name.startsWith(k) && /^($|[:,])/.test(name.slice(k.length))), ideaOf = (name, p) => { const x = idea(name) || IDEAS.find(([k]) => name.startsWith(k)); return x && (!p || !x[1][1] || stands(p.board, x[1][1])) ? x[1][0] : ''; };
// What to say about the opening after each known move: the name when it is new, and every idea only once in a game
const openings = rev => once(rev, 'book', () => { const told = new Set(), out = []; rev.moves.forEach((m, i) => { const b = Review.bookAt(rev.pos[i + 1]), name = rev.known[i + 1] && b && b.name && !told.has(b.name) ? b.name : '', text = name ? ideaOf(name, rev.pos[i + 1]) : ''; out[i] = {name, idea: told.has(text) ? '' : text}; if (name) told.add(name); if (text) told.add(text); }); return out; });
// ---- Skills: what to learn. [title, what it is about, a short rule] ----
const THEME = {
  hanging: ['Loose Pieces', 'A piece without enough protection can simply be taken. Before you let go of a move, ask: which of my pieces can be captured now?', 'Before you let go of a move, ask: which of my pieces can be taken now?'], unsafe: ['Unsafe Squares', 'Before you put a piece on a square, count who attacks it and who protects it.', 'Before you put a piece on a square, count who attacks it and who protects it.'], count: ['Counting Captures', 'Before a trade, count all attackers and defenders on that square. The cheapest piece should capture first.', 'Before you capture, count attackers and defenders on that square.'],
  recapture: ['Taking Back', 'When they take something, look first whether you can take back. A piece that you leave behind is usually gone for good.', 'When they take something, look first whether you can take back.'], free: ['Free Material', 'Look at every capture before each move. Anything they left without protection is yours.', 'Look at every capture before each move.'], fork: ['Forks', 'One piece attacks two targets at once, and only one can be saved. Look for checks and knight jumps that hit something else, too.', 'Look for moves that attack two things at once, for both sides.'], pin: ['Pins', 'A pinned piece cannot move without losing what stands behind it. Look along lines to the king and the queen.', 'Look along the lines to the king and the queen.'], skewer: ['Skewers', 'An attacked piece has to move, and what stands behind it falls.', 'Watch out when two pieces stand on one line.'], discovered: ['Discovered Attacks', 'When a piece steps aside, the one behind it attacks. Watch the lines behind every piece that can move.', 'Watch the lines behind every piece that can move.'],
  mate: ['Checkmates', 'When the king has few squares, look at every check first and follow it to the end.', 'Look at every check first, for both sides, and follow it to the end.'], backrank: ['Back Rank', 'A king behind its own pawns can be mated by a rook or a queen on the last rank. Give it a way out with a small pawn move.', 'Give your king a way out with a small pawn move.'], draw: ['Careless Draws', 'A won game can still end in a draw: by stalemate, or when the same position comes three times. Leave the other king a move, or give check.', 'When you are winning, leave the other king a move, or give check.'], tactic: ['Calculation', 'Look at checks, captures and threats first, for both sides, before you choose a move.', 'Look at checks, captures and threats first, for both sides.'],
  king: ['King Safety', 'Castle early, and keep the pawns in front of the king at home.', 'Castle early, and keep the pawns in front of the king at home.'], development: ['Development', 'In the opening, bring out a new piece with every move, fight for the center and castle.', 'In the opening, bring out a new piece with every move.'], centre: ['The Center', 'Pawns and pieces in the center control more squares.', 'Fight for the four squares in the middle.'], defence: ['Threats', 'After every move of your opponent ask: what does it threaten? Answer that first.', 'Ask after every move of theirs: what does it threaten?'], threat: ['Making Threats', 'A move that improves a piece and threatens something wins time.', 'Look for moves that threaten something.'],
  endgame: ['Endgames', 'With few pieces left, use the king, push passed pawns and put rooks behind them.', 'With few pieces left, use your king and push passed pawns.'], passed: ['Passed Pawns', 'A pawn that no enemy pawn can stop wants to run. Support it with the king or a rook.', 'Push passed pawns, and stop theirs early.'], endking: ['An Active King', 'In the endgame the king is a strong piece. Bring it to the center.', 'In the endgame, bring your king to the center.'], file: ['Rooks', 'Rooks belong on files without pawns and on the seventh rank.', 'Put your rooks on files without pawns.'], sacrifice: ['Sacrifices', 'Giving a piece is worth it when the king is in danger or you get more back. Follow the line to the end before you do it.', 'Follow the line to the end before you give a piece.'], trade: ['Trades', 'Trade pieces when you are ahead, and avoid trades when you are behind.', 'Trade pieces when you are ahead, not when you are behind.'], promotion: ['Promotion', 'A pawn on the last rank becomes a queen. Count the moves of both sides.', 'Count the moves until a pawn becomes a queen.'],
  plan: ['Plans', 'No tactics around? Improve your worst piece, or go for a weak point.', 'No tactics around? Improve your worst piece.'], time: ['The Clock', 'Use your time where the game is decided, and keep some for the end.', 'Keep some time for the end.'],
};
// ---- Sentences ----
const FOE = '\u2060', foe = san => san && FOE + san;  // an invisible sign in front of a move of the other side (see sentence() in app.js)
const SIDE = c => c === 'w' ? 'White' : 'Black', clip = (parts, max) => { let s = ''; for (const x of parts) if (x && (!s || s.length + x.length < max)) s += (s ? ' ' : '') + x; return s; };  // the first part always, more only while there is room
// How a position stands for a side, in words
const level = l => { const v = pawns(l); return v >= 4 ? 3 : v >= 1.8 ? 2 : v >= 0.7 ? 1 : v > -0.7 ? 0 : v > -1.8 ? -1 : v > -4 ? -2 : -3; }, STATE = {3: 'winning', 2: 'clearly better', 1: 'a little better', 0: 'about even', '-1': 'a little worse', '-2': 'clearly worse', '-3': 'losing'};
// "You were winning, now only a little better." a, b: before and after, seen by the side that is told about it
function change(a, b, who, are) {
  const x = level(a), y = level(b), only = x * y > 0 && Math.abs(y) < Math.abs(x); if (x === y) return '';
  return `${x ? `${cap(who)} ${are === 'is' ? 'was' : 'were'} ${STATE[x]}` : 'It was about even'}, now ${only ? 'only ' : y ? `${who} ${are} ` : 'it is '}${STATE[y]}.`;
}
const PAST = {forks: 'forked', attacks: 'attacked', pins: 'pinned', opens: 'opened', gives: 'given', threatens: 'threatened', takes: 'taken', wins: 'won', turns: 'turned', blocks: 'blocked', keeps: 'kept', brings: 'brought', develops: 'developed', protects: 'protected', stops: 'stopped'};
const past = t => t.replace(/^\w+/, w => PAST[w] || w).replace(/ and (attacks|turns|gives)\b/, (_, w) => ' and ' + PAST[w]);
// What the answer to a bad move does: what it takes, and the trick
const strike = (t, me) => act([t.how, ...t.does.filter(k => k !== t.how && (k.take || k.check || k.theme === 'threat' || TRICK.has(k.theme)) && k.theme !== 'sacrifice')], me, 72);
// What is wrong with a move, in words, for one of the players or for a spectator. secret: without giving away the better move (for practice)
function blame(rev, i, me, secret = false) {
  const t = trouble(rev, i), x = rev.weights[i], p = rev.pos[i], q = rev.pos[i + 1], us = p.turn, you = us === me, they = !!me && !you, S = SIDE(us), b = t.bestSan, r = foe(t.replySan), what = t.t && WORD[t.t], sq = t.sq >= 0 ? at(t.sq) : '', deed = k => k && tell(k, me), after = pawns(x.line) >= 4, luck = after ? 'They missed a chance: ' : 'You got away with it: ', inN = t.n > 7 ? 'a forced checkmate' : `checkmate in ${t.n}`;
  const better = b && !secret && !they ? `${b} was better.` : '', more = t.more ? (they ? `In the end you win ${t.more}.` : `In the end it costs ${you ? 'you' : S} ${t.more}.`) : ''; let parts;
  switch (t.kind) {
    case 'mated': parts = they ? [t.n === 1 ? `Now ${r} is checkmate!` : `Now you can force checkmate${t.n > 7 ? '' : ` in ${t.n}`}. Start with ${r}!`] : [t.n === 1 ? `This allows checkmate with ${r}.` : `This allows ${inN}, starting with ${r}.`, better]; break;
    case 'missedMate': parts = secret ? [t.n === 1 ? 'There is a checkmate in one. Look at every check!' : `There is ${t.n > 7 ? inN : `a ${inN}`}. Look at the checks!`] : they ? [t.n === 1 ? (after ? `They could have ended it at once: ${b} was checkmate.` : `You got away with it: ${b} was checkmate!`) : after ? `They had a quicker way: ${inN}, starting with ${b}.` : `You got away with it: they had ${inN}, starting with ${b}.`] : you && after ? [t.n === 1 ? `You are still winning, but ${b} was checkmate!` : `You are still winning, but there was ${inN}, starting with ${b}.`] : [t.n === 1 ? `${b} was checkmate!` : `${you ? 'You' : S} had ${inN}, starting with ${b}!`]; break;
    case 'stalemate': parts = [`Stalemate! ${they ? 'You have' : 'The king has'} no legal move and ${they ? 'are' : 'is'} not in check, so the game is a draw.`]; break;
    case 'repetition': parts = ['The same position came up for the third time, so the game is a draw.', !they && pawns(x.best) >= 1.8 ? `${you ? 'You were' : S + ' was'} ${STATE[level(x.best)]}.` : '']; break;
    case 'fifty': parts = ['Fifty moves without a capture or a pawn move: the game is a draw.']; break;
    case 'material': parts = ['Now nobody has enough pieces left for checkmate, so the game is a draw.']; break;
    case 'intoAttack': parts = [they ? `Their ${what} is not safe on ${sq}. Take it with ${r}!` : `${you ? 'Your' : 'The'} ${what} is not safe on ${sq}: ${r} takes it.`, more, better]; break;
    case 'badTrade': parts = [`${they ? 'They take' : you ? 'You take' : S + ' takes'} the ${WORD[t.got]}, but ${r} ${they ? 'wins' : 'takes'} the ${what}${they ? '!' : '.'}`, more || (!they && t.cost ? `That costs ${you ? 'you' : S} ${t.cost}.` : ''), better]; break;
    case 'ignored': parts = [they ? `They left the ${what} on ${sq} under attack. ${r} wins it${t.next && !more ? ` and ${deed(t.next)}` : ''}!` : `${you ? 'Your' : 'The'} ${what} on ${sq} was under attack, and now ${r} takes it.`, more, better]; break;
    case 'unprotected': { const mover = WORD[low(rev.moves[i].piece)], own = you ? 'your' : 'the'; parts = [they ? `${t.bare ? `Nobody protects the ${what} on ${sq} now.` : `The ${what} on ${sq} is loose now.`} ${r} wins it${t.next && !more ? ` and ${deed(t.next)}` : ''}!` : t.how === 'left' ? `The ${mover} was protecting ${own} ${what} on ${sq}. Now ${r} takes it.` : t.how === 'opened' ? `This opens the line to ${own} ${what} on ${sq}: ${r} takes it.` : `This leaves ${own} ${what} on ${sq} without enough protection: ${r} takes it.`, more, better]; break; }
    case 'tactic': case 'answer': if (t.how.theme === 'sacrifice') { parts = [they ? `Now you have a strong sacrifice: ${r}!` : `This allows a strong sacrifice: ${r}.`, better]; break; }
      if (t.line) { const [a, z] = t.line, say = strike(t, me); parts = [they ? `Now you have ${r} ${foe(a).slice(1)}, and then ${foe(z)} ${say}!` : `This ${t.still ? 'does not stop' : 'allows'} ${r} ${a}, and then ${foe(z)} ${say}.`, better]; break; }
      parts = [they ? `Now you have ${r}, which ${strike(t, me)}!` : `This ${t.still ? 'does not stop' : 'allows'} ${r}, which ${strike(t, me)}.`, t.cost && !they ? `It costs ${you ? 'you' : S} ${t.cost}.` : t.cost ? `It wins ${t.cost}.` : '', better]; break;
    case 'loses': parts = [t.fall ? (they ? `Play ${r}, and the ${WORD[t.fall.t]} on ${at(t.fall.sq)} falls!` : `After ${r} ${you ? 'your' : 'the'} ${WORD[t.fall.t]} on ${at(t.fall.sq)} falls.`) : t.cost ? (they ? `With ${r} you can win ${t.cost}!` : `After ${r} this costs ${you ? 'you' : S} ${t.cost}.`) : '', better]; break;
    case 'letsRun': parts = [they ? `Now your pawn on ${sq} can become a ${t.to}! Start with ${r}.` : `This lets the pawn on ${sq} become a ${t.to}.`, better]; break;
    case 'missedRun': parts = [secret ? 'One of your pawns can become a queen!' : they ? `${luck}${b} would have brought their pawn on ${sq} to a new ${t.to}.` : `${b} would have brought ${you ? 'your' : 'the'} pawn on ${sq} to a new ${t.to}.`]; break;
    case 'recapture': parts = [secret ? `You can take back on ${sq}.` : they ? `They could take back on ${sq} with ${b}, but did not.${after ? '' : ' Lucky you!'}` : `${you ? 'You' : S} did not take back on ${sq}: ${b} was the move.`]; break;
    case 'missed': {
      const f = t.free, how = t.how && deed(t.how), prize = t.prize && t.prize.replace(/\{(.)\}/, (_, c) => c === me ? 'your' : 'the');
      parts = secret ? [f ? `Something is free to take. Look at every capture!` : prize ? `There is a way to win ${prize}.` : 'There is something much stronger. Look at checks and captures!'] : f ? [they ? `${luck}${b} would have taken your ${WORD[f.t]} for free.` : `${you ? 'You' : S} could take the ${WORD[f.t]} on ${at(f.sq)} for free with ${b}.`] : how && prize ? (they ? [`${luck}${b} would have won ${prize}.`, `It ${how}.`] : [`${b} would have won ${prize}: it ${how}.`]) : [`${they ? luck : ''}${b} would have ${how ? past(how) : `won ${prize}`}.`]; break; }
    default: parts = planned(rev, i, t, {you, they, S, secret, deed});
  }
  parts = parts.filter(Boolean); return {...t, text: clip(parts, 172)};
}
const flaw = safe(blame, (rev, i, me, secret) => ({...trouble(rev, i), text: secret ? 'There is something stronger.' : 'There was something better.'}));
// ---- Reasons without tactics: what the move itself spoils, and how the position looks a few moves later ----
// The two lines (the move that was played, and the best one) are followed for the same number of moves, up to a quiet moment. What differs between the two ends is the reason.
const later = (p, us, n = 6) => { let q = p, out = p; for (const u of us.slice(0, n)) { const m = R.fromUci(q, u); if (!m) break; q = R.play(q, m); if (!m.captured && !R.inCheck(q)) out = q; } return out; };
const filesOf = (b, c) => { const n = Array(8).fill(0); for (const s of all(b, 'p', c)) n[s & 7]++; return n; }, letter = f => 'abcdefgh'[f];
const reach = (p, c) => { let n = 0; for (let s = 0; s < 64; s++) if (of(p.board, s) === c && 'nbrq'.includes(low(p.board[s]))) n += roam(p, s); return n; };
// The squares a piece can go to where no enemy pawn takes it
function roam(p, s) { const c = of(p.board, s), b = p.board; let n = 0; for (let t = 0; t < 64; t++) if (t !== s && of(b, t) !== c && R.attackers(b, t, c).includes(s) && !R.attackers(b, t, R.other(c)).some(a => low(b[a]) === 'p')) n++; return n; }
function traits(p, c) {
  const b = p.board, f = filesOf(b, c), g = filesOf(b, R.other(c)), k = R.kingOf(b, c), kf = k & 7, up = c === 'w' ? 1 : -1, minors = all(b, 'n', c).length + all(b, 'b', c).length, pawnsAt = all(b, 'p', c);
  return {out: minors - waiting(p, c), safe: row(k, c) === 0 && (kf > 5 || kf < 3), doubled: f.map((n, i) => n > 1 ? i : -1).filter(i => i >= 0), alone: pawnsAt.filter(s => !f[(s & 7) - 1] && !f[(s & 7) + 1] && f[s & 7] === 1), passers: pawnsAt.filter(s => row(s, c) > 2 && passed(b, s)), centre: pawnsAt.filter(s => CENTRE.includes(s)),
    drafty: row(k, c) === 0 ? [-1, 0, 1].map(d => kf + d).filter(i => i >= 0 && i < 8 && !f[i]) : [], pair: all(b, 'b', c).length > 1, open: [...all(b, 'r', c)].map(s => s & 7).filter(i => !f[i] && !g[i]), up};
}
// [{w: how much it matters, key, text}], told about the mover (a) and the other side (z): {is: 'you', has: 'you have', own: 'your'}
const NAMES = (c, me) => c === me ? {is: 'you', be: 'you are', have: 'you have', own: 'your', s: ''} : me ? {is: 'they', be: 'they are', have: 'they have', own: 'their', s: ''} : {is: SIDE(c), be: SIDE(c) + ' is', have: SIDE(c) + ' has', own: SIDE(c) + '\'s', s: 's'};
function apart(rev, i, me) {
  const p = rev.pos[i], us = p.turn, them = R.other(us), x = rev.weights[i], reply = rev.looks[i + 1].lines[0]; if (!x.best || x.best.mate !== undefined || !reply || reply.mate !== undefined) return [];
  const q = rev.pos[i + 1], A = later(p, [R.uci(rev.moves[i]), ...reply.pv]), B = later(p, x.best.pv), a = traits(A, us), b = traits(B, us), y = traits(A, them), z = traits(B, them), was = traits(p, us), had = traits(p, them), u = NAMES(us, me), t = NAMES(them, me), early = i < 30 && Review.force(p.board) > 40, out = [], add = (w, key, text) => out.push({w, key, text: cap(text) + '.'}), fresh = (l, ...old) => l.filter(v => !old.some(o => o.includes(v)));
  if (early && b.safe && !a.safe) add(3.2, 'king', `${u.own} king stays in the center for longer`);
  if (early && y.safe && !z.safe && !had.safe) add(2, 'king', `${t.is} get${t.s} time to castle`);
  const lag = (b.out - z.out) - (a.out - y.out); if (early && lag >= 1 && a.out < 4) add(1.6 + lag, 'development', y.out > a.out ? `${t.is} get${t.s} ahead in development: soon ${t.have} ${y.out} knights and bishops out, ${u.is} ${a.out ? 'only ' + a.out : 'none'}` : `${u.is} lose${u.s} time for bringing out the pieces`);
  const d = fresh(a.doubled, b.doubled, was.doubled); if (d.length) add(2.2, 'pawns', `${u.is} end${u.s} up with doubled pawns on the ${letter(d[0])}-file`);
  const lone = fresh(a.alone, b.alone, was.alone); if (lone.length) add(1.7, 'pawns', `${u.own} pawn on ${at(lone[0])} ends up alone, with no other pawn to protect it`);
  const run = fresh(y.passers, z.passers, had.passers); if (run.length) add(2.8, 'passed', `${t.is} get${t.s} a passed pawn on ${at(run[0])}`);
  const mine = fresh(b.passers, a.passers, was.passers); if (mine.length) add(2.3, 'passed', `${u.is} miss${u.s ? 'es' : ''} the chance to get a passed pawn`);
  const air = a.safe && Review.force(A.board) > 26 ? fresh(a.drafty, b.drafty, was.drafty) : []; if (air.length) add(2.9, 'king', `the ${letter(air[0])}-file next to ${u.own} king opens up`);
  if (early || Review.force(p.board) > 30) { if (y.centre.length > z.centre.length && y.centre.length > a.centre.length) add(1.9, 'centre', y.centre.length > 1 ? `${t.is} get${t.s} a strong center with pawns on ${y.centre.map(at).join(' and ')}` : `the pawn on ${at(y.centre[0])} gives ${me === them ? 'you' : me ? 'them' : SIDE(them)} the center`); else if (!a.centre.length && b.centre.length) add(1.7, 'centre', `${u.is} end${u.s} up without a pawn in the center`); }
  if (was.pair && b.pair && !a.pair && y.pair) add(2.7, 'pair', `${u.is} give${u.s} up one of the two bishops, while ${t.is} keep${t.s} both, and two bishops work well together`);
  const road = fresh(y.open, z.open, had.open); if (road.length) add(1.8, 'file', `${t.own} rook gets the open ${letter(road[0])}-file`); else { const own = fresh(b.open, a.open, was.open); if (own.length) add(1.5, 'file', `${u.own} rook misses the open ${letter(own[0])}-file`); }
  const room = reach(A, us) - reach(A, them) - reach(B, us) + reach(B, them); if (room <= -8) add(1 - room / 40, 'room', `${u.own} pieces get less room to move, and ${t.own} pieces more`);
  return out.sort((m, n) => n.w - m.w);
}
// What can be seen on the board right after the move
function clumsy(rev, i, me) {
  const p = rev.pos[i], m = rev.moves[i], q = rev.pos[i + 1], us = p.turn, x = rev.weights[i], bm = x.best && R.fromUci(p, x.best.pv[0]); if (!bm || m.captured) return []; const u = NAMES(us, me), t = low(m.piece), out = [], add = (key, text) => out.push({key, text: cap(text) + '.'}), opening = Review.phaseOf(p, i) === 'opening', home = waiting(q, us), king = R.kingOf(p.board, us);
  const edge = f => f === 0 || f === 7; if (t === 'n' && edge(m.to & 7) && bm.from === m.from && !edge(bm.to & 7)) add('rim', `at the edge the knight reaches only ${roam(q, m.to)} squares, on ${at(bm.to)} it would reach ${roam(R.play(p, bm), bm.to)}`);
  else if ('bnrq'.includes(t) && bm.from === m.from && !bm.captured) { const a = roam(q, m.to), b = roam(R.play(p, bm), bm.to); if (b - a >= 4) add('room', `on ${at(m.to)} the ${WORD[t]} reaches only ${a || 'no'} squares, on ${at(bm.to)} it would reach ${b}`); }
  if (opening && t === 'p' && (m.from & 7) === 5 && row(m.from, us) === 1 && (king & 7) === 4 && row(king, us) === 0 && !((bm.from & 7) === 5 && low(bm.piece) === 'p')) add('king', `the f-pawn protects ${u.own} king, and moving it opens a diagonal to ${at(king)}${row(m.to, us) === 2 && low(p.board[m.from + (us === 'w' ? -7 : 9)] || '') === 'n' ? `. It also takes the best square from the knight on ${at(m.from + (us === 'w' ? -7 : 9))}` : ''}`);
  for (let s = 0; s < 64; s++) if (s !== m.from && s !== m.to && of(q.board, s) === us && 'bq'.includes(low(q.board[s]))) { const a = roam(p, s), b = roam(q, s); if (a >= 2 && b <= 1 && a - b >= 2) { const c = R.play(p, bm); if (of(c.board, s) !== us || roam(c, s) > b) { add('blocks', `this blocks ${u.own} own ${WORD[low(q.board[s])]} on ${at(s)}`); break; } } }
  if (opening && t === 'q' && row(m.from, us) === 0 && home >= 3 && low(bm.piece) !== 'q') add('queen', 'the queen comes out early, where smaller pieces can chase it');
  if (opening && t === 'p' && edge(m.from & 7) && home >= 2 && !(low(bm.piece) === 'p' && edge(bm.from & 7))) add('edge', `a pawn move at the edge helps neither the center nor ${u.own} pieces`);
  return out;
}
// What the line after a bad move costs, when the better move would have kept it: "In this line you lose the queen for a knight."
const bill = safe((rev, i, me) => { const p = rev.pos[i], us = p.turn, x = rev.weights[i], l = rev.looks[i + 1].lines[0]; if (!l || !x.best) return ''; const a = tally(p, [R.uci(rev.moves[i]), ...l.pv.slice(0, 12)], us), b = tally(p, x.best.pv.slice(0, 12), us), c = a.net <= -1.5 && b.net - a.net >= 1.5 ? cost(a.lost, a.won) : '', n = NAMES(us, me); return c ? `In this line ${n.is} lose${n.s} ${c}.` : ''; }, () => '');
// A big mistake needs a big reason: small things are left out then
const reasons = safe((rev, i, me) => once(rev, `r${i}${me || ''}`, () => { const a = clumsy(rev, i, me), keys = new Set(a.map(k => k.key)), big = rev.weights[i].loss >= 0.15, far = apart(rev, i, me), least = !big ? 0 : far.some(k => k.w >= 2.5) || bill(rev, i, me) ? 2.5 : 1.6; return [...a, ...far.filter(k => !keys.has(k.key) && k.w >= least)].sort((x, y) => stale(rev, i, me, x) - stale(rev, i, me, y)); }), () => []);
// The same reason twice in a row says little: another one comes first then
const stale = (rev, i, me, k) => { for (let j = i - 2; j >= Math.max(0, i - 4); j -= 2) if (Review.BAD.has(rev.names[j]) && reasons(rev, j, me)[0]?.key === k.key) return 1; return 0; };
// The point of a line that shows only later: "after exd5 comes Nxh7, which takes the pawn on h7 for free". from: the first move of the line that may be the point
const point = safe((p, pv, me, from = 2) => {
  const us = p.turn, pos = [p], ms = []; for (const u of pv.slice(0, 7)) { const m = R.fromUci(pos.at(-1), u); if (!m) break; ms.push(m); pos.push(R.play(pos.at(-1), m)); }
  for (let j = from; j < ms.length && j <= from + 2; j += 2) { const c = pos[j], net = tally(c, pv.slice(j, j + 12), us).net, k = facts(c, ms[j], {prev: ms[j - 1]}).filter(z => !z.kept && !z.minus && z.theme !== 'sacrifice' && z.theme !== 'check' && z.theme !== 'recapture' && z.theme !== 'defence').find(z => z.mate || z.rank >= 60 && (!z.win || net >= Math.min(z.win, 2)) && (!TRICK.has(z.theme) || net >= 1)); if (!k) continue;
    const name = (n, s) => pos[n].turn === us ? s : foe(s), before = R.san(pos[j - 1], ms[j - 1]), it = R.san(c, ms[j]); return {text: `after ${name(j - 1, before)} comes ${name(j, it)}, which ${tell(k, me)}`, at: j, theme: k.theme}; }
  return null;
}, () => null);
const idea2 = (rev, i, me) => { const b = rev.weights[i].best, p = rev.pos[i], z = b && point(p, b.pv, me); if (!z) return ''; const say = p.turn === me || me === undefined || !me ? z.text : z.text.split(FOE).join('\u0001').replace(/(comes |after )(\u0001?)/g, (_, w, f) => w + (f ? '' : FOE)).split('\u0001').join(''); return `The idea: ${say}.`; };
// Why the other moves were not as good: the second choice of the engine and what is wrong with it
const others = safe((rev, i, me) => {
  const p = rev.pos[i], us = p.turn, [a, b] = rev.looks[i].lines, m = rev.moves[i]; const prev = rev.moves[i - 1]; if (!a || !b || a.pv[0] !== R.uci(m) || (prev && prev.captured && m.captured && prev.to === m.to)) return ''; const k = R.fromUci(p, b.pv[0]); if (!k) return ''; const s = R.san(p, k), you = me === us, name = me && !you ? foe(s) : s, u = NAMES(us, me);
  if (b.mate < 0 && !(a.mate < 0)) return `${name} would allow checkmate in ${-b.mate}.`; const x = tally(p, a.pv.slice(0, 12), us), y = tally(p, b.pv.slice(0, 12), us), c = y.net <= -1 && x.net - y.net >= 1 ? cost(y.lost, y.won) : '', gap = pawns(a) - pawns(b), w = cost(x.won, x.lost);
  if (c && gap >= 1) return `After ${name} instead, ${u.is} would lose ${c}.`; if (w && x.net >= 1 && x.net - y.net >= 1 && gap >= 1) return 'No other move wins material here.'; return gap >= 1.2 ? `The next best move, ${name}, was much weaker.` : '';
}, () => '');
// No piece is lost: what the move spoils, what the better one would have done, and how the evaluation changed
const HINT = {king: 'Think about the safety of your king.', development: 'Which of your pieces is not playing yet?', centre: 'Look at the center.', defence: 'What do they want to do next?', threat: 'Look for a move that threatens something.', trade: 'Look at the trades.', check: 'Look at the checks!'};
function planned(rev, i, t, {you, they, S, secret, deed}) {
  const x = rev.weights[i], b = t.bestSan, me = they ? R.other(rev.pos[i].turn) : rev.pos[i].turn, shift = they ? change(Review.flip(x.best), Review.flip(x.line), 'you', 'are') : change(x.best, x.line, you || secret ? 'you' : S, you || secret ? 'are' : 'is'), k = t.better, how = !k ? '' : k.theme !== 'sacrifice' && (t.also || []).some(z => z.take) ? act([k, ...t.also.filter(z => z !== k && z.rank >= 60)], me, 72) : deed(k), piece = WORD[low(rev.moves[i].piece)], own = you || secret ? 'your' : 'the'; if (!b) return [''];
  if (secret) return [shift, HINT[t.best.kind === 'castle' ? 'king' : k ? k.theme : ''] || (t.best.captured ? 'Look at the captures!' : /[+#]$/.test(b) ? 'Look at the checks!' : 'There is something stronger.')];
  const why = reasons(rev, i, they ? me : you ? me : undefined), spoils = why[0] && !(x.loss >= 0.15 && idea2(rev, i, me) && !['king', 'development', 'passed'].includes(why[0].key)) ? why[0].text : '';
  if (they) { const now = t.does.filter(k => k.rank >= 45 && !['sacrifice', 'trade'].includes(k.theme)), can = now.length && now[0].theme !== 'check' && t.replySan; return [spoils || bill(rev, i, me).replace(/^In this line they lose/, 'They can now lose'), (!can || x.loss >= 0.15) && !spoils && idea2(rev, i, me) ? `${b} was better for them. ${idea2(rev, i, me)}` : can ? `${spoils ? 'Answer with' : 'Now you have'} ${foe(t.replySan)}${spoils ? ': it' : ', which'} ${act(now, me, 60)}.` : `${b} was better for them${how ? `: it ${how}` : ''}.`, shift]; }
  const habit = t.castling ? `${you ? 'You' : S} cannot castle anymore after this.` : {home: `This puts the ${piece} back where it started.`, again: `This moves the ${piece} again while other pieces still wait at home.`, wall: `This loosens the pawns in front of ${own} king.`}[t.habit] || '';
  const plot = idea2(rev, i, me), good = how ? `${b} was better: it ${how}.` : `${b} was better.`, now = t.does.filter(k => k.rank >= 30 && !['sacrifice', 'trade', 'check', 'recapture'].includes(k.theme)), foes = now.length && t.replySan ? `${you ? 'They' : SIDE(R.other(rev.pos[i].turn))} can answer ${foe(t.replySan)}, which ${act(now, you ? me : undefined, 60)}.` : '';
  return habit ? [habit, good, spoils, shift] : spoils ? [spoils, good, plot || why[1] && why[1].text, shift] : foes && (bill(rev, i, me) || x.loss >= 0.12) ? [foes, bill(rev, i, me), good, plot, shift] : plot ? [good, plot, shift] : [foes, good, shift];
}
// ---- What a move of the game does, checked against what the engine expects next ----
// Real threats found by the engine (rev.threats[i]: what the side that has just moved would do with another move); undefined in old reviews
const shown = (rev, i) => once(rev, 'd' + i, () => {
  const p = rev.pos[i], m = rev.moves[i], q = rev.pos[i + 1], us = p.turn, x = rev.weights[i], prev = rev.moves[i - 1], reply = rev.looks[i + 1].lines[0], r = reply && R.fromUci(q, reply.pv[0]), list = facts(p, m, {prev, ply: i, ahead: R.material(p.board, us) - R.material(p.board, R.other(us))});
  const lost = r && r.captured && R.exchange(q, r) > 0 ? r.to : -1, net = tally(p, [R.uci(m), ...(reply ? reply.pv.slice(0, 12) : [])], us).net, T = rev.threats, now = T && T[i + 1], had = T && T[i], out = [];
  for (const k of honest(rev, i, list, m, net, x.line.mate > 0)) {
    if (lost === m.to && (TRICK.has(k.theme) && k.theme !== 'discovered' || k.safe || (k.theme === 'threat' && !k.mate && !k.guess) || ['file', 'plan', 'development', 'passed'].includes(k.theme) && !k.take)) continue;  // it is simply taken
    if (k.theme === 'defence' && lost >= 0 && k.sq === lost && !k.take) continue; if (k.guess && T && !(now && R.squareOf(now.pv[0].slice(2, 4)) === k.sq)) continue; out.push(k);
  }
  if (now && !(x.best && !x.top && x.best.pv[0] === now.pv[0]) && !R.inCheck(q) && !out.some(k => k.mate) && !(lost === m.to && R.squareOf(now.pv[0].slice(0, 2)) === m.to)) { const k = threatened(pass(q), now, us, T[i - 1]); if (k && !out.some(z => z.sq !== undefined && z.sq === k.sq && z.rank >= 45)) out.push(k); }
  // The opponent's threat, and how it is met
  if (had && !R.inCheck(p) && x.loss <= 0.05 && m.to !== R.squareOf(had.pv[0].slice(0, 2)) && !R.fromUci(q, had.pv[0])) { const n = pass(p), k = R.fromUci(n, had.pv[0]), net = k ? tally(n, had.pv, n.turn).net : 0; if (k && (had.mate || net >= 1) && !out.some(z => z.theme === 'defence' && z.rank >= 50)) out.push({theme: 'defence', kind: 'defence', rank: had.mate || net >= 2 ? 59 : 42, text: `stops ${FOE + R.san(n, k)}`, sq: k.to}); }
  return out.sort((a, b) => b.rank - a.rank);
});
// A threat in words. n: the position with the same side to move again
function threatened(n, T, us, before) {
  const k = R.fromUci(n, T.pv[0]); if (!k) return null; const san = R.san(n, k), again = before && before.pv[0] === T.pv[0], make = (rank, text, sq) => ({theme: 'threat', kind: 'threat', rank: again ? 33 : rank, text: (again ? 'still ' : '') + text, sq, real: 1});
  if (T.mate > 0) return T.mate <= 3 ? make(T.mate === 1 ? 95 : 76, T.mate === 1 ? `threatens checkmate with ${san}` : `threatens checkmate in ${T.mate}, starting with ${san}`) : null;
  const st = tally(n, T.pv, us), prize = cost(st.won, st.lost), size = st.net, big = size >= 2, target = k.kind === 'ep' ? k.to - (us === 'w' ? 8 : -8) : k.to;
  const worthy = k.captured && (size >= V[low(k.captured)] - 0.5 || R.exchange(n, k) >= 1), simple = () => make(big ? 75 : 47, `threatens to take {${R.other(us)}} ${WORD[low(k.captured)]} on ${at(target)}`, target); if (size < 1) return null; if (worthy && size <= V[low(k.captured)] + 0.5) return simple();
  const f = facts(n, k).find(z => TRICK.has(z.theme) && !z.kept); if (f) return make(big ? 75 : 47, `threatens ${san}, which ${f.text}`, target); if (worthy) return simple(); if (!big || k.captured || st.ply > 3) return null; const born = st.won.find(z => z[0] === '+'); return born ? make(72, k.promo ? `threatens to get a new ${WORD[k.promo]} with ${san}` : `threatens ${san}, and then a new ${WORD[born[1]]}`, target) : prize ? make(70, `threatens ${san} to win ${prize}`, target) : null;
}
// "attacks the pawn on e5" or two things in one: what the move does itself comes first, then what it aims at: "develops the knight and attacks the pawn on e5"
const DOES = new Set(['development', 'king', 'defence', 'recapture', 'promotion', 'passed', 'file', 'trade']);
function act(list, me, room = 88) {
  const [a, ...rest] = list; if (!a) return ''; const s = tell(a, me), own = k => k.take ? 2 : DOES.has(k.theme) && !k.check ? 1 : 0; if (a.theme === 'mate' || (/( and |, |:)/.test(s) && !a.run)) return s;
  for (const b of rest) {
    if (b.rank < (a.rank >= 70 ? 45 : 36) || (b.theme === a.theme && a.theme !== 'plan') || (b.sq !== undefined && b.sq === a.sq && !b.run) || (b.check && a.check) || (a.check && b.aim) || (a.mate && b.check) || ['sacrifice', 'mate'].includes(b.theme) || (b.theme === 'trade' && !b.take)) continue;
    const t = tell(b, me), [x, y] = own(b) > own(a) ? [t, s] : [s, t]; if (/(, |:| at the same time)/.test(x) || (/ and /.test(t) && !b.run) || s.length + t.length > room) continue; return `${x} and ${y}`;
  } return s;
}
// What the capture r at the start of a line brings; a line of one or two moves shows too little, then the count on the square decides
const brings = (q, l, r) => l.pv.length > 2 ? tally(q, l.pv.slice(0, 12), q.turn).net : R.exchange(q, r);
// A move that leaves a piece where it can be taken: said as it is, without praise. '' if taking it brings nothing
function given(rev, i, me) {
  const x = rev.weights[i], m = rev.moves[i], q = rev.pos[i + 1], us = rev.pos[i].turn, you = me === us, they = !!me && !you, what = word(q, m.to), lines = rev.looks[i + 1].lines, first = lines[0] && R.fromUci(q, lines[0].pv[0]), own = you ? 'Your' : 'The', sq = at(m.to), now = pawns(x.line);
  const grab = lines.find(l => { const r = R.fromUci(q, l.pv[0]); return r && r.to === m.to; }), taken = first && grab && pawns(lines[0]) - pawns(grab) < 0.8, r = grab && R.fromUci(q, grab.pv[0]), after = !taken && r && pawns(lines[0]) - pawns(grab) >= 1.5 && pawns(grab) < 3 && grab.pv[1] ? R.fromUci(R.play(q, r), grab.pv[1]) : null, then = after && after.to !== m.to ? after : null; if (taken && !(lines[0].mate > 0) && brings(q, grab, r) < 1) return '';
  if (they) return taken ? `Now you can take the ${what} on ${sq} with ${foe(R.san(q, r))}!` : then ? `Careful! If you take the ${what} with ${foe(R.san(q, r))}, they have ${R.san(R.play(q, r), then)}.` : now >= 4 ? `You can take the ${what} on ${sq}, but they are still winning.` : `The ${what} on ${sq} can be taken, but ${first ? `${foe(R.san(q, first))} is even better` : 'you have something better'}.`;
  if (!taken && now > -4) return then ? `${own} ${what} can be taken on ${sq}, but after ${foe(R.san(q, r))} comes ${R.san(R.play(q, r), then)}.` : `${own} ${what} can be taken on ${sq}, but there are better answers.`;
  const cheap = r && R.attackers(q.board, m.to, us).length && V[low(r.piece)] < V[low(q.board[m.to])];
  return `${cheap ? `${own} ${what} on ${sq} can be taken by a ${WORD[low(r.piece)]}, which is worth less.` : `${own} ${what} can simply be taken on ${sq}.`} ${now <= -4 ? 'The game was hard to save anyway.' : now >= 4 && !['best', 'great'].includes(rev.names[i]) ? (you ? 'You are still winning, but keep your pieces safe!' : 'The lead is big enough.') : `${you ? 'You get' : SIDE(us) + ' gets'} enough back for it.`}`;
}
// ---- The headline and the text for a move ----
const HEAD = {brilliant: 'is brilliant!', great: 'is a great move', tricky: 'is a tricky move', best: 'is best', excellent: 'is excellent', good: 'is good', book: 'is a book move', inaccuracy: 'is an inaccuracy', mistake: 'is a mistake', miss: 'is a miss', blunder: 'is a blunder', forced: 'is forced'};
// A first word that fits what the move does
const CHEER = {
  free: ['Thank you!', 'Yes, take it!', 'A gift!', 'Well spotted!'], fork: ['Two at once!', 'Lovely!', 'Well spotted!'], pin: ['Nice pin!', 'Clever!'], skewer: ['Clever!', 'Well spotted!'], discovered: ['Surprise!', 'Clever!'], king: ['Safety first!', 'Good timing.'], recapture: ['Right.', 'Of course.', 'Fair is fair.'], trade: ['Fair trade.', 'Even swap.', 'Good trade.'], promotion: ['There she is!', 'Yes!'],
  passed: ['Good.', 'Yes!', 'Forward!'], development: ['Good start.', 'Everybody plays!', 'Welcome to the game!'], threat: ['Good eye!', 'Nice!', 'Keep asking questions!'], defence: ['Well seen.', 'Good defense.', 'Exactly.'], file: ['Nice.', 'Rooks love that.'], endking: ['Kings can fight, too!', 'Good.'],
};
const YES = ['Nice!', 'Well played.', 'Exactly.', 'Good eye!', 'Yes!'], FINE = ['Good.', 'That works.', 'Solid.', 'Fine.'], SOSO = ['That works.', 'Not bad.', 'Fine.', 'Good enough.'], ALARM = new Set(['fork', 'pin', 'skewer', 'discovered', 'threat', 'promotion']);
const QUIET = {
  fair: ['A calm, useful move.', 'It keeps your position in good order.', 'Quiet, but right.', 'No drama, and that is fine.'], hard: ['A tough position. This holds out as long as anything.', 'There was nothing much better.', 'Hard to find anything better here.', 'Not easy anymore. Make it hard for them!', 'Keep fighting! Everybody makes mistakes.'], won: ['No hurry. You are winning.', 'That keeps everything under control.', 'Calm play when you are winning. Good.', 'Step by step. You are well ahead.', 'No risk needed here. You are winning.'],
  mated: ['There is no way out anymore, but they still have to find it!', 'Checkmate can only be delayed now.', 'Make them prove it!', 'The checkmate cannot be stopped anymore.'], theirs: ['A quiet move. What is your plan now?', 'Nothing dramatic. Your turn to make a plan!', 'A quiet move. Which of your pieces could do more?'], none: ['A quiet move.', 'A calm move without big changes.'],
};
function told(rev, i, me) {
  const c = rev.names[i], x = rev.weights[i], p = rev.pos[i], q = rev.pos[i + 1], m = rev.moves[i], us = p.turn, you = us === me, they = !!me && !you, S = SIDE(us), over = rev.over[i + 1], known = rev.known[i + 1] ? openings(rev)[i] : null, now = pawns(x.line), last = i > 1 && rev.weights[i - 2], kind = low(m.piece); let theme = '', mood = 'smile';
  const bm = x.best && !x.top && c !== 'book' && c !== 'forced' ? R.fromUci(p, x.best.pv[0]) : null, bs = bm ? R.san(p, bm) : '', done = (t, th = theme, mo = mood) => ({cls: c, head: over === 'checkmate' ? 'is checkmate!' : HEAD[c], text: t, theme: th, mood: mo, best: over === 'checkmate' ? null : bm});
  if (over === 'checkmate') { const look = mateLook(q, m), how = i < 8 && kind === 'q' && 'f2f7'.includes(at(m.to)) && m.captured ? "The Scholar's Mate!" : i === 3 && kind === 'q' ? "The Fool's Mate, the fastest one there is!" : {back: 'Checkmate on the back rank!', smothered: 'A smothered mate: the king is locked in by its own pieces!'}[look] || ''; return done(they ? `${how || 'The king has no way out.'} Look back a few moves to see how you could avoid it.` : you ? `${how} ${pick(['Game over. Well done!', 'That is how you finish a game!', 'Beautiful finish!'], i)}`.trim() : how || 'Game over.', look === 'back' ? 'backrank' : 'mate', they ? 'flat' : 'open'); }
  if (over) return done(flaw(rev, i, me).text || 'The game is a draw.', 'draw', 'flat');
  const list = shown(rev, i), does = list.filter(k => k.theme !== 'sacrifice'), d = does[0], n = x.line.mate > 1 ? x.line.mate - 1 : 0, news = n && !(last && last.line.mate > 0), doom = x.line.mate < 0 ? -x.line.mate : 0; theme = d ? d.theme : 'plan'; const top = rev.looks[i + 1].lines[0];
  if (c === 'book') { const a = act(does, me), first = {e4: 'Straight into the center! It opens lines for the bishop and the queen.', d4: 'A solid start: the queen already protects this pawn.', c4: 'The English Opening: White controls the center from the side.', Nf3: 'Flexible: the knight controls d4 and e5.'}[i ? '' : rev.sans[0]]; return done(first || (known && known.name ? clip([known.name + '.', known.idea || (a ? `It ${a}.` : '')], 125) : a ? `${pick(['A known move.', 'Still in the book.', 'Well known.'], i >> 1)} It ${a}.` : 'A known move in this opening.'), d && d.theme !== 'check' ? d.theme : 'development'); }
  if (c === 'forced') return done(R.inCheck(p) ? 'The only legal answer to the check.' : 'The only legal move.');
  if (Review.BAD.has(c)) {
    const t = flaw(rev, i, me), win = they && ['missed', 'missedMate', 'missedRun', 'recapture', 'plan', 'none'].includes(t.kind), open = you ? (c === 'miss' ? pick(['A missed chance!', 'So close!'], i) : '') : they && !win && t.text.length < 100 ? pick(['A chance for you!', 'Look closely!', 'They slipped.'], i) : '';
    return done(clip([known && known.name && t.text.length < 70 ? known.name + '.' : t.text.length < 120 ? open : '', t.text], 400), t.theme, you ? (c === 'blunder' ? 'oh' : 'flat') : 'open');
  }
  if (c === 'tricky') { const k = R.fromUci(q, x.trap); return done(`Not the strongest move, but hard to answer: the natural ${k ? foe(R.san(q, k)) : 'reply'} is a mistake.`, 'threat'); }
  const slip = Review.mateSlip ? Review.mateSlip(x) : ''; if (slip) return done(slipped(rev, i, me, slip), R.mateKind(rev, slip === 'missed' ? i : i + 1) === 'back' ? 'backrank' : 'mate', 'flat');
  if (c === 'brilliant') { const g = x.gift >= 0 && q.board[x.gift] ? word(q, x.gift) : 'piece', reply = rev.looks[i + 1].lines[0], r = reply && R.fromUci(q, reply.pv[0]), then = r && r.to === x.gift && reply.pv[1] ? R.fromUci(R.play(q, r), reply.pv[1]) : null; return done(clip([`${you ? 'You offer' : they ? 'They offer' : S + ' offers'} the ${g}, and it works!`, n && n <= 6 ? `It forces checkmate in ${n}.` : then ? `After ${foe(R.san(q, r))} comes ${R.san(R.play(q, r), then)}.` : 'Taking it does not help.'], 120), 'sacrifice', they ? 'smile' : 'open'); }
  // A forced checkmate, for one side or the other
  const strong = does.filter(k => k.rank >= 45 && k.theme !== 'check'), forced = n && n <= 5 && (news || n <= 2 || !d) ? (n === 1 ? 'Checkmate comes next, whatever the answer is.' : `It forces checkmate in ${n}.`) : '', say = act(doom || forced ? strong.filter(k => k.win >= 3 || k.theme === 'promotion' || (TRICK.has(k.theme) && !k.mate)) : does, me), gone = bs && x.best.mate > 0 && x.best.mate <= 6 && !(x.line.mate > 0);
  // The better move: a missed checkmate and a missed piece are named, else it was just a little stronger
  const bit = c === 'good' && x.loss > 0.03, big = bs && !doom && bm.captured && bm.to !== m.to && R.exchange(p, bm) - (m.captured ? Math.max(0, R.exchange(p, m)) : 0) >= 2.5, all = bs && (gone || bit || big) ? honest(rev, i, facts(p, bm, {prev: rev.moves[i - 1], ply: i}), bm, tally(p, x.best.pv.slice(0, 12), us).net, x.best.mate > 0) : null, prey = all && bm.to !== m.to && all.find(k => k.win >= 2.5), bd = gone || bit || prey ? all : null, fine = !bd ? '' : gone ? `${bs} would have forced checkmate in ${x.best.mate}.` : prey ? `${bs} would have ${past(tell(prey, me))}.` : (z => `${bs} was a little stronger${z && z.length < 80 ? `: it ${z}` : ''}.`)(act(all.filter(k => k.theme !== 'sacrifice' && k.theme !== 'check' && k.rank >= 36 && !does.some(z => z.text === k.text)), me));
  if (doom && !(last && last.line.mate < 0) && doom <= (they ? 5 : 7) && (they || you)) return done(they ? `You can force checkmate in ${doom} now! Can you see how?` : x.best.mate < 0 ? `They can force checkmate in ${doom} now. That could not be stopped anymore.` : `Now they can force checkmate in ${doom}.${bs ? ` ${bs} held out longer.` : ''}`, 'mate', they ? 'open' : 'flat');
  // A piece that can simply be taken although the mark is good: in a decided game that changes little, but it is what the player needs to see
  const loot = (l => l && l.captured && l.to !== m.to && V[low(l.captured)] >= 3 && R.exchange(q, l) - (m.captured ? V[low(m.captured)] : 0) >= 2 && (they || (c !== 'best' && c !== 'great' && brings(q, top, l) >= 2)) ? l : null)(top && top.mate === undefined ? R.fromUci(q, top.pv[0]) : null);
  if (c === 'great' && !loot) return done(clip([pick(['The only good move here!', 'Everything else was clearly worse.'], i), forced || (say ? `It ${say}.` : ''), !forced && others(rev, i, me)], 172), theme, you ? 'open' : 'smile');
  const left = list.findIndex(k => k.theme === 'sacrifice'), grab = left > 0 && top ? R.fromUci(q, top.pv[0]) : null, offer = !forced && (left === 0 || (grab && grab.to === m.to && (they || c !== 'best') && brings(q, top, grab) >= 2)) ? given(rev, i, me) : ''; if (offer) return done(clip([offer, gone && fine], 130), 'sacrifice', you && now <= 4 ? 'flat' : 'smile');
  // The first word fits the move: warm for good ones, a warning for threats, nothing at all in a lost position
  const warm = d && !d.minus && !(d.theme === 'file' && kind !== 'r') && CHEER[d.theme] && (d.theme !== 'promotion' || m.promo === 'q') ? CHEER[d.theme] : null, alarm = d && ALARM.has(d.theme) && !d.kept && d.rank >= 60 && now > -1.5;
  const cheer = you ? (now <= -3 ? '' : c === 'good' ? pick(SOSO, i >> 1) : c === 'best' && x.gap < 1 ? pick(warm && (i % 3 || x.gap < 0.12) ? warm : YES, i * 7 + 3) : pick(warm && i % 2 ? warm : FINE, i >> 1)) : they && now > -3 ? (alarm ? 'Careful!' : d && d.theme === 'free' && d.win >= 3 ? 'Ouch.' : c === 'best' && x.gap >= 0.1 && !['recapture', 'trade'].includes(theme) ? 'A strong move.' : '') : '';
  if (forced) return done(clip([you && cheer ? pick(YES, i) : cheer, forced, say && n > 1 ? `It ${say}.` : ''], 100), theme === 'plan' ? 'mate' : theme);
  if (loot) {
    const s = foe(R.san(q, loot)), what = `${WORD[low(loot.captured)]} on ${at(loot.to)}`, does = say ? `It ${say}.` : '', up = bd && !gone && !prey ? act(bd.filter(k => k.theme !== 'sacrifice' && k.rank >= 40), me) : '', gets = they ? `You can take the ${what} with ${s}!` : `${does ? 'But ' : ''}${s} takes ${you ? 'your' : 'the'} ${what}.`;
    const tail = gone ? fine : they ? '' : prey ? fine : up ? (gets.length + bs.length + up.length < 105 ? `${bs} was better: it ${up}.` : `${bs} was better.`) : now <= -4 ? 'The game was hard to save anyway.' : now >= 4 ? (you ? 'You are still winning, but keep your pieces safe!' : 'The lead is big enough.') : now >= 0 ? `${you ? 'You get' : S + ' gets'} enough back for it.` : '', room = does.length + gets.length + (gone || up || prey ? tail.length : 0) < 122;
    return done(clip([they && room ? cheer : '', room ? does : '', room ? gets : cap(gets.replace(/^But /, '')), tail], 128), they ? 'free' : 'hanging', they ? 'open' : now > 4 ? 'smile' : 'flat');
  }
  if (say) return done(clip([cheer, d.theme === 'trade' && say === tell(d, me) && say.startsWith('trades ') && kind === low(m.captured) ? `${cap(say.slice(7).replace(/^\w+/, w => w + ' come off the board'))}.` : `It ${say}.`, fine || (c === 'best' && x.gap >= 0.08 ? others(rev, i, me) : '')], 172));
  // Nothing to see on the board: the better move, or what could come next
  const better = bd && !gone && !prey && act(bd.filter(k => k.theme !== 'sacrifice' && k.rank >= 40), me), then = fine || doom || (you && now <= -4) ? '' : coming(rev, i), after = then ? plan(rev, i, me) : '', calm = doom ? QUIET.mated : you ? (now <= -4 ? QUIET.hard : now >= 4 ? QUIET.won : QUIET.fair) : they ? QUIET.theirs : QUIET.none;
  if (they && then) return done(`${pick(['A quiet move.', 'Nothing dramatic.', 'A small move.'], i >> 1)} ${pick([`Maybe they want to play ${then} next${after}.`, `Their next idea could be ${then}${after}.`], i >> 2)}`);
  return done(clip([fine && now <= -4 && you ? 'A tough position.' : pick(calm, i >> 1), better ? `${bs} was a little stronger: it ${better}.` : fine, then && `A good plan is ${then}${after}.`], 172));
}
// If the words for a move cannot be found: what the mark itself says
const PLAIN = {brilliant: 'Nothing else was as strong.', great: 'Nothing else was as strong.', best: 'Nothing else was stronger.', excellent: 'Hardly anything was stronger.', good: 'A playable move.', book: 'A known move in this opening.', forced: 'The only legal move.', tricky: 'Not the strongest move, but hard to answer.'};
const comment = safe(told, (rev, i) => { const c = rev.names[i], t = trouble(rev, i), mate = rev.over[i + 1] === 'checkmate'; return {cls: c, head: mate ? 'is checkmate!' : HEAD[c], text: mate ? 'Game over.' : PLAIN[c] || (t.bestSan ? `${t.bestSan} was better.` : 'There was something better.'), theme: mate ? 'mate' : t.theme, mood: 'smile', best: mate || rev.weights[i].top || c === 'book' || c === 'forced' ? null : t.best}; });
// The next move of the same side in the engine's line, if it can be played whatever the answer is
function coming(rev, i) {
  const q = rev.pos[i + 1], line = rev.looks[i + 1].lines[0]; if (!line || line.pv.length < 2 || R.inCheck(q)) return ''; const r = R.fromUci(q, line.pv[0]), open = pass(q), k = R.fromUci(open, line.pv[1]), next = r && R.fromUci(R.play(q, r), line.pv[1]); if (!k || !next || next.captured || k.captured) return '';
  return R.san(open, k);
}
// ... and what for: ": it opens the way for your bishop on f1"
const plan = safe((rev, i, me) => { const q = pass(rev.pos[i + 1]), k = R.fromUci(q, rev.looks[i + 1].lines[0].pv[1]), d = act(facts(q, k, {ply: i + 2}).filter(z => !z.minus && !z.kept && z.rank >= 30 && !['check', 'sacrifice'].includes(z.theme)), me); return d ? `: it ${d}` : ''; }, () => '');
// A checkmate missed or allowed by a move that changes nothing about who wins
function slipped(rev, i, me, slip) {
  const x = rev.weights[i], p = rev.pos[i], q = rev.pos[i + 1], us = p.turn, you = us === me, they = !!me && !you, best = x.best && R.fromUci(p, x.best.pv[0]), b = best ? R.san(p, best) : '', line = rev.looks[i + 1].lines[0], r = line && R.fromUci(q, line.pv[0]), s = r ? foe(R.san(q, r)) : '';
  if (slip === 'missed') { const k = x.best.mate; return you ? (k === 1 ? `You are still winning, but ${b} was checkmate at once!` : `You are still winning, but there was checkmate in ${k}, starting with ${b}.`) : they ? (k === 1 ? `They could have ended it at once: ${b} was checkmate.` : `They had a quicker way: checkmate in ${k}, starting with ${b}.`) : k === 1 ? `Still winning, but ${b} was checkmate at once.` : `Still winning, but there was checkmate in ${k}, starting with ${b}.`; }
  const k = line.mate; return they ? (k === 1 ? `Now you have checkmate: ${s}!` : `Now you can force checkmate in ${k}. Start with ${s}!`) : clip([k === 1 ? `This allows checkmate with ${s}.` : `This allows checkmate in ${k}, starting with ${s}.`, b && b !== rev.sans[i] ? `${b} held out longer.` : ''], 120);
}
// ---- The whole answer to "Why?" ----
// {title, parts: [{key, title, text, list, line, u}]}: what the move does, what goes wrong, the better move, what else was there, the two positions side by side, and what to remember.
// line: moves played out one by one, [{san, white, text}]; u: the same moves for the board, from the position before the move; table: [[what, after the move, after the better one]]
function played(p, us, me, prev, n = 5) {
  let q = p, last = prev; const out = []; for (const u of us.slice(0, n)) { const m = R.fromUci(q, u); if (!m) break; const next = R.play(q, m), over = R.inCheck(next) && !R.legal(next).length, back = last && last.captured && m.captured && last.to === m.to, d = act(facts(q, m, {prev: last}).filter(k => !k.minus && k.theme !== 'sacrifice' && k.rank >= 20), me), text = over ? 'Checkmate!' : back ? `It takes back on ${at(m.to)}.` : d ? `It ${d}.` : m.captured ? `It takes the ${WORD[low(m.captured)]}.` : 'A quiet move.'; out.push({san: R.san(q, m), white: q.turn === 'w', text}); last = m; q = next; if (over) break; }
  return out;
}
const HOLD = {3: 'winning', 2: 'much better', 1: 'a little better', 0: 'even', '-1': 'a little worse', '-2': 'much worse', '-3': 'losing'};
function explain(rev, i, me) {
  const p = rev.pos[i], q = rev.pos[i + 1], m = rev.moves[i], us = p.turn, x = rev.weights[i], c = rev.names[i], bad = Review.BAD.has(c), say = comment(rev, i, me), reply = rev.looks[i + 1].lines[0], bm = x.best && R.fromUci(p, x.best.pv[0]), bs = bm ? R.san(p, bm) : '', same = bm && R.uci(bm) === R.uci(m), prev = rev.moves[i - 1] || null, u = R.uci(m), parts = [], add = (key, title, o) => { if (o.text || o.list?.length || o.line?.length || o.table?.length) parts.push({key, title, ...o}); }, S = NAMES(us, me);
  const does = shown(rev, i).filter(k => k.theme !== 'sacrifice').slice(0, 4).map(k => cap(tell(k, me)) + '.');
  if (bad) {
    const why = reasons(rev, i, me).slice(0, 3).map(k => k.text), t = flaw(rev, i, me), solid = !['plan', 'none'].includes(t.kind), foeC = R.other(us), r = reply && R.fromUci(q, reply.pv[0]), ans = r ? act(facts(q, r, {prev: m, ply: i + 1}).filter(k => !k.minus && k.rank >= 20 && !['sacrifice', 'check'].includes(k.theme)), me) : '', turn = me === foeC ? change(Review.flip(x.best), Review.flip(x.line), 'you', 'are') : change(x.best, x.line, S.is, me ? 'are' : 'is');
    add('wrong', 'What goes wrong', solid ? {text: t.text, list: why.slice(0, 2)} : {list: [...why, !why.length && ans ? `${cap(NAMES(foeC, me).is)} can answer ${me === foeC || !me ? R.san(q, r) : foe(R.san(q, r))}, which ${ans}.` : '', bill(rev, i, me), turn].filter(Boolean)});
    if (reply && !rev.over[i + 1]) add('next', 'What can happen next', {line: played(q, reply.pv, me, m), u: [u, ...reply.pv.slice(0, 5)], cls: c});
  } else add('good', c === 'book' || c === 'forced' ? 'About this move' : 'Why it is good', {text: say.text, list: does.filter(s => !say.text.includes(s.slice(0, -1).replace(/^\w/, a => a.toLowerCase())))});
  if (bm && !same && c !== 'book') { const d = honest(rev, i, facts(p, bm, {prev, ply: i}), bm, tally(p, x.best.pv.slice(0, 12), us).net, x.best.mate > 0).filter(k => k.theme !== 'sacrifice').slice(0, 3).map(k => cap(tell(k, me)) + '.'), z = idea2(rev, i, me); add('better', bad ? `Why ${bs} is better` : `Also strong: ${bs}`, {list: z ? [...d, z] : d, line: played(p, x.best.pv, me, prev), u: x.best.pv.slice(0, 6), cls: 'best'}); }
  if (same) add('else', 'And the other moves?', {text: others(rev, i, me)});
  // Side by side, a few moves later: only what differs
  if (bad && bm && !same && reply && !rev.over[i + 1]) {
    const A = later(p, [u, ...reply.pv]), B = later(p, x.best.pv), a = traits(A, us), b = traits(B, us), y = traits(A, R.other(us)), z = traits(B, R.other(us)), rows = [], row1 = (n, f, g, more = 1) => { if (f !== g && more > 0) rows.push([n, String(f), String(g)]); }, gain = P => R.material(P.board, us) - R.material(P.board, R.other(us)), bal = P => { const d = Math.round(gain(P)); return d ? (d > 0 ? '+' : '−') + Math.abs(d) : 'equal'; };
    row1('Position', x.line.mate < 0 ? `mate in ${-x.line.mate}` : HOLD[level(x.line)], x.best.mate > 0 ? `mate in ${x.best.mate}` : HOLD[level(x.best)]); row1('Material', bal(A), bal(B), gain(B) - gain(A)); if (i < 30 && Review.force(p.board) > 40) { row1('Knights and bishops out', `${a.out} : ${y.out}`, `${b.out} : ${z.out}`, b.out - z.out - a.out + y.out); row1('King', a.safe ? 'castled' : 'in the center', b.safe ? 'castled' : 'in the center', b.safe - a.safe); row1('Pawns in the center', `${a.centre.length} : ${y.centre.length}`, `${b.centre.length} : ${z.centre.length}`, b.centre.length - z.centre.length - a.centre.length + y.centre.length); }
    const f = reach(A, us), g = reach(B, us); if (g - f >= 6) row1('Squares for the pieces', f, g); add('table', 'A few moves later', {table: rows, names: [rev.sans[i], bs]});
  }
  const k0 = bad && reasons(rev, i, me)[0], own = {rim: 'development', room: 'development', blocks: 'development', queen: 'development', edge: 'development', centre: 'centre', king: 'king', development: 'development', passed: 'passed', file: 'file'}, topic = say.theme === 'plan' && k0 && own[k0.key] || say.theme, th = THEME[topic]; if (th && c !== 'forced') add('rule', 'Remember', {text: th[2], theme: topic}); return {title: `${rev.sans[i]} ${say.head}`.replace(/!$/, ''), cls: c, parts, you: S.is};
}
// ---- Practice ----
// A small review of one try: p the position, u the move, best the best line there, reply the answer to the try
function tried(p, u, best, reply, before, after) {
  const m = R.fromUci(p, u), q = R.play(p, m), end = R.legal(q).length ? '' : R.inCheck(q) ? 'checkmate' : 'stalemate', line = end === 'checkmate' ? {mate: 1} : reply ? Review.flip(reply) : {cp: 0}; if (line.mate > 0 && !end) line.mate++;
  return {game: {moves: [u]}, pos: [p, q], moves: [m], over: ['', end], looks: [{lines: [best]}, {lines: reply ? [reply] : []}], weights: [{best, line, before, after, loss: before - after}]};
}
const judge = (p, u, best, reply, before, after) => { const rev = tried(p, u, best, reply, before, after); return flaw(rev, 0, p.turn, true).text; };
// What the best move achieves, for the solution of an exercise: "It forces checkmate in 2.", "It wins the queen for a knight.", "It attacks ..."
function gains(p, line, {prev = null, ply = 99} = {}) {
  const m = R.fromUci(p, line.pv[0]); if (!m) return ''; const q = R.play(p, m), d = facts(p, m, {prev, ply}), say = act(d.filter(k => k.theme !== 'sacrifice'), p.turn), a = say ? `It ${say}.` : ''; if (R.inCheck(q) && !R.legal(q).length) return 'It is checkmate!';
  if (line.mate > 0) return clip([line.mate === 2 ? 'It forces checkmate: the next move ends the game.' : `It forces checkmate in ${line.mate}.`, d[0] && d[0].rank > 60 && !d[0].mate ? a : ''], 110);
  const st = tally(p, line.pv.slice(0, 12), p.turn), prize = st.net >= 1 && line.cp > -300 ? cost(st.won, st.lost) : ''; if (prize && !(d[0] && d[0].win && Math.abs(d[0].win - st.net) < 1)) { const k = d.find(k => TRICK.has(k.theme) && !k.kept || k.mate || (k.theme === 'threat' && k.rank >= 60)); return clip([k ? `It ${tell(k, p.turn)} and wins ${prize}.` : `It wins ${prize}.`], 130); }
  return a || 'It keeps your position in the best shape.';
}
const solution = (rev, i) => gains(rev.pos[i], rev.looks[i].lines[0], {prev: rev.moves[i - 1] || null, ply: i});
// ---- The whole game ----
// Moments worth a second look: the last book move, great and tricky moves, and everything that went wrong
const KEY = new Set(['brilliant', 'great', 'tricky', 'mistake', 'miss', 'blunder']);
const isKey = (rev, i) => KEY.has(rev.names[i]) || (rev.names[i] === 'book' && rev.names[i + 1] !== 'book');
// Lessons: at most three things to take away, each with a moment of this game
const CHANCE = {backrank: 'When a king stands behind its own pawns, look for a check on the last rank.', fork: 'Look for moves that attack two things at once.', pin: 'Look for pieces that stand in line with their king or queen.', skewer: 'Look for two of their pieces on one line.', passed: 'Count the moves: can your pawn get there first?'};  // the rule for a missed chance, where it is another one
function lessons(rev, me, {lostOnTime = false} = {}) {
  const groups = new Map(), mine = rev.moves.map((_, i) => i).filter(i => rev.pos[i].turn === me), out = [], weight = i => rev.weights[i].loss * (rev.names[i] === 'inaccuracy' ? 0.5 : 1);
  for (const i of mine) if (Review.BAD.has(rev.names[i])) { const t = trouble(rev, i), g = groups.get(t.theme) || {theme: t.theme, plies: [], weight: 0}; g.plies.push(i); g.weight += weight(i); groups.set(t.theme, g); }
  if (lostOnTime) out.push({theme: 'time', plies: [], weight: 9}); out.push(...[...groups.values()].sort((a, b) => b.weight - a.weight).slice(0, 3 - out.length));
  return out.map(g => {
    const [title, about, rule] = THEME[g.theme]; if (!g.plies.length) return {...g, title, text: about}; const i = g.plies.reduce((a, b) => rev.weights[b].loss > rev.weights[a].loss ? b : a), p = rev.pos[i], f = flaw(rev, i, me);
    return {...g, title, text: `${p.full}${p.turn === 'w' ? '.' : '…'} ${rev.sans[i]}: ${f.text.replace(/\u2060/g, '')} ${f.kind.startsWith('missed') && CHANCE[g.theme] || rule}`};
  });
}
// Skills that a player has shown in a game: [{theme, plies}], one for each kind, with the moves that show it
const SHOWN = new Set(['fork', 'pin', 'skewer', 'discovered', 'mate', 'backrank', 'sacrifice', 'promotion', 'defence', 'free', 'king', 'passed']);
const showed = (rev, me) => { const got = new Map(); rev.moves.forEach((m, i) => { if (rev.pos[i].turn !== me || !['brilliant', 'great', 'best'].includes(rev.names[i])) return; const t = comment(rev, i, me).theme; if (!SHOWN.has(t) || (t === 'free' && (!m.captured || V[low(m.captured)] < 3))) return; if (!got.has(t)) got.set(t, []); got.get(t).push(i); }); return [...got].map(([theme, plies]) => ({theme, plies})); };
// What went well: the best moments of a player
function praise(rev, me) { const i = rev.names.findIndex((c, k) => c === 'brilliant' && rev.pos[k].turn === me), k = i >= 0 ? i : rev.names.findIndex((c, j) => c === 'great' && rev.pos[j].turn === me); return k >= 0 ? k : -1; }
// The sentence at the top of the report. The result may be missing (a pasted game): then the last position decides
function verdict(rev, me, {result, reason} = {}) {
  const end = rev.over[rev.over.length - 1], last = rev.pos[rev.pos.length - 1].turn; if (!['1-0', '0-1', '1/2-1/2'].includes(result)) { result = end === 'checkmate' ? (last === 'w' ? '0-1' : '1-0') : end ? '1/2-1/2' : ''; reason = end; }
  const count = c => { const n = rev.sides[c].counts; return n.mistake + n.miss + n.blunder; }, num = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n);
  if (!me) { const n = count('w') + count('b'), b = rev.sides.w.counts.blunder + rev.sides.b.counts.blunder; return !rev.moves.length ? "Let's look at this position!" : b ? `A game with ${num(b)} blunder${b === 1 ? '' : 's'}. Let's see where it turned!` : n ? `A good fight with ${num(n)} mistake${n === 1 ? '' : 's'}. Let's go through it!` : "A clean game. Let's go through it!"; }
  const won = result === (me === 'w' ? '1-0' : '0-1'), drew = result === '1/2-1/2', side = rev.sides[me], a = side.accuracy ?? 0, b = rev.sides[R.other(me)].accuracy ?? 0, bad = count(me), small = side.counts.inaccuracy, how = {checkmate: ' by checkmate', time: ' on time', resign: ' by resignation'}[reason] || '';
  // The best chance the player had at any point, and the moments that decided the game
  const mine = rev.moves.map((_, i) => i).filter(i => rev.pos[i].turn === me), top = Math.max(0, ...mine.map(i => rev.weights[i].before)), turns = mine.filter(i => rev.weights[i].loss >= 0.2 && ['mistake', 'miss', 'blunder'].includes(rev.names[i])), final = mine.length ? (rev.pos[rev.pos.length - 1].turn === me ? 1 - rev.weights[rev.weights.length - 1].after : rev.weights[mine[mine.length - 1]].after) : 0.5;
  if (!result) return bad ? `${cap(num(bad))} ${bad === 1 ? 'moment' : 'moments'} could have gone better. Let's look at the game!` : "You played this well. Let's go through the game!";
  if (won) return !bad && mine.length < 8 ? `That was quick! You won${how} in ${num(mine.length)} move${mine.length === 1 ? '' : 's'}.` : !bad && a >= 90 ? 'What a game! You played very precisely.' : !bad ? `Well done! You won${how} without a serious mistake.` : bad <= 2 ? `Great job, you won${how}! ${bad === 1 ? 'One moment' : 'Two moments'} could still be better.` : a >= b + 8 ? `You won${how}, and you were the better player. ${cap(num(bad))} moves are worth a second look.` : `You won${how}, but it was a wild game. Let's see where you can do better!`;
  if (drew) return reason === 'stalemate' && top >= 0.8 ? 'Stalemate! You were winning, so let\'s see how to finish such a game.' : top >= 0.8 ? "A draw, but you were winning at some point. Let's find it!" : !bad && a >= 85 ? 'A draw, and a well played one!' : bad ? "A draw with ups and downs. Let's see what you can learn from it!" : 'A fair draw. You made no serious mistake.';
  if (reason === 'time') return final >= 0.65 ? "Oh no, you lost on time in a better position! Let's see where the clock was needed." : bad <= 1 ? 'You lost on time, but you played well. Keep some time for the end!' : "You lost on time. Let's see where the time was needed.";
  if (reason === 'resign' && final >= 0.65) return Math.abs(pawns(rev.weights[rev.weights.length - 1].line)) >= 4 ? 'You resigned, but you were winning! Never give up too early.' : "You resigned, but you were still better! Let's look at it once more.";
  if (reason === 'resign' && final >= 0.4) return 'You resigned, but the game was still about even. Play on next time!';
  if (!bad) return small ? `You lost without a big mistake. ${small === 1 ? 'One small inaccuracy' : 'A few small inaccuracies'} made the difference.` : 'You lost, but you hardly made a mistake. Well played!';
  if (turns.length === 1 && rev.weights[turns[0]].before >= 0.35 && bad <= 2) return `One moment decided this game: move ${rev.pos[turns[0]].full}. Let's look at it!`;
  if (top >= 0.88) return "You were winning at some point. Let's see where the game turned!"; if (a >= 80 && bad <= 2) return 'You lost, but you played a good game overall!'; return "Tough one. Let's see what we can learn from it!";
}
// For the other parts of the app: kind in the few words they know, sub: exactly
const KIND = {answer: 'plan', missedRun: 'missed', recapture: 'missed', letsRun: 'loses'}, why = (rev, i) => { const t = trouble(rev, i); return {...t, kind: KIND[t.kind] || t.kind, sub: t.kind}; };
const none = () => [], empty = () => '';
globalThis.Coach = {FOE, comment, passed, judge: safe(judge, () => 'There is something stronger.'), trouble: why, deeds, settle: safe(settle, () => ({won: [], lost: [], ply: 0, net: 0, steps: []})), price: safe(price, empty), lessons: safe(lessons, none), praise, showed: safe(showed, none), explain: safe(explain, (rev, i) => ({title: 'Why?', cls: rev.names[i], parts: []})), verdict: safe(verdict, () => "Let's go through the game!"), isKey, ideaOf,
  THEME, HEAD, WORD, wins: safe(wins, none), hits: safe(hits, none), through: safe(through, none), solution: safe(solution, empty), gains: safe(gains, empty), flaw, mateLook: safe(mateLook, empty)};
})();
