// Openings: the learning path with its 193 lines, the lines on the board, and the explorer.
(() => {
const R = globalThis.Rules, C = globalThis.Coach, {h, icon, pic, mark, moveText, sentence, spoken, header, sheet, toast, choice, go, goBack, screens, page, section, tile, entry, meter, boardPage, count, outcome, strip, evalBar, BOARDS} = globalThis.UI;
const DAY = 864e5, SPAN = [2, 7, 21, 60], later = ms => new Promise(ok => setTimeout(ok, ms)), sideName = c => c === 'w' ? 'White' : 'Black', any = list => list[Math.floor(Math.random() * list.length)];
// ---- What a book move does, in one sentence. Everything is looked up on the board, nothing is guessed ----
const why = (() => {
const V = R.VALUE, WORD = C.WORD, low = x => (x || '-').toLowerCase(), at = R.nameOf, pass = p => ({...p, turn: R.other(p.turn), ep: -1});
const CENTER = [27, 28, 35, 36], WIDE = [26, 27, 28, 29, 34, 35, 36, 37], HOME = {w: 0, b: 56};
// All that can be said about a move, the most important first: [{w: weight, kind, text}]; the text follows "It …"
function points(p, m, prev = null, name = '') {
  const q = R.play(p, m), us = p.turn, them = R.other(us), t = low(m.piece), up = us === 'w' ? 8 : -8, s = m.to, out = [], used = new Set(), check = R.inCheck(q);
  const say = (w, kind, text, ...also) => { if (used.has(kind)) return; for (const k of [kind, ...also]) used.add(k); out.push({w, kind, text}); };
  const mine = k => R.colourOf(q.board[k]) === us, foe = k => R.colourOf(q.board[k]) === them, pawn = (b, k) => low(b[k] || '-') === 'p', next = check ? [] : R.legal(pass(q)), answers = R.legal(q), lost = C.wins(q).some(x => x.m.to === s);
  const kill = next.find(x => { const r = R.play(pass(q), x); return R.inCheck(r) && !R.legal(r).length; }); if (kill) say(94, 'mate', `threatens checkmate with ${R.san(pass(q), kill)}`, 'attack', 'f7');
  for (const d of C.deeds(p, m, {prev, ply: 99})) {
    if (d.theme === 'free') { if (low(m.captured) === 'p') say(76, 'take', `takes the pawn on ${at(m.kind === 'ep' ? s - up : s)}`); else say(92, 'take', /nobody/.test(d.text) ? d.text : `takes the ${WORD[low(m.captured)]} on ${at(s)}`); }
    else if (d.theme === 'threat' || d.theme === 'discovered' || d.theme === 'development') continue;
    else if (d.theme === 'sacrifice') say(82, 'gift', m.captured ? `gives up the ${WORD[t]} for the ${WORD[low(m.captured)]}` : `offers the ${WORD[t]}`, 'take');
    else if (d.theme === 'recapture') say(83, 'take', d.text);
    else if (d.theme === 'trade') say(78, 'take', d.text);
    else if (d.theme === 'defence') { const k = /^protects .* on (\w\d)$/.exec(d.text)?.[1], z = k && R.squareOf(k), block = k && !R.attacksFrom(q.board, s).includes(z) && R.attackers(q.board, z, them).length < R.attackers(p.board, z, them).length; if (check && k && !R.attacksFrom(q.board, s).includes(z)) say(80, 'defence', `gives check, so there is no time to take the ${WORD[low(q.board[z])]} on ${k}`, 'support', 'check'); else say(80, 'defence', block ? d.text.replace('protects', 'shields') : t === 'n' && CENTER.includes(s) ? d.text.replace('to safety', 'to safety in the center') : d.text, ...(k ? ['support'] : ['back', 'center'])); }
    else if (d.theme === 'king') say(88, 'king', s > m.from ? d.text : 'brings the king to safety and the rook to the d-file', 'rooks');
    else if (d.theme === 'fork') { const [a, b] = C.hits(q, s); a.t === 'k' ? say(90, 'fork', `gives check and attacks the ${WORD[b.t]} on ${at(b.s)} at the same time`, 'attack', 'check') : say(90, 'fork', `attacks the ${WORD[a.t]} on ${at(a.s)} and the ${WORD[b.t]} on ${at(b.s)} at the same time`, 'attack'); }
    else if (['mate', 'promotion', 'pin', 'skewer', 'check', 'file'].includes(d.theme)) say({mate: 100, promotion: 95, pin: 85, skewer: 85, check: 70, file: 50}[d.theme], d.theme, d.text, ...(['pin', 'skewer'].includes(d.theme) ? ['attack'] : []));
  }
  if (m.captured && !used.has('take')) { const g = R.exchange(p, m); say(77, 'take', low(m.captured) === t && g === 0 ? `trades ${WORD[t]}s on ${at(s)}` : g < 0 ? `gives up the ${WORD[t]} for the ${WORD[low(m.captured)]}` : `takes the ${WORD[low(m.captured)]} on ${at(m.kind === 'ep' ? s - up : s)}`); }
  const from = m.from - HOME[us], fresh1 = !m.captured && ((t === 'n' && [1, 6].includes(from)) || (t === 'b' && [2, 5].includes(from))); if (fresh1) {
    const e = us === 'w' ? 12 : 52, side = [[29, 38], [37, 30]][us === 'w' ? 0 : 1];
    if (t === 'b' && [1, 6].includes(s & 7) && s >> 3 === (us === 'w' ? 1 : 6)) say(52, 'develop', 'develops the bishop to the long diagonal', 'long'); else if (t === 'b' && from === 2 && side.includes(s) && pawn(p.board, e) && mine(e)) say(51, 'develop', `develops the bishop before the pawn on ${at(e)} can shut it in`); else say(40, 'develop', `develops the ${WORD[t]}${t === 'n' && [2, 5].includes(s & 7) && s >> 3 === (us === 'w' ? 2 : 5) ? ' toward the center' : ''}`);
  }
  const hit = R.attacksFrom(q.board, s).filter(k => foe(k) && low(q.board[k]) !== 'k'), had = R.attacksFrom(p.board, m.from), fresh = hit.filter(k => !had.includes(k));
  // Attacks
  const wins = next.filter(x => x.from === s && x.captured && low(x.captured) !== 'k' && R.exchange(pass(q), x) >= 1).sort((a, b) => V[low(b.captured)] - V[low(a.captured)]);
  if (!lost || t === 'p') { const w = wins.find(x => fresh.includes(x.to)); if (w) say(low(w.captured) === 'p' ? 65 : 79, 'attack', `attacks the ${WORD[low(w.captured)]} on ${at(w.to)}`); }
  const centre = fresh.filter(k => pawn(q.board, k) && WIDE.includes(k)); const even = t === 'p' && m.captured && answers.some(x => x.to === s && R.exchange(q, x) >= 0); if (t === 'p' && centre.length && !even) say(66, 'attack', `challenges the pawn on ${at(centre[0])}`);
  if ('nb'.includes(t)) for (const k of fresh) if (low(q.board[k]) === 'n') { const g = R.attacksFrom(q.board, k).find(x => CENTER.includes(x) && pawn(q.board, x) && foe(x) && R.attackers(q.board, x, us).length); if (g !== undefined) say(67, 'attack', `attacks the knight that protects ${at(g)}`); }
  const pair = 'nb'.includes(t) && !lost ? fresh.find(k => 'nb'.includes(low(q.board[k])) && next.some(x => x.from === s && x.to === k)) : undefined; if (pair !== undefined) say(57, 'attack', `attacks the ${WORD[low(q.board[pair])]} on ${at(pair)}`);
  const more = 'qr'.includes(t) && !lost ? fresh.find(k => 'nbrq'.includes(low(q.board[k])) && R.attackers(q.board, k, us).length > 1) : undefined; if (more !== undefined) say(56, 'attack', `puts more pressure on the ${WORD[low(q.board[more])]} on ${at(more)}`);
  const other = t === 'p' && !centre.length && !even ? fresh.find(k => pawn(q.board, k)) : undefined; if (other !== undefined) say(54, 'attack', `challenges the pawn on ${at(other)}`);
  if (t !== 'p' && centre.length) say(48, 'attack', `puts pressure on the pawn on ${at(centre[0])}`);
  // The weakest point beside the king
  const weak = us === 'w' ? 53 : 13, king = us === 'w' ? 60 : 4; if (q.board[king] === (us === 'w' ? 'k' : 'K') && 'bqn'.includes(t) && pawn(q.board, weak) && foe(weak) && fresh.includes(weak) && R.attackers(q.board, weak, them).every(k => k === king)) say(65.5, 'f7', `aims at ${at(weak)}, which only the king protects`);
  if (!check) for (const [flag, x] of [['k', [5, 6]], ['q', [3, 2]]]) if (q.castle.includes(them === 'w' ? flag.toUpperCase() : flag) && t !== 'p' && !lost) { const now = R.attacksFrom(q.board, s), k = x.map(y => HOME[them] + y).find(y => now.includes(y) && !had.includes(y) && !R.attackers(p.board, y, us).length); if (k !== undefined && (flag === 'k' ? [5, 6] : [1, 2, 3]).filter(y => q.board[HOME[them] + y]).length < 2) say(62, 'nocastle', `keeps ${them === 'w' ? 'White' : 'Black'} from castling ${flag === 'k' ? 'kingside' : 'queenside'} for now`); }
  // Pins that end
  const pins = (b, c) => { const l = []; for (let k = 0; k < 64; k++) if (b.board[k] && R.colourOf(b.board[k]) === c && 'brq'.includes(low(b.board[k]))) for (const x of C.through(b, k)) if (x.kind === 'pin') l.push(x.a); return l; }, now = pins(q, them), freed = pins(p, them).find(k => !now.includes(k) && q.board[k] === p.board[k]); if (freed !== undefined) say(63, 'unpin', `ends the pin on the ${WORD[low(p.board[freed])]} on ${at(freed)}`);
  // Support for the own pawns in the center
  const prop = R.attacksFrom(q.board, s).filter(k => mine(k) && !had.includes(k) && pawn(q.board, k) && WIDE.includes(k)), need = prop.find(k => R.attackers(q.board, k, them).length); if (!m.captured) { if (need !== undefined) say(60, 'support', `protects the pawn on ${at(need)}`); else if (prop.length) say(43, 'support', `supports the pawn on ${at(prop[0])}`); }
  if (t === 'p') {
    const sees = R.attacksFrom(q.board, s), watch = sees.filter(k => !R.attackers(p.board, k, us).some(x => pawn(p.board, x))), can = sees.filter(k => !q.board[k] && next.some(x => x.to === k && low(x.piece) === 'p' && !x.captured && !CENTER.includes(x.from) && x.from !== s)), push = can.find(k => CENTER.includes(k)) ?? ((s & 7) === 0 ? can.find(k => [24, 32].includes(k - 1)) : undefined);
    if (!m.captured) {
      if (!CENTER.includes(s) && WIDE.includes(s) && m.kind === 'double') { const k = sees.find(x => CENTER.includes(x) && !q.board[x]); if (k !== undefined) say(62, 'watch', `controls the center square ${at(k)}`, 'push'); }
      if (push !== undefined) say(CENTER.includes(push) ? 61 : 46, 'push', `prepares the pawn move to ${at(push)}`);
      for (const b of us === 'w' ? [2, 5] : [58, 61]) if (low(q.board[b] || '-') === 'b' && mine(b)) { const long = b + (b % 8 === 2 ? -1 : 1) + up, a = R.attacksFrom(p.board, b).filter(k => !p.board[k]).length, z = R.attacksFrom(q.board, b).filter(k => !q.board[k]); if (m.from === long) say(47, 'room', `makes room for the bishop on ${at(long)}`); else if (!a && z.length) say(42, 'room', `opens the way for the bishop on ${at(b)}`); }
      for (let b = 0; b < 64; b++) if (mine(b) && low(q.board[b]) === 'b' && b >> 3 !== HOME[us] >> 3 && R.attacksFrom(q.board, b).includes(m.from) && !q.board[m.from]) say(47, 'room', `gives the bishop on ${at(b)} a way back to ${at(m.from)}`);
      const off = watch.filter(k => !q.board[k] && k !== push).map(k => [k, answers.filter(x => x.to === k && 'nb'.includes(low(x.piece)))]).filter(x => x[1].length); if (off.length && m.kind !== 'double') { const [k, l] = off[0], kinds = [...new Set(l.map(x => low(x.piece)))]; say(44, 'off', `keeps ${kinds.length === 1 ? `the ${WORD[kinds[0]]}` : 'pieces'} off ${at(k)}`); }
      if (!CENTER.includes(s) && WIDE.includes(s)) { const k = sees.find(x => CENTER.includes(x) && !q.board[x]); if (k !== undefined) say(45, 'watch', `controls the center square ${at(k)}`); }
      const hold = watch.find(k => (s & 7) === 0 && [25, 33].includes(k) && answers.some(x => x.to === k && low(x.piece) === 'p' && !x.captured)); if (hold !== undefined) say(47, 'watch', `holds back the pawn move to ${at(hold)}`);
      const run = next.find(x => x.from === s && x.to === s + up && !x.captured), far = run && [0, 1, 6, 7].includes(s & 7) && !lost ? R.play(pass(q), run) : null, chase = far && !R.legal(far).some(x => x.to === run.to && R.exchange(far, x) > 0) ? R.attacksFrom(far.board, run.to).find(k => foe(k) && 'nbrq'.includes(low(q.board[k])) && !sees.includes(k)) : undefined; if (chase !== undefined) say(49, 'chase', `prepares to chase the ${WORD[low(q.board[chase])]} on ${at(chase)} with ${at(run.to)}`);
      const hop = watch.find(k => !q.board[k] && k !== push && next.some(x => x.to === k && low(x.piece) === 'n') && k >> 3 === (us === 'w' ? 4 : 3)); if (hop !== undefined) say(36, 'hop', `supports a knight on ${at(hop)}`);
      if (CENTER.includes(s)) say(43, 'center', 'takes space in the center'); else if (m.kind === 'double' && [0, 1, 2, 6, 7].includes(s & 7)) say(30, 'space', `gains space on the ${(s & 7) < 3 ? 'queenside' : 'kingside'}`);
      if (lost && /gambit/i.test(name)) say(68, 'gift', 'offers a pawn');
    }
    const f = m.from & 7, file = [0, 1, 2, 3, 4, 5, 6, 7].map(r => r * 8 + f); if (m.captured && !file.some(k => pawn(q.board, k))) say(39, 'open', `opens the ${'abcdefgh'[f]}-file`); else if (m.captured && !file.some(k => pawn(q.board, k) && mine(k))) { const rook = file.find(k => low(q.board[k] || '-') === 'r' && mine(k)); if (rook !== undefined && R.attacksFrom(q.board, rook).filter(k => (k & 7) === f && !q.board[k]).length > 2) say(45, 'open', `opens the ${'abcdefgh'[f]}-file for the rook`); }
  }
  if (t === 'b' && [1, 6].includes(s & 7) && s >> 3 === (us === 'w' ? 1 : 6)) say(52, 'long', 'puts the bishop on the long diagonal');
  if (t === 'n') { const l = R.attacksFrom(q.board, s).filter(k => CENTER.includes(k) && !(mine(k) && pawn(q.board, k))); if (l.length) say(37, 'watch', `watches the center square${l.length > 1 ? 's' : ''} ${l.sort((a, b) => (a & 7) - (b & 7)).map(at).join(' and ')}`); }
  if (t === 'n' && CENTER.includes(s) && !m.captured) say(41, 'center', 'brings the knight to the center');
  // Castling becomes possible
  for (const x of [1, -1]) if (m.kind !== 'castle' && next.some(k => k.kind === 'castle' && Math.sign(k.to - k.from) === x) && (x > 0 ? [5, 6] : [1, 2, 3]).some(k => p.board[HOME[us] + k])) say(39, 'way', `clears the way for castling${x < 0 ? ' queenside' : ''}`);
  // Trades offered
  const same = t !== 'p' && !m.captured && !check && answers.find(x => x.to === s && low(x.piece) === t && R.exchange(q, x) === 0); if (same) say(55, 'offer', `offers to trade ${WORD[t]}s`);
  // A piece that a pawn or a knight could have bothered steps back, or avoids a trade
  const deep = k => Math.abs((k >> 3) - (HOME[us] >> 3)), idle = pass(p); if ('nbrq'.includes(t) && !m.captured && !R.inCheck(p)) {
    const threat = R.legal(idle).find(x => { if (x.captured || !'pn'.includes(low(x.piece)) || (low(x.piece) === 'n' && t === 'n')) return false; const r = R.play(idle, x); if (!R.attacksFrom(r.board, x.to).includes(m.from) || R.legal(r).some(k => k.to === x.to && R.exchange(r, k) > 0)) return false; const y = answers.find(k => k.from === x.from && k.to === x.to); return y && !R.attacksFrom(R.play(q, y).board, y.to).includes(s); });
    if (deep(m.from) > 0 && deep(s) < deep(m.from) && threat) say(58, 'back', `steps back before ${C.FOE}${R.san(q, answers.find(k => k.from === threat.from && k.to === threat.to))} can hit it`);
    const swap = deep(m.from) > 0 && R.legal(idle).find(x => x.to === m.from && x.captured && 'nb'.includes(low(x.piece)) && 'nb'.includes(t) && R.exchange(idle, x) === 0); if (swap && !answers.some(x => x.to === s && 'nbp'.includes(low(x.piece)))) say(56, 'back', `avoids the trade for the ${WORD[low(swap.piece)]} on ${at(swap.from)}`);
  }
  if (m.kind !== 'castle' && !check) for (let k = 0; k < 64; k++) if (mine(k) && 'rbq'.includes(low(q.board[k])) && k !== s) { const old = R.attacksFrom(p.board, k); if (!old.includes(m.from)) continue; const x = next.find(y => y.from === k && y.captured && !old.includes(y.to) && R.exchange(pass(q), y) >= (V[low(y.captured)] >= V[low(q.board[k])] ? 0 : 1)); if (x) say(m.captured ? 60 : 74, 'open', `opens the line for the ${WORD[low(q.board[k])]} on ${at(k)} to attack the ${WORD[low(x.captured)]} on ${at(x.to)}`); }
  for (let k = 0; k < 64; k++) if (mine(k) && 'rbq'.includes(low(q.board[k])) && k !== s && m.kind !== 'castle' && !m.captured) { const old = R.attacksFrom(p.board, k); if (!old.includes(m.from)) continue; const x = R.attacksFrom(q.board, k).find(y => !old.includes(y) && mine(y) && y !== s && pawn(q.board, y) && WIDE.includes(y)); if (x !== undefined) say(42, 'support', `lets the ${WORD[low(q.board[k])]} on ${at(k)} support the pawn on ${at(x)}`); }
  if (t === 'q' && !m.captured) { const f = s & 7, pawns = c => [1, 2, 3, 4, 5, 6].some(r => pawn(q.board, r * 8 + f) && R.colourOf(q.board[r * 8 + f]) === c), k = R.attacksFrom(q.board, s).find(x => CENTER.includes(x) && !q.board[x]); if (f !== (m.from & 7) && !pawns(us)) say(44, 'file', `puts the queen on ${pawns(them) ? 'the half-open' : 'the open'} ${'abcdefgh'[f]}-file`); if (k !== undefined) say(41, 'watch', `watches the center square ${at(k)}`); }
  if (t === 'r' && !m.captured && (s & 7) !== (m.from & 7)) say(20, 'file', `puts the rook on the ${'abcdefgh'[s & 7]}-file`);
  if (t === 'q') for (const d of [4, 5, 6, 7]) { const k = R.RAYS[s][d].find(x => q.board[x]); if (k !== undefined && low(q.board[k]) === 'b' && mine(k)) say(49, 'line', `lines up with the bishop on ${at(k)}`); }
  if ('rn'.includes(t) && [0, 7].includes(m.from >> 3)) for (let b = 0; b < 64; b++) if (mine(b) && b !== s && low(q.board[b]) === 'b' && b >> 3 !== HOME[us] >> 3 && R.attacksFrom(q.board, b).includes(m.from)) say(36, 'room', `gives the bishop on ${at(b)} a way back to ${at(m.from)}`);
  const rooks = b => { const r = [0, 1, 2, 3, 4, 5, 6, 7].map(k => HOME[us] + k).filter(k => low(b[k] || '-') === 'r' && R.colourOf(b[k]) === us); return r.length === 2 && !b.slice(r[0] + 1, r[1]).some(Boolean); }; if (rooks(q.board) && !rooks(p.board)) say(38, 'rooks', 'connects the rooks');
  return out.filter(x => x.text).sort((a, b) => b.w - a.w);
}
const ORDER = {take: 0, develop: 1, center: 2, defence: 3, check: 8, f7: 9};  // which half of the sentence comes first
return (p, m, prev, name) => {
  const l = points(p, m, prev, name); if (!l.length) return ''; const a = l[0], named = t => t.match(/\b[a-h][1-8]\b/g) || [], fork = /^gives check and attacks/.test(a.text); if (a.w >= 94 || a.kind === 'king') return `It ${a.text}.`;
  const b = l.slice(1).find(x => x.w >= 37 && a.text.length + x.text.length < 88 && (!fork || x.kind === 'take') && !named(x.text).some(k => named(a.text).includes(k))); if (!b) return `It ${a.text}.`;
  const [x, y] = (ORDER[b.kind] ?? 5) < (ORDER[a.kind] ?? 5) ? [b, a] : [a, b]; return `It ${y.kind === 'watch' ? x.text.replace(' toward the center', '') : x.text}${fork ? ',' : ' and'} ${y.text}.`.replace(fork ? /$^/ : ' at the same time', '');
}
})();
// ---- The lines, and what the player knows of them ----
// lines.json: openings [{id, name, eco, side (the side the player learns), group, desc, ply (the move number at which the opening shows its face), lines}], lines [{key, name, moves, note, rank (place on the
// learning path), eco, cp (the engine's verdict at the end, for White), say {move number: sentence}, slips [[move number, a weak move of the opponent, [the good answers], what the first of them wins, or "=" and the whole sentence for it]]}]
const TIERS = [[25, 'Start Here', 'The most important lines. Learn these first.'], [60, 'Very Common', 'You will meet these again and again.'], [110, 'Common', 'They come up often enough to know them.'], [160, 'Good to Know', 'For when the first lines feel easy.'], [999, 'Rare & Surprise Weapons', 'Not seen every day, and fun to play.']];
const GROUPS = [['all', 'All'], ['w', 'White'], ['e4', 'Black vs 1.e4'], ['d4', 'Black vs 1.d4'], ['fl', 'Black vs Others']];
let all = null, path = [], loading = null, said = null, places = null; const openings = new Map(), lines = new Map(), tracks = new Map();
const load = () => all ? Promise.resolve(all) : loading ||= fetch('lines.json').then(r => r.ok ? r.json() : Promise.reject(new Error('lines.json: ' + r.status))).then(l => { for (const o of l) { openings.set(o.id, o); for (const x of o.lines) { x.of = o; lines.set(x.key, x); } } path = [...lines.values()].sort((a, b) => a.rank - b.rank); said = places = null; all = l; setTimeout(() => Store.changed()); return l; }).catch(e => { loading = null; throw e; });
// The moves and positions of a line, worked out when they are needed
function track(l) {
  let t = tracks.get(l.key), sans = null; if (t) return t; const us = l.moves.split(' '), pos = [R.fromFen(R.START)], ms = []; for (const u of us) { const p = pos[ms.length], m = R.fromUci(p, u); ms.push(m); pos.push(R.play(p, m)); }
  tracks.set(l.key, t = {us, ms, pos, get sans() { return sans ||= ms.map((m, i) => R.san(pos[i], m)); }}); return t;
}
const short = l => l.name.replace(/ \(Main Line\)$/, ''), flat = l => short(l) === 'Main Line' ? '' : short(l), title = l => !flat(l) ? l.of.name : l.of.name + (/:/.test(l.of.name + flat(l)) ? ', ' : ': ') + flat(l);
const box = () => Store.part('openings'), rowOf = l => box().line?.[l.key] || {}, tonight = () => new Date().setHours(24, 0, 0, 0), isDue = l => { const r = rowOf(l); return !!r.done && (r.due || 0) < tonight(); }, known = l => { const r = rowOf(l); return !!(r.done || r.runs || r.seen); };
const mineAt = (l, i) => (i % 2 === 0) === (l.of.side === 'w'), weak = () => path.flatMap(l => (rowOf(l).miss || []).filter(i => mineAt(l, i) && i < track(l).ms.length).map(i => [l.key, i]));
// The line to go on with: the last one until it is learned, then the first open one on the path, of the kind the player has chosen
function upNext(not = null) { const last = lines.get(box().last), g = box().group || 'all', open = path.filter(l => !rowOf(l).done && l !== not); return last && last !== not && !rowOf(last).done ? last : open.find(l => g === 'all' || l.of.group === g) || open[0] || null; }
function summary() {
  const rows = Object.values(box().line || {}), l = all && upNext(), done = all ? path.filter(x => rowOf(x).done) : rows.filter(r => r?.done), due = all ? done.filter(isDue) : done.filter(r => (r.due || 0) < tonight());
  return {next: l ? {key: l.key, name: title(l), opening: l.of.name, line: short(l)} : all ? null : {key: box().last || 'italian:0', name: box().last ? 'Your next line' : 'Italian Game: Giuoco Pianissimo', opening: 'Italian Game', line: 'Giuoco Pianissimo'}, learned: done.length, started: all ? path.filter(x => !rowOf(x).done && known(x)).length : rows.length - done.length, total: all ? path.length : 193, due: due.length};
}
// A run is over. Three clean ones in a row, and the line is learned; learned lines come back after 2, 7, 21 and 60 days. A mistake brings a learned line back at once.
// other: the player has only taken another good move somewhere. That is no mistake, but no clean run, either.
function finish(l, {clean, help = false, missed = [], other = []}) {
  const r = (box().line ||= {})[l.key] ||= {}, t = Date.now(), had = !!r.done; r.runs = (r.runs || 0) + 1; r.seen = 2; r.at = t;
  if (!help && clean && other.length) { if (had && (r.due || 0) < tonight()) r.due = t + SPAN[Math.max(0, r.step ?? 0)] * DAY; }
  else if (!help && clean) { delete r.miss; if (!had) { r.clean = Math.min(3, (r.clean || 0) + 1); if (r.clean === 3) Object.assign(r, {done: true, step: 0, due: t + SPAN[0] * DAY}); } else if ((r.due || 0) < tonight()) { r.step = Math.min(SPAN.length - 1, (r.step ?? 0) + 1); r.due = t + SPAN[r.step] * DAY; } }
  else if (!help) { r.miss = [...new Set([...(r.miss || []), ...missed])].slice(-6); if (had) Object.assign(r, {step: -1, due: t}); else r.clean = 0; }
  Store.savePart('openings'); Store.active('opening'); return !had && !!r.done;
}
// Remembers or forgets a move that was not known (the caller saves)
function noted(l, i, right) { const r = (box().line ||= {})[l.key] ||= {}; r.at = Date.now(); r.miss = (r.miss || []).filter(x => x !== i); if (!right) r.miss = [...r.miss, i].slice(-6); if (!r.miss.length) delete r.miss; }
// Which lines go through a position: [line, number of moves until there]. survey() prepares the list in small steps, so that nothing stutters.
const enter = (map, l) => track(l).pos.forEach((q, i) => { const k = R.keyOf(q); (map.get(k) || map.set(k, []).get(k)).push([l, i]); });
async function survey() { const m = new Map(), list = path; for (let i = 0; i < list.length && !places; i++) { enter(m, list[i]); if (i % 8 === 7) await later(0); } if (list === path) places ||= m; }
function through(p) {
  if (!places) { places = new Map(); for (const l of path) enter(places, l); }
  const seen = new Set(); return (places.get(R.keyOf(p)) || []).filter(([l]) => !seen.has(l) && seen.add(l));
}
// ---- Words ----
// The color of a move in a sentence follows from its number: "5.c3" is White's, "4...Bxb4" is Black's, and so is the second move in "5.c3 Nf6". In the notes of lines.json, moves without a number or dots are White's (white = true)
const SAN = '(?:[NBRQK][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8](?:=[NBRQ])?|O-O(?:-O)?)[+#]?', NUMBERED = new RegExp(`(\\d+\\.(?!\\.)|\\d*\\.\\.\\.)( ?)(${SAN})(?: (?=${SAN}))?`, 'g');
const prose = (text, white) => sentence(text.replace(NUMBERED, (all, no, gap, san) => { const w = !no.includes('...'), sign = c => c === white ? '' : C.FOE; return no + gap + sign(w) + san + (all.endsWith(' ') ? ' ' + sign(!w) : ''); }), white);
// One sentence for a move: a hand-written one from lines.json, or what the board says
function tell(p, m, prev) { if (!said) { said = new Map(); for (const l of path) for (const [i, text] of Object.entries(l.say || {})) said.set(R.keyOf(track(l).pos[i]) + track(l).us[i], text); } return said.get(R.keyOf(p) + R.uci(m)) || why(p, m, prev, Review.bookAt(R.play(p, m))?.name || '') || 'A known move in this opening.'; }
// The part of the opening's name that is new after move i of a line
function fresh(t, i) {
  const name = Review.bookAt(t.pos[i + 1])?.name; if (!name) return ''; let had = ''; for (let k = i; k > 0 && !had; k--) had = Review.bookAt(t.pos[k])?.name || ''; if (name === had) return '';
  const parts = name.split(/: |, /), old = new Set(had.split(/: |, /)), last = parts.filter(x => !old.has(x)).at(-1) || ''; return !last || /^(Main Line|Normal Variation)$/.test(last) ? '' : last.includes(' ') || last === parts[0] ? last : `${parts[0]}: ${last}`;
}
// The verdict of the engine at the end of a line, in words
const verdict = l => { if (l.cp === undefined) return ''; const n = Math.abs(l.cp), who = l.cp > 0 ? 'White' : 'Black'; return `After this line ${n < 45 ? 'the game is about equal' : `${who} is ${n < 100 ? 'a little' : n < 200 ? 'clearly' : 'much'} better`}.`; };
const numbered = (t, i) => `${t.pos[i].full}${t.pos[i].turn === 'w' ? '.' : '...'}${t.sans[i]}`, score = (t, n) => t.sans.slice(0, n).flatMap((s, i) => [i ? ' ' : '', h('span', {class: 'whole'}, t.pos[i].turn === 'w' && `${t.pos[i].full}.`, moveText(s, t.pos[i].turn === 'w'))]);
const soon = at => { const day = x => new Date(x).setHours(0, 0, 0, 0), d = Math.max(1, Math.round((day(at) - day(Date.now())) / DAY)); return d === 1 ? 'tomorrow' : `in ${d} days`; };
// ---- Pictures ----
// A board as one picture. In long lists it is only drawn when it comes near the screen: until then there is an empty board.
const shapes = Object.fromEntries(Object.entries(Pieces.svg).map(([k, s]) => [k, s.replace(/^<svg[^>]*>/, `<symbol id="${k}" viewBox="0 0 100 100">`).replace(/<\/svg>\s*$/, '</symbol>')])), DARK = Array.from({length: 32}, (_, i) => `M${(i % 4) * 2 + (i >> 2 & 1 ? 0 : 1)} ${i >> 2}h1v1h-1z`).join('');
let eye = null; const colours = () => (BOARDS[Store.get('board')] || BOARDS.green).slice(1, 3), looker = root => new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { x.target.src = x.target.draw(); x.target.draw = null; eye?.unobserve(x.target); } }, {root, rootMargin: '500px 0px'});
function photo(make, now) { const [light, dark] = colours(), e = h('img', {class: 'op-photo', alt: '', draggable: 'false', decoding: 'async', style: `--l:${light};--d:${dark}`}); if (now || !eye) e.src = drawn(...make()); else { e.draw = () => drawn(...make()); eye.observe(e); } return e; }
function drawn(p, {flip = false, last = null} = {}) {
  const [light, dark] = colours(), xy = s => flip ? `x="${7 - (s & 7)}" y="${s >> 3}"` : `x="${s & 7}" y="${7 - (s >> 3)}"`, kinds = new Set(); let men = '';
  p.board.forEach((pc, s) => { if (!pc) return; const k = (pc < 'a' ? 'w' : 'b') + pc.toLowerCase(); kinds.add(k); men += `<use href="#${k}" ${xy(s)} width="1" height="1"/>`; });
  return Icons.uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><defs>${[...kinds].map(k => shapes[k]).join('')}</defs><path fill="${light}" d="M0 0h8v8H0z"/><path fill="${dark}" d="${DARK}"/>${(last ? [last.from, last.to] : []).map(s => `<rect ${xy(s)} width="1" height="1" fill="#ff3" fill-opacity=".5"/>`).join('')}${men}</svg>`);
}
const lastPhoto = (l, now) => photo(() => [track(l).pos.at(-1), {flip: l.of.side === 'b'}], now), face = (o, now) => photo(() => { const t = track(o.lines[0]), n = Math.min(o.ply || 4, t.ms.length); return [t.pos[n], {flip: o.side === 'b', last: t.ms[n - 1]}]; }, now);
const pips = (r, cls = '') => { const n = r.done ? 3 : r.clean || 0; return h('span', {class: 'op-pips ' + cls, role: 'img', 'aria-label': `${n} of 3 clean runs`}, [0, 1, 2].map(i => h('i', {class: i < n ? 'on' : ''}))); };
const disc = c => h('i', {class: 'op-side ' + c, role: 'img', 'aria-label': 'You play ' + sideName(c)});
// ---- The pages under Learn ----
// A page with the tab bar that draws itself when the lines are there, and again when another device has brought something new
function shell(root, args, opts, draw) {
  const body = page(root, {tab: 'learn', back: true, ...opts}); let gone = false, seen = 0;
  const mine = eye = looker(body.view), show = () => { seen = box().at; draw(body); }, renew = () => { if (quiet) seen = box().at; if (gone || !all || box().at === seen || body.contains(document.activeElement?.closest?.('input'))) return; const top = body.view.scrollTop; show(); body.view.scrollTop = top; };
  const start = () => { body.replaceChildren(h('p', {class: 'note op-wait'}, 'Loading the openings…')); load().then(() => { if (gone) return; show(); body.view.scrollTop = args.top || 0; }).catch(e => { if (gone) return; console.warn(e); body.replaceChildren(h('p', {class: 'note op-wait'}, 'The openings could not be loaded. ' + UI.LOST), h('button', {class: 'plain', onclick: start}, icon('retry'), 'Try Again')); }); };
  if (all) { show(); body.view.scrollTop = args.top || 0; } else start(); Store.watchers.add(renew); return () => { gone = true; args.top = Math.round(body.view.scrollTop); Store.watchers.delete(renew); mine.disconnect(); if (eye === mine) eye = null; };
}
// Left and right on a keyboard go through the moves, also after a click on the board; its own cursor starts with up or down
const arrows = (board, back, next) => { const f = e => { const go1 = {ArrowLeft: back, ArrowRight: next}[e.key]; if (!go1 || board.cursor >= 0 || e.target.closest?.('input, textarea, dialog')) return; e.preventDefault(); e.stopPropagation(); go1(); }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); };
let quiet = false;  // the page itself has changed something and draws it on its own
const save = change => { Object.assign(box(), change); quiet = true; try { Store.savePart('openings'); } finally { quiet = false; } }, open = (l, within) => go('line', {key: l.key, ...(within ? {within: true} : {})}), centre = box => { const b = box.querySelector('[aria-pressed=true]'); if (b) box.scrollLeft = b.offsetLeft - box.offsetLeft - (box.clientWidth - b.offsetWidth) / 2; return box; };
// A line as a row; within: Next Line stays in this opening. n: its number on the path or in its opening ('' in other lists); inside: the name of the opening is known already
function row(l, {n = '', next = false, inside = false} = {}) {
  const r = rowOf(l), state = r.done ? isDue(l) ? 'due' : 'done' : known(l) ? 'going' : 'new', side = l.of.side;
  return h('button', {class: `op-row ${state}${next ? ' next' : ''}${n ? '' : ' bare'}`, onclick: () => open(l, inside)}, (n || state === 'done') && h('span', {class: 'op-num', role: 'img', 'aria-label': {due: 'To repeat', done: 'Learned', going: 'Started', new: 'New'}[state]}, state === 'done' ? icon('check') : state === 'due' ? icon('retry') : n), lastPhoto(l),
    h('span', {class: 'mid'}, h('b', {}, inside ? short(l) : l.of.name), inside ? h('small', {class: 'op-note'}, prose(l.note, true)) : h('small', {}, disc(side), h('span', {}, short(l)))), state === 'due' ? h('span', {class: 'tag op-due'}, 'Due') : state === 'done' ? h('small', {class: 'op-soon'}, soon(r.due)) : state === 'going' ? pips(r) : icon('right', 'op-go'));
}
screens.openings = (root, args = {}) => args.opening ? about(root, args) : args.all ? library(root, args) : home(root, args);
function home(root, args) {
  return shell(root, args, {title: 'Openings', right: [['search', 'Search openings', () => go('openings', {all: true, find: true})]]}, body => {
    const s = summary(), l = upNext(), holes = weak(), begun = l && known(l), first = l ? TIERS.findIndex(x => l.rank < x[0]) : 0, list = h('div', {class: 'op-path'}); args.open ||= [first];
    const next = l && h('div', {class: 'op-next'}, h('button', {class: 'op-next-board', 'aria-label': `${begun ? 'Continue' : 'Start'} ${title(l)}`, onclick: () => open(l)}, lastPhoto(l, true)), h('div', {class: 'mid'}, h('span', {class: 'tag'}, begun ? 'Continue' : s.learned + s.started ? 'Up Next' : 'Start Here'), h('h3', {}, l.of.name), h('p', {}, disc(l.of.side), short(l)), begun ? pips(rowOf(l)) : h('small', {}, `You play ${sideName(l.of.side)}`), h('button', {class: 'go small', onclick: () => open(l)}, begun ? 'Continue' : 'Start')));
    const draw = () => { const g = box().group || 'all', mine = path.filter(x => g === 'all' || x.of.group === g); let from = 0; list.replaceChildren(...TIERS.map(([to, name, note], i) => { const here = mine.filter(x => x.rank >= from && x.rank < to), at = mine.indexOf(here[0]); from = to; return here.length ? tier(i, name, note, here, at) : ''; }).filter(Boolean)); };
    function tier(i, name, note, here, at) {
      const done = here.filter(x => rowOf(x).done).length, left = here.filter(x => !box().hide || !rowOf(x).done || isDue(x)), box1 = h('section', {class: 'op-tier'}), rows = () => left.length ? h('div', {class: 'op-rows'}, left.map(x => row(x, {n: at + here.indexOf(x) + 1, next: x === l}))) : h('p', {class: 'note op-none'}, 'All of these are learned. Well done!');
      const head = h('button', {class: 'op-tier-head', 'aria-expanded': String(args.open.includes(i)), onclick: () => { const now = !args.open.includes(i); args.open = now ? [...args.open, i] : args.open.filter(x => x !== i); head.setAttribute('aria-expanded', String(now)); if (now) box1.append(rows()); else box1.lastChild.remove(); }}, h('span', {class: 'mid'}, h('b', {}, name), h('small', {}, note), meter(done / here.length)), h('span', {class: 'op-of' + (done === here.length ? ' full' : '')}, done === here.length ? icon('check') : `${done}/${here.length}`), icon('down')); box1.append(head, args.open.includes(i) ? rows() : ''); return box1;
    }
    const hide = h('button', {class: 'all', onclick: () => { save({hide: !box().hide}); hide.textContent = box().hide ? 'Show Learned' : 'Hide Learned'; draw(); }}, box().hide ? 'Show Learned' : 'Hide Learned'), chips = choice('Which openings', GROUPS, box().group || 'all', v => { save({group: v}); go('openings', args, {back: true}); }, 'chips'); draw();
    body.replaceChildren(next || h('div', {class: 'op-next all'}, pic('award'), h('div', {class: 'mid'}, h('h3', {}, 'You Know Them All'), h('p', {}, `${s.total} lines learned. What a memory!`), h('button', {class: 'go small', onclick: lucky}, 'Random Line'))),
      h('div', {class: 'op-sum'}, h('div', {}, h('b', {}, s.learned), ` of ${s.total} lines learned`, s.started > 0 && h('span', {}, `${s.started} started`)), meter(s.learned / s.total, 'thick')),
      h('div', {class: 'three op-three'}, tile(pic('rapid'), s.due, 'To Repeat', s.due ? () => go('line', {set: 'due'}) : () => toast(s.learned ? `Nothing to repeat today. The next line is due ${soon(Math.min(...path.filter(x => rowOf(x).done).map(x => rowOf(x).due)))}.` : 'Learned lines come here after two days, to be repeated.'), s.due ? 'red' : 'dark'),
        tile(pic('target'), holes.length, 'Weak Spots', holes.length ? () => go('line', {set: 'weak'}) : () => toast('Moves that you miss come here, to be practiced.'), holes.length ? 'brown' : 'dark'), tile(pic('gift'), 'Random', 'Any Line', lucky, 'dark')),
      h('div', {class: 'entries op-entries'}, entry(pic('book'), 'All Openings', () => go('openings', {all: true}), {note: `${all.length} openings, with search`, end: icon('right')}), entry(pic('compass'), 'Opening Explorer', () => go('explorer', {}), {note: 'See what is played in any position', end: icon('right')})),
      section('Learning Path', {right: s.learned ? hide : h('span')}), chips, list); centre(chips);
  });
}
const lucky = () => go('line', {set: 'random'});
// Search: names, ECO codes ("C50") and moves ("e4 c5 Nf3")
const bare = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(), inside = (range, code) => (range || '').split(', ').some(x => { const [a, b = a] = x.split('–'); return a.slice(0, code.length) <= code && code <= b.slice(0, code.length); });
const named = l => { if (l.named) return l.named; const n = [...new Set(track(l).pos.map(p => Review.bookAt(p)?.name).filter(Boolean))]; if (n.length) l.named = n; return n; };
const ALSO = {petroff: ['petrov'], russian: ['petrov'], qga: ['queen', 'gambit', 'accepted'], kid: ['king', 'indian', 'defense'], kia: ['king', 'indian', 'attack'], qid: ['queen', 'indian'], defence: ['defense'], centre: ['center'], gruenfeld: ['grunfeld']};  // other names for the same thing
function find(q) {
  const words = bare(q).split(' ').filter(Boolean).flatMap(w => ALSO[w] || [w]), code = /^\s*[a-e]\d{1,2}\s*$/i.test(q) ? q.trim().toUpperCase() : '', sans = q.replace(/\d+\s*\.+/g, ' ').trim().split(/\s+/).map(x => x.replace(/[+#!?]/g, '').replace(/0/g, 'O')), asMoves = sans.every(x => /^([NBRQK][a-h]?[1-8]?x?[a-h][1-8]|[a-h](x[a-h])?[1-8]|O-O(-O)?)$/i.test(x)) ? sans.join(' ').toLowerCase() : '';
  const fits = t => { const b = ' ' + bare(t); return words.every(w => b.includes(' ' + w)); }, starts = l => (track(l).sans.join(' ').replace(/[+#]/g, '').toLowerCase() + ' ').startsWith(asMoves + ' '), moves = asMoves && path.some(starts);
  if (code) { const full = o => o.lines.every(l => !l.eco || inside(l.eco, code)), o = all.filter(x => inside(x.eco, code)).sort((a, b) => full(b) - full(a)); return {o, l: path.filter(l => l.eco && inside(l.eco, code) && !full(l.of))}; }
  const by = moves ? [o => o.lines.every(starts), starts] : [o => fits(o.name), l => fits(title(l)) || named(l).some(fits)];
  const o = all.filter(by[0]); return {o, l: path.filter(l => !o.includes(l.of) && by[1](l))};
}
function library(root, args) {
  return shell(root, args, {title: 'All Openings', wide: true}, body => {
    const found = h('div', {class: 'op-found'}), field = h('input', {type: 'search', placeholder: 'Name, ECO code or moves', 'aria-label': 'Search openings', value: args.q || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', maxlength: 80, oninput: () => { args.q = field.value; draw(); }, onkeydown: e => { if (e.key === 'Enter') field.blur(); }});
    const card = o => { const done = o.lines.filter(l => rowOf(l).done).length; return h('button', {class: 'op-card', onclick: () => go('openings', {opening: o.id})}, face(o), h('b', {}, o.name), h('small', {}, disc(o.side), h('span', {}, `${o.eco.split(', ')[0]} · ${count(o.lines.length, 'line')}`)), done > 0 && h('span', {class: 'op-of' + (done === o.lines.length ? ' full' : '')}, done === o.lines.length ? icon('check') : `${done}/${o.lines.length}`)); };
    const draw = () => {
      const g = args.group || 'all', mine = o => g === 'all' || o.group === g, q = (args.q || '').trim(), hit = q ? find(q) : {o: all, l: []}, o = hit.o.filter(mine), l = hit.l.filter(x => mine(x.of));
      found.replaceChildren(...[o.length > 0 && h('div', {class: 'op-grid'}, o.map(card)), l.length > 0 && section('Lines', {count: l.length}), l.length > 0 && h('div', {class: 'op-tier op-rows'}, l.slice(0, 60).map(x => row(x, {n: ''}))), !o.length && !l.length && h('p', {class: 'note op-wait'}, g === 'all' ? 'Nothing found. Try a name such as “Sicilian”, a code such as “B20”, or moves such as “e4 c5”.' : 'Nothing found among these openings.')].filter(Boolean));
    };
    const chips = choice('Which openings', GROUPS, args.group || 'all', v => { args.group = v; draw(); }, 'chips'); draw(); body.replaceChildren(h('label', {class: 'op-search'}, icon('search'), field), chips, found); centre(chips);
    (async () => { await Review.loadBook().catch(() => {}); for (const l of path) if (!l.named) { named(l); await later(0); } if (args.q && field.isConnected) draw(); })();  // the names inside the lines, before the first letter is typed
    if (args.find) { delete args.find; queueMicrotask(() => field.focus()); }
  });
}
// One opening with all its lines
function about(root, args) {
  const o = openings.get(args.opening), name = o?.name || 'Opening'; if (all && !o) { setTimeout(() => go('openings')); return; }
  const start = h('button', {class: 'go', disabled: true}, 'Learn');
  return shell(root, args, {title: name, foot: start, right: [['lens', 'Opening Explorer', () => { const x = openings.get(args.opening); if (x) go('explorer', {moves: track(x.lines[0]).us.slice(0, x.ply || 4), flip: x.side === 'b'}); }]]}, body => {
    const o = openings.get(args.opening); if (!o) { setTimeout(() => go('openings')); return; } const h1 = root.querySelector('.top h1'); h1.textContent = o.name; h1.classList.toggle('op-long', o.name.length > 20); h1.classList.toggle('op-longer', o.name.length > 27);
    const done = o.lines.filter(l => rowOf(l).done).length, l = o.lines.find(x => isDue(x)) || [...o.lines].sort((a, b) => known(b) - known(a) || a.rank - b.rank).find(x => !rowOf(x).done), t = track(o.lines[0]); start.disabled = false; start.textContent = !l ? 'Practice' : rowOf(l).done ? 'Repeat' : known(l) ? 'Continue' : 'Learn'; start.onclick = () => l ? open(l, true) : go('line', {key: any(o.lines).key, how: 'practice'});
    body.replaceChildren(h('div', {class: 'op-about'}, h('div', {class: 'op-face'}, face(o, true)), h('div', {class: 'mid'}, h('p', {class: 'op-moves'}, score(t, o.ply || 4)), h('p', {}, prose(o.desc, true)), h('div', {class: 'op-facts'}, h('span', {}, disc(o.side), `You play ${sideName(o.side)}`), h('span', {}, 'ECO ' + o.eco)))),
      section(count(o.lines.length, 'Line'), {right: h('span', {class: 'op-of'}, `${done} learned`)}), h('div', {class: 'op-tier op-rows'}, o.lines.map((x, i) => row(x, {n: i + 1, next: x === l, inside: true}))));
  });
}
// ---- One line on the board: watch it, play it with arrows, then without ----
const BLUE = '#4a9df0d9', GLOW = '#6fb7ff99', REPLY = '#facb46d9', SEES = '#ffaa00cc', KEEPS = '#81b64ccc';
// What a sentence talks about, shown on the board: arrows to the squares that the piece attacks or protects, a glow for the others
function aims(words, q, m) {
  const sees = R.attacksFrom(q.board, m.to), arrows = [], glow = {}, us = R.colourOf(m.piece), up = us === 'w' ? 8 : -8, push = /prepares the pawn move to ([a-h][1-8])/.exec(words)?.[1], own = us === 'w' ? 'P' : 'p'; for (const g of words.matchAll(/\b(?:on|at|to|off|squares?|and) ([a-h][1-8])\b(?![+#])/g)) { const s = R.squareOf(g[1]); if (s === m.to || s === m.from) continue;
    if (g[1] === push) { const from = q.board[s - up] === own ? s - up : !q.board[s - up] && q.board[s - 2 * up] === own ? s - 2 * up : -1; if (from >= 0) { arrows.push({from, to: s, colour: KEEPS}); continue; } }
    if (sees.includes(s)) { if (!arrows.some(a => a.to === s)) arrows.push({from: m.to, to: s, colour: R.colourOf(q.board[s]) === R.other(us) ? SEES : KEEPS}); } else glow[s] = GLOW; }
  return {arrows: arrows.slice(0, 3), glow};
}
// Judges a move that is not the one of the line. The engine decides; without the engine nothing is claimed.
async function weigh(p, m, want) {
  const u = R.uci(m), q = R.play(p, m), known = (Review.bookAt(p)?.next || []).some(x => x[0] === u) || through(q).length > 0; if (!R.legal(q).length) return {known, mate: !!R.inCheck(q), loss: R.inCheck(q) ? 0 : 1};
  const k = Review.slope(Store.profile.rating), ask = pos => Engine.search({fen: R.toFen(pos), lines: 1, nodes: 120000}, 1, 'line').then(r => r.lines[0]);
  try { const [best, reply, its] = await Promise.race([Engine.load().then(() => Promise.all([ask(p), ask(q), ask(R.play(p, want))])), later(7000).then(() => { throw new Error('slow'); })]), before = Review.chanceOf(best, k), after = 1 - Review.chanceOf(reply, k); return {known, best, reply, before, after, loss: 1 - Review.chanceOf(its, k) - after}; } catch { Engine.drop('line'); return {known, unsure: true}; }
}
// args: {key, how: 'learn' | 'practice' | 'quiz'} or {set: 'due' | 'weak' | 'random'}; where the player was is written into them, too
screens.line = (root, args = {}) => {
  let gone = false, turn = 0, timer = 0, l = null, t = null, side = 'w', now = {}, at = 0, view = 0; const h1 = h('h1', {}, 'Opening');
  const ui = boardPage(root, {title: h1, right: [['dots', 'More', () => more()]], onMove: m => now.move?.(m), onTap: () => now.tap?.()}), {board, tool} = ui, list = strip({cls: 'start', onPick: i => now.look?.(i + 1), onBack: () => now.look?.(view - 1), onNext: () => now.next ? now.next() : now.look?.(view + 1)}); list.el.classList.add('o6'); ui.below.replaceWith(list.el);
  // A long name needs the room of the chip
  const say = (words, mood) => { ui.say(words, mood); const b = root.querySelector('.op-one > b'); if (b && b.scrollWidth > b.clientWidth + 1) b.parentElement.querySelector('.chip')?.remove(); };
  // A scene decides what the board and the buttons do. A new one ends everything the old one was waiting for.
  const scene = o => { turn++; clearTimeout(timer); globalThis.Voice?.stop?.(); board.mine = ''; board.premoves = false; board.pre = null; now = o; return turn; }, here = n => !gone && n === turn, wait = async (ms, n) => { await later(ms); return here(n); };
  const buttons = (...x) => { x = x.flat().filter(Boolean); ui.tools(...x); root.querySelector('.tools').classList.toggle('four', x.length > 4); }, green = (text, f) => ui.go(text, f);
  const put = (p, m, {cls = '', arrows = [], glow = {}, still = false} = {}) => board.set(p, {animate: !still}).show({last: m ? [m.from, m.to] : null, ...(cls ? {tint: Icons.COLOUR[cls] + '80', badge: [m.to, Icons.badge(cls)]} : {}), arrows, glow, check: R.inCheck(p) ? R.kingOf(p.board, p.turn) : -1});
  const moves = (n, shown = n, {canNext = shown < n, marks} = {}) => { view = shown; list.set({sans: t.sans.slice(0, n), now: shown - 1, marks, canBack: shown > 0, canNext}); };
  const facts = (...x) => ui.info(h('span', {class: 'op-fact'}, disc(side), h('span', {}, short(l) === 'Main Line' ? l.of.name : short(l))), ...x), bold = (...x) => h('div', {class: 'line'}, ...x), chip = s => h('span', {class: 'chip'}, s), p1 = (s, white = side === 'w') => h('p', {}, prose(s, white));
  // For the voice: moves in words, without their numbers
  const aloud = text => text.replace(/\d*\.+(?=[A-Za-z\u2060])/g, '').replaceAll(C.FOE, '').replace(/\b[NBRQKO][a-hx1-8O-]*[a-h1-8O][+#]?(?!\w)/g, spoken);
  const word = i => tell(t.pos[i], t.ms[i], t.ms[i - 1]), white = i => t.pos[i].turn === 'w', speak = (i, head = '') => { if (Store.get('voice')) globalThis.Voice?.speak(`${head}${spoken(t.sans[i])}. ${aloud(word(i))}`); };
  // Move i of the line with its sentence
  const about = (i, end) => { const name = fresh(t, i), top = bold(mark('book'), h('b', {}, moveText(t.sans[i], white(i)), name && h('span', {class: 'op-name'}, name)), end && chip(end)); top.classList.add('op-one'); return [top, p1(word(i), white(i))]; };
  const intro = () => [bold(h('b', {}, 'You play ' + sideName(side))), p1(l.note, true)];
  const take = x => { l = x; t = track(l); side = l.of.side; h1.textContent = l.of.name; h1.classList.toggle('op-long', l.of.name.length > 20); h1.classList.toggle('op-longer', l.of.name.length > 27); board.turn(side === 'b'); };
  // ---- Watch ----
  function watch(k = 0) {
    const n = t.ms.length; let auto = false; const end = () => { if (!(rowOf(l).seen >= 1)) { const r = (box().line ||= {})[l.key] ||= {}; r.seen = 1; r.at = Date.now(); Store.savePart('openings'); } drill(true); };
    const to = (i, byItself) => { if (i > n) return end(); if (i < 0) return; if (!byItself) auto = false; if (i === k + 1) Sound.forMove(t.pos[k], t.ms[k], t.pos[i]); k = i; draw(); }, me = scene({look: i => to(i), next: () => to(k + 1)});
    const later1 = () => { clearTimeout(timer); if (auto) timer = setTimeout(() => { if (!here(me) || !auto) return; if (k >= n) { auto = false; draw(); } else to(k + 1, true); }, k ? 1500 + 42 * word(k - 1).length : 1500); };
    function draw() {
      Object.assign(args, {doing: 'watch', at: k}); const m = t.ms[k - 1]; facts(pips(rowOf(l))); if (k) { put(t.pos[k], m, aims(word(k - 1), t.pos[k], m)); say(about(k - 1), k === n ? 'open' : 'smile'); speak(k - 1); } else { put(t.pos[0], null); say(intro()); }
      moves(n, k, {canNext: true}); buttons(tool(auto ? 'pause' : 'run', auto ? 'Pause' : 'Auto', () => { auto = !auto; if (auto && k >= n) k = 0; if (auto && !k) to(1, true); else draw(); }), tool('left', 'Back', () => to(k - 1), k > 0), tool('fast', 'Skip', end), green(k === n ? 'Your Turn' : 'Next', () => to(k + 1))); later1();
    }
    draw();
  }
  // ---- Play it: with arrows (help) or from memory ----
  function drill(help, from = {}) {
    const n = t.ms.length, missed = new Set(from.missed), others = new Set(from.others), foe = sideName(R.other(side)); let clean = from.clean ?? true, helps = 0, shown = false, busy = true; at = Math.min(from.at || 0, n); delete args.over;
    const keep = () => Object.assign(args, {doing: help ? 'help' : 'play', at, clean, missed: [...missed], others: [...others]}), me = scene({move: attempt, look, tap: null, next: () => view < at ? look(view + 1) : null}), lost = () => { clean = false; missed.add(at); keep(); if (!help && rowOf(l).done) { noted(l, at, false); Object.assign(rowOf(l), {step: -1, due: Date.now()}); Store.savePart('openings'); } };
    const tooling = () => buttons(help ? [tool('retry', 'Restart', () => drill(true)), tool('eye', 'Watch', () => watch()), tool('fast', 'No Arrows', () => drill(false))] : [tool('hint', 'Hint', hint, !busy), tool('retry', 'Restart', () => drill(false)), tool('eye', 'Watch', () => watch())], args.set && green('Skip', onward));
    function begin() { put(t.pos[at], t.ms[at - 1], {still: true}); moves(at); facts(...where(), pips(rowOf(l))); tooling(); if (at >= n) return over(); if (mineAt(l, at)) return ask(); if (at) { say(about(at - 1)); return answer(900); } say([bold(h('b', {}, 'You play ' + sideName(side))), p1(help ? `${foe} begins. Then follow the arrows.` : `${foe} begins. Play the line from memory.`)]); answer(700); }
    // The player's turn
    function ask() {
      if (!here(me)) return; busy = false; keep(); board.mine = side; const p = t.pos[at], m = t.ms[at], arrow = {from: m.from, to: m.to, colour: BLUE}; put(p, t.ms[at - 1], {arrows: help || shown ? [arrow] : [], glow: !help && !shown && helps ? {[m.from]: GLOW} : {}}); moves(at); tooling();
      if (help) say([bold(mark('book'), h('b', {}, 'Play ', moveText(t.sans[at], white(at)))), p1(word(at), white(at))]); else if (shown) say([bold(h('b', {}, 'The move is ', moveText(t.sans[at], white(at)))), p1(word(at), white(at))]); else if (helps) say(`Look at the ${C.WORD[m.piece.toLowerCase()]} on ${R.nameOf(m.from)}.`); else if (at) say(about(at - 1, 'Your Move')); else say([bold(h('b', {}, 'Your Move')), p1('You play White. What is the first move?')]);
      const early = board.takePremove(); if (early) return attempt(early); if (help) speak(at, 'Play '); else if (at && !shown && !helps) speak(at - 1);
    }
    function hint() { if (busy) return; if (view !== at) look(at); lost(); if (helps) shown = true; helps++; ask(); }
    // Back to an earlier move and its sentence, and forward again to the question
    function look(i) { if (busy || i < 0 || i > at) return; if (i === at) return ask(); board.mine = ''; board.pre = null; put(t.pos[i], t.ms[i - 1]); moves(at, i); say(i ? about(i - 1) : intro()); }
    // The opponent's move comes by itself; a move made in advance waits for it
    async function answer(ms) { if (at < n) { board.mine = side; board.premoves = Store.get('premoves'); } if (!await wait(ms, me)) return; const m = t.ms[at]; Sound.forMove(t.pos[at], m, t.pos[at + 1]); at++; if (at < n) { board.premoves = false; return ask(); } board.pre = null; put(t.pos[at], m); moves(at); if (await wait(500, me)) over(); }
    async function attempt(m) {
      if (busy) return; const p = t.pos[at], want = t.ms[at]; busy = true; helps = 0; shown = false;
      if (R.uci(m) === R.uci(want)) { Sound.forMove(p, m, t.pos[at + 1]); at++; put(t.pos[at], m, {cls: 'book'}); moves(at); tooling(); if (at < n) return answer(560); board.mine = ''; if (await wait(500, me)) over(); return; }
      board.mine = ''; tooling(); const wrong = await other(p, m, want, me); if (!here(me)) return; if (wrong) lost(); else if (!missed.has(at)) { others.add(at); keep(); } back(me, () => { shown = true; ask(); });
    }
    function over() { for (const k of ['doing', 'at', 'clean', 'missed', 'others']) delete args[k]; const o = {clean, help, missed: [...missed], other: [...others].filter(i => !missed.has(i))}; args.over = {...o, learned: finish(l, o)}; if (args.set === 'due' && clean && args.counted !== args.k) { args.counted = args.k; args.right = (args.right || 0) + 1; } const s = clean && !help && !o.other.length && l.slips?.length && (args.slip ?? Math.random() < 0.5) ? any(l.slips) : null; if (s) bonus(s); else close(); }
    begin();
  }
  // Says so when the engine takes a moment
  const checked = async (work, me) => { const slow = setTimeout(() => { if (here(me)) say('Let me check that move…'); }, 350); try { return await work; } finally { clearTimeout(slow); } };
  // Another move than the one of the line: says what the book plays and, only when the engine is sure, what is wrong with it. True when it was a mistake.
  async function other(p, m, want, me) {
    const q = R.play(p, m), san = R.san(p, m), w = p.turn === 'w', goes = `this line goes ${R.san(p, want)}.`; Sound.forMove(p, m, q); put(q, m); const v = await checked(weigh(p, m, want), me); if (!here(me)) return false;
    if (v.mate) { put(q, m, {cls: 'best'}); say([bold(mark('best'), h('b', {}, moveText(san, w), ' is checkmate!')), p1(`Even better! But ${goes}`, w)], 'open'); return false; }
    if (!v.unsure && v.loss <= (v.known ? 0.1 : 0.04)) { const risky = v.loss > 0.04 && v.after < 0.47; put(q, m, {cls: v.known ? 'book' : 'good'}); say([bold(mark(v.known ? 'book' : 'good'), h('b', {}, moveText(san, w), risky ? ' is known, but risky' : v.known ? ' is a book move, too' : ' is also playable')), p1(risky ? `It gives ${sideName(q.turn)} the better game. T${goes.slice(1)}` : `But ${goes}`, w)]); return false; }
    if (v.unsure) { if (v.known) put(q, m, {cls: 'book'}); say([bold(v.known && mark('book'), h('b', {}, moveText(san, w), v.known ? ' is in the book, too' : ' is another move')), p1(v.known ? `But ${goes}` : `T${goes.slice(1)}`, w)]); return !v.known; }
    const cls = v.loss > 0.25 ? 'blunder' : v.loss > 0.1 ? 'mistake' : 'inaccuracy', r = v.reply && R.fromUci(q, v.reply.pv[0]); Sound.play('bad'); put(q, m, {cls, arrows: r ? [{from: r.from, to: r.to, colour: REPLY}] : []}); say([bold(mark(cls), h('b', {}, moveText(san, w), ' ' + C.HEAD[cls])), p1(`${v.reply ? C.judge(p, R.uci(m), v.best, v.reply, v.before, v.after) + ' ' : ''}The book plays ${R.san(p, want)}.`, w)], 'flat'); return true;
  }
  // After a wrong move: a tap on the green button or on the board brings the position back
  function back(me, f, names = RUNNING) { const go1 = () => { if (!here(me) || !now.tap) return; now.tap = null; f(); }; now.tap = go1; buttons(asleep(names), green('Try Again', go1)); }
  const RUNNING = [['hint', 'Hint'], ['retry', 'Restart'], ['eye', 'Watch']], EXTRA = [['hint', 'Hint'], ['best', 'Solution'], ['retry', 'Again']], asleep = l => l.map(([k, text]) => tool(k, text, null, false));  // the same buttons, not in use: nothing jumps
  // ---- The opponent leaves the book with a weak move ----
  async function bonus([i, u, good, gain = '']) {
    const p = t.pos[i], m = R.fromUci(p, u); if (!m) return close(); const q = R.play(p, m), best = R.fromUci(q, good[0]), w = p.turn === 'w', foe = sideName(p.turn), san = R.san(p, m); let done = false, tries = 0; args.over.slip = true;
    const me = scene({move: attempt}), info = () => list.set({sans: [...t.sans.slice(0, i), san], now: i, marks: [], canBack: false, canNext: false}), task = () => { put(q, m); board.mine = side; board.set(q); board.show({last: [m.from, m.to], check: R.inCheck(q) ? R.kingOf(q.board, q.turn) : -1}); info(); keys(); say([bold(h('b', {}, 'Now punish ', moveText(san, w)), chip('Bonus')), p1(`${foe} leaves the book with a weak move. Find the best answer!`)]); }, keys = () => buttons(tool('hint', 'Hint', () => { tries++; board.show({last: [m.from, m.to], glow: {[best.from]: GLOW}, arrows: tries > 1 ? [{from: best.from, to: best.to, colour: BLUE}] : []}); say(tries > 1 ? 'Follow the arrow!' : `Look at the ${C.WORD[best.piece.toLowerCase()]} on ${R.nameOf(best.from)}.`); }, !done), tool('best', 'Solution', () => solved(best), !done), tool('retry', 'Again', () => bonus([i, u, good, gain]), done), green(done ? 'Continue' : 'Skip', close));
    const solved = x => { done = true; board.mine = ''; const a = R.play(q, x), top = good.includes(R.uci(x)), first = why(q, x, m, ''), more = R.uci(x) === good[0] ? gain : '', words = more[0] === '=' ? more.slice(1) : first && more && first.length + more.length < 125 ? `${first} ${more}` : more || first || 'It makes the most of the mistake.'; put(a, x, {cls: top ? 'best' : 'excellent'}); Sound.play('good'); say([bold(mark(top ? 'best' : 'excellent'), h('b', {}, moveText(R.san(q, x), !w), top ? ' is best!' : ' works, too!')), p1(words, !w)], 'open'); keys(); };
    async function attempt(x) {
      if (done) return; Sound.forMove(q, x, R.play(q, x)); if (good.includes(R.uci(x))) return solved(x); board.mine = ''; put(R.play(q, x), x); const v = await checked(weigh(q, x, best), me); if (!here(me)) return; if (v.mate || (!v.unsure && v.loss <= 0.03)) return solved(x);
      tries++; const a = R.play(q, x), r = v.reply && R.fromUci(a, v.reply.pv[0]), cls = v.loss > 0.1 ? 'mistake' : 'inaccuracy'; Sound.play('bad'); if (v.unsure) say([bold(h('b', {}, moveText(R.san(q, x), !w), ' is not the best answer')), p1('Look for something stronger.')]); else { put(a, x, {cls, arrows: r ? [{from: r.from, to: r.to, colour: REPLY}] : []}); say([bold(mark(cls), h('b', {}, moveText(R.san(q, x), !w), ' misses the chance')), p1(C.judge(q, R.uci(x), v.best, v.reply, v.before, v.after), !w)], 'flat'); }
      back(me, task, EXTRA);
    }
    if (i < t.ms.length) { put(t.pos[i], t.ms[i - 1]); moves(i); say([bold(h('b', {}, 'Clean run!'), chip('Bonus')), p1(`Now look at this position again. What if ${foe} plays something else?`)], 'open'); buttons(asleep(EXTRA), green('Skip', close)); if (!await wait(1700, me)) return; }
    else { say([bold(h('b', {}, 'Clean run!'), chip('Bonus')), p1(`The game goes on: ${foe} plays without the book now.`)], 'open'); buttons(asleep(EXTRA), green('Skip', close)); if (!await wait(1400, me)) return; } Sound.forMove(p, m, q); task();
  }
  // ---- The end of a run ----
  const where = () => args.set === 'due' ? [h('span', {}, `${args.k + 1} of ${args.list.length}`)] : [], spar = () => screens.spar && !R.ending(t.pos.at(-1)) ? tool('play', 'Play On', playOn) : tool('search', 'Explorer', () => go('explorer', {moves: t.us.slice(), flip: side === 'b'}));
  function playOn() { go('spar', {fen: R.toFen(t.pos.at(-1)), me: side, level: Store.level(), title: l.of.name}); }
  const RUN = ['over', 'doing', 'at', 'clean', 'missed', 'others', 'slip'], swap = x => { for (const k of Object.keys(args)) delete args[k]; go('line', Object.assign(args, x), {back: true}); };  // another line in the place of this one: Back leaves the lessons at once
  function onward() {
    if (args.set) { for (const k of RUN) delete args[k]; if (args.set === 'due') args.k++; else delete args.key; return start(); }
    const o = l.of, i = o.lines.indexOf(l), near = args.within && [...o.lines.slice(i + 1), ...o.lines.slice(0, i)].find(x => !rowOf(x).done), next = near || upNext(l); if (next) swap({key: next.key, ...(near ? {within: true} : {})}); else go('openings');
  }
  function close() {
    const o = args.over, r = rowOf(l), n = t.ms.length, again = () => drill(o.help && !o.clean), last = args.set === 'due' && args.k + 1 >= args.list.length, show = i => { put(t.pos[i], t.ms[i - 1]); moves(n, i); if (i === n) words(); else say(i ? about(i - 1) : intro()); }; scene({look: i => { if (i >= 0 && i <= n) show(i); }}); at = n;
    const words = () => {
      const left = 3 - (r.clean || 0), good = o.clean && !o.help, names = x => x.slice(0, 4).map(i => numbered(t, i)).join(', '), list1 = names(o.missed);
      if (o.help) return say([bold(h('b', {}, 'Well done!')), p1('Now play it without the arrows. Three clean runs, and the line is learned.')], 'open'); if (!good) return say([bold(h('b', {}, 'Good try!'), chip(r.done ? 'Again' : '0 of 3')), p1(`${o.missed.length > 1 ? 'Moves' : 'The move'} to remember: ${list1}. ${r.done ? 'Once more, and it sticks again.' : 'Try it once more!'}`)]);
      if (o.other?.length) return say([bold(h('b', {}, 'Good run!'), chip(r.done ? '3 of 3' : `${r.clean || 0} of 3`)), p1(`This line goes ${names(o.other)}. ${r.done ? `It comes back ${soon(r.due)}.` : 'Once more for a clean run!'}`)]);
      if (r.done) return say([bold(mark('best'), h('b', {}, o.learned ? 'Line learned!' : 'Perfect!'), chip('3 of 3')), p1(`${verdict(l)} The line comes back ${soon(r.due)}.`.trim())], 'open'); say([bold(mark('best'), h('b', {}, 'Clean run!'), chip(`${r.clean} of 3`)), p1(`${verdict(l)} ${left === 1 ? 'One more, and the line is learned.' : 'Two more, and the line is learned.'}`.trim())], 'open');
    };
    facts(...where(), pips(r)); show(n); if (o.clean && !o.help && !o.shown) Sound.play('good'); const next = args.set ? last ? green('Done', () => finale()) : green('Next Line', onward) : o.help ? green('Your Turn', again) : r.done && o.clean ? green('Next Line', onward) : green('Next Run', again);
    buttons(args.set || (r.done && o.clean) ? tool('retry', 'Again', again) : tool('fast', 'Next Line', onward), tool('lens', 'Analysis', () => go('analysis', {moves: t.us.slice(), flip: side === 'b'})), spar(), next); if (o.learned && !o.shown) party(); o.shown = true;
  }
  function party() {
    const s = summary(), next = upNext(); sheet('Line Learned!', shut => h('div', {class: 'stack op-party'}, pic('award'), h('b', {}, title(l)), meter(s.learned / s.total, 'thick'), h('p', {class: 'note'}, `${s.learned} of ${s.total} lines learned. This one comes back in 2 days, so that it sticks.`), next && h('button', {class: 'go', onclick: () => { shut(); onward(); }}, 'Next Line'), h('div', {class: 'pair'}, screens.spar ? h('button', {class: 'plain', onclick: () => { shut(); playOn(); }}, 'Play On') : h('button', {class: 'plain', onclick: () => { shut(); go('openings'); }}, 'All Lines'), h('button', {class: 'plain', onclick: shut}, 'Stay Here'))));
  }
  // The end of a set of lines or positions
  function finale() { const n = args.list.length, right = args.right || 0, quiz = args.how === 'quiz' || args.set === 'weak'; scene({}); args.k = n; Sound.play('end'); say([bold(h('b', {}, right === n ? 'Perfect!' : 'Done!'), chip(`${right} of ${n}`)), h('p', {}, quiz ? `${count(right, 'move')} known at the first try.` : `${right ? count(right, 'line') : 'No line'} without a mistake. ${right === n ? `${n === 1 ? 'It comes' : 'They come'} back when it is time.` : `${n - right === 1 ? right ? 'The other one comes' : 'It comes' : right ? 'The others come' : 'They come'} back soon.`}`)], 'open'); moves(at, at, {canNext: false}); buttons(quiz && tool('retry', 'Again', () => { for (const k of ['list', 'k', 'right']) delete args[k]; start(); }), green('Done', () => goBack())); }
  // ---- Single positions: the moves of one line in any order, or the weak spots ----
  function card() {
    if (args.k >= args.list.length) return finale(); const [key, i] = args.list[args.k], had = l; take(lines.get(key)); let clean = true, helps = 0, busy = true, done = false; at = i; const p = t.pos[i], want = t.ms[i];
    const me = scene({move: attempt, look: k => { if (busy || k < 0 || k > at) return; if (k === at && !done) return ask(); board.mine = ''; put(t.pos[k], t.ms[k - 1]); moves(at, k); say(k ? about(k - 1) : intro()); }});
    const step = () => { args.k++; card(); }, keys = () => buttons(tool('hint', 'Hint', () => { if (view !== at) moves(at); clean = false; helps++; ask(); }, !busy && !done), tool('best', 'Solution', () => { clean = false; solved(); }, !busy && !done), tool('cap', 'Line', () => open(l)), green(done ? 'Next' : 'Skip', done ? step : () => { noted(l, i, false); step(); }));
    function ask() { if (!here(me)) return; busy = false; board.mine = side; put(p, t.ms[i - 1], {glow: helps ? {[want.from]: GLOW} : {}, arrows: helps > 1 ? [{from: want.from, to: want.to, colour: BLUE}] : []}); moves(at); keys(); if (helps) say(helps > 1 ? [bold(h('b', {}, 'The move is ', moveText(t.sans[i], white(i)))), p1(word(i), white(i))] : `Look at the ${C.WORD[want.piece.toLowerCase()]} on ${R.nameOf(want.from)}.`); else say(i ? about(i - 1, 'Your Move') : [bold(h('b', {}, l.of.name), chip('Your Move')), p1('What is the first move?')]); }
    function solved() { done = true; busy = false; noted(l, i, clean); if (clean) args.right = (args.right || 0) + 1; at = i + 1; board.mine = ''; put(t.pos[at], want, {cls: 'book'}); moves(at); Sound.play('good'); say([bold(mark('book'), h('b', {}, moveText(t.sans[i], white(i)), clean ? ' is right!' : ' is the book move')), p1(word(i), white(i))], clean ? 'open' : 'smile'); keys(); }
    async function attempt(m) { if (busy || done) return; Sound.forMove(p, m, R.play(p, m)); if (R.uci(m) === R.uci(want)) return solved(); busy = true; board.mine = ''; keys(); if (await other(p, m, want, me)) clean = false; if (here(me)) back(me, () => { helps = 2; ask(); }, [['hint', 'Hint'], ['best', 'Solution'], ['cap', 'Line']]); }
    facts(h('span', {}, `${args.k + 1} of ${args.list.length}`)); keys(); if (i) { put(t.pos[i - 1], t.ms[i - 2], {still: had !== l}); moves(i - 1); say([bold(h('b', {}, l.of.name)), p1(flat(l) || l.note, true)]); wait(650, me).then(ok => { if (!ok) return; Sound.forMove(t.pos[i - 1], t.ms[i - 1], p); ask(); }); } else ask();
  }
  // ---- The menu ----
  function more() {
    if (!l) return; const o = l.of, item = (k, name, note, f) => entry(pic(k), name, () => { shut(); f(); }, {note}); const shut = sheet(title(l), h('div', {class: 'entries'}, item('tv', 'Watch', 'Every move with its idea', () => { reset(); watch(); }), item('target', 'Quiz', 'Single positions of this line', () => go('line', {key: l.key, how: 'quiz'})), item('compass', 'Explorer', 'Other moves in this position', () => go('explorer', {moves: t.us.slice(0, Math.max(view, 0)), flip: board.flip})), item('book', 'All Lines', o.name, () => go('openings', {opening: o.id})), item('board', 'Flip Board', '', () => board.turn(!board.flip))));
  }
  const reset = () => { const {key} = l, {within} = args; for (const k of Object.keys(args)) delete args[k]; Object.assign(args, {key, ...(within ? {within} : {})}); };
  // ---- Where it begins ----
  function start() {
    if (gone) return; const quiz = args.how === 'quiz' || args.set === 'weak'; if (args.list) args.list = args.list.filter(x => lines.has(quiz ? x[0] : x));
    if (quiz) { if (!args.list) { const x = lines.get(args.key), mix = a => a.map(v => [Math.random(), v]).sort((u, v) => u[0] - v[0]).map(v => v[1]); args.list = args.set === 'weak' ? weak().slice(0, 10) : x ? mix(track(x).ms.map((_, i) => i).filter(i => mineAt(x, i) && i > 1)).slice(0, 8).map(i => [x.key, i]) : []; args.k = 0; args.right = 0; } if (!args.list.length) { toast('No positions are waiting here.'); return go('openings'); } if (args.k >= args.list.length) { take(lines.get(args.list.at(-1)[0])); at = args.list.at(-1)[1] + 1; facts(); put(t.pos[at], t.ms[at - 1], {still: true}); return finale(); } return card(); }
    if (args.set === 'due') { if (!args.list) { args.list = path.filter(isDue).sort((a, b) => rowOf(a).due - rowOf(b).due).map(x => x.key); args.k = 0; args.right = 0; } if (!args.list.length) { toast('Nothing to repeat today.'); return go('openings'); } if (args.k >= args.list.length) { take(lines.get(args.list.at(-1))); at = t.ms.length; facts(); put(t.pos[at], t.ms[at - 1], {still: true}); return finale(); } }
    if (args.set === 'random' && !args.key) { const mine = path.filter(known), pool = (mine.length > 2 ? mine : path.slice(0, 25)).filter(x => x !== l); args.key = any(pool).key; }
    const x = lines.get(args.set === 'due' ? args.list[args.k] : args.key); if (!x) return go('openings'); take(x); Engine.load().catch(() => {}); later(1200).then(survey); if (!args.set && !rowOf(l).done && box().last !== l.key) save({last: l.key});
    if (args.over) return close(); if (args.doing === 'watch') return watch(Math.min(args.at || 0, t.ms.length)); if (args.doing) return drill(args.doing === 'help', args); const r = rowOf(l); if (args.set === 'due' || args.how === 'practice' || (args.set && known(l))) return drill(false); if (args.how === 'learn' || !(r.done || r.seen)) return watch(args.at || 0); drill(!r.done && r.seen === 1);
  }
  const off = arrows(board, () => list.el.firstChild.click(), () => list.el.lastChild.click());
  say('…'); put(R.fromFen(R.START), null, {still: true}); Review.loadBook().catch(() => {}).then(load).then(start).catch(e => { if (gone) return; console.warn(e); say('The openings could not be loaded. ' + UI.LOST, 'flat'); ui.tools(green('Try Again', () => go('line', args, {back: true}))); });
  return () => { gone = true; turn++; clearTimeout(timer); globalThis.Voice?.stop?.(); Engine.drop('line'); off(); ui.end(); };
};
// ---- The explorer: both sides can be moved, with the names and the known moves of every position ----
// The player's own games, by position: {win, draw, loss, next: {move: {win, draw, loss}}}
let own = null, ownOf = '';
async function ownGames(alive) {
  const list = Store.sorted().filter(g => g.me && !g.start && g.moves && outcome(g)), stamp = list.length + ' ' + (list[0]?.id || ''); if (own && ownOf === stamp) return own; const map = new Map(), none = () => ({win: 0, draw: 0, loss: 0});
  for (let i = 0; i < list.length; i++) { if (i % 10 === 9) { await later(0); if (!alive()) return null; } const o = outcome(list[i]), met = new Set(); let p = R.fromFen(R.START); for (const u of [...list[i].moves.split(' ').slice(0, 40), '']) { const k = R.keyOf(p), e = map.get(k) || map.set(k, {...none(), next: {}}).get(k), m = u && R.fromUci(p, u); if (!met.has(k)) e[o]++; met.add(k); if (!m) break; (e.next[u] ||= none())[o]++; p = R.play(p, m); } }
  own = map; ownOf = stamp; return map;
}
const played = r => r.win + r.draw + r.loss, results = (r, cls = '') => h('span', {class: 'op-wdl ' + cls, role: 'img', 'aria-label': `Your games: ${r.win} won, ${r.draw} drawn, ${r.loss} lost`}, ['win', 'draw', 'loss'].filter(k => r[k]).map(k => h('i', {class: k, style: `flex-grow:${r[k]}`}, r[k])));
// args: {moves, flip}; the position is written into them
screens.explorer = (root, args = {}) => {
  let gone = false, round = 0; const given = typeof args.moves === 'string' ? args.moves.split(' ').filter(Boolean) : args.moves || [], us = [], sans = [], pos = [R.fromFen(R.START)];
  const add = m => { const p = pos[us.length]; us.push(R.uci(m)); sans.push(R.san(p, m)); pos.push(R.play(p, m)); }; for (const u of given) { const m = R.fromUci(pos.at(-1), u); if (!m) break; add(m); } let at = Math.min(us.length, args.at ?? us.length);
  const board = new Board(h('div'), {coords: Store.get('coords'), onMove: m => play(m)}), bar = evalBar(), line = strip({cls: 'start', onPick: i => to(i + 1), onBack: () => to(at - 1), onNext: () => to(at + 1)}), name = h('div', {class: 'op-name-row o7'}), list = h('div', {class: 'op-moves-list o7'}), learn = h('button', {class: 'go', disabled: true, style: 'font-size:17px', onclick: () => study()}, 'Learn'); board.flip = !!args.flip; board.coords(Store.get('coords')); board.root.classList.add('o5'); line.el.classList.add('o6');
  const tool = (k, text, f) => h('button', {class: 'tool', onclick: f}, icon(k), text), reset = tool('undo', 'Reset', () => to(0)); root.append(header('Explorer', {right: [['search', 'Search openings', () => go('openings', {all: true, find: true})]]}), h('div', {class: 'two', style: 'flex:1;min-height:0'}, h('div', {class: 'left'}, board.root), h('div', {class: 'right'}, h('div', {class: 'evalrow o1'}, bar.el), line.el, name, list, h('div', {class: 'tools o8'}, reset, tool('flip', 'Flip', () => { board.turn(!board.flip); args.flip = board.flip; }), tool('lens', 'Analysis', () => go('analysis', {moves: us.slice(0, at), flip: board.flip})), learn))));
  function play(m) { if (us[at] !== R.uci(m)) { us.length = sans.length = at; pos.length = at + 1; add(m); } Sound.forMove(pos[at], m, pos[at + 1]); at++; draw(); }
  const to = i => { const k = Math.min(us.length, Math.max(0, i)); if (k === at) return; if (k === at + 1) Sound.forMove(pos[at], R.fromUci(pos[at], us[at]), pos[k]); at = k; draw(); };
  const row = (p, m, note, side, f = () => play(m), cls = '') => h('button', {class: 'op-move ' + cls, onclick: f}, h('b', {}, moveText(R.san(p, m), p.turn === 'w')), h('span', {class: 'mid'}, note), side);
  let ways = [];
  // again: only names and numbers have arrived; the board stays as it is, with a piece that is just being moved
  function draw(again) {
    const p = pos[at], m = at ? R.fromUci(pos[at - 1], us[at - 1]) : null, turn = ++round, white = p.turn === 'w', alive = () => !gone && turn === round, end = R.ending(p); args.moves = us.slice(); args.at = at; Engine.drop('explorer');
    board.mine = 'both'; if (!again) board.set(p).show({last: m ? [m.from, m.to] : null, check: R.inCheck(p) ? R.kingOf(p.board, p.turn) : -1}); line.set({sans, now: at - 1, canBack: at > 0, canNext: at < us.length}); reset.disabled = !at;
    const b = Review.bookAt(p); let known = '', eco = ''; for (let i = at; i > 0 && !known; i--) { const x = Review.bookAt(pos[i]); known = x?.name || ''; eco = x?.eco || ''; }
    const mine = own?.get(R.keyOf(p)); ways = places ? through(p).map(x => x[0]) : []; learn.disabled = !at || !ways.length; learn.textContent = 'Learn';
    const [family, ...rest] = known.split(': '); name.replaceChildren(...[h('span', {class: 'mid'}, h('b', {}, family || (at ? 'Unnamed Opening' : 'Starting Position')), h('small', {}, [eco, rest.join(': '), at && !b ? 'out of the book' : ''].filter(Boolean).join(' · ') || (at ? 'Not in the book' : 'Tap a move or play one on the board'))), mine && played(mine) > 0 && h('span', {class: 'op-own'}, h('small', {}, `Your ${count(played(mine), 'game')}`), results(mine))].filter(Boolean));
    const next = (b?.next || []).map(([u, n]) => ({u, n})), more = Object.keys(mine?.next || {}).filter(u => !next.some(x => x.u === u)).map(u => ({u, n: 0})), top = Math.max(1, ...next.map(x => x.n)), rows = [...next, ...more].map(x => ({...x, m: R.fromUci(p, x.u), r: mine?.next?.[x.u]})).filter(x => x.m).sort((a, c) => c.n - a.n || (c.r ? played(c.r) : 0) - (a.r ? played(a.r) : 0));
    list.replaceChildren(...rows.map(x => { const nm = Review.bookAt(R.play(p, x.m))?.name || '', to = nm === known ? '' : family && nm.startsWith(family + ': ') ? nm.slice(family.length + 2) : nm; return row(p, x.m, [h('span', {class: 'op-to'}, to || (x.n ? 'Known move' : 'From your games')), x.n > 0 && h('i', {class: 'op-share'}, h('i', {style: `width:${Math.max(2, 100 * x.n / top).toFixed(1)}%`}))], h('span', {class: 'op-count'}, x.n > 0 && h('span', {}, count(x.n, 'line')), x.r && results(x.r))); })); if (!rows.length && !end) list.append(h('p', {class: 'note op-wait'}, 'No known moves here. Claudefish is looking…')); list.scrollTop = 0;
    if (end) { list.replaceChildren(h('p', {class: 'note op-wait'}, {checkmate: 'Checkmate.', stalemate: 'Stalemate.', material: 'Not enough pieces to win.', fifty: 'Draw by the 50-move rule.'}[end] || '')); return bar.set(end === 'checkmate' ? {done: white ? 'b' : 'w'} : {cp: 0}); }
    const old = bar.el.lastChild; if (/M|^\d-\d$/.test(old.textContent)) old.textContent = '';  // a mate or a result of the position before is not true here
    think(p, turn, alive, rows.length ? 1 : 3);
  }
  async function think(p, turn, alive, lines) {
    try { await Engine.load(); for (const nodes of [40000, 250000]) { if (!alive()) return; const r = await Engine.search({fen: R.toFen(p), lines, nodes}, 1, 'explorer'); if (!alive()) return; const L = r.lines.map(l => p.turn === 'w' ? l : Review.flip(l)); bar.set(L[0]); if (lines > 1) list.replaceChildren(h('p', {class: 'note op-hint'}, 'No known moves here. Claudefish suggests:'), ...r.lines.map((l, i) => { const m = R.fromUci(p, l.pv[0]), v = Review.show(L[i]); return m && row(p, m, h('span', {class: 'op-to'}, C.deeds(p, m, {ply: at})[0]?.text.replace(/^./, c => c.toUpperCase()) || 'A quiet move'), h('span', {class: 'op-value' + (v[0] === '-' ? ' minus' : '')}, v)); }).filter(Boolean)); } }
    catch (e) { if (e.dropped || !alive()) return; bar.set(null); if (lines > 1) list.replaceChildren(h('p', {class: 'note op-wait'}, 'No known moves here.')); }
  }
  // Learn This Opening: the lines of the learning path that go through this position
  function study() { if (ways.length === 1) return go('line', {key: ways[0].key}); sheet('Learn This Opening', shut => h('div', {class: 'op-tier op-rows op-in-sheet'}, ways.slice(0, 30).map(l => { const e = globalThis.Openings.row(l); e.addEventListener('click', shut, {capture: true}); return e; }))); }
  const off = arrows(board, () => to(at - 1), () => to(at + 1)), onSettings = () => board.coords(Store.get('coords')); addEventListener('settings', onSettings);
  draw(); Promise.all([Review.loadBook().catch(() => {}), load().then(survey).catch(() => {}), ownGames(() => !gone)]).then(() => { if (!gone) draw(true); });
  return () => { gone = true; round++; Engine.drop('explorer'); off(); removeEventListener('settings', onSettings); };
};
// What a finished game has to do with the learning path: how far it went along a line for this side, who left it, and what would have come next. at: moves until there. Null when the game never reached the first position of an opening on the path (of.ply moves).
async function met(rev, me) {
  await load(); await survey(); const mine = i => through(rev.pos[i]).filter(([l]) => l.of.side === me && i >= l.of.ply); let at = Math.min(rev.moves.length, 40); while (at > 1 && !mine(at).length) at--;
  const ways = mine(at).sort(([a], [b]) => !!rowOf(a).done - !!rowOf(b).done || a.rank - b.rank); if (!ways.length) return null;
  const whole = ways.find(([l, n]) => n === track(l).ms.length), [l, n] = whole || ways[0], t = track(l), sign = i => rev.pos[i].turn === me ? '' : C.FOE, no = i => `${rev.pos[i].full}${rev.pos[i].turn === 'w' ? '.' : '…'} ${sign(i)}${rev.sans[i]}`, bad = i => Review.BAD.has(rev.names[i]), text = [];
  if (whole) text.push(`You played this line to its end, ${count(Math.ceil(n / 2), 'move')} long.`);
  else if (at >= rev.moves.length) return null;
  else if (rev.pos[at].turn === me) text.push(`You left the line with ${no(at)}. The line goes on with ${t.sans[n]}.`, bad(at) ? '' : 'Your move was fine, too.');
  else { text.push(`They left the line with ${no(at)}. The line goes on with ${C.FOE}${t.sans[n]}.`); if (at + 1 < rev.moves.length && !bad(at + 1)) text.push(`Your answer ${rev.sans[at + 1]} was good.`); }
  return {key: l.key, name: !whole && ways.length > 1 ? l.of.name : title(l), at, text: text.filter(Boolean).join(' '), done: !!rowOf(l).done};
}
// The line that fits a player's games best (their moves as text): where most of them go furthest; what is learned already comes last
function fits(games, me) {
  if (!all) return null; const votes = new Map(); for (const g of games) { let p = R.fromFen(R.START), last = []; g.split(' ').slice(0, 24).forEach((u, i) => { p = R.play(p, R.fromUci(p, u)); const l = through(p).filter(([l]) => l.of.side === me && i + 1 >= Math.min(l.of.ply, track(l).ms.length)); if (l.length) last = l.map(([l]) => [l, i + 1]); }); for (const [l, n] of last) votes.set(l, (votes.get(l) || 0) + n); }
  const l = [...votes].sort(([a, x], [b, y]) => !!rowOf(a).done - !!rowOf(b).done || y - x || a.rank - b.rank)[0]?.[0]; return l ? {key: l.key, name: title(l)} : null;
}
globalThis.Openings = {summary, fits, load, ready: () => load().then(survey), met, row, through: p => all ? through(p).map(([l]) => ({key: l.key, name: title(l)})) : []}; load().catch(() => {});
})();
